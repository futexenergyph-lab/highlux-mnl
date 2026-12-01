-- Product history: edits and status changes made in admin (price, photos, name, status…), shown in ⋮ → Product history.
-- Bidding, flash sales and sales are read from their own tables, so they show even for older pieces.
create table if not exists public.product_events (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  summary     text not null,
  created_at  timestamptz not null default now()
);
alter table public.product_events enable row level security;
create index if not exists product_events_product_idx on public.product_events (product_id, created_at desc);
