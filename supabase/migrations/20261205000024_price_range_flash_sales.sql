-- Price range flash sales: a website flash sale split into price categories
-- (e.g. "₱20,000 below", "₱30,000 below"). Each piece is added under a category with its
-- sale price (at or below the category's amount). Checkout charges the sale price while it runs.
alter table public.flash_sale_events drop constraint if exists flash_sale_events_kind_check;
alter table public.flash_sale_events add constraint flash_sale_events_kind_check check (kind in ('website', 'group', 'range'));
alter table public.flash_sale_events add column if not exists price_tiers numeric(12, 2)[] not null default '{}';
alter table public.flash_sale_items add column if not exists tier_cap numeric(12, 2) check (tier_cap is null or tier_cap > 0);

-- Website and price range flash sales change what checkout charges (group sales don't).
create or replace function public.flash_price(p_product uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select min(i.sale_price)
    from flash_sale_items i join flash_sale_events e on e.id = i.event_id
   where i.product_id = p_product and e.kind in ('website', 'range') and e.deleted_at is null
     and now() >= e.starts_at and now() < e.ends_at;
$$;
