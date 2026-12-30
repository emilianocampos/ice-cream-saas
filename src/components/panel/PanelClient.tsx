'use client';

import {
  Award,
  BarChart3,
  Bot,
  ClipboardList,
  Clock,
  ExternalLink,
  HelpCircle,
  IceCreamCone,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Palette,
  Power,
  RotateCcw,
  Sparkles,
  Sun,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getContainer } from '@/application/container';
import { FloatingDockNav } from '@/components/shared/FloatingDockNav';
import { useTheme } from '@/components/shared/ThemeProvider';
import { GuidedTour, type TourStep } from '@/components/storefront/GuidedTour';
import type { SalesDashboardData } from '@/domain/analytics/calculator';
import type { AssistantActionLog } from '@/domain/assistant/entities';
import type { Coupon, Extra, Flavor, FlavorCategory, ProductFormat } from '@/domain/catalog/entities';
import type { CrmAutomationRule, Customer, MessageLog } from '@/domain/crm/entities';
import type { LoyaltyCard, LoyaltyConfig } from '@/domain/loyalty/entities';
import type { Order } from '@/domain/orders/entities';
import { getPlanDefinition } from '@/domain/plans/service';
import { formatArs } from '@/domain/shared/types';
import { isStoreOpen, type AuthSession, type Tenant } from '@/domain/tenants/entities';
import { POLO_SUR_TENANT_ID } from '@/infrastructure/mock/seed/poloSur';
import { AiAssistantTab } from './AiAssistantTab';
import { BrandingAndSettingsTab } from './BrandingAndSettingsTab';
import { CatalogTab } from './CatalogTab';
import { LoyaltyAndCrmTab } from './LoyaltyAndCrmTab';
import { OrdersBoardTab } from './OrdersBoardTab';
import { SalesDashboardTab } from './SalesDashboardTab';

type PanelTab = 'orders' | 'catalog' | 'crm' | 'sales' | 'branding' | 'assistant';

interface PanelClientProps {
  /** Si viene desde /demo, inicia automáticamente sesión demo como dueño de Polo Sur */
  autoDemoLogin?: boolean;
}

function playNewOrderBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Algunos navegadores bloquean audio antes de interacción
  }
}

export function PanelClient({ autoDemoLogin = false }: PanelClientProps) {
  const { dark, toggleDark } = useTheme();
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [activeTab, setActiveTab] = useState<PanelTab>('orders');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [categories, setCategories] = useState<FlavorCategory[]>([]);
  const [flavors, setFlavors] = useState<Flavor[]>([]);
  const [formats, setFormats] = useState<ProductFormat[]>([]);
  const [extras, setExtras] = useState<Extra[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loyaltyConfig, setLoyaltyConfig] = useState<LoyaltyConfig | null>(null);
  const [loyaltyCards, setLoyaltyCards] = useState<LoyaltyCard[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [automationRules, setAutomationRules] = useState<CrmAutomationRule[]>([]);
  const [messageLogs, setMessageLogs] = useState<MessageLog[]>([]);
  const [assistantLogs, setAssistantLogs] = useState<AssistantActionLog[]>([]);
  const [dashboard, setDashboard] = useState<SalesDashboardData | null>(null);

  const loadAll = useCallback(async () => {
    const container = getContainer();
    let currentSession = await container.providers.auth.getSession();
    if (!currentSession && autoDemoLogin) {
      currentSession = await container.providers.auth.login('dueno@polosur.com.ar', 'demo1234');
    }
    setSession(currentSession);

    const tenantId = currentSession?.user.tenantId ?? POLO_SUR_TENANT_ID;
    const foundTenant = await container.repos.tenants.findById(tenantId);
    if (!foundTenant) {
      setTenant(null);
      setLoading(false);
      return;
    }

    const [
      ords,
      cats,
      flvs,
      fmts,
      exts,
      cpns,
      loyCfg,
      loyCards,
      custs,
      rules,
      msgs,
      aiLogs,
      dash,
    ] = await Promise.all([
      container.repos.orders.listByTenant(tenantId),
      container.repos.categories.listByTenant(tenantId),
      container.repos.flavors.listByTenant(tenantId),
      container.repos.formats.listByTenant(tenantId),
      container.repos.extras.listByTenant(tenantId),
      container.repos.coupons.listByTenant(tenantId),
      container.repos.loyalty.getConfig(tenantId),
      container.repos.loyalty.listCards(tenantId),
      container.repos.customers.listByTenant(tenantId),
      container.repos.customers.listAutomationRules(tenantId),
      container.repos.messageLogs.listByTenant(tenantId),
      container.repos.assistantLogs.listByTenant(tenantId),
      container.useCases.salesDashboard.execute(tenantId),
    ]);

    setTenant(foundTenant);
    setOrders(ords);
    setCategories(cats);
    setFlavors(flvs);
    setFormats(fmts);
    setExtras(exts);
    setCoupons(cpns);
    setLoyaltyConfig(loyCfg);
    setLoyaltyCards(loyCards);
    setCustomers(custs);
    setAutomationRules(rules);
    setMessageLogs(msgs);
    setAssistantLogs(aiLogs);
    setDashboard(dash);

    if (typeof window !== 'undefined' && currentSession) {
      const seenKey = `heladeria_panel_tour_seen_${foundTenant.id}`;
      if (!window.localStorage.getItem(seenKey)) {
        setTourOpen(true);
      }
    }

    setLoading(false);
  }, [autoDemoLogin]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Escuchar OrderEvents en vivo (entre pestañas)
  useEffect(() => {
    if (!tenant) return;
    const container = getContainer();
    return container.providers.orderEvents.subscribe(tenant.id, (event) => {
      if (event.type === 'order.created' && soundEnabled) {
        playNewOrderBeep();
      }
      void loadAll();
    });
  }, [tenant, soundEnabled, loadAll]);

  const panelTourSteps: TourStep[] = useMemo(
    () => [
      {
        selector: '[data-panel-tour="menu-trigger"]',
        title: '1. Menú principal de tu heladería',
        description:
          'Desde este menú (hamburguesa en celular o barra lateral en computadora) te movés por todas las áreas de tu negocio: Pedidos, Carta y stock, Sellos y clientes, Ventas, Local y QR, y ASISTENTE IA.',
        onEnter: () => setDrawerOpen(false),
      },
      {
        selector: '[data-panel-tour="store-toggle"]',
        title: '2. Abrir o cerrar pedidos en un toque',
        description:
          'Si cerraste el local o estás desbordado, tocá acá para pausar pedidos al instante. Tus clientes siguen viendo la carta, pero el carrito queda bloqueado hasta que vuelvas a abrir.',
        onEnter: () => setDrawerOpen(false),
      },
      {
        selector: '[data-panel-tour="view-menu"]',
        title: '3. Mirá tu carta como la ve el cliente',
        description:
          'Este botón abre tu carta pública en otra pestaña. Cada precio, gusto sin stock o cambio de estado que hagas acá se refleja al instante allá.',
        onEnter: () => setDrawerOpen(false),
      },
      {
        selector: '[data-panel-tour="kpi-strip"]',
        title: '4. Tus métricas de un vistazo',
        description:
          'Apenas entrás ves tus pedidos activos, las ventas de los últimos 7 días, tu base de clientes y el acceso rápido al ASISTENTE IA.',
        onEnter: () => setDrawerOpen(false),
      },
      {
        selector: '[data-panel-tour="content-area"]',
        title: '5. Tablero de Pedidos en vivo',
        description:
          'Cada pedido entra en "Recibidos". Podés arrastrar toda la tarjeta o usar los botones para pasar de estado. Si es Mercado Pago pasa solo a Aceptado al confirmarse el cobro.',
        onEnter: () => {
          setDrawerOpen(false);
          setActiveTab('orders');
        },
      },
      {
        selector: '[data-panel-tour="content-area"]',
        title: '6. Carta, categorías, stock y precios',
        description:
          'En "Carta y stock" pausás un gusto o una categoría entera con un clic, editás precios de 1 kg, ½ kg, ¼ kg y conos, cargás costos para calcular tu ganancia neta y creás cupones.',
        onEnter: () => {
          setDrawerOpen(false);
          setActiveTab('catalog');
        },
      },
      {
        selector: '[data-panel-tour="content-area"]',
        title: '7. Sellos y clientes que vuelven',
        description:
          'En "Sellos y clientes" definís cada cuántos pedidos entregados regalás un premio, ves clientes nuevos, frecuentes, VIP o dormidos, canjeás premios y activás mensajes automáticos por WhatsApp.',
        onEnter: () => {
          setDrawerOpen(false);
          setActiveTab('crm');
        },
      },
      {
        selector: '[data-panel-tour="content-area"]',
        title: '8. Resumen de Ventas y gustos top',
        description:
          'En "Ventas" ves ingresos de la semana y del mes comparados con el período anterior, ganancia neta, gráfico diario, horarios pico y qué gustos y formatos se venden más.',
        onEnter: () => {
          setDrawerOpen(false);
          setActiveTab('sales');
        },
      },
      {
        selector: '[data-panel-tour="content-area"]',
        title: '9. Tu marca, WhatsApp y cartel QR',
        description:
          'En "Local y QR" subís tu logo y foto de portada, elegís tu color, configurás el WhatsApp donde llegan los pedidos y descargás el cartel con QR listo para imprimir en el mostrador.',
        onEnter: () => {
          setDrawerOpen(false);
          setActiveTab('branding');
        },
      },
      {
        selector: '[data-panel-tour="content-area"]',
        title: '10. ASISTENTE IA: pedile cambios escribiendo',
        description:
          'En "ASISTENTE IA" podés escribir cosas como "cambiá el precio de 1 kg a 15000" o "eliminá frutilla y limón". Antes de borrar te pide confirmación y siempre podés deshacer.',
        onEnter: () => {
          setDrawerOpen(false);
          setActiveTab('assistant');
        },
      },
    ],
    [],
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#edf2fa] text-sm text-neutral-500 dark:bg-[#101219]">
        Cargando panel de la heladería...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#e7effb] via-[#f2f5fb] to-[#f8eff4] p-6 dark:from-[#101219] dark:via-[#141620] dark:to-[#1a131c]">
        <div className="w-full max-w-md rounded-[28px] border border-white/80 bg-white/85 p-7 text-center shadow-[0_12px_40px_rgba(15,23,42,0.08)] backdrop-blur-xl dark:border-neutral-800 dark:bg-[#1c1c24]/90">
          <h1 className="text-xl font-extrabold text-[#73103a]">Acceso al panel</h1>
          <p className="mt-2 text-sm text-neutral-500">
            Iniciá sesión con tu cuenta de heladería o ingresá directo como dueño de Polo Sur.
          </p>
          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={async () => {
                await getContainer().providers.auth.login('dueno@polosur.com.ar', 'demo1234');
                await loadAll();
              }}
              className="min-h-[48px] rounded-full bg-[#73103a] px-5 text-sm font-bold text-white shadow-sm"
            >
              Entrar como Dueño de Polo Sur (Demo)
            </button>
            <Link
              href="/login"
              className="flex min-h-[48px] items-center justify-center rounded-full border border-neutral-300 px-5 text-sm font-semibold dark:border-neutral-700"
            >
              Ir a iniciar sesión
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!tenant || !loyaltyConfig || !dashboard) return null;

  const brand = tenant.branding.primaryColor || '#73103a';
  const openNow = isStoreOpen(tenant);
  const planDef = getPlanDefinition(tenant.planId);

  const activeOrdersCount = orders.filter(
    (o) => o.status !== 'entregado' && o.status !== 'cancelado',
  ).length;
  const pendingReceivedCount = orders.filter((o) => o.status === 'recibido').length;
  const firstName = session.user.name.split(' ')[0] ?? session.user.name;

  const tabs: Array<{
    id: PanelTab;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
    highlight?: boolean;
  }> = [
    {
      id: 'orders',
      label: 'Pedidos',
      subtitle: 'Seguí y avanzá pedidos en vivo',
      icon: ClipboardList,
      badge: activeOrdersCount > 0 ? activeOrdersCount : undefined,
    },
    {
      id: 'catalog',
      label: 'Carta y stock',
      subtitle: 'Categorías, gustos, precios y cupones',
      icon: IceCreamCone,
    },
    {
      id: 'crm',
      label: 'Sellos y clientes',
      subtitle: 'Premios, segmentos y mensajes automáticos',
      icon: Award,
    },
    {
      id: 'sales',
      label: 'Ventas',
      subtitle: 'Ingresos, ganancia neta y rankings',
      icon: BarChart3,
    },
    {
      id: 'branding',
      label: 'Local y QR',
      subtitle: 'Marca, portada, WhatsApp y cartel QR',
      icon: Palette,
    },
    {
      id: 'assistant',
      label: 'ASISTENTE IA',
      subtitle: 'Cambiá precios y stock escribiendo',
      icon: Bot,
      badge: 'IA',
      highlight: true,
    },
  ];

  const currentTabMeta = tabs.find((t) => t.id === activeTab) ?? tabs[0]!;
  const roleLabel =
    session.user.role === 'dueno'
      ? 'Dueño'
      : session.user.role === 'heladero'
        ? 'Mostrador'
        : 'Administrador';

  const handleSelectTab = (id: PanelTab) => {
    setActiveTab(id);
    setDrawerOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div className="flex items-center justify-between border-b border-neutral-200/70 px-4 py-4 dark:border-neutral-800">
        <div className="flex min-w-0 items-center gap-3">
          {tenant.branding.logoUrl ? (
            <img
              src={tenant.branding.logoUrl}
              alt={tenant.name}
              className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-white shadow-xs dark:ring-neutral-700"
            />
          ) : (
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-black text-white shadow-xs"
              style={{ backgroundColor: brand }}
            >
              {tenant.name.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold uppercase tracking-wide">{tenant.name}</p>
            <p className="truncate text-[11px] text-neutral-500">
              {session.user.name} · {roleLabel}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Cerrar menú"
          className="flex h-10 w-10 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation items */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto p-3">
        <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-neutral-400">
          Gestión del local
        </p>
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectTab(tab.id)}
              className={`group flex min-h-[48px] w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left transition-all duration-200 active:scale-[0.98] ${
                active
                  ? 'text-white shadow-md'
                  : 'text-neutral-700 hover:bg-white/80 dark:text-neutral-200 dark:hover:bg-neutral-800/80'
              }`}
              style={active ? { backgroundColor: brand } : undefined}
            >
              <span className="flex min-w-0 items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate text-sm font-bold">{tab.label}</span>
              </span>
              {tab.badge !== undefined && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    active
                      ? 'bg-white/25 text-white'
                      : tab.highlight
                        ? 'bg-[#73103a]/10 text-[#73103a] dark:bg-pink-950 dark:text-pink-200'
                        : 'bg-neutral-200/80 text-neutral-700 dark:bg-neutral-700 dark:text-neutral-200'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer actions inside sidebar */}
      <div className="space-y-2 border-t border-neutral-200/70 p-3 dark:border-neutral-800">
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            setTourOpen(true);
          }}
          className="flex min-h-[44px] w-full items-center gap-2.5 rounded-2xl border border-neutral-200/80 bg-white/80 px-3.5 text-xs font-bold text-neutral-700 hover:bg-white dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200"
        >
          <HelpCircle className="h-4 w-4" style={{ color: brand }} />
          Ver guía paso a paso
        </button>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              getContainer().resetMockData();
              void loadAll();
              setDrawerOpen(false);
            }}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-neutral-200/80 bg-white/70 px-3 text-xs font-semibold text-neutral-600 hover:bg-white dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reiniciar
          </button>

          {!autoDemoLogin && (
            <button
              type="button"
              onClick={async () => {
                await getContainer().providers.auth.logout();
                setSession(null);
              }}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="flex h-11 w-11 items-center justify-center rounded-2xl border border-neutral-200/80 bg-white/70 text-neutral-500 hover:border-red-200 hover:text-red-600 dark:border-neutral-700 dark:bg-neutral-900"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  // Sparkline normalizada para la tarjeta de ventas (estilo referencia)
  const maxSpark = Math.max(1, ...dashboard.dailySales.map((d) => d.revenueArs));
  const sparkPoints = dashboard.dailySales
    .map((d, idx) => {
      const x = (idx / Math.max(1, dashboard.dailySales.length - 1)) * 100;
      const y = 34 - Math.round((d.revenueArs / maxSpark) * 26);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-[#e7effb] via-[#f2f5fb] to-[#f8eff4] dark:from-[#0f1118] dark:via-[#141620] dark:to-[#1a131c]">
      {/* Sidebar fija en escritorio (soft glass) */}
      <aside
        data-panel-tour="menu-trigger"
        className="hidden w-68 shrink-0 border-r border-white/70 bg-white/65 backdrop-blur-xl dark:border-neutral-800/80 dark:bg-[#171821]/80 lg:sticky lg:top-0 lg:block lg:h-screen"
      >
        {renderSidebarContent()}
      </aside>

      {/* Menú hamburguesa (drawer deslizable en celular/tablet) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="animate-backdrop fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="animate-drawer-left relative z-10 h-full w-76 max-w-[85vw] bg-white/95 shadow-2xl backdrop-blur-xl dark:bg-[#171821]/95">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Área principal */}
      <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-10">
        {/* Topbar aérea estilo app de la referencia */}
        <header className="sticky top-0 z-20 px-4 pt-4 pb-2 backdrop-blur-md">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {/* Botón hamburguesa circular */}
              <button
                type="button"
                data-panel-tour="menu-trigger"
                onClick={() => setDrawerOpen(true)}
                aria-label="Abrir menú de navegación"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/80 text-neutral-800 shadow-xs backdrop-blur-md transition hover:bg-white active:scale-95 dark:border-neutral-700 dark:bg-[#1c1c24]/90 dark:text-neutral-100 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              {/* Avatar circular */}
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-white text-sm font-black text-white shadow-sm dark:border-neutral-800"
                style={{ backgroundColor: brand }}
              >
                {firstName.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                  {currentTabMeta.label} · Plan {planDef.name}
                </p>
                <h1 className="truncate text-lg font-extrabold tracking-tight text-neutral-900 dark:text-white sm:text-2xl">
                  ¡Hola, {firstName}!
                </h1>
              </div>
            </div>

            {/* Botones circulares translúcidos a la derecha (como campana y engranaje en la referencia) */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTourOpen(true)}
                aria-label="Guía del panel"
                title="Guía paso a paso"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/80 bg-white/80 text-neutral-700 shadow-xs backdrop-blur-md transition hover:bg-white active:scale-95 dark:border-neutral-700 dark:bg-[#1c1c24]/90 dark:text-neutral-200"
              >
                <HelpCircle className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={toggleDark}
                aria-label="Cambiar modo oscuro"
                title="Modo oscuro"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/80 bg-white/80 text-neutral-700 shadow-xs backdrop-blur-md transition hover:bg-white active:scale-95 dark:border-neutral-700 dark:bg-[#1c1c24]/90 dark:text-neutral-200"
              >
                {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </header>

        {/* Contenido */}
        <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-4">
          {/* Tarjeta héroe del local (inspirada en la tarjeta superior de la referencia) */}
          <section className="rounded-[28px] border border-white/85 bg-white/85 p-5 shadow-[0_10px_35px_rgba(15,23,42,0.06)] backdrop-blur-xl dark:border-neutral-800 dark:bg-[#1c1c24]/90">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {tenant.branding.logoUrl ? (
                  <img
                    src={tenant.branding.logoUrl}
                    alt={tenant.name}
                    className="h-12 w-12 rounded-full border-2 border-white object-cover shadow-xs"
                  />
                ) : (
                  <span
                    className="flex h-12 w-12 items-center justify-center rounded-full text-sm font-black text-white shadow-xs"
                    style={{ backgroundColor: brand }}
                  >
                    {tenant.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div>
                  <h2 className="text-base font-extrabold text-neutral-900 dark:text-white">
                    {tenant.name}
                  </h2>
                  <p className="flex items-center gap-1 text-xs text-neutral-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0" /> {tenant.address}
                  </p>
                </div>
              </div>

              <Link
                href={`/h/${tenant.slug}`}
                target="_blank"
                data-panel-tour="view-menu"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-bold text-white shadow-sm transition hover:opacity-95 active:scale-95"
                style={{ backgroundColor: brand }}
              >
                Ver carta <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Dos sub-tarjetas redondeadas lado a lado (como Date / Time en la referencia) */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                data-panel-tour="store-toggle"
                onClick={async () => {
                  await getContainer().useCases.tenants.toggleStoreOpen(tenant.id, !openNow);
                  await loadAll();
                }}
                className="flex flex-col justify-between rounded-2xl bg-neutral-100/80 p-3.5 text-left transition hover:bg-neutral-100 active:scale-[0.98] dark:bg-neutral-900/70 dark:hover:bg-neutral-900"
              >
                <div className="flex items-center justify-between text-[11px] font-medium text-neutral-500">
                  <span>Estado del local</span>
                  <Power className={`h-4 w-4 ${openNow ? 'text-emerald-600' : 'text-red-500'}`} />
                </div>
                <p
                  className={`mt-1.5 text-sm font-extrabold ${
                    openNow ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {openNow ? 'Abierto ahora' : 'Cerrado'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('branding')}
                className="flex flex-col justify-between rounded-2xl bg-neutral-100/80 p-3.5 text-left transition hover:bg-neutral-100 active:scale-[0.98] dark:bg-neutral-900/70 dark:hover:bg-neutral-900"
              >
                <div className="flex items-center justify-between text-[11px] font-medium text-neutral-500">
                  <span>Demora estimada</span>
                  <Clock className="h-4 w-4 text-neutral-400" />
                </div>
                <p className="mt-1.5 text-sm font-extrabold text-neutral-900 dark:text-white">
                  {tenant.estimatedDelayMinutes} min · Plan {planDef.name}
                </p>
              </button>
            </div>
          </section>

          {/* Mis Métricas — Grilla Bento 2x2 estilo referencia */}
          <section data-panel-tour="kpi-strip" className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-extrabold text-neutral-800 dark:text-neutral-200">
                Mis métricas
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('sales')}
                className="text-xs font-semibold text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              >
                Ver reportes
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {/* Card 1: Ventas 7 días con mini sparkline */}
              <button
                type="button"
                onClick={() => setActiveTab('sales')}
                className="flex flex-col justify-between rounded-[26px] border border-white/85 bg-white/85 p-4 text-left shadow-[0_8px_28px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] dark:border-neutral-800 dark:bg-[#1c1c24]/90"
              >
                <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                  <span>Ventas (7 días)</span>
                  <TrendingUp className="h-4 w-4 text-neutral-400" />
                </div>
                <p className="mt-2 text-xl font-extrabold tracking-tight text-neutral-900 dark:text-white sm:text-2xl">
                  {formatArs(dashboard.week.revenueArs)}
                </p>
                <svg viewBox="0 0 100 38" className="my-2 h-8 w-full overflow-visible">
                  <polyline
                    fill="none"
                    stroke={brand}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={sparkPoints}
                  />
                </svg>
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-semibold text-neutral-500">
                    {dashboard.week.ordersCount} pedidos
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    {dashboard.week.revenueDeltaPercent !== null
                      ? `${dashboard.week.revenueDeltaPercent >= 0 ? '+' : ''}${dashboard.week.revenueDeltaPercent}%`
                      : 'OK'}
                  </span>
                </div>
              </button>

              {/* Card 2: Pedidos activos con mini barras */}
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className="flex flex-col justify-between rounded-[26px] border border-white/85 bg-white/85 p-4 text-left shadow-[0_8px_28px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] dark:border-neutral-800 dark:bg-[#1c1c24]/90"
              >
                <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                  <span>Pedidos activos</span>
                  <ClipboardList className="h-4 w-4 text-neutral-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold tracking-tight text-neutral-900 dark:text-white">
                  {activeOrdersCount}
                </p>
                {/* Mini barras estilo Blood Pressure de la referencia */}
                <div className="my-2 flex h-8 items-end gap-1.5">
                  {[35, 65, 50, 85, 60, 90, 45].map((h, i) => (
                    <span
                      key={i}
                      className="flex-1 rounded-full"
                      style={{
                        height: `${h}%`,
                        backgroundColor: i === 5 ? brand : 'rgba(148,163,184,0.35)',
                      }}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="truncate text-neutral-500">{pendingReceivedCount} nuevos</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-bold ${
                      pendingReceivedCount > 0
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                    }`}
                  >
                    {pendingReceivedCount > 0 ? 'Atender' : 'Al día'}
                  </span>
                </div>
              </button>

              {/* Card 3: Clientes con barra de progreso */}
              <button
                type="button"
                onClick={() => setActiveTab('crm')}
                className="flex flex-col justify-between rounded-[26px] border border-white/85 bg-white/85 p-4 text-left shadow-[0_8px_28px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] dark:border-neutral-800 dark:bg-[#1c1c24]/90"
              >
                <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                  <span>Clientes</span>
                  <Users className="h-4 w-4 text-neutral-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold tracking-tight text-neutral-900 dark:text-white">
                  {customers.length}
                </p>
                <div className="my-3 h-2 w-full overflow-hidden rounded-full bg-neutral-200/80 dark:bg-neutral-800">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, Math.max(25, dashboard.recurringCustomersRate))}%`,
                      backgroundColor: brand,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="truncate text-neutral-500">
                    {loyaltyCards.filter((c) => c.rewardsAvailable > 0).length} premios
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    {dashboard.recurringCustomersRate}% vuelven
                  </span>
                </div>
              </button>

              {/* Card 4: ASISTENTE IA */}
              <button
                type="button"
                onClick={() => setActiveTab('assistant')}
                className="flex flex-col justify-between rounded-[26px] border border-white/85 bg-white/85 p-4 text-left shadow-[0_8px_28px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] dark:border-neutral-800 dark:bg-[#1c1c24]/90"
              >
                <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                  <span>ASISTENTE IA</span>
                  <Sparkles className="h-4 w-4" style={{ color: brand }} />
                </div>
                <p className="mt-2 text-base font-extrabold leading-snug text-neutral-900 dark:text-white">
                  Editá precios y stock por chat
                </p>
                <div className="mt-3 flex items-center justify-between gap-1 text-[11px]">
                  <span className="text-neutral-500">{assistantLogs.length} acciones</span>
                  <span
                    className="rounded-full px-2 py-0.5 font-bold text-white"
                    style={{ backgroundColor: brand }}
                  >
                    Abrir IA
                  </span>
                </div>
              </button>
            </div>
          </section>

          {/* Vista activa con transición fluida al cambiar de pestaña */}
          <div key={activeTab} data-panel-tour="content-area" className="animate-tab-enter">
            {activeTab === 'orders' && (
              <OrdersBoardTab
                tenant={tenant}
                orders={orders}
                soundEnabled={soundEnabled}
                onToggleSound={() => setSoundEnabled((s) => !s)}
                onRefresh={loadAll}
              />
            )}
            {activeTab === 'catalog' && (
              <CatalogTab
                tenant={tenant}
                role={session.user.role}
                categories={categories}
                flavors={flavors}
                formats={formats}
                extras={extras}
                coupons={coupons}
                onRefresh={loadAll}
              />
            )}
            {activeTab === 'crm' && (
              <LoyaltyAndCrmTab
                tenant={tenant}
                role={session.user.role}
                flavors={flavors}
                loyaltyConfig={loyaltyConfig}
                loyaltyCards={loyaltyCards}
                customers={customers}
                automationRules={automationRules}
                messageLogs={messageLogs}
                onRefresh={loadAll}
              />
            )}
            {activeTab === 'sales' && <SalesDashboardTab tenant={tenant} dashboard={dashboard} />}
            {activeTab === 'branding' && (
              <BrandingAndSettingsTab tenant={tenant} role={session.user.role} onRefresh={loadAll} />
            )}
            {activeTab === 'assistant' && (
              <AiAssistantTab
                tenant={tenant}
                user={session.user}
                logs={assistantLogs}
                onRefresh={loadAll}
              />
            )}
          </div>
        </main>
      </div>

      {/* Barra de navegación inferior flotante estilo cápsula (en celular/tablet) */}
      <FloatingDockNav
        className="lg:hidden"
        brandColor={brand}
        items={[
          {
            id: 'orders',
            label: 'Pedidos',
            icon: ClipboardList,
            active: activeTab === 'orders',
            badge: activeOrdersCount > 0 ? activeOrdersCount : undefined,
            onClick: () => handleSelectTab('orders'),
          },
          {
            id: 'catalog',
            label: 'Carta y stock',
            icon: IceCreamCone,
            active: activeTab === 'catalog',
            onClick: () => handleSelectTab('catalog'),
          },
          {
            id: 'crm',
            label: 'Sellos y clientes',
            icon: Award,
            active: activeTab === 'crm',
            onClick: () => handleSelectTab('crm'),
          },
          {
            id: 'sales',
            label: 'Ventas',
            icon: BarChart3,
            active: activeTab === 'sales',
            onClick: () => handleSelectTab('sales'),
          },
        ]}
        primaryAction={{
          label: 'ASISTENTE IA',
          icon: Bot,
          onClick: () => handleSelectTab('assistant'),
        }}
      />

      {/* Tour guiado completo para el dueño */}
      <GuidedTour
        open={tourOpen}
        steps={panelTourSteps}
        brandColor={brand}
        onClose={() => {
          setTourOpen(false);
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(`heladeria_panel_tour_seen_${tenant.id}`, '1');
          }
        }}
      />
    </div>
  );
}
