import { Suspense } from 'react';
import { MyOrderClient } from '@/components/storefront/MyOrderClient';

export default async function MyOrderPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-neutral-500">
          Cargando...
        </div>
      }
    >
      <MyOrderClient slug={slug} />
    </Suspense>
  );
}
