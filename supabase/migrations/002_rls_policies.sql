-- 002_rls_policies.sql
-- Políticas Row Level Security (RLS) por tenant_id y rol (superadmin, dueno, heladero).

-- Funciones auxiliares basadas en auth.uid()
create or replace function public.current_tenant_id()
returns uuid
language sql
stable
security definer
as $$
  select tenant_id
  from public.tenant_users
  where auth_user_id = auth.uid() and active = true
  limit 1;
$$;

create or replace function public.current_tenant_role()
returns text
language sql
stable
security definer
as $$
  select role
  from public.tenant_users
  where auth_user_id = auth.uid() and active = true
  limit 1;
$$;

create or replace function public.is_superadmin()
returns boolean
language sql
stable
security definer
as $$
  select coalesce(public.current_tenant_role() = 'superadmin', false);
$$;

-- Habilitar RLS en todas las tablas
alter table public.tenants enable row level security;
alter table public.tenant_secrets enable row level security;
alter table public.tenant_users enable row level security;
alter table public.flavor_categories enable row level security;
alter table public.flavors enable row level security;
alter table public.product_formats enable row level security;
alter table public.extras enable row level security;
alter table public.coupons enable row level security;
alter table public.customers enable row level security;
alter table public.crm_automation_rules enable row level security;
alter table public.orders enable row level security;
alter table public.loyalty_configs enable row level security;
alter table public.loyalty_cards enable row level security;
alter table public.stamp_transactions enable row level security;
alter table public.message_logs enable row level security;
alter table public.assistant_action_logs enable row level security;

-- tenant_secrets: bloqueada por completo para anon/authenticated (solo service_role en servidor)
create policy "secrets_deny_all" on public.tenant_secrets
  for all using (false) with check (false);

-- tenants: lectura pública para la carta /h/[slug]; edición solo dueño o superadmin del tenant
create policy "tenants_public_read" on public.tenants
  for select using (true);

create policy "tenants_owner_update" on public.tenants
  for update using (
    public.is_superadmin()
    or (id = public.current_tenant_id() and public.current_tenant_role() = 'dueno')
  );

-- tenant_users: solo miembros del mismo tenant o superadmin
create policy "tenant_users_read" on public.tenant_users
  for select using (
    public.is_superadmin() or tenant_id = public.current_tenant_id()
  );

-- Catálogo público (lectura para carta QR) + escritura restringida al tenant
create policy "categories_public_read" on public.flavor_categories
  for select using (visible = true or tenant_id = public.current_tenant_id() or public.is_superadmin());

create policy "categories_owner_write" on public.flavor_categories
  for all using (
    public.is_superadmin()
    or (tenant_id = public.current_tenant_id() and public.current_tenant_role() = 'dueno')
  );

create policy "flavors_public_read" on public.flavors
  for select using (true);

create policy "flavors_staff_write" on public.flavors
  for all using (
    public.is_superadmin()
    or (tenant_id = public.current_tenant_id() and public.current_tenant_role() in ('dueno', 'heladero'))
  );

create policy "formats_public_read" on public.product_formats
  for select using (active = true or tenant_id = public.current_tenant_id() or public.is_superadmin());

create policy "formats_owner_write" on public.product_formats
  for all using (
    public.is_superadmin()
    or (tenant_id = public.current_tenant_id() and public.current_tenant_role() = 'dueno')
  );

create policy "extras_public_read" on public.extras
  for select using (true);

create policy "extras_owner_write" on public.extras
  for all using (
    public.is_superadmin()
    or (tenant_id = public.current_tenant_id() and public.current_tenant_role() = 'dueno')
  );

create policy "coupons_tenant_all" on public.coupons
  for all using (
    public.is_superadmin()
    or (tenant_id = public.current_tenant_id() and public.current_tenant_role() = 'dueno')
  );

-- Pedidos: el staff del tenant lee y actualiza estados; creación y confirmación de pago pasan por Route Handlers del servidor (service_role)
create policy "orders_staff_select" on public.orders
  for select using (
    public.is_superadmin() or tenant_id = public.current_tenant_id()
  );

create policy "orders_staff_update" on public.orders
  for update using (
    public.is_superadmin()
    or (tenant_id = public.current_tenant_id() and public.current_tenant_role() in ('dueno', 'heladero'))
  );

-- CRM, Fidelidad, Mensajes y Asistente IA: estrictamente aislados por tenant_id
create policy "customers_tenant_access" on public.customers
  for all using (public.is_superadmin() or tenant_id = public.current_tenant_id());

create policy "crm_rules_owner_access" on public.crm_automation_rules
  for all using (
    public.is_superadmin()
    or (tenant_id = public.current_tenant_id() and public.current_tenant_role() = 'dueno')
  );

create policy "loyalty_configs_read" on public.loyalty_configs
  for select using (true);

create policy "loyalty_configs_owner_write" on public.loyalty_configs
  for all using (
    public.is_superadmin()
    or (tenant_id = public.current_tenant_id() and public.current_tenant_role() = 'dueno')
  );

create policy "loyalty_cards_tenant_access" on public.loyalty_cards
  for all using (public.is_superadmin() or tenant_id = public.current_tenant_id());

create policy "stamp_tx_tenant_access" on public.stamp_transactions
  for all using (public.is_superadmin() or tenant_id = public.current_tenant_id());

create policy "message_logs_tenant_access" on public.message_logs
  for all using (public.is_superadmin() or tenant_id = public.current_tenant_id());

create policy "assistant_logs_owner_access" on public.assistant_action_logs
  for all using (
    public.is_superadmin()
    or (tenant_id = public.current_tenant_id() and public.current_tenant_role() = 'dueno')
  );
