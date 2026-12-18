# MotorLand Motors LTD - Showroom Acquisition & Expense Management System

A showroom management web application designed for UK car dealerships to manage the end-to-end lifecycle of purchasing vehicles from local vendors/sellers in the UK, logging post-purchase refurbishment expenses (bodywork, tyres, repairs, valeting, MOT), and calculating live break-even investment totals and profit margins.

---

## Key Features

1. **UK Vehicle Acquisition Tracking**:
   - Stores full UK specifications: British Registration Plate (e.g. `WP19 XDF`), Make, Model, Year, Mileage, Engine Number, VIN, Condition rating, Wheels/Tyres spec.
   - Captures local UK seller/vendor details (Name, contact phone, and town/county).
   - Records initial capital purchase price in GBP (£).

2. **Refurbishment & Post-Purchase Expense Ledger**:
   - Categorized expenses:
     - 🎨 Body Work & Paint
     - 🔧 Mechanical & Engine Repairs
     - 🛞 Tyres & Alloy Wheel Refurbishment
     - ✨ Detailing & Valeting
     - 📋 MOT & Roadworthiness Testing
     - 🔩 Spare Parts & Accessories
     - 🚚 Vehicle Transport & Recovery Collection
     - 💼 Miscellaneous Expenses
   - Captures garage/vendor name, receipt/invoice reference, and exact cost (£).

3. **Real-Time Financial Engine & Margin Forecaster**:
   - **Total Invested (Break-Even Cost)** = `Purchase Price + SUM(Refurbishment Expenses)`.
   - **Target Sale Price** = Configurable asking price.
   - **Projected Profit & ROI** = `Target Sale Price - Total Invested` (with live margin percentage).

4. **Zero-Backend Architecture (Supabase Powered)**:
   - No Node.js / Express or Python server required.
   - All backend logic handled directly by Supabase PostgreSQL Database, Row Level Security (RLS), and custom PostgreSQL RPC Stored Functions.
   - Frontend is built with pure **Vanilla HTML5, modern CSS3, and JavaScript**.

5. **Windows Desktop Billing & Invoicing Studio (`desktop-app/`)**:
   - Standalone Windows Electron desktop app designed specifically for client privacy.
   - All customer personal details, agreed sale prices, part-exchange allowances, and invoice numbers are stored **strictly on the local PC disk**.
   - Generates official UK Motor Trade Secondhand Margin Scheme Sales Invoices (Print & PDF).
   - Once a deal is closed, updates the vehicle status on Supabase to `sold`, automatically removing it from active stock listings.

---

## Project Structure

```
showroom/
├── .agents/                                # Modular plans & task tracking
│   ├── README.md                           # Guide on how to run /plan-1, /plan-2, /plan-3
│   ├── plan-1-supabase-backend.md          # Supabase schema, RLS & RPC functions
│   ├── plan-2-frontend-core.md             # Vanilla frontend & inventory UI
│   └── plan-3-expenses-and-financials.md   # Expense ledger & margin calculations
├── supabase/
│   ├── README.md                           # Supabase connection & migration instructions
│   ├── config.toml                         # Supabase CLI project configuration
│   └── migrations/
│       └── 20260922000001_showroom_schema.sql # Complete PostgreSQL database schema
├── css/
│   ├── styles.css                          # Luxury UK Showroom dark theme & layout
│   └── uk-plates.css                       # Authentic British number plate styling
├── js/
│   ├── config.js                           # Supabase URL & Anon Key config manager
│   ├── supabase-client.js                  # Supabase JS SDK client & Auth handler
│   ├── cars.js                             # Vehicle CRUD & filtering logic
│   ├── expenses.js                         # Expense controller & category tagger
│   └── app.js                              # Main dashboard application logic
├── index.html                              # Showroom Dashboard, KPIs & Expense Manager
├── login.html                              # Staff Login Screen
└── README.md                               # Project documentation
```

---

## How to Run Locally

Because this application uses standard HTML, CSS, and JavaScript, you can run it with any static web server:

### Option 1: Using Python (Built into Mac)
```bash
python3 -m http.server 3000
```
Then open: **http://localhost:3000**

### Option 2: Using Node `serve`
```bash
npx serve .
```

---

## Connecting Your Live Supabase Project

1. **Run the Database Migration**:
   - Open your [Supabase Dashboard](https://supabase.com/dashboard) > **SQL Editor**.
   - Copy and paste the contents of `supabase/migrations/20260922000001_showroom_schema.sql` and click **Run**.
2. **Configure Credentials in the App**:
   - In the web app, click **⚙️ Settings** (or the status pill at the top).
   - Enter your **Supabase Project URL** and **Anon / Public API Key** (found in your Supabase Dashboard under *Project Settings > API*).
   - Click **Save & Connect**. The app will immediately link to your live Supabase database!
