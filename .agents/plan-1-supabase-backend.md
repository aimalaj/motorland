# Plan 1: Supabase Database, Migrations & RPC Functions

This plan covers the complete backend infrastructure powered purely by Supabase, including database schema, Row Level Security (RLS), custom PostgreSQL RPC Stored Functions, and Supabase CLI migration workflows.

## Objectives
- Zero custom server (no Node.js/Express needed).
- Full normalization of UK car purchases, vehicle details, seller information, and itemized post-purchase expenses.
- Encapsulated business operations via PostgreSQL Stored Procedures (RPCs) callable directly from the frontend (`supabase.rpc(...)`).
- CLI migration file and direct SQL editor runner for seamless connection to your live Supabase database.

---

## Planning Tasks
- [x] **Task 1.1**: Define UK Vehicle Data Model (`registration_number`, `make`, `model`, `year`, `mileage`, `vin`, `engine_number`, `color`, `wheels_condition`, `condition_rating`, `purchase_date`, `purchase_price`, `seller_name`, `seller_phone`, `seller_location`, `status`, `target_sale_price`, `sold_price`, `sold_date`, `notes`).
- [x] **Task 1.2**: Define Car Expenses Data Model (`car_id`, `category`, `amount`, `expense_date`, `description`, `vendor_garage`, `receipt_ref`).
- [x] **Task 1.3**: Design PostgreSQL RPC Functions for Vehicle and Expense CRUD operations.
- [x] **Task 1.4**: Design dynamic View `v_cars_financial_summary` to aggregate purchase price and expenses into total investment and profit projections.
- [x] **Task 1.5**: Design RLS (Row Level Security) policies for authenticated showroom team access.

---

## Implementation Tasks

### 1. Supabase Project Setup & Configuration
- [x] **Task 1.6**: Initialize Supabase configuration in `supabase/config.toml`.
- [x] **Task 1.7**: Create migration directory `supabase/migrations/`.

### 2. SQL Migration & Schema Creation
- [x] **Task 1.8**: Write migration `supabase/migrations/20260922000001_showroom_schema.sql` containing:
  - Tables: `cars`, `car_expenses`, `profiles`.
  - Check constraints for UK plate formats, statuses, and expense categories.
  - Foreign key relations with `ON DELETE CASCADE`.
  - Indexes on `registration_number`, `status`, and `car_id`.
  - Auto-updating `updated_at` triggers.
- [x] **Task 1.9**: Add Row Level Security (RLS) policies allowing authenticated showroom staff to view, add, modify, and delete inventory records.

### 3. PostgreSQL RPC Functions (Supabase Backend Engine)
- [x] **Task 1.10**: Implement `rpc_add_car`: Validates and inserts new UK vehicle record with uppercase registration plate.
- [x] **Task 1.11**: Implement `rpc_update_car`: Modifies vehicle specifications, status, or target prices.
- [x] **Task 1.12**: Implement `rpc_delete_car`: Cascades deletion of car and associated expenses.
- [x] **Task 1.13**: Implement `rpc_add_car_expense`: Logs an expense and returns updated vehicle financial totals.
- [x] **Task 1.14**: Implement `rpc_delete_car_expense`: Removes an expense item.
- [x] **Task 1.15**: Implement `rpc_get_car_summary`: Returns full vehicle profile, itemized expenses list, and live financial breakdown.
- [x] **Task 1.16**: Implement `rpc_get_inventory_kpis`: Computes total cars in stock, total capital invested, total spent on refurbishment, and margin potentials.

### 4. Supabase Migration Execution & Live Connection Guide
- [x] **Task 1.17**: Create migration execution script and instructions for linking live Supabase project (`supabase link --project-ref <id>` && `supabase db push`) and direct copy-paste SQL snippet for the Supabase Dashboard SQL Editor.
- [x] **Task 1.18**: Validate SQL migration syntax against PostgreSQL standard.

---

## How to Resume this Plan
To resume or run this plan in any chat session, prompt:
> `Execute /plan-1` or `Implement Plan 1 Supabase Backend`
