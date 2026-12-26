import { z } from "zod";
import type { Customer, FormConfig } from "./types.ts";
import { parseQuantity } from "./pricing.ts";

const text = (max: number) => z.string().trim().max(max, `Tối đa ${max} ký tự`);
const money = z.number().int("Giá phải là số nguyên").min(0, "Giá không được âm").max(100_000_000, "Giá quá lớn");
const imagePath = z.string().max(500).regex(/^($|\/files\/|https:\/\/)/, "Đường dẫn ảnh không hợp lệ");
const rule = z.enum(["hidden", "optional", "required"]);

export const formConfigSchema = z.object({
  title: text(120).min(1, "Vui lòng nhập tiêu đề"),
  description: text(1000), intro: text(2000),
  deadline: z.union([z.literal(""), z.iso.datetime({ offset: true, message: "Hạn đặt hàng không hợp lệ" })]),
  pricingMode: z.enum(["same", "individual"]),
  samePrice: money,
  products: z.array(z.object({
    id: z.string().min(1).max(60),
    name: text(100).min(1, "Mỗi sản phẩm cần có tên"),
    description: text(500), image: imagePath, price: money,
    options: z.array(z.number().int().min(0).max(9999)).min(1, "Cần ít nhất một lựa chọn số lượng").max(20),
    required: z.boolean(),
  })).max(500),
  fields: z.object({ email: rule, address: rule, note: rule }),
  payment: z.object({
    cod: z.boolean(), bank: z.boolean(), qrImage: imagePath,
    bankName: text(100), accountName: text(100), accountNumber: text(40), transferNote: text(200),
  }),
  thankYou: text(2000),
});

/** Extra rules that only apply when a form is opened to customers. */
export function publishProblems(c: FormConfig): string[] {
  const problems: string[] = [];
  if (!c.products.length) problems.push("Cần ít nhất một sản phẩm.");
  if (c.pricingMode === "same" ? c.samePrice <= 0 : c.products.some((p) => p.price <= 0)) problems.push("Vui lòng nhập giá lớn hơn 0.");
  if (!c.payment.cod && !c.payment.bank) problems.push("Cần bật ít nhất một phương thức thanh toán.");
  if (c.payment.bank && !(c.payment.qrImage && c.payment.bankName && c.payment.accountName && c.payment.accountNumber))
    problems.push("Chuyển khoản cần đủ ảnh mã QR, tên ngân hàng, chủ tài khoản và số tài khoản.");
  return problems;
}

export function validateQuantities(c: FormConfig, quantities: Record<string, unknown>): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const p of c.products) {
    const raw = quantities[p.id];
    const value = raw === undefined ? 0 : parseQuantity(raw);
    if (value === null) errors[p.id] = "Số lượng phải là số nguyên từ 0 đến 9999.";
    else if (p.required && value < 1) errors[p.id] = "Sản phẩm bắt buộc: vui lòng chọn ít nhất 1.";
  }
  return errors;
}

export function validateCustomer(c: FormConfig, customer: Customer): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!customer.name.trim()) errors.name = "Vui lòng nhập họ và tên.";
  if (!/^(\+84|0)\d{9,10}$/.test(customer.phone.replace(/[\s.-]/g, ""))) errors.phone = "Số điện thoại chưa đúng (ví dụ: 0912345678).";
  if (c.fields.email === "required" && !customer.email.trim()) errors.email = "Vui lòng nhập địa chỉ thư điện tử.";
  else if (customer.email.trim() && !z.email().safeParse(customer.email.trim()).success) errors.email = "Địa chỉ thư điện tử chưa đúng.";
  if (c.fields.address === "required" && !customer.address.trim()) errors.address = "Vui lòng nhập địa chỉ nhận hàng.";
  if (c.fields.note === "required" && !customer.note.trim()) errors.note = "Vui lòng nhập ghi chú.";
  return errors;
}

export const orderSchema = z.object({
  slug: z.string().max(80),
  idempotencyKey: z.uuid(),
  quantities: z.record(z.string(), z.number()),
  customer: z.object({ name: text(100), phone: text(20), email: text(120), address: text(500), note: text(1000) }),
  paymentMethod: z.enum(["cod", "bank"]),
  expectedTotal: z.number().int(),
});

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
/** Detects the real image type from file bytes, ignoring the declared name and MIME type. */
export function detectImage(bytes: Uint8Array): { ext: string; mime: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return { ext: "png", mime: "image/png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", mime: "image/webp" };
  return null;
}
