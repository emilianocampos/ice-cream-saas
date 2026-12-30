import { NextResponse } from 'next/server';

/**
 * Verificación de webhook de WhatsApp Business Cloud API (Meta).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token && token === process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN) {
    return new NextResponse(challenge ?? '', { status: 200 });
  }

  return NextResponse.json({ error: 'Token de verificación inválido.' }, { status: 403 });
}

/**
 * Recepción de eventos de WhatsApp Cloud API (estados de entrega y respuestas como "BAJA" para opt-out).
 */
export async function POST(request: Request) {
  try {
    await request.json();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Payload inválido.' }, { status: 400 });
  }
}
