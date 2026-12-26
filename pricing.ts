import type { FormConfig, OrderItem } from "./types.ts";

export const MAX_QUANTITY = 9999;

/** Returns the quantity, or null when the input is not a non-negative whole number. */
export function parseQuantity(input: unknown): number | null {
  const text = typeof input === "number" ? String(input) : typeof input === "string" ? input.trim() : "";
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return value <= MAX_QUANTITY ? value : null;
}

export function unitPrice(config: FormConfig, productId: string): number {
  if (config.pricingMode === "same") return config.samePrice;
  return config.products.find((p) => p.id === productId)?.price ?? 0;
}

/** Integer-only totals. Invalid quantities count as zero; validate separately before saving. */
export function calculateOrder(config: FormConfig, quantities: Record<string, unknown>) {
  const items: OrderItem[] = config.products.map((p) => {
    const quantity = parseQuantity(quantities[p.id]) ?? 0;
    const price = unitPrice(config, p.id);
    return { productId: p.id, name: p.name, quantity, unitPrice: price, subtotal: quantity * price };
  });
  return {
    items,
    totalQuantity: items.reduce((sum, i) => sum + i.quantity, 0),
    totalAmount: items.reduce((sum, i) => sum + i.subtotal, 0),
  };
}
