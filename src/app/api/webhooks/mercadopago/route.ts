import { NextResponse } from 'next/server';
import { z } from 'zod';

const mpWebhookSchema = z.object({
  type: z.string().optional(),
  action: z.string().optional(),
  data: z
    .object({
      id: z.union([z.string(), z.number()]),
    })
    .optional(),
});

/**
 * Webhook servidor de Mercado Pago Checkout Pro.
 * En producción:
 * 1. Verifica la firma x-signature usando MERCADOPAGO_WEBHOOK_SECRET.
 * 2. Consulta GET https://api.mercadopago.com/v1/payments/{id} con el access token del tenant.
 * 3. Valida que transaction_amount coincida con order.total_ars en base de datos.
 * 4. Solo si status === 'approved', ejecuta ConfirmPaymentUseCase para pasar el pedido a 'aceptado'.
 */
export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = mpWebhookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Payload de webhook inválido.' }, { status: 400 });
    }

    if (process.env.DATA_SOURCE !== 'supabase') {
      return NextResponse.json({
        ok: true,
        mode: 'mock',
        message: 'Webhook recibido en modo mock. En producción valida firma y consulta API de MP.',
      });
    }

    return NextResponse.json(
      { ok: false, error: 'Activar credenciales de Mercado Pago del tenant antes de usar en producción.' },
      { status: 501 },
    );
  } catch {
    return NextResponse.json({ error: 'Error procesando webhook.' }, { status: 400 });
  }
}
