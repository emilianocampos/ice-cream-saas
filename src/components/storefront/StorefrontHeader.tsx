'use client';

import { Moon, Sun, User } from 'lucide-react';
import Link from 'next/link';
import { useTheme } from '@/components/shared/ThemeProvider';
import type { CustomerAuthSession, Tenant } from '@/domain/tenants/entities';

interface StorefrontHeaderProps {
  tenant: Tenant;
  activeTab: 'carta' | 'mi-pedido' | 'sellos';
  customerSession: CustomerAuthSession | null;
  onLoginGoogle: () => void;
  onLogoutGoogle: () => void;
}

/**
 * Barra superior minimalista estilo app nativa: logo + nombre a la izquierda,
 * botones circulares translúcidos a la derecha. La navegación principal vive en el FloatingDockNav inferior.
 */
export function StorefrontHeader({
  tenant,
  customerSession,
  onLoginGoogle,
  onLogoutGoogle,
}: StorefrontHeaderProps) {
  const { dark, toggleDark } = useTheme();
  const brand = tenant.branding.primaryColor || '#73103a';

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200/60 bg-white/80 backdrop-blur-xl dark:border-neutral-800/80 dark:bg-[#16171d]/85">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-2.5">
        <Link href={`/h/${tenant.slug}`} className="flex min-h-[44px] items-center gap-2.5">
          {tenant.branding.logoUrl ? (
            <img
              src={tenant.branding.logoUrl}
              alt={tenant.name}
              className="h-9 w-9 rounded-full border border-white object-cover shadow-xs"
            />
          ) : (
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-white shadow-xs"
              style={{ backgroundColor: brand }}
            >
              {tenant.name.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div className="leading-tight">
            <span className="block text-sm font-extrabold tracking-wide uppercase text-neutral-900 dark:text-white">
              {tenant.name}
            </span>
            {tenant.isDemo && (
              <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                Modo prueba
              </span>
            )}
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleDark}
            aria-label="Cambiar modo oscuro"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-200/80 bg-white/80 text-neutral-700 shadow-2xs transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-[#1c1c21] dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {customerSession ? (
            <button
              type="button"
              onClick={onLogoutGoogle}
              title="Cerrar sesión"
              className="flex min-h-[44px] items-center gap-2 rounded-full border border-neutral-200/80 bg-white/80 py-1 pr-3 pl-1.5 text-xs font-semibold text-neutral-700 shadow-2xs hover:bg-neutral-100 dark:border-neutral-700 dark:bg-[#1c1c21] dark:text-neutral-200"
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold text-white"
                style={{ backgroundColor: brand }}
              >
                {customerSession.avatarInitials}
              </span>
              <span className="hidden max-w-[90px] truncate sm:inline">
                {customerSession.name.split(' ')[0]}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onLoginGoogle}
              className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-neutral-200/80 bg-white/80 px-3.5 text-xs font-bold text-neutral-800 shadow-2xs hover:bg-neutral-100 dark:border-neutral-700 dark:bg-[#1c1c21] dark:text-neutral-100"
            >
              <User className="h-4 w-4" />
              <span className="hidden sm:inline">Ingresar</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
