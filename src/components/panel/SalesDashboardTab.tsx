'use client';

import { BarChart3, Clock, Lock, Repeat, TrendingUp } from 'lucide-react';
import type { SalesDashboardData } from '@/domain/analytics/calculator';
import { can } from '@/domain/plans/service';
import { formatArs } from '@/domain/shared/types';
import type { Tenant } from '@/domain/tenants/entities';

interface SalesDashboardTabProps {
  tenant: Tenant;
  dashboard: SalesDashboardData;
}

export function SalesDashboardTab({ tenant, dashboard }: SalesDashboardTabProps) {
  const brand = tenant.branding.primaryColor || '#73103a';
  const hasAdvanced = can(tenant, 'advanced_analytics');
  const maxDaily = Math.max(1, ...dashboard.dailySales.map((d) => d.revenueArs));

  return (
    <div className="space-y-6">
      {/* KPIs principales */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
          <p className="text-xs font-semibold uppercase text-neutral-500">
            {dashboard.week.hasCostData ? 'Ventas de la semana' : 'Ingresos de la semana'}
          </p>
          <p className="mt-1 text-2xl font-extrabold" style={{ color: brand }}>
            {formatArs(dashboard.week.revenueArs)}
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            {dashboard.week.ordersCount} pedidos · Pedido prom. {formatArs(dashboard.week.averageTicketArs)}
          </p>
          {dashboard.week.revenueDeltaPercent !== null && (
            <p className="mt-1 text-xs font-bold text-emerald-600">
              {dashboard.week.revenueDeltaPercent >= 0 ? '+' : ''}
              {dashboard.week.revenueDeltaPercent}% vs. semana anterior
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
          <p className="text-xs font-semibold uppercase text-neutral-500">Ingresos del mes (30 días)</p>
          <p className="mt-1 text-2xl font-extrabold">{formatArs(dashboard.month.revenueArs)}</p>
          <p className="mt-1 text-xs text-neutral-500">
            {dashboard.month.ordersCount} pedidos · Pedido prom. {formatArs(dashboard.month.averageTicketArs)}
          </p>
          {dashboard.month.revenueDeltaPercent !== null && (
            <p className="mt-1 text-xs font-bold text-emerald-600">
              {dashboard.month.revenueDeltaPercent >= 0 ? '+' : ''}
              {dashboard.month.revenueDeltaPercent}% vs. mes anterior
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
          <p className="text-xs font-semibold uppercase text-neutral-500">
            {dashboard.month.hasCostData ? 'Ganancia neta (30 días)' : 'Ganancia neta'}
          </p>
          {dashboard.month.hasCostData && dashboard.month.netProfitArs !== undefined ? (
            <>
              <p className="mt-1 text-2xl font-extrabold text-emerald-600">
                {formatArs(dashboard.month.netProfitArs)}
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                Calculada según costos cargados en formatos y extras.
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs text-neutral-500">
              Cargá el costo opcional en tus formatos del catálogo para ver ganancia neta. Sin costos, se muestran ventas brutas.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-neutral-500">
            <Repeat className="h-3.5 w-3.5" /> Recurrencia
          </div>
          <p className="mt-1 text-2xl font-extrabold">{dashboard.recurringCustomersRate}%</p>
          <p className="mt-1 text-xs text-neutral-500">
            Solo cuentan pedidos pagados o entregados (excluye cancelados y reembolsados).
          </p>
        </div>
      </div>

      {/* Gráfico de ventas por día */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" style={{ color: brand }} />
            <h2 className="text-sm font-extrabold tracking-wider uppercase">
              Ventas por día (últimos 7 días)
            </h2>
          </div>
        </div>

        <div className="mt-6 grid h-48 grid-cols-7 items-end gap-2 sm:gap-4">
          {dashboard.dailySales.map((day) => {
            const pct = Math.max(4, Math.round((day.revenueArs / maxDaily) * 100));
            return (
              <div key={day.date} className="flex h-full flex-col items-center justify-end gap-1.5">
                <span className="text-[10px] font-bold text-neutral-500">
                  {day.revenueArs > 0 ? `$${Math.round(day.revenueArs / 1000)}k` : '-'}
                </span>
                <div className="flex w-full flex-1 items-end">
                  <div
                    className="w-full rounded-t-lg transition-all"
                    style={{
                      height: `${day.revenueArs > 0 ? pct : 3}%`,
                      backgroundColor: day.revenueArs > 0 ? brand : '#d4d4d8',
                    }}
                    title={`${day.label}: ${formatArs(day.revenueArs)} (${day.ordersCount} pedidos)`}
                  />
                </div>
                <span className="text-[11px] font-semibold capitalize text-neutral-600 dark:text-neutral-400">
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Rankings y horas pico */}
      {!hasAdvanced ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2 font-bold">
            <Lock className="h-4 w-4" /> Ranking de gustos, formatos y horas pico disponible desde Plan Pro.
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" style={{ color: brand }} />
              <h3 className="text-xs font-extrabold tracking-wider uppercase">Gustos más pedidos</h3>
            </div>
            <ol className="mt-3 space-y-2 text-xs">
              {dashboard.topFlavors.map((item, idx) => (
                <li key={item.id} className="flex items-center justify-between">
                  <span>
                    <strong className="mr-1.5 text-neutral-400">#{idx + 1}</strong>
                    {item.name}
                  </span>
                  <span className="rounded-md bg-neutral-100 px-2 py-0.5 font-bold dark:bg-neutral-800">
                    {item.count}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
            <h3 className="text-xs font-extrabold tracking-wider uppercase">Formatos más vendidos</h3>
            <ol className="mt-3 space-y-2 text-xs">
              {dashboard.topFormats.map((item) => (
                <li key={item.id} className="flex items-center justify-between">
                  <span className="font-semibold">{item.name}</span>
                  <span className="text-neutral-500">
                    {item.count} u. · <strong>{formatArs(item.revenueArs ?? 0)}</strong>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4" style={{ color: brand }} />
              <h3 className="text-xs font-extrabold tracking-wider uppercase">Horas pico</h3>
            </div>
            <ul className="mt-3 space-y-2 text-xs">
              {dashboard.peakHours.map((h) => (
                <li key={h.hour} className="flex items-center justify-between">
                  <span className="font-semibold">{h.label} hs</span>
                  <span className="rounded-md bg-neutral-100 px-2 py-0.5 font-bold dark:bg-neutral-800">
                    {h.ordersCount} pedidos
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
