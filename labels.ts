export const PAYMENT_METHOD = { cod: "Thanh toán khi nhận hàng", bank: "Chuyển khoản ngân hàng" } as const;
export const PAYMENT_STATUS = { unpaid: "Chưa thanh toán", pending: "Chờ xác minh", paid: "Đã thanh toán", rejected: "Thanh toán bị từ chối" } as const;
export const ORDER_STATUS = { new: "Mới", confirmed: "Đã xác nhận", preparing: "Đang chuẩn bị", completed: "Hoàn thành", cancelled: "Đã huỷ" } as const;
export const formatVnd = (value: number) => `${value.toLocaleString("vi-VN")} ₫`;
export const formatDate = (iso: string) => new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
