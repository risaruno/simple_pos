create extension if not exists "pgcrypto";

create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists sub_categories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (category_id, name)
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  product_code text not null unique,
  category_id uuid not null references categories(id),
  sub_category_id uuid not null references sub_categories(id),
  display_name text,
  unit_type text not null,
  net_weight text not null,
  storage_type text not null,
  origin_country text not null,
  barcode text,
  hs_code text,
  remarks text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists product_names (
  product_id uuid not null references products(id) on delete cascade,
  locale text not null check (locale in ('kr', 'en', 'id')),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (product_id, locale)
);

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger products_set_updated_at
before update on products
for each row execute function set_updated_at();

create trigger product_names_set_updated_at
before update on product_names
for each row execute function set_updated_at();

create or replace view product_view as
select
  p.id,
  p.product_code,
  c.name as category,
  sc.name as sub_category,
  p.display_name,
  p.unit_type,
  p.net_weight,
  p.storage_type,
  p.origin_country,
  p.barcode,
  p.hs_code,
  p.remarks,
  max(case when pn.locale = 'kr' then pn.name end) as name_kr,
  max(case when pn.locale = 'en' then pn.name end) as name_en,
  max(case when pn.locale = 'id' then pn.name end) as name_id,
  p.created_at,
  p.updated_at
from products p
join categories c on c.id = p.category_id
join sub_categories sc on sc.id = p.sub_category_id
left join product_names pn on pn.product_id = p.id
group by p.id, c.name, sc.name;

create or replace function upsert_product_with_names(
  p_product_code text,
  p_category_name text,
  p_sub_category_name text,
  p_display_name text,
  p_unit_type text,
  p_net_weight text,
  p_storage_type text,
  p_origin_country text,
  p_barcode text,
  p_hs_code text,
  p_remarks text,
  p_name_kr text,
  p_name_en text,
  p_name_id text
)
returns product_view
language plpgsql
security definer
as $$
declare
  v_category_id uuid;
  v_sub_category_id uuid;
  v_product_id uuid;
  v_product product_view;
begin
  insert into categories (name)
  values (p_category_name)
  on conflict (name) do update set name = excluded.name
  returning id into v_category_id;

  insert into sub_categories (category_id, name)
  values (v_category_id, p_sub_category_name)
  on conflict (category_id, name) do update set name = excluded.name
  returning id into v_sub_category_id;

  insert into products (
    product_code,
    category_id,
    sub_category_id,
    display_name,
    unit_type,
    net_weight,
    storage_type,
    origin_country,
    barcode,
    hs_code,
    remarks
  )
  values (
    p_product_code,
    v_category_id,
    v_sub_category_id,
    p_display_name,
    p_unit_type,
    p_net_weight,
    p_storage_type,
    p_origin_country,
    p_barcode,
    p_hs_code,
    p_remarks
  )
  on conflict (product_code) do update
  set
    category_id = excluded.category_id,
    sub_category_id = excluded.sub_category_id,
    display_name = excluded.display_name,
    unit_type = excluded.unit_type,
    net_weight = excluded.net_weight,
    storage_type = excluded.storage_type,
    origin_country = excluded.origin_country,
    barcode = excluded.barcode,
    hs_code = excluded.hs_code,
    remarks = excluded.remarks
  returning id into v_product_id;

  if p_name_kr is not null then
    insert into product_names (product_id, locale, name)
    values (v_product_id, 'kr', p_name_kr)
    on conflict (product_id, locale) do update set name = excluded.name;
  end if;

  if p_name_en is not null then
    insert into product_names (product_id, locale, name)
    values (v_product_id, 'en', p_name_en)
    on conflict (product_id, locale) do update set name = excluded.name;
  end if;

  if p_name_id is not null then
    insert into product_names (product_id, locale, name)
    values (v_product_id, 'id', p_name_id)
    on conflict (product_id, locale) do update set name = excluded.name;
  end if;

  select * into v_product
  from product_view
  where product_code = p_product_code;

  return v_product;
end;
$$;