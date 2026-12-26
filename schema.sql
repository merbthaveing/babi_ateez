create table if not exists forms (
  id uuid primary key,
  slug text not null unique,
  published boolean not null default false,
  config jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id text primary key,
  form_id uuid not null references forms(id) on delete restrict,
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  customer jsonb not null,
  items jsonb not null,
  total_quantity integer not null check (total_quantity > 0),
  total_amount bigint not null check (total_amount >= 0),
  payment_method text not null check (payment_method in ('cod','bank')),
  payment_status text not null check (payment_status in ('unpaid','pending','paid','rejected')),
  order_status text not null check (order_status in ('new','confirmed','preparing','completed','cancelled')),
  receipt_path text
);
create index if not exists orders_created_idx on orders (created_at desc);

-- RLS on with no policies: the public anon key can read and write nothing.
-- Only the server (service role key) touches these tables.
alter table forms enable row level security;
alter table orders enable row level security;
