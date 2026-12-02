# Hassan OS — Full Workspace Architecture, Security & Gap Audit Report

**Audit Date:** December 1, 2026  
**Workspace:** `C:\HassanCRM` (target: **Hassan OS** for **Hassan Construction**, `https://hassanconstruction.in`, Assam, India)  
**Audit Scope:** Strict read-only inspection of application source code, Vite/TypeScript build configuration, all 15 SQL migrations (`001`–`015`), Edge Function (`submit-website-enquiry`), RLS policies, Auth/RBAC flow, and live Supabase connectivity.  
**Execution Status:** **0 code files modified, 0 migrations executed** pending explicit user approval (`"APPROVE PHASE 1"`).

---

## 1. Tech Stack & Architecture

| Layer | Observed Technology / Package | Notes & Observations |
| :--- | :--- | :--- |
| **Frontend Framework** | React `19.3.1`, React DOM `19.3.1` (`package.json`) | Functional components + custom hooks architecture. |
| **Language** | TypeScript `~6.0.3` (`tsconfig.app.json`) | `strict` flags partially represented via `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, `noFallthroughCasesInSwitch`. |
| **Build Tooling** | Vite `8.3.4`, `@vitejs/plugin-react` `6.1.2` (`vite.config.ts`) | Eager route imports in `src/App.tsx` (no `React.lazy()` code-splitting). Existing `dist/` contains a single `777.55 kB` minified JS chunk (`194.98 kB` gzipped). |
| **Styling** | Tailwind CSS `4.3.3` via `@tailwindcss/vite` | Clean utility-first responsive layout (`AppLayout`, `Sidebar`, `MobileHeader`). |
| **Routing** | `react-router-dom` `7.18.4` (`BrowserRouter`) | Client-side routes (`/dashboard`, `/leads`, `/customers`, `/projects`, `/contractors`, `/follow-ups`, `/quotations`, `/payments`, `/reports`, `/settings`, `/login`). **Missing SPA hosting fallback rules** (`_redirects` / `vercel.json`) for production deep-link refreshes. |
| **Icons & UI** | `lucide-react` `1.61.0` | Custom lightweight UI components (`PageHeader`, `EmptyState`, `ConfirmDialog`). No charting library installed. |
| **Backend / BaaS** | `@supabase/supabase-js` `2.118.0` | Client initialized in `src/lib/supabase.ts` using `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`. |
| **PWA** | `public/manifest.json`, `public/sw.js`, `index.html` | Standalone manifest & brand icons (`pwa-192.png`, `pwa-512.png`, `apple-touch-icon.png`). Network-first `sw.js` caches shell only (no Vite hashed asset precaching). |
| **Quality Tooling** | `oxlint` `1.88.0`, `vitest` `5.0.5`, `@testing-library/react` `16.3.3`, `jsdom` `29.1.1` | 12 unit test files (45 tests covering validation rules, RBAC helpers, calculations, website receiver rules). Zero DB/RLS integration tests. |
| **State Management** | React Context (`AuthContext.tsx`) + domain hooks (`src/hooks/*`) | Clean separation (`types/` → `services/` → `hooks/` → `pages/` + `components/`). No pagination implemented in list services (all `fetch*` calls load full tables). |

---

## 2. Supabase & Database Analysis

### 2.1 Existing Migrations & Live Schema State
- **Target Project:** `https://cjvatkesdyvhkefhscpi.supabase.co`
- **Live Verification (`scripts/check_columns.mjs`):** `public.customers` baseline columns (`003`) are live and reachable. Proposed Migration `015` (`contact_id`, etc.) is **not yet applied** (`column customers.contact_id does not exist`), and the 56-client SQL import (`supabase/imports/import_clients_hc_cli_001_056.sql`) is awaiting execution.

| Migration | Objects Created / Altered | Status |
| :--- | :--- | :--- |
| `001`–`002` | `public.leads` + RLS hardened `TO authenticated` | Applied (Live) |
| `003` | `public.customers` (`source_lead_id` → `leads.id`) | Applied (Live) |
| `004` | `public.projects` (`customer_id` → `customers.id`) | Applied (Live) |
| `005` | `public.follow_ups` (`lead_id`, `customer_id`, `project_id`) | Applied (Live) |
| `006` | `public.contractors`, `public.project_contractors` | Applied (Live) |
| `007` | `public.quotations`, `public.quotation_items` | Applied (Live) |
| `008`–`010` | Lead conversion columns, `won_date`/`lost_date`, `services_required text[]`, `agreed_contract_value`, `convert_lead_to_client_and_project()` RPC | Applied (Live) |
| `011` | `contractors.trade_other`, `contractors.service_districts text[]` | Applied (Live) |
| `012` | `leads.enquiry_reference`, `leads.idempotency_key`, `leads.website_metadata` | Applied (Live) |
| `013` | `company_role` (5 roles), `membership_status`, `public.profiles`, `public.project_staff`, security helpers (`get_my_role`, `is_master_admin`, `is_staff_active`, `has_project_access`), `handle_new_auth_user()` trigger | Applied (Live) |
| `014` | `public.payments`, `public.expenses`, `payment_method`, `payment_stage`, `expense_category`, `can_manage_financials()`, `can_view_project_financials()` | Applied (Live) |
| `015` | Lean client directory columns on `public.customers` (`contact_id`, `whatsapp`, `alt_phone`, `locality`, `city`, `district`, `state`, `pincode`, `client_category`, `lead_source`, `associated_projects_notes`, `referred_by`, `relationship_status`) | Draft on disk (Not applied) |

### 2.2 Storage Buckets & Edge Functions
- **Supabase Storage Buckets:** **0 buckets** configured. Document/photo storage tables and compression pipelines do not exist yet.
- **Edge Functions:** `supabase/functions/submit-website-enquiry/index.ts` exists (public website consultation receiver).

### 2.3 Structural & Relational Gaps in Existing Schema
1. **5 Roles vs. 11 Target Roles:** `013_company_profiles_and_roles.sql` defines `('master_admin', 'manager', 'site_engineer', 'accountant', 'sales_office')`. The target Hassan OS requires 11 roles: `super_admin`, `operations_manager`, `project_manager`, `civil_engineer`, `site_supervisor`, `accountant`, `sales_executive`, `procurement_manager`, `employee`, `contractor`, `client`.
2. **Siloed User Ownership (`user_id`):** Core tables (`001`–`007`) were written before `013` and still enforce single-owner `auth.uid() = user_id` instead of company-wide role + project-allocation access.
3. **Project ID Standard:** `010` RPC generates `PRJ-YYYY-XXXX` instead of `HC-YYYY-XXX`.
4. **Missing Core ERP Tables:**
   - `audit_logs` (sensitive action & financial audit trail)
   - `project_milestones` & `tasks`
   - `rate_library` & estimation templates
   - `invoices` & **Advances (Liability) vs. Earned Revenue** ledger separation
   - `inventory_items` & `stock_movements`
   - `daily_site_reports` & `site_report_photos`
   - `documents` (Customer/Project/FY vault with `client_visible` toggle)
   - `employee_attendance`, `leave_requests`, `notifications`, `referral_commissions`
5. **Duplicate / Inconsistent Tracking:** Follow-up reminders exist in two places (`leads.follow_up_date` used on `DashboardPage.tsx`, and `public.follow_ups` used on `FollowUpsPage.tsx`), causing split follow-up counts unless unified.

---

## 3. Security & RLS Audit Findings

### Critical Severity
1. **Public Unauthenticated PII Leak in `public/` (`public/hassan_construction_master_contacts.csv`):**
   - A `197,100`-byte CSV (`public/hassan_construction_master_contacts.csv`) containing the entire Hassan Construction contact database (304 contacts: clients, engineers, contractors, phone numbers, notes) is sitting inside Vite's static `public/` directory and copied into `dist/hassan_construction_master_contacts.csv`.
   - If deployed to hosting, **any unauthenticated internet visitor** can download the entire contact database at `https://<domain>/hassan_construction_master_contacts.csv`.
2. **Privilege Escalation / Bypassable Financial RLS in Migration `014`:**
   - In `supabase/migrations/014_create_payments_and_expenses_tables.sql` (lines 217–253), the RLS policies on `public.payments` and `public.expenses` read:
     - `INSERT`/`UPDATE`: `with check (public.can_manage_financials() or auth.uid() = user_id)`
     - `DELETE`: `using (public.is_master_admin() or auth.uid() = user_id)`
   - Because of `or auth.uid() = user_id`, **any authenticated user** (including `site_engineer`, `sales_office`, or even `pending_approval` / `suspended` accounts) can insert, modify, or delete payment receipts and expense vouchers directly via Supabase REST by passing their own `user_id`.
   - Similarly, `can_view_project_financials()` falls back to `projects.user_id = auth.uid()` without checking `is_staff_active()`.

### High Severity
3. **Siloed `auth.uid() = user_id` Policies Break Multi-Employee RBAC (`001`–`007`):**
   - `leads`, `customers`, `projects`, `follow_ups`, `contractors`, `project_contractors`, `quotations`, and `quotation_items` still check `auth.uid() = user_id`. Approved managers, accountants, sales staff, and site engineers cannot view or act on company records created by the owner, and `convert_lead_to_client_and_project()` (`SECURITY INVOKER`, line 63 of `010`) fails for leads created by another team member.
4. **Incomplete Auth Gate & Role Enforcement in Frontend (`src/App.tsx`, `src/pages/LoginPage.tsx`, `src/pages/SettingsPage.tsx`):**
   - **`suspended` / `deactivated` / missing-profile users not blocked (`App.tsx`):** `ProtectedRoutes()` only checks `if (isPendingApproval)`. A `suspended` or `deactivated` staff account passes straight into `AppLayout` and can access `/dashboard`, `/projects`, `/contractors`, and `/settings`.
   - **Signup metadata silently dropped (`LoginPage.tsx`):** `handleStaffRequest` collects `inviteName` and `invitePhone` in React state (lines 14–15, 150–171) but calls `signUp(email, password)` (`AuthContext.tsx` line 74) **without** `{ options: { data: { full_name, phone } } }`. Those fields are discarded and `handle_new_auth_user()` falls back to the email prefix.
   - **Unprotected App Routes (`App.tsx`):** `/dashboard`, `/projects`, `/contractors`, and `/settings` lack `RoleProtectedRoute` / `isActiveStaff` guards. `SettingsPage.tsx` invokes `fetchAllProfiles()` for any staff member visiting `/settings`.
5. **PostgREST `.or(...)` Search Interpolation (`src/services/*.ts`):**
   - `leadService.ts`, `customerService.ts`, `projectService.ts`, `contractorService.ts`, `quotationService.ts`, and `followUpService.ts` interpolate user search input directly into PostgREST `.or(\`...ilike.%${s}%...\`)` strings. Special characters (`,` `(` `)` `.`) in search strings can corrupt filter clauses or trigger PostgREST 400 errors.
6. **Edge Function Rate Limiting & Validation (`supabase/functions/submit-website-enquiry/index.ts`):**
   - In-memory `Map` (`ipRequestHistory`) resets across serverless cold starts/isolates, making IP rate limiting ineffective under distributed bots.
   - Uses ad-hoc validation rather than strict schema validation (`zod`), has no optional CAPTCHA/Turnstile hook, and logs no entry in an `audit_logs` table.

### Medium / Low Severity & Positive Controls
- **Positive Controls Verified:** `.env` is excluded by `.gitignore` and contains only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (`SUPABASE_SERVICE_ROLE_KEY` is never exposed in frontend code). `013` `profiles` `UPDATE` policy properly blocks regular users from modifying their own `role` or `status`.
- **Minor Gaps:** `paymentService.ts` and `profileService.ts` return raw Postgres `error.message` strings to the UI instead of using sanitized error mappers like `leadService.ts`.

---

## 4. Feature Gap Analysis (vs. 12-Module Hassan OS Target)

| # | Target Module | Current Status | What Works Today | Missing / Broken vs. Target Architecture |
| :-: | :--- | :---: | :--- | :--- |
| **1** | **Master Dashboard** | **Partial** | Live counts for Total Leads, Customers, Active Projects, Follow-ups, and Won/Lost counts. | **"Revenue Overview" is a static placeholder**; greeting hardcoded (`"Welcome back, Hassan."`); Quick Actions ignore user role; missing Revenue, Expenses, Net Profit, Receivables KPIs, date-range filters (`Today`/`Week`/`Month`/`Year`/`Custom`), and charts. |
| **2** | **CRM (Leads & Customers)** | **Partial** | Leads CRUD, 9-stage pipeline, multi-service array, `submit-website-enquiry` receiver, Lead → Customer/Project atomic RPC, lean Migration 015 ready for 56 clients. | Missing `assigned_to` on leads, auto-classification across the 8 standardized service categories, unified follow-up workflow, duplicate-phone merge/handling on website intake, and applying Migration 015 + 56-client import. |
| **3** | **Project Management** | **Basic** | Projects CRUD, status lifecycle, link to Customer & Lead. | Project codes use `PRJ-YYYY-XXXX` instead of `HC-YYYY-XXX`; missing service-specific workflows (Drawing-only vs Turnkey), milestones, task board, and timeline view. |
| **4** | **Construction Estimation & BOQ** | **Partial** | `quotations` & `quotation_items` with manual line items, discount, tax, and browser `window.print()`. | Missing configurable Rate Library, unit-flexible engineering calculators (Metric & Feet/Inches), explicit overhead/profit/GST splits, and branded PDF generation. |
| **5** | **Project-Oriented Finance** | **Partial** | `payments` & `expenses` ledger tables (`014`), receipt/voucher codes, cashflow summary, CSV export in `ReportsPage.tsx`. | Missing accounting separation between **Client Advances (Liability)** and **Earned Revenue**, formal GST invoices, bill image attachments, and strict RLS fixes on `payments`/`expenses`. |
| **6** | **Inventory & Material Management** | **Missing** | — | No material catalog, project stock issue/return/wastage ledger, or low-stock alerts. |
| **7** | **Suppliers & Contractors** | **Partial** | `contractors` & `project_contractors` with 35 Assam districts & trade specs (`006`, `011`). | No Suppliers/Vendors directory; missing contractor payment ledger rollup and performance ratings. |
| **8** | **Employees & Tasks** | **Partial** | `profiles` + `project_staff` + team approval UI in `SettingsPage.tsx`. | Restricted to 5 roles (needs 11 roles); no attendance, leave management, role-based task assignments, or `audit_logs`. |
| **9** | **Mobile Site Management** | **Missing** | Mobile-responsive shell & PWA manifest/SW exist. | No Daily Site Reports (weather, worker counts, progress, materials, issues, next-day plan) or compressed timestamped photo uploads. |
| **10** | **Document Vault** | **Missing** | — | Zero Storage buckets; no Customer/Project/FY document store, versioning, or `client_visible` toggle. |
| **11** | **Marketing & Referrals** | **Minimal** | `lead_source` on leads/customers & `referred_by` field in Migration 015. | No CPL/ROI campaign analytics or referral partner commission ledger. |
| **12** | **Notifications & Hassan AI** | **Missing** | — | No in-app/event-driven notifications table or grounded Hassan AI assistant. |

---

## 5. Website Integration Plan (`https://hassanconstruction.in`)

**Objective:** Securely capture consultation enquiries from `https://hassanconstruction.in` into Hassan OS (`public.leads`) with zero database credentials exposed client-side.

### Architecture Flow
1. **Browser (`https://hassanconstruction.in`):** Submits JSON `POST` with `apikey` + `X-Idempotency-Key` (UUID generated per submission attempt) and optional Cloudflare Turnstile token + hidden honeypot field `website_hp_check`.
2. **Supabase Edge Function (`supabase/functions/submit-website-enquiry/index.ts`):**
   - **CORS Enforcement:** Strict allowlist (`https://hassanconstruction.in`, `https://www.hassanconstruction.in`, and configurable dev origins via `ALLOWED_DEV_ORIGINS` env flag). Rejects unknown origins on non-browser/invalid preflight.
   - **Bot & Spam Defense (3 Layers):**
     1. Silent honeypot rejection (`website_hp_check`).
     2. Optional Cloudflare Turnstile verification (`TURNSTILE_SECRET_KEY` server secret).
     3. **DB-backed Sliding Rate Limit:** Query/upsert SHA-256 hashed IP in a lightweight `public.enquiry_rate_limits` table (max 5 enquiries per 15 min per IP hash, auto-cleaned) so serverless cold starts cannot reset limits.
   - **Schema Validation (`zod`):** Validate `name` (2–100 chars), normalized Indian 10-digit `phone`, optional `email`, `location`, `service`, numeric `area`, `budget`, `startDate`, `message`.
   - **Service Auto-Classification:** Deterministically map website selections into the 8 standardized Hassan OS categories (`Building Construction`, `Turnkey`, `House Planning`, `Structural Design`, `Estimation`, `Interior`, `Renovation`, `Consultancy`).
   - **Idempotency & Duplicate Check:** Enforce `idempotency_key` deduplication and flag matching normalized phone numbers against existing `leads`/`customers` in `website_metadata` + `notes`.
   - **Credential Isolation & Audit:** Uses `SUPABASE_SERVICE_ROLE_KEY` and `CRM_OWNER_USER_ID` strictly inside Edge Function server secrets; writes an `audit_logs` entry (`WEBSITE_ENQUIRY_RECEIVED`) and returns a safe tracking code (`HC-ENQ-YYYYMM-XXXX`).

---

## 6. Phase 1 Implementation Plan (Foundation, Auth/RBAC Hardening, Dashboard & Website Receiver)

Upon approval (`"APPROVE PHASE 1"`), Phase 1 will execute **only** the foundational hardening and dashboard/website upgrades below:

### 6.1 Exact SQL Migrations (Phase 1)
1. **`015_customer_contact_directory_fields.sql`** *(already drafted)* + **`import_clients_hc_cli_001_056.sql`**: Verify/apply lean client directory fields and idempotent 56-client import.
2. **`016_rbac_11_roles_and_audit_logs.sql`** *(new)*:
   - Extend/migrate `public.company_role` safely to support all **11 roles** (`super_admin`, `operations_manager`, `project_manager`, `civil_engineer`, `site_supervisor`, `accountant`, `sales_executive`, `procurement_manager`, `employee`, `contractor`, `client`), aliasing/migrating `master_admin` → `super_admin` (or preserving backward compatibility in helper functions during rollout), `manager` → `project_manager`, `site_engineer` → `civil_engineer`, `sales_office` → `sales_executive`.
   - Update `public.is_super_admin()` (and `is_master_admin()` alias), `public.is_staff_active()`, `public.has_role(text[])`, `public.has_project_access(uuid)`, and `public.can_manage_financials()`.
   - Create `public.audit_logs` table (immutable append-only audit log with `actor_id`, `action`, `entity_type`, `entity_id`, `summary`, `metadata`, `created_at` + strict RLS: active admin read-only, server/trigger/authenticated append via `SECURITY DEFINER` helper `public.log_audit_event(...)`).
   - Add `assigned_to` (`uuid references auth.users(id)`) on `public.leads` for lead ownership/assignment.
   - Create `public.enquiry_rate_limits` (for persistent Edge Function rate limiting) + `public.get_dashboard_metrics(p_start_date date, p_end_date date)` RPC (server-side aggregation returning Revenue, Expenses, Net Profit, Receivables, Active/Delayed Projects, and Lead Conversion without full-table client downloads).
3. **`017_company_wide_rls_hardening.sql`** *(new)*:
   - Fix the **Critical `auth.uid() = user_id` bypass** on `public.payments` and `public.expenses` (`014`), restricting financial `INSERT`/`UPDATE`/`DELETE` strictly to `super_admin` / `accountant` (`can_manage_financials()`) and financial `SELECT` strictly to `can_view_project_financials(project_id)` for active staff only.
   - Upgrade RLS policies on `leads`, `customers`, `projects`, `follow_ups`, `contractors`, `project_contractors`, `quotations`, and `quotation_items` to enforce active company role + project-assignment permissions (`super_admin`, `operations_manager`, `project_manager`, `civil_engineer`, `site_supervisor`, `accountant`, `sales_executive`, `procurement_manager`, `employee`, `contractor`, `client`) rather than isolated `auth.uid() = user_id` silos.
   - Update `convert_lead_to_client_and_project()` (`010`) so authorized staff (`super_admin`, `operations_manager`, `project_manager`, `sales_executive`) can convert company leads safely and log to `audit_logs`.

### 6.2 Exact Frontend & Edge Function Files to Create / Modify / Remove (Phase 1)
- **Remove Exposed PII Artifact:**
  - Delete `public/hassan_construction_master_contacts.csv` (and remove stale build copy in `dist/`).
- **Auth, Security & Role System:**
  - Modify `src/types/profile.ts`: Update `CompanyRole` & `ROLE_LABELS` for all 11 roles with clean mapping helpers.
  - Modify `src/context/AuthContext.tsx`: Pass `full_name` and `phone` metadata in `signUp()`; expose explicit status flags (`isSuspended`, `isDeactivated`, `hasMissingProfile`).
  - Modify `src/pages/LoginPage.tsx`: Forward `inviteName` and `invitePhone` to `signUp()` and validate 10-digit Indian phone format.
  - Modify `src/App.tsx`: Block `suspended`, `deactivated`, and unauthorized/missing-profile sessions from entering `AppLayout`; guard `/dashboard`, `/projects`, `/contractors`, `/settings` with `RoleProtectedRoute`.
  - Modify `src/components/Sidebar.tsx` & `src/pages/SettingsPage.tsx`: Align navigation & team approval/role dropdowns with the 11-role matrix and restrict team management mutations/queries cleanly to `super_admin` / `operations_manager` (per RLS).
  - Add `public/_redirects` (or `vercel.json`) for SPA deep-link routing fallback.
  - Introduce route-level `React.lazy()` code-splitting in `src/App.tsx` to bring down initial JS bundle size.
- **Service Layer Hardening & Dashboard RPC:**
  - Create `src/lib/postgrest.ts`: Escape special filter characters in PostgREST `.or()` search builders across `leadService.ts`, `customerService.ts`, `projectService.ts`, `contractorService.ts`, `quotationService.ts`, `followUpService.ts`.
  - Modify `src/services/paymentService.ts` & `src/services/profileService.ts`: Add standardized error sanitization matching `leadService.ts` (never echo raw DB errors).
  - Create `src/services/dashboardService.ts` & `src/hooks/useDashboard.ts`: Fetch live aggregated KPIs & monthly/daily trend series from `get_dashboard_metrics(...)` RPC with date-range filters (`Today`, `Week`, `Month`, `Year`, `Custom`).
- **Master Dashboard Upgrade:**
  - Modify `src/pages/DashboardPage.tsx`:
    - Dynamic logged-in user greeting (`profile.full_name`).
    - Date-range selector (`Today`, `Week`, `Month`, `Year`, `Custom`).
    - Role-aware KPI cards: Revenue, Expenses, Net Profit, Receivables (visible only to financial-authorized roles), Active & Delayed Projects, Lead Conversion rate.
    - Replace `"Revenue Overview"` placeholder with a real interactive SVG Revenue vs. Expenses chart & Cashflow summary driven by live database totals.
    - Filter Quick Actions by user role so users never see dead/restricted action links.
- **Website Lead-Capture Edge Function Upgrade:**
  - Modify `supabase/functions/submit-website-enquiry/index.ts` (and add `zod` validation + 8-service auto-classification + DB-backed sliding rate limit + Turnstile hook + `audit_logs` recording).
  - Update tests in `src/test/rbacRolesAndPermissions.test.ts`, `src/test/websiteEnquiryReceiver.test.ts`, and add `src/test/postgrestSanitizer.test.ts`.

---

> **AUDIT COMPLETE — WAITING FOR APPROVAL**  
> No code files, dependencies, or live database objects were modified during this audit.  
> Reply **`"APPROVE PHASE 1"`** to begin implementing Phase 1.
