'use client';

import {
  Award,
  Check,
  Clock,
  IceCreamCone,
  MapPin,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getContainer } from '@/application/container';
import { FloatingDockNav } from '@/components/shared/FloatingDockNav';
import type { Extra, Flavor, FlavorCategory, ProductFormat } from '@/domain/catalog/entities';
import { isFlavorAvailable } from '@/domain/catalog/rules';
import type { Order } from '@/domain/orders/entities';
import { formatArs, generateId } from '@/domain/shared/types';
import { isStoreOpen, type CustomerAuthSession, type Tenant } from '@/domain/tenants/entities';
import { CartAndCheckoutDrawer } from './CartAndCheckoutDrawer';
import { clearCart, loadCart, saveCart, type CartState } from './cartStorage';
import { GuidedTour, TourTriggerButton, type TourStep } from './GuidedTour';
import { StorefrontHeader } from './StorefrontHeader';

const STOREFRONT_TOUR_STEPS: TourStep[] = [
  {
    selector: '[data-tour="formats"]',
    title: '1. Elegí el tamaño que querés',
    description:
      'Tocá un formato (1 kg, ½ kg, ¼ kg o cono). Si querés pedir varios distintos, armás uno, lo sumás y después elegís el siguiente.',
  },
  {
    selector: '[data-tour="categories"]',
    title: '2. Buscá o filtrá los gustos',
    description:
      'Escribí el gusto que buscás o tocá una categoría (Dulce de leche, Chocolates, Cremas, Frutales) para verlos más rápido.',
  },
  {
    selector: '[data-tour="flavors"]',
    title: '3. Tocá el + para elegir tus gustos',
    description:
      'Cada vez que tocás un gusto se marca con ✓. Los que dicen "Sin stock" hoy no están disponibles.',
  },
  {
    selector: '[data-tour="add-bar"]',
    title: '4. Sumalo a tu pedido',
    description:
      'Apenas elijas los gustos, acá abajo aparece el botón para sumar ese pote o cono. Podés repetir los pasos para agregar más formatos.',
  },
  {
    selector: '[data-tour="cart-button"]',
    title: '5. Finalizá desde el carrito',
    description:
      'Cuando tengas todo listo, tocá Carrito para elegir envío a domicilio o retiro en el local, y pagar con Mercado Pago o en efectivo.',
  },
];

interface StorefrontClientProps {
  slug: string;
}

export function StorefrontClient({ slug }: StorefrontClientProps) {
  const [loading, setLoading] = useState(true);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [categories, setCategories] = useState<FlavorCategory[]>([]);
  const [flavors, setFlavors] = useState<Flavor[]>([]);
  const [formats, setFormats] = useState<ProductFormat[]>([]);
  const [extras, setExtras] = useState<Extra[]>([]);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [customerSession, setCustomerSession] = useState<CustomerAuthSession | null>(null);

  const [search, setSearch] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [activeFormatId, setActiveFormatId] = useState<string | null>(null);
  const [pickedFlavorIds, setPickedFlavorIds] = useState<string[]>([]);
  const [cart, setCart] = useState<CartState>({ items: [], extras: [] });
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [tourOpen, setTourOpen] = useState(false);

  const loadData = useCallback(async () => {
    const container = getContainer();
    const found = await container.repos.tenants.findBySlug(slug);
    if (!found) {
      setTenant(null);
      setLoading(false);
      return;
    }

    const [cats, flvs, fmts, exts, session, orders] = await Promise.all([
      container.repos.categories.listByTenant(found.id),
      container.repos.flavors.listByTenant(found.id),
      container.repos.formats.listByTenant(found.id),
      container.repos.extras.listByTenant(found.id),
      container.providers.auth.getCustomerSession(),
      container.repos.orders.listByTenant(found.id),
    ]);

    setTenant(found);
    setCategories(cats.filter((c) => c.visible));
    setFlavors(flvs);
    const activeFormats = fmts.filter((f) => f.active);
    setFormats(activeFormats);
    setActiveFormatId((prev) => prev ?? activeFormats[0]?.id ?? null);
    setExtras(exts);
    setCustomerSession(session);
    setLastOrder(orders.find((o) => o.status !== 'cancelado') ?? null);
    setCart(loadCart(found.slug));
    if (typeof window !== 'undefined') {
      const seenKey = `heladeria_tour_seen_${found.slug}`;
      if (!window.localStorage.getItem(seenKey)) {
        setTourOpen(true);
      }
    }
    setLoading(false);
  }, [slug]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const updateCart = (next: CartState) => {
    setCart(next);
    if (tenant) saveCart(tenant.slug, next);
  };

  const categoriesById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const activeFormat = useMemo(
    () => formats.find((f) => f.id === activeFormatId) ?? formats[0] ?? null,
    [formats, activeFormatId],
  );

  const filteredFlavors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return flavors.filter((f) => {
      if (!categoriesById.has(f.categoryId)) return false;
      if (selectedCategoryId !== 'all' && f.categoryId !== selectedCategoryId) return false;
      if (!q) return true;
      return f.name.toLowerCase().includes(q) || f.description.toLowerCase().includes(q);
    });
  }, [flavors, categoriesById, selectedCategoryId, search]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of flavors) {
      if (!categoriesById.has(f.categoryId)) continue;
      map.set(f.categoryId, (map.get(f.categoryId) ?? 0) + 1);
    }
    return map;
  }, [flavors, categoriesById]);

  const toggleFlavor = (flavor: Flavor) => {
    if (!activeFormat) return;
    const cat = categoriesById.get(flavor.categoryId);
    if (!isFlavorAvailable(flavor, cat)) return;

    setPickedFlavorIds((prev) => {
      if (prev.includes(flavor.id)) {
        return prev.filter((id) => id !== flavor.id);
      }
      if (prev.length >= activeFormat.maxFlavors) {
        showToast(`Máximo ${activeFormat.maxFlavors} gustos para ${activeFormat.name}.`);
        return prev;
      }
      return [...prev, flavor.id];
    });
  };

  const handleAddConfiguredFormat = () => {
    if (!activeFormat || pickedFlavorIds.length === 0) return;
    const flavorNames = pickedFlavorIds
      .map((id) => flavors.find((f) => f.id === id)?.name)
      .filter((n): n is string => Boolean(n));

    updateCart({
      ...cart,
      items: [
        ...cart.items,
        {
          id: generateId('line'),
          formatId: activeFormat.id,
          formatName: activeFormat.name,
          unitPriceArs: activeFormat.priceArs,
          quantity: 1,
          flavorIds: [...pickedFlavorIds],
          flavorNames,
        },
      ],
    });
    setPickedFlavorIds([]);
    showToast(`Sumaste ${activeFormat.name}. Podés elegir otro formato o abrir el carrito.`);
  };

  const handleRemoveCartItem = (lineId: string) => {
    updateCart({
      ...cart,
      items: cart.items.filter((i) => i.id !== lineId),
    });
  };

  const handleAddExtra = (extra: Extra) => {
    if (!extra.inStock) return;
    const existing = cart.extras.find((e) => e.extraId === extra.id);
    const nextExtras = existing
      ? cart.extras.map((e) => (e.extraId === extra.id ? { ...e, quantity: e.quantity + 1 } : e))
      : [
          ...cart.extras,
          {
            extraId: extra.id,
            extraName: extra.name,
            unitPriceArs: extra.priceArs,
            quantity: 1,
          },
        ];
    updateCart({ ...cart, extras: nextExtras });
    showToast(`Agregado: ${extra.name}.`);
  };

  const handleRepeatLastOrder = () => {
    if (!lastOrder) return;
    const availableIds = new Set(
      flavors.filter((f) => isFlavorAvailable(f, categoriesById.get(f.categoryId))).map((f) => f.id),
    );
    const repeatedItems = lastOrder.items
      .map((i) => {
        const validIds = i.flavorIds.filter((fid) => availableIds.has(fid));
        if (validIds.length === 0) return null;
        return {
          id: generateId('line'),
          formatId: i.formatId,
          formatName: i.formatName,
          unitPriceArs: formats.find((f) => f.id === i.formatId)?.priceArs ?? i.unitPriceArs,
          quantity: i.quantity,
          flavorIds: validIds,
          flavorNames: validIds.map((id) => flavors.find((f) => f.id === id)?.name ?? id),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (repeatedItems.length === 0) {
      showToast('Los gustos de tu último pedido no tienen stock hoy.');
      return;
    }

    updateCart({
      items: repeatedItems,
      extras: lastOrder.extras.map((e) => ({
        extraId: e.extraId,
        extraName: e.extraName,
        unitPriceArs: e.unitPriceArs,
        quantity: e.quantity,
      })),
    });
    setCartOpen(true);
  };

  const handleLoginGoogle = async () => {
    const container = getContainer();
    const session = await container.providers.auth.loginCustomerWithGoogle();
    setCustomerSession(session);
    showToast(`¡Hola ${session.name.split(' ')[0]}! Ya sumás sellos con tus pedidos.`);
  };

  const handleLogoutGoogle = async () => {
    const container = getContainer();
    await container.providers.auth.logoutCustomer();
    setCustomerSession(null);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-neutral-500">
        Cargando carta...
      </div>
    );
  }

  if (!tenant) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <h1 className="text-xl font-bold">Heladería no encontrada</h1>
        <p className="mt-2 text-sm text-neutral-500">
          Revisá el enlace o probá la carta demo en <code>/h/polo-sur</code>.
        </p>
      </div>
    );
  }

  const brand = tenant.branding.primaryColor || '#73103a';
  const openNow = isStoreOpen(tenant);
  const cartCount =
    cart.items.reduce((s, i) => s + i.quantity, 0) +
    cart.extras.reduce((s, e) => s + e.quantity, 0);
  const cartTotal =
    cart.items.reduce((s, i) => s + i.unitPriceArs * i.quantity, 0) +
    cart.extras.reduce((s, e) => s + e.unitPriceArs * e.quantity, 0);

  return (
    <div className="min-h-screen pb-28">
      <StorefrontHeader
        tenant={tenant}
        activeTab="carta"
        customerSession={customerSession}
        onLoginGoogle={handleLoginGoogle}
        onLogoutGoogle={handleLogoutGoogle}
      />

      {/* Portada estilo cafetería */}
      <section className="relative overflow-hidden bg-neutral-900 text-white">
        {tenant.branding.coverUrl ? (
          <img
            src={tenant.branding.coverUrl}
            alt={tenant.name}
            className="absolute inset-0 h-full w-full object-cover opacity-40"
          />
        ) : (
          <div
            className="absolute inset-0 opacity-90"
            style={{
              background: `radial-gradient(circle at top right, ${brand}, #1c0811 75%)`,
            }}
          />
        )}
        <div className="relative mx-auto flex max-w-5xl flex-col items-center px-4 py-10 text-center">
          {tenant.branding.logoUrl ? (
            <img
              src={tenant.branding.logoUrl}
              alt={tenant.name}
              className="h-20 w-20 rounded-full border-2 border-white/80 object-cover shadow-lg"
            />
          ) : (
            <div
              className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-white/80 text-2xl font-black tracking-wider shadow-lg"
              style={{ backgroundColor: brand }}
            >
              {tenant.name.slice(0, 2).toUpperCase()}
            </div>
          )}

          <h1 className="mt-3 text-3xl font-extrabold tracking-tight uppercase sm:text-4xl">
            {tenant.name}
          </h1>
          <p className="mt-1.5 max-w-lg text-sm text-white/85">{tenant.branding.tagline}</p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ${
                openNow ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40' : 'bg-red-500/20 text-red-200 ring-1 ring-red-400/40'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${openNow ? 'bg-emerald-400' : 'bg-red-400'}`} />
              {openNow ? 'Abierto ahora' : 'Local cerrado'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1">
              <Clock className="h-3.5 w-3.5" /> Demora aprox. {tenant.estimatedDelayMinutes} min
            </span>
            <a
              href={tenant.mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 hover:bg-white/20"
            >
              <MapPin className="h-3.5 w-3.5" /> {tenant.address}
            </a>
            <TourTriggerButton onClick={() => setTourOpen(true)} brandColor={brand} />
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-6">
        {!openNow && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <strong>Estamos cerrados en este momento.</strong> Podés ver la carta, pero los pedidos se habilitan dentro de nuestro horario de atención.
          </div>
        )}

        {/* Repetir último pedido */}
        {lastOrder && openNow && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs dark:border-neutral-800 dark:bg-[#1c1c21]">
            <div className="flex items-center gap-3">
              <Sparkles className="h-5 w-5 shrink-0" style={{ color: brand }} />
              <div className="text-sm">
                <p className="font-semibold">¿Querés repetir tu último pedido?</p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {lastOrder.items.map((i) => `${i.quantity}x ${i.formatName}`).join(', ')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRepeatLastOrder}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-xs font-bold uppercase tracking-wide transition hover:opacity-90"
              style={{ borderColor: brand, color: brand }}
            >
              <RotateCcw className="h-4 w-4" /> Repetir pedido
            </button>
          </div>
        )}

        {/* SECCIÓN 1: FORMATOS */}
        <section className="space-y-4" data-tour="formats">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 rounded-lg border-2 px-3.5 py-1.5" style={{ borderColor: brand }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: brand }} />
              <h2 className="text-sm font-extrabold tracking-widest uppercase" style={{ color: brand }}>
                1. Elegí un formato
              </h2>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Podés sumar todos los potes y conos que quieras en el mismo pedido.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {formats.map((format) => {
              const isSelected = activeFormat?.id === format.id;
              const qtyInCart = cart.items
                .filter((i) => i.formatId === format.id)
                .reduce((sum, i) => sum + i.quantity, 0);
              return (
                <button
                  key={format.id}
                  type="button"
                  onClick={() => {
                    setActiveFormatId(format.id);
                    setPickedFlavorIds((prev) => prev.slice(0, format.maxFlavors));
                  }}
                  className={`flex min-h-[76px] items-center justify-between gap-4 rounded-2xl border bg-white p-4 text-left transition dark:bg-[#1c1c21] ${
                    isSelected
                      ? 'ring-2 shadow-sm'
                      : 'border-neutral-200 hover:border-neutral-300 dark:border-neutral-800'
                  }`}
                  style={
                    isSelected
                      ? { borderColor: brand, boxShadow: `0 0 0 1px ${brand}` }
                      : undefined
                  }
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-extrabold tracking-wide uppercase text-neutral-900 dark:text-white">
                        {format.name}
                      </p>
                      {qtyInCart > 0 && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                          style={{ backgroundColor: brand }}
                        >
                          {qtyInCart} en tu pedido
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                      {format.description}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-base font-extrabold" style={{ color: brand }}>
                      {formatArs(format.priceArs)}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      Hasta {format.maxFlavors} {format.maxFlavors === 1 ? 'gusto' : 'gustos'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Resumen inline de formatos ya sumados al pedido */}
          {cart.items.length > 0 && (
            <div className="animate-pop-in rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs dark:border-neutral-800 dark:bg-[#1c1c21]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold uppercase tracking-wider" style={{ color: brand }}>
                  Ya sumaste a tu pedido ({cart.items.reduce((s, i) => s + i.quantity, 0)})
                </p>
                <p className="text-xs text-neutral-500">
                  Elegí otro formato arriba si querés sumar otro pote o cono.
                </p>
              </div>
              <div className="mt-3 space-y-2">
                {cart.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-neutral-50 px-3 py-2 text-xs dark:bg-neutral-900"
                  >
                    <div className="min-w-0">
                      <p className="font-bold uppercase">
                        {item.quantity}x {item.formatName}{' '}
                        <span className="font-normal text-neutral-500">
                          · {formatArs(item.unitPriceArs * item.quantity)}
                        </span>
                      </p>
                      <p className="truncate text-neutral-500">{item.flavorNames.join(', ')}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveCartItem(item.id)}
                      aria-label={`Quitar ${item.formatName}`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* SECCIÓN 2: BUSCADOR + CATEGORÍAS + GUSTOS */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-lg border-2 px-3.5 py-1.5" style={{ borderColor: brand }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: brand }} />
              <h2 className="text-sm font-extrabold tracking-widest uppercase" style={{ color: brand }}>
                2. Elegí tus gustos
              </h2>
            </div>

            {activeFormat && (
              <div data-tour="add-bar" className="flex items-center gap-2 text-xs font-semibold">
                <span className="rounded-full bg-white px-3 py-1.5 shadow-xs ring-1 ring-neutral-200 dark:bg-[#1c1c21] dark:ring-neutral-700">
                  {activeFormat.name}:{' '}
                  <strong style={{ color: brand }}>
                    {pickedFlavorIds.length} / {activeFormat.maxFlavors}
                  </strong>{' '}
                  gustos
                </span>
                {pickedFlavorIds.length > 0 && (
                  <button
                    type="button"
                    disabled={!openNow}
                    onClick={handleAddConfiguredFormat}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-40"
                    style={{ backgroundColor: brand }}
                  >
                    <Plus className="h-4 w-4" /> Sumar al carrito ({formatArs(activeFormat.priceArs)})
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Buscador y categorías */}
          <div className="space-y-3" data-tour="categories">
            {/* Buscador ancho completo */}
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar gusto (ej: dulce de leche, pistacho, chocolate)..."
                className="min-h-[48px] w-full rounded-2xl border border-neutral-200 bg-white pr-4 pl-10 text-sm shadow-xs outline-none focus:border-neutral-400 dark:border-neutral-800 dark:bg-[#1c1c21]"
              />
            </div>

            {/* Chips de categorías con contador */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategoryId('all')}
                className={`flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-bold transition ${
                  selectedCategoryId === 'all'
                    ? 'text-white shadow-xs'
                    : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-[#1c1c21] dark:text-neutral-200'
                }`}
                style={selectedCategoryId === 'all' ? { backgroundColor: brand } : undefined}
              >
                Todo <span className="opacity-80">({flavors.filter((f) => categoriesById.has(f.categoryId)).length})</span>
              </button>
              {categories.map((cat) => {
                const active = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className={`flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-bold transition ${
                      active
                        ? 'text-white shadow-xs'
                        : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-[#1c1c21] dark:text-neutral-200'
                    }`}
                    style={active ? { backgroundColor: brand } : undefined}
                  >
                    {cat.name} <span className="opacity-80">({categoryCounts.get(cat.id) ?? 0})</span>
                    {!cat.inStock && <span className="ml-1 text-[10px] uppercase opacity-75">· Sin stock</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Gustos agrupados por subcategoría con línea divisoria */}
          <div key={selectedCategoryId} className="animate-tab-enter space-y-6" data-tour="flavors">
            {categories
              .filter((c) => selectedCategoryId === 'all' || c.id === selectedCategoryId)
              .map((cat) => {
                const catFlavors = filteredFlavors.filter((f) => f.categoryId === cat.id);
                if (catFlavors.length === 0) return null;
                return (
                  <div key={cat.id} className="space-y-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="rounded-md px-2.5 py-1 text-xs font-extrabold tracking-wider uppercase text-white"
                        style={{ backgroundColor: brand }}
                      >
                        {cat.name}
                      </span>
                      <div className="h-px flex-1 bg-neutral-300 dark:bg-neutral-800" />
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {catFlavors.map((flavor) => {
                        const available = isFlavorAvailable(flavor, cat);
                        const selected = pickedFlavorIds.includes(flavor.id);
                        return (
                          <button
                            key={flavor.id}
                            type="button"
                            disabled={!available}
                            onClick={() => toggleFlavor(flavor)}
                            className={`flex min-h-[72px] items-center justify-between gap-3 rounded-2xl border bg-white p-4 text-left transition dark:bg-[#1c1c21] ${
                              !available
                                ? 'cursor-not-allowed border-neutral-200 opacity-55 dark:border-neutral-800'
                                : selected
                                  ? 'shadow-sm'
                                  : 'border-neutral-200 hover:border-neutral-300 dark:border-neutral-800'
                            }`}
                            style={
                              selected && available
                                ? { borderColor: brand, boxShadow: `0 0 0 1px ${brand}` }
                                : undefined
                            }
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-bold tracking-wide uppercase text-neutral-900 dark:text-white">
                                {flavor.name}
                              </p>
                              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                                {available ? flavor.description : 'Sin stock por el momento'}
                              </p>
                            </div>
                            <span
                              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-sm font-bold transition ${
                                !available
                                  ? 'border-neutral-200 bg-neutral-100 text-neutral-400 dark:border-neutral-800 dark:bg-neutral-900'
                                  : selected
                                    ? 'border-transparent text-white'
                                    : 'border-neutral-300 text-neutral-700 dark:border-neutral-700 dark:text-neutral-200'
                              }`}
                              style={selected && available ? { backgroundColor: brand } : undefined}
                            >
                              {selected ? <Check className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
          </div>
        </section>

        {/* SECCIÓN 3: EXTRAS */}
        {extras.length > 0 && (
          <section className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-lg border-2 px-3.5 py-1.5" style={{ borderColor: brand }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: brand }} />
              <h2 className="text-sm font-extrabold tracking-widest uppercase" style={{ color: brand }}>
                Extras y toppings
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {extras.map((extra) => (
                <div
                  key={extra.id}
                  className="flex min-h-[72px] items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-[#1c1c21]"
                >
                  <div>
                    <p className="text-sm font-bold uppercase">{extra.name}</p>
                    <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                      {extra.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-extrabold" style={{ color: brand }}>
                      {formatArs(extra.priceArs)}
                    </span>
                    <button
                      type="button"
                      disabled={!extra.inStock || !openNow}
                      onClick={() => handleAddExtra(extra)}
                      aria-label={`Agregar ${extra.name}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-white transition hover:opacity-90 disabled:opacity-40"
                      style={{ backgroundColor: brand }}
                    >
                      <Plus className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Toast */}
      {toast && (
        <div className="animate-pop-in fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-full bg-neutral-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg dark:bg-white dark:text-neutral-900">
          {toast}
        </div>
      )}

      {/* Píldora flotante para sumar el formato cuando ya eligió gustos */}
      {pickedFlavorIds.length > 0 && activeFormat && (
        <div className="animate-pop-in fixed right-4 bottom-22 left-4 z-30 mx-auto max-w-md">
          <button
            type="button"
            disabled={!openNow}
            onClick={handleAddConfiguredFormat}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-bold text-white shadow-xl transition hover:opacity-95 active:scale-[0.98] disabled:opacity-40"
            style={{ backgroundColor: brand }}
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className="truncate">
              Sumar {activeFormat.name} ({pickedFlavorIds.length}/{activeFormat.maxFlavors}) ·{' '}
              {formatArs(activeFormat.priceArs)}
            </span>
          </button>
        </div>
      )}

      {/* Menú de navegación inferior flotante estilo cápsula (igual a la referencia) */}
      <FloatingDockNav
        brandColor={brand}
        items={[
          {
            id: 'carta',
            label: 'Carta',
            icon: IceCreamCone,
            href: `/h/${tenant.slug}`,
            active: true,
          },
          {
            id: 'mi-pedido',
            label: 'Mi pedido',
            icon: ReceiptText,
            href: `/h/${tenant.slug}/mi-pedido`,
          },
          {
            id: 'sellos',
            label: 'Sellos',
            icon: Award,
            href: `/h/${tenant.slug}/mi-pedido#sellos`,
          },
          {
            id: 'cuenta',
            label: customerSession ? `Cuenta: ${customerSession.name}` : 'Ingresar para sellos',
            icon: User,
            onClick: () => (customerSession ? void handleLogoutGoogle() : void handleLoginGoogle()),
          },
        ]}
        primaryAction={{
          label:
            cartCount > 0
              ? `Abrir carrito (${cartCount} productos, ${formatArs(cartTotal)})`
              : 'Abrir carrito',
          icon: ShoppingBag,
          onClick: () => setCartOpen(true),
          badge: cartCount,
          dataTour: 'cart-button',
        }}
      />

      <GuidedTour
        open={tourOpen}
        steps={STOREFRONT_TOUR_STEPS}
        brandColor={brand}
        onClose={() => {
          setTourOpen(false);
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(`heladeria_tour_seen_${tenant.slug}`, '1');
          }
        }}
      />

      <CartAndCheckoutDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        tenant={tenant}
        cart={cart}
        onUpdateCart={updateCart}
        onClearCart={() => {
          clearCart(tenant.slug);
          setCart({ items: [], extras: [] });
        }}
        customerSession={customerSession}
      />
    </div>
  );
}
