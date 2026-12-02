-- ============================================================================
-- Hassan OS — Migration 021: Phase 5 Organization, Document Vault,
-- Event Notifications & Secure Client Portal
-- Version: 021
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Client Portal Mapping & Strict Client RLS Helpers
-- ----------------------------------------------------------------------------
alter table public.customers
  add column if not exists portal_user_id uuid references auth.users(id) on delete set null;

create unique index if not exists uq_customers_portal_user_id
  on public.customers (portal_user_id)
  where portal_user_id is not null;

create or replace function public.is_portal_client_for_customer(p_customer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1
    from public.profiles p
    join public.customers c on c.portal_user_id = p.id
    where p.id = auth.uid()
      and p.status = 'active'
      and p.role = 'client'
      and c.id = p_customer_id
  );
$$;

create or replace function public.is_portal_client_for_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1
    from public.projects pr
    join public.customers c on c.id = pr.customer_id
    join public.profiles p on p.id = c.portal_user_id
    where pr.id = p_project_id
      and p.id = auth.uid()
      and p.status = 'active'
      and p.role = 'client'
  );
$$;

-- Client Portal Read-Only Policies on existing Customer/Project/Finance tables
drop policy if exists "Portal clients view own customer record" on public.customers;
create policy "Portal clients view own customer record"
  on public.customers for select to authenticated
  using (public.is_portal_client_for_customer(id));

drop policy if exists "Portal clients view own projects" on public.projects;
create policy "Portal clients view own projects"
  on public.projects for select to authenticated
  using (public.is_portal_client_for_project(id));

drop policy if exists "Portal clients view own milestones" on public.project_milestones;
create policy "Portal clients view own milestones"
  on public.project_milestones for select to authenticated
  using (public.is_portal_client_for_project(project_id));

drop policy if exists "Portal clients view own invoices" on public.invoices;
create policy "Portal clients view own invoices"
  on public.invoices for select to authenticated
  using (status != 'Draft' and public.is_portal_client_for_project(project_id));

drop policy if exists "Portal clients view own invoice items" on public.invoice_items;
create policy "Portal clients view own invoice items"
  on public.invoice_items for select to authenticated
  using (
    exists (
      select 1 from public.invoices inv
      where inv.id = invoice_id
        and inv.status != 'Draft'
        and public.is_portal_client_for_project(inv.project_id)
    )
  );

drop policy if exists "Portal clients view own payments" on public.payments;
create policy "Portal clients view own payments"
  on public.payments for select to authenticated
  using (public.is_portal_client_for_project(project_id));

drop policy if exists "Portal clients view own site reports" on public.daily_site_reports;
create policy "Portal clients view own site reports"
  on public.daily_site_reports for select to authenticated
  using (public.is_portal_client_for_project(project_id));

drop policy if exists "Portal clients view own site photos" on storage.objects;
create policy "Portal clients view own site photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'site-report-photos'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.is_portal_client_for_project(((storage.foldername(name))[1])::uuid)
  );

-- ----------------------------------------------------------------------------
-- 2. Employees Attendance & Leave Requests
-- ----------------------------------------------------------------------------
create table if not exists public.employee_attendance (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  user_id         uuid not null references auth.users(id) on delete cascade,

  attendance_date date not null default current_date,
  status          text not null default 'Present'
    check (status in ('Present', 'Work From Site', 'Half Day', 'Absent', 'On Leave')),
  check_in_time   timestamptz,
  check_out_time  timestamptz,
  project_id      uuid references public.projects(id) on delete set null,
  notes           text,

  constraint uq_attendance_user_date unique (user_id, attendance_date)
);

create index if not exists idx_attendance_date on public.employee_attendance (attendance_date desc);
create index if not exists idx_attendance_user on public.employee_attendance (user_id, attendance_date desc);

drop trigger if exists attendance_set_updated_at on public.employee_attendance;
create trigger attendance_set_updated_at
  before update on public.employee_attendance
  for each row execute function public.set_updated_at();

alter table public.employee_attendance enable row level security;

drop policy if exists "Staff view own or leadership view all attendance" on public.employee_attendance;
create policy "Staff view own or leadership view all attendance"
  on public.employee_attendance for select to authenticated
  using (
    (auth.uid() = user_id and public.is_internal_staff())
    or public.has_any_role(array['super_admin', 'operations_manager', 'project_manager'])
  );

drop policy if exists "Staff insert own or leadership insert attendance" on public.employee_attendance;
create policy "Staff insert own or leadership insert attendance"
  on public.employee_attendance for insert to authenticated
  with check (
    (auth.uid() = user_id and public.is_internal_staff())
    or public.has_any_role(array['super_admin', 'operations_manager'])
  );

drop policy if exists "Staff update own or leadership update attendance" on public.employee_attendance;
create policy "Staff update own or leadership update attendance"
  on public.employee_attendance for update to authenticated
  using (
    (auth.uid() = user_id and public.is_internal_staff())
    or public.has_any_role(array['super_admin', 'operations_manager'])
  )
  with check (
    (auth.uid() = user_id and public.is_internal_staff())
    or public.has_any_role(array['super_admin', 'operations_manager'])
  );

create table if not exists public.leave_requests (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  user_id       uuid not null references auth.users(id) on delete cascade,

  leave_type    text not null default 'Casual'
    check (leave_type in ('Casual', 'Sick', 'Earned', 'Unpaid')),
  start_date    date not null,
  end_date      date not null,
  reason        text not null check (char_length(trim(reason)) >= 3),
  status        text not null default 'Pending'
    check (status in ('Pending', 'Approved', 'Rejected', 'Cancelled')),

  reviewed_by   uuid references auth.users(id) on delete set null,
  reviewed_at   timestamptz,
  review_notes  text,

  constraint check_leave_dates check (end_date >= start_date)
);

create index if not exists idx_leave_user on public.leave_requests (user_id, start_date desc);
create index if not exists idx_leave_status on public.leave_requests (status);

drop trigger if exists leave_requests_set_updated_at on public.leave_requests;
create trigger leave_requests_set_updated_at
  before update on public.leave_requests
  for each row execute function public.set_updated_at();

alter table public.leave_requests enable row level security;

drop policy if exists "Staff view own or leadership view leave" on public.leave_requests;
create policy "Staff view own or leadership view leave"
  on public.leave_requests for select to authenticated
  using (
    (auth.uid() = user_id and public.is_internal_staff())
    or public.has_any_role(array['super_admin', 'operations_manager'])
  );

drop policy if exists "Staff apply own leave" on public.leave_requests;
create policy "Staff apply own leave"
  on public.leave_requests for insert to authenticated
  with check (auth.uid() = user_id and public.is_internal_staff());

drop policy if exists "Staff cancel pending or leadership review leave" on public.leave_requests;
create policy "Staff cancel pending or leadership review leave"
  on public.leave_requests for update to authenticated
  using (
    (auth.uid() = user_id and status = 'Pending' and public.is_internal_staff())
    or public.has_any_role(array['super_admin', 'operations_manager'])
  )
  with check (
    (auth.uid() = user_id and status = 'Cancelled' and public.is_internal_staff())
    or public.has_any_role(array['super_admin', 'operations_manager'])
  );

-- Allow staff to view their directly assigned tasks across projects too
drop policy if exists "Project staff view tasks" on public.project_tasks;
create policy "Project staff view tasks"
  on public.project_tasks for select to authenticated
  using (
    public.has_project_access(project_id)
    or (assigned_to = auth.uid() and public.is_internal_staff())
  );

-- ----------------------------------------------------------------------------
-- 3. Document Vault (`public.project_documents`) & Private Bucket `document-vault`
-- ----------------------------------------------------------------------------
create table if not exists public.project_documents (
  id                 uuid primary key default gen_random_uuid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  user_id            uuid not null references auth.users(id) on delete cascade,

  customer_id        uuid references public.customers(id) on delete set null,
  project_id         uuid references public.projects(id) on delete cascade,
  financial_year     text not null default 'FY 2026-27',
  folder_category    text not null default 'Drawings & Plans'
    check (folder_category in (
      'Drawings & Plans',
      'Agreements & Approvals',
      'BOQ & Estimates',
      'Invoices & Receipts',
      'Site Photos & Reports',
      'Handover & Compliance'
    )),

  title              text not null check (char_length(trim(title)) >= 2),
  document_group_key text not null,
  version_number     int not null default 1 check (version_number >= 1),
  is_latest          boolean not null default true,
  client_visible     boolean not null default false,

  storage_path       text not null unique,
  file_name          text not null,
  mime_type          text,
  file_size_bytes    bigint,
  notes              text
);

create index if not exists idx_docs_project_fy on public.project_documents (project_id, financial_year);
create index if not exists idx_docs_customer_fy on public.project_documents (customer_id, financial_year);
create index if not exists idx_docs_group on public.project_documents (document_group_key, version_number desc);

drop trigger if exists project_documents_set_updated_at on public.project_documents;
create trigger project_documents_set_updated_at
  before update on public.project_documents
  for each row execute function public.set_updated_at();

create or replace function public.sync_document_latest_version()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  update public.project_documents
  set is_latest = false
  where id != new.id
    and document_group_key = new.document_group_key
    and project_id is not distinct from new.project_id
    and customer_id is not distinct from new.customer_id
    and is_latest = true;
  return new;
end;
$$;

drop trigger if exists trg_sync_document_latest on public.project_documents;
create trigger trg_sync_document_latest
  after insert on public.project_documents
  for each row execute function public.sync_document_latest_version();

alter table public.project_documents enable row level security;

drop policy if exists "Internal staff view project documents" on public.project_documents;
create policy "Internal staff view project documents"
  on public.project_documents for select to authenticated
  using (
    (project_id is not null and public.has_project_access(project_id))
    or (project_id is null and public.has_any_role(array['super_admin', 'operations_manager', 'accountant', 'project_manager']))
  );

drop policy if exists "Portal clients view client_visible documents" on public.project_documents;
create policy "Portal clients view client_visible documents"
  on public.project_documents for select to authenticated
  using (
    client_visible = true
    and (
      (project_id is not null and public.is_portal_client_for_project(project_id))
      or (customer_id is not null and public.is_portal_client_for_customer(customer_id))
    )
  );

drop policy if exists "Staff upload project documents" on public.project_documents;
create policy "Staff upload project documents"
  on public.project_documents for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'accountant', 'sales_executive'])
    and (project_id is null or public.has_project_access(project_id))
  );

drop policy if exists "Managers and engineers update documents" on public.project_documents;
create policy "Managers and engineers update documents"
  on public.project_documents for update to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'accountant'])
    and (project_id is null or public.has_project_access(project_id))
  )
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'accountant'])
    and (project_id is null or public.has_project_access(project_id))
  );

drop policy if exists "Leadership delete documents" on public.project_documents;
create policy "Leadership delete documents"
  on public.project_documents for delete to authenticated
  using (public.has_any_role(array['super_admin', 'operations_manager']));

-- Private Storage Bucket for Document Vault
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'document-vault',
  'document-vault',
  false,
  15728640,
  array[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/csv',
    'application/zip'
  ]
)
on conflict (id) do nothing;

drop policy if exists "Internal staff read vault files" on storage.objects;
create policy "Internal staff read vault files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'document-vault'
    and public.is_internal_staff()
  );

drop policy if exists "Portal clients read visible vault files" on storage.objects;
create policy "Portal clients read visible vault files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'document-vault'
    and exists (
      select 1 from public.project_documents d
      where d.storage_path = name
        and d.client_visible = true
        and (
          (d.project_id is not null and public.is_portal_client_for_project(d.project_id))
          or (d.customer_id is not null and public.is_portal_client_for_customer(d.customer_id))
        )
    )
  );

drop policy if exists "Authorized staff upload vault files" on storage.objects;
create policy "Authorized staff upload vault files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'document-vault'
    and public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'accountant', 'sales_executive'])
  );

drop policy if exists "Leadership delete vault files" on storage.objects;
create policy "Leadership delete vault files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'document-vault'
    and public.has_any_role(array['super_admin', 'operations_manager'])
  );

-- ----------------------------------------------------------------------------
-- 4. Event-Driven Notifications (`public.notifications`)
-- ----------------------------------------------------------------------------
create table if not exists public.notifications (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  user_id      uuid references auth.users(id) on delete cascade,
  target_roles text[],
  event_type   text not null
    check (event_type in (
      'NEW_LEAD',
      'OVERDUE_TASK',
      'LOW_STOCK',
      'PAYMENT_DUE',
      'LEAVE_REQUEST',
      'FOLLOW_UP_DUE',
      'CLIENT_DOC_SHARED'
    )),
  severity     text not null default 'info' check (severity in ('info', 'warning', 'critical')),
  title        text not null,
  message      text not null,
  link_path    text,
  entity_key   text,
  is_read      boolean not null default false,
  read_at      timestamptz
);

create index if not exists idx_notif_created on public.notifications (created_at desc);
create index if not exists idx_notif_unread on public.notifications (is_read, created_at desc);
create unique index if not exists uq_notif_unread_entity
  on public.notifications (entity_key)
  where entity_key is not null and is_read = false;

alter table public.notifications enable row level security;

drop policy if exists "Users view matching notifications" on public.notifications;
create policy "Users view matching notifications"
  on public.notifications for select to authenticated
  using (
    auth.uid() = user_id
    or (
      user_id is null
      and target_roles is not null
      and public.has_any_role(target_roles)
    )
  );

drop policy if exists "Users mark own notifications read" on public.notifications;
create policy "Users mark own notifications read"
  on public.notifications for update to authenticated
  using (
    auth.uid() = user_id
    or (
      user_id is null
      and target_roles is not null
      and public.has_any_role(target_roles)
    )
  )
  with check (
    auth.uid() = user_id
    or (
      user_id is null
      and target_roles is not null
      and public.has_any_role(target_roles)
    )
  );

-- Event Triggers: New Lead, Low Stock, Leave Request
create or replace function public.notify_on_domain_event()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if tg_table_name = 'leads' and tg_op = 'INSERT' then
    insert into public.notifications (
      target_roles, event_type, severity, title, message, link_path, entity_key
    ) values (
      array['super_admin', 'operations_manager', 'project_manager', 'sales_executive'],
      'NEW_LEAD',
      'info',
      'New Lead Received',
      format('%s (%s) — %s', new.name, new.phone, coalesce(new.service_category, new.service_required)),
      '/leads',
      'lead:' || new.id::text
    ) on conflict do nothing;
  elsif tg_table_name = 'materials' then
    if new.is_active = true and new.current_stock <= new.reorder_level then
      insert into public.notifications (
        target_roles, event_type, severity, title, message, link_path, entity_key
      ) values (
        array['super_admin', 'operations_manager', 'procurement_manager', 'project_manager'],
        'LOW_STOCK',
        'warning',
        'Low Material Stock Alert',
        format('%s (%s) is at %s %s (reorder threshold: %s %s).', new.name, new.sku, new.current_stock, new.unit, new.reorder_level, new.unit),
        '/inventory',
        'low_stock:' || new.id::text
      ) on conflict do nothing;
    end if;
  elsif tg_table_name = 'leave_requests' and tg_op = 'INSERT' then
    insert into public.notifications (
      target_roles, event_type, severity, title, message, link_path, entity_key
    ) values (
      array['super_admin', 'operations_manager'],
      'LEAVE_REQUEST',
      'info',
      'New Leave Application',
      format('%s leave requested from %s to %s.', new.leave_type, new.start_date, new.end_date),
      '/team',
      'leave:' || new.id::text
    ) on conflict do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notify_new_lead on public.leads;
create trigger trg_notify_new_lead
  after insert on public.leads
  for each row execute function public.notify_on_domain_event();

drop trigger if exists trg_notify_low_stock on public.materials;
create trigger trg_notify_low_stock
  after insert or update of current_stock, reorder_level on public.materials
  for each row execute function public.notify_on_domain_event();

drop trigger if exists trg_notify_leave_request on public.leave_requests;
create trigger trg_notify_leave_request
  after insert on public.leave_requests
  for each row execute function public.notify_on_domain_event();

-- Sync Due Notifications RPC (overdue tasks, overdue follow-ups, due invoices)
create or replace function public.refresh_due_notifications()
returns int
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_count int := 0;
  v_row record;
begin
  if auth.uid() is null or not public.is_internal_staff() then
    return 0;
  end if;

  -- Overdue project tasks
  for v_row in
    select t.id, t.title, t.due_date, t.assigned_to, p.project_code
    from public.project_tasks t
    join public.projects p on p.id = t.project_id
    where t.status != 'Done'
      and t.due_date is not null
      and t.due_date < current_date
  loop
    insert into public.notifications (
      user_id, target_roles, event_type, severity, title, message, link_path, entity_key
    ) values (
      v_row.assigned_to,
      case when v_row.assigned_to is null then array['super_admin', 'operations_manager', 'project_manager'] else null end,
      'OVERDUE_TASK',
      'warning',
      'Overdue Project Task',
      format('%s · "%s" was due on %s.', v_row.project_code, v_row.title, v_row.due_date),
      '/projects',
      'overdue_task:' || v_row.id::text
    ) on conflict do nothing;
    if found then v_count := v_count + 1; end if;
  end loop;

  -- Payment due invoices (within 3 days or overdue)
  for v_row in
    select i.id, i.invoice_number, i.due_date, p.project_code,
           greatest(0, i.grand_total - i.advance_adjusted - i.amount_paid) as balance_due
    from public.invoices i
    join public.projects p on p.id = i.project_id
    where i.status in ('Issued', 'Partially Paid', 'Overdue')
      and i.due_date is not null
      and i.due_date <= (current_date + 3)
      and (i.grand_total - i.advance_adjusted - i.amount_paid) > 0
  loop
    insert into public.notifications (
      target_roles, event_type, severity, title, message, link_path, entity_key
    ) values (
      array['super_admin', 'operations_manager', 'accountant'],
      'PAYMENT_DUE',
      case when v_row.due_date < current_date then 'critical' else 'warning' end,
      'Client Invoice Payment Due',
      format('%s (%s): ₹%s due on %s.', v_row.invoice_number, v_row.project_code, v_row.balance_due, v_row.due_date),
      '/payments',
      'invoice_due:' || v_row.id::text
    ) on conflict do nothing;
    if found then v_count := v_count + 1; end if;
  end loop;

  -- Overdue CRM follow-ups
  for v_row in
    select f.id, f.due_date, f.notes, f.user_id
    from public.follow_ups f
    where f.status = 'Pending'
      and f.due_date < current_date
  loop
    insert into public.notifications (
      user_id, target_roles, event_type, severity, title, message, link_path, entity_key
    ) values (
      v_row.user_id,
      array['super_admin', 'operations_manager', 'sales_executive'],
      'FOLLOW_UP_DUE',
      'warning',
      'Overdue Lead Follow-up',
      format('Follow-up scheduled for %s is overdue.', v_row.due_date),
      '/follow-ups',
      'followup_due:' || v_row.id::text
    ) on conflict do nothing;
    if found then v_count := v_count + 1; end if;
  end loop;

  return v_count;
end;
$$;

commit;
