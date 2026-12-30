'use client';

import { Award, Gift, Lock, MessageSquare, Play, Users } from 'lucide-react';
import { useState } from 'react';
import { getContainer } from '@/application/container';
import type { Flavor } from '@/domain/catalog/entities';
import {
  CUSTOMER_SEGMENT_LABELS,
  type CrmAutomationRule,
  type Customer,
  type MessageLog,
} from '@/domain/crm/entities';
import type { LoyaltyCard, LoyaltyConfig } from '@/domain/loyalty/entities';
import { can } from '@/domain/plans/service';
import { formatArs, type UserRole } from '@/domain/shared/types';
import type { Tenant } from '@/domain/tenants/entities';

interface LoyaltyAndCrmTabProps {
  tenant: Tenant;
  role: UserRole;
  flavors: Flavor[];
  loyaltyConfig: LoyaltyConfig;
  loyaltyCards: LoyaltyCard[];
  customers: Customer[];
  automationRules: CrmAutomationRule[];
  messageLogs: MessageLog[];
  onRefresh: () => Promise<void>;
}

export function LoyaltyAndCrmTab({
  tenant,
  role,
  flavors,
  loyaltyConfig,
  loyaltyCards,
  customers,
  automationRules,
  messageLogs,
  onRefresh,
}: LoyaltyAndCrmTabProps) {
  const brand = tenant.branding.primaryColor || '#73103a';
  const isOwner = role === 'dueno' || role === 'superadmin';
  const hasLoyalty = can(tenant, 'loyalty_program');
  const hasCrm = can(tenant, 'crm_automations');

  const [stampsReq, setStampsReq] = useState(String(loyaltyConfig.stampsRequired));
  const [rewardDesc, setRewardDesc] = useState(loyaltyConfig.rewardDescription);
  const [segmentFilter, setSegmentFilter] = useState<string>('all');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const cardsByCustomer = new Map(loyaltyCards.map((c) => [c.customerId, c]));
  const flavorsById = new Map(flavors.map((f) => [f.id, f.name]));

  const filteredCustomers =
    segmentFilter === 'all' ? customers : customers.filter((c) => c.segment === segmentFilter);

  const handleSaveLoyalty = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await getContainer().useCases.loyalty.updateConfig(tenant.id, role, {
        ...loyaltyConfig,
        stampsRequired: Number(stampsReq) || 5,
        rewardDescription: rewardDesc.trim() || loyaltyConfig.rewardDescription,
      });
      setStatusMsg('Programa de sellos actualizado.');
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Error al guardar fidelidad.');
    }
  };

  const handleRedeem = async (customerId: string) => {
    try {
      await getContainer().useCases.loyalty.redeemReward(tenant.id, customerId);
      setStatusMsg('Premio canjeado correctamente.');
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'No se pudo canjear.');
    }
  };

  const handleOptOut = async (customerId: string) => {
    await getContainer().useCases.crm.optOutCustomer(tenant.id, customerId);
    setStatusMsg('Cliente dado de baja de mensajes promocionales.');
    await onRefresh();
  };

  const handleToggleRule = async (rule: CrmAutomationRule) => {
    try {
      await getContainer().useCases.crm.updateAutomationRule(tenant.id, role, {
        ...rule,
        enabled: !rule.enabled,
      });
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'No se pudo actualizar la regla.');
    }
  };

  const handleRunDormant = async () => {
    const count = await getContainer().useCases.crm.runDormantCustomerCheck(tenant.id);
    setStatusMsg(
      count > 0
        ? `Se dispararon ${count} mensaje(s) de reactivación a clientes dormidos.`
        : 'No hubo clientes dormidos con consentimiento pendiente.',
    );
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          {statusMsg}
        </div>
      )}

      {/* 1. CONFIGURACIÓN DE FIDELIDAD */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5" style={{ color: brand }} />
            <h2 className="text-sm font-extrabold tracking-wider uppercase">
              Programa de sellos y fidelidad
            </h2>
          </div>
          {!hasLoyalty && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
              <Lock className="h-3 w-3" /> Plan Pro
            </span>
          )}
        </div>

        {!hasLoyalty ? (
          <p className="mt-2 text-xs text-neutral-500">
            El programa de sellos automáticos al entregar pedidos está disponible desde el plan Pro.
          </p>
        ) : (
          <form onSubmit={handleSaveLoyalty} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Sellos necesarios</label>
              <input
                type="number"
                min={2}
                max={20}
                disabled={!isOwner}
                value={stampsReq}
                onChange={(e) => setStampsReq(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#121215]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Beneficio al completar</label>
              <input
                type="text"
                disabled={!isOwner}
                value={rewardDesc}
                onChange={(e) => setRewardDesc(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#121215]"
              />
            </div>
            <div className="flex items-end">
              {isOwner && (
                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-xl px-4 text-xs font-bold text-white"
                  style={{ backgroundColor: brand }}
                >
                  Guardar reglas de sellos
                </button>
              )}
            </div>
          </form>
        )}
      </section>

      {/* 2. FICHA DE CLIENTES Y SEGMENTOS */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5" style={{ color: brand }} />
            <h2 className="text-sm font-extrabold tracking-wider uppercase">
              Clientes y segmentos ({customers.length})
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['all', 'nuevo', 'frecuente', 'vip', 'dormido'] as const).map((seg) => (
              <button
                key={seg}
                type="button"
                onClick={() => setSegmentFilter(seg)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-bold ${
                  segmentFilter === seg
                    ? 'text-white'
                    : 'border border-neutral-200 text-neutral-600 dark:border-neutral-700 dark:text-neutral-300'
                }`}
                style={segmentFilter === seg ? { backgroundColor: brand } : undefined}
              >
                {seg === 'all' ? 'Todos' : CUSTOMER_SEGMENT_LABELS[seg]}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredCustomers.map((c) => {
            const card = cardsByCustomer.get(c.id);
            const favNames = c.favoriteFlavorIds.map((id) => flavorsById.get(id) ?? id).slice(0, 3);
            return (
              <div
                key={c.id}
                className="rounded-xl border border-neutral-200 p-4 text-xs dark:border-neutral-800"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold">{c.name}</p>
                    <p className="text-neutral-500">{c.phone}</p>
                  </div>
                  <span className="rounded-full bg-neutral-100 px-2.5 py-1 font-bold uppercase dark:bg-neutral-800">
                    {CUSTOMER_SEGMENT_LABELS[c.segment]}
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-lg bg-neutral-50 p-2.5 dark:bg-neutral-900">
                  <div>
                    <p className="text-[10px] text-neutral-500">Gasto total</p>
                    <p className="font-bold">{formatArs(c.totalSpentArs)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-neutral-500">Pedidos</p>
                    <p className="font-bold">{c.ordersCount}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-neutral-500">Sellos</p>
                    <p className="font-bold">
                      {card?.stampsCount ?? 0}/{loyaltyConfig.stampsRequired}
                    </p>
                  </div>
                </div>

                {favNames.length > 0 && (
                  <p className="mt-2 text-neutral-500">
                    Favoritos: <strong className="text-neutral-700 dark:text-neutral-200">{favNames.join(', ')}</strong>
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-neutral-500">
                    Promos WhatsApp: {c.promoOptIn && !c.optedOutAt ? 'Aceptó' : 'Dado de baja'}
                  </span>
                  <div className="flex gap-1.5">
                    {hasLoyalty && (card?.rewardsAvailable ?? 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleRedeem(c.id)}
                        className="flex min-h-[36px] items-center gap-1 rounded-lg bg-emerald-600 px-2.5 font-bold text-white"
                      >
                        <Gift className="h-3.5 w-3.5" /> Canjear premio ({card?.rewardsAvailable})
                      </button>
                    )}
                    {c.promoOptIn && !c.optedOutAt && (
                      <button
                        type="button"
                        onClick={() => void handleOptOut(c.id)}
                        className="min-h-[36px] rounded-lg border border-neutral-300 px-2.5 font-semibold text-neutral-600 dark:border-neutral-700 dark:text-neutral-300"
                      >
                        Dar de baja
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. MENSAJES AUTOMÁTICOS */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold tracking-wider uppercase" style={{ color: brand }}>
            Mensajes automáticos a clientes
          </h2>
          {hasCrm ? (
            <button
              type="button"
              onClick={() => void handleRunDormant()}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold"
              style={{ borderColor: brand, color: brand }}
            >
              <Play className="h-3.5 w-3.5" /> Evaluar clientes dormidos ahora
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
              <Lock className="h-3 w-3" /> Plan Pro
            </span>
          )}
        </div>

        <div className="mt-4 space-y-2.5">
          {automationRules.map((rule) => (
            <div
              key={rule.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 p-3.5 text-xs dark:border-neutral-800"
            >
              <div className="max-w-xl">
                <p className="text-sm font-bold">{rule.name}</p>
                <p className="mt-0.5 text-neutral-500">{rule.messageTemplate}</p>
              </div>
              <button
                type="button"
                disabled={!hasCrm || !isOwner}
                onClick={() => void handleToggleRule(rule)}
                className={`min-h-[40px] rounded-xl px-3.5 font-bold disabled:opacity-40 ${
                  rule.enabled
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400'
                }`}
              >
                {rule.enabled ? 'Activa' : 'Pausada'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 4. HISTORIAL DE MENSAJES WHATSAPP (MOCK) */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5" style={{ color: brand }} />
          <h2 className="text-sm font-extrabold tracking-wider uppercase">
            Registro de mensajes WhatsApp ({messageLogs.length})
          </h2>
        </div>
        <p className="mt-1 text-xs text-neutral-500">
          En esta demostración los mensajes quedan guardados acá para que los veas, sin enviarse a nadie.
        </p>

        <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
          {messageLogs.map((log) => (
            <div
              key={log.id}
              className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-neutral-800 dark:bg-neutral-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                <span>
                  {log.direction === 'business' ? '📥 Al local' : '📤 Al cliente'} · {log.recipientPhone}
                </span>
                <span className="text-[11px] uppercase text-neutral-500">
                  {log.channel === 'mock'
                    ? 'Prueba'
                    : log.channel === 'waLink'
                      ? 'Botón WhatsApp'
                      : 'WhatsApp automático'}{' '}
                  · {log.status === 'sent' ? 'Enviado' : log.status === 'failed' ? 'Falló' : 'En cola'}
                </span>
              </div>
              <p className="mt-1.5 whitespace-pre-line text-neutral-700 dark:text-neutral-300">
                {log.body}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
