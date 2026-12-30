'use client';

import {
  Award,
  CheckCircle2,
  ExternalLink,
  Gift,
  IceCreamCone,
  MapPin,
  Radio,
  ReceiptText,
  RotateCcw,
  Search,
  Sparkles,
  User,
} from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { getContainer } from '@/application/container';
import { FloatingDockNav } from '@/components/shared/FloatingDockNav';
import type { LoyaltyCard, LoyaltyConfig } from '@/domain/loyalty/entities';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type Order,
  type OrderStatus,
} from '@/domain/orders/entities';
import { formatArs, generateId } from '@/domain/shared/types';
import type { CustomerAuthSession, Tenant } from '@/domain/tenants/entities';
import { saveCart } from './cartStorage';
import { StorefrontHeader } from './StorefrontHeader';

interface MyOrderClientProps {
  slug: string;
}

const DEMO_GOOGLE_PROFILES: CustomerAuthSession[] = [
  {
    googleId: 'google_demo_frecuente',
    name: 'Lucas Fernández (a 1 sello del premio)',
    email: 'lucas.f@gmail.com',
    avatarInitials: 'LF',
  },
  {
    googleId: 'google_demo_vip',
    name: 'Valentina Gómez (con premio disponible)',
    email: 'valen.gomez@gmail.com',
    avatarInitials: 'VG',
  },
  {
    googleId: 'google_demo_nuevo',
    name: 'Camila Rojas (cliente nueva)',
    email: 'camila.rojas@gmail.com',
    avatarInitials: 'CR',
  },
];

export function MyOrderClient({ slug }: MyOrderClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('order') ?? '';

  const [loading, setLoading] = useState(true);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrderNumber, setSelectedOrderNumber] = useState(initialQuery);
  const [searchText, setSearchText] = useState(initialQuery);
  const [customerSession, setCustomerSession] = useState<CustomerAuthSession | null>(null);
  const [loyaltyConfig, setLoyaltyConfig] = useState<LoyaltyConfig | null>(null);
  const [loyaltyCard, setLoyaltyCard] = useState<LoyaltyCard | null>(null);
  const [liveBadge, setLiveBadge] = useState(false);

  const loadLoyaltyForSession = useCallback(
    async (tenantId: string, session: CustomerAuthSession | null) => {
      const container = getContainer();
      const cfg = await container.repos.loyalty.getConfig(tenantId);
      setLoyaltyConfig(cfg);
      if (!session) {
        setLoyaltyCard(null);
        return;
      }
      const customer = await container.repos.customers.findByGoogleId(tenantId, session.googleId);
      if (!customer) {
        setLoyaltyCard(null);
        return;
      }
      const card = await container.repos.loyalty.getCard(tenantId, customer.id);
      setLoyaltyCard(card);
    },
    [],
  );

  const loadAll = useCallback(async () => {
    const container = getContainer();
    const found = await container.repos.tenants.findBySlug(slug);
    if (!found) {
      setTenant(null);
      setLoading(false);
      return;
    }
    const [list, session] = await Promise.all([
      container.repos.orders.listByTenant(found.id),
      container.providers.auth.getCustomerSession(),
    ]);
    setTenant(found);
    setOrders(list);
    setCustomerSession(session);
    setSelectedOrderNumber((prev) => prev || list[0]?.orderNumber || '');
    await loadLoyaltyForSession(found.id, session);
    setLoading(false);
  }, [slug, loadLoyaltyForSession]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Suscripción en vivo a OrderEvents (se actualiza entre pestañas)
  useEffect(() => {
    if (!tenant) return;
    const container = getContainer();
    return container.providers.orderEvents.subscribe(tenant.id, (event) => {
      setOrders((prev) => {
        const exists = prev.some((o) => o.id === event.order.id);
        if (!exists) return [event.order, ...prev];
        return prev.map((o) => (o.id === event.order.id ? event.order : o));
      });
      setLiveBadge(true);
      setTimeout(() => setLiveBadge(false), 2500);
      void loadLoyaltyForSession(tenant.id, customerSession);
    });
  }, [tenant, customerSession, loadLoyaltyForSession]);

  const activeOrder =
    orders.find((o) => o.orderNumber.toUpperCase() === selectedOrderNumber.trim().toUpperCase()) ??
    orders[0] ??
    null;

  const handleLoginProfile = async (profile?: CustomerAuthSession) => {
    const container = getContainer();
    const session = await container.providers.auth.loginCustomerWithGoogle(profile);
    setCustomerSession(session);
    if (tenant) await loadLoyaltyForSession(tenant.id, session);
  };

  const handleLogout = async () => {
    const container = getContainer();
    await container.providers.auth.logoutCustomer();
    setCustomerSession(null);
    setLoyaltyCard(null);
  };

  const handleRepeatOrder = (order: Order) => {
    if (!tenant) return;
    saveCart(tenant.slug, {
      items: order.items.map((i) => ({
        id: generateId('line'),
        formatId: i.formatId,
        formatName: i.formatName,
        unitPriceArs: i.unitPriceArs,
        quantity: i.quantity,
        flavorIds: i.flavorIds,
        flavorNames: i.flavorNames,
      })),
      extras: order.extras.map((e) => ({
        extraId: e.extraId,
        extraName: e.extraName,
        unitPriceArs: e.unitPriceArs,
        quantity: e.quantity,
      })),
    });
    router.push(`/h/${tenant.slug}`);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-neutral-500">
        Cargando estado del pedido...
      </div>
    );
  }

  if (!tenant) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        Heladería no encontrada.
      </div>
    );
  }

  const brand = tenant.branding.primaryColor || '#73103a';
  const stepsForOrder: OrderStatus[] =
    activeOrder?.deliveryType === 'pickup'
      ? ['recibido', 'aceptado', 'preparando', 'listo_para_retirar', 'entregado']
      : ['recibido', 'aceptado', 'preparando', 'enviando', 'entregado'];
  const currentStepIdx = activeOrder ? stepsForOrder.indexOf(activeOrder.status) : -1;

  return (
    <div className="min-h-screen pb-28">
      <StorefrontHeader
        tenant={tenant}
        activeTab="mi-pedido"
        customerSession={customerSession}
        onLoginGoogle={() => void handleLoginProfile(DEMO_GOOGLE_PROFILES[0])}
        onLogoutGoogle={() => void handleLogout()}
      />

      <main className="mx-auto max-w-4xl space-y-8 px-4 py-6">
        {/* Buscador de pedido */}
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-[#1c1c21]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-lg font-extrabold uppercase tracking-wide">Seguimiento en vivo</h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                liveBadge
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                  : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300'
              }`}
            >
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              {liveBadge ? 'Actualizado recién' : 'Conectado en vivo'}
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSelectedOrderNumber(searchText);
            }}
            className="mt-4 flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Ingresá tu número de pedido (ej: PS-1008)"
                className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white pr-3 pl-10 text-sm uppercase dark:border-neutral-700 dark:bg-[#121215]"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl px-4 text-sm font-bold text-white"
              style={{ backgroundColor: brand }}
            >
              Buscar
            </button>
          </form>

          {/* Accesos rápidos a pedidos recientes */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {orders.slice(0, 6).map((o) => {
              const isSelected = activeOrder?.id === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setSelectedOrderNumber(o.orderNumber);
                    setSearchText(o.orderNumber);
                  }}
                  className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-semibold transition ${
                    isSelected
                      ? 'border-transparent text-white'
                      : 'border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800'
                  }`}
                  style={isSelected ? { backgroundColor: brand } : undefined}
                >
                  #{o.orderNumber} · {ORDER_STATUS_LABELS[o.status]}
                </button>
              );
            })}
          </div>
        </section>

        {/* Detalle del pedido activo */}
        {activeOrder && (
          <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-[#1c1c21]">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-4 dark:border-neutral-800">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  Pedido #{activeOrder.orderNumber}
                </p>
                <h2 className="mt-0.5 text-xl font-extrabold">
                  {ORDER_STATUS_LABELS[activeOrder.status]}
                </h2>
                <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  Pago: {activeOrder.paymentMethod === 'mercadopago' ? 'Mercado Pago' : 'Efectivo'} (
                  {PAYMENT_STATUS_LABELS[activeOrder.paymentStatus]}) · Total:{' '}
                  <strong>{formatArs(activeOrder.totalArs)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleRepeatOrder(activeOrder)}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold uppercase"
                style={{ borderColor: brand, color: brand }}
              >
                <RotateCcw className="h-4 w-4" /> Repetir pedido
              </button>
            </div>

            {/* Timeline */}
            {activeOrder.status === 'cancelado' ? (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                Este pedido fue cancelado.
              </div>
            ) : (
              <ol className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-5">
                {stepsForOrder.map((st, idx) => {
                  const done = idx <= currentStepIdx;
                  return (
                    <li
                      key={st}
                      className={`rounded-xl border p-3 text-center transition ${
                        done
                          ? 'border-transparent text-white shadow-xs'
                          : 'border-neutral-200 bg-neutral-50 text-neutral-400 dark:border-neutral-800 dark:bg-neutral-900'
                      }`}
                      style={done ? { backgroundColor: brand } : undefined}
                    >
                      <CheckCircle2 className="mx-auto h-5 w-5" />
                      <p className="mt-1.5 text-xs font-bold">{ORDER_STATUS_LABELS[st]}</p>
                    </li>
                  );
                })}
              </ol>
            )}

            {/* Dirección / Maps */}
            <div className="mt-5 rounded-xl bg-neutral-50 p-4 text-sm dark:bg-neutral-900">
              {activeOrder.deliveryType === 'delivery' ? (
                <p>
                  <strong>Delivery a:</strong> {activeOrder.deliveryAddress} (
                  {activeOrder.deliveryZoneName})
                </p>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">Retiro en {tenant.name}</p>
                    <p className="text-xs text-neutral-500">{tenant.address}</p>
                  </div>
                  <a
                    href={tenant.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-bold dark:border-neutral-700 dark:bg-[#1c1c21]"
                    style={{ color: brand }}
                  >
                    <MapPin className="h-4 w-4" /> Abrir en Maps
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </div>

            {/* Detalle ítems */}
            <div className="mt-4 space-y-2 text-sm">
              {activeOrder.items.map((item, i) => (
                <div
                  key={`${item.formatId}-${i}`}
                  className="flex items-start justify-between border-b border-neutral-100 pb-2 dark:border-neutral-800"
                >
                  <div>
                    <p className="font-bold uppercase">
                      {item.quantity}x {item.formatName}
                    </p>
                    <p className="text-xs text-neutral-500">{item.flavorNames.join(', ')}</p>
                  </div>
                  <span className="font-semibold">{formatArs(item.unitPriceArs * item.quantity)}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* SECCIÓN SELLOS Y FIDELIDAD */}
        <section
          id="sellos"
          className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-[#1c1c21]"
        >
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5" style={{ color: brand }} />
            <h2 className="text-lg font-extrabold uppercase tracking-wide">Mis sellos y premios</h2>
          </div>

          {!customerSession ? (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Ingresá con tu cuenta de Google (simulada en demo) para ver tus sellos acumulados y premios disponibles.
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {DEMO_GOOGLE_PROFILES.map((prof) => (
                  <button
                    key={prof.googleId}
                    type="button"
                    onClick={() => void handleLoginProfile(prof)}
                    className="flex min-h-[48px] items-center gap-2 rounded-xl border border-neutral-200 p-3 text-left text-xs font-semibold hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-800"
                  >
                    <User className="h-4 w-4 shrink-0" style={{ color: brand }} />
                    <span>{prof.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm">
                  Sesión activa: <strong>{customerSession.name}</strong> ({customerSession.email})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {DEMO_GOOGLE_PROFILES.map((prof) => (
                    <button
                      key={prof.googleId}
                      type="button"
                      onClick={() => void handleLoginProfile(prof)}
                      className="rounded-lg border border-neutral-200 px-2.5 py-1 text-[11px] font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
                    >
                      Probar como {prof.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              {loyaltyConfig && (
                <div className="rounded-2xl bg-neutral-50 p-5 dark:bg-neutral-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                        Cada {loyaltyConfig.stampsRequired} pedidos entregados
                      </p>
                      <p className="text-base font-extrabold" style={{ color: brand }}>
                        {loyaltyConfig.rewardDescription}
                      </p>
                    </div>
                    {(loyaltyCard?.rewardsAvailable ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        <Gift className="h-4 w-4" /> ¡Tenés {loyaltyCard?.rewardsAvailable} premio disponible!
                      </span>
                    )}
                  </div>

                  {/* Tarjeta visual de sellos */}
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {Array.from({ length: loyaltyConfig.stampsRequired }).map((_, idx) => {
                      const filled = idx < (loyaltyCard?.stampsCount ?? 0);
                      return (
                        <div
                          key={idx}
                          className={`flex h-12 w-12 items-center justify-center rounded-full border-2 text-sm font-bold transition ${
                            filled
                              ? 'border-transparent text-white shadow-sm'
                              : 'border-dashed border-neutral-300 text-neutral-400 dark:border-neutral-700'
                          }`}
                          style={filled ? { backgroundColor: brand } : undefined}
                        >
                          {filled ? <Sparkles className="h-5 w-5" /> : idx + 1}
                        </div>
                      );
                    })}
                  </div>

                  <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-400">
                    Llevás <strong>{loyaltyCard?.stampsCount ?? 0}</strong> de{' '}
                    <strong>{loyaltyConfig.stampsRequired}</strong> sellos.{' '}
                    {(loyaltyCard?.stampsCount ?? 0) === loyaltyConfig.stampsRequired - 1 && (
                      <span className="font-bold" style={{ color: brand }}>
                        ¡Te falta solo 1 sello para tu próximo premio!
                      </span>
                    )}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      <FloatingDockNav
        brandColor={brand}
        items={[
          {
            id: 'carta',
            label: 'Carta',
            icon: IceCreamCone,
            href: `/h/${tenant.slug}`,
          },
          {
            id: 'mi-pedido',
            label: 'Mi pedido',
            icon: ReceiptText,
            href: `/h/${tenant.slug}/mi-pedido`,
            active: true,
          },
          {
            id: 'sellos',
            label: 'Sellos',
            icon: Award,
            href: `/h/${tenant.slug}/mi-pedido#sellos`,
          },
          {
            id: 'cuenta',
            label: customerSession ? `Cuenta: ${customerSession.name}` : 'Ingresar',
            icon: User,
            onClick: () =>
              customerSession
                ? void handleLogout()
                : void handleLoginProfile(DEMO_GOOGLE_PROFILES[0]),
          },
        ]}
        primaryAction={{
          label: 'Volver a pedir en la carta',
          icon: IceCreamCone,
          onClick: () => router.push(`/h/${tenant.slug}`),
        }}
      />
    </div>
  );
}
