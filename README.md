<div align="center">
  <img src="assets/icon.png" alt="Larp Ledger Logo" width="110" />
  <h1>Larp Ledger</h1>
  <p><strong>A tactile, offline-first personal finance & card wallet app crafted in Sand & Antique Gold.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5" />
    <img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white" alt="CSS3" />
    <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript" />
    <img src="https://img.shields.io/badge/Capacitor-119EFF?style=for-the-badge&logo=capacitor&logoColor=white" alt="Capacitor Ready" />
  </p>
</div>

---

## ✨ Overview

**Larp Ledger** is a lightweight, zero-dependency personal finance tracker and digital card wallet built with vanilla HTML, CSS, and JavaScript. Designed with a warm **Sand & Antique Gold** palette (`#EFE8DC` & `#A88B4E`), spring-physics gesture navigation, and local-first storage, it runs smoothly both in mobile browsers and wrapped as a native Android/iOS app via Capacitor.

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
- **Fluid Gesture Navigation:** Custom touch/pointer swipe navigation between tabs, draggable bottom sheets, and an animated SVG intro splash screen.
- **100% Local & Private:** All financial records, card metadata, and salted PIN hashes stay strictly on-device via `localStorage`—no external servers, trackers, or API calls.

---

## 🗂️ Project Structure

```text
larp-ledger/
├── index.html          # Complete single-file application (UI, styles, state engine)
├── assets/
│   ├── icon.png        # App icon
│   ├── home.png        # Home dashboard preview
│   ├── wallet.png      # Card stack preview
│   ├── security.png    # Card flip & PIN screen preview
│   └── expense.png     # Bottom sheet expense modal preview
└── README.md
