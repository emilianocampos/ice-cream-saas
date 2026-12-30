import { ValidationError } from '../shared/errors';
import type { Coupon, Flavor, FlavorCategory, ProductFormat } from './entities';

export function isFlavorAvailable(flavor: Flavor, category?: FlavorCategory): boolean {
  if (!flavor.inStock) return false;
  if (category && (!category.visible || !category.inStock)) return false;
  return true;
}

export function validateFlavorSelection(
  format: ProductFormat,
  selectedFlavors: Flavor[],
  categoriesById: Map<string, FlavorCategory>,
): void {
  if (!format.active) {
    throw new ValidationError(`El formato "${format.name}" no está disponible.`);
  }
  if (selectedFlavors.length === 0) {
    throw new ValidationError(`Elegí al menos un gusto para ${format.name}.`);
  }
  if (selectedFlavors.length > format.maxFlavors) {
    throw new ValidationError(
      `${format.name} permite como máximo ${format.maxFlavors} gusto${format.maxFlavors === 1 ? '' : 's'}.`,
    );
  }
  for (const flavor of selectedFlavors) {
    const category = categoriesById.get(flavor.categoryId);
    if (!isFlavorAvailable(flavor, category)) {
      throw new ValidationError(`El gusto "${flavor.name}" no tiene stock en este momento.`);
    }
  }
}

export function calculateCouponDiscount(
  coupon: Coupon,
  subtotalArs: number,
  now: Date = new Date(),
): number {
  if (!coupon.active) {
    throw new ValidationError('El cupón no está activo.');
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < now.getTime()) {
    throw new ValidationError('El cupón está vencido.');
  }
  if (coupon.maxUses !== undefined && coupon.usedCount >= coupon.maxUses) {
    throw new ValidationError('El cupón alcanzó el máximo de usos.');
  }
  if (subtotalArs < coupon.minOrderArs) {
    throw new ValidationError(
      `El cupón requiere un mínimo de $${coupon.minOrderArs.toLocaleString('es-AR')} en productos.`,
    );
  }

  const rawDiscount =
    coupon.type === 'percent'
      ? Math.round((subtotalArs * coupon.value) / 100)
      : Math.round(coupon.value);

  return Math.min(subtotalArs, Math.max(0, rawDiscount));
}
