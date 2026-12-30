-- seed.sql
-- Datos semilla de la heladería ficticia "Polo Sur" para pruebas en Supabase.

with polo as (
  insert into public.tenants (
    slug, name, tagline, primary_color, address, maps_url, phone, business_whatsapp,
    whatsapp_mode, mercado_pago_connected, mercado_pago_account_label,
    estimated_delay_minutes, is_open_override, plan_id, is_demo, delivery_zones
  ) values (
    'polo-sur',
    'Polo Sur',
    'Helado artesanal de autor · Hecho cada mañana en el barrio',
    '#73103a',
    'Av. Santa Fe 3420, Palermo, CABA',
    'https://maps.google.com/?q=Av.+Santa+Fe+3420,+Palermo,+CABA',
    '+54 9 11 5555-0100',
    '5491155550100',
    'waLink',
    true,
    'Polo Sur SRL',
    25,
    true,
    'premium',
    true,
    '[
      {"id":"zone_palermo","name":"Palermo (hasta 15 cuadras)","feeArs":1500,"enabled":true},
      {"id":"zone_recoleta","name":"Recoleta / Villa Crespo","feeArs":2200,"enabled":true},
      {"id":"zone_belgrano","name":"Belgrano / Colegiales","feeArs":2800,"enabled":true}
    ]'::jsonb
  )
  returning id
),
cats as (
  insert into public.flavor_categories (tenant_id, name, sort_order, visible, in_stock)
  select id, name, sort_order, true, true
  from polo, (values
    ('Dulce de leche', 1),
    ('Chocolates', 2),
    ('Cremas', 3),
    ('Frutales', 4)
  ) as v(name, sort_order)
  returning id, tenant_id, name
),
insert_formats as (
  insert into public.product_formats (tenant_id, name, description, price_ars, cost_ars, max_flavors, active, sort_order)
  select id, name, descr, price, cost, max_f, true, s
  from polo, (values
    ('1 kg', 'Ideal para compartir (hasta 4 gustos).', 16500, 7200, 4, 1),
    ('½ kg', 'Para dos o tres personas (hasta 3 gustos).', 9200, 4100, 3, 2),
    ('¼ kg', 'Porción generosa individual (hasta 3 gustos).', 5200, 2300, 3, 3),
    ('Cono de 2 bochas', 'Cucurucho artesanal crocante.', 4100, 1600, 2, 4),
    ('Cono de 1 bocha', 'Cucurucho artesanal de una bocha.', 2900, 1100, 1, 5)
  ) as v(name, descr, price, cost, max_f, s)
),
insert_extras as (
  insert into public.extras (tenant_id, name, description, price_ars, cost_ars, in_stock)
  select id, name, descr, price, cost, true
  from polo, (values
    ('Pack x3 cucuruchos', 'Cucuruchos artesanales en bolsa sellada.', 1500, 500),
    ('Salsa de chocolate', 'Pote individual de ganache tibia.', 1200, 450),
    ('Topping Rocklets', 'Confites de chocolate.', 1100, 400)
  ) as v(name, descr, price, cost)
),
insert_loyalty as (
  insert into public.loyalty_configs (tenant_id, enabled, stamps_required, reward_description, reward_type, reward_value)
  select id, true, 5, '¼ kg gratis en tu próximo pedido', 'free_format', 5200 from polo
),
insert_rules as (
  insert into public.crm_automation_rules (tenant_id, trigger, name, enabled, message_template, dormant_days)
  select id, trig, rname, true, tmpl, ddays
  from polo, (values
    ('bienvenida', 'Bienvenida al club de sellos', '¡Hola {{nombre}}! Gracias por pedir en {{heladeria}} 🍦', null::integer),
    ('falta_un_sello', 'Falta solo 1 sello para el premio', '¡{{nombre}}, te falta solo 1 sello en {{heladeria}} para tu ¼ kg gratis!', null::integer),
    ('cliente_dormido', 'Reactivación de cliente dormido', '¡Te extrañamos {{nombre}}! Volvé a {{heladeria}} con el cupón POLOSUR10.', 30),
    ('encuesta_post_entrega', 'Encuesta posterior a la entrega', '¡Esperamos que hayas disfrutado tu helado de {{heladeria}}, {{nombre}}!', null::integer)
  ) as v(trig, rname, tmpl, ddays)
)
insert into public.flavors (tenant_id, category_id, name, description, in_stock, sort_order)
select c.tenant_id, c.id, v.fname, v.fdesc, v.stock, v.s
from cats c
join (values
  ('Dulce de leche', 'Dulce de leche clásico', 'Receta tradicional con dulce de leche repostero.', true, 1),
  ('Dulce de leche', 'Dulce de leche granizado', 'Con láminas crocantes de chocolate semiamargo.', true, 2),
  ('Dulce de leche', 'Dulce de leche brownie', 'Trozos de brownie húmedo y nueces tostadas.', true, 3),
  ('Chocolates', 'Chocolate clásico', 'Cacao seleccionado 55% suave y cremoso.', true, 4),
  ('Chocolates', 'Chocolate amargo 70%', 'Intenso cacao ecuatoriano sin lactosa.', true, 5),
  ('Chocolates', 'Chocolate con almendras', 'Almendras caramelizadas enteras.', false, 6),
  ('Cremas', 'Crema americana', 'Suave crema de leche fresca con toque de vainilla.', true, 7),
  ('Cremas', 'Tramontana', 'Crema americana, dulce de leche y bolitas bañadas.', true, 8),
  ('Cremas', 'Pistacho siciliano', 'Pasta pura de pistacho tostado.', true, 9),
  ('Frutales', 'Frutilla al agua', 'Frutillas frescas de estación, apto vegano.', true, 10),
  ('Frutales', 'Limón al agua', 'Jugo recién exprimido y ralladura natural.', true, 11)
) as v(cname, fname, fdesc, stock, s) on v.cname = c.name;
