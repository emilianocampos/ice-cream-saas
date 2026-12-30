'use client';

import { IceCreamCone, LogIn, UserCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { getContainer } from '@/application/container';

const TEST_ACCOUNTS = [
  { email: 'dueno@polosur.com.ar', label: 'Martín — Dueño (control total y asistente por chat)' },
  { email: 'heladero@polosur.com.ar', label: 'Sofía — Mostrador (pedidos y stock)' },
  { email: 'admin@heladeriassaas.com.ar', label: 'Administrador general (prueba)' },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('dueno@polosur.com.ar');
  const [password, setPassword] = useState('demo1234');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await getContainer().providers.auth.login(email, password);
      router.push('/panel');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f6f7] p-4 dark:bg-[#121215]">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-[#1c1c21]">
        <div className="flex flex-col items-center text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#73103a] text-white">
            <IceCreamCone className="h-6 w-6" />
          </span>
          <h1 className="mt-3 text-xl font-extrabold">Acceso para heladerías</h1>
          <p className="mt-1 text-xs text-neutral-500">
            Ingresá con tu cuenta o probá gratis con los accesos de demostración.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">Correo electrónico</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#121215]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Contraseña</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm dark:border-neutral-700 dark:bg-[#121215]"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#73103a] px-4 text-sm font-bold text-white hover:opacity-95 disabled:opacity-50"
          >
            <LogIn className="h-4 w-4" />
            {busy ? 'Ingresando...' : 'Ingresar al panel'}
          </button>
        </form>

        {/* Usuarios de prueba visibles */}
        <div className="mt-6 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            Usuarios de prueba (clave: demo1234)
          </p>
          <div className="mt-2 space-y-1.5">
            {TEST_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword('demo1234');
                }}
                className="flex min-h-[40px] w-full items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 text-left text-xs hover:bg-neutral-100 dark:border-neutral-700 dark:bg-[#1c1c21] dark:hover:bg-neutral-800"
              >
                <UserCheck className="h-4 w-4 shrink-0 text-[#73103a]" />
                <div className="min-w-0">
                  <p className="truncate font-bold">{acc.email}</p>
                  <p className="truncate text-[11px] text-neutral-500">{acc.label}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex justify-between text-xs text-neutral-500">
          <Link href="/" className="hover:underline">
            ← Volver al inicio
          </Link>
          <Link href="/demo" className="font-semibold text-[#73103a] hover:underline">
            Abrir demo guiada
          </Link>
        </div>
      </div>
    </div>
  );
}
