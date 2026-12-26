import type { FormConfig, Product } from "./types.ts";

export const newProduct = (name: string): Product => ({
  id: crypto.randomUUID(), name, description: "", image: "", price: 10000, options: [0, 1, 2], required: false,
});
export const defaultConfig = (): FormConfig => ({
  title: "Tiệm Mây · Đặt móc khoá và bưu thiếp",
  description: "Những món nhỏ xinh gửi từ một góc trời xanh.",
  intro: "Chọn món bạn thích rồi điền thông tin nhận hàng nhé.",
  deadline: "", pricingMode: "individual", samePrice: 10000,
  products: [
    newProduct("Móc khoá Mây"), newProduct("Móc khoá Sao"),
    { ...newProduct("Bưu thiếp Trời Xanh"), price: 8000 },
  ],
  fields: { email: "optional", address: "required", note: "optional" },
  payment: { cod: true, bank: false, qrImage: "", bankName: "", accountName: "", accountNumber: "", transferNote: "Họ tên + số điện thoại" },
  thankYou: "Cảm ơn bạn đã đặt hàng!\n\nĐơn của bạn đã được ghi nhận.\n\nNếu cần thay đổi, hãy liên hệ với tiệm nhé.",
});
