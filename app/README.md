# Green Feet phone app

Expo (SDK 58) / React Native app for iOS and Android. It talks to the sticks over Bluetooth Low Energy with
`react-native-ble-plx`, so it needs a **development build**: Expo Go can't load Bluetooth.

**Practice only.** The app is a teaching and learning aid. It never offers a match or competition mode.

## What's in it

| Part | Where |
| --- | --- |
| First launch: practice-only notice, "Teach me" or "Just read putts" | `src/app/welcome.tsx` |
| Home: Quick Read and Learn tiles, practice green or round, green speed | `src/app/(tabs)/index.tsx` |
| Pair sticks (scan, left/right, demo mode) | `src/app/sticks.tsx` |
| Calibrate (stand, heel lifts, turn round) | `src/app/calibrate.tsx` |
| Quick Read: distance, optional guess, one or two readings, start line, log result | `src/app/read.tsx` |
| Learn map, lessons with quizzes, drills on the practice green | `src/app/(tabs)/learn.tsx`, `src/app/lesson/[id].tsx`, `src/app/drill/[id].tsx`, course text in `src/learn/content.ts` |
| Progress: feel score, tilt-band accuracy, miss pattern | `src/app/(tabs)/progress.tsx` |
| Bluetooth hub (same protocol as the web app) | `src/ble/hub.ts` |
| Data saved on the phone (expo-sqlite key-value store) | `src/state/store.ts` |

The slope maths, roll model, tilt bands and Bluetooth packet parsing are **shared with the web app**: they live
in `../frontend/src/lib` and `../frontend/src/ble/protocol.js` and are re-exported from `src/core.ts`.
`metro.config.js` watches those folders. Tests for the shared maths: `cd ../frontend && npm test`.

## Run it

```bash
cd app
npm install
npx expo run:ios       # or: npx expo run:android  (needs Xcode / Android Studio)
# or build in the cloud:  npx eas-cli@latest build --profile development --platform ios
npx expo start         # then open the development build on the phone
```

Use **Try demo mode** on the Sticks screen to try everything without hardware. `npm run web` opens a browser
preview (demo mode only, no Bluetooth).

Checks: `npm run typecheck` and `npm run bundle-check` (bundles iOS and Android JavaScript).

The bundle identifier `com.greenfeet.app` in `app.json` is a placeholder; pick the final one before publishing.
