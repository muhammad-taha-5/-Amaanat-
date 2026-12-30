<div align="center">

# Amaanat (أمانة)

### *Every Act of Kindness, Verified & Delivered*
**One Platform for Every Kind of Giving**

**React 18 &bull; Vite 5 &bull; Bootstrap 5 &bull; localStorage**

<img src="public/screencapture-localhost-5173-2026-12-22-22_26_58.png" alt="Amaanat home page preview" width="720" />

<sub>Home page design preview</sub>

<p dir="rtl" lang="ar"><strong>إِنَّ اللَّهَ يَأْمُرُكُمْ أَنْ تُؤَدُّوا الْأَمَانَاتِ إِلَىٰ أَهْلِهَا</strong></p>

*"Indeed, Allah commands you to render trusts to whom they are due."*

— Surah An-Nisa (4:58)

</div>

---

## 📖 Table of Contents

1. [Overview](#overview)
2. [Key Features & Welfare Categories](#key-features)
3. [Role-Based Portals](#role-based-portals)
4. [Workflow Diagrams](#workflow-diagrams)
5. [Shariah Compliance & Security Architecture](#shariah-compliance-security)
6. [Tech Stack](#tech-stack)
7. [Project Folder Structure](#project-folder-structure)
8. [Getting Started](#getting-started)
9. [Future Roadmap (Phase 2)](#future-roadmap)
10. [Author & License](#author-license)

---

<a name="overview"></a>

## 🌍 Overview

**Amaanat** is a welfare and charity management web application designed for **Pakistan**. Its frontend MVP demonstrates transparent giving, recipient verification and end-to-end donation tracking without an added platform fee. Four user roles work together in one shared portal:

- 🤲 **Donors**
- 🏠 **Verified Recipients (Mustahiqeen)**
- 🚴 **Field Volunteers**
- 🛡️ **NGO Administrators**

The application is designed to track every financial donation, ration kit, clothing parcel, medicine package and urgent blood request **from source to recipient**.

### The problem and our approach

| Problem | How Amaanat responds |
| --- | --- |
| Donors cannot see where money or goods went | Proof-based tracking: transaction IDs, receipts, pickup and delivery photos |
| Fake or duplicate beneficiaries | 1-to-1 CNIC binding and NGO manual verification |
| Zakat given to ineligible people (e.g. close family) | Lineage checks, Nisab screening, Sadat/Hashmi exemption screening |
| Platform fees reduce the amount received | Direct peer-to-peer transfers with zero deduction |
| Riders or volunteers misusing recipient data | Phone numbers and addresses stay masked until a task is accepted |

### Project status

| Phase | Status | Scope |
| --- | --- | --- |
| Phase 1 | ✅ Frontend MVP | Modular React + Vite application; browser-based persistence and interactive demonstrations; no backend hosting required |
| Phase 2 | 🚧 Planned | Node.js/FastAPI backend, PostgreSQL/MySQL, live SMS OTP, cloud media storage and hospital blood-bank API integration |

> **Important:** Phase 1 simulates verification, access control and payment-proof workflows. It does not process real payments or provide production-grade identity verification.

---

<a name="key-features"></a>

## ✨ Key Features & Welfare Categories

| # | Welfare category | Badge / verification focus | What it does |
| :---: | --- | --- | --- |
| 1 | 💰 **Financial & Zakat** | 100% Zakat Verified, zero fee deduction | Nisab and Zakat calculator; external direct transfer to the recipient’s CNIC-linked JazzCash, EasyPaisa or 24-character IBAN; digital payment proof |
| 2 | 🧺 **Food & Ration** | Utility Store Verified | Standardized dry ration kits that resist spoilage, voucher PINs, receipt verification, quantity tracking |
| 3 | 👕 **Clothes & Essentials** | Volunteer & OTP Verified | Seasonal clothing and household kits matched between donors, recipients and volunteers, with weight/capacity awareness |
| 4 | 🩸 **Urgent Blood SOS** | Blood group matching | Emergency matching of recipients, hospital requirements and nearby blood banks/donors, with prescription or hospital verification |
| 5 | 💊 **Medical & Medicine Aid** | Prescription & Zakat Verified | Dual fulfillment: direct PKR funds with duplicate-TID blocking OR physical medicine/equipment delivery via Volunteer with future-expiry guard, unopened safety check, and Shariah Zakat eligibility screening |

> The badges describe the app’s designed verification workflows and UI labels. In Phase 1, verification is simulated in the browser.

### Financial & Zakat highlights

- **Interactive Nisab and Zakat calculator** (`ZakatCalculatorForm.jsx`), shared by the eligibility page and the home-page modal.
- **Digital payment proof workflow** (`PaymentProofCard.jsx`):
  - Donors submit a unique **Transaction ID (TID)** and a **receipt screenshot** (`.jpg` / `.png`).
  - **Duplicate TID blocking** runs across `localStorage`.
  - Recipients choose **Confirm Payment Received** or **Report Missing / Partial Payment**.

---

<a name="role-based-portals"></a>

## 👥 Role-Based Portals

After login, `Dashboard.jsx` routes each user to their own portal, and `Navbar.jsx` updates dynamically.

### 🤲 Donor Portal — `DonorDashboard.jsx`

- Post new donations and view matched requests.
- Track live physical delivery progress with steppers (`VolunteerDeliveryCard.jsx`).
- Upload digital payment proofs (`PaymentProofCard.jsx`).
- Browse **Top-Rated Volunteers** (⭐ average rating, city, completed deliveries) and request a trusted rider.

### 🏠 Recipient Portal — `RecipientDashboard.jsx`

- Manage active aid requests and view verified payout accounts.
- See the **secret 6-digit Delivery OTP** (hidden from volunteers).
- Confirm cash/ration receipts, or report missing items and partial payments.
- **Rate volunteers (1–5 stars)** when a delivery completes.

### 🚴 Volunteer Portal — `VolunteerDashboard.jsx`

- View personal ⭐ **average rating**, **trust score** and **completed deliveries**.
- Set **Transport Mode & Max Weight Capacity** (`On Foot / Bicycle`: 5 kg, `Motorbike`: 15 kg, `Car / Rickshaw / Van`: 50 kg), automatically blocking overweight parcels on the Pickup Board.
- Browse the **Available Pickup Board** for physical deliveries (**Food, Clothes & Essentials, and Prescribed Medicines**).
- **Privacy-first masking:** full phone numbers and exact street addresses stay hidden until the volunteer clicks **Accept Task**.

### 🛡️ NGO Admin Command Center — `NgoVerificationQueue.jsx`

A protected, pre-seeded admin account (excluded from public signup) with four oversight tabs and live counters:

| Tab | Purpose |
| --- | --- |
| **Pending Account Verifications** | Review CNIC front/back and Mosque Imam / Nikah Khawan guarantor details (for deceased parents) |
| **Disputes & Complaints Inbox** | Clickable cards open `AdminDisputeModal.jsx`: an end-to-end case investigation tracing Donor → Volunteer → Recipient, with photos, TIDs, timestamps, quick-copy contact buttons, resolution notes and **Suspend / Flag User** enforcement |
| **All Users Directory** | Searchable, filterable database of all donors, recipients and volunteers (`AdminUserDirectory.jsx`) |
| **All Donations & Entries** | Complete platform-wide audit log |

---

<a name="workflow-diagrams"></a>

## 🔄 Workflow Diagrams

### 1. Physical Chain of Custody (Food, Clothes & Essentials, and Prescribed Medicines)

```mermaid
flowchart LR
    A(["Donor posts donation"]) --> B["1. Assigned<br/>Volunteer accepts task"]
    B --> C["2. Picked Up<br/>📸 Pickup photo required"]
    C --> D["3. In Transit"]
    D --> E["4. Delivered<br/>📸 Delivery photo +<br/>🔐 Recipient's 6-digit OTP"]
    E --> F{"Recipient confirms?"}
    F -->|"Yes"| G["✅ Trust score increases<br/>Recipient rates volunteer ⭐"]
    F -->|"Dispute"| H["⚠️ Admin investigation<br/>Penalty / account flag"]

    classDef start fill:#0f766e,stroke:#115e59,color:#ffffff
    classDef stage fill:#dbeafe,stroke:#2563eb,color:#172554
    classDef check fill:#fef3c7,stroke:#d97706,color:#451a03
    classDef success fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef warning fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    class A start
    class B,C,D,E stage
    class F check
    class G success
    class H warning
```

```text
Assigned ──► Picked Up ──► In Transit ──► Delivered
              (photo)                     (photo + secret OTP)
```

### 2. Digital Payment Proof (Zakat & Medical Aid)

```mermaid
flowchart TD
    A(["Donor opens a verified request"]) --> B["Sends money directly to recipient<br/>JazzCash / EasyPaisa / IBAN"]
    B --> C["Submits Transaction ID + receipt screenshot"]
    C --> D{"TID already used?"}
    D -->|"Yes"| E["❌ Blocked: duplicate TID"]
    D -->|"No"| F["Proof stored and sent to recipient"]
    F --> G{"Recipient checks account"}
    G -->|"Received"| H["✅ Confirm Payment Received"]
    G -->|"Missing or partial"| I["⚠️ Report Missing / Partial Payment"]
    I --> J["Admin dispute queue"]

    classDef start fill:#0f766e,stroke:#115e59,color:#ffffff
    classDef stage fill:#dbeafe,stroke:#2563eb,color:#172554
    classDef check fill:#fef3c7,stroke:#d97706,color:#451a03
    classDef success fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef warning fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    class A start
    class B,C,F stage
    class D,G check
    class H success
    class E,I,J warning
```

---

<a name="shariah-compliance-security"></a>

## 🛡️ Shariah Compliance & Security Architecture

### Shariah Zakat integrity (`zakatRules.js`, `FamilyVerificationSection.jsx`)

- **Structured family lineage verification:** mandatory **Father and Mother CNICs**, optional **Spouse and adult children CNICs**. The prototype uses these records to screen transfers involving family relationships according to its configured eligibility rules.
- **Sadat / Hashmi exemption screening.**
- **NGO manual verification queue** with Mosque Imam / Nikah Khawan guarantor details when parents are deceased (`NgoGuarantorSection.jsx`).
- **Nisab screening** before a recipient is treated as eligible.

### Anti-fraud safeguards

| Safeguard | Detail |
| --- | --- |
| **1-to-1 CNIC binding** | 13-digit Pakistani CNIC format validation (`12345-1234567-1`); prevents duplicate accounts across emails and phone numbers |
| **Role lock** | One CNIC maps to one role: a donor cannot also register as a recipient |
| **4-step chain of custody** | Assigned → Picked Up (photo) → In Transit → Delivered (photo + OTP) |
| **Trust score engine** | Automatic increments on verified delivery; penalties and flags on disputes |
| **Duplicate TID blocking** | Same transaction ID cannot be reused |
| **Privacy masking** | Volunteers see full contact and address only after accepting a task |

### Authentication hardening (`AuthContext.jsx`)

- 6-digit **OTP verification modal** (`OtpVerificationModal.jsx`) for signup and email update (simulated SMS in Phase 1).
- **Failed-login rate limiting and lockout.**
- **Account suspension enforcement.**
- Role-based access control through `ProtectedRoute.jsx` and `Dashboard.jsx`.

> ⚠️ **Phase 1 note:** because data lives in the browser's `localStorage`, these rules demonstrate the intended workflows but are **not production-grade security**. Real enforcement moves to the server in Phase 2.

---

<a name="tech-stack"></a>

## 🧰 Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | **React.js**: functional components, Hooks, Context API (`AuthContext`) |
| Build tool | **Vite** |
| Styling | **Bootstrap 5**, custom **CSS Modules**, responsive UI |
| Routing | React Router (nested routes, protected routes) |
| Persistence | Browser **`localStorage`** with Base64 image-proof handling, `QuotaExceededError` guards and simulated SMS/OTP workflows |
| Architecture | Modular, component-based, strict **RBAC**, with business rules separated into utilities (`zakatRules.js`, `storage.js`) |

---

<a name="project-folder-structure"></a>

## 📁 Project Folder Structure

The supplied source layout lists 56 files. Components are
grouped below by their responsibilities for easier navigation. The headings
in square brackets are logical groups, not additional physical directories.

```text
src/
├── main.jsx                      # Entry point (BrowserRouter + AuthProvider)
├── App.jsx                       # All URL routes
├── index.css                     # Global styles
│
├── context/
│   └── AuthContext.jsx           # Login, signup, session, demo seeding, volunteer status
│
├── utils/
│   ├── storage.js                # localStorage, kits, demo seeding, anti-fraud strikes
│   └── zakatRules.js             # calculateZakat, lineage rules, hidden-asset check
│
├── pages/
│   ├── Home.jsx                  # Hero, 5 category cards, How Amaanat Works
│   ├── Home.module.css
│   ├── Login.jsx                 # Email or CNIC login, rate limit, quick test accounts
│   ├── Signup.jsx                # CNIC, family, guarantor, payment account, OTP
│   ├── Category.jsx              # Category router (/category/:id)
│   ├── ZakatEligibility.jsx      # Zakat eligibility page
│   ├── Dashboard.jsx             # Role-based dashboard switcher (/dashboard)
│   └── NgoVerificationQueue.jsx  # Admin command center (/ngo-verification)
│
└── components/
    ├── Layout.jsx
    ├── Navbar.jsx
    ├── ProtectedRoute.jsx
    ├── CategoryCard.jsx
    ├── AccountSecuritySettings.jsx
    │
    ├── [Auth & verification]
    │   ├── FamilyVerificationSection.jsx
    │   ├── NgoGuarantorSection.jsx
    │   └── OtpVerificationModal.jsx
    │
    ├── [Zakat & financial]
    │   ├── FinancialZakatSection.jsx      # Zakat vs Sadaqah modes
    │   ├── ZakatCalculatorForm.jsx
    │   ├── ZakatModal.jsx
    │   ├── PaymentProofCard.jsx           # TID + screenshot + confirm/dispute
    │   └── DonationModal.jsx
    │
    ├── [Urgent Blood SOS]
    │   ├── BloodSosPortal.jsx
    │   ├── BloodSosForm.jsx
    │   └── BloodSosAccordionBody.jsx
    │
    ├── [Food & Ration]
    │   ├── FoodRationPortal.jsx
    │   ├── FoodRationRequestForm.jsx
    │   ├── FoodRationDonorForm.jsx
    │   ├── FoodRationModals.jsx
    │   └── FoodRationAccordionBody.jsx
    │
    ├── [Clothes & Essentials]
    │   ├── ClothesEssentialsPortal.jsx
    │   ├── ClothesRequestForm.jsx
    │   ├── ClothesDonorForm.jsx
    │   ├── ClothesModals.jsx
    │   └── ClothesAccordionBody.jsx
    │
    ├── [Medical & Medicine Aid]
    │   ├── MedicalAidPortal.jsx
    │   ├── MedicalRequestForm.jsx
    │   ├── MedicalDonorForm.jsx
    │   ├── MedicalModals.jsx
    │   └── MedicalAccordionBody.jsx
    │
    ├── [Shared delivery & tracking]
    │   ├── DonationAccordionItem.jsx
    │   ├── DeliveryStepperTracker.jsx
    │   └── VolunteerDeliveryCard.jsx
    │
    ├── [Admin]
    │   ├── AdminDisputeModal.jsx
    │   └── AdminUserDirectory.jsx
    │
    └── dashboards/
        ├── DonorDashboard.jsx
        ├── RecipientDashboard.jsx
        └── VolunteerDashboard.jsx
```

### How the pieces connect

- `main.jsx` wraps the app in `AuthProvider`. On start, `AuthContext.jsx` loads demo data from `storage.js`.
- `App.jsx` renders every route inside `Layout.jsx` (Navbar + Footer), with `ProtectedRoute.jsx` on pages that need a login.
- `Category.jsx` picks the portal from the URL:

| Route | Portal |
| --- | --- |
| `/category/zakat` | `FinancialZakatSection.jsx` → `PaymentProofCard.jsx` |
| `/category/blood` | `BloodSosPortal.jsx` |
| `/category/food` | `FoodRationPortal.jsx` |
| `/category/clothes` | `ClothesEssentialsPortal.jsx` |
| `/category/medical` | `MedicalAidPortal.jsx` |

- `Dashboard.jsx` switches on `user.role`: `donor`, `receiver`, `volunteer` or `admin`.
- `DonationAccordionItem.jsx` loads the right body by category (payment proof, blood, food, clothes or medical), and adds `VolunteerDeliveryCard.jsx` for active physical deliveries.

---

<a name="getting-started"></a>

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18 or newer
- npm

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/muhammad-taha-5/-Amaanat-.git
cd -Amaanat-

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Open the local URL printed in the terminal (usually `http://localhost:5173`).

### 🔑 Demo credentials and test flows

The app seeds demo data on first load. These credentials are intended only for the local demonstration environment. The **Login** page also has a **Quick Test Accounts** panel for the Donor, Recipient and Volunteer demos.

| Role | How to test |
| --- | --- |
| 🛡️ **NGO Admin** (pre-seeded) | Email: `admin@amaanat.pk`, Password: `Admin1234?`. Review pending verifications, disputes, the user directory and the audit log. |
| 🤲 **Donor** | Use **Donor Quick Login** (or sign up as Donor). Post a donation, upload a payment proof, track a delivery. |
| 🏠 **Recipient** | Email: `shazia.demo@amaanat.pk` or `fatima.demo@amaanat.pk`, Password: `Test@1234` (or use Quick Test Accounts). Post a request, view the secret OTP, confirm receipt, rate the volunteer. |
| 🚴 **Volunteer** | Email: `bilal.volunteer@amaanat.pk`, Password: `Test@1234` (or use Quick Test Accounts). Set transport capacity, accept a task from the Pickup Board, upload photos, complete delivery with the OTP. |

> 💡 **Suggested end-to-end demo:** Donor posts a clothes donation → Volunteer accepts it from the Pickup Board → Volunteer uploads the pickup photo → marks it in transit → Recipient reads out the 6-digit OTP → Volunteer enters OTP and delivery photo → Recipient rates the volunteer.
>
> Use **fake CNIC numbers** while testing. Everything is stored in your own browser, and clearing site data resets the app.

---

<a name="future-roadmap"></a>

## 🗺️ Future Roadmap (Phase 2)

**Production backend and integrations**

- [ ] **Backend API:** FastAPI or Node.js (Express) with JWT authentication
- [ ] **Relational database:** PostgreSQL or MySQL, replacing `localStorage`
- [ ] **Live SMS gateway:** real OTP delivery instead of simulation
- [ ] **Cloud object storage:** S3 or Cloudinary for CNIC scans, receipts and delivery photos, replacing Base64 in the browser
- [ ] **Real-time hospital blood-bank API** integration for Urgent Blood SOS
- [ ] Server-side enforcement of CNIC binding, rate limiting and duplicate-TID checks
- [ ] Admin audit logging, notifications and reporting


---

<a name="author-license"></a>
## 👤 Author & License

**Muhammad Taha Khuwaja**

[![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/muhammad-taha-5 "Visit my GitHub profile")
[![LinkedIn](https://img.shields.io/badge/LinkedIn-FFFFFF?style=for-the-badge&logo=linkedin&logoColor=0A66C2)](https://www.linkedin.com/in/muhammad-taha-khuwaja-/ "Connect with me on LinkedIn")

Released under the **MIT License**. See the `LICENSE` file for details.

<div align="center">

*Amaanat: Every Act of Kindness, Verified & Delivered.* 🤍

</div>

