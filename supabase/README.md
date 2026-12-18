# Supabase Database Migration & Connection Guide

This directory contains the database schema, Row Level Security (RLS) policies, analytical views, and PostgreSQL RPC stored functions for the UK Showroom Management System.

---

## Migration File
- **[20260922000001_showroom_schema.sql](file:///Users/aimaljan/Documents/work/showroom/supabase/migrations/20260922000001_showroom_schema.sql)**

---

## How to Apply Migrations to Your Live Supabase Project

You can apply the schema to your live Supabase project using either of the two methods below:

### Method 1: Supabase Web Dashboard (Easiest & Fastest, 10 seconds)
1. Log into your [Supabase Dashboard](https://supabase.com/dashboard).
2. Select your Showroom project.
3. In the left sidebar, click on **SQL Editor**.
4. Click **New Query**.
5. Copy the entire contents of `supabase/migrations/20260922000001_showroom_schema.sql` and paste it into the editor.
6. Click **Run** (or press `Cmd + Enter`).
7. You will see `Success. No rows returned` (or table creation logs). The tables, views, triggers, demo vehicles, and RPC functions are now live!

---

### Method 2: Using the Supabase CLI
If you prefer running it from your terminal:

```bash
# 1. Login to your Supabase account
supabase login

# 2. Link your local directory to your remote Supabase project
# Replace <YOUR_PROJECT_REF> with the Reference ID from your project URL (https://supabase.com/dashboard/project/<YOUR_PROJECT_REF>)
supabase link --project-ref <YOUR_PROJECT_REF>

# 3. Push the migrations
supabase db push
```

---

## What Supabase Credentials are Required in the Web App?
In your Supabase project, navigate to **Project Settings > API**:
- **Project URL**: (e.g. `https://xyzabcdefg.supabase.co`)
- **Anon / Public API Key**: (starts with `eyJ...`)

You can enter these in `js/config.js` or directly via the **"Supabase Settings"** modal inside the web app.
