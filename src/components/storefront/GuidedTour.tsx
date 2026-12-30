'use client';

import { ChevronLeft, ChevronRight, HelpCircle, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface TourStep {
  selector: string;
  title: string;
  description: string;
  /** Callback opcional antes de enfocar este paso (ej: cambiar de pestaña en el panel) */
  onEnter?: () => void;
}

interface GuidedTourProps {
  open: boolean;
  steps: TourStep[];
  brandColor: string;
  onClose: () => void;
}

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findVisibleTarget(selector: string): HTMLElement | null {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return nodes[0] ?? null;
}

export function GuidedTour({ open, steps, brandColor, onClose }: GuidedTourProps) {
  const [mounted, setMounted] = useState(false);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<RectBox | null>(null);
  const [cardHeight, setCardHeight] = useState(210);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const currentStep = steps[index];

  const measure = useCallback(() => {
    if (!open || !currentStep) return;
    const el = findVisibleTarget(currentStep.selector);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      setRect(null);
      return;
    }
    const pad = 6;
    const vw = window.innerWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    const top = Math.max(8, Math.min(vh - 24, r.top - pad));
    const left = Math.max(8, r.left - pad);
    const width = Math.min(vw - left - 8, r.width + pad * 2);
    const height = Math.min(vh - top - 8, r.height + pad * 2);
    setRect({ top, left, width: Math.max(24, width), height: Math.max(24, height) });
  }, [open, currentStep]);

  useLayoutEffect(() => {
    if (cardRef.current) {
      setCardHeight(cardRef.current.offsetHeight);
    }
  }, [open, index, rect]);

  useEffect(() => {
    if (!open) {
      setIndex(0);
      return;
    }
    if (!currentStep) return;
    currentStep.onEnter?.();

    const scrollTimer = setTimeout(() => {
      const el = findVisibleTarget(currentStep.selector);
      if (el) {
        const r = el.getBoundingClientRect();
        const vh = window.visualViewport?.height ?? window.innerHeight;
        const alreadyVisible = r.top >= 72 && r.bottom <= vh - 96;
        if (!alreadyVisible) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
      measure();
    }, 60);

    // Re-medir tras completar el scroll suave en celular
    const t1 = setTimeout(measure, 220);
    const t2 = setTimeout(measure, 450);

    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    window.visualViewport?.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('scroll', measure);

    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      window.visualViewport?.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('scroll', measure);
    };
  }, [open, index, currentStep, measure]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!mounted || !open || !currentStep) return null;

  const isFirst = index === 0;
  const isLast = index === steps.length - 1;

  const vw = window.innerWidth;
  const vh = window.visualViewport?.height ?? window.innerHeight;
  const isMobile = vw < 640;
  const cardWidth = Math.min(340, vw - 24);
  const gap = 14;

  let cardTop = Math.max(12, Math.round((vh - cardHeight) / 2));
  let cardLeft = Math.max(12, Math.round((vw - cardWidth) / 2));

  if (rect) {
    const spaceBelow = vh - (rect.top + rect.height);
    const spaceAbove = rect.top;

    if (spaceBelow >= cardHeight + gap + 12) {
      cardTop = rect.top + rect.height + gap;
    } else if (spaceAbove >= cardHeight + gap + 12) {
      cardTop = rect.top - cardHeight - gap;
    } else {
      // Si el elemento ocupa casi toda la pantalla (ej. tablero en celular), anclamos la tarjeta abajo
      cardTop = Math.max(12, vh - cardHeight - 16);
    }

    if (!isMobile) {
      cardLeft = Math.min(
        Math.max(12, Math.round(rect.left + rect.width / 2 - cardWidth / 2)),
        vw - cardWidth - 12,
      );
    }
  }

  const overlay = (
    <div
      className="fixed inset-0 z-[100]"
      role="dialog"
      aria-modal="true"
      aria-label="Guía rápida paso a paso"
    >
      {/* Fondo clickeable para cerrar si se toca afuera */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Si no hay target visible, oscurecemos todo el fondo */}
      {!rect && <div className="pointer-events-none fixed inset-0 bg-black/65" />}

      {/* Spotlight real usando box-shadow gigante (siempre en portal directo a body -> coordenadas exactas) */}
      {rect && (
        <div
          className="pointer-events-none fixed rounded-2xl transition-all duration-300 ease-out"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.68)',
            outline: `3px solid ${brandColor}`,
            outlineOffset: '2px',
          }}
        />
      )}

      {/* Tarjeta explicativa */}
      <div
        ref={cardRef}
        key={index}
        onClick={(e) => e.stopPropagation()}
        className="animate-pop-in fixed z-[101] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-4 shadow-2xl transition-all duration-300 ease-out dark:border-neutral-700 dark:bg-[#1c1c21]"
        style={{
          top: cardTop,
          left: cardLeft,
          width: cardWidth,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <span
            className="inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-extrabold text-white"
            style={{ backgroundColor: brandColor }}
          >
            Paso {index + 1} de {steps.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar guía"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mt-2.5 text-base font-extrabold text-neutral-900 dark:text-white">
          {currentStep.title}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
          {currentStep.description}
        </p>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl px-2.5 text-xs font-semibold text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
          >
            Saltar guía
          </button>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
                className="flex min-h-[40px] items-center gap-1 rounded-xl border border-neutral-300 px-3 text-xs font-bold text-neutral-700 dark:border-neutral-700 dark:text-neutral-200"
              >
                <ChevronLeft className="h-4 w-4" /> Atrás
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) onClose();
                else setIndex((i) => i + 1);
              }}
              className="flex min-h-[40px] items-center gap-1 rounded-xl px-3.5 text-xs font-bold text-white shadow-xs hover:opacity-95"
              style={{ backgroundColor: brandColor }}
            >
              {isLast ? '¡Listo!' : 'Siguiente'}
              {!isLast && <ChevronRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(overlay, document.body);
}

export function TourTriggerButton({
  onClick,
  brandColor,
}: {
  onClick: () => void;
  brandColor: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white/25"
      style={{ borderColor: brandColor }}
    >
      <HelpCircle className="h-3.5 w-3.5" /> ¿Cómo pedir?
    </button>
  );
}
