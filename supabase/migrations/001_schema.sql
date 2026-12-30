-- 001_schema.sql
-- Esquema multitenant para plataforma SaaS de carta digital y pedidos para heladerías.
-- Todas las tablas operativas incluyen tenant_id para aislamiento estricto con RLS.

create extension if not exists "pgcrypto";

-- 1. Tenants (heladerías)
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tagline text not null default '',
  primary_color text not null default '#73103a',
  logo_url text,
  cover_url text,
  address text not null default '',
  maps_url text not null default '',
  phone text not null default '',
  business_whatsapp text not null default '',
  whatsapp_mode text not null default 'waLink' check (whatsapp_mode in ('mock', 'waLink', 'cloudApi')),
  mercado_pago_connected boolean not null default false,
  mercado_pago_account_label text,
  -- El token OAuth de MP de cada heladería se guarda encriptado/aislado en tabla server-only
  opening_hours jsonb not null default '[]'::jsonb,
  estimated_delay_minutes integer not null default 25,
  is_open_override boolean,
  delivery_zones jsonb not null default '[]'::jsonb,
  plan_id text not null default 'basico' check (plan_id in ('basico', 'pro', 'premium')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Credenciales privadas por tenant (NUNCA accesibles desde el navegador)
create table if not exists public.tenant_secrets (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  mp_access_token_encrypted text,
  mp_refresh_token_encrypted text,
  updated_at timestamptz not null default now()
);

-- 2. Usuarios por tenant y rol
create table if not exists public.tenant_users (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  auth_user_id uuid unique, -- referencia a auth.users(id)
  email text not null,
  name text not null,
  role text not null check (role in ('superadmin', 'dueno', 'heladero')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (tenant_id, email)
);
create index if not exists idx_tenant_users_tenant on public.tenant_users(tenant_id);

-- 3. Catálogo: categorías, gustos, formatos, extras y cupones
create table if not exists public.flavor_categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  visible boolean not null default true,
  in_stock boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists idx_flavor_categories_tenant on public.flavor_categories(tenant_id);

create table if not exists public.flavors (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  category_id uuid not null references public.flavor_categories(id) on delete restrict,
  name text not null,
  description text not null default '',
  in_stock boolean not null default true,
  sort_order integer not null default 0,
  image_url text,
  created_at timestamptz not null default now()
);
create index if not exists idx_flavors_tenant on public.flavors(tenant_id);
create index if not exists idx_flavors_category on public.flavors(category_id);

create table if not exists public.product_formats (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  description text not null default '',
  price_ars integer not null check (price_ars >= 0),
  cost_ars integer check (cost_ars is null or cost_ars >= 0),
  max_flavors integer not null check (max_flavors >= 1),
  image_url text,
  active boolean not null default true,
  sort_order integer not null default 0
);
create index if not exists idx_product_formats_tenant on public.product_formats(tenant_id);

create table if not exists public.extras (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  description text not null default '',
  price_ars integer not null check (price_ars >= 0),
  cost_ars integer check (cost_ars is null or cost_ars >= 0),
  in_stock boolean not null default true,
  image_url text
);
create index if not exists idx_extras_tenant on public.extras(tenant_id);

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  code text not null,
  type text not null check (type in ('percent', 'fixed')),
  value integer not null check (value > 0),
  min_order_ars integer not null default 0,
  max_uses integer,
  used_count integer not null default 0,
  active boolean not null default true,
  expires_at timestamptz,
  unique (tenant_id, code)
);
create index if not exists idx_coupons_tenant on public.coupons(tenant_id);

-- 4. CRM: clientes, reglas automáticas y log de mensajes
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  google_id text,
  name text not null,
  email text,
  phone text not null,
  favorite_flavor_ids jsonb not null default '[]'::jsonb,
  total_spent_ars integer not null default 0,
  orders_count integer not null default 0,
  last_order_at timestamptz,
  segment text not null default 'nuevo' check (segment in ('nuevo', 'frecuente', 'vip', 'dormido')),
  promo_opt_in boolean not null default false,
  opted_out_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_customers_tenant on public.customers(tenant_id);
create index if not exists idx_customers_phone on public.customers(tenant_id, phone);

create table if not exists public.crm_automation_rules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  trigger text not null check (trigger in ('bienvenida', 'falta_un_sello', 'cliente_dormido', 'encuesta_post_entrega')),
  name text not null,
  enabled boolean not null default true,
  message_template text not null,
  dormant_days integer,
  unique (tenant_id, trigger)
);
create index if not exists idx_crm_rules_tenant on public.crm_automation_rules(tenant_id);

-- 5. Pedidos
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  order_number text not null,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  items jsonb not null,
  extras jsonb not null default '[]'::jsonb,
  delivery_type text not null check (delivery_type in ('delivery', 'pickup')),
  delivery_address text,
  delivery_zone_id text,
  delivery_zone_name text,
  delivery_fee_ars integer not null default 0,
  coupon_code text,
  discount_ars integer not null default 0,
  subtotal_ars integer not null,
  total_ars integer not null,
  total_cost_ars integer,
  payment_method text not null check (payment_method in ('mercadopago', 'efectivo')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'approved', 'rejected', 'refunded')),
  payment_reference text,
  status text not null default 'recibido' check (status in ('recibido', 'aceptado', 'preparando', 'enviando', 'listo_para_retirar', 'entregado', 'cancelado')),
  notes text,
  whatsapp_notification_status text not null default 'pending' check (whatsapp_notification_status in ('pending', 'sent', 'failed')),
  whatsapp_retry_count integer not null default 0,
  stamp_awarded boolean not null default false,
  status_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, order_number)
);
create index if not exists idx_orders_tenant_created on public.orders(tenant_id, created_at desc);

-- 6. Fidelidad
create table if not exists public.loyalty_configs (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  enabled boolean not null default true,
  stamps_required integer not null default 5 check (stamps_required >= 2),
  reward_description text not null default '¼ kg gratis',
  reward_type text not null default 'free_format' check (reward_type in ('free_format', 'discount_fixed', 'discount_percent')),
  reward_value integer not null default 0
);

create table if not exists public.loyalty_cards (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  stamps_count integer not null default 0,
  rewards_available integer not null default 0,
  total_rewards_redeemed integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (tenant_id, customer_id)
);
create index if not exists idx_loyalty_cards_tenant on public.loyalty_cards(tenant_id);

create table if not exists public.stamp_transactions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  type text not null check (type in ('earned', 'redeemed', 'adjusted')),
  delta integer not null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists idx_stamp_tx_tenant on public.stamp_transactions(tenant_id);

-- 7. Registro de mensajes WhatsApp
create table if not exists public.message_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  order_id uuid references public.orders(id) on delete set null,
  direction text not null check (direction in ('customer', 'business')),
  channel text not null check (channel in ('mock', 'waLink', 'cloudApi')),
  category text not null check (category in ('transactional', 'promotional')),
  recipient_phone text not null,
  body text not null,
  template_name text,
  wa_link_url text,
  status text not null check (status in ('queued', 'sent', 'failed')),
  retry_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_message_logs_tenant on public.message_logs(tenant_id, created_at desc);

-- 8. Auditoría del asistente IA
create table if not exists public.assistant_action_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references public.tenant_users(id) on delete cascade,
  user_role text not null,
  prompt text not null,
  tool_name text not null,
  tool_args jsonb not null default '{}'::jsonb,
  summary text not null,
  requires_confirmation boolean not null default false,
  confirmed boolean not null default false,
  executed boolean not null default false,
  undo_snapshot jsonb,
  undone boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_assistant_logs_tenant on public.assistant_action_logs(tenant_id, created_at desc);
