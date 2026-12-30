'use client';

import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { getContainer } from '@/application/container';
import type { Order } from '@/domain/orders/entities';
import { formatArs } from '@/domain/shared/types';
import { isStoreOpen, type CustomerAuthSession, type Tenant } from '@/domain/tenants/entities';
import type { CartState } from './cartStorage';

interface CartAndCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  tenant: Tenant;
  cart: CartState;
  onUpdateCart: (next: CartState) => void;
  onClearCart: () => void;
  customerSession: CustomerAuthSession | null;
}

export function CartAndCheckoutDrawer({
  open,
  onClose,
  tenant,
  cart,
  onUpdateCart,
  onClearCart,
  customerSession,
}: CartAndCheckoutDrawerProps) {
  const brand = tenant.branding.primaryColor || '#73103a';
  const storeOpen = isStoreOpen(tenant);

  const [step, setStep] = useState<'cart' | 'checkout' | 'mp_checkout' | 'done'>('cart');
  const [customerName, setCustomerName] = useState(customerSession?.name ?? '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryType, setDeliveryType] = useState<'delivery' | 'pickup'>('delivery');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryZoneId, setDeliveryZoneId] = useState(
    tenant.deliveryZones.find((z) => z.enabled)?.id ?? '',
  );
  const [paymentMethod, setPaymentMethod] = useState<'mercadopago' | 'efectivo'>('mercadopago');
  const [couponCode, setCouponCode] = useState('');
  const [notes, setNotes] = useState('');
  const [promoOptIn, setPromoOptIn] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [waLinkUrl, setWaLinkUrl] = useState<string | undefined>(undefined);
  const [mpProcessing, setMpProcessing] = useState(false);

  if (!open) return null;

  const itemsSubtotal = cart.items.reduce((s, i) => s + i.unitPriceArs * i.quantity, 0);
  const extrasSubtotal = cart.extras.reduce((s, e) => s + e.unitPriceArs * e.quantity, 0);
  const subtotal = itemsSubtotal + extrasSubtotal;
  const selectedZone = tenant.deliveryZones.find((z) => z.id === deliveryZoneId);
  const deliveryFee = deliveryType === 'delivery' ? (selectedZone?.feeArs ?? 0) : 0;
  const estimatedTotal = subtotal + deliveryFee;

  const updateItemQty = (lineId: string, delta: number) => {
    const nextItems = cart.items
      .map((i) => (i.id === lineId ? { ...i, quantity: i.quantity + delta } : i))
      .filter((i) => i.quantity > 0);
    onUpdateCart({ ...cart, items: nextItems });
  };

  const updateExtraQty = (extraId: string, delta: number) => {
    const nextExtras = cart.extras
      .map((e) => (e.extraId === extraId ? { ...e, quantity: e.quantity + delta } : e))
      .filter((e) => e.quantity > 0);
    onUpdateCart({ ...cart, extras: nextExtras });
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const container = getContainer();
      const result = await container.useCases.createOrder.execute(tenant.id, {
        customerGoogleId: customerSession?.googleId,
        customerName: customerName.trim() || customerSession?.name || '',
        customerPhone: customerPhone.trim(),
        customerEmail: customerSession?.email,
        promoOptIn,
        items: cart.items.map((i) => ({
          formatId: i.formatId,
          quantity: i.quantity,
          flavorIds: i.flavorIds,
        })),
        extras: cart.extras.map((ex) => ({
          extraId: ex.extraId,
          quantity: ex.quantity,
        })),
        deliveryType,
        deliveryAddress: deliveryType === 'delivery' ? deliveryAddress : undefined,
        deliveryZoneId: deliveryType === 'delivery' ? deliveryZoneId : undefined,
        couponCode: couponCode.trim() || undefined,
        paymentMethod,
        notes: notes.trim() || undefined,
      });

      setCreatedOrder(result.order);
      setWaLinkUrl(result.businessWaLinkUrl);
      onClearCart();

      if (result.order.paymentMethod === 'mercadopago') {
        setStep('mp_checkout');
      } else {
        setStep('done');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el pedido.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateMercadoPago = async (outcome: 'approved' | 'rejected') => {
    if (!createdOrder) return;
    setMpProcessing(true);
    setError(null);
    try {
      const container = getContainer();
      const updated = await container.useCases.confirmPayment.execute(tenant.id, {
        orderId: createdOrder.id,
        outcome,
      });
      setCreatedOrder(updated);
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al procesar pago simulado.');
    } finally {
      setMpProcessing(false);
    }
  };

  const handleResetAndClose = () => {
    setStep('cart');
    setError(null);
    onClose();
  };

  return (
    <div className="animate-backdrop fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
      <div className="animate-drawer-right flex h-full w-full max-w-md flex-col bg-white shadow-2xl dark:bg-[#1c1c21]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5" style={{ color: brand }} />
            <h2 className="text-base font-bold uppercase tracking-wide">
              {step === 'cart' && 'Tu pedido'}
              {step === 'checkout' && 'Confirmar pedido'}
              {step === 'mp_checkout' && 'Pago con Mercado Pago'}
              {step === 'done' && '¡Pedido registrado!'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Cerrar"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div key={step} className="animate-tab-enter flex-1 overflow-y-auto px-5 py-4">
          {!storeOpen && step !== 'done' && (
            <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              El local está cerrado en este momento y no acepta pedidos nuevos.
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200">
              {error}
            </div>
          )}

          {/* STEP 1: CART */}
          {step === 'cart' && (
            <div className="space-y-4">
              {cart.items.length === 0 ? (
                <div className="py-12 text-center text-sm text-neutral-500">
                  Tu carrito está vacío. Elegí un formato y tus gustos favoritos desde la carta.
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-neutral-200 p-3.5 dark:border-neutral-800"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold uppercase">{item.formatName}</p>
                            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                              {item.flavorNames.join(' · ')}
                            </p>
                          </div>
                          <span className="text-sm font-bold">
                            {formatArs(item.unitPriceArs * item.quantity)}
                          </span>
                        </div>
                        <div className="mt-3 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => updateItemQty(item.id, -1)}
                              aria-label="Quitar uno"
                              className="flex h-11 w-11 items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-700"
                            >
                              {item.quantity === 1 ? (
                                <Trash2 className="h-4 w-4 text-red-500" />
                              ) : (
                                <Minus className="h-4 w-4" />
                              )}
                            </button>
                            <span className="w-6 text-center text-sm font-semibold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateItemQty(item.id, 1)}
                              aria-label="Agregar uno"
                              className="flex h-11 w-11 items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-700"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {cart.extras.length > 0 && (
                    <div className="space-y-2 border-t border-neutral-200 pt-3 dark:border-neutral-800">
                      <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                        Extras
                      </p>
                      {cart.extras.map((ex) => (
                        <div
                          key={ex.extraId}
                          className="flex items-center justify-between rounded-xl border border-neutral-200 px-3 py-2 dark:border-neutral-800"
                        >
                          <div>
                            <p className="text-sm font-medium">{ex.extraName}</p>
                            <p className="text-xs text-neutral-500">
                              {formatArs(ex.unitPriceArs * ex.quantity)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateExtraQty(ex.extraId, -1)}
                              className="flex h-11 w-11 items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-700"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span className="w-5 text-center text-sm font-semibold">
                              {ex.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateExtraQty(ex.extraId, 1)}
                              className="flex h-11 w-11 items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-700"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* STEP 2: CHECKOUT */}
          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handleSubmitOrder} className="space-y-4">
              {/* Entrega */}
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Tipo de entrega
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryType('delivery')}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition ${
                      deliveryType === 'delivery'
                        ? 'border-transparent text-white'
                        : 'border-neutral-200 text-neutral-700 dark:border-neutral-700 dark:text-neutral-200'
                    }`}
                    style={deliveryType === 'delivery' ? { backgroundColor: brand } : undefined}
                  >
                    <Truck className="h-4 w-4" /> Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryType('pickup')}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition ${
                      deliveryType === 'pickup'
                        ? 'border-transparent text-white'
                        : 'border-neutral-200 text-neutral-700 dark:border-neutral-700 dark:text-neutral-200'
                    }`}
                    style={deliveryType === 'pickup' ? { backgroundColor: brand } : undefined}
                  >
                    <Store className="h-4 w-4" /> Retiro en local
                  </button>
                </div>
              </div>

              {deliveryType === 'delivery' ? (
                <div className="space-y-3 rounded-xl bg-neutral-50 p-3.5 dark:bg-neutral-900">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Zona de entrega</label>
                    <select
                      value={deliveryZoneId}
                      onChange={(e) => setDeliveryZoneId(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#1c1c21]"
                    >
                      {tenant.deliveryZones
                        .filter((z) => z.enabled)
                        .map((z) => (
                          <option key={z.id} value={z.id}>
                            {z.name} — {formatArs(z.feeArs)}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Dirección y piso/depto</label>
                    <input
                      type="text"
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Ej: Thames 1840, Piso 3B"
                      className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#1c1c21]"
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 text-sm dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="font-semibold">Retiro en {tenant.name}</p>
                  <p className="mt-0.5 text-neutral-600 dark:text-neutral-400">{tenant.address}</p>
                  <a
                    href={tenant.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold underline"
                    style={{ color: brand }}
                  >
                    <MapPin className="h-4 w-4" /> Ver en Google Maps
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}

              {/* Datos cliente */}
              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Tu nombre</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ej: Camila Rojas"
                    className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#1c1c21]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">WhatsApp</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Ej: +54 9 11 5555-1234"
                    className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#1c1c21]"
                  />
                </div>
              </div>

              {/* Cupón */}
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold">
                  <Tag className="h-3.5 w-3.5" /> Cupón de descuento (opcional)
                </label>
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Ej: POLOSUR10"
                  className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm uppercase dark:border-neutral-700 dark:bg-[#1c1c21]"
                />
              </div>

              {/* Medio de pago */}
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Medio de pago
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('mercadopago')}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold ${
                      paymentMethod === 'mercadopago'
                        ? 'border-transparent bg-sky-600 text-white'
                        : 'border-neutral-200 dark:border-neutral-700'
                    }`}
                  >
                    <CreditCard className="h-4 w-4" /> Mercado Pago
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('efectivo')}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold ${
                      paymentMethod === 'efectivo'
                        ? 'border-transparent text-white'
                        : 'border-neutral-200 dark:border-neutral-700'
                    }`}
                    style={paymentMethod === 'efectivo' ? { backgroundColor: brand } : undefined}
                  >
                    Efectivo
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Aclaraciones (opcional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej: Timbre roto, llamar al llegar / pago con $20.000"
                  className="w-full rounded-xl border border-neutral-300 bg-white p-3 text-sm dark:border-neutral-700 dark:bg-[#1c1c21]"
                />
              </div>

              <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs text-neutral-600 dark:text-neutral-300">
                <input
                  type="checkbox"
                  checked={promoOptIn}
                  onChange={(e) => setPromoOptIn(e.target.checked)}
                  className="h-4 w-4 accent-[#73103a]"
                />
                Quiero recibir avisos de sellos y promociones por WhatsApp (puedo darme de baja cuando quiera).
              </label>
            </form>
          )}

          {/* STEP 3: SIMULATED MERCADO PAGO CHECKOUT PRO */}
          {step === 'mp_checkout' && createdOrder && (
            <div className="space-y-4 py-4">
              <div className="rounded-2xl border border-sky-200 bg-sky-50 p-5 text-center dark:border-sky-900 dark:bg-sky-950/40">
                <p className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                  Mercado Pago · Prueba sin cobro real
                </p>
                <p className="mt-2 text-2xl font-extrabold text-neutral-900 dark:text-white">
                  {formatArs(createdOrder.totalArs)}
                </p>
                <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                  Cuenta destino: {tenant.mercadoPagoAccountLabel ?? tenant.name} · Pedido #{createdOrder.orderNumber}
                </p>
                <p className="mt-3 text-xs text-neutral-600 dark:text-neutral-400">
                  En tu heladería real, el cobro entra directo a tu cuenta y el pedido se acepta automáticamente apenas Mercado Pago confirma el pago.
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={mpProcessing}
                  onClick={() => handleSimulateMercadoPago('approved')}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-5 w-5" />
                  Simular pago aprobado (pasa a Aceptado)
                </button>
                <button
                  type="button"
                  disabled={mpProcessing}
                  onClick={() => handleSimulateMercadoPago('rejected')}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 text-sm font-bold text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                >
                  <XCircle className="h-5 w-5" />
                  Simular pago rechazado (queda en Recibido)
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: DONE */}
          {step === 'done' && createdOrder && (
            <div className="space-y-4 py-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  Pedido #{createdOrder.orderNumber}
                </p>
                <h3 className="mt-1 text-xl font-bold">
                  {createdOrder.paymentStatus === 'rejected'
                    ? 'Pedido recibido (pago rechazado)'
                    : '¡Gracias por tu pedido!'}
                </h3>
                <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                  Demora estimada: {tenant.estimatedDelayMinutes} min · Total:{' '}
                  <strong>{formatArs(createdOrder.totalArs)}</strong>
                </p>
              </div>

              {waLinkUrl && (
                <a
                  href={waLinkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-5 w-5" />
                  Enviar detalle al WhatsApp de {tenant.name}
                </a>
              )}

              <Link
                href={`/h/${tenant.slug}/mi-pedido?order=${encodeURIComponent(createdOrder.orderNumber)}`}
                onClick={handleResetAndClose}
                className="flex min-h-[48px] w-full items-center justify-center rounded-xl px-4 text-sm font-bold text-white"
                style={{ backgroundColor: brand }}
              >
                Seguir mi pedido en vivo
              </Link>
            </div>
          )}
        </div>

        {/* Footer */}
        {(step === 'cart' || step === 'checkout') && cart.items.length > 0 && (
          <div className="border-t border-neutral-200 px-5 py-4 dark:border-neutral-800">
            <div className="mb-3 space-y-1 text-sm">
              <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                <span>Subtotal</span>
                <span>{formatArs(subtotal)}</span>
              </div>
              {step === 'checkout' && deliveryType === 'delivery' && (
                <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                  <span>Envío ({selectedZone?.name ?? 'Delivery'})</span>
                  <span>{formatArs(deliveryFee)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-extrabold">
                <span>Total estimado</span>
                <span>{formatArs(step === 'checkout' ? estimatedTotal : subtotal)}</span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                disabled={!storeOpen}
                onClick={() => setStep('checkout')}
                className="flex min-h-[48px] w-full items-center justify-center rounded-xl px-4 text-sm font-bold text-white transition hover:opacity-95 disabled:opacity-40"
                style={{ backgroundColor: brand }}
              >
                Continuar con el pedido
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="flex min-h-[48px] items-center justify-center rounded-xl border border-neutral-300 px-4 text-sm font-semibold dark:border-neutral-700"
                >
                  Volver
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={!storeOpen || submitting}
                  className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl px-4 text-sm font-bold text-white transition hover:opacity-95 disabled:opacity-40"
                  style={{ backgroundColor: brand }}
                >
                  {submitting
                    ? 'Procesando...'
                    : paymentMethod === 'mercadopago'
                      ? 'Ir a Mercado Pago'
                      : 'Confirmar pedido'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
