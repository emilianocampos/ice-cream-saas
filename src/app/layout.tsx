import type { Metadata } from 'next';
import { ThemeProvider } from '@/components/shared/ThemeProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'HeladoFlow — Carta digital y pedidos para tu heladería',
  description:
    'Carta digital con QR, pedidos por WhatsApp, cobros con Mercado Pago y premios por sellos para heladerías.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" suppressHydrationWarning>
      <body className="min-h-screen bg-[#f6f6f7] text-neutral-900 antialiased transition-colors dark:bg-[#121215] dark:text-neutral-100">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
