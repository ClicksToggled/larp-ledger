# Build Larp Ledger as an APK (Windows)

You need: Node.js 22 or newer, and the latest Android Studio (it bundles Java and the Android SDK).
The app icon, app name and launch screen are already inside this project. You do not add anything.

## 1. Get the code and sync
Clone the repo (`git clone https://github.com/ClicksToggled/larp-ledger.git`) or download it as a ZIP
from GitHub and unzip it. Open a terminal in the `larp-ledger` folder and run:

    npm install
    npx cap sync android

## 2. Open in Android Studio
Either run `npx cap open android`, or open Android Studio, choose Open, and select the
`android` folder inside `larp-ledger` (the one that contains build.gradle).
Wait for Gradle sync to finish (progress bar at the bottom disappears). First time takes several minutes.

## 3. Clean, then build
- Build > Clean Project
- Build > Generate App Bundles or APKs > Generate APKs
  (older versions: Build > Build Bundle(s) / APK(s) > Build APK(s))
- Click "locate" in the popup when it finishes.

The file is: android/app/build/outputs/apk/debug/app-debug.apk

## 4. Install on your phone
- Install the new APK over the old one. This keeps your data.
- Copy app-debug.apk to your phone (USB, Google Drive, or email to yourself) and open it.
- Allow "Install unknown apps" for the app you opened it from, then install.
- Open "Larp Ledger".

Or with USB debugging on:  adb install -r android/app/build/outputs/apk/debug/app-debug.apk

## Test on the laptop instead
Android Studio > Device Manager > Create Device > start it, then drag app-debug.apk onto the emulator.

## Changing the app later
Edit www/index.html, run `npx cap sync android`, then build again.

## Notes
- Your data (name, balance, activity, cards, PIN, theme) is saved twice on the phone:
  in the app's web storage and in Android's native app storage. If one copy is lost
  or damaged, the app restores from the other. A backup of the previous save is also kept.
- Updating the app (installing a new APK over the old one) keeps all data. Do NOT uninstall first.
  Only uninstall if Android refuses the update, and know that uninstalling wipes the data.
- Android Auto Backup is enabled for the native copy, so with Google backup turned on
  in your phone settings, data can come back after a reinstall or on a new phone.
- The PIN is stored as a salted hash. It is a screen lock, not strong encryption.
- This is a debug build for personal use. A Play Store release needs a signed release build.
