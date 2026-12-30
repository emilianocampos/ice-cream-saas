'use client';

import {
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  GripVertical,
  MapPin,
  MessageCircleWarning,
  RefreshCw,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getContainer } from '@/application/container';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type Order,
  type OrderStatus,
} from '@/domain/orders/entities';
import { getAllowedNextStatuses } from '@/domain/orders/stateMachine';
import { formatArs } from '@/domain/shared/types';
import type { Tenant } from '@/domain/tenants/entities';

interface OrdersBoardTabProps {
  tenant: Tenant;
  orders: Order[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onRefresh: () => Promise<void>;
}

type ColumnId = OrderStatus | 'activos_entrega';

const STATUS_COLUMNS: Array<{ id: ColumnId; title: string; statuses: OrderStatus[] }> = [
  { id: 'recibido', title: 'Recibidos', statuses: ['recibido'] },
  { id: 'aceptado', title: 'Aceptados', statuses: ['aceptado'] },
  { id: 'preparando', title: 'Preparando', statuses: ['preparando'] },
  {
    id: 'activos_entrega',
    title: 'Enviando / Listos',
    statuses: ['enviando', 'listo_para_retirar'],
  },
  { id: 'entregado', title: 'Entregados', statuses: ['entregado'] },
  { id: 'cancelado', title: 'Cancelados', statuses: ['cancelado'] },
];

function resolveColumnTargetStatus(order: Order, colId: ColumnId): OrderStatus | null {
  const allowed = getAllowedNextStatuses(order);
  if (colId === 'activos_entrega') {
    const preferred: OrderStatus = order.deliveryType === 'delivery' ? 'enviando' : 'listo_para_retirar';
    return allowed.includes(preferred) ? preferred : null;
  }
  return allowed.includes(colId) ? colId : null;
}

export function OrdersBoardTab({
  tenant,
  orders,
  soundEnabled,
  onToggleSound,
  onRefresh,
}: OrdersBoardTabProps) {
  const brand = tenant.branding.primaryColor || '#73103a';
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Estado de Drag & Drop (toda la card arrastrable en celular y escritorio)
  const [draggingOrder, setDraggingOrder] = useState<Order | null>(null);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredTarget, setHoveredTarget] = useState<OrderStatus | null>(null);
  const [hoveredCol, setHoveredCol] = useState<ColumnId | null>(null);

  // Feedback visual animado cuando un pedido se coloca en otro estado
  const [justPlaced, setJustPlaced] = useState<{ orderId: string; status: OrderStatus } | null>(null);
  const placedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Referencia para long-press / umbral de arrastre en toda la card
  const pendingDragRef = useRef<{
    order: Order;
    startX: number;
    startY: number;
    pointerType: string;
    timer: ReturnType<typeof setTimeout> | null;
  } | null>(null);

  const clearPendingDrag = useCallback(() => {
    if (pendingDragRef.current?.timer) {
      clearTimeout(pendingDragRef.current.timer);
    }
    pendingDragRef.current = null;
  }, []);

  const handleTransition = useCallback(
    async (order: Order, nextStatus: OrderStatus) => {
      setBusyId(order.id);
      setError(null);
      try {
        const container = getContainer();
        await container.useCases.transitionOrderStatus.execute(tenant.id, order.id, nextStatus);
        await onRefresh();
        if (placedTimerRef.current) clearTimeout(placedTimerRef.current);
        setJustPlaced({ orderId: order.id, status: nextStatus });
        placedTimerRef.current = setTimeout(() => setJustPlaced(null), 1800);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudo cambiar el estado.');
      } finally {
        setBusyId(null);
      }
    },
    [tenant.id, onRefresh],
  );

  // Listeners para detectar inicio de arrastre desde cualquier parte de la card
  useEffect(() => {
    const onWindowMove = (e: PointerEvent) => {
      const pending = pendingDragRef.current;
      if (!pending) return;
      const dx = Math.abs(e.clientX - pending.startX);
      const dy = Math.abs(e.clientY - pending.startY);

      if (pending.pointerType === 'touch') {
        // Si el usuario está scrolleando verticalmente antes del long-press, cancelamos el arrastre
        if (dy > 12 && dy > dx) {
          clearPendingDrag();
        }
      } else if (dx > 6 || dy > 6) {
        // En mouse, apenas mueve 6px inicia el arrastre de toda la card
        const order = pending.order;
        clearPendingDrag();
        setDraggingOrder(order);
        setPointerPos({ x: e.clientX, y: e.clientY });
      }
    };

    const onWindowUp = () => {
      clearPendingDrag();
    };

    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('pointercancel', onWindowUp);
    return () => {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('pointercancel', onWindowUp);
    };
  }, [clearPendingDrag]);

  // Listeners globales mientras hay un pedido siendo arrastrado
  useEffect(() => {
    if (!draggingOrder || !pointerPos) return;

    const findTargetAt = (x: number, y: number): { status: OrderStatus | null; col: ColumnId | null } => {
      const els = document.elementsFromPoint(x, y);
      for (const el of els) {
        const statusAttr = el.getAttribute('data-drop-status') as OrderStatus | null;
        if (statusAttr && getAllowedNextStatuses(draggingOrder).includes(statusAttr)) {
          return { status: statusAttr, col: null };
        }
        const colAttr = el.getAttribute('data-drop-col') as ColumnId | null;
        if (colAttr) {
          const resolved = resolveColumnTargetStatus(draggingOrder, colAttr);
          if (resolved) return { status: resolved, col: colAttr };
        }
      }
      return { status: null, col: null };
    };

    const onMove = (e: PointerEvent) => {
      setPointerPos({ x: e.clientX, y: e.clientY });
      const found = findTargetAt(e.clientX, e.clientY);
      setHoveredTarget(found.status);
      setHoveredCol(found.col);
    };

    const onUp = (e: PointerEvent) => {
      const found = findTargetAt(e.clientX, e.clientY);
      const orderToMove = draggingOrder;
      setDraggingOrder(null);
      setPointerPos(null);
      setHoveredTarget(null);
      setHoveredCol(null);
      if (found.status) {
        void handleTransition(orderToMove, found.status);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [draggingOrder, pointerPos, handleTransition]);

  const startCardPointerDown = (e: React.PointerEvent<HTMLElement>, order: Order, canDrag: boolean) => {
    if (!canDrag) return;
    // Si tocó un botón o enlace dentro de la card (salvo el asa), dejar que funcione el clic normal
    const targetEl = e.target as HTMLElement;
    const isHandle = Boolean(targetEl.closest('[data-drag-handle="true"]'));
    if (!isHandle && targetEl.closest('button, a, input, select')) {
      return;
    }

    if (isHandle) {
      e.preventDefault();
      setDraggingOrder(order);
      setPointerPos({ x: e.clientX, y: e.clientY });
      return;
    }

    // En toda la card: en touch espera 170ms (mantené presionado), en mouse arranca al mover 6px
    clearPendingDrag();
    const startX = e.clientX;
    const startY = e.clientY;
    const pointerType = e.pointerType;

    const timer =
      pointerType === 'touch'
        ? setTimeout(() => {
            if (pendingDragRef.current?.order.id === order.id) {
              if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                try {
                  navigator.vibrate(15);
                } catch {
                  // vibración opcional
                }
              }
              setDraggingOrder(order);
              setPointerPos({ x: startX, y: startY });
              pendingDragRef.current = null;
            }
          }, 170)
        : null;

    pendingDragRef.current = { order, startX, startY, pointerType, timer };
  };

  const handleSimulatePayment = async (order: Order, outcome: 'approved' | 'rejected') => {
    setBusyId(order.id);
    setError(null);
    try {
      const container = getContainer();
      await container.useCases.confirmPayment.execute(tenant.id, { orderId: order.id, outcome });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al confirmar pago.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRetryWa = async (order: Order) => {
    setBusyId(order.id);
    setError(null);
    try {
      const container = getContainer();
      await container.useCases.retryWhatsapp.execute(tenant.id, order.id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al reintentar WhatsApp.');
    } finally {
      setBusyId(null);
    }
  };

  const visibleColumns =
    filterStatus === 'all'
      ? STATUS_COLUMNS
      : STATUS_COLUMNS.filter((c) => c.id === filterStatus);

  const draggingAllowedTargets = draggingOrder ? getAllowedNextStatuses(draggingOrder) : [];

  return (
    <div className={`space-y-4 ${draggingOrder ? 'select-none' : ''}`}>
      {/* Barra superior del tablero */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFilterStatus('all')}
            className={`min-h-[40px] rounded-xl px-3 text-xs font-bold transition ${
              filterStatus === 'all'
                ? 'text-white'
                : 'border border-neutral-200 text-neutral-600 dark:border-neutral-700 dark:text-neutral-300'
            }`}
            style={filterStatus === 'all' ? { backgroundColor: brand } : undefined}
          >
            Todos ({orders.length})
          </button>
          {STATUS_COLUMNS.map((col) => {
            const count = orders.filter((o) => col.statuses.includes(o.status)).length;
            const active = filterStatus === col.id;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => setFilterStatus(col.id)}
                className={`min-h-[40px] rounded-xl px-3 text-xs font-bold transition ${
                  active
                    ? 'text-white'
                    : 'border border-neutral-200 text-neutral-600 dark:border-neutral-700 dark:text-neutral-300'
                }`}
                style={active ? { backgroundColor: brand } : undefined}
              >
                {col.title} ({count})
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleSound}
          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-neutral-200 px-3.5 text-xs font-semibold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          {soundEnabled ? (
            <>
              <Bell className="h-4 w-4 text-emerald-600" /> Aviso sonoro activado
            </>
          ) : (
            <>
              <BellOff className="h-4 w-4 text-neutral-400" /> Aviso sonoro silenciado
            </>
          )}
        </button>
      </div>

      <p className="text-xs text-neutral-500">
        Tip: podés <strong>mantener presionada y arrastrar cualquier tarjeta de pedido</strong> para cambiarla de estado, o usar los botones.
      </p>

      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Columnas */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {visibleColumns.map((col) => {
          const colOrders = orders.filter((o) => col.statuses.includes(o.status));
          const dropTargetForCol = draggingOrder ? resolveColumnTargetStatus(draggingOrder, col.id) : null;
          const isValidDropCol = Boolean(dropTargetForCol);
          const isHoveredCol = hoveredCol === col.id;

          return (
            <div
              key={col.id}
              data-drop-col={col.id}
              className={`flex flex-col rounded-2xl border p-4 transition-all duration-200 ${
                isHoveredCol && isValidDropCol
                  ? 'scale-[1.01] border-2 bg-white shadow-md dark:bg-[#1c1c21]'
                  : isValidDropCol
                    ? 'border-2 border-dashed bg-white/95 dark:bg-[#1c1c21]'
                    : draggingOrder
                      ? 'border-neutral-200 bg-white/60 opacity-60 dark:border-neutral-800 dark:bg-[#1c1c21]/60'
                      : 'border-neutral-200 bg-white dark:border-neutral-800 dark:bg-[#1c1c21]'
              }`}
              style={isValidDropCol ? { borderColor: brand } : undefined}
            >
              <div className="mb-3 flex items-center justify-between border-b border-neutral-200 pb-2.5 dark:border-neutral-800">
                <h3 className="text-xs font-extrabold tracking-wider uppercase">{col.title}</h3>
                <span
                  className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white"
                  style={{ backgroundColor: brand }}
                >
                  {colOrders.length}
                </span>
              </div>

              {isValidDropCol && dropTargetForCol && (
                <div
                  className="animate-pop-in mb-3 rounded-xl px-3 py-2 text-center text-xs font-bold text-white"
                  style={{ backgroundColor: brand }}
                >
                  Soltá acá para pasar a {ORDER_STATUS_LABELS[dropTargetForCol]}
                </div>
              )}

              {colOrders.length === 0 ? (
                <p className="py-6 text-center text-xs text-neutral-400">Sin pedidos en esta columna.</p>
              ) : (
                <div className="space-y-3">
                  {colOrders.map((order) => {
                    const nextStatuses = getAllowedNextStatuses(order);
                    const canDrag = nextStatuses.length > 0 && busyId !== order.id;
                    const isBeingDragged = draggingOrder?.id === order.id;
                    const wasJustPlaced = justPlaced?.orderId === order.id;
                    const needsMpConfirm =
                      order.status === 'recibido' &&
                      order.paymentMethod === 'mercadopago' &&
                      order.paymentStatus !== 'approved';

                    return (
                      <article
                        key={order.id}
                        onPointerDown={(e) => startCardPointerDown(e, order, canDrag)}
                        className={`rounded-xl border p-3.5 text-xs transition-all duration-200 ${
                          canDrag ? 'cursor-grab active:cursor-grabbing' : ''
                        } ${
                          wasJustPlaced
                            ? 'animate-order-placed border-emerald-400 bg-emerald-50/70 dark:border-emerald-600 dark:bg-emerald-950/30'
                            : 'border-neutral-200 bg-neutral-50/70 dark:border-neutral-800 dark:bg-neutral-900/70'
                        } ${isBeingDragged ? 'scale-[0.97] opacity-40 ring-2 ring-[#73103a]' : ''}`}
                      >
                        {wasJustPlaced && justPlaced && (
                          <div className="animate-pop-in mb-2 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                            <Check className="h-3 w-3" /> Pasó a {ORDER_STATUS_LABELS[justPlaced.status]}
                          </div>
                        )}

                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            {canDrag && (
                              <span
                                data-drag-handle="true"
                                title="Arrastrá para cambiar de estado"
                                className="flex h-9 w-7 shrink-0 touch-none items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-400 dark:border-neutral-700 dark:bg-[#1c1c21]"
                              >
                                <GripVertical className="h-4 w-4" />
                              </span>
                            )}
                            <div>
                              <p className="text-sm font-extrabold">
                                #{order.orderNumber} · {order.customerName}
                              </p>
                              <p className="text-neutral-500">{order.customerPhone}</p>
                            </div>
                          </div>
                          <span className="shrink-0 text-sm font-extrabold" style={{ color: brand }}>
                            {formatArs(order.totalArs)}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 font-semibold ring-1 ring-neutral-200 dark:bg-[#1c1c21] dark:ring-neutral-700">
                            {order.deliveryType === 'delivery' ? (
                              <>
                                <Truck className="h-3 w-3" /> Delivery
                              </>
                            ) : (
                              <>
                                <Store className="h-3 w-3" /> Retiro
                              </>
                            )}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 font-semibold ${
                              order.paymentStatus === 'approved'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : order.paymentStatus === 'rejected'
                                  ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            }`}
                          >
                            {order.paymentMethod === 'mercadopago' ? 'MP' : 'Efectivo'}:{' '}
                            {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                          </span>
                        </div>

                        {order.deliveryAddress && (
                          <p className="mt-2 flex items-center gap-1 text-neutral-600 dark:text-neutral-300">
                            <MapPin className="h-3.5 w-3.5 shrink-0" /> {order.deliveryAddress}
                          </p>
                        )}

                        <ul className="mt-2 space-y-1 border-t border-neutral-200 pt-2 dark:border-neutral-800">
                          {order.items.map((item, idx) => (
                            <li key={idx}>
                              <strong>
                                {item.quantity}x {item.formatName}
                              </strong>
                              : {item.flavorNames.join(', ')}
                            </li>
                          ))}
                          {order.extras.map((ex) => (
                            <li key={ex.extraId} className="text-neutral-500">
                              + {ex.quantity}x {ex.extraName}
                            </li>
                          ))}
                        </ul>

                        {order.notes && (
                          <p className="mt-2 rounded-lg bg-amber-50 p-2 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                            Nota: {order.notes}
                          </p>
                        )}

                        {order.whatsappNotificationStatus === 'failed' && (
                          <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                            <span className="flex items-center gap-1">
                              <MessageCircleWarning className="h-3.5 w-3.5" /> WhatsApp pendiente
                            </span>
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={() => void handleRetryWa(order)}
                              className="inline-flex items-center gap-1 font-bold underline"
                            >
                              <RefreshCw className="h-3 w-3" /> Reintentar
                            </button>
                          </div>
                        )}

                        {/* Acciones de pago MP simulado */}
                        {needsMpConfirm && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={() => void handleSimulatePayment(order, 'approved')}
                              className="flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2.5 font-bold text-white"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Confirmar MP (demo)
                            </button>
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={() => void handleSimulatePayment(order, 'rejected')}
                              className="flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-red-300 px-2.5 font-bold text-red-700 dark:border-red-800 dark:text-red-300"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Rechazar
                            </button>
                          </div>
                        )}

                        {/* Acciones de transición válidas (botones intactos) */}
                        {nextStatuses.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {nextStatuses.map((st) => {
                              const isCancel = st === 'cancelado';
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  disabled={busyId === order.id}
                                  onClick={() => void handleTransition(order, st)}
                                  className={`min-h-[44px] flex-1 rounded-xl px-3 font-bold transition active:scale-[0.98] disabled:opacity-50 ${
                                    isCancel
                                      ? 'border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300'
                                      : 'text-white hover:opacity-95'
                                  }`}
                                  style={!isCancel ? { backgroundColor: brand } : undefined}
                                >
                                  {isCancel ? 'Cancelar' : `Pasar a ${ORDER_STATUS_LABELS[st]}`}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Barra flotante inferior de destinos rápidos (súper cómoda en celular al arrastrar) */}
      {draggingOrder && pointerPos && draggingAllowedTargets.length > 0 && (
        <div className="animate-pop-in fixed right-3 bottom-4 left-3 z-50 mx-auto max-w-xl rounded-2xl border border-neutral-200 bg-white/95 p-3 shadow-2xl backdrop-blur dark:border-neutral-700 dark:bg-[#1c1c21]/95">
          <p className="mb-2 text-center text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            Soltá el pedido #{draggingOrder.orderNumber} en el nuevo estado
          </p>
          <div className="flex flex-wrap gap-2">
            {draggingAllowedTargets.map((st) => {
              const isOver = hoveredTarget === st;
              const isCancel = st === 'cancelado';
              return (
                <div
                  key={st}
                  data-drop-status={st}
                  className={`flex min-h-[56px] flex-1 items-center justify-center rounded-xl border-2 px-3 text-center text-xs font-extrabold transition-all duration-150 ${
                    isOver
                      ? 'scale-105 text-white shadow-lg'
                      : isCancel
                        ? 'border-dashed border-red-400 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'
                        : 'border-dashed bg-neutral-50 text-neutral-800 dark:bg-neutral-900 dark:text-neutral-100'
                  }`}
                  style={
                    isOver
                      ? {
                          backgroundColor: isCancel ? '#dc2626' : brand,
                          borderColor: isCancel ? '#dc2626' : brand,
                        }
                      : !isCancel
                        ? { borderColor: brand }
                        : undefined
                  }
                >
                  {ORDER_STATUS_LABELS[st]}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tarjeta fantasma que sigue al dedo / puntero */}
      {draggingOrder && pointerPos && (
        <div
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-xl px-3.5 py-2 text-xs font-extrabold text-white shadow-2xl"
          style={{
            left: pointerPos.x,
            top: pointerPos.y - 24,
            backgroundColor: brand,
          }}
        >
          #{draggingOrder.orderNumber} · {draggingOrder.customerName}
        </div>
      )}
    </div>
  );
}
