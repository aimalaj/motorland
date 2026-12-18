# Plan 3: Car Expenses, Break-Even & Financial Margin Engine

This plan covers the post-purchase refurbishment and ongoing expense tracking system, live break-even and profit margin engine, vehicle lifecycle status transitions, and desktop invoicing preparation.

## Objectives
- Log all post-purchase work and refurbishment costs on each car: bodywork, mechanical repairs, tyre changes, detailing/valeting, MOT/inspection, parts, transport, and other expenses.
- Real-time financial calculations per vehicle:
  - **Total Invested (£)** = `Purchase Price + SUM(Expenses)`.
  - **Total Expenses (£)** = `SUM(Expenses)`.
  - **Break-Even Point (£)** = `Total Invested`.
  - **Target Sale Price (£)** = Configurable asking price.
  - **Projected Profit (£)** = `Target Sale Price - Total Invested`.
  - **Projected Profit Margin (%)** = `(Projected Profit / Target Sale Price) * 100`.
- Stock lifecycle status workflows: `In Stock` ➔ `In Preparation` ➔ `Ready for Sale` ➔ `Reserved` ➔ `Sold`.
- Prepare clean data models and queries for future desktop application invoicing integration.

---

## Planning Tasks
- [x] **Task 3.1**: Define expense categories (`bodywork`, `mechanical`, `tyres`, `valeting`, `mot_inspection`, `parts`, `transport`, `other`) with specialized icons and badges.
- [x] **Task 3.2**: Formulate real-time margin, break-even, and ROI calculation equations.
- [x] **Task 3.3**: Design Car Detail & Expense Manager modal layout with live financial bar and interactive expense ledger.
- [x] **Task 3.4**: Define status transition logic (`In Stock` ➔ `In Preparation` ➔ `Ready for Sale` ➔ `Reserved` ➔ `Sold`).

---

## Implementation Tasks

### 1. Expense Management UI & Logic
- [x] **Task 3.5**: Create `js/expenses.js`:
  - Fetch expenses for a selected vehicle via Supabase RPC or direct table query.
  - Submit new expense with Category, Amount (£), Date, Description, Garage/Vendor, Receipt Ref.
  - Delete an expense item with confirmation and recalculate vehicle financial figures instantly.
  - Group and summarize expenses by category (e.g. Body Work: £450, Tyres: £320).

### 2. Vehicle Detail & Financial Manager Modal
- [x] **Task 3.6**: Implement Car Detail Modal in `index.html`:
  - Vehicle header with large UK Registration Plate badge, Make/Model, Year, Status dropdown.
  - Spec summary: Mileage, Engine Number, VIN, Color, Wheels/Alloys, Condition, Seller Info.
  - Live Financial Summary Bar:
    - Purchase Cost badge
    - Refurbishment Expenses badge
    - Total Invested (Break-Even) badge
    - Target Sale Price input & real-time Profit / Margin % indicator.
  - Itemized Expense Ledger table with category badges, vendor, receipt reference, date, cost, and delete action.
  - "Add Expense" inline form.

### 3. Inventory KPIs & Global Analytics
- [x] **Task 3.7**: Integrate live showroom metrics in `js/app.js`:
  - Total active vehicles in stock.
  - Total capital invested in inventory (£).
  - Total refurbishment expenditure across all cars (£).
  - Average projected margin (£ and %).
- [x] **Task 3.8**: Implement Vehicle Status Update handler (switch between `In Stock`, `In Prep`, `Ready for Sale`, `Sold`).

### 4. End-to-End Verification & Desktop Invoicing Prep
- [x] **Task 3.9**: Add verification sample data generator to test calculations with real-world UK vehicles (e.g. BMW 320d, Golf GTI, Audi A4).
- [x] **Task 3.10**: Verify mathematical precision for currency in GBP (`£`), break-even indicators, and profit margins.
- [x] **Task 3.11**: Verify that all data fields required by the future desktop invoicing application are cleanly captured and stored.

---

## How to Resume this Plan
To resume or run this plan in any chat session, prompt:
> `Execute /plan-3` or `Implement Plan 3 Expenses and Financials`
