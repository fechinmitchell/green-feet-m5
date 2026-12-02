# Putting Green Feet on the App Store and Google Play

The app in this folder is ready to build with Expo's build service (EAS).
Everything below is done from your own computer, once.

## 1. Accounts you need

| Account | Cost | Why |
| --- | --- | --- |
| [Expo](https://expo.dev/signup) | Free (30 builds a month) | Builds the iPhone and Android apps in the cloud |
| [Apple Developer Program](https://developer.apple.com/programs/enroll/) | US$99 a year | Needed for TestFlight and the App Store |
| [Google Play Console](https://play.google.com/console/signup) | US$25 once | Needed for Google Play |

Apple can take a day or two to approve a new developer account.

## 2. Set up the build tool (5 minutes)

```bash
npm install -g eas-cli
cd app
npm ci
eas login          # your Expo account
eas init           # links this folder to a new Expo project (adds its id to app.json; commit that)
```

## 3. Try it on your own phone first

```bash
eas build --profile preview --platform android   # gives you an .apk link: open it on an Android phone
eas build --profile preview --platform ios       # asks you to sign in to Apple and register your iPhone
```

The preview build is the real app with real Bluetooth, so you can test the sticks.
For iPhone, `eas device:create` registers your phone first (scan the QR code it shows).

## 4. Store builds

```bash
eas build --profile production --platform all
eas submit --platform ios       # sends it to App Store Connect / TestFlight
eas submit --platform android   # sends it to Google Play (the first upload must be done by hand in Play Console)
```

Version numbers go up by themselves on each production build.

## 5. What the store listings need

- **Name:** Green Feet. **Subtitle:** Learn to read greens with your feet.
- **Category:** Sports.
- **Privacy policy URL:** `https://<your site>/privacy` (the page is built into the app and site).
- **Description:** say it is a *practice aid* for the practice green and practice rounds, and that slope-measuring devices aren't allowed in competition (Rules of Golf 4.3).
- **Data collected** (Apple "App Privacy" / Google "Data safety"): name, email and practice history, *only if the person creates an account*; used for app functionality; not used for tracking; can be deleted in the app (Settings › Delete my account).
- **For the reviewers:** "The app works without the hardware: on the Connect sticks screen, tap *Try demo mode*." Apple and Google can't test with real sticks, so this matters.
- **Screenshots:** iPhone 6.9", iPad 13" and Android phone. The website at phone and tablet width gives you the same screens.

## 6. App identity

- iPhone bundle id and Android package: `com.fechinmitchell.greenfeet` (in `app.json`). They can't be changed after the first store upload, so change them now if you'd like a different one.
- Icon and splash: `assets/` (made from the Green Feet artwork; replace with final branding any time).

## 7. Google sign-in inside the phone apps (later)

Email sign-in works in the phone apps already. Google sign-in on the website works now.
To add the Google button to the phone apps:

1. In Firebase › Project settings, add an **iOS app** and an **Android app** with the id above.
2. For Android, add the SHA-1 fingerprint that `eas credentials` shows for the production key.
3. Send the iOS client id and the web client id (Google Cloud › APIs & Services › Credentials) and we'll switch on the native Google button.

## 8. Firebase checklist

- Authentication › Sign-in method: **Google** and **Email/Password** on.
- Authentication › Settings › Authorised domains: your live site address and each preview address.
- Firestore › Rules: the contents of `firestore.rules` in this folder, published.
