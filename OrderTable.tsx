"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import Stats from "./Stats";
import type { Order } from "@/lib/types";
import { formatDate, formatVnd, ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from "@/lib/labels";

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

function Options({ labels }: { labels: Record<string, string> }) {
  return <>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</>;
}

export default function OrderTable({ initial, forms }: { initial: Order[]; forms: { id: string; title: string }[] }) {
  const [orders, setOrders] = useState(initial);
  const [filter, setFilter] = useState({ search: "", form: "", method: "", payment: "", status: "" });
  const [openId, setOpenId] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const open = orders.find((o) => o.id === openId);
  useEffect(() => { if (openId) dialog.current?.showModal(); }, [openId]);

  const shown = orders.filter((o) =>
    (!filter.search || fold(`${o.id} ${o.customer.name}`).includes(fold(filter.search.trim()))) &&
    (!filter.form || o.formId === filter.form) && (!filter.method || o.paymentMethod === filter.method) &&
    (!filter.payment || o.paymentStatus === filter.payment) && (!filter.status || o.orderStatus === filter.status));

  async function update(patch: Partial<Pick<Order, "paymentStatus" | "orderStatus">>) {
    setSaving(true); setMessage("");
    try {
      await api(`/api/admin/orders/${openId}`, { method: "PATCH", body: JSON.stringify(patch) });
      setOrders((list) => list.map((o) => (o.id === openId ? { ...o, ...patch } : o)));
      setMessage("Đã cập nhật.");
    } catch (e) { setMessage((e as Error).message); }
    setSaving(false);
  }
  const select = (key: keyof typeof filter, label: string, labels: Record<string, string>) => (
    <label className="field">{label}<select aria-label={label} value={filter[key]} onChange={(e) => setFilter({ ...filter, [key]: e.target.value })}>
      <option value="">Tất cả</option><Options labels={labels} />
    </select></label>
  );
  const exportUrl = (format: string) => `/api/admin/export?format=${format}${filter.form ? `&form=${filter.form}` : ""}`;

  return (
    <>
      <Stats orders={orders} />
      <div className="card stack">
        <label className="field">Tìm theo tên khách hoặc mã đơn<input type="search" value={filter.search} onChange={(e) => setFilter({ ...filter, search: e.target.value })} /></label>
        <div className="stats">
          {select("form", "Biểu mẫu", Object.fromEntries(forms.map((f) => [f.id, f.title])))}
          {select("method", "Phương thức", PAYMENT_METHOD)}
          {select("payment", "Thanh toán", PAYMENT_STATUS)}
          {select("status", "Trạng thái đơn", ORDER_STATUS)}
        </div>
        <div className="row">
          <a className="button primary" href={exportUrl("xlsx")}>Xuất Excel</a>
          <a className="button" href={exportUrl("csv")}>Xuất CSV</a>
        </div>
        <p className="muted">Tệp xuất gồm mọi đơn của biểu mẫu đang chọn.</p>
      </div>
      <div className="card scroll">
        {!shown.length ? <p>Không có đơn hàng phù hợp.</p> : (
          <table>
            <thead><tr><th>Đơn hàng</th><th>Trạng thái</th><th className="number">Tổng tiền</th></tr></thead>
            <tbody>{shown.map((o) => (
              <tr key={o.id}>
                <td><button className="button" onClick={() => { setMessage(""); setOpenId(o.id); }}>{o.id}</button><div>{o.customer.name}</div><div className="muted">{formatDate(o.createdAt)}</div></td>
                <td>{ORDER_STATUS[o.orderStatus]}<div className="muted">{PAYMENT_STATUS[o.paymentStatus]}</div></td>
                <td className="number">{formatVnd(o.totalAmount)}<div className="muted">{o.totalQuantity} món</div></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
      {open && (
        <dialog ref={dialog} onClose={() => setOpenId("")}>
          <div className="stack">
            <div className="row between"><h2>{open.id}</h2><button className="button" onClick={() => dialog.current?.close()}>Đóng</button></div>
            <div>
              <strong>{open.customer.name}</strong> · {open.customer.phone}
              {open.customer.email && <div>{open.customer.email}</div>}
              {open.customer.address && <div className="pre">{open.customer.address}</div>}
              {open.customer.note && <div className="muted pre">Ghi chú: {open.customer.note}</div>}
              <div className="muted">{formatDate(open.createdAt)} · {PAYMENT_METHOD[open.paymentMethod]}</div>
            </div>
            <table><tbody>
              {open.items.map((i) => <tr key={i.productId}><td>{i.name}<div className="muted">{i.quantity} × {formatVnd(i.unitPrice)}</div></td><td className="number">{formatVnd(i.subtotal)}</td></tr>)}
              <tr><th>Tổng ({open.totalQuantity} món)</th><th className="number">{formatVnd(open.totalAmount)}</th></tr>
            </tbody></table>
            <label className="field">Trạng thái thanh toán<select disabled={saving} value={open.paymentStatus} onChange={(e) => update({ paymentStatus: e.target.value as Order["paymentStatus"] })}><Options labels={PAYMENT_STATUS} /></select></label>
            <label className="field">Trạng thái đơn<select disabled={saving} value={open.orderStatus} onChange={(e) => update({ orderStatus: e.target.value as Order["orderStatus"] })}><Options labels={ORDER_STATUS} /></select></label>
            {message && <p role="status">{message}</p>}
            {open.receiptPath && <a href={`/api/admin/orders/${open.id}/receipt`} target="_blank"><img className="small-image" src={`/api/admin/orders/${open.id}/receipt`} alt="Biên lai chuyển khoản" /></a>}
          </div>
        </dialog>
      )}
    </>
  );
}
