// Putter Control: see putter.h.
//
// How it measures, in short:
//  - The motion sensor runs at 500 samples a second in its own task, so the
//    screen and Bluetooth never make it miss part of a stroke.
//  - Set-up teaches the stick two directions in its own frame: the shaft (you
//    twirl the grip, and the spin axis IS the shaft) and the target line (you
//    hold the face square; the stick's long side runs along the line).
//  - Each time you stand still over the ball, that position becomes "address".
//    From there it integrates the gyro through the stroke (about a second, so
//    drift is tiny). Twist about the shaft = face rotation; tilt of the shaft
//    along the target line = the pendulum swing.
//  - The head speed and path come from the spin times the distance from your
//    swing's pivot (high on your chest) to the head. That distance is tuned in
//    set-up with a backswing to a tee.
//  - There's no compass in the stick, so face and path are measured from where
//    the putter pointed at address, not from the hole.

#include "putter.h"
#include <M5StickCPlus.h>
#include <Preferences.h>
#include <Wire.h>

void updateInfo();  // main.cpp: refresh the INFO characteristic

namespace putter {

// ---------------- small 3D maths ----------------
struct V3 { float x, y, z; };
static inline V3 v3(float x, float y, float z) { return {x, y, z}; }
static inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V3 operator*(V3 a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static inline float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline float norm(V3 a) { return sqrtf(dot(a, a)); }
static inline V3 unit(V3 a) { float n = norm(a); return n > 1e-9f ? a * (1.0f / n) : v3(0, 0, 0); }
static inline V3 flatten(V3 a, V3 up) { return unit(a - up * dot(a, up)); }  // remove the up part

struct Q { float w, x, y, z; };
static inline Q qmul(Q a, Q b) {
  return {a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
          a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w};
}
static inline V3 rot(Q q, V3 v) {  // q v q*
  V3 u{q.x, q.y, q.z};
  V3 t = cross(u, v) * 2.0f;
  return v + t * q.w + cross(u, t);
}
static const float R2D = 57.29578f;

// ---------------- shared state ----------------
static SemaphoreHandle_t i2cLock = nullptr;
static NimBLECharacteristic *chr = nullptr;
static Preferences prefs;
static volatile bool running = false;
static TaskHandle_t task = nullptr;

// Set-up, stored on the stick so it works without the phone too.
struct Cal {
  bool ok = false;
  V3 axis{0, 0, 1};   // up the shaft, sensor frame
  V3 line{1, 0, 0};   // along the target line toward the hole, sensor frame
  char hand = 'R';
  float rp = 1.15f;   // pivot (top of your chest) to the putter head, metres
  float rollC = 2.3f; // estimated roll (m) = rollC * (head speed m/s)^2. Set by the app.
  bool flip = false;  // screen upside down for this mounting
};
static Cal cal;

enum Phase : uint8_t { IDLE = 0, READY = 1, BACK = 2, THROUGH = 3, FOLLOW = 4 };
enum CalStage : uint8_t { CAL_NONE = 0, CAL_TWIRL = 1, CAL_SQUARE = 3 };

struct Live {
  uint8_t phase = IDLE;
  float theta = 0;   // swing angle, degrees (+ = back)
  float face = 0;    // degrees, + = open
  float speed = 0;   // head speed m/s
  float lean = 0;    // shaft lean at address, degrees (+ = forward)
  float lie = 0;     // shaft angle from the ground at address, degrees
  uint16_t ms = 0;   // since takeaway
};
static Live live;

struct Result {
  uint16_t n = 0;
  float tempo = 0;
  uint16_t backMs = 0, downMs = 0;
  float face = 0, path = 0, speed = 0, backM = 0, thruM = 0, lean = 0;
  bool valid = false;
};
static Result res;            // latest finished putt
static volatile bool resNew = false;

static const int TRACE_MAX = 200;  // 50 Hz, 4 s
static int16_t trTheta[TRACE_MAX], trFace[TRACE_MAX];
static volatile int trLen = 0;
static int trSent = 0;  // how many trace samples have gone out for the latest putt

static volatile uint8_t calStage = CAL_NONE;
static volatile uint8_t calPct = 0;
static volatile uint8_t calEvent = 0;  // 2 = twirl done, 4 = square done, 9 = try again
static float calQuality = 0, calLie = 0, calAim = 0;

static volatile uint32_t lastMoveMs = 0;
static bool dirty = true;
static bool infoDirty = false;  // INFO characteristic needs refreshing
static uint8_t page = 0;  // 0 = four numbers, 1..4 = one big number, 5 = session
static uint16_t puttCount = 0;
// Until you press A, the screen shows an arrow to point at the hole and
// nothing is measured (so fitting it to the shaft doesn't count as putts).
static volatile bool armed = false;

// Session so far, for the stick's own summary page and tips.
struct Session { int n = 0, square = 0; float tempo = 0, tempo2 = 0, face = 0, path = 0; float lastFace[3] = {0, 0, 0}; float lastTempo[3] = {0, 0, 0}; };
static Session ses;

// Lag putting game, run by the app: "pgame:<target x10>,<putts done>,<score>,<of>", "pgame:0" = off.
// Target 0 with putts done means the game is over.
static float gTarget = 0, resTarget = 0;
static int gN = 0, gScore = 0, gOf = 0;
static int lagPts(float rolled, float target) { float e = fabsf(rolled - target); return e <= 0.5f ? 3 : e <= 1.0f ? 2 : e <= 2.0f ? 1 : 0; }

// ---------------- sensor ----------------
static void writeReg(uint8_t reg, uint8_t val) {
  Wire1.beginTransmission(0x68);
  Wire1.write(reg);
  Wire1.write(val);
  Wire1.endTransmission();
}

// MPU6886 straight from its registers: accel +-8 g, gyro +-2000 dps (the
// same ranges the M5 library sets up, so green reading is unaffected).
static bool readRaw(V3 &a, V3 &g) {
  uint8_t b[14];
  if (xSemaphoreTake(i2cLock, pdMS_TO_TICKS(3)) != pdTRUE) return false;
  Wire1.beginTransmission(0x68);
  Wire1.write(0x3B);
  bool ok = Wire1.endTransmission(false) == 0 && Wire1.requestFrom((uint8_t)0x68, (uint8_t)14) == 14;
  if (ok) for (int i = 0; i < 14; i++) b[i] = Wire1.read();
  xSemaphoreGive(i2cLock);
  if (!ok) return false;
  auto s16 = [&](int i) { return (int16_t)((b[i] << 8) | b[i + 1]); };
  const float ar = 8.0f / 32768.0f, gr = 2000.0f / 32768.0f / R2D;
  a = v3(s16(0) * ar, s16(2) * ar, s16(4) * ar);
  g = v3(s16(8) * gr, s16(10) * gr, s16(12) * gr);
  return true;
}

// ---------------- the measuring ----------------
static V3 accLP{0, 0, 1}, gyroLP{0, 0, 0}, bias{0, 0, 0};
static float accDev = 0;
static float stillMs = 0;
static Q q{1, 0, 0, 0};
static V3 up{0, 0, 1}, lineH{1, 0, 0}, away{0, 1, 0};
static float tNow = 0;  // seconds since entering putter mode
static float tLow = 0, tTop = 0, tImp = 0, thetaMax = 0, thetaMin = 0, thetaPrev = 0, moveS = 0;
static float traceAcc = 0;
// twirl
static float M[6];  // symmetric 3x3: xx yy zz xy xz yz
static int twirlN = 0;
static V3 twirlAxis{0, 0, 1};
static V3 squareSum{0, 0, 0};
static int squareN = 0;

static void setAddress() {
  up = unit(accLP);
  lineH = flatten(cal.line, up);
  away = flatten(cal.axis * -1.0f, up);  // the shaft rises toward you, so its low end points away
  float lean = asinf(constrain(dot(cal.axis, lineH), -1.0f, 1.0f)) * R2D;  // top of the shaft toward the hole = forward
  live.lean = lean;
  live.lie = 90.0f - acosf(constrain(dot(cal.axis, up), -1.0f, 1.0f)) * R2D;
  q = {1, 0, 0, 0};
}

static float swingAngle(V3 aw) { return atan2f(dot(aw, cal.line), dot(aw, cal.axis)) * R2D; }
static float faceAngle() {
  float tw = 2.0f * atan2f(q.x * cal.axis.x + q.y * cal.axis.y + q.z * cal.axis.z, q.w) * R2D;
  if (tw > 180) tw -= 360;
  if (tw < -180) tw += 360;
  return cal.hand == 'R' ? -tw : tw;  // turning anticlockwise (seen from above) closes a right-hander's face
}

static void pushTrace(float theta, float face) {
  if (trLen >= TRACE_MAX) return;
  trTheta[trLen] = (int16_t)constrain(theta * 100.0f, -32000.0f, 32000.0f);
  trFace[trLen] = (int16_t)constrain(face * 100.0f, -32000.0f, 32000.0f);
  trLen = trLen + 1;
}

static void twirlStep(V3 w) {
  float wn = norm(w);
  if (wn > 1.5f) {  // rolling the grip: more than ~90 deg/s
    M[0] += w.x * w.x; M[1] += w.y * w.y; M[2] += w.z * w.z;
    M[3] += w.x * w.y; M[4] += w.x * w.z; M[5] += w.y * w.z;
    twirlN++;
  }
  calPct = min(100, twirlN * 100 / 350);
  if (twirlN < 350) return;
  // main spin axis = biggest eigenvector (power iteration)
  V3 v = M[0] >= M[1] && M[0] >= M[2] ? v3(1, 0, 0) : M[1] >= M[2] ? v3(0, 1, 0) : v3(0, 0, 1);
  float lam = 0;
  for (int i = 0; i < 40; i++) {
    V3 m{M[0] * v.x + M[3] * v.y + M[4] * v.z, M[3] * v.x + M[1] * v.y + M[5] * v.z, M[4] * v.x + M[5] * v.y + M[2] * v.z};
    lam = norm(m);
    v = unit(m);
  }
  float tr = M[0] + M[1] + M[2];
  calQuality = tr > 0 ? lam / tr : 0;
  if (calQuality < 0.85f) {  // wobbly: it wasn't spinning about one line
    memset(M, 0, sizeof(M));
    twirlN = 0;
    calEvent = 9;
    return;
  }
  twirlAxis = v;
  calStage = CAL_NONE;
  calEvent = 2;
}

static void squareStep(bool still) {
  if (!still) { squareSum = v3(0, 0, 0); squareN = 0; calPct = 0; return; }
  squareSum = squareSum + accLP;
  squareN++;
  calPct = min(100, squareN * 100 / 750);  // 1.5 s at 500 Hz
  if (squareN < 750) return;
  V3 u = unit(squareSum);
  V3 ax = dot(twirlAxis, u) < 0 ? twirlAxis * -1.0f : twirlAxis;
  float fromVertical = acosf(constrain(dot(ax, u), -1.0f, 1.0f)) * R2D;
  if (fromVertical < 4 || fromVertical > 45) { squareN = 0; calEvent = 9; return; }  // not a putting address
  // which way is the hole: with the shaft leaning toward you, the hole is to
  // your left for a right-hander
  V3 f = unit(cal.hand == 'R' ? cross(ax, u) : cross(u, ax));
  // the stick's long side runs along the line; use whichever sensor axis does
  V3 ex{1, 0, 0}, ey{0, 1, 0};
  V3 e = fabsf(dot(ex, f)) > fabsf(dot(ey, f)) ? ex : ey;
  V3 L = unit(e - ax * dot(e, ax));
  if (dot(L, f) < 0) L = L * -1.0f;
  cal.axis = ax;
  cal.line = L;
  cal.ok = true;
  calLie = 90.0f - fromVertical;
  calAim = acosf(constrain(dot(flatten(L, u), flatten(f, u)), -1.0f, 1.0f)) * R2D;
  prefs.putBytes("axis", &cal.axis, sizeof(V3));
  prefs.putBytes("line", &cal.line, sizeof(V3));
  prefs.putBool("ok", true);
  calStage = CAL_NONE;
  calEvent = 4;
  infoDirty = true;
  setAddress();
}

static void finishStroke() {
  float backS = tTop - tLow, downS = tImp - tTop;
  bool ok = thetaMax >= 0.8f && backS >= 0.15f && backS <= 2.5f && downS >= 0.08f && downS <= 1.5f;
  if (ok) {
    res.n = ++puttCount;
    res.tempo = backS / downS;
    res.backMs = (uint16_t)(backS * 1000);
    res.downMs = (uint16_t)(downS * 1000);
    res.backM = cal.rp * thetaMax / R2D;
    res.thruM = cal.rp * (-thetaMin) / R2D;
    res.valid = true;
    resNew = true;
    ses.n++;
    ses.tempo += res.tempo; ses.tempo2 += res.tempo * res.tempo;
    ses.face += res.face; ses.path += res.path;
    if (fabsf(res.face) <= 1.0f) ses.square++;
    for (int i = 2; i > 0; i--) { ses.lastFace[i] = ses.lastFace[i - 1]; ses.lastTempo[i] = ses.lastTempo[i - 1]; }
    ses.lastFace[0] = res.face; ses.lastTempo[0] = res.tempo;
    trSent = 0;
  }
  live.phase = IDLE;
  stillMs = 0;
}

static void step(V3 a, V3 g, float dt) {
  tNow += dt;
  accLP = accLP + (a - accLP) * 0.05f;
  gyroLP = gyroLP + (g - gyroLP) * 0.05f;
  accDev += (norm(a - accLP) - accDev) * 0.05f;
  bool still = accDev < 0.012f && norm(g - gyroLP) < 0.06f && norm(gyroLP - bias) < 0.12f;
  // the gyro's zero drifts a little with temperature: learn it whenever we're still
  bool stillLoose = accDev < 0.012f && norm(g - gyroLP) < 0.06f;
  stillMs = stillLoose ? stillMs + dt * 1000 : 0;
  if (stillMs > 300) bias = bias + (gyroLP - bias) * 0.02f;
  V3 w = g - bias;
  if (!stillLoose) lastMoveMs = millis();

  if (calStage == CAL_TWIRL) { twirlStep(w); return; }
  if (calStage == CAL_SQUARE) { squareStep(stillLoose && stillMs > 200); return; }
  if (!cal.ok || !armed) { live.phase = IDLE; return; }

  // integrate the rotation since address (body frame)
  float wn = norm(w);
  if (live.phase != IDLE && live.phase != READY) {
    // (in READY we integrate too, but only once we start moving)
  }
  if (!(live.phase == READY && still && stillMs > 100)) {
    float ang = wn * dt;
    if (ang > 1e-7f) {
      V3 ax = w * (1.0f / wn);
      float s = sinf(ang / 2);
      q = qmul(q, Q{cosf(ang / 2), ax.x * s, ax.y * s, ax.z * s});
      float n = sqrtf(q.w * q.w + q.x * q.x + q.y * q.y + q.z * q.z);
      q = {q.w / n, q.x / n, q.y / n, q.z / n};
    }
  }
  V3 aw = rot(q, cal.axis);
  float theta = swingAngle(aw);
  float face = faceAngle();
  // head velocity: spin x (pivot -> head)
  V3 ww = rot(q, w);
  V3 v = cross(ww, aw) * -cal.rp;
  V3 vh = v - up * dot(v, up);
  float speed = norm(vh);

  switch (live.phase) {
    case IDLE:
      if (stillMs > 300) { setAddress(); live.phase = READY; dirty = true; }
      break;
    case READY:
      if (still && stillMs > 100) { setAddress(); tLow = tNow; moveS = 0; break; }
      if (theta <= 0.15f) tLow = tNow;
      moveS += dt;
      if (theta > 1.0f) {
        live.phase = BACK;
        thetaMax = theta; tTop = tNow; thetaMin = 0;
        trLen = 0; traceAcc = 0;
        dirty = true;
      } else if (moveS > 2.5f || fabsf(theta) > 6) {
        live.phase = IDLE;  // picked it up or walked off: wait for the next address
        dirty = true;
      }
      break;
    case BACK:
      if (theta > thetaMax) { thetaMax = theta; tTop = tNow; }
      if (theta > 45 || tNow - tLow > 3) { live.phase = IDLE; dirty = true; break; }
      if (theta < thetaMax - 0.3f) { live.phase = THROUGH; dirty = true; }
      break;
    case THROUGH:
      if (theta <= 0) {
        float f = thetaPrev > theta ? thetaPrev / (thetaPrev - theta) : 1;
        tImp = tNow - dt + f * dt;
        res.face = face;
        res.path = atan2f(dot(vh, away), dot(vh, lineH)) * R2D;
        res.speed = speed;
        res.lean = live.lean;
        thetaMin = theta;
        live.phase = FOLLOW;
        dirty = true;
      } else if (tNow - tTop > 1.5f) { live.phase = IDLE; dirty = true; }
      break;
    case FOLLOW:
      if (theta < thetaMin) thetaMin = theta;
      if (theta > thetaMin + 0.5f || tNow - tImp > 1.0f) finishStroke();
      break;
  }
  thetaPrev = theta;
  live.theta = theta;
  live.face = face;
  live.speed = speed;
  if (live.phase >= BACK) {
    live.ms = (uint16_t)min(65000.0f, (tNow - tLow) * 1000);
    traceAcc += dt;
    if (traceAcc >= 0.02f) { traceAcc -= 0.02f; pushTrace(theta, face); }
  }
}

static void imuTask(void *) {
  TickType_t last = xTaskGetTickCount();
  uint32_t lastUs = micros();
  for (;;) {
    vTaskDelayUntil(&last, pdMS_TO_TICKS(2));
    if (!running) { lastUs = micros(); continue; }
    V3 a, g;
    if (!readRaw(a, g)) continue;
    uint32_t nowUs = micros();
    float dt = (nowUs - lastUs) * 1e-6f;
    lastUs = nowUs;
    if (dt <= 0 || dt > 0.02f) dt = 0.002f;
    step(a, g, dt);
  }
}

// ---------------- public ----------------
void begin(SemaphoreHandle_t lock, NimBLECharacteristic *c) {
  i2cLock = lock;
  chr = c;
  prefs.begin("putter", false);
  cal.ok = prefs.getBool("ok", false);
  if (prefs.getBytesLength("axis") == sizeof(V3)) prefs.getBytes("axis", &cal.axis, sizeof(V3));
  if (prefs.getBytesLength("line") == sizeof(V3)) prefs.getBytes("line", &cal.line, sizeof(V3));
  cal.hand = (char)prefs.getUChar("hand", 'R');
  cal.rp = prefs.getFloat("rp", 1.15f);
  cal.rollC = prefs.getFloat("roll", 2.3f);
  cal.flip = prefs.getBool("flip", false);
  infoDirty = true;  // INFO was written before the set-up was loaded
}

bool active() { return running; }

void infoTag(char *buf, size_t n) { snprintf(buf, n, "pk=%d;ph=%c;pm=%d", cal.ok ? 1 : 0, cal.hand, running ? 1 : 0); }

static void setRotation() { M5.Lcd.setRotation((cal.hand == 'R') != cal.flip ? 3 : 1); }

void enter() {
  if (running) return;
  setCpuFrequencyMhz(240);
  xSemaphoreTake(i2cLock, portMAX_DELAY);
  writeReg(0x6C, 0x00);  // PWR_MGMT_2: gyro and accel on
  writeReg(0x19, 0x01);  // SMPLRT_DIV: 1 kHz / 2 = 500 Hz
  writeReg(0x1A, 0x02);  // CONFIG: gyro low-pass 92 Hz
  writeReg(0x1D, 0x02);  // ACCEL_CONFIG2: accel low-pass 99 Hz
  xSemaphoreGive(i2cLock);
  delay(60);  // gyro start-up
  live = Live();
  armed = false;
  stillMs = 0;
  tNow = 0;
  lastMoveMs = millis();
  if (!task) xTaskCreatePinnedToCore(imuTask, "putter", 4096, nullptr, 3, &task, 1);
  running = true;
  setRotation();
  dirty = true;
  infoDirty = true;
}

void exit() {
  if (!running) return;
  running = false;
  delay(5);
  calStage = CAL_NONE;
  xSemaphoreTake(i2cLock, portMAX_DELAY);
  writeReg(0x6C, 0x07);  // gyro back to standby
  xSemaphoreGive(i2cLock);
  setCpuFrequencyMhz(80);
  M5.Lcd.setRotation(0);
  infoDirty = true;
}

static void sendCal(uint8_t stage) {
  if (!chr) return;
  uint8_t b[12] = {'C', stage, calPct};
  int16_t lie = (int16_t)(calLie * 10), aim = (int16_t)(calAim * 10), qual = (int16_t)(calQuality * 1000);
  memcpy(b + 3, &lie, 2);
  memcpy(b + 5, &aim, 2);
  memcpy(b + 7, &qual, 2);
  b[9] = cal.ok ? 1 : 0;
  b[10] = (uint8_t)cal.hand;
  b[11] = armed ? 1 : 0;
  chr->setValue(b, sizeof(b));
  chr->notify();
}

// ---- tempo metronome: tick at takeaway, tock at the top, tick at impact ----
// "metro:<back ms>,<through ms>,<gap ms>", or "metro:0" to stop.
static uint32_t mBack = 0, mThru = 0, mGap = 0, mStart = 0;
static uint8_t mBeat = 0;
static void metro(const String &s) {
  int a = s.indexOf(','), b = s.indexOf(',', a + 1);
  if (a < 0) { mBack = 0; return; }
  mBack = s.substring(0, a).toInt();
  mThru = s.substring(a + 1, b < 0 ? s.length() : b).toInt();
  mGap = b < 0 ? 1800 : s.substring(b + 1).toInt();
  mStart = millis();
  mBeat = 0;
}

bool command(const String &cmd) {
  if (cmd == "pmode:1") { enter(); return true; }
  if (cmd == "pmode:0") { exit(); return true; }
  if (cmd == "pcal:twirl") {
    if (!running) enter();
    memset(M, 0, sizeof(M)); twirlN = 0; calPct = 0; calEvent = 0;
    calStage = CAL_TWIRL; dirty = true;
    return true;
  }
  if (cmd == "pcal:square") {
    if (!running) enter();
    squareSum = v3(0, 0, 0); squareN = 0; calPct = 0; calEvent = 0;
    calStage = CAL_SQUARE; dirty = true;
    return true;
  }
  if (cmd == "pcal:cancel") { calStage = CAL_NONE; dirty = true; return true; }
  if (cmd.startsWith("phand:")) {
    char h = toupper(cmd.charAt(6));
    if (h == 'R' || h == 'L') { cal.hand = h; prefs.putUChar("hand", h); if (running) setRotation(); dirty = true; infoDirty = true; }
    return true;
  }
  if (cmd.startsWith("pflip:")) { cal.flip = cmd.charAt(6) == '1'; prefs.putBool("flip", cal.flip); if (running) setRotation(); dirty = true; return true; }
  if (cmd.startsWith("prp:")) {  // pivot to head, mm
    float mm = cmd.substring(4).toFloat();
    if (mm > 500 && mm < 2500) { cal.rp = mm / 1000.0f; prefs.putFloat("rp", cal.rp); }
    return true;
  }
  if (cmd.startsWith("proll:")) {  // roll coefficient x1000
    float c = cmd.substring(6).toFloat() / 1000.0f;
    if (c > 0.2f && c < 20) { cal.rollC = c; prefs.putFloat("roll", c); dirty = true; }
    return true;
  }
  if (cmd.startsWith("pputt:")) { puttCount = cmd.substring(6).toInt(); dirty = true; return true; }
  if (cmd == "pstart") { if (!running) enter(); armed = true; dirty = true; return true; }
  if (cmd == "psession:0") { ses = Session(); puttCount = 0; res.valid = false; dirty = true; return true; }
  if (cmd.startsWith("metro:")) { metro(cmd.substring(6)); return true; }
  if (cmd.startsWith("pgame:")) {
    int a = cmd.indexOf(',', 6), b = a < 0 ? -1 : cmd.indexOf(',', a + 1), c = b < 0 ? -1 : cmd.indexOf(',', b + 1);
    gTarget = cmd.substring(6, a < 0 ? cmd.length() : a).toInt() / 10.0f;
    gN = a < 0 ? 0 : cmd.substring(a + 1, b).toInt();
    gScore = b < 0 ? 0 : cmd.substring(b + 1, c).toInt();
    gOf = c < 0 ? 0 : cmd.substring(c + 1).toInt();
    if (!gOf) { gTarget = 0; resTarget = 0; }
    dirty = true;
    return true;
  }
  // moving the stick to another putter: forget this one's set-up
  if (cmd == "pforget") {
    cal.ok = false; prefs.putBool("ok", false); armed = false;
    calStage = CAL_NONE; dirty = true; infoDirty = true;
    return true;
  }
  // "which stick is this?": two chirps and a white flash
  if (cmd == "pfind") {
    M5.Beep.tone(2600, 90); delay(130); M5.Beep.tone(3200, 90);
    if (running) { M5.Lcd.fillScreen(WHITE); delay(120); dirty = true; }
    return true;
  }
  return false;
}



// ---------------- screen (240 x 135, landscape) ----------------
static const uint16_t C_GREEN = 0x3EF0;   // #3ddc84
static const uint16_t C_AMBER = 0xF5A7;   // #f2b53a
static const uint16_t C_RED = 0xFAC8;     // #ff5a46
static const uint16_t C_MUTED = 0x8CB1;   // #8a948e
static const uint16_t C_TILE = 0x08C2;    // #0f1a13
static const uint16_t C_TRACK = 0x2985;   // #2a332d

static uint16_t tempoCol(float t) { return t >= 1.7f && t <= 2.4f ? C_GREEN : t >= 1.4f && t <= 2.9f ? C_AMBER : C_RED; }
static uint16_t faceCol(float f) { f = fabsf(f); return f <= 1.0f ? C_GREEN : f <= 2.5f ? C_AMBER : C_RED; }
static uint16_t pathCol(float p) { p = fabsf(p); return p <= 2.0f ? C_GREEN : p <= 4.0f ? C_AMBER : C_RED; }

static void deg(int x, int y, int r, uint16_t col) { M5.Lcd.drawCircle(x, y, r, col); }

static void centre(const String &s, int y, int font, uint16_t col) {
  M5.Lcd.setTextDatum(TC_DATUM);
  M5.Lcd.setTextColor(col, BLACK);
  M5.Lcd.drawString(s, 120, y, font);
}

static String f1(float v) { return String(fabsf(v), 1); }

static void tile(int x, int y, const char *label, const String &val, bool degSign, const String &sub, uint16_t col) {
  auto &l = M5.Lcd;
  l.fillRoundRect(x, y, 117, 64, 6, C_TILE);
  l.setTextDatum(TL_DATUM);
  l.setTextColor(C_MUTED, C_TILE);
  l.drawString(label, x + 7, y + 5, 1);
  l.setTextColor(col, C_TILE);
  l.drawString(val, x + 7, y + 17, 4);
  if (degSign) deg(x + 9 + l.textWidth(val, 4), y + 20, 3, col);
  l.setTextColor(col == C_GREEN ? C_MUTED : col, C_TILE);
  l.drawString(sub, x + 7, y + 47, 1);
}

static float rollM() { return cal.rollC * res.speed * res.speed; }
// One pace is a metre. Paces to the nearest half: "4" or "4.5".
static String paces(float m) {
  float p = max(0.5f, roundf(m * 2) / 2);
  return fmodf(p, 1.0f) > 0.1f ? String(p, 1) : String((int)p);
}

// On the putter the screen faces out from the shaft, so you read it at an
// angle from over the ball and the edge of the case window nearest the grip
// (the bottom of the screen as you read it) hides the last ~12 px. Anything
// you need to read stays above y = 120; only small extras go below.
static void drawResult() {
  auto &l = M5.Lcd;
  l.fillScreen(BLACK);
  if (!res.valid) {
    if (gTarget > 0) { centre("LAG " + paces(gTarget) + " PACES", 40, 4, C_GREEN); centre("putt " + String(gN + 1) + " of " + String(gOf), 80, 2, C_MUTED); return; }
    centre("READY", 40, 4, C_GREEN);
    centre("make a stroke", 80, 2, C_MUTED);
    return;
  }
  if (page == 0) {
    tile(2, 2, "TEMPO", String(res.tempo, 1) + ":1", false, String(res.backMs / 1000.0f, 2) + " s back", tempoCol(res.tempo));
    tile(121, 2, "FACE", f1(res.face), true, res.face >= 0 ? "open at impact" : "shut at impact", faceCol(res.face));
    tile(2, 69, "PATH", f1(res.path), true, res.path >= 0 ? "in to out" : "out to in", pathCol(res.path));
    if (resTarget > 0) {
      int pts = lagPts(rollM(), resTarget);
      float d = rollM() - resTarget;
      tile(121, 69, "LAG", "+" + String(pts), false, paces(rollM()) + " of " + paces(resTarget) + (fabsf(d) < 0.25f ? " spot on" : d < 0 ? " short" : " long"), pts >= 2 ? C_GREEN : pts == 1 ? C_AMBER : C_RED);
    } else {
      tile(121, 69, "ROLL", paces(rollM()), false, "paces, " + String((int)(res.backM * 100)) + " cm back", WHITE);
    }
    return;
  }
  const char *labels[] = {"", "TEMPO", "FACE", "PATH", "ROLL"};
  l.setTextDatum(TL_DATUM);
  l.setTextColor(C_MUTED, BLACK);
  l.drawString(labels[page], 8, 8, 2);
  l.setTextDatum(TR_DATUM);
  l.drawString("B: next", 232, 8, 2);
  String big;
  uint16_t col = WHITE;
  String sub;
  if (page == 1) { big = String(res.tempo, 1) + ":1"; col = tempoCol(res.tempo); sub = "back " + String(res.backMs / 1000.0f, 2) + " s  through " + String(res.downMs / 1000.0f, 2) + " s"; }
  if (page == 2) { big = f1(res.face); col = faceCol(res.face); sub = String(res.face >= 0 ? "open" : "shut") + " at impact"; }
  if (page == 3) { big = f1(res.path); col = pathCol(res.path); sub = res.path >= 0 ? "in to out" : "out to in"; }
  if (page == 4) { big = paces(rollM()); sub = String(rollM() < 1.25f ? "pace" : "paces") + " (estimate), " + String(res.speed, 2) + " m/s"; }
  l.setTextDatum(TC_DATUM);
  l.setTextColor(col, BLACK);
  l.drawString(big, 120, 30, 6);
  if (page == 2 || page == 3) deg(120 + l.textWidth(big, 6) / 2 + 6, 36, 5, col);
  if (page == 1) {
    int w = 200, bw = (int)(w * res.tempo / (res.tempo + 1));
    l.fillRoundRect(20, 84, bw - 2, 8, 4, C_GREEN);
    l.fillRoundRect(20 + bw + 2, 84, w - bw - 2, 8, 4, C_AMBER);
  }
  centre(sub, 98, 2, C_MUTED);
}

// One short coaching line from the last few putts (fits the screen at font 1).
static String tip() {
  if (ses.n >= 3) {
    int open = 0, shut = 0;
    for (int i = 0; i < 3; i++) { if (ses.lastFace[i] > 1.0f) open++; if (ses.lastFace[i] < -1.0f) shut++; }
    if (open == 3) return "tip: face opened 3 in a row, quiet hands";
    if (shut == 3) return "tip: face shut 3 in a row, quiet hands";
    float t = (ses.lastTempo[0] + ses.lastTempo[1] + ses.lastTempo[2]) / 3;
    if (t > 2.6f) return "tip: smooth through, don't hit at it";
    if (t < 1.6f) return "tip: rushing back - let it swing";
  }
  if (!res.valid) return "";
  if (fabsf(res.face) <= 1.0f && res.tempo >= 1.7f && res.tempo <= 2.4f) return "last one: square face, good rhythm";
  return "last " + String(res.tempo, 1) + ":1  face " + f1(res.face) + (res.face >= 0 ? " open" : " shut");
}

static void drawArrow() {
  auto &l = M5.Lcd;
  l.fillScreen(BLACK);
  l.setTextDatum(TL_DATUM);
  l.setTextColor(C_AMBER, BLACK);
  l.drawString(cal.hand == 'L' ? "LEFT-HANDED" : "RIGHT-HANDED", 8, 6, 2);
  l.setTextDatum(TR_DATUM);
  l.setTextColor(C_MUTED, BLACK);
  l.drawString("B: swap", 232, 6, 2);
  // the arrow points along the stick toward its USB-C end, which is the hole
  bool right = cal.hand == 'L';
  int y = 54;
  if (right) { l.fillRoundRect(22, y - 10, 150, 20, 4, C_GREEN); l.fillTriangle(168, y - 27, 168, y + 27, 222, y, C_GREEN); }
  else { l.fillRoundRect(68, y - 10, 150, 20, 4, C_GREEN); l.fillTriangle(72, y - 27, 72, y + 27, 18, y, C_GREEN); }
  centre("point this way at the hole", 84, 2, WHITE);
  centre(cal.ok ? "press A to start" : "then set up in the app", 102, 2, C_GREEN);
}

static void drawSession() {
  auto &l = M5.Lcd;
  l.fillScreen(BLACK);
  l.setTextDatum(TL_DATUM);
  l.setTextColor(C_MUTED, BLACK);
  l.drawString("SESSION  " + String(ses.n) + " PUTTS", 8, 6, 2);
  l.setTextDatum(TR_DATUM);
  l.drawString("B: next", 232, 6, 2);
  if (!ses.n) { centre("no putts yet", 60, 2, C_MUTED); return; }
  float n = ses.n, t = ses.tempo / n, sd = sqrtf(max(0.0f, ses.tempo2 / n - t * t)), f = ses.face / n, pa = ses.path / n;
  auto row = [&](int y, const char *lab, const String &val, uint16_t col, const String &sub) {
    l.setTextDatum(TL_DATUM);
    l.setTextColor(C_MUTED, BLACK); l.drawString(lab, 10, y + 4, 2);
    l.setTextColor(col, BLACK); l.drawString(val, 80, y, 4);
    l.setTextColor(C_MUTED, BLACK); l.drawString(sub, 165, y + 4, 2);
  };
  row(22, "TEMPO", String(t, 1) + ":1", tempoCol(t), "+-" + String(sd, 1));
  row(47, "FACE", f1(f), faceCol(f), f >= 0 ? "open avg" : "shut avg");
  row(72, "PATH", f1(pa), pathCol(pa), pa >= 0 ? "in to out" : "out to in");
  row(97, "SQUARE", String(ses.square) + "/" + String(ses.n), WHITE, "in 1 deg");
}

static void drawReady() {
  auto &l = M5.Lcd;
  l.fillScreen(BLACK);
  l.fillRect(0, 0, 240, 16, C_TILE);
  l.setTextDatum(TL_DATUM);
  l.setTextColor(C_GREEN, C_TILE);
  l.drawString("PUTTER", 6, 4, 1);
  l.setTextColor(C_MUTED, C_TILE);
  if (gOf) {
    l.drawString("LAG " + String(min(gN + 1, gOf)) + "/" + String(gOf) + "   score " + String(gScore), 100, 4, 1);
    if (gTarget > 0) {
      centre(paces(gTarget) + " PACES", 22, 4, C_GREEN);
      centre("putt to this distance", 56, 2, C_MUTED);
    } else {
      centre("GAME OVER", 22, 4, C_GREEN);
      centre("score " + String(gScore) + " of " + String(gOf * 3), 56, 2, WHITE);
    }
  } else {
    l.drawString("Putt " + String(puttCount + 1), 100, 4, 1);
    centre("READY", 24, 4, C_GREEN);
    centre("hold still, then stroke", 56, 2, C_MUTED);
  }
  // shaft lean meter: -6..+6 degrees
  l.fillRoundRect(30, 84, 180, 4, 2, C_TRACK);
  l.drawRoundRect(111, 78, 18, 16, 4, C_GREEN);
  int x = 120 + (int)constrain(live.lean * 15.0f, -88.0f, 88.0f);
  l.fillRoundRect(x - 2, 76, 4, 20, 2, WHITE);
  l.setTextColor(C_MUTED, BLACK);
  l.setTextDatum(TL_DATUM);
  l.drawString("BACK", 22, 100, 1);
  l.setTextDatum(TR_DATUM);
  l.drawString("FWD", 218, 100, 1);
  centre("shaft " + String(fabsf(live.lean), 0) + (live.lean >= 0 ? " fwd" : " back"), 100, 2, WHITE);
  centre(tip(), 121, 1, C_MUTED);
}

static void drawStroke() {
  auto &l = M5.Lcd;
  l.fillRect(0, 0, 240, 135, BLACK);
  l.setTextDatum(TL_DATUM);
  l.setTextColor(C_MUTED, BLACK);
  l.drawString("STROKE", 8, 6, 2);
  centre(live.phase == BACK ? "BACK" : "THROUGH", 28, 4, C_GREEN);
}

static void drawStrokeBar() {
  auto &l = M5.Lcd;
  // -10..+30 cm along the bar
  float cm = cal.rp * live.theta / R2D * 100.0f;
  int x0 = 70, w = 150;
  l.fillRoundRect(20, 84, 200, 12, 6, C_TRACK);
  int xe = x0 + (int)constrain(cm * 5.0f, -50.0f, 150.0f);
  if (xe > x0) l.fillRoundRect(x0, 84, xe - x0, 12, 6, C_GREEN);
  else l.fillRoundRect(xe, 84, x0 - xe, 12, 6, C_AMBER);
  l.fillRect(x0 - 1, 78, 2, 24, WHITE);
  l.fillRect(0, 104, 240, 14, BLACK);
  l.setTextColor(C_MUTED, BLACK);
  l.setTextDatum(TL_DATUM);
  l.drawString(String((int)max(0.0f, cm)) + " cm back", 20, 106, 1);
  l.setTextDatum(TR_DATUM);
  l.drawString("face " + f1(live.face) + (live.face >= 0 ? " open" : " shut"), 220, 106, 1);
  (void)w;
}

static void drawCal() {
  auto &l = M5.Lcd;
  l.fillScreen(BLACK);
  l.setTextDatum(TL_DATUM);
  l.setTextColor(C_AMBER, BLACK);
  bool tw = calStage == CAL_TWIRL;
  l.drawString(tw ? "SET UP 1 / 3" : "SET UP 2 / 3", 8, 6, 2);
  centre(tw ? "TWIRL IT" : "HOLD SQUARE", 30, 4, WHITE);
  centre(tw ? "roll the grip in your fingers" : "face on your line, shaft upright", 60, 2, C_MUTED);
  l.fillRoundRect(30, 88, 180, 10, 5, C_TRACK);
  if (calPct) l.fillRoundRect(30, 88, max(10, 180 * calPct / 100), 10, 5, C_GREEN);
  centre(String(calPct) + "%", 102, 2, C_MUTED);
}

static void drawNoCal() {
  M5.Lcd.fillScreen(BLACK);
  centre("PUTTER", 20, 4, C_GREEN);
  centre("set it up in the app:", 60, 2, WHITE);
  centre("Putter Control > Set up", 80, 2, C_MUTED);
  centre("hold B to go back", 104, 1, C_MUTED);
}

static uint8_t drawnPhase = 255;
static uint8_t drawnCal = 255;
static uint32_t lastBar = 0, lastCalDraw = 0;
static float drawnLean = 99;

bool needsDraw() { return dirty; }

void draw() {
  dirty = false;
  drawnPhase = live.phase;
  drawnCal = calStage;
  if (calStage != CAL_NONE) { drawCal(); return; }
  if (!armed) { drawArrow(); return; }
  if (!cal.ok) { drawNoCal(); return; }
  if (page == 5 && live.phase < BACK) { drawSession(); return; }
  switch (live.phase) {
    case READY: drawReady(); drawnLean = live.lean; break;
    case BACK: case THROUGH: case FOLLOW: drawStroke(); drawStrokeBar(); break;
    default: drawResult(); break;
  }
}

uint32_t lastActivity() { return lastMoveMs; }

void buttonA() {
  if (!armed) { armed = true; live.phase = IDLE; stillMs = 0; }
  else page = 0;  // back to the four numbers
  dirty = true;
}
void buttonB() {
  if (!armed) {  // swap hands while fitting it
    cal.hand = cal.hand == 'L' ? 'R' : 'L';
    prefs.putUChar("hand", cal.hand);
    setRotation();
    infoDirty = true;
  } else page = (page + 1) % 6;
  dirty = true;
}

// ---------------- packets ----------------
//  'L' live, 14 bytes:   'L' phase  int16 theta*100  int16 face*100  uint16 speed mm/s  uint16 ms  int16 lean*10  int16 lie*10  uint8 0
//  'R' result, 20 bytes: 'R' flags uint16 n  uint16 tempo*100  uint16 backMs  uint16 downMs  int16 face*100  int16 path*100  uint16 speed mm/s  uint16 back mm  uint8 thru cm
//  'T' trace, 20 bytes:  'T' uint8 n&0xff  uint8 first index  uint8 count  then count x (int16 theta*100, int16 face*100)
//  'C' set-up, 12 bytes: see sendCal()
static void sendLive() {
  uint8_t b[14];
  b[0] = 'L';
  b[1] = live.phase;
  int16_t th = (int16_t)constrain(live.theta * 100, -32000.0f, 32000.0f), fc = (int16_t)constrain(live.face * 100, -32000.0f, 32000.0f);
  uint16_t sp = (uint16_t)min(65000.0f, live.speed * 1000), ms = live.ms;
  int16_t ln = (int16_t)(live.lean * 10), lie = (int16_t)(live.lie * 10);
  memcpy(b + 2, &th, 2); memcpy(b + 4, &fc, 2); memcpy(b + 6, &sp, 2); memcpy(b + 8, &ms, 2);
  memcpy(b + 10, &ln, 2); memcpy(b + 12, &lie, 2);
  chr->setValue(b, sizeof(b));
  chr->notify();
}

static void sendResult() {
  uint8_t b[20];
  b[0] = 'R';
  b[1] = (res.valid ? 1 : 0) | (cal.hand == 'L' ? 2 : 0);
  uint16_t n = res.n, tp = (uint16_t)(res.tempo * 100), bm = res.backMs, dm = res.downMs;
  int16_t fc = (int16_t)(res.face * 100), pt = (int16_t)(res.path * 100);
  uint16_t sp = (uint16_t)(res.speed * 1000), bk = (uint16_t)(res.backM * 1000);
  memcpy(b + 2, &n, 2); memcpy(b + 4, &tp, 2); memcpy(b + 6, &bm, 2); memcpy(b + 8, &dm, 2);
  memcpy(b + 10, &fc, 2); memcpy(b + 12, &pt, 2); memcpy(b + 14, &sp, 2); memcpy(b + 16, &bk, 2);
  b[18] = (uint8_t)min(255.0f, res.thruM * 100);
  b[19] = (uint8_t)(int8_t)constrain(res.lean * 10, -127.0f, 127.0f);
  chr->setValue(b, sizeof(b));
  chr->notify();
}

static void sendTrace() {
  int len = trLen;
  if (trSent >= len) return;
  uint8_t b[20];
  int cnt = min(4, len - trSent);
  b[0] = 'T';
  b[1] = (uint8_t)(res.n & 0xff);
  b[2] = (uint8_t)trSent;
  b[3] = (uint8_t)cnt;
  for (int i = 0; i < cnt; i++) {
    memcpy(b + 4 + i * 4, &trTheta[trSent + i], 2);
    memcpy(b + 6 + i * 4, &trFace[trSent + i], 2);
  }
  chr->setValue(b, 4 + cnt * 4);
  chr->notify();
  trSent += cnt;
}

void tick(uint32_t now, bool connected) {
  static uint32_t lastLive = 0, lastCal = 0;
  if (infoDirty) { infoDirty = false; updateInfo(); }
  if (!running) return;

  // metronome
  if (mBack) {
    uint32_t cyc = mBack + mThru + mGap, t = (now - mStart) % cyc;
    uint8_t beat = t < mBack ? 1 : t < mBack + mThru ? 2 : 3;
    if (beat != mBeat) {
      if (beat == 1) M5.Beep.tone(1500, 40);
      if (beat == 2) M5.Beep.tone(2200, 40);
      if (beat == 3) M5.Beep.tone(1500, 40);
      mBeat = beat;
    }
  }

  if (resNew) {
    resNew = false;
    resTarget = gTarget;  // the distance this putt was aimed at, before the app sends the next one
    page = page == 0 ? 0 : page;
    dirty = true;
    if (connected) sendResult();
    M5.Beep.tone(fabsf(res.face) <= 1.0f ? 2600 : 1800, 60);
  }
  if (connected) {
    // trace a few packets per loop, after the result
    for (int i = 0; i < 2 && trSent < trLen && live.phase < BACK; i++) sendTrace();
    uint32_t every = live.phase >= BACK ? 40 : 250;
    if (now - lastLive >= every) { lastLive = now; sendLive(); }
    if (calStage != CAL_NONE && now - lastCal >= 100) { lastCal = now; sendCal(calStage); }
  }
  if (calEvent) {
    uint8_t e = calEvent;
    calEvent = 0;
    if (connected) sendCal(e);
    M5.Beep.tone(e == 9 ? 900 : 2600, e == 9 ? 200 : 80);
    dirty = true;
  }

  // what needs redrawing
  if (live.phase != drawnPhase || calStage != drawnCal) dirty = true;
  if (calStage != CAL_NONE && now - lastCalDraw > 150) {
    lastCalDraw = now;
    auto &l = M5.Lcd;
    l.fillRoundRect(30, 88, 180, 10, 5, C_TRACK);
    if (calPct) l.fillRoundRect(30, 88, max(10, 180 * calPct / 100), 10, 5, C_GREEN);
    l.fillRect(0, 100, 240, 20, BLACK);
    centre(String(calPct) + "%", 102, 2, C_MUTED);
  }
  if (live.phase >= BACK && live.phase <= FOLLOW && !dirty && now - lastBar > 60) { lastBar = now; drawStrokeBar(); }
  if (live.phase == READY && !dirty && fabsf(live.lean - drawnLean) > 0.4f) dirty = true;
}

}  // namespace putter
