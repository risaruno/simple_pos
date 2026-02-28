create table if not exists inventory_balances (
  product_code text primary key references products(product_code) on delete cascade,
  quantity_box integer not null default 0,
  quantity_ea integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_code text not null references products(product_code) on delete cascade,
  movement_type text not null check (movement_type in ('adjustment', 'pos_sale', 'import', 'order_sync')),
  quantity_box_delta integer not null default 0,
  quantity_ea_delta integer not null,
  reason text not null,
  reference text,
  created_at timestamptz not null default now()
);

create table if not exists sales_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  status text not null default 'paid' check (status in ('paid', 'cancelled')),
  subtotal numeric(12,2) not null,
  total numeric(12,2) not null,
  payment_method text not null check (payment_method in ('cash', 'card', 'transfer')),
  paid_amount numeric(12,2) not null,
  cashier_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists sales_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references sales_orders(id) on delete cascade,
  product_code text not null references products(product_code),
  quantity_ea integer not null,
  unit_price numeric(12,2) not null,
  line_total numeric(12,2) not null
);

create or replace function set_inventory_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger inventory_balances_set_updated_at
before update on inventory_balances
for each row execute function set_inventory_updated_at();

create or replace function apply_stock_adjustment(
  p_product_code text,
  p_quantity_ea_delta integer,
  p_quantity_box_delta integer,
  p_reason text,
  p_reference text
)
returns inventory_balances
language plpgsql
security definer
as $$
declare
  v_current inventory_balances;
  v_result inventory_balances;
begin
  select * into v_current
  from inventory_balances
  where product_code = p_product_code
  for update;

  if not found then
    insert into inventory_balances (product_code, quantity_box, quantity_ea)
    values (p_product_code, 0, 0)
    returning * into v_current;
  end if;

  if (v_current.quantity_ea + p_quantity_ea_delta) < 0 then
    raise exception 'Insufficient EA stock for product %', p_product_code;
  end if;

  if (v_current.quantity_box + p_quantity_box_delta) < 0 then
    raise exception 'Insufficient Box stock for product %', p_product_code;
  end if;

  update inventory_balances
  set
    quantity_ea = quantity_ea + p_quantity_ea_delta,
    quantity_box = quantity_box + p_quantity_box_delta
  where product_code = p_product_code
  returning * into v_result;

  insert into stock_movements (
    product_code,
    movement_type,
    quantity_box_delta,
    quantity_ea_delta,
    reason,
    reference
  )
  values (
    p_product_code,
    'adjustment',
    p_quantity_box_delta,
    p_quantity_ea_delta,
    p_reason,
    p_reference
  );

  return v_result;
end;
$$;

create or replace view sales_order_detail_view as
select
  so.order_number,
  so.status,
  so.subtotal,
  so.total,
  so.payment_method,
  so.paid_amount,
  so.cashier_name,
  so.created_at,
  json_agg(
    json_build_object(
      'productCode', soi.product_code,
      'quantityEa', soi.quantity_ea,
      'unitPrice', soi.unit_price,
      'lineTotal', soi.line_total
    )
  ) as items
from sales_orders so
join sales_order_items soi on soi.order_id = so.id
group by so.id;

create or replace function create_pos_order(
  p_order_number text,
  p_payment_method text,
  p_paid_amount numeric,
  p_cashier_name text,
  p_items jsonb
)
returns sales_order_detail_view
language plpgsql
security definer
as $$
declare
  v_item jsonb;
  v_subtotal numeric(12,2) := 0;
  v_total numeric(12,2) := 0;
  v_line_total numeric(12,2);
  v_order_id uuid;
  v_result sales_order_detail_view;
begin
  if jsonb_array_length(p_items) = 0 then
    raise exception 'Order items cannot be empty';
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_line_total := ((v_item->>'quantityEa')::integer * (v_item->>'unitPrice')::numeric(12,2));
    v_subtotal := v_subtotal + v_line_total;
  end loop;

  v_total := v_subtotal;

  if p_paid_amount < v_total then
    raise exception 'Paid amount is less than order total';
  end if;

  insert into sales_orders (
    order_number,
    subtotal,
    total,
    payment_method,
    paid_amount,
    cashier_name
  )
  values (
    p_order_number,
    v_subtotal,
    v_total,
    p_payment_method,
    p_paid_amount,
    p_cashier_name
  )
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_line_total := ((v_item->>'quantityEa')::integer * (v_item->>'unitPrice')::numeric(12,2));

    insert into sales_order_items (
      order_id,
      product_code,
      quantity_ea,
      unit_price,
      line_total
    )
    values (
      v_order_id,
      v_item->>'productCode',
      (v_item->>'quantityEa')::integer,
      (v_item->>'unitPrice')::numeric(12,2),
      v_line_total
    );

    perform apply_stock_adjustment(
      v_item->>'productCode',
      -((v_item->>'quantityEa')::integer),
      0,
      'POS sale',
      p_order_number
    );

    update stock_movements
    set movement_type = 'pos_sale'
    where reference = p_order_number
      and product_code = v_item->>'productCode'
      and movement_type = 'adjustment';
  end loop;

  select * into v_result
  from sales_order_detail_view
  where order_number = p_order_number;

  return v_result;
end;
$$;