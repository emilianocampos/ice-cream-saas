export interface CartLineItem {
  id: string;
  formatId: string;
  formatName: string;
  unitPriceArs: number;
  quantity: number;
  flavorIds: string[];
  flavorNames: string[];
}

export interface CartExtraLine {
  extraId: string;
  extraName: string;
  unitPriceArs: number;
  quantity: number;
}

export interface CartState {
  items: CartLineItem[];
  extras: CartExtraLine[];
}

const keyForSlug = (slug: string) => `heladeria_cart_${slug}`;

export function loadCart(slug: string): CartState {
  if (typeof window === 'undefined') return { items: [], extras: [] };
  const raw = window.localStorage.getItem(keyForSlug(slug));
  if (!raw) return { items: [], extras: [] };
  try {
    const parsed = JSON.parse(raw) as CartState;
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      extras: Array.isArray(parsed.extras) ? parsed.extras : [],
    };
  } catch {
    return { items: [], extras: [] };
  }
}

export function saveCart(slug: string, state: CartState): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(keyForSlug(slug), JSON.stringify(state));
}

export function clearCart(slug: string): void {
  saveCart(slug, { items: [], extras: [] });
}
