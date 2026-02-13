-- Supabase schema for Laundry Management App
-- This file is a reference. Apply it in the Supabase SQL editor.

-- ============================================
-- ENUMS
-- ============================================

create type public.order_status as enum (
  'pending',
  'processing',
  'ready',
  'completed',
  'cancelled'
);

create type public.payment_status as enum (
  'unpaid',
  'partial',
  'paid'
);

-- ============================================
-- TABLES
-- ============================================

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  address text,
  created_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  unit text not null default 'kg', -- kg, piece, dll.
  price_per_unit numeric(12,2) not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid references public.customers(id) on delete set null,
  status public.order_status not null default 'pending',
  payment_status public.payment_status not null default 'unpaid',
  total_amount numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  net_amount numeric(12,2) not null default 0,
  notes text,
  received_at timestamptz not null default now(),
  due_at timestamptz,
  completed_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  service_id uuid not null references public.services(id),
  quantity numeric(10,2) not null check (quantity > 0),
  unit_price numeric(12,2) not null,
  line_total numeric(12,2) not null,
  notes text
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  method text not null, -- cash, transfer, e-wallet, etc.
  paid_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

-- ============================================
-- INDEXES
-- ============================================

create index if not exists idx_orders_customer_id on public.orders(customer_id);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_payment_status on public.orders(payment_status);
create index if not exists idx_orders_received_at on public.orders(received_at desc);

create index if not exists idx_order_items_order_id on public.order_items(order_id);
create index if not exists idx_order_items_service_id on public.order_items(service_id);

create index if not exists idx_payments_order_id on public.payments(order_id);

-- ============================================
-- SIMPLE RLS SETUP (optional)
-- ============================================

-- Enable RLS on main tables
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;

-- Policy: staff users can see all rows.
-- Adjust to your needs (e.g., based on custom role in auth.users.user_metadata->>'role').

create policy "Allow read for authenticated users" on public.customers
  for select using (auth.role() = 'authenticated');

create policy "Allow read for authenticated users" on public.orders
  for select using (auth.role() = 'authenticated');

create policy "Allow read for authenticated users" on public.order_items
  for select using (auth.role() = 'authenticated');

create policy "Allow read for authenticated users" on public.payments
  for select using (auth.role() = 'authenticated');

create policy "Allow write for authenticated users" on public.customers
  for all using (auth.role() = 'authenticated') with check (true);

create policy "Allow write for authenticated users" on public.orders
  for all using (auth.role() = 'authenticated') with check (true);

create policy "Allow write for authenticated users" on public.order_items
  for all using (auth.role() = 'authenticated') with check (true);

create policy "Allow write for authenticated users" on public.payments
  for all using (auth.role() = 'authenticated') with check (true);

