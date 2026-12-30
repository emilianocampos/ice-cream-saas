# HeladoFlow — SaaS de carta digital y pedidos para heladerías

Plataforma web SaaS multitenant en español de Argentina (precios en ARS, diseño *mobile-first* y modo oscuro) construida con **Next.js (App Router), TypeScript estricto, Tailwind CSS, Zod y Vitest**.

Corre **100% completa sin variables de entorno ni servicios externos** gracias al modo `DATA_SOURCE=mock` sobre `localStorage` con la heladería demo **Polo Sur**.

---

## Cómo correr localmente (modo mock)

```bash
npm install
npm run dev
```

Abrí `http://localhost:3000`.

### Rutas disponibles
- `/` — Landing comercial con mockups visuales, beneficios, cómo funciona, planes (`Básico`, `Pro`, `Premium`), contacto WhatsApp y acceso a demo/login.
- `/demo` — Demo interactiva de **Polo Sur** con controles para cambiar entre **Vista cliente** y **Vista heladería**, cambiar de **Plan** en vivo, abrir/cerrar el local y reiniciar datos.
- `/login` — Acceso tenant simulado con usuarios de prueba visibles (`dueno@polosur.com.ar`, `heladero@polosur.com.ar`, `admin@heladeriassaas.com.ar`, clave `demo1234`).
- `/h/polo-sur` — Carta pública QR (estilo cafetería, paleta bordó `#73103a` configurable).
- `/h/polo-sur/mi-pedido` — Seguimiento del pedido en vivo (`OrderEvents`) y tarjeta de sellos.
- `/panel` — Panel de administración (tablero de pedidos, catálogo/categorías, fidelidad, CRM automatizado, dashboard de ventas, personalización + flyer QR y asistente IA).

### Verificación y pruebas
```bash
npm run typecheck
npm test
npm run build
```

---

## Arquitectura (Clean Architecture + SOLID)
- `src/domain/`: entidades, reglas puras (máquina de estados de pedidos, stock por gusto/categoría, precios, segmentación CRM, dashboard de ventas, planes `can(tenant, feature)`) e interfaces de repositorios/proveedores.
- `src/application/`: casos de uso con responsabilidad única validados con Zod y contenedor DI único (`src/application/container.ts`).
- `src/infrastructure/`: implementaciones `mock` (`localStorage` + `BroadcastChannel`), `messaging` (`mock`, `waLink`, `cloudApi`), `payments` (`mock`, `mercadopago`), `ai` (`mock`, `server_llm`) y stubs de `supabase`.
- `src/app/` y `src/components/`: interfaz App Router y componentes reutilizables.

---

## Cómo activar Supabase y servicios reales en producción

> Los archivos SQL y stubs de Supabase se entregan **listos sin ejecutar**.

### 1. Crear proyecto en Supabase y ejecutar migraciones
1. Creá un proyecto en [supabase.com](https://supabase.com).
2. Ejecutá en el **SQL Editor** (o con Supabase CLI) en este orden:
   - `supabase/migrations/001_schema.sql` (tablas con `tenant_id` e índices).
   - `supabase/migrations/002_rls_policies.sql` (políticas RLS por `tenant_id` y rol `superadmin` / `dueno` / `heladero`).
   - *(Opcional)* `supabase/seed.sql` para cargar la heladería de ejemplo Polo Sur.
3. Creá un bucket público en **Supabase Storage** llamado `tenant-media` para logos, portadas e imágenes de productos.

### 2. Instalar SDK y completar repositorios
1. Instalá el cliente oficial:
   ```bash
   npm install @supabase/supabase-js
   ```
2. Implementá los métodos marcados como pendientes en `src/infrastructure/supabase/repositories.ts` usando `getSupabasePublicConfig()` (browser) y `getSupabaseServerConfig()` (solo servidor).
3. Conectá el switch en `src/application/container.ts` cuando `DATA_SOURCE=supabase`.
4. Habilitá **Supabase Realtime** sobre la tabla `orders` filtrada por `tenant_id` para reemplazar `MockOrderEvents`.

### 3. Configurar variables de entorno
Copiá `.env.example` a `.env.local` (y cargá las mismas variables en Vercel):
- `DATA_SOURCE=supabase` y `NEXT_PUBLIC_DATA_SOURCE=supabase`
- `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (**solo servidor**, nunca exponer al navegador)
- `MERCADOPAGO_APP_ID`, `MERCADOPAGO_CLIENT_SECRET`, `MERCADOPAGO_WEBHOOK_SECRET`
- `WHATSAPP_CLOUD_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`
- `AI_PROVIDER_API_KEY` (opcional, para conectar `ServerAiAssistantProvider` en `/api/assistant`)

### 4. Webhooks en producción
- **Mercado Pago**: apuntá el webhook a `https://tu-dominio.com/api/webhooks/mercadopago`. El total del pedido y el estado del pago se verifican únicamente en el servidor antes de pasar el pedido a `Aceptado`.
- **WhatsApp Cloud API**: apuntá el webhook a `https://tu-dominio.com/api/webhooks/whatsapp` usando `WHATSAPP_WEBHOOK_VERIFY_TOKEN` y configurá un número emisor distinto al WhatsApp comercial de cada heladería.

### 5. Deploy en Vercel
1. Importá el repositorio en [vercel.com](https://vercel.com).
2. En modo demo/mock no hace falta configurar ninguna variable de entorno.
3. Para producción, agregá las variables de `.env.example` en *Project Settings → Environment Variables*.
