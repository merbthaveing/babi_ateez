import type { Order } from "@/lib/types";
import { formatVnd } from "@/lib/labels";

export default function Stats({ orders }: { orders: Order[] }) {
  // Cancelled orders do not count towards keyrings or revenue.
  const active = orders.filter((o) => o.orderStatus !== "cancelled");
  const stats = [
    ["Tổng số đơn", orders.length],
    ["Số món đã đặt", active.reduce((s, o) => s + o.totalQuantity, 0)],
    ["Doanh thu từ đơn hàng", formatVnd(active.reduce((s, o) => s + o.totalAmount, 0))],
    ["Đơn chờ xác minh", active.filter((o) => o.paymentStatus === "pending").length],
  ];
  return <div className="stats">{stats.map(([label, value]) => <div className="card" key={label}><span className="muted">{label}</span><strong>{value}</strong></div>)}</div>;
}
