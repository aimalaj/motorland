# UK Showroom App - Planning & Execution System

This `.agents` folder contains modular task plans for building and running the UK Car Showroom Management Web Application. Each plan contains planning tasks and implementation tasks with checkboxes so you can easily track progress.

## How to Resume in Any New Chat Window
Whenever you open a new chat or want to instruct the agent to work on a specific area, simply reference the plan:

- `/plan-1` or `"Start Plan 1 implementation"` -> Executes the Supabase database schema, RPC functions, migrations, and CLI setup.
- `/plan-2` or `"Start Plan 2 implementation"` -> Executes the frontend core: authentication, UK Showroom UI, vehicle inventory CRUD, and UK plate components.
- `/plan-3` or `"Start Plan 3 implementation"` -> Executes the car expense tracker, real-time breakeven/profit margin calculator, and vehicle lifecycle status workflows.

---

## Plan Overview

| Plan | Title | Description | Status |
|------|-------|-------------|--------|
| **[plan-1-supabase-backend.md](file:///Users/aimaljan/Documents/work/showroom/.agents/plan-1-supabase-backend.md)** | Supabase Database & Functions | PostgreSQL schema, RLS policies, RPC stored functions, migration scripts | ⏳ Ready for Implementation |
| **[plan-2-frontend-core.md](file:///Users/aimaljan/Documents/work/showroom/.agents/plan-2-frontend-core.md)** | Vanilla Frontend & Inventory | HTML5, luxury dark CSS, UK number plate badges, Supabase Auth, vehicle inventory CRUD | ⏳ Ready for Implementation |
| **[plan-3-expenses-and-financials.md](file:///Users/aimaljan/Documents/work/showroom/.agents/plan-3-expenses-and-financials.md)** | Expenses & Financial Engine | Expense logger by category, live break-even & profit margin engine, status transitions | ⏳ Ready for Implementation |

---

## Required Credentials to Connect Live Supabase
When you are ready to link your live Supabase project:
1. **Supabase Project URL**: (e.g. `https://your-project.supabase.co`)
2. **Supabase Anon / Public Key**: (found in your Supabase Dashboard under `Project Settings > API`)
3. (Optional) **Supabase CLI Project Ref**: if running migrations via `supabase db push`.
