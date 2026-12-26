export type PaymentMethod = "cod" | "bank";
export type PaymentStatus = "unpaid" | "pending" | "paid" | "rejected";
export type OrderStatus = "new" | "confirmed" | "preparing" | "completed" | "cancelled";
export type FieldRule = "hidden" | "optional" | "required";

export interface Product {
  id: string; name: string; description: string; image: string;
  price: number; options: number[]; required: boolean;
}
export interface FormConfig {
  title: string; description: string; intro: string;
  deadline: string; // ISO string, "" = no deadline
  pricingMode: "same" | "individual"; samePrice: number;
  products: Product[];
  fields: { email: FieldRule; address: FieldRule; note: FieldRule };
  payment: { cod: boolean; bank: boolean; qrImage: string; bankName: string; accountName: string; accountNumber: string; transferNote: string };
  thankYou: string;
}
export interface Form { id: string; slug: string; published: boolean; config: FormConfig; createdAt: string }
export interface OrderItem { productId: string; name: string; quantity: number; unitPrice: number; subtotal: number }
export interface Customer { name: string; phone: string; email: string; address: string; note: string }
export interface Order {
  id: string; formId: string; idempotencyKey: string; createdAt: string;
  customer: Customer; items: OrderItem[]; totalQuantity: number; totalAmount: number;
  paymentMethod: PaymentMethod; paymentStatus: PaymentStatus; orderStatus: OrderStatus; receiptPath: string | null;
}
