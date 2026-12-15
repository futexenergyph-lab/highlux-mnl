-- Owner accounts and approvals.
-- Owners (profiles.is_owner) see everything. Other admins/staff can't see capital or profit, and their
-- price changes and listing deletes wait in product_change_requests until an owner approves or rejects them.

alter table public.profiles add column if not exists is_owner boolean not null default false;

-- Owners: Jeffrey and Lynette. Admin (not owner): Lalaine. (Accounts must already exist: they sign up first.)
update public.profiles p set role = 'admin', is_owner = true
  from auth.users u
 where u.id = p.id and lower(u.email) in ('jeffreytalla16@gmail.com', 'lynettelesin23@gmail.com');
update public.profiles p set role = 'admin', is_owner = false
  from auth.users u
 where u.id = p.id and lower(u.email) = 'lalainelesin08@gmail.com';

create table if not exists public.product_change_requests (
  id                    uuid primary key default gen_random_uuid(),
  product_id            uuid not null,
  kind                  text not null check (kind in ('price', 'delete')),
  price                 numeric(12,2),
  compare_at_price      numeric(12,2),
  product_title         text not null default '',
  old_price             numeric(12,2),
  old_compare_at_price  numeric(12,2),
  requested_by          text not null default '',
  status                text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_by            text,
  created_at            timestamptz not null default now(),
  decided_at            timestamptz
);
create index if not exists product_change_requests_pending on public.product_change_requests (status, created_at desc);

-- Only the server (service role) reads and writes these.
alter table public.product_change_requests enable row level security;
