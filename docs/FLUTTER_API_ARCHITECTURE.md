# Hassan OS — Flutter Mobile App & External API Architecture Guide

This document defines the clean Supabase REST + RPC + Storage contracts already exposed by Hassan OS (`supabase_flutter` compatible) for future **Android / iOS Field Engineer Apps** and **Client Portal Mobile Apps**.

---

## 1. Authentication & Role Routing

- **Provider:** Supabase Auth (`supabase.auth.signInWithPassword` or OTP).
- **Zero-Trust Security:** Never embed `SUPABASE_SERVICE_ROLE_KEY` in mobile binaries. Use only `SUPABASE_URL` + `SUPABASE_ANON_KEY`.
- **Profile Resolution on Login:**
  1. `GET /rest/v1/profiles?id=eq.<auth.uid()>&select=*`
  2. Enforce `status`:
     - `pending_approval` -> show Approval Pending screen.
     - `suspended` / `deactivated` -> block access.
     - `active` + `role = 'client'` -> route to **Client Portal Shell**.
     - `active` + internal staff role (`super_admin`, `operations_manager`, `project_manager`, `civil_engineer`, `site_supervisor`, `accountant`, `sales_executive`, `procurement_manager`, `employee`) -> route to **Field / ERP Shell**.

---

## 2. Core RPC Endpoints (`POST /rest/v1/rpc/<name>`)

| RPC Name | Calling Roles | Purpose & Parameters |
| :--- | :--- | :--- |
| `get_dashboard_metrics` | All active internal staff | `(p_start_date, p_end_date)` — Returns role-filtered KPIs (`can_view_financials`, `advances_liability_total`, `earned_revenue_total`, `expenses_total`, `monthly_cashflow`, lead & project health). |
| `convert_lead_to_client_and_project` | Leadership, PM, Sales Exec | `(p_lead_id, p_project_name, p_project_type)` — Deduplicates Customer, allocates `HC-YYYY-XXX` project code, derives `service_workflow`, seeds milestones. |
| `seed_default_project_milestones` | Managers, Engineers | `(p_project_id, p_workflow)` — Seeds workflow-specific stages. |
| `apply_advance_to_invoice` | Super Admin, Accountant | `(p_payment_id, p_invoice_id, p_amount, p_notes)` — Atomically moves unapplied Client Advance Liability onto an issued GST invoice. |
| `record_material_transaction` | Ops, PM, Procurement, Engineers, Supervisors | `(p_material_id, p_tx_type, p_quantity, p_project_id, p_unit_cost, p_tx_date, p_reference_no, p_notes)` — Atomic stock movement preventing negative stock. |
| `refresh_due_notifications` | Internal staff | `()` — Syncs overdue task, overdue follow-up, and due GST invoice alerts into `public.notifications`. |
| `get_hassan_ai_grounded_context` | Internal staff | `()` — Returns RLS-verified live operational & financial JSON snapshot (`security invoker`). |

---

## 3. Mobile Field Engineer Endpoints (`civil_engineer` & `site_supervisor`)

- **Projects Assigned:** `GET /rest/v1/projects?select=*` (RLS `has_project_access(id)` automatically scopes to assigned sites).
- **Milestones & Tasks:**
  - `GET /rest/v1/project_milestones?project_id=eq.<id>&order=sequence_order.asc`
  - `GET /rest/v1/project_tasks?project_id=eq.<id>`
  - `PATCH /rest/v1/project_tasks?id=eq.<task_id>` -> update `status` (`To Do` | `In Progress` | `Review` | `Done`).
- **Daily Site Reports + Compressed Timestamped Photos:**
  1. Compress camera photo client-side (JPEG <= 1280px, quality 0.78) with timestamp overlay.
  2. Upload to private bucket `site-report-photos` at path `<project_id>/<timestamp>_photo.jpg`.
  3. Insert row into `public.daily_site_reports` with `photo_paths: [{ path, fileName, capturedAt, sizeBytes }]`.
  4. Read photos via short-lived signed URL: `storage.from('site-report-photos').createSignedUrl(path, 300)`.
- **Attendance Check-In / Out:**
  - `POST /rest/v1/employee_attendance` (`Prefer: resolution=merge-duplicates` on `(user_id, attendance_date)`).

---

## 4. Client Portal App Endpoints (`role = 'client'`)

RLS helper `is_portal_client_for_project(project_id)` automatically enforces tenant isolation on authenticated JWT calls:
- `GET /rest/v1/customers` (only linked customer row)
- `GET /rest/v1/projects` (only linked customer's projects)
- `GET /rest/v1/project_milestones`
- `GET /rest/v1/project_documents?client_visible=eq.true` + signed URL from `document-vault`
- `GET /rest/v1/invoices?select=*,items:invoice_items(*)` (`Draft` excluded by RLS)
- `GET /rest/v1/payments`
- `GET /rest/v1/daily_site_reports` + signed URL from `site-report-photos`

---

## 5. Edge Functions

- `POST /functions/v1/submit-website-enquiry`: Public lead ingestion from `hassanconstruction.in` (CORS allowlist + honeypot + rate limit + Zod + optional Turnstile).
- `GET|POST /functions/v1/whatsapp-webhook`: Meta WhatsApp Business Cloud API webhook receiver (`WHATSAPP_VERIFY_TOKEN` + `WHATSAPP_APP_SECRET` HMAC verification).
- `POST /functions/v1/whatsapp-send-approved`: Authenticated dispatcher requiring `whatsapp_message_logs.approved_by IS NOT NULL` before sending via Meta Graph API.
