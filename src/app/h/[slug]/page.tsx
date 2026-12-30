import { StorefrontClient } from '@/components/storefront/StorefrontClient';

export default async function PublicMenuPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <StorefrontClient slug={slug} />;
}
