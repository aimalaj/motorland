# Plan 2: Vanilla Frontend, Authentication & Vehicle Inventory UI

This plan covers the core frontend web application using purely modern Vanilla HTML5, Vanilla CSS3, and Vanilla JavaScript with no heavy frameworks (no React, no Next.js).

## Objectives
- Sleek, high-end British automotive showroom design aesthetic (dark luxury obsidian, glass cards, metallic highlights, British racing green profit accents).
- Authentic UK number plate badge styling (reflective yellow rear / white front standard British plate badges).
- Direct Supabase JS client integration (`@supabase/supabase-js` v2) loaded via official CDN.
- Supabase Authentication (login, logout, session persistence, automatic route guarding).
- Full vehicle inventory CRUD: quick search by plate/make/VIN, status filters, vehicle creation modal with full UK specifications.

---

## Planning Tasks
- [x] **Task 2.1**: Design component architecture: Header, KPI Summary Bar, Inventory Control Toolbar, Vehicle Grid/Table View, Add/Edit Vehicle Modal, Supabase Settings Modal.
- [x] **Task 2.2**: Design luxury automotive color palette, typography (Google Fonts Outfit & Inter), and micro-interactions.
- [x] **Task 2.3**: Design UK Registration Plate badge component adhering to British number plate typography and proportions.
- [x] **Task 2.4**: Plan client-side state management and Supabase Auth session listener.

---

## Implementation Tasks

### 1. Structure & Design Foundation
- [x] **Task 2.5**: Create `css/styles.css` with design system tokens, responsive layout, dark luxury aesthetics, glassmorphism cards, modal overlays, and animations.
- [x] **Task 2.6**: Create `css/uk-plates.css` with British vehicle registration plate components (yellow rear plate badge, white front badge, UK flag/identifier strip).

### 2. Client Configuration & Supabase SDK
- [x] **Task 2.7**: Create `js/config.js` to manage Supabase Project URL & Anon Key with persistent `localStorage` support and fallback configuration.
- [x] **Task 2.8**: Create `js/supabase-client.js` initializing `@supabase/supabase-js` v2, providing auth wrappers (`signIn`, `signOut`, `getSession`, `onAuthStateChange`) and RPC executor.

### 3. Authentication UI
- [x] **Task 2.9**: Create `login.html` with automotive showroom branding, email & password form, error handling, and redirection logic.
- [x] **Task 2.10**: Add in-app authentication status indicator and quick logout in `index.html`.

### 4. Vehicle Inventory & Dashboard UI
- [x] **Task 2.11**: Create `index.html` with:
  - Header & quick action buttons ("+ Add Vehicle", "Supabase Settings", "Logout").
  - KPI Metrics Bar (Active Stock, Total Invested £, Refurbishment Spent £, Average Margin).
  - Search and filter bar (search input, status pills, sort selector, grid/table view toggle).
  - Vehicle cards grid and structured table views.
  - "Add / Edit Vehicle" modal with full UK car fields (Make, Model, UK Reg Plate, VIN, Engine No, Year, Mileage, Condition, Wheels/Tyres, Purchase Amount £, Seller Name, Seller Phone, Seller Location, Target Sale Price £, Notes).
  - "Supabase Settings" modal for live credential updates.
- [x] **Task 2.12**: Create `js/cars.js` handling vehicle listing, filtering, search query handling, vehicle creation, and vehicle deletion.
- [x] **Task 2.13**: Create `js/app.js` linking UI events, modal transitions, and dashboard initialisation.

---

## How to Resume this Plan
To resume or run this plan in any chat session, prompt:
> `Execute /plan-2` or `Implement Plan 2 Frontend Core`
