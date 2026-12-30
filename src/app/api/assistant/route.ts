import { NextResponse } from 'next/server';
import { z } from 'zod';
import { MockAiAssistantProvider } from '@/infrastructure/ai/aiAssistantProviders';

const assistantRequestSchema = z.object({
  prompt: z.string().trim().min(1).max(400),
  context: z.object({
    formats: z.array(z.any()),
    flavors: z.array(z.any()),
  }),
});

/**
 * Endpoint servidor del Asistente IA.
 * En modo mock usa MockAiAssistantProvider; en producción se conecta a un LLM real
 * (con OPENAI_API_KEY o GEMINI_API_KEY solo en servidor) restringido a tool-calling tipado con Zod.
 */
export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = assistantRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Solicitud inválida para el asistente.' }, { status: 400 });
    }

    const provider = new MockAiAssistantProvider();
    const planned = await provider.planAction(parsed.data.prompt, parsed.data.context);
    return NextResponse.json(planned);
  } catch {
    return NextResponse.json({ error: 'Error interno del asistente.' }, { status: 500 });
  }
}
