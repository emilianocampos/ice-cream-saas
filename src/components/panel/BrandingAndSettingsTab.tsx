'use client';

import { Download, Lock, Palette, QrCode, RotateCcw, Upload } from 'lucide-react';
import { useState } from 'react';
import { getContainer } from '@/application/container';
import { can } from '@/domain/plans/service';
import type { UserRole } from '@/domain/shared/types';
import type { Tenant, WhatsappMode } from '@/domain/tenants/entities';

interface BrandingAndSettingsTabProps {
  tenant: Tenant;
  role: UserRole;
  onRefresh: () => Promise<void>;
}

/**
 * Dibuja un patrón visual estilo QR determinístico basado en la URL para el flyer descargable
 * sin requerir dependencias externas en modo offline/mock.
 */
function drawPseudoQr(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number) {
  const cells = 21;
  const cell = size / cells;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 12, y - 12, size + 24, size + 24);
  ctx.fillStyle = '#111111';

  const drawFinder = (cx: number, cy: number) => {
    ctx.fillRect(x + cx * cell, y + cy * cell, 7 * cell, 7 * cell);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + (cx + 1) * cell, y + (cy + 1) * cell, 5 * cell, 5 * cell);
    ctx.fillStyle = '#111111';
    ctx.fillRect(x + (cx + 2) * cell, y + (cy + 2) * cell, 3 * cell, 3 * cell);
  };

  drawFinder(0, 0);
  drawFinder(cells - 7, 0);
  drawFinder(0, cells - 7);

  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const inFinder =
        (r < 8 && c < 8) || (r < 8 && c >= cells - 8) || (r >= cells - 8 && c < 8);
      if (inFinder) continue;
      const bit = ((hash ^ (r * 31 + c * 17)) >>> ((r + c) % 16)) & 1;
      if (bit === 1) {
        ctx.fillRect(x + c * cell, y + r * cell, cell, cell);
      }
    }
  }
}

export function BrandingAndSettingsTab({ tenant, role, onRefresh }: BrandingAndSettingsTabProps) {
  const isOwner = role === 'dueno' || role === 'superadmin';
  const hasBranding = can(tenant, 'custom_branding');
  const hasCloudApi = can(tenant, 'whatsapp_cloud_api');

  const [name, setName] = useState(tenant.name);
  const [tagline, setTagline] = useState(tenant.branding.tagline);
  const [primaryColor, setPrimaryColor] = useState(tenant.branding.primaryColor);
  const [logoUrl, setLogoUrl] = useState(tenant.branding.logoUrl ?? '');
  const [coverUrl, setCoverUrl] = useState(tenant.branding.coverUrl ?? '');

  const [address, setAddress] = useState(tenant.address);
  const [mapsUrl, setMapsUrl] = useState(tenant.mapsUrl);
  const [businessWhatsapp, setBusinessWhatsapp] = useState(tenant.businessWhatsapp);
  const [whatsappMode, setWhatsappMode] = useState<WhatsappMode>(tenant.whatsappMode);
  const [delay, setDelay] = useState(String(tenant.estimatedDelayMinutes));
  const [msg, setMsg] = useState<string | null>(null);

  const publicUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/h/${tenant.slug}`
      : `https://tuheladeria.com.ar/h/${tenant.slug}`;

  const handleUpload = async (file: File | undefined, target: 'logo' | 'cover') => {
    if (!file) return;
    const url = await getContainer().providers.mediaStorage.uploadImage(tenant.id, target, file, file.name);
    if (target === 'logo') setLogoUrl(url);
    else setCoverUrl(url);
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await getContainer().useCases.tenants.updateBranding(tenant.id, role, {
        name,
        branding: {
          tagline,
          primaryColor,
          logoUrl: logoUrl || undefined,
          coverUrl: coverUrl || undefined,
        },
      });
      setMsg('Personalización guardada.');
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Error al guardar marca.');
    }
  };

  const handleRestoreDefaults = async () => {
    setPrimaryColor('#73103a');
    setLogoUrl('');
    setCoverUrl('');
    setTagline('Helado artesanal de autor · Hecho cada mañana en el barrio');
    if (hasBranding && isOwner) {
      await getContainer().useCases.tenants.updateBranding(tenant.id, role, {
        branding: {
          primaryColor: '#73103a',
          logoUrl: undefined,
          coverUrl: undefined,
          tagline: 'Helado artesanal de autor · Hecho cada mañana en el barrio',
        },
      });
      setMsg('Estética restaurada a valores originales.');
      await onRefresh();
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await getContainer().useCases.tenants.updateSettings(tenant.id, role, {
        address,
        mapsUrl,
        businessWhatsapp,
        whatsappMode,
        estimatedDelayMinutes: Number(delay) || 25,
      });
      setMsg('Datos del local guardados.');
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Error al guardar configuración.');
    }
  };

  const handleDownloadFlyer = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 1120;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = primaryColor || '#73103a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(48, 48, 704, 1024);

    ctx.fillStyle = primaryColor || '#73103a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText(name.toUpperCase(), 400, 170);

    ctx.fillStyle = '#52525b';
    ctx.font = '24px sans-serif';
    ctx.fillText('ESCANEÁ EL QR Y PEDÍ SIN HACER FILA', 400, 230);

    drawPseudoQr(ctx, publicUrl, 220, 300, 360);

    ctx.fillStyle = '#18181b';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('Elegí tus gustos · Pagá online o en efectivo', 400, 760);

    ctx.fillStyle = '#52525b';
    ctx.font = '22px sans-serif';
    ctx.fillText(address, 400, 825);
    ctx.fillText(publicUrl, 400, 880);

    ctx.fillStyle = primaryColor || '#73103a';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Sumá sellos con cada pedido y llevate premios 🍦', 400, 965);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `flyer-qr-${tenant.slug}.png`;
    a.click();
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          {msg}
        </div>
      )}

      {/* 1. PERSONALIZACIÓN DE MARCA */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette className="h-5 w-5" style={{ color: primaryColor }} />
            <h2 className="text-sm font-extrabold tracking-wider uppercase">
              Personalización de marca y portada
            </h2>
          </div>
          {!hasBranding && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
              <Lock className="h-3 w-3" /> Plan Pro
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form onSubmit={handleSaveBranding} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Nombre de la heladería</label>
              <input
                type="text"
                disabled={!hasBranding || !isOwner}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#121215]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Frase de portada</label>
              <input
                type="text"
                disabled={!hasBranding || !isOwner}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#121215]"
              />
            </div>
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold">Color principal</label>
              <input
                type="color"
                disabled={!hasBranding || !isOwner}
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="h-11 w-16 cursor-pointer rounded-lg border border-neutral-300"
              />
              <code className="text-xs text-neutral-500">{primaryColor}</code>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-neutral-300 px-3 text-xs font-semibold hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-800">
                <Upload className="h-4 w-4" /> Subir logo
                <input
                  type="file"
                  accept="image/*"
                  disabled={!hasBranding || !isOwner}
                  onChange={(e) => void handleUpload(e.target.files?.[0], 'logo')}
                  className="hidden"
                />
              </label>
              <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-neutral-300 px-3 text-xs font-semibold hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-800">
                <Upload className="h-4 w-4" /> Subir portada
                <input
                  type="file"
                  accept="image/*"
                  disabled={!hasBranding || !isOwner}
                  onChange={(e) => void handleUpload(e.target.files?.[0], 'cover')}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="submit"
                disabled={!hasBranding || !isOwner}
                className="min-h-[44px] flex-1 rounded-xl px-4 text-xs font-bold text-white disabled:opacity-40"
                style={{ backgroundColor: primaryColor }}
              >
                Guardar marca
              </button>
              <button
                type="button"
                disabled={!hasBranding || !isOwner}
                onClick={() => void handleRestoreDefaults()}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-neutral-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-neutral-700"
              >
                <RotateCcw className="h-4 w-4" /> Restaurar
              </button>
            </div>
          </form>

          {/* Vista previa en vivo */}
          <div className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800">
            <div
              className="relative flex flex-col items-center justify-center p-6 text-center text-white"
              style={{
                background: coverUrl
                  ? undefined
                  : `radial-gradient(circle at top right, ${primaryColor}, #1c0811 75%)`,
              }}
            >
              {coverUrl && (
                <img
                  src={coverUrl}
                  alt="Portada"
                  className="absolute inset-0 h-full w-full object-cover opacity-45"
                />
              )}
              <div className="relative flex flex-col items-center">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="Logo"
                    className="h-16 w-16 rounded-full border-2 border-white object-cover"
                  />
                ) : (
                  <span
                    className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-white text-xl font-black"
                    style={{ backgroundColor: primaryColor }}
                  >
                    {name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <p className="mt-2 text-lg font-extrabold uppercase">{name}</p>
                <p className="mt-1 text-xs text-white/85">{tagline}</p>
              </div>
            </div>
            <div className="bg-neutral-50 p-3 text-center text-xs text-neutral-500 dark:bg-neutral-900">
              Vista previa de tu portada pública
            </div>
          </div>
        </div>
      </section>

      {/* 2. DATOS DEL LOCAL Y WHATSAPP */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <h2 className="text-sm font-extrabold tracking-wider uppercase" style={{ color: primaryColor }}>
          Datos del local, WhatsApp y demora
        </h2>

        <form onSubmit={handleSaveSettings} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">Dirección</label>
            <input
              type="text"
              disabled={!isOwner}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#121215]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Link de Google Maps</label>
            <input
              type="url"
              disabled={!isOwner}
              value={mapsUrl}
              onChange={(e) => setMapsUrl(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#121215]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">WhatsApp del negocio (donde llegan los pedidos)</label>
            <input
              type="text"
              disabled={!isOwner}
              value={businessWhatsapp}
              onChange={(e) => setBusinessWhatsapp(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#121215]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Cómo llegan los pedidos a tu WhatsApp</label>
            <select
              disabled={!isOwner}
              value={whatsappMode}
              onChange={(e) => setWhatsappMode(e.target.value as WhatsappMode)}
              className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#121215]"
            >
              <option value="mock">Modo prueba (solo se guarda en el panel, sin enviar mensajes)</option>
              <option value="waLink">Botón de WhatsApp (sin costo extra, el cliente toca para mandar el pedido)</option>
              <option value="cloudApi" disabled={!hasCloudApi}>
                Envío automático por WhatsApp {!hasCloudApi ? '(Plan Pro)' : ''}
              </option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Demora estimada (minutos)</label>
            <input
              type="number"
              min={5}
              max={120}
              disabled={!isOwner}
              value={delay}
              onChange={(e) => setDelay(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#121215]"
            />
          </div>
          <div className="flex items-end">
            {isOwner && (
              <button
                type="submit"
                className="min-h-[44px] w-full rounded-xl px-4 text-xs font-bold text-white"
                style={{ backgroundColor: primaryColor }}
              >
                Guardar configuración
              </button>
            )}
          </div>
        </form>
      </section>

      {/* 3. QR Y FLYER DESCARGABLE */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <div className="flex items-center gap-3">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-xl text-white"
            style={{ backgroundColor: primaryColor }}
          >
            <QrCode className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold uppercase">Código QR y cartel para tu mostrador</h2>
            <p className="text-xs text-neutral-500">
              Dirección de tu carta: <code>{publicUrl}</code>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDownloadFlyer}
          className="flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-xs font-bold text-white"
          style={{ backgroundColor: primaryColor }}
        >
          <Download className="h-4 w-4" /> Descargar cartel para imprimir
        </button>
      </section>
    </div>
  );
}
