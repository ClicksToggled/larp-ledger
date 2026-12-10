<div align="center">

<img src="docs/assets/icon.png" alt="Larp Ledger icon" width="84" />

# Larp Ledger

**A tactile, offline-only savings ledger and card wallet for Android, built as one HTML file.**

<sub>A personal build: made for my own phone, my own money in LKR, and nobody else's servers.</sub>

**[Download the latest APK](https://github.com/ClicksToggled/larp-ledger/releases/latest)** · current version **1.7**

<br />

[![Platform](https://img.shields.io/badge/platform-Android%207.0%2B%20(API%2024)-3DDC84?style=flat-square&logo=android&logoColor=white)](#-local-setup--build)
[![Capacitor](https://img.shields.io/badge/Capacitor-8-119EFF?style=flat-square&logo=capacitor&logoColor=white)](https://capacitorjs.com)
[![Stack](https://img.shields.io/badge/stack-vanilla%20HTML%20·%20CSS%20·%20JS-F7DF1E?style=flat-square&logo=javascript&logoColor=black)](www/index.html)
[![Storage](https://img.shields.io/badge/storage-localStorage%20%2B%20SharedPreferences-A88B4E?style=flat-square)](#-architecture--tech-stack)
[![Network](https://img.shields.io/badge/network%20calls-none-4A3F33?style=flat-square)](#-overview--motivation)
[![Build](https://img.shields.io/badge/build-personal-8A6F3A?style=flat-square)](BUILD-APK.md)
[![CI](https://img.shields.io/github/actions/workflow/status/ClicksToggled/larp-ledger/android.yml?style=flat-square&label=apk%20build)](https://github.com/ClicksToggled/larp-ledger/actions/workflows/android.yml)

[Overview](#-overview--motivation) · [Showcase](#-interactive-ui-showcase) · [Architecture](#-architecture--tech-stack) · [Features](#-features) · [Setup](#-local-setup--build)

<br />

<img src="docs/assets/hero-showcase.webp" alt="Three phones running Larp Ledger: Forest Glow home screen with a tilting savings card, the Original theme logging and then deleting an expense, and the Aurora Blend wallet stack spreading as it scrolls" width="880" />

</div>

---

## ✦ Overview & Motivation

Most finance apps want an account, a bank connection and a subscription before they'll show you a number. I wanted the opposite: open the app, see **one savings balance in LKR**, log an expense in two taps, and keep my cards' **lost-or-stolen hotlines** behind a PIN so they're there when a card goes missing.

Larp Ledger does just that:

- **Savings balance**, plus a bar for how much of it went out **this calendar month**.
- **Income and expenses**, each expense optionally tagged to one of my cards (by last four digits).
- **A card wallet** that holds only network, bank, last four digits and the bank's hotline. No full numbers, no CVV.
- **Subscriptions** with their next charge date and a reminder before each renewal.
- **HNB bank SMS** turned into transactions automatically, read only on the phone.
- **Everything stays on the phone.** The app makes no network requests, and the data is written to two separate stores so a WebView wipe doesn't take it with it.

The whole UI is three plain files in [`www/`](www): `index.html` (markup), `styles.css` (styles and the nine themes) and `app.js` (logic), with no framework and no bundler. [Capacitor 8](https://capacitorjs.com) wraps it as a native Android app.

---

## ✦ Interactive UI Showcase

<div align="center">
  <img src="docs/assets/feature-flow.webp" alt="Card detail screen: tapping Flip card opens a PIN pad, entering four digits flips the card in 3D to reveal the emergency hotline, then Show front flips it back" width="720" />
</div>

<br />

**Card detail: the PIN-gated flip** (above)

- **Flip card** opens a 4-digit pad. The first time, you set a PIN and confirm it. If the two entries don't match, you get the toast *"PINs didn't match. Try again"*.
- The PIN is salted (16 random bytes), hashed with **SHA-256 via Web Crypto** and compared to the stored hash. The plain PIN is never saved.
- On a match, the card turns over with a `rotateY(180deg)` flip (0.7 s, `backface-visibility: hidden`). The back shows a magnetic stripe, the **Emergency** hotline and a note that the CVV is never stored.
- **Show front** turns it back. **Remove card** asks for a second tap within 3 s.

**Every screen and state**

| Screen / surface | What you see and do |
|---|---|
| **Intro splash** | Dashed construction guides fade in on a dark field, a warm bloom swells and settles to gold, and the splash wipes away (≈2.7 s hold + 1.3 s mask wipe). It follows the active theme. |
| **Welcome** (first launch) | Two steps. *"What should I call you?"* with a name field; **Continue** appears once you type. On Continue the keyboard goes down first, the form settles, and your name rises into the next step's heading. Step two asks *"How much is in your savings right now?"* with the app's own number pad (live thousands separators, up to two decimals) and **Skip for now**. The Android back button returns to the name. On finish your name glides into its place on Home and the amount glides into the balance card while Home builds in around them; each copy is swapped for the real text in the same frame, so nothing flickers. |
| **Home** | Time-of-day greeting, your name, and an initials avatar (tap it to rename). The **savings card** is a metallic gradient with a slow light sweep. Press and drag on it to tilt it in 3D (`rotateX/rotateY` that follows your finger, plus a highlight under it). **Income** / **Expense** buttons and the **Recent activity** feed sit below. |
| **Recent activity** | Incomes (`↑`, `+LKR`) and expenses (receipt icon, `−LKR`) newest first, with the date and `•••• 1234` or *No card*. **Long-press a row for 480 ms** to open its edit sheet (with a short vibration where supported). |
| **Bottom sheets** | Expenses (list + add form with a card picker), Add income, Edit activity, Your name, Options, Color palette, Update balance, Add card. **Swipe a sheet left or right** to dismiss it (past 28% of the width, or a quick flick). The sheet follows your finger and slides out. You can also drag the grab bar or title **down more than 120 px**, or tap the dimmed backdrop. Vertical scrolling and drags that start in a text field are left alone. |
| **Edit activity** | Change the amount, note/source and card. Saving or deleting recalculates the savings balance. **Delete** turns red with *"Tap again to delete"* and disarms after 3 s. |
| **Options → Color palette** | A 2-column grid of the 9 themes with previews and swatches. The switch uses the View Transitions API when available, and the system-bar style follows (dark bars for *Forest Glow* and *Burgundy Shades*). The **app icon follows the theme**: once you leave the app, the home-screen icon changes to that theme's icon (Android only). |
| **Options → Bank SMS** | Switch on **Update automatically** to add each HNB transaction the moment its SMS arrives, with one Android permission prompt. Card purchases, online payments and ATM withdrawals become expenses, and money credited becomes income. The savings balance is set to the balance HNB reports in its newest alert, so it matches your account. You pick which wallet card purchases are linked to, by default the one whose last four digits match the account. **Add alerts from the last 30 days** imports alerts already in your inbox; older alerts are listed but don't move the balance, since the bank's balance already includes them. Alerts that were already added are skipped, and a card alert and an account alert for the same payment count once. |
| **Subscriptions tab** | Folder-shaped tiles, one per subscription (Spotify, Netflix, iCloud+ …) with the price per month, week or year, the next charge date and a countdown chip. Known services get their brand colour; others get a soft colour from the name. The header totals the monthly cost. Tap **+** or a tile to add or edit: name, amount, billing cycle, **start date**, card and when to be reminded (on the day, 1 day, 3 days or a week before, or never). The next charge is shown as you edit. Subscriptions renewing within 7 days also appear on Home. |
| **Subscription page** | Tap a folder and it grows into the header of its own page: next charge and countdown, what it has cost this year, the reminder setting, the card it's paid with and the last six charges. **Edit subscription** opens the form; back (or the Android back button) shrinks the header into its folder again. |
| **Motion (v1.7)** | The balance **rolls digit by digit** to its new value while the difference floats off the card. New activity rows slide in with a short gold glow. An HNB alert that arrives while Home is open drops in as a dark pill showing who and how much, travels down into Recent activity and becomes the row, tagged *From HNB SMS* for a few seconds. The spending bar fills from zero when Home opens, with a **marker for what you'd spent by this day last month**, the overshoot past it in rust and a line saying how far ahead or behind you are. Sheets rise on a spring while the screen behind sinks back and darkens, their rows following a beat apart; dragging the handle reverses it with your finger. Tabs: the nav pill stretches toward the new tab, pages slide in from that side with their blocks staggered, and the icon hops. Buttons and rows squish, ripple from the touch point and spring back. Messages grow out of a small pill at the top with a drawn icon (tick, bell, bank or warning) and a timer line; swipe up to dismiss. Everything respects *Reduce motion*. |
| **Options → Clear everything** | Two-tap confirm, then removes every copy of the data on the phone (main and backup slots, the native mirror, queued SMS, scheduled reminders) and starts again at the welcome screen. SMS messages themselves are untouched. |
| **Cards wallet** | Cards stack 40 px apart and **spread to 110 px as you scroll**. Drag the front card **down** to send it to the back, or drag a back card **up** to bring it forward. Tap a card to open its detail screen. |
| **Navigation** | Floating pill nav (Home / Cards / Subscriptions). Tabs switch as your finger lands. The indicator's two edges each ride a spring, the leading one stiffer, so it stretches across on the way and pulls its tail in when it arrives; a new tap mid-flight retargets it from where it is at the same speed, so rapid taps never snap or restart it. During a fast run of taps pages simply slide, without the staggered entrance. **Swipe horizontally** to switch tabs. Both screens move 1:1 with your finger, side by side, and the nav indicator follows. Release past 30% of the width, or flick, to commit. The settle animation's speed matches your flick. At an edge the screen rubber-bands. A card's detail screen swipes back to Cards. The Android **back button** closes a sheet, then goes Detail → Cards, Cards or Subscriptions → Home, then exits. |

---

## ✦ What's new in 1.7

Everything since 1.4, which was the last full release:

| Version | Added |
|---|---|
| **1.5** | **Bank SMS (HNB).** Transaction alerts become expenses and income, and the balance follows the one HNB reports. |
| **1.6** | **Subscriptions tab** with renewal reminders, **Update automatically** for bank SMS, and **Options → Clear everything**. |
| **1.7** | **Motion throughout:** the balance rolls to new values, new rows glow in, HNB alerts arrive as a pill that becomes the row, sheets lift with depth, buttons ripple, and messages appear as a status pill. **Spending pace** on the balance card, compared with the same day last month. **A page for each subscription.** **Tab switching** on a spring that copes with fast taps. **A two-step welcome**: your name, then your starting balance, both gliding into place on Home. |
| **1.8 (beta)** | **Piggy peek**, a new app icon and mascot, in every theme's colours. |

## ✦ Features

- **One balance, real arithmetic.** Amounts are rounded to 2 decimals and capped at 1 trillion. Expenses subtract and incomes add. Editing or deleting an entry reverses its effect exactly.
- **Monthly spend bar.** *Spent this month* sums the current month's expenses. A thin marker shows what you'd spent by the same day and time last month, the stretch past it turns rust, and a line underneath says how much more or less that is (hidden until there's a previous month to compare). The bar fills to `spent / (savings + spent)`.
- **Card-linked expenses.** Expenses can reference a card by its last four digits. The wallet supports **Visa** and **Mastercard**, in three rotating card finishes.
- **Nine themes**, each a full set of CSS custom properties plus per-component overrides:

  | Theme | `--bg` | `--gold` | `--ink` |
  |---|---|---|---|
  | Original (Sand & Antique Gold) | ![](https://img.shields.io/badge/-%23EFE8DC-EFE8DC?style=flat-square) | ![](https://img.shields.io/badge/-%23A88B4E-A88B4E?style=flat-square) | ![](https://img.shields.io/badge/-%234A3F33-4A3F33?style=flat-square) |
  | Coral Velvet | ![](https://img.shields.io/badge/-%23FFF1E8-FFF1E8?style=flat-square) | ![](https://img.shields.io/badge/-%23E0675A-E0675A?style=flat-square) | ![](https://img.shields.io/badge/-%234E211B-4E211B?style=flat-square) |
  | Mint Breeze | ![](https://img.shields.io/badge/-%23EEFBF4-EEFBF4?style=flat-square) | ![](https://img.shields.io/badge/-%232FB58C-2FB58C?style=flat-square) | ![](https://img.shields.io/badge/-%230F3B30-0F3B30?style=flat-square) |
  | Forest Glow (dark) | ![](https://img.shields.io/badge/-%230F2A1C-0F2A1C?style=flat-square) | ![](https://img.shields.io/badge/-%23D9A652-D9A652?style=flat-square) | ![](https://img.shields.io/badge/-%23EEF1D6-EEF1D6?style=flat-square) |
  | Aurora Blend | ![](https://img.shields.io/badge/-%23F8F3FF-F8F3FF?style=flat-square) | ![](https://img.shields.io/badge/-%238EB7FF-8EB7FF?style=flat-square) | ![](https://img.shields.io/badge/-%233B2D5C-3B2D5C?style=flat-square) |
  | Ivory Taupe | ![](https://img.shields.io/badge/-%23F6F1E8-F6F1E8?style=flat-square) | ![](https://img.shields.io/badge/-%23A89A8C-A89A8C?style=flat-square) | ![](https://img.shields.io/badge/-%233A3732-3A3732?style=flat-square) |
  | Sunset Drift | ![](https://img.shields.io/badge/-%23FFF2E8-FFF2E8?style=flat-square) | ![](https://img.shields.io/badge/-%23E76A3C-E76A3C?style=flat-square) | ![](https://img.shields.io/badge/-%234B2145-4B2145?style=flat-square) |
  | Burgundy Velvet | ![](https://img.shields.io/badge/-%23FBF0F3-FBF0F3?style=flat-square) | ![](https://img.shields.io/badge/-%23D88A9E-D88A9E?style=flat-square) | ![](https://img.shields.io/badge/-%2342001F-42001F?style=flat-square) |
  | Burgundy Shades (dark) | ![](https://img.shields.io/badge/-%232B0014-2B0014?style=flat-square) | ![](https://img.shields.io/badge/-%23E8A3B6-E8A3B6?style=flat-square) | ![](https://img.shields.io/badge/-%23F2D5DE-F2D5DE?style=flat-square) |

  An inline script in `<head>` applies the saved theme **before first paint**, so the screen never flashes the default palette.
- **Subscription reminders.** A notification at 9:00 before each renewal, for example *Spotify renews tomorrow: LKR 1,450.00 will be charged to •••• 2146 on Saturday, Dec 12.* The next six renewals of each subscription are scheduled with Android's alarm service, so reminders keep coming even if the app isn't opened, and they are put back after a reboot or an update. Renewals keep the start date's day, clamped in short months (Jan 31 → Feb 28).
- **Bank SMS (HNB).** Transaction alerts from the sender `HNB` are read on the phone, even while the app is closed, and added the next time the app opens (or at once if it is open). Each SMS is remembered by a hash, so nothing is counted twice. The SMS are read only on the phone and never sent anywhere; OTPs and foreign-currency alerts are ignored. Dates come from the alert, checked against when the SMS arrived.

  | Alert | Becomes |
  |---|---|
  | `HNB SMS ALERT:PURCHASE / INTERNET / ATM … Location:… Amount(Approx.):… LKR … Date:… Time:…` | Expense named after the merchant (`ATM · …` for ATM), dated from the alert |
  | `LKR … credited to Ac No:… on dd/mm/yy hh:mm:ss Reason:…` | Income (`ECOM REV` → *Online refund*, `SALARY` → *Salary*, `CEFT` → *Bank transfer*) |
  | `LKR … debited from Ac No:…` | Expense |
  | `Your Balance in Ac No … Balance as at … is LKR …` | Updates the balance only |

- **Data that doesn't disappear** (details under [Architecture](#-architecture--tech-stack)):
  - Every save is validated.
  - The previous save is kept as a backup.
  - Every save is mirrored to Android native storage, which Android Auto Backup covers.
- **An app icon for every theme.** The icon is **Piggy peek**, the app's mascot: a minimal piggy bank silhouette in profile, rising from the corner, with one eye, a pointed ear and a coin slot on its back. Each theme has its own colours of it: a gradient from the theme's light tone through its gold, and the pig in a near-black of the theme's ink (on Forest Glow and Burgundy Shades the ground is the theme's gold or pink, so the dark pig still stands out). The icon follows whichever theme you pick.

  <img src="docs/assets/theme-icons.png" alt="Piggy peek in the nine theme colours, in theme order: Original, Coral Velvet, Mint Breeze, Forest Glow, Aurora Blend, Ivory Taupe, Sunset Drift, Burgundy Velvet, Burgundy Shades" width="720" />

  Every icon is an adaptive icon, with the pig's eye, ear, snout and coin slot inside the 66 dp safe zone, so nothing is cut off under circle, squircle or rounded-square masks. Each also has legacy square and round PNGs for every density.
- **Smooth on Android WebView.** Off-screen tabs get `visibility:hidden`, ambient animations pause while a sheet is open, while Home is hidden, or mid-swipe. Gesture updates are batched into one `requestAnimationFrame` per frame and use only `transform`, and `prefers-reduced-motion` turns the loops off.

---

## ✦ Architecture & Tech Stack

| Layer | What's used | Where |
|---|---|---|
| **UI** | Semantic HTML + hand-written CSS (custom properties, layered-gradient "glass" surfaces, 3D transforms, CSS transitions) and the Web Animations API for the intro splash and the shared-element flights (welcome name and balance, subscription folders, SMS arrivals). The nav indicator runs on a small spring simulation in `requestAnimationFrame`. Light haptics use `navigator.vibrate` (`VIBRATE` permission). Everything has a *Reduce motion* fallback. No framework, no build step. | [`www/index.html`](www/index.html) |
| **State management** | One in-memory `state` object (`name`, `savings`, `expenses[]`, `incomes[]`, `cards[]`, `salt`, `pinHash`, `theme`, `savedAt`, `sms` = Bank SMS on/off, linked card, processed SMS ids, `subs[]` = name, amount, cycle, start date, card, reminder). Every action mutates it, calls `save()`, then re-renders with `refreshAll()` / `renderStack()`. | `www/index.html` `<script>` |
| **Local storage (primary)** | `localStorage` key `finance-tracker-v1`, the previous save in `finance-tracker-v1-backup`, and unreadable data quarantined in `finance-tracker-v1-corrupt`. Every read goes through a `clean()` sanitizer. Calls `navigator.storage.persist()`. | `load()`, `save()`, `clean()` |
| **Local storage (mirror)** | [`@capacitor/preferences`](https://capacitorjs.com/docs/apis/preferences) `^8.0.1` → Android SharedPreferences (`CapacitorStorage.xml`). On launch, a newer native copy (by `savedAt`) wins and the page reloads with it. | `mirror()`, `nativeRestore()` |
| **Backup** | Android Auto Backup + device transfer, scoped to `CapacitorStorage.xml` only. | [`backup_rules.xml`](android/app/src/main/res/xml/backup_rules.xml), [`data_extraction_rules.xml`](android/app/src/main/res/xml/data_extraction_rules.xml) |
| **Security** | Web Crypto `crypto.subtle.digest('SHA-256')` over `salt:pin`, with a 16-byte salt from `crypto.getRandomValues`. It's a screen lock, not encryption. | `hashPin()`, `newSalt()` |
| **Native shell** | Capacitor 8: `@capacitor/core` + `@capacitor/android` (locked at 8.6.3). `LedgerActivity extends BridgeActivity` and registers `AppIconPlugin`. It is launched through one `activity-alias` per theme. The default alias (Original) keeps the old `.MainActivity` name, so existing shortcuts keep working. App ID `com.senuka.finance`, served over `https://localhost`. | [`capacitor.config.json`](capacitor.config.json), [`android/`](android) |
| **Key plugins** | [`@capacitor/app`](https://capacitorjs.com/docs/apis/app) `^8.0.0` (hardware back button, `pause` → save, `resume` → refresh greeting). The built-in **SystemBars** plugin handles CSS inset handling and light/dark bar style per theme. | `capacitor.config.json` → `plugins.SystemBars` |
| **Theme icons** | A small custom plugin, `AppIcon`. The page calls `setIcon({icon: theme})` on launch and on every theme change (`syncIcon()`). On `onStop`, the plugin enables that theme's `activity-alias` and disables the rest with `DONT_KILL_APP`. | [`AppIconPlugin.java`](android/app/src/main/java/com/senuka/finance/AppIconPlugin.java), [`AndroidManifest.xml`](android/app/src/main/AndroidManifest.xml) |
| **Renewal reminders** | `RemindersPlugin` takes the full list from the page (`set({items})`, `syncReminders()`), and `ReminderStore` turns each into an `AlarmManager.setAndAllowWhileIdle` alarm. `ReminderReceiver` posts the notification (channel *Subscription renewals*, `POST_NOTIFICATIONS`), and `BootReceiver` reschedules after `BOOT_COMPLETED` / `MY_PACKAGE_REPLACED`. | [`RemindersPlugin.java`](android/app/src/main/java/com/senuka/finance/RemindersPlugin.java), `subNext()` / `reminderItems()` |
| **Bank SMS** | `SmsReceiver` listens for `SMS_RECEIVED` (`RECEIVE_SMS`) and queues bodies from `HNB`. `SmsBankPlugin` lets the page drain the queue (`pending` / `ack`), fires an `sms` event while the app is open, and reads recent inbox alerts (`READ_SMS`). `parseHNB()` in the page turns each body into a transaction. | [`SmsReceiver.java`](android/app/src/main/java/com/senuka/finance/SmsReceiver.java), [`SmsBankPlugin.java`](android/app/src/main/java/com/senuka/finance/SmsBankPlugin.java), `parseHNB()` / `smsApply()` |
| **Android toolchain** | `compileSdk`/`targetSdk` 36, `minSdk` 24, AGP 8.13.0, Gradle 8.14.3, AndroidX SplashScreen 1.2.0 (launch color `#0E0B08`). | [`variables.gradle`](android/variables.gradle), [`build.gradle`](android/build.gradle) |
| **CI / releases** | GitHub Actions: Node 22 + Temurin JDK 21. Builds a signed release APK when keystore secrets exist (debug APK otherwise), uploads it as an artifact, and publishes a GitHub Release on `v*` tags. | [`.github/workflows/android.yml`](.github/workflows/android.yml) |

### Data flow

```mermaid
flowchart LR
  subgraph UI["www/app.js"]
    A["Gestures & taps<br/>sheets · long-press · swipe · drag"] --> B["state mutation<br/>addExpense · saveEdit · addCard · setTheme …"]
    B --> R["refreshAll() / renderStack()"]
  end
  B --> S["save()"]
  S -->|"validate via clean()<br/>skip if unchanged"| LS[("localStorage<br/>finance-tracker-v1")]
  S -->|"previous copy"| BK[("finance-tracker-v1-backup")]
  S --> M["mirror()"]
  M -->|"@capacitor/preferences"| SP[("SharedPreferences<br/>CapacitorStorage.xml")]
  SP -.->|"Android Auto Backup"| G[("Google backup")]
  L["App launch: load()"] -->|"main, else backup"| LS
  L --> N["nativeRestore()"]
  N -->|"newer savedAt → restore + reload"| SP
```

Saves also fire on `visibilitychange`, `pagehide` and Capacitor's `pause` event. `save()` refuses to overwrite a non-empty store with an empty state.

### Repository layout

```text
finance-app/
├── www/
│   ├── index.html                 # Markup and the before-first-paint theme script
│   ├── styles.css                 # Styles and the 9 themes
│   └── app.js                     # State, storage, gestures, rendering
├── android/                       # Capacitor Android project
│   ├── app/build.gradle           # versionCode/Name from env, optional release signing
│   ├── app/src/main/
│   │   ├── AndroidManifest.xml    # backup rules, theme launcher aliases, SMS + reminder receivers, permissions
│   │   ├── java/com/senuka/finance/
│   │   │   ├── LedgerActivity.java  # BridgeActivity, registers the three plugins
│   │   │   ├── AppIconPlugin.java   # switches the launcher icon to the theme on app stop
│   │   │   ├── SmsReceiver.java     # queues incoming SMS from HNB, even with the app closed
│   │   │   ├── SmsStore.java        # the on-device queue (SharedPreferences)
│   │   │   ├── SmsBankPlugin.java   # queue, 30-day inbox import and SMS permission for the page
│   │   │   ├── RemindersPlugin.java # subscription reminders + notification permission
│   │   │   ├── ReminderStore.java   # schedules alarms, posts the notification
│   │   │   └── ReminderReceiver.java, BootReceiver.java  # alarm fired / reschedule after reboot
│   │   └── res/                   # 9 theme launcher icons, splash, xml/backup_rules.xml …
│   └── variables.gradle           # SDK levels & AndroidX versions
├── docs/assets/                   # README icons + animated showcases
├── .github/workflows/android.yml  # CI: build APK, release on v* tags
├── capacitor.config.json          # appId, appName, webDir, SystemBars, androidScheme
├── package.json                   # Capacitor 8 dependencies (Node ≥ 22)
├── BUILD-APK.md                   # Step-by-step Android Studio guide (Windows)
└── README.md
```

---

## ✦ Local Setup & Build

**Prerequisites:** Node.js **22+** (`engines` in `package.json`) and a recent **Android Studio**, which bundles the Android SDK and a JDK (CI builds with JDK 21).

### 1. Install and sync

```bash
npm install
npx cap sync android
```

`cap sync` copies `www/` into `android/app/src/main/assets/public` and registers the plugins. Re-run it after every change in `www/`.

### 2. Run or build

```bash
# Open in Android Studio, then Build ▸ Generate App Bundles or APKs ▸ Generate APKs
npx cap open android

# …or run straight on a connected device / emulator
npx cap run android
```

Command-line debug build and install:

```bash
cd android
./gradlew assembleDebug          # Windows: .\gradlew.bat assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

> **Updating keeps your data.** Install the new APK over the old one. Uninstalling first wipes both copies; only the native copy can come back through Android Auto Backup (if Google backup is on).

### 3. Quick UI iteration (no Android)

`www/` is self-contained. Open `www/index.html` in a desktop browser and it renders inside a 390 × 844 phone frame. Native-only pieces (the Preferences mirror, the back button, system bars) are feature-detected and skipped.

### Environment variables (optional)

The app itself needs **no** configuration. These are read only by the Android build:

| Variable | Used by | Purpose |
|---|---|---|
| `VERSION_CODE`, `VERSION_NAME` | `android/app/build.gradle` | Version stamped into the APK (defaults `1` / `1.0`; CI sets them from the run number or tag) |
| `KEYSTORE_PATH`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` | `android/app/build.gradle` | Release signing. Alternatively, put `storeFile`, `storePassword`, `keyAlias`, `keyPassword` in a git-ignored `android/keystore.properties`. |

```bash
cd android
./gradlew assembleRelease        # signed if a keystore is configured
```

### Releases via GitHub Actions

Every push to `main` builds an APK (download it from the run's *Artifacts*). Pushing a `v*` tag also publishes a GitHub Release:

```bash
git tag v1.0.1 && git push origin v1.0.1
```

For signed builds, set the repository secrets `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS` and `KEY_PASSWORD`. Keep the same key from release to release so each APK installs over the last one without losing data.

<div align="center">
<br />
<sub>Larp Ledger · personal build · amounts in LKR · no accounts, no servers, no trackers</sub>
</div>
