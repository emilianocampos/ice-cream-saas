'use client';

import { Bot, Check, Lock, RotateCcw, Send, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { getContainer } from '@/application/container';
import type { AssistantActionLog } from '@/domain/assistant/entities';
import { can } from '@/domain/plans/service';
import type { Tenant, TenantUser } from '@/domain/tenants/entities';

interface AiAssistantTabProps {
  tenant: Tenant;
  user: TenantUser;
  logs: AssistantActionLog[];
  onRefresh: () => Promise<void>;
}

const EXAMPLE_PROMPTS = [
  'quiero todos los precios',
  'cambiá el precio de 1 kg a 15000',
  'sacá pistacho',
  'eliminá frutilla y limón',
];

export function AiAssistantTab({ tenant, user, logs, onRefresh }: AiAssistantTabProps) {
  const brand = tenant.branding.primaryColor || '#73103a';
  const hasFeature = can(tenant, 'ai_assistant');
  const isOwner = user.role === 'dueno' || user.role === 'superadmin';

  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [lastReply, setLastReply] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sendPrompt = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    try {
      const res = await getContainer().useCases.assistant.handlePrompt(
        tenant.id,
        user.id,
        user.role,
        trimmed,
      );
      setLastReply(res.reply);
      setPrompt('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al ejecutar la orden.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async (logId: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await getContainer().useCases.assistant.confirmPendingAction(
        tenant.id,
        user.role,
        logId,
      );
      setLastReply(res.reply);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo confirmar.');
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async (logId: string) => {
    setBusy(true);
    setError(null);
    try {
      await getContainer().useCases.assistant.undoAction(tenant.id, user.role, logId);
      setLastReply('Acción deshecha correctamente.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo deshacer.');
    } finally {
      setBusy(false);
    }
  };

  if (!hasFeature) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
        <div className="flex items-center gap-2 font-bold">
          <Lock className="h-5 w-5" /> ASISTENTE IA disponible en el Plan Premium
        </div>
        <p className="mt-1 text-xs">
          Actualizá tu plan para cambiar precios, pausar o borrar gustos escribiendo en lenguaje cotidiano, con historial y botón para deshacer.
        </p>
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-sm text-neutral-600 dark:border-neutral-800 dark:bg-[#1c1c21] dark:text-neutral-300">
        Solo el <strong>Dueño</strong> puede dar órdenes al ASISTENTE IA.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5" style={{ color: brand }} />
          <h2 className="text-sm font-extrabold tracking-wider uppercase">
            ASISTENTE IA
          </h2>
        </div>
        <p className="mt-1 text-xs text-neutral-500">
          Escribí lo que necesitás cambiar en tu carta y se actualiza al instante. Antes de borrar gustos te pide confirmación, y siempre podés deshacer.
        </p>

        {/* Sugerencias rápidas */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {EXAMPLE_PROMPTS.map((ex) => (
            <button
              key={ex}
              type="button"
              disabled={busy}
              onClick={() => void sendPrompt(ex)}
              className="flex min-h-[36px] items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-3 text-xs font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:bg-neutral-800"
            >
              <Sparkles className="h-3 w-3" style={{ color: brand }} /> {ex}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendPrompt(prompt);
          }}
          className="mt-4 flex gap-2"
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder='Escribí una orden, ej: "cambiá el precio de 1 kg a 15000"...'
            className="min-h-[48px] flex-1 rounded-xl border border-neutral-300 bg-white px-3.5 text-sm dark:border-neutral-700 dark:bg-[#121215]"
          />
          <button
            type="submit"
            disabled={busy}
            className="flex min-h-[48px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white disabled:opacity-50"
            style={{ backgroundColor: brand }}
          >
            <Send className="h-4 w-4" /> Ejecutar
          </button>
        </form>

        {error && (
          <div className="mt-3 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {error}
          </div>
        )}

        {lastReply && (
          <div className="mt-3 whitespace-pre-line rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 text-xs dark:border-neutral-800 dark:bg-neutral-900">
            {lastReply}
          </div>
        )}
      </section>

      {/* Historial y acciones con Deshacer / Confirmar */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <h3 className="text-xs font-extrabold tracking-wider uppercase text-neutral-500">
          Historial de órdenes ({logs.length})
        </h3>
        {logs.length === 0 ? (
          <p className="mt-3 text-xs text-neutral-400">Todavía no ejecutaste órdenes con el asistente.</p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {logs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 p-3.5 text-xs dark:border-neutral-800"
              >
                <div className="max-w-xl">
                  <p className="font-bold">&ldquo;{log.prompt}&rdquo;</p>
                  <p className="mt-0.5 whitespace-pre-line text-neutral-600 dark:text-neutral-400">
                    {log.summary}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {log.requiresConfirmation && !log.executed && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleConfirm(log.id)}
                      className="flex min-h-[40px] items-center gap-1 rounded-xl bg-red-600 px-3 font-bold text-white"
                    >
                      <Check className="h-4 w-4" /> Confirmar acción
                    </button>
                  )}
                  {log.executed && log.undoSnapshot && !log.undone && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleUndo(log.id)}
                      className="flex min-h-[40px] items-center gap-1 rounded-xl border border-neutral-300 px-3 font-bold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Deshacer
                    </button>
                  )}
                  {log.undone && (
                    <span className="rounded-full bg-neutral-200 px-2.5 py-1 text-[11px] font-bold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
                      Deshecha
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
