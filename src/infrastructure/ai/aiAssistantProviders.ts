import type { AssistantPlannedAction } from '@/domain/assistant/entities';
import type { AiAssistantProvider, AssistantContextData } from '@/domain/assistant/ports';
import { formatArs } from '@/domain/shared/types';

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Implementación mock basada en reglas (sin API externa) que interpreta órdenes
 * habituales del dueño en español de Argentina.
 */
export class MockAiAssistantProvider implements AiAssistantProvider {
  readonly mode = 'mock' as const;

  async planAction(prompt: string, context: AssistantContextData): Promise<AssistantPlannedAction> {
    const norm = normalize(prompt);

    // 1. Listar precios
    if (
      norm.includes('todos los precios') ||
      norm.includes('lista de precios') ||
      norm.includes('ver precios') ||
      norm === 'precios'
    ) {
      return {
        tool: 'list_prices',
        args: {},
        requiresConfirmation: false,
        message: 'Listando precios actuales de los formatos.',
      };
    }

    // 2. Cambiar precio de un formato (ej: "cambiá el precio de 1 kg a 15000")
    if (norm.includes('precio') || norm.includes('cambia') || norm.includes('subi') || norm.includes('pone')) {
      const priceMatch = norm.match(/(\d[\d.,]{2,})/);
      const matchedFormat = context.formats.find((f) => {
        const fname = normalize(f.name);
        if (norm.includes(fname)) return true;
        if (fname.includes('½') && (norm.includes('medio') || norm.includes('1/2') || norm.includes('500'))) return true;
        if (fname.includes('¼') && (norm.includes('cuarto') || norm.includes('1/4') || norm.includes('250'))) return true;
        if (fname.includes('1 kg') && (norm.includes('1kg') || norm.includes('kilo'))) return true;
        return false;
      });

      if (matchedFormat && priceMatch?.[1]) {
        const numeric = Number(priceMatch[1].replace(/\./g, '').replace(',', '.'));
        if (Number.isFinite(numeric) && numeric >= 0) {
          return {
            tool: 'update_format_price',
            args: { formatId: matchedFormat.id, priceArs: Math.round(numeric) },
            requiresConfirmation: false,
            message: `Actualizar precio de "${matchedFormat.name}" a ${formatArs(Math.round(numeric))}.`,
          };
        }
      }

      if (norm.includes('precio')) {
        return {
          tool: 'clarify',
          args: {},
          requiresConfirmation: false,
          message:
            'No entendí qué formato o precio querés cambiar. Probá con: "cambiá el precio de 1 kg a 15000" o "quiero todos los precios".',
        };
      }
    }

    // Buscar gustos mencionados en el texto
    const matchedFlavors = context.flavors.filter((f) => {
      const fname = normalize(f.name);
      if (norm.includes(fname)) return true;
      const firstWord = fname.split(' ')[0] ?? '';
      return firstWord.length >= 4 && norm.includes(firstWord);
    });

    // 3. Eliminar gustos (siempre pide confirmación)
    if (norm.includes('elimina') || norm.includes('borra')) {
      if (matchedFlavors.length === 0) {
        return {
          tool: 'clarify',
          args: {},
          requiresConfirmation: false,
          message: '¿Qué gustos querés eliminar? Escribí el nombre exacto, por ejemplo: "eliminá frutilla y chocolate".',
        };
      }
      return {
        tool: 'delete_flavors',
        args: { flavorIds: matchedFlavors.map((f) => f.id) },
        requiresConfirmation: true,
        message: `¿Confirmás que querés eliminar ${matchedFlavors.length} gusto(s): ${matchedFlavors.map((f) => f.name).join(', ')}?`,
      };
    }

    // 4. Pausar / sacar stock
    if (norm.includes('saca') || norm.includes('pausa') || norm.includes('sin stock') || norm.includes('desactiva')) {
      if (matchedFlavors.length === 0) {
        return {
          tool: 'clarify',
          args: {},
          requiresConfirmation: false,
          message: '¿Qué gustos querés dejar sin stock? Indicá los nombres.',
        };
      }
      return {
        tool: 'set_flavors_stock',
        args: { flavorIds: matchedFlavors.map((f) => f.id), inStock: false },
        requiresConfirmation: matchedFlavors.length >= 3,
        message:
          matchedFlavors.length >= 3
            ? `¿Confirmás pausar ${matchedFlavors.length} gustos (${matchedFlavors.map((f) => f.name).join(', ')})?`
            : `Pausar stock de: ${matchedFlavors.map((f) => f.name).join(', ')}.`,
      };
    }

    // 5. Activar / reponer stock
    if (norm.includes('activa') || norm.includes('repone') || norm.includes('volvio') || norm.includes('habilita')) {
      if (matchedFlavors.length === 0) {
        return {
          tool: 'clarify',
          args: {},
          requiresConfirmation: false,
          message: '¿Qué gustos querés volver a activar en stock?',
        };
      }
      return {
        tool: 'set_flavors_stock',
        args: { flavorIds: matchedFlavors.map((f) => f.id), inStock: true },
        requiresConfirmation: matchedFlavors.length >= 3,
        message: `Activar stock de: ${matchedFlavors.map((f) => f.name).join(', ')}.`,
      };
    }

    return {
      tool: 'clarify',
      args: {},
      requiresConfirmation: false,
      message:
        'No estoy seguro de qué querés hacer. Podés probar con: "quiero todos los precios", "cambiá el precio de 1 kg a 15000", "sacá pistacho" o "eliminá frutilla y chocolate".',
    };
  }
}

/**
 * Implementación preparada para modelo real en el servidor (/api/assistant) con tool-calling validado con Zod.
 */
export class ServerAiAssistantProvider implements AiAssistantProvider {
  readonly mode = 'server_llm' as const;

  async planAction(prompt: string, context: AssistantContextData): Promise<AssistantPlannedAction> {
    const res = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, context }),
    });
    if (!res.ok) {
      throw new Error('No se pudo conectar con el asistente IA del servidor.');
    }
    return (await res.json()) as AssistantPlannedAction;
  }
}
