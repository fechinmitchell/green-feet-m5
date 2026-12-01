# Green Feet

A teaching and learning aid for reading greens, with two M5StickC Plus sensors clipped to your shoes.
Straddle the line, press the button on a stick, and the phone shows the slope and where to start the putt:
cups to the side of the hole, or a spot at the end of your putter. Guess first and your feet learn to read
greens without the sticks.

**Practice only.** Green Feet is for the practice green and practice rounds. Using it, or any device that
measures slope, in a match or competition is against the Rules of Golf.

| Folder | What it is |
| --- | --- |
| `app/` | The phone app (Expo / React Native, iOS and Android). Quick Read plus the Learn course. See `app/README.md`. |
| `frontend/` | React + Vite web app. Runs in **Bluefy** on iPhone (Safari has no Bluetooth). Also holds the shared maths in `frontend/src/lib`. |
| `firmware/` | Stick code (Arduino / PlatformIO). Streams tilt + button presses over Bluetooth. |
| `.github/workflows/firmware.yml` | Builds the stick code on every push and drops it in `frontend/public/firmware/`. |

## How a reading works (the Fall Line Read)

1. **Find** the fall line: which way would water run off the green near the hole?
2. **Feel** the tilt: stand halfway, straddling the line, facing the hole. The heavier foot is the low side.
   Name the tilt band (Flat, Gentle, Moderate, Strong, Severe), then press a stick to check.
   Long or double-breaking putts: take two readings (ball half, hole half); the hole half counts for 2/3.
3. **Factor** pace and hill: faster greens and downhill putts break more.
4. **Fix** the start line. A roll model (`frontend/src/lib/roll.js`) simulates the ball on the measured slope
   at dying pace (stopping 30 to 45 cm past the hole) and gives:
   - **cups**: how far to the high side of the hole centre to start the ball (1 cup = 10.8 cm)
   - **putter-length spot**: lay the putter from the ball toward the hole centre and pick a spot this many
     ball widths to the high side of its far end.

Calibrate once per session: stand still, lift each heel, turn 180° on the same spot. Turning around cancels
both the slope you stood on and how crooked each stick is mounted.

The roll model is plain physics (gravity on a rolling ball, friction from the green speed). It matches
published figures (a 10 ft putt at stimp 12 breaks about 7 in on 1%, 10 in on 1.5%). The maths is tested in
`frontend/src/lib/*.test.js` (`npm test` in `frontend/`). Personal tuning (break scale, putter length) is in Settings.

## Run the web app

```bash
cd frontend
npm install
npm run dev
```

Open the address it prints. Use **Try Demo mode** on the Connect screen to use it without sticks.

## Deploy (Vercel)

New project → import this repo → **Root Directory: `frontend`**. Vite is detected automatically.
Open the Vercel address in **Bluefy** on your iPhone.

## Program the sticks

From a computer with **Chrome or Edge**: open `<your site>/admin`, plug a stick in by USB-C,
click **Install**. Then pair it in the app and choose Left or Right.

Alternative: `cd firmware && pio run -t upload` with PlatformIO installed.
