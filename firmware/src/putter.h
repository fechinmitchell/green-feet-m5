// Putter Control: the stick clipped to a putter shaft, measuring each stroke.
//
// Mounted with the screen facing up at you and the USB-C end pointing at the
// hole. The motion maths runs here on the stick (not in the app like the green
// reading does), because the stick has to show results on its own screen and
// keep working if the phone drops out for a moment.
#pragma once
#include <Arduino.h>
#include <NimBLEDevice.h>

namespace putter {

// i2c: the lock that guards Wire1 (motion sensor + power chip) between tasks.
// chr: the notify characteristic the stroke packets go out on.
void begin(SemaphoreHandle_t i2c, NimBLECharacteristic *chr);

bool active();
void enter();  // gyro on, landscape screen, start measuring
void exit();   // back to the shoe (green reading) setup

// Text commands from the app that start with "p" or "metro:". Returns true if handled.
bool command(const String &cmd);

// Call every loop: sends packets, beeps the metronome, redraws the screen when needed.
void tick(uint32_t now, bool connected);
void draw();             // full redraw (landscape)
bool needsDraw();
uint32_t lastActivity(); // millis() of the last movement, to decide when to nap

void buttonA();
void buttonB();

// For the INFO characteristic: "pk=1;ph=L;pm=0" (set up on this stick, hand, putter mode on).
void infoTag(char *buf, size_t n);

}  // namespace putter
