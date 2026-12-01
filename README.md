<div align="center">
  <img src="assets/icon.png" alt="Larp Ledger Logo" width="110" />
  <h1>Larp Ledger</h1>
  <p><strong>A tactile, offline-first personal finance & card wallet app.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5" />
    <img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white" alt="CSS3" />
    <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript" />
    <img src="https://img.shields.io/badge/Capacitor-119EFF?style=for-the-badge&logo=capacitor&logoColor=white" alt="Capacitor Ready" />
  </p>
</div>

---

## ✨ Overview

**Larp Ledger** is a lightweight personal finance tracker and digital card wallet built with vanilla HTML, CSS, and JavaScript, and packaged as a native Android app with Capacitor. It ships with seven hand-tuned color palettes, spring-physics gesture navigation, and local-first storage, so it runs smoothly both in mobile browsers and as an installable APK.

---

## 📥 Download

Grab the latest **`app-debug.apk`** from the [**Releases**](https://github.com/ClicksToggled/larp-ledger/releases/latest) page, copy it to your phone, allow *Install unknown apps* for the app you open it from, and install.

> **Updating?** Install the new APK over the old one. **Don't uninstall first** — uninstalling wipes your data.

---

## 📱 Screenshots

<div align="center">
  <table>
    <tr>
      <td align="center"><strong>Home Dashboard</strong></td>
      <td align="center"><strong>Card Wallet Stack</strong></td>
      <td align="center"><strong>PIN-Protected Details</strong></td>
      <td align="center"><strong>Expense Entry Sheet</strong></td>
    </tr>
    <tr>
      <td><img src="assets/home.png" alt="Home Dashboard" width="210" /></td>
      <td><img src="assets/wallet.png" alt="Card Wallet Stack" width="210" /></td>
      <td><img src="assets/security.png" alt="PIN-Protected Details" width="210" /></td>
      <td><img src="assets/expense.png" alt="Expense Entry Sheet" width="210" /></td>
    </tr>
  </table>
</div>

---

## 🚀 Key Features

- **Metallic Savings Card & Monthly Budget Bar:** Interactive 3D tilt-reactive balance card displaying real-time `LKR` savings, monthly spending progress, and quick income/expense actions.
- **Activity Ledger with Gesture Editing:** Unified chronological feed of incomes and expenses linked to specific cards, supporting **long-press to edit or delete** entries with automatic balance recalculation.
- **Interactive Stacked Card Wallet:** Scroll-expanding and drag-to-reorder card stack supporting Visa and Mastercard networks across custom metallic finishes.
- **SHA-256 PIN-Protected Card Flip:** 3D card-flip animation gated by a salted **Web Crypto SHA-256** 4-digit PIN pad to reveal emergency lost/stolen bank hotlines while never storing sensitive CVV numbers.
- **Seven Color Palettes:** Switch the whole app (hero card, wallet cards, splash screen, navigation) from **Options → Color palette**. Your choice is remembered and applied before the first paint, so there's no flash of the wrong theme.
- **Fluid Gesture Navigation:** Custom touch/pointer swipe navigation between tabs, draggable bottom sheets, and an animated SVG intro splash screen.
- **100% Local & Private:** All financial records, card metadata, theme choice and salted PIN hashes stay strictly on-device — no external servers, trackers, or API calls.
- **Double-Saved Data:** On Android, data is written both to web storage and to native app storage (Capacitor Preferences), with a backup of the previous save. If one copy is lost or damaged, the app restores from the other. Android Auto Backup is enabled for the native copy.

---

## 🎨 Palettes

| Palette | Swatches |
| --- | --- |
| **Original** (Sand & Antique Gold) | `#EFE8DC` `#E6CB80` `#A88B4E` `#4A3F33` |
| **Coral Velvet** | `#FFF3E6` `#FFC6A8` `#FF7B6B` `#B14E3C` |
| **Mint Breeze** | `#E8FFF1` `#B8F2D6` `#3ED3A4` `#0E8F6E` |
| **Forest Glow** (dark) | `#0B2D1B` `#4E7A4A` `#D9A652` `#EEF1D6` |
| **Aurora Blend** | `#FFE3E8` `#E7D6FF` `#C6CFFF` `#8EB7FF` |
| **Ivory Taupe** | `#FAF6EC` `#E6D8C8` `#A89A8C` `#3A3732` |
| **Sunset Drift** | `#FFD8B4` `#E76A3C` `#C0809B` `#4B2145` |

---

## 🗂️ Project Structure

```text
larp-ledger/
├── www/
│   └── index.html          # Complete single-file application (UI, styles, state engine)
├── android/                # Capacitor Android project (open this folder in Android Studio)
├── capacitor.config.json   # App id (com.senuka.finance), name, splash color
├── package.json            # Capacitor dependencies
├── BUILD-APK.md            # Step-by-step APK build guide for Windows
├── assets/                 # README images (icon + screenshots)
└── README.md
```

---

## 🛠️ Build It Yourself

Requires **Node.js 22+** and **Android Studio** (which bundles Java 21 and the Android SDK).

```bash
npm install
npx cap sync android
cd android
./gradlew assembleDebug        # Windows: gradlew.bat assembleDebug
```

The APK lands in `android/app/build/outputs/apk/debug/app-debug.apk`. See [BUILD-APK.md](BUILD-APK.md) for the Android Studio route and install tips.

**Changing the app:** edit `www/index.html`, run `npx cap sync android`, then build again.

> The PIN is stored as a salted hash — it's a screen lock, not strong encryption. Builds are debug-signed for personal use; a Play Store release would need a signed release build.
