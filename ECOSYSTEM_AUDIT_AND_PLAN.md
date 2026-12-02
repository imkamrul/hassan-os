# Hassan Construction & Hassan Real Estate — Ecosystem Audit & Build Plan

## 1. Existing Tech Stack, Routing & Reusable UI
- **Stack (`package.json`):** React 19.3.1, TypeScript ~6.0.3, Vite 8.3.4, Tailwind CSS 4.3.3 (`@tailwindcss/vite`), `react-router-dom` 7.18.4, `@supabase/supabase-js` 2.118.0, `lucide-react` 1.61.0, `xlsx` 0.18.5, `vitest` 5.0.5, `oxlint` 1.88.0.
- **Current Routing (`src/App.tsx`):**
  - `/login` → `LoginPage` (currently redirects authenticated users to `/dashboard`).
  - `/` & `*` → `ProtectedRoutes` → `AppLayout` (no public unauthenticated `/` marketplace exists yet).
  - Active `role === 'client'` users are routed inside `ProtectedRoutes` to `ClientPortalPage`, but there is no dedicated `/client-portal` route or public client login entry.
  - Internal ERP routes (`/dashboard`, `/leads`, `/customers`, `/projects`, `/site-reports`, `/inventory`, `/contractors`, `/follow-ups`, `/quotations`, `/payments`, `/documents`, `/team`, `/marketing`, `/ai-assistant`, `/reports`, `/settings`) are already built and role-protected via `RoleProtectedRoute`.
- **Reusable UI & Domain Modules:** `PageHeader`, `EmptyState`, `ConfirmDialog`, `FinanceDocumentModal`, `AuthContext` (`useAuth`), `postgrest.ts` (`sanitizeServiceError`, `escapePostgrestSearch`).

---

## 2. Existing Supabase Tables, Auth Setup & Gap Analysis
- **Auth & RBAC (`013`, `016`, `017`):**
  - `public.profiles` supports 11 canonical roles (`super_admin`, `operations_manager`, `project_manager`, `civil_engineer`, `site_supervisor`, `accountant`, `sales_executive`, `procurement_manager`, `employee`, `contractor`, `client`) + legacy aliases.
  - `is_super_admin()`, `is_internal_staff()`, `has_any_role()`, `has_project_access()`, `is_portal_client_for_customer()`, `is_portal_client_for_project()` already exist.
- **Existing Tables to Preserve & Extend (Non-Destructive):**
  - `public.leads` (`001`, `010`, `012`, `016`, `018`, `022`) — already stores CRM + website enquiries; needs `lead_type` (`buy_property | rent_property | sell_property | find_contractor | construction_project`), `property_id`, `district`, `locality`, `area_details`, `service_or_trade`, plus an `anon` `INSERT` RLS policy with strict validation constraints for public marketplace forms.
  - `public.contractors` (`006`, `011`, `020`) — already stores masons/contractors/suppliers with `phone` & `rate_amount` private; needs `is_public_listed`, `experience_years`, `availability`, and a public-safe view `public.public_contractors` hiding `phone` & `rate_amount`.
  - `public.projects`, `public.project_milestones`, `public.daily_site_reports`, `public.invoices`, `public.payments`, `public.project_documents` (`004`, `014`, `018`, `019`, `020`, `021`) — already power the Client Portal via `customers.portal_user_id`. We will preserve this and also support optional direct `projects.client_profile_id` matching so both linking models work seamlessly.
- **Missing Tables / Views:**
  - `public.properties` + public-safe view `public.public_properties` (hiding `owner_name`, `owner_phone`, and rounding `latitude`/`longitude` for Near Me distance filtering).
  - Public storage bucket or public-safe property image URLs for verified marketplace listings.

---

## 3. Exact File Map & SQL Migration Plan

### SQL Migration (`supabase/migrations/023_ecosystem_marketplace_and_portal_bridge.sql`)
1. Create `public.properties` (Buy/Sell/Rent inventory with `listing_code`, `transaction_type`, `property_type`, `district`, `locality`, rounded/exact coordinates, `area_sqft`, `frontage_ft`, `road_width_ft`, `price_inr`, `price_unit`, `is_verified`, `verification_badge`, `status`, `is_public`, `cover_image_url`, `gallery_urls`, private `owner_name` & `owner_phone`) + RLS (`is_internal_staff()`).
2. Create `public.public_properties` view (`security_invoker = false`, granted to `anon, authenticated`) exposing only public-safe columns and `round(latitude::numeric, 2)` / `round(longitude::numeric, 2)`.
3. Extend `public.leads` with `lead_type`, `property_id`, `district`, `locality`, `area_details`, `service_or_trade`, and add `anon` `INSERT` RLS policy with input length checks.
4. Extend `public.contractors` with `is_public_listed`, `experience_years`, `availability`, and create `public.public_contractors` view (granted to `anon, authenticated`) hiding `phone` and `rate_amount`.
5. Add optional `projects.client_profile_id` and update `is_portal_client_for_project(uuid)` to authorize either `customers.portal_user_id = auth.uid()` OR `projects.client_profile_id = auth.uid()`.

### Frontend Implementation Plan
- **Phase A — Public Marketplace (`/` — No Login Required):**
  - `src/types/property.ts`: Property types, Assam districts/localities, Haversine distance helper, and Assam Area Converter (`1 Bigha = 5 Katha = 100 Lessa = 14,400 sq.ft`).
  - `src/services/marketplaceService.ts`: Public queries against `public_properties`, `public_contractors`, and `anon` `leads` submission, plus staff CRUD for `properties`.
  - `src/pages/PublicMarketplacePage.tsx`: Hero + Unified Search (`Buy | Rent | Sell / Lease Out | Find Contractor / Build`), GPS **Near Me** distance sorting, Assam locality/type/budget/verified filters, Property Cards with Bigha-Katha-Lessa conversion, Custom Sourcing banner, Sell Property form, Find Contractor directory & estimate request modal, and top nav linking `/client-portal` & `/login`.
- **Phase B — Customer Login & Project Portal (`/client-portal`):**
  - `src/pages/ClientPortalEntryPage.tsx`: Dedicated `/client-portal` route rendering a clean Customer Login screen when unauthenticated (verifying `role === 'client'`) and `ClientPortalPage` when authenticated, plus an Ecosystem Cross-Sell card inside `ClientPortalPage.tsx`.
- **Phase C — Internal Hassan OS Workspaces & Listings Manager:**
  - `src/pages/PropertiesAdminPage.tsx` (`/properties`): Staff/CEO workspace to add/edit verified Buy/Rent listings, toggle `is_public`, and manage coordinates.
  - `src/App.tsx` & `src/components/Sidebar.tsx`: Wire `/` (`PublicMarketplacePage`), `/client-portal` (`ClientPortalEntryPage`), `/properties` (`PropertiesAdminPage`), and clean role-based aliases `/ceo-dashboard` and `/staff-workspace` alongside existing `/dashboard`.

---

**Ready to build. Reply `"APPROVE BUILD"` to begin implementation.**
