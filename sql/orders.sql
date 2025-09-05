-- Orders table creation script
-- Run this inside Supabase SQL editor.

create extension if not exists "uuid-ossp";

-- Core table
create table if not exists public.orders (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

-- Realtime publication (add table to replication so subscriptions work)
alter publication supabase_realtime add table public.orders;

-- Enable RLS
alter table public.orders enable row level security;

-- Drop old policies if re-running (ignore errors if first run)
drop policy if exists insert_own_order on public.orders;
drop policy if exists select_own_orders on public.orders;
drop policy if exists update_own_orders on public.orders;
drop policy if exists cancel_own_orders on public.orders;
drop policy if exists admin_all_orders on public.orders;

-- Regular user: can insert only own rows
create policy insert_own_order on public.orders
  for insert with check (auth.uid() = user_id);

-- Regular user: can select only own rows
create policy select_own_orders on public.orders
  for select using (auth.uid() = user_id);

-- User can update own order (payload/status) only while not delivered/canceled
create policy update_own_orders on public.orders
  for update using (
    auth.uid() = user_id AND status in ('new','processing')
  ) with check (
    auth.uid() = user_id
  );

-- User can cancel own order (set status = 'canceled') while not delivered
create policy cancel_own_orders on public.orders
  for update using (
    auth.uid() = user_id AND status <> 'delivered'
  ) with check (
    auth.uid() = user_id
  );

-- Admin (profiles.role = 'admin'): full access
create policy admin_all_orders on public.orders
  for all using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  ) with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

-- Optional: quick test (uncomment to verify)
-- select * from public.orders limit 1;

-- Force PostgREST schema cache reload (any trivial DDL works); only needed if API can't see the table immediately.
-- alter table public.orders add column _tmp_refresh int; alter table public.orders drop column _tmp_refresh; 
