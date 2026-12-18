# MotorLand Motors LTD - Desktop Billing & Invoicing Studio (Windows App)

A dedicated Windows desktop application built with **Electron** for closing deals, generating UK motor trade compliant vehicle sales invoices, and maintaining a private sales ledger locally on the dealer's PC.

---

## 🔒 Confidentiality & Privacy Guarantee

- **Zero Cloud Billing Storage**: Customer names, phone numbers, home addresses, agreed transaction amounts, part-exchange values, finance agreements, and invoice numbers are **strictly stored on the local PC disk** (`%APPDATA%/showroom-desktop-billing/local_data/`).
- **Cloud Minimal Sync**: Once a deal is finalized, the app communicates with the live Supabase database **only to update the vehicle's status** (default: `sold`) and the sale timestamp.
- **Stock Disappearance**: Once marked as `sold`, the vehicle immediately disappears from the active showroom inventory list on the public web app and moves to the Sold section.

---

## 🚀 How to Run on Windows

### Quickest Way: Double-click Launcher
Simply double-click the included:
```cmd
launch-windows.bat
```

### Manual Command Line:
```bash
# 1. Open Terminal or CMD in desktop-app directory
cd desktop-app

# 2. Install dependencies (first time only)
npm install

# 3. Launch the desktop app
npm start
```

---

## 📦 Building a Standalone Windows `.exe`

To package this application into a portable Windows `.exe` or an NSIS Windows installer that can be distributed to clients:

```bash
cd desktop-app

# Build Windows 64-bit installer (.exe)
npm run build:win

# Or build a single Portable .exe (runs without installation)
npm run build:portable
```

The output will be placed in the `desktop-app/dist/` directory (e.g. `MotorLand Showroom Billing Studio Setup 1.0.0.exe` or `MotorLand Showroom Billing Studio 1.0.0.exe`).

---

## 📂 Where is Data Stored on the Windows PC?

All files are stored in the user's standard Windows application data folder:
- **Local Database Folder**:
  `%APPDATA%\showroom-desktop-billing\local_data\`
  - `deals.json`: Complete ledger of all closed deals and customer records.
  - `invoices.json`: Index of generated invoices.
  - `settings.json`: Dealership profile, VAT registration, address, and Supabase config.
- **Exported Invoices (PDF)**:
  `%APPDATA%\showroom-desktop-billing\invoices_pdf\`
  - Each deal automatically saves a clean A4 PDF (e.g., `INV-2026-0001_WN20XKL.pdf`).

You can open these folders anytime directly from the desktop app via **Settings > Open Folder**.

---

## 🛠 Features Overview

1. **Stock (Supabase & Local)**:
   - Fetches available inventory directly from Supabase.
   - Shows UK registration plate graphics, vehicle specs, bought price, and target advert price.
   - One-click "Bill Vehicle" button.
   - **Comprehensive Car-Level Export to Excel (.xlsx) & CSV**:
     - Exports all vehicle specifications (Reg, VIN, Make, Model, Fuel, Gearbox, Mileage, Bought Price, Total Cost, Target Price, Margin).
     - Exports refurbishment expense totals and itemized repair receipts (category, description, vendor garage, receipt ref, amount).
     - Exports seller details (name, phone, purchase location, investor code).
     - Exports buyer ledger details (buyer name, phone, email, address, postcode, ID number, agreed price, invoice number, payment breakdown).
     - Formats into a professional 3-sheet Microsoft Excel workbook (`Stock & Car Overview`, `Itemized Expenses`, and `Sales & Buyers Ledger`) or flat Universal CSV.
     - One-click "Open File" or "Show in Folder" saved directly in your PC Downloads folder.

2. **Deal Closing & Billing Studio**:
   - Customer details input (Name, Phone, Email, Address, Postcode, Driving Licence #).
   - Agreed price, warranty fee, admin fee, part exchange trade-in allowance.
   - Payment method breakdown: Cash, Bank Transfer / BACS, Card, Finance agreement.
   - Real-time reconciliation calculator (verifies if payment is fully settled, unsettled, or overpaid).
   - Status selector (defaults to `sold`).

3. **Statutory UK Sales Invoice Generation**:
   - Sequential invoice numbering (e.g. `INV-2026-0001`).
   - Official HMRC Secondhand Margin Scheme statement.
   - Vehicle specifications table with UK plate, VIN, engine size, fuel, mileage, and MOT.
   - Financial breakdown and payments ledger.
   - Buyer & dealer signature declaration block.
   - 1-click **Direct Print** or **Export to PDF**.

4. **Local Sales Ledger & KPI Dashboard**:
   - Summary of Total Local Revenue, Invoices Generated, Cash Collected, and Bank Transfers.
   - Searchable past invoices table with re-print and PDF download capabilities.
   - One-click full database backup (.json export).

5. **Legal Document & Contract Templates Studio**:
   - Full integration of the core dealership contract and compliance documents located in `doc-templates/`:
     1. **Vehicle Sales Invoice (Consolidated)** (2 Pages A4 • Unified Sales Invoice)
        - Replaces the 3 redundant invoice files (`1.Import Distance Sales- Invoice.pdf`, `1.Import Sales- Invoice.pdf`, and `2.Distance Sales- Invoice.pdf`) with one flexible template.
        - **Dynamic Checkboxes on the fly**:
          - *Distance Sale Toggle*: Toggles the statutory 14-day cancellation cooling-off rights clause above the Declaration box on Page 2.
          - *Import Vehicle Toggle*: Toggles the unconfirmed/unwarranted import mileage disclaimer note on Page 1.
          - *CarPlay Screen Upgrade*: Toggles the £200 fitted multimedia screen clause on Page 1.
          - *Admin Fee*: Toggles the £250 non-refundable admin fee clause on Page 1.
          - *6-Month Warranty*: Toggles the engine & gearbox warranty coverage and customer garage return clause on Page 1.
          - *Part-Exchange*: Toggles trade-in vehicle details and allowance valuation.
        - **1-Click Sale Configuration Presets**:
          - `Import Distance`: Remote sale of overseas/Japanese import.
          - `Import Showroom`: In-person dealership sale of imported vehicle.
          - `UK Distance`: Remote sale of UK domestic stock.
          - `UK Showroom`: In-person showroom sale of UK domestic vehicle.
     2. **MLM Trade & Spares Invoice** (2 Pages A4 • B2B Trade Sale / Clearance / Spares & Repairs)
     3. **Pre-Delivery Inspection (PDI) Sheet** (1 Page A4 • 20-category workshop safety check + bodywork diagram)
     4. **Customer Delivery Certificate** (1 Page A4 • Handover, £1/mile CRA 2015 return disclaimer, GDPR)
     5. **Customer Certificate for Non-Runners / Scrap** (1 Page A4 • Unroadworthy scrap acknowledgement)
     6. **Non-Refundable Deposit Agreement** (1 Page A4 • Vehicle reservation contract & 10-day window)
   - **Automatic Data Filling**: All vehicle blanks (Reg, Make, Model, VIN, Mileage, Colour) and customer blanks (Name, Phone, Address, Postcode, Price, Deposit) are auto-populated directly from Supabase inventory and deal records.
   - **Strict A4 Sizing**: Engineered with exact `@page { size: A4; margin: 0; }` and zero page-spillover so documents always print razor-sharp and fit on strictly 1 or 2 A4 pages without cutting off or blank pages.
   - **Export Options**:
     - **Save to Downloads**: Exports a clean vector PDF directly into your PC's standard Downloads folder (`<Reg>_<DocumentName>_<Timestamp>.pdf`).
     - **Print on A4**: Triggers native print dialog calibrated for A4 paper.
   - **Accessible In-Context**: Click **Create Docs** on any car in Stock, click **Create Docs for this Deal** in the Billing Studio, or click **Create Docs** in the Stock header.
