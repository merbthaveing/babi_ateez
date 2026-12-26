"use client";
import { api } from "./api";

export default function AdminNav() {
  return (
    <nav className="card row between">
      <div className="row"><a className="button" href="/admin">Biểu mẫu</a><a className="button" href="/admin/orders">Đơn hàng</a></div>
      <button className="button" onClick={async () => { await api("/api/admin/logout", { method: "POST" }); location.href = "/admin/login"; }}>Đăng xuất</button>
    </nav>
  );
}
