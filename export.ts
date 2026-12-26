import type { Order } from "./types.ts";
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, formatDate } from "./labels.ts";

/** One row per order; every product ever ordered gets its own column. */
export function buildRows(orders: Order[]): (string | number)[][] {
  const products = new Map<string, string>();
  for (const o of orders) for (const i of o.items) if (!products.has(i.productId)) products.set(i.productId, i.name);
  const seen = new Map<string, number>();
  const headers = [...products.values()].map((name) => {
    const n = (seen.get(name) ?? 0) + 1;
    seen.set(name, n);
    return `SL: ${name}${n > 1 ? ` (${n})` : ""}`;
  });
  const header = ["Mã đơn", "Ngày đặt", "Họ và tên", "Số điện thoại", "Thư điện tử", "Địa chỉ", ...headers,
    "Tổng số lượng", "Tổng tiền (VND)", "Phương thức thanh toán", "Trạng thái thanh toán", "Trạng thái đơn", "Ghi chú"];
  const rows = orders.map((o) => [
    o.id, formatDate(o.createdAt), o.customer.name, o.customer.phone, o.customer.email, o.customer.address,
    ...[...products.keys()].map((id) => o.items.find((i) => i.productId === id)?.quantity ?? 0),
    o.totalQuantity, o.totalAmount, PAYMENT_METHOD[o.paymentMethod], PAYMENT_STATUS[o.paymentStatus],
    ORDER_STATUS[o.orderStatus], o.customer.note,
  ]);
  return [header, ...rows];
}

/** UTF-8 with BOM. Text that a spreadsheet would run as a formula is prefixed with an apostrophe. */
export function toCsv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
    let s = String(v);
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}
