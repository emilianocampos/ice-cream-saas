import {
  Award,
  BarChart3,
  Bot,
  Check,
  CreditCard,
  IceCreamCone,
  MessageCircle,
  QrCode,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { PLAN_ORDER, PLANS_CONFIG } from '@/domain/plans/config';
import { formatArs } from '@/domain/shared/types';

export default function LandingPage() {
  const whatsappContactUrl =
    'https://wa.me/5491155550100?text=' +
    encodeURIComponent('Hola! Quiero consultar por la plataforma de pedidos para mi heladería.');

  return (
    <div className="min-h-screen bg-[#f6f6f7] text-neutral-900 dark:bg-[#121215] dark:text-neutral-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/95 backdrop-blur dark:border-neutral-800 dark:bg-[#1c1c21]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex min-h-[44px] items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#73103a] text-white">
              <IceCreamCone className="h-5 w-5" />
            </span>
            <span className="text-base font-extrabold tracking-tight">HeladoFlow</span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-neutral-600 dark:text-neutral-300 md:flex">
            <a href="#beneficios" className="hover:text-[#73103a]">
              Beneficios
            </a>
            <a href="#como-funciona" className="hover:text-[#73103a]">
              Cómo funciona
            </a>
            <a href="#planes" className="hover:text-[#73103a]">
              Planes
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="flex min-h-[44px] items-center rounded-xl border border-neutral-300 px-3.5 text-xs font-bold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800 sm:text-sm"
            >
              Iniciar sesión
            </Link>
            <Link
              href="/demo"
              className="flex min-h-[44px] items-center rounded-xl bg-[#73103a] px-4 text-xs font-bold text-white shadow-xs hover:opacity-95 sm:text-sm"
            >
              Ver demo
            </Link>
          </div>
        </div>
      </header>

      {/* Hero + Mockups visuales */}
      <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:pt-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#73103a]/10 px-3 py-1 text-xs font-bold text-[#73103a] dark:bg-[#73103a]/30 dark:text-pink-200">
              <Sparkles className="h-3.5 w-3.5" /> Hecho para heladerías argentinas · Sin comisiones por pedido
            </span>
            <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-5xl">
              Tu carta QR, pedidos, sellos y WhatsApp en un solo lugar.
            </h1>
            <p className="mt-4 text-base text-neutral-600 dark:text-neutral-400">
              Recibí pedidos para retirar o con envío, cobrá directo en tu cuenta de Mercado Pago,
              controlá el stock de tus gustos al instante, premiá a tus clientes con sellos y cambiá
              precios escribiendo por chat.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/demo"
                className="flex min-h-[48px] items-center gap-2 rounded-xl bg-[#73103a] px-6 text-sm font-bold text-white shadow-sm hover:opacity-95"
              >
                Probar demo de Polo Sur
              </Link>
              <a
                href={whatsappContactUrl}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-neutral-300 bg-white px-5 text-sm font-bold text-neutral-800 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-[#1c1c21] dark:text-neutral-100"
              >
                <MessageCircle className="h-4 w-4 text-emerald-600" /> Hablar por WhatsApp
              </a>
            </div>
          </div>

          {/* Muestra visual: Mockup de celular + tarjeta de panel */}
          <div className="relative mx-auto flex w-full max-w-lg items-center justify-center gap-4">
            {/* Mockup celular (Carta) */}
            <div className="w-64 shrink-0 overflow-hidden rounded-[2rem] border-4 border-neutral-900 bg-white shadow-2xl dark:border-neutral-700 dark:bg-[#1c1c21]">
              <div className="bg-gradient-to-br from-[#73103a] to-[#2e0516] p-5 text-center text-white">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/80 bg-[#73103a] text-sm font-black">
                  PS
                </div>
                <p className="mt-2 text-sm font-extrabold uppercase">Polo Sur</p>
                <p className="text-[10px] text-white/80">Abierto · Demora 25 min</p>
              </div>
              <div className="space-y-2.5 p-3.5 text-left">
                <div className="flex gap-1.5 text-[10px] font-bold">
                  <span className="rounded-full bg-[#73103a] px-2.5 py-1 text-white">Todo (13)</span>
                  <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                    Dulce de leche
                  </span>
                </div>
                <div className="rounded-xl border border-[#73103a]/30 p-2.5">
                  <div className="flex justify-between text-xs font-extrabold">
                    <span>1 KG (4 GUSTOS)</span>
                    <span className="text-[#73103a]">$16.500</span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-neutral-500">
                    DDL Granizado · Pistacho · Chocolate 70%
                  </p>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-neutral-50 px-2.5 py-2 text-[11px] font-bold dark:bg-neutral-900">
                  <span>PISTACHO SICILIANO</span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#73103a] text-white">
                    ✓
                  </span>
                </div>
                <div className="rounded-xl bg-[#73103a] py-2 text-center text-xs font-bold text-white">
                  Pedir ahora · $16.500
                </div>
              </div>
            </div>

            {/* Mockup Panel (visible desde sm) */}
            <div className="hidden w-56 flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xl dark:border-neutral-800 dark:bg-[#1c1c21] sm:flex">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span>PANEL EN VIVO</span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-800">
                  Online
                </span>
              </div>
              <div className="rounded-xl bg-neutral-50 p-3 dark:bg-neutral-900">
                <p className="text-[10px] text-neutral-500">Ventas semana</p>
                <p className="text-lg font-black text-[#73103a]">$342.800</p>
                <p className="text-[10px] font-bold text-emerald-600">+24% vs. semana ant.</p>
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between rounded-lg border border-neutral-200 px-2.5 py-1.5 dark:border-neutral-800">
                  <span className="font-bold">#PS-1008</span>
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                    Recibido
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-neutral-200 px-2.5 py-1.5 dark:border-neutral-800">
                  <span className="font-bold">#PS-1006</span>
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                    MP Aprobado
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Beneficios */}
      <section id="beneficios" className="border-t border-neutral-200 bg-white py-16 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-2xl font-black sm:text-3xl">
            Pensado para vender más helado y trabajar menos en el mostrador
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Smartphone,
                title: 'Carta digital con QR',
                desc: 'Pensada para pedir rápido desde el celular, con buscador, categorías y stock al día. Con tus colores, tu logo y tu foto de portada.',
              },
              {
                icon: CreditCard,
                title: 'Cobrá directo en tu Mercado Pago',
                desc: 'Tus clientes pagan online sin salir de la carta y la plata va directo a tu cuenta. El pedido se acepta apenas se acredita el pago.',
              },
              {
                icon: MessageCircle,
                title: 'Pedidos ordenados en tu WhatsApp',
                desc: 'Cada pedido llega prolijo a tu WhatsApp con gustos, dirección y total, y le avisa al cliente cuando está listo o en camino.',
              },
              {
                icon: Award,
                title: 'Sellos y mensajes que hacen volver',
                desc: 'Cada cierta cantidad de pedidos, regalás un premio. Mensajes automáticos de bienvenida, cuando falta un sello o si hace mucho no piden.',
              },
              {
                icon: BarChart3,
                title: 'Resumen claro de tus ventas',
                desc: 'Mirá cuánto vendiste en la semana y el mes, qué gustos salen más, a qué hora se pide más y cuál es tu ganancia real.',
              },
              {
                icon: Bot,
                title: 'Asistente por chat en el panel',
                desc: 'Escribí "cambiá el precio de 1 kg a 15000" o "sacá frutilla" y se actualiza solo. Si te equivocás, lo deshacés con un botón.',
              },
            ].map((b) => {
              const Icon = b.icon;
              return (
                <div
                  key={b.title}
                  className="rounded-2xl border border-neutral-200 bg-[#f6f6f7] p-5 dark:border-neutral-800 dark:bg-[#121215]"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#73103a] text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-extrabold">{b.title}</h3>
                  <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-400">{b.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Cómo funciona */}
      <section id="como-funciona" className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center text-2xl font-black sm:text-3xl">Cómo funciona en 3 pasos</h2>
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Cargás tus gustos y precios',
              desc: 'Configurás formatos (1 kg, ½ kg, ¼ kg, conos), categorías, zonas de delivery y horarios en minutos.',
            },
            {
              step: '02',
              title: 'Compartís tu link y flyer QR',
              desc: 'Descargás el flyer listo para imprimir en el mostrador o lo ponés en tu bio de Instagram y WhatsApp.',
            },
            {
              step: '03',
              title: 'Recibís pedidos y fidelizás',
              desc: 'Gestionás todo en vivo desde el tablero mientras tus clientes juntan sellos automáticamente.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-[#1c1c21]"
            >
              <span className="text-3xl font-black text-[#73103a]/30">{item.step}</span>
              <h3 className="mt-2 text-lg font-extrabold">{item.title}</h3>
              <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Planes */}
      <section id="planes" className="border-t border-neutral-200 bg-white py-16 dark:border-neutral-800 dark:bg-[#1c1c21]">
        <div className="mx-auto max-w-6xl px-4">
          <div className="text-center">
            <h2 className="text-2xl font-black sm:text-3xl">Planes transparentes en pesos argentinos</h2>
            <p className="mt-2 text-sm text-neutral-500">
              Valores de referencia editables · Probá cualquiera de los 3 planes en la demo interactiva.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {PLAN_ORDER.map((planId) => {
              const plan = PLANS_CONFIG[planId];
              return (
                <div
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-2xl border p-6 ${
                    plan.highlighted
                      ? 'border-[#73103a] bg-[#73103a]/[0.03] ring-2 ring-[#73103a]'
                      : 'border-neutral-200 bg-[#f6f6f7] dark:border-neutral-800 dark:bg-[#121215]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-xl font-extrabold">{plan.name}</h3>
                      {plan.highlighted && (
                        <span className="rounded-full bg-[#73103a] px-3 py-1 text-[11px] font-bold text-white">
                          Más elegido
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-neutral-500">{plan.tagline}</p>
                    <p className="mt-5 text-3xl font-black">
                      {formatArs(plan.monthlyPriceArs)}
                      <span className="text-sm font-normal text-neutral-500"> / mes</span>
                    </p>

                    <ul className="mt-5 space-y-2.5 text-sm">
                      {plan.summaryBullets.map((b) => (
                        <li key={b} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#73103a]" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={`/demo?plan=${plan.id}`}
                    className={`mt-6 flex min-h-[48px] items-center justify-center rounded-xl px-4 text-sm font-bold transition ${
                      plan.highlighted
                        ? 'bg-[#73103a] text-white hover:opacity-95'
                        : 'border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-[#1c1c21] dark:text-white'
                    }`}
                  >
                    Probar plan {plan.name} en demo
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-neutral-200 py-8 text-center text-xs text-neutral-500 dark:border-neutral-800">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4">
          <span className="flex items-center gap-1.5 font-bold text-neutral-700 dark:text-neutral-300">
            <QrCode className="h-4 w-4 text-[#73103a]" /> HeladoFlow · Carta digital y pedidos para heladerías
          </span>
          <div className="flex flex-wrap gap-4">
            <Link href="/demo" className="hover:underline">
              Ver demo
            </Link>
            <Link href="/login" className="hover:underline">
              Iniciar sesión
            </Link>
            <a href={whatsappContactUrl} target="_blank" rel="noreferrer" className="hover:underline">
              Contacto WhatsApp
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
