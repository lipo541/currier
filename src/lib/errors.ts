export function isOrdersTableMissing(message: string | null | undefined) {
  if (!message) return false;
  return message.includes("Could not find the table 'public.orders'");
}

export const ORDERS_TABLE_SQL = `create extension if not exists "uuid-ossp";

create table public.orders (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

alter table public.orders enable row level security;

create policy "insert_own_order" on public.orders for insert with check (auth.uid() = user_id);
create policy "select_own_orders" on public.orders for select using (auth.uid() = user_id);
create policy "admin_all_orders" on public.orders for all using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
) with check (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);`;