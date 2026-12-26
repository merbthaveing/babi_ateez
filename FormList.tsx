"use client";
import { useState } from "react";
import { api } from "./api";
import type { Form } from "@/lib/types";

export default function FormList({ forms }: { forms: Form[] }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<void>) {
    setBusy(true); setMessage("");
    try { await action(); } catch (e) { setMessage((e as Error).message); }
    setBusy(false);
  }
  return (
    <>
      <p><button className="button primary" disabled={busy} onClick={() => run(async () => {
        const { id } = await api("/api/admin/forms", { method: "POST" });
        location.href = `/admin/forms/${id}`;
      })}>+ Tạo biểu mẫu mới</button></p>
      {message && <p className="alert" role="alert">{message}</p>}
      {!forms.length && <div className="card">Chưa có biểu mẫu nào.</div>}
      {forms.map((f) => (
        <div className="card" key={f.id}>
          <h2>{f.config.title}</h2>
          <p className="muted">{f.published ? "Đang mở nhận đơn" : "Bản nháp hoặc đã đóng"} · {f.config.products.length} sản phẩm</p>
          <div className="row">
            <a className="button primary" href={`/admin/forms/${f.id}`}>Chỉnh sửa</a>
            {f.published && <button className="button" onClick={() => run(async () => {
              const url = `${location.origin}/f/${f.slug}`;
              try { await navigator.clipboard.writeText(url); setMessage(`Đã sao chép: ${url}`); } catch { setMessage(`Đường dẫn: ${url}`); }
            })}>Sao chép đường dẫn</button>}
            <button className="button danger" disabled={busy} onClick={() => confirm("Xoá biểu mẫu này?") && run(async () => {
              await api(`/api/admin/forms/${f.id}`, { method: "DELETE" });
              location.reload();
            })}>Xoá</button>
          </div>
        </div>
      ))}
    </>
  );
}
