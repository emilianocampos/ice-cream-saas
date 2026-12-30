'use client';

import { Lock, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { getContainer } from '@/application/container';
import type { Coupon, Extra, Flavor, FlavorCategory, ProductFormat } from '@/domain/catalog/entities';
import { can } from '@/domain/plans/service';
import { formatArs, type UserRole } from '@/domain/shared/types';
import type { Tenant } from '@/domain/tenants/entities';

interface CatalogTabProps {
  tenant: Tenant;
  role: UserRole;
  categories: FlavorCategory[];
  flavors: Flavor[];
  formats: ProductFormat[];
  extras: Extra[];
  coupons: Coupon[];
  onRefresh: () => Promise<void>;
}

export function CatalogTab({
  tenant,
  role,
  categories,
  flavors,
  formats,
  extras,
  coupons,
  onRefresh,
}: CatalogTabProps) {
  const brand = tenant.branding.primaryColor || '#73103a';
  const isOwner = role === 'dueno' || role === 'superadmin';

  const [error, setError] = useState<string | null>(null);
  const [newCatName, setNewCatName] = useState('');
  const [newFlavorName, setNewFlavorName] = useState('');
  const [newFlavorDesc, setNewFlavorDesc] = useState('');
  const [newFlavorCatId, setNewFlavorCatId] = useState(categories[0]?.id ?? '');
  const [priceEdits, setPriceEdits] = useState<Record<string, { price: string; cost: string }>>({});
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponValue, setNewCouponValue] = useState('15');
  const [deleteCatPending, setDeleteCatPending] = useState<FlavorCategory | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState('');

  const runAction = async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error.');
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </div>
      )}

      {/* 1. CATEGORÍAS DE GUSTOS */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <h2 className="text-sm font-extrabold tracking-wider uppercase" style={{ color: brand }}>
          Categorías de gustos
        </h2>
        <p className="mt-1 text-xs text-neutral-500">
          Podés pausar una categoría completa, ocultarla o reasignar sus gustos antes de eliminarla.
        </p>

        {isOwner && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newCatName.trim()) return;
              void runAction(async () => {
                await getContainer().useCases.manageCategories.upsert(tenant.id, role, {
                  name: newCatName.trim(),
                });
                setNewCatName('');
              });
            }}
            className="mt-3 flex gap-2"
          >
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Nueva categoría (ej: Especiales)"
              className="min-h-[44px] flex-1 rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#121215]"
            />
            <button
              type="submit"
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white"
              style={{ backgroundColor: brand }}
            >
              <Plus className="h-4 w-4" /> Crear
            </button>
          </form>
        )}

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {categories.map((cat) => {
            const count = flavors.filter((f) => f.categoryId === cat.id).length;
            return (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 p-3 dark:border-neutral-800"
              >
                <div>
                  <p className="text-sm font-bold">{cat.name}</p>
                  <p className="text-xs text-neutral-500">
                    {count} gustos · {cat.visible ? 'Visible' : 'Oculta'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(async () => {
                        await getContainer().useCases.manageCategories.toggleCategoryStock(
                          tenant.id,
                          cat.id,
                          !cat.inStock,
                        );
                      })
                    }
                    className={`min-h-[40px] rounded-lg px-2.5 text-xs font-bold ${
                      cat.inStock
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400'
                    }`}
                  >
                    {cat.inStock ? 'Con stock' : 'Pausada'}
                  </button>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteCatPending(cat);
                        const other = categories.find((c) => c.id !== cat.id);
                        setReassignTargetId(other?.id ?? '');
                      }}
                      aria-label={`Eliminar ${cat.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Confirmación para eliminar categoría con gustos */}
        {deleteCatPending && (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs dark:border-amber-900 dark:bg-amber-950/40">
            <p className="font-bold">
              Eliminar categoría &ldquo;{deleteCatPending.name}&rdquo;
            </p>
            <p className="mt-1 text-neutral-600 dark:text-neutral-300">
              Si tiene gustos adentro, podés moverlos a otra categoría o eliminarlos todos.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {categories.filter((c) => c.id !== deleteCatPending.id).length > 0 && (
                <>
                  <select
                    value={reassignTargetId}
                    onChange={(e) => setReassignTargetId(e.target.value)}
                    className="min-h-[40px] rounded-lg border border-neutral-300 bg-white px-2.5 dark:border-neutral-700 dark:bg-[#1c1c21]"
                  >
                    {categories
                      .filter((c) => c.id !== deleteCatPending.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          Mover gustos a: {c.name}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(async () => {
                        await getContainer().useCases.manageCategories.delete(tenant.id, role, {
                          categoryId: deleteCatPending.id,
                          reassignToCategoryId: reassignTargetId,
                        });
                        setDeleteCatPending(null);
                      })
                    }
                    className="min-h-[40px] rounded-lg px-3 font-bold text-white"
                    style={{ backgroundColor: brand }}
                  >
                    Mover y eliminar
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() =>
                  void runAction(async () => {
                    await getContainer().useCases.manageCategories.delete(tenant.id, role, {
                      categoryId: deleteCatPending.id,
                      confirmDeleteFlavors: true,
                    });
                    setDeleteCatPending(null);
                  })
                }
                className="min-h-[40px] rounded-lg bg-red-600 px-3 font-bold text-white"
              >
                Eliminar categoría y sus gustos
              </button>
              <button
                type="button"
                onClick={() => setDeleteCatPending(null)}
                className="min-h-[40px] rounded-lg border border-neutral-300 px-3 font-semibold"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 2. GUSTOS Y STOCK */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <h2 className="text-sm font-extrabold tracking-wider uppercase" style={{ color: brand }}>
          Gustos y stock ({flavors.length})
        </h2>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newFlavorName.trim()) return;
            void runAction(async () => {
              await getContainer().useCases.manageFlavors.upsert(tenant.id, role, {
                categoryId: newFlavorCatId || categories[0]?.id || '',
                name: newFlavorName.trim(),
                description: newFlavorDesc.trim(),
                inStock: true,
              });
              setNewFlavorName('');
              setNewFlavorDesc('');
            });
          }}
          className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-4"
        >
          <input
            type="text"
            value={newFlavorName}
            onChange={(e) => setNewFlavorName(e.target.value)}
            placeholder="Nombre del gusto"
            className="min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#121215]"
          />
          <input
            type="text"
            value={newFlavorDesc}
            onChange={(e) => setNewFlavorDesc(e.target.value)}
            placeholder="Descripción breve"
            className="min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#121215]"
          />
          <select
            value={newFlavorCatId || categories[0]?.id || ''}
            onChange={(e) => setNewFlavorCatId(e.target.value)}
            className="min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#121215]"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white"
            style={{ backgroundColor: brand }}
          >
            <Plus className="h-4 w-4" /> Agregar gusto
          </button>
        </form>

        <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2">
          {flavors.map((flv) => {
            const cat = categories.find((c) => c.id === flv.categoryId);
            return (
              <div
                key={flv.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 p-3 dark:border-neutral-800"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold uppercase">{flv.name}</p>
                  <p className="text-xs text-neutral-500">{cat?.name ?? 'Sin categoría'}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(async () => {
                        await getContainer().useCases.manageFlavors.setStock(
                          tenant.id,
                          flv.id,
                          !flv.inStock,
                        );
                      })
                    }
                    className={`min-h-[40px] rounded-lg px-3 text-xs font-bold ${
                      flv.inStock
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                    }`}
                  >
                    {flv.inStock ? 'En stock' : 'Sin stock'}
                  </button>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(async () => {
                          await getContainer().useCases.manageFlavors.delete(tenant.id, role, flv.id);
                        })
                      }
                      aria-label={`Eliminar ${flv.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200 text-neutral-500 hover:text-red-600 dark:border-neutral-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. FORMATOS, PRECIOS Y COSTOS OPCIONALES */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <h2 className="text-sm font-extrabold tracking-wider uppercase" style={{ color: brand }}>
          Formatos, precios y costos (ARS)
        </h2>
        <p className="mt-1 text-xs text-neutral-500">
          Si cargás cuánto te cuesta cada formato, te mostramos automáticamente tu ganancia neta en Ventas.
        </p>

        <div className="mt-4 space-y-2.5">
          {formats.map((fmt) => {
            const edit = priceEdits[fmt.id] ?? {
              price: String(fmt.priceArs),
              cost: fmt.costArs !== undefined ? String(fmt.costArs) : '',
            };
            return (
              <div
                key={fmt.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 p-3 dark:border-neutral-800"
              >
                <div>
                  <p className="text-sm font-bold uppercase">{fmt.name}</p>
                  <p className="text-xs text-neutral-500">Máximo {fmt.maxFlavors} gustos</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs">
                    <span className="mr-1 text-neutral-500">Precio $</span>
                    <input
                      type="number"
                      disabled={!isOwner}
                      value={edit.price}
                      onChange={(e) =>
                        setPriceEdits((prev) => ({
                          ...prev,
                          [fmt.id]: { ...edit, price: e.target.value },
                        }))
                      }
                      className="min-h-[40px] w-24 rounded-lg border border-neutral-300 bg-white px-2 text-sm dark:border-neutral-700 dark:bg-[#121215]"
                    />
                  </label>
                  <label className="text-xs">
                    <span className="mr-1 text-neutral-500">Costo $</span>
                    <input
                      type="number"
                      disabled={!isOwner}
                      placeholder="Opcional"
                      value={edit.cost}
                      onChange={(e) =>
                        setPriceEdits((prev) => ({
                          ...prev,
                          [fmt.id]: { ...edit, cost: e.target.value },
                        }))
                      }
                      className="min-h-[40px] w-24 rounded-lg border border-neutral-300 bg-white px-2 text-sm dark:border-neutral-700 dark:bg-[#121215]"
                    />
                  </label>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(async () => {
                          await getContainer().useCases.manageFormatsAndExtras.upsertFormat(
                            tenant.id,
                            role,
                            {
                              ...fmt,
                              priceArs: Number(edit.price) || 0,
                              costArs: edit.cost.trim() ? Number(edit.cost) : undefined,
                            },
                          );
                        })
                      }
                      className="min-h-[40px] rounded-lg px-3 text-xs font-bold text-white"
                      style={{ backgroundColor: brand }}
                    >
                      Guardar
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. EXTRAS Y CUPONES */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
          <h3 className="text-sm font-extrabold tracking-wider uppercase" style={{ color: brand }}>
            Extras ({extras.length})
          </h3>
          <div className="mt-3 space-y-2">
            {extras.map((ex) => (
              <div
                key={ex.id}
                className="flex items-center justify-between rounded-xl border border-neutral-200 p-3 text-sm dark:border-neutral-800"
              >
                <div>
                  <p className="font-bold">{ex.name}</p>
                  <p className="text-xs text-neutral-500">{formatArs(ex.priceArs)}</p>
                </div>
                <span className="text-xs font-semibold text-emerald-600">
                  {ex.inStock ? 'Disponible' : 'Pausado'}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold tracking-wider uppercase" style={{ color: brand }}>
              Cupones de descuento
            </h3>
            {!can(tenant, 'coupons') && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                <Lock className="h-3 w-3" /> Plan Pro
              </span>
            )}
          </div>

          {!can(tenant, 'coupons') ? (
            <p className="mt-3 text-xs text-neutral-500">
              Actualizá al plan Pro o Premium para crear cupones promocionales.
            </p>
          ) : (
            <>
              {isOwner && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newCouponCode.trim()) return;
                    void runAction(async () => {
                      await getContainer().useCases.manageFormatsAndExtras.upsertCoupon(
                        tenant.id,
                        role,
                        {
                          code: newCouponCode.trim().toUpperCase(),
                          type: 'percent',
                          value: Number(newCouponValue) || 10,
                          minOrderArs: 5000,
                          active: true,
                        },
                      );
                      setNewCouponCode('');
                    });
                  }}
                  className="mt-3 flex gap-2"
                >
                  <input
                    type="text"
                    value={newCouponCode}
                    onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                    placeholder="CÓDIGO (ej: VERANO15)"
                    className="min-h-[44px] flex-1 rounded-xl border border-neutral-300 bg-white px-3 text-xs uppercase dark:border-neutral-700 dark:bg-[#121215]"
                  />
                  <input
                    type="number"
                    value={newCouponValue}
                    onChange={(e) => setNewCouponValue(e.target.value)}
                    className="min-h-[44px] w-16 rounded-xl border border-neutral-300 bg-white px-2 text-xs dark:border-neutral-700 dark:bg-[#121215]"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-xl px-3 text-xs font-bold text-white"
                    style={{ backgroundColor: brand }}
                  >
                    % Crear
                  </button>
                </form>
              )}
              <div className="mt-3 space-y-2">
                {coupons.map((cpn) => (
                  <div
                    key={cpn.id}
                    className="flex items-center justify-between rounded-xl border border-neutral-200 p-3 text-xs dark:border-neutral-800"
                  >
                    <div>
                      <p className="font-extrabold">{cpn.code}</p>
                      <p className="text-neutral-500">
                        {cpn.type === 'percent' ? `${cpn.value}% OFF` : `${formatArs(cpn.value)} OFF`} · Usos:{' '}
                        {cpn.usedCount}
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                      Activo
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
