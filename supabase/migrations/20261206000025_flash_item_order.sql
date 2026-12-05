-- Flash sale pieces can be arranged (drag handle in admin); Item #s follow this order.
alter table public.flash_sale_items add column if not exists position integer;
