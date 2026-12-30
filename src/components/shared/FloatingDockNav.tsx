'use client';

import Link from 'next/link';
import type { ComponentType } from 'react';

export interface DockNavItem {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  href?: string;
  onClick?: () => void;
  active?: boolean;
  badge?: number | string;
}

export interface DockPrimaryAction {
  label: string;
  icon: ComponentType<{ className?: string }>;
  onClick: () => void;
  badge?: number | string;
  dataTour?: string;
}

interface FloatingDockNavProps {
  items: DockNavItem[];
  primaryAction?: DockPrimaryAction;
  brandColor: string;
  className?: string;
}

/**
 * Barra de navegación inferior flotante estilo cápsula (dock) inspirada en la referencia visual:
 * ítems circulares con el activo relleno en color de marca y botón circular oscuro principal a la derecha.
 */
export function FloatingDockNav({
  items,
  primaryAction,
  brandColor,
  className = '',
}: FloatingDockNavProps) {
  const PrimaryIcon = primaryAction?.icon;

  return (
    <div
      className={`pointer-events-none fixed right-0 bottom-4 left-0 z-30 flex justify-center px-4 ${className}`}
    >
      <nav
        aria-label="Navegación principal"
        className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/80 bg-white/90 p-1.5 shadow-[0_12px_40px_rgba(15,23,42,0.14)] backdrop-blur-xl dark:border-neutral-700/80 dark:bg-[#1c1c21]/92 dark:shadow-[0_12px_40px_rgba(0,0,0,0.5)]"
      >
        {items.map((item) => {
          const Icon = item.icon;
          const commonClasses = `relative flex h-12 w-12 items-center justify-center rounded-full transition-all duration-200 active:scale-95 ${
            item.active
              ? 'text-white shadow-md'
              : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white'
          }`;

          const content = (
            <>
              <Icon className="h-5 w-5" />
              {item.badge !== undefined && item.badge !== 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold text-white ring-2 ring-white dark:ring-[#1c1c21]">
                  {item.badge}
                </span>
              )}
            </>
          );

          if (item.href) {
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-label={item.label}
                title={item.label}
                className={commonClasses}
                style={item.active ? { backgroundColor: brandColor } : undefined}
              >
                {content}
              </Link>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-label={item.label}
              title={item.label}
              className={commonClasses}
              style={item.active ? { backgroundColor: brandColor } : undefined}
            >
              {content}
            </button>
          );
        })}

        {primaryAction && PrimaryIcon && (
          <button
            type="button"
            data-tour={primaryAction.dataTour}
            onClick={primaryAction.onClick}
            aria-label={primaryAction.label}
            title={primaryAction.label}
            className="relative ml-1 flex h-12 w-12 items-center justify-center rounded-full bg-neutral-900 text-white shadow-lg transition-all duration-200 hover:scale-105 active:scale-95 dark:bg-white dark:text-neutral-900"
          >
            <PrimaryIcon className="h-5 w-5" />
            {primaryAction.badge !== undefined && primaryAction.badge !== 0 && (
              <span
                className="animate-pop-in absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-extrabold text-white ring-2 ring-white dark:ring-[#1c1c21]"
                style={{ backgroundColor: brandColor }}
              >
                {primaryAction.badge}
              </span>
            )}
          </button>
        )}
      </nav>
    </div>
  );
}
