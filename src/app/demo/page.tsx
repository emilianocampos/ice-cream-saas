'use client';

import { LayoutDashboard, Power, RotateCcw, Smartphone, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { getContainer } from '@/application/container';
import { PanelClient } from '@/components/panel/PanelClient';
import { StorefrontClient } from '@/components/storefront/StorefrontClient';
import { PLAN_ORDER, PLANS_CONFIG } from '@/domain/plans/config';
import type { PlanId } from '@/domain/shared/types';
import { isStoreOpen, type Tenant } from '@/domain/tenants/entities';
import { POLO_SUR_SLUG, POLO_SUR_TENANT_ID } from '@/infrastructure/mock/seed/poloSur';

function DemoInner() {
  const searchParams = useSearchParams();
  const initialPlan = searchParams.get('plan') as PlanId | null;

  const [view, setView] = useState<'cliente' | 'heladeria'>('cliente');
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const syncTenant = useCallback(async () => {
    const container = getContainer();
    const found = await container.repos.tenants.findById(POLO_SUR_TENANT_ID);
    setTenant(found);
  }, []);

  useEffect(() => {
    const init = async () => {
      if (initialPlan && PLAN_ORDER.includes(initialPlan)) {
        await getContainer().useCases.tenants.changePlan(POLO_SUR_TENANT_ID, initialPlan);
      }
      await syncTenant();
    };
    void init();
  }, [initialPlan, syncTenant]);

  const handlePlanChange = async (planId: PlanId) => {
    await getContainer().useCases.tenants.changePlan(POLO_SUR_TENANT_ID, planId);
    await syncTenant();
    setRefreshKey((k) => k + 1);
  };

  const handleToggleOpen = async () => {
    if (!tenant) return;
    const currentlyOpen = isStoreOpen(tenant);
    await getContainer().useCases.tenants.toggleStoreOpen(POLO_SUR_TENANT_ID, !currentlyOpen);
    await syncTenant();
    setRefreshKey((k) => k + 1);
  };

  const handleReset = async () => {
    getContainer().resetMockData();
    await syncTenant();
    setRefreshKey((k) => k + 1);
  };

  const openNow = tenant ? isStoreOpen(tenant) : true;

  return (
    <div className="min-h-screen">
      {/* Barra fija de control de la demo */}
      <div className="sticky top-0 z-40 border-b border-pink-900/30 bg-[#2b0616] px-3 py-2 text-white shadow-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 font-bold">
              <Sparkles className="h-3.5 w-3.5" /> DEMO POLO SUR
            </span>
            <span className="hidden text-white/75 md:inline">
              No envía mensajes ni cobra de verdad
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Switcher Vista Cliente / Heladería */}
            <div className="flex rounded-xl bg-white/10 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setView('cliente')}
                className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 transition ${
                  view === 'cliente' ? 'bg-white text-[#73103a]' : 'text-white/85 hover:text-white'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" /> Vista cliente
              </button>
              <button
                type="button"
                onClick={() => setView('heladeria')}
                className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 transition ${
                  view === 'heladeria' ? 'bg-white text-[#73103a]' : 'text-white/85 hover:text-white'
                }`}
              >
                <LayoutDashboard className="h-3.5 w-3.5" /> Vista heladería
              </button>
            </div>

            {/* Selector de plan */}
            <select
              aria-label="Elegir plan de la demo"
              value={tenant?.planId ?? 'premium'}
              onChange={(e) => void handlePlanChange(e.target.value as PlanId)}
              className="min-h-[38px] rounded-xl bg-white/15 px-2.5 text-xs font-bold text-white outline-none"
            >
              {PLAN_ORDER.map((pid) => (
                <option key={pid} value={pid} className="text-neutral-900">
                  Plan {PLANS_CONFIG[pid].name}
                </option>
              ))}
            </select>

            {/* Control abierto/cerrado */}
            <button
              type="button"
              onClick={() => void handleToggleOpen()}
              className={`flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-bold ${
                openNow ? 'bg-emerald-500/25 text-emerald-200' : 'bg-red-500/30 text-red-200'
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              {openNow ? 'Abierto' : 'Cerrado'}
            </button>

            <button
              type="button"
              onClick={() => void handleReset()}
              title="Reiniciar datos demo"
              className="flex min-h-[38px] items-center gap-1 rounded-xl bg-white/10 px-2.5 text-xs font-semibold hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reiniciar
            </button>

            <Link
              href="/"
              className="hidden min-h-[38px] items-center rounded-xl bg-white/10 px-2.5 text-xs font-semibold hover:bg-white/20 sm:flex"
            >
              Inicio
            </Link>
          </div>
        </div>
      </div>

      {/* Contenido activo */}
      <div key={`${view}-${refreshKey}`} className="animate-tab-enter">
        {view === 'cliente' ? (
          <StorefrontClient slug={POLO_SUR_SLUG} />
        ) : (
          <PanelClient autoDemoLogin />
        )}
      </div>
    </div>
  );
}

export default function DemoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-neutral-500">
          Cargando demo de Polo Sur...
        </div>
      }
    >
      <DemoInner />
    </Suspense>
  );
}
