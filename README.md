<div align="center">

# ðŸ•Œ Amaanat (Ø£Ù…Ø§Ù†Ø©)

### *Every Act of Kindness, Verified & Delivered*
**One Platform for Every Kind of Giving**

**React 18 &bull; Vite 5 &bull; Bootstrap 5 &bull; localStorage**

<img src="public/screencapture-localhost-5173-2026-12-22-22_26_58.png" alt="Amaanat home page preview" width="720" />

<sub>Home page design preview</sub>

> **Ø¥ÙÙ†ÙŽÙ‘ Ø§Ù„Ù„ÙŽÙ‘Ù‡ÙŽ ÙŠÙŽØ£Ù’Ù…ÙØ±ÙÙƒÙÙ…Ù’ Ø£ÙŽÙ†Ù’ ØªÙØ¤ÙŽØ¯ÙÙ‘ÙˆØ§ Ø§Ù„Ù’Ø£ÙŽÙ…ÙŽØ§Ù†ÙŽØ§ØªÙ Ø¥ÙÙ„ÙŽÙ‰Ù° Ø£ÙŽÙ‡Ù’Ù„ÙÙ‡ÙŽØ§**
> *"Indeed, Allah commands you to render trusts to whom they are due."* â€” Surah An-Nisa (4:58)

</div>

---

## ðŸ“– Table of Contents

1. [Overview](#-overview)
2. [Key Features & Welfare Categories](#-key-features--welfare-categories)
3. [Role-Based Portals](#-role-based-portals)
4. [Workflow Diagrams](#-workflow-diagrams)
5. [Shariah Compliance & Security Architecture](#-shariah-compliance--security-architecture)
6. [Tech Stack](#-tech-stack)
7. [Project Folder Structure](#-project-folder-structure)
8. [Getting Started](#-getting-started)
9. [Future Roadmap (Phase 2)](#-future-roadmap-phase-2)
10. [Author & License](#-author--license)

---

## ðŸŒ Overview

**Amaanat** is a transparent, zero-platform-fee, NGO-grade welfare and charity management web platform built for **Pakistan**. It connects four groups on one fraud-resistant portal:

- ðŸ¤² **Donors**
- ðŸ  **Verified Recipients (Mustahiqeen)**
- ðŸš´ **Field Volunteers**
- ðŸ›¡ï¸ **NGO Administrators**

Every rupee, ration kit, clothing parcel, medicine package and urgent blood donation is tracked **from source to recipient**.

### The problem

| Problem | How Amaanat responds |
|---|---|
| Donors cannot see where money or goods went | Proof-based tracking: transaction IDs, receipts, pickup and delivery photos |
| Fake or duplicate beneficiaries | 1-to-1 CNIC binding and NGO manual verification |
| Zakat given to ineligible people (e.g. close family) | Lineage checks, Nisab screening, Sadat/Hashmi exemption screening |
| Platform fees reduce the amount received | Direct peer-to-peer transfers with zero deduction |
| Riders or volunteers misusing recipient data | Phone numbers and addresses stay masked until a task is accepted |

### Project status

> âœ… **Phase 1 complete: Frontend MVP and interactive simulation.**
> Built as a modular React + Vite application backed by `localStorage`, so it can be demonstrated and evaluated standalone with no backend hosting.
> ðŸš§ **Phase 2 planned:** Node.js/FastAPI backend, PostgreSQL/MySQL, real SMS OTP gateway, cloud media storage and live hospital blood-bank APIs.

---

## âœ¨ Key Features & Welfare Categories

| # | Category | Badge | What it does |
|---|---|---|---|
| 1 | ðŸ’° **Financial & Zakat** | 100% Zakat Verified, zero fee deduction | Nisab and Zakat calculator, direct transfer to the recipient's CNIC-linked JazzCash, EasyPaisa or 24-character IBAN, digital payment proof |
| 2 | ðŸ§º **Food & Ration** | Utility Store Verified | Standardized dry ration kits that resist spoilage, voucher PINs, receipt verification, quantity tracking |
| 3 | ðŸ‘• **Clothes & Essentials** | Volunteer & OTP Verified | Seasonal clothing and household kits matched between donors, recipients and volunteers, with weight/capacity awareness |
| 4 | ðŸ©¸ **Urgent Blood SOS** | Blood group matching | Emergency matching of recipients, hospital requirements and nearby blood banks/donors, with prescription or hospital verification |
| 5 | ðŸ’Š **Medical & Medicine Aid** | Verified payment and receipts | Help with medicines, surgeries and hospital bills, with payment and receipt tracking |

### Financial & Zakat highlights

- **Interactive Nisab and Zakat calculator** (`ZakatCalculatorForm.jsx`), shared by the eligibility page and the home-page modal.
- **Digital payment proof workflow** (`PaymentProofCard.jsx`):
  - Donors submit a unique **Transaction ID (TID)** and a **receipt screenshot** (`.jpg` / `.png`).
  - **Duplicate TID blocking** runs across `localStorage`.
  - Recipients choose **Confirm Payment Received** or **Report Missing / Partial Payment**.

---

## ðŸ‘¥ Role-Based Portals

After login, `Dashboard.jsx` routes each user to their own portal, and `Navbar.jsx` updates dynamically.

### ðŸ¤² Donor Portal: `DonorDashboard.jsx`
- Post new donations and view matched requests.
- Track live physical delivery progress with steppers (`VolunteerDeliveryCard.jsx`).
- Upload digital payment proofs (`PaymentProofCard.jsx`).
- Browse **Top-Rated Volunteers** (â­ average rating, city, completed deliveries) and request a trusted rider.

### ðŸ  Recipient Portal: `RecipientDashboard.jsx`
- Manage active aid requests and view verified payout accounts.
- See the **secret 6-digit Delivery OTP** (hidden from volunteers).
- Confirm cash/ration receipts, or report missing items and partial payments.
- **Rate volunteers (1â€“5 stars)** when a delivery completes.

### ðŸš´ Volunteer Portal: `VolunteerDashboard.jsx`
- View personal â­ **average rating**, **trust score** and **completed deliveries**.
- Browse the **Available Pickup Board** for physical donations (Food & Ration, Clothes & Essentials).
- **Privacy-first masking:** full phone numbers and exact street addresses stay hidden until the volunteer clicks **Accept Task**.

### ðŸ›¡ï¸ NGO Admin Command Center: `NgoVerificationQueue.jsx`
A protected, pre-seeded admin account (excluded from public signup) with four oversight tabs and live counters:

| Tab | Purpose |
|---|---|
| **Pending Account Verifications** | Review CNIC front/back and Mosque Imam / Nikah Khawan guarantor details (for deceased parents) |
| **Disputes & Complaints Inbox** | Clickable cards open `AdminDisputeModal.jsx`: an end-to-end case investigation tracing Donor â†’ Volunteer â†’ Recipient, with photos, TIDs, timestamps, quick-copy contact buttons, resolution notes and **Suspend / Flag User** enforcement |
| **All Users Directory** | Searchable, filterable database of all donors, recipients and volunteers (`AdminUserDirectory.jsx`) |
| **All Donations & Entries** | Complete platform-wide audit log |

---

## ðŸ”„ Workflow Diagrams

### 1. Physical Chain of Custody (Food, Clothes & Essentials)

```mermaid
flowchart LR
    A([Donor posts donation]) --> B[1. Assigned<br/>Volunteer accepts task]
    B --> C[2. Picked Up<br/>ðŸ“¸ Pickup photo required]
    C --> D[3. In Transit]
    D --> E[4. Delivered<br/>ðŸ“¸ Delivery photo +<br/>ðŸ” Recipient's 6-digit OTP]
    E --> F{Recipient confirms?}
    F -- Yes --> G[âœ… Trust score increases<br/>Recipient rates volunteer â­]
    F -- Dispute --> H[âš ï¸ Admin investigation<br/>Penalty / account flag]
```

```text
Assigned â”€â”€â–º Picked Up â”€â”€â–º In Transit â”€â”€â–º Delivered
              (photo)                     (photo + secret OTP)
```

### 2. Digital Payment Proof (Zakat & Medical Aid)

```mermaid
flowchart TD
    A([Donor opens a verified request]) --> B[Sends money directly to recipient<br/>JazzCash / EasyPaisa / IBAN]
    B --> C[Submits Transaction ID + receipt screenshot]
    C --> D{TID already used?}
    D -- Yes --> E[âŒ Blocked: duplicate TID]
    D -- No --> F[Proof stored and sent to recipient]
    F --> G{Recipient checks account}
    G -- Received --> H[âœ… Confirm Payment Received]
    G -- Missing or partial --> I[âš ï¸ Report Missing / Partial Payment]
    I --> J[Admin dispute queue]
```

---

## ðŸ›¡ï¸ Shariah Compliance & Security Architecture

### Shariah Zakat integrity (`zakatRules.js`, `FamilyVerificationSection.jsx`)
- **Structured family lineage verification:** mandatory **Father and Mother CNICs**, optional **Spouse and adult children CNICs**. This blocks Zakat transfers between ineligible ascendants, descendants and spouses.
- **Sadat / Hashmi exemption screening.**
- **NGO manual verification queue** with Mosque Imam / Nikah Khawan guarantor details when parents are deceased (`NgoGuarantorSection.jsx`).
- **Nisab screening** before a recipient is treated as eligible.

### Anti-fraud safeguards
| Safeguard | Detail |
|---|---|
| **1-to-1 CNIC binding** | Strict 13-digit Pakistani CNIC validation (`12345-1234567-1`); prevents duplicate accounts across emails and phone numbers |
| **Role lock** | One CNIC maps to one role: a donor cannot also register as a recipient |
| **4-step chain of custody** | Assigned â†’ Picked Up (photo) â†’ In Transit â†’ Delivered (photo + OTP) |
| **Trust score engine** | Automatic increments on verified delivery; penalties and flags on disputes |
| **Duplicate TID blocking** | Same transaction ID cannot be reused |
| **Privacy masking** | Volunteers see full contact and address only after accepting a task |

### Authentication hardening (`AuthContext.jsx`)
- 6-digit **OTP verification modal** (`OtpVerificationModal.jsx`) for signup and email update (simulated SMS in Phase 1).
- **Failed-login rate limiting and lockout.**
- **Account suspension enforcement.**
- Role-based access control through `ProtectedRoute.jsx` and `Dashboard.jsx`.

> âš ï¸ **Phase 1 note:** because data lives in the browser's `localStorage`, these rules demonstrate the intended workflows but are **not production-grade security**. Real enforcement moves to the server in Phase 2.

---

## ðŸ§° Tech Stack

| Layer | Technology |
|---|---|
| Framework | **React.js**: functional components, Hooks, Context API (`AuthContext`) |
| Build tool | **Vite** |
| Styling | **Bootstrap 5**, custom **CSS Modules**, responsive UI |
| Routing | React Router (nested routes, protected routes) |
| Persistence | Browser **`localStorage`** with Base64 image-proof handling, `QuotaExceededError` guards and simulated SMS/OTP workflows |
| Architecture | Modular, component-based, strict **RBAC**, with business rules separated into utilities (`zakatRules.js`, `storage.js`) |

---

## ðŸ“ Project Folder Structure

`src/` contains **50 files**.

```text
src/
â”œâ”€â”€ main.jsx                      # Entry point (BrowserRouter + AuthProvider)
â”œâ”€â”€ App.jsx                       # All URL routes
â”œâ”€â”€ index.css                     # Global styles
â”‚
â”œâ”€â”€ context/
â”‚   â””â”€â”€ AuthContext.jsx           # Login, signup, session, demo seeding, volunteer status
â”‚
â”œâ”€â”€ utils/
â”‚   â”œâ”€â”€ storage.js                # localStorage, kits, demo seeding, anti-fraud strikes
â”‚   â””â”€â”€ zakatRules.js             # calculateZakat, lineage rules, hidden-asset check
â”‚
â”œâ”€â”€ pages/
â”‚   â”œâ”€â”€ Home.jsx (+ Home.module.css)   # Hero, 5 category cards, How Amaanat Works
â”‚   â”œâ”€â”€ Login.jsx                 # Email or CNIC login, rate limit, quick test accounts
â”‚   â”œâ”€â”€ Signup.jsx                # CNIC, family, guarantor, payment account, OTP
â”‚   â”œâ”€â”€ Category.jsx              # Category router (/category/:id)
â”‚   â”œâ”€â”€ ZakatEligibility.jsx      # Zakat eligibility page
â”‚   â”œâ”€â”€ Dashboard.jsx             # Role-based dashboard switcher (/dashboard)
â”‚   â””â”€â”€ NgoVerificationQueue.jsx  # Admin command center (/ngo-verification)
â”‚
â””â”€â”€ components/
    â”œâ”€â”€ Layout.jsx, Navbar.jsx, ProtectedRoute.jsx, CategoryCard.jsx
    â”œâ”€â”€ AccountSecuritySettings.jsx
    â”‚
    â”œâ”€â”€ Auth & verification
    â”‚   â”œâ”€â”€ FamilyVerificationSection.jsx
    â”‚   â”œâ”€â”€ NgoGuarantorSection.jsx
    â”‚   â””â”€â”€ OtpVerificationModal.jsx
    â”‚
    â”œâ”€â”€ Zakat & financial
    â”‚   â”œâ”€â”€ FinancialZakatSection.jsx      # Zakat vs Sadaqah modes
    â”‚   â”œâ”€â”€ ZakatCalculatorForm.jsx
    â”‚   â”œâ”€â”€ ZakatModal.jsx
    â”‚   â”œâ”€â”€ PaymentProofCard.jsx           # TID + screenshot + confirm/dispute
    â”‚   â””â”€â”€ DonationModal.jsx
    â”‚
    â”œâ”€â”€ Urgent Blood SOS
    â”‚   â”œâ”€â”€ BloodSosPortal.jsx
    â”‚   â”œâ”€â”€ BloodSosForm.jsx
    â”‚   â””â”€â”€ BloodSosAccordionBody.jsx
    â”‚
    â”œâ”€â”€ Food & Ration
    â”‚   â”œâ”€â”€ FoodRationPortal.jsx
    â”‚   â”œâ”€â”€ FoodRationRequestForm.jsx
    â”‚   â”œâ”€â”€ FoodRationDonorForm.jsx
    â”‚   â”œâ”€â”€ FoodRationModals.jsx
    â”‚   â””â”€â”€ FoodRationAccordionBody.jsx
    â”‚
    â”œâ”€â”€ Clothes & Essentials
    â”‚   â”œâ”€â”€ ClothesEssentialsPortal.jsx
    â”‚   â”œâ”€â”€ ClothesRequestForm.jsx
    â”‚   â”œâ”€â”€ ClothesDonorForm.jsx
    â”‚   â”œâ”€â”€ ClothesModals.jsx
    â”‚   â””â”€â”€ ClothesAccordionBody.jsx
    â”‚
    â”œâ”€â”€ Shared delivery & tracking
    â”‚   â”œâ”€â”€ DonationAccordionItem.jsx
    â”‚   â”œâ”€â”€ DeliveryStepperTracker.jsx
    â”‚   â””â”€â”€ VolunteerDeliveryCard.jsx
    â”‚
    â”œâ”€â”€ Admin
    â”‚   â”œâ”€â”€ AdminDisputeModal.jsx
    â”‚   â””â”€â”€ AdminUserDirectory.jsx
    â”‚
    â””â”€â”€ dashboards/
        â”œâ”€â”€ DonorDashboard.jsx
        â”œâ”€â”€ RecipientDashboard.jsx
        â””â”€â”€ VolunteerDashboard.jsx
```

### How the pieces connect

- `main.jsx` wraps the app in `AuthProvider`. On start, `AuthContext.jsx` loads demo data from `storage.js`.
- `App.jsx` renders every route inside `Layout.jsx` (Navbar + Footer), with `ProtectedRoute.jsx` on pages that need a login.
- `Category.jsx` picks the portal from the URL:

| Route | Portal |
|---|---|
| `/category/zakat` | `FinancialZakatSection.jsx` â†’ `PaymentProofCard.jsx` |
| `/category/blood` | `BloodSosPortal.jsx` |
| `/category/food` | `FoodRationPortal.jsx` |
| `/category/clothes` | `ClothesEssentialsPortal.jsx` |
| `/category/medical` | `Category.jsx` list + `PaymentProofCard.jsx` |

- `Dashboard.jsx` switches on `user.role`: `donor`, `receiver`, `volunteer` or `admin`.
- `DonationAccordionItem.jsx` loads the right body by category (payment proof, blood, food or clothes), and adds `VolunteerDeliveryCard.jsx` for active physical deliveries.

---

## ðŸš€ Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) 18 or newer
- npm

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/muhammad-taha-5/Amaanat.git
cd Amaanat

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Open the local URL printed in the terminal (usually `http://localhost:5173`).

### ðŸ”‘ Demo credentials and test flows

The app seeds demo data on first load. The **Login** page also has a **Quick Test Accounts** panel for the Donor, Recipient and Volunteer demos.

| Role | How to test |
|---|---|
| ðŸ›¡ï¸ **NGO Admin** (pre-seeded) | Email: `admin@amaanat.pk`, Password: `Admin1234?`. Review pending verifications, disputes, the user directory and the audit log. |
| ðŸ¤² **Donor** | Use Quick Test Accounts, or sign up as Donor. Post a donation, upload a payment proof, track a delivery. |
| ðŸ  **Recipient** | Use Quick Test Accounts, or sign up as Recipient. Post a request, view the secret OTP, confirm receipt, rate the volunteer. |
| ðŸš´ **Volunteer** | Use Quick Test Accounts. Accept a task from the Pickup Board, upload photos, complete delivery with the OTP. |

> ðŸ’¡ **Suggested end-to-end demo:** Donor posts a clothes donation â†’ Volunteer accepts it from the Pickup Board â†’ Volunteer uploads the pickup photo â†’ marks it in transit â†’ Recipient reads out the 6-digit OTP â†’ Volunteer enters OTP and delivery photo â†’ Recipient rates the volunteer.
>
> Use **fake CNIC numbers** while testing. Everything is stored in your own browser, and clearing site data resets the app.

---

## ðŸ—ºï¸ Future Roadmap (Phase 2)

**Production backend and integrations**

- [ ] **Backend API:** FastAPI or Node.js (Express) with JWT authentication
- [ ] **Relational database:** PostgreSQL or MySQL, replacing `localStorage`
- [ ] **Live SMS gateway:** real OTP delivery instead of simulation
- [ ] **Cloud object storage:** S3 or Cloudinary for CNIC scans, receipts and delivery photos, replacing Base64 in the browser
- [ ] **Real-time hospital blood-bank API** integration for Urgent Blood SOS
- [ ] Server-side enforcement of CNIC binding, rate limiting and duplicate-TID checks
- [ ] Admin audit logging, notifications and reporting

---

## ðŸ‘¤ Author & License

**Muhammad Taha Khuwaja**
GitHub: [@muhammad-taha-5](https://github.com/muhammad-taha-5)

Released under the **MIT License**. See the `LICENSE` file for details.

<div align="center">

*Amaanat: Every Act of Kindness, Verified & Delivered.* ðŸ¤

</div>
