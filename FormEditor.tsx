"use client";
import { useEffect, useState } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { api } from "./api";
import { newProduct } from "@/lib/defaults";
import type { FieldRule, Form, FormConfig, Product } from "@/lib/types";

/** datetime-local value in Vietnam time (UTC+7). */
const toLocal = (iso: string) => (iso ? new Date(Date.parse(iso) + 7 * 3600_000).toISOString().slice(0, 16) : "");
const digits = (value: string) => Number(value.replace(/\D/g, "").slice(0, 9));
const parseOptions = (value: string) => [...new Set((value.match(/\d+/g) ?? []).map(Number).filter((n) => n <= 9999))].sort((a, b) => a - b);

async function upload(file: File) {
  const body = new FormData();
  body.set("file", file);
  return (await api("/api/admin/upload", { method: "POST", body })).url as string;
}

function ImageField({ label, value, onChange, onError }: { label: string; value: string; onChange: (url: string) => void; onError: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="field">
      <span>{label}</span>
      {value && <img className="small-image" src={value} alt={label} />}
      <input type="file" accept="image/jpeg,image/png,image/webp" aria-label={label} disabled={busy} onChange={async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setBusy(true);
        try { onChange(await upload(file)); onError(""); } catch (err) { onError((err as Error).message); }
        setBusy(false);
      }} />
      {busy && <span className="muted">Đang tải ảnh…</span>}
      {value && <button type="button" className="button danger" onClick={() => onChange("")}>Gỡ ảnh</button>}
    </div>
  );
}

function ProductCard({ product, individual, onChange, onDuplicate, onDelete, onError }: {
  product: Product; individual: boolean; onChange: (p: Partial<Product>) => void; onDuplicate: () => void; onDelete: () => void; onError: (m: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: product.id });
  const [options, setOptions] = useState(product.options.join(", "));
  return (
    <div ref={setNodeRef} className="card stack" style={{ transform: CSS.Translate.toString(transform), transition }}>
      <div className="row between">
        <button type="button" className="button handle" {...attributes} {...listeners} aria-label="Kéo để sắp xếp">⠿ Kéo để sắp xếp</button>
        <div className="row">
          <button type="button" className="button" onClick={onDuplicate}>Nhân bản</button>
          <button type="button" className="button danger" onClick={onDelete}>Xoá</button>
        </div>
      </div>
      <label className="field">Tên sản phẩm<input value={product.name} onChange={(e) => onChange({ name: e.target.value })} /></label>
      <label className="field">Mô tả<textarea value={product.description} onChange={(e) => onChange({ description: e.target.value })} /></label>
      {individual && <label className="field">Đơn giá (VND)<input inputMode="numeric" value={product.price} onChange={(e) => onChange({ price: digits(e.target.value) })} /></label>}
      <label className="field">Các lựa chọn số lượng (cách nhau bằng dấu phẩy)
        <input value={options} inputMode="text" onChange={(e) => { setOptions(e.target.value); onChange({ options: parseOptions(e.target.value) }); }}
          onBlur={() => setOptions(product.options.join(", "))} />
      </label>
      <ImageField label="Ảnh sản phẩm" value={product.image} onChange={(image) => onChange({ image })} onError={onError} />
      <label className="row"><input type="checkbox" checked={product.required} onChange={(e) => onChange({ required: e.target.checked })} />Bắt buộc (khách phải đặt ít nhất 1)</label>
    </div>
  );
}

export default function FormEditor({ form }: { form: Form }) {
  const [config, setConfig] = useState<FormConfig>(form.config);
  const [published, setPublished] = useState(form.published);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const change = (fn: (c: FormConfig) => FormConfig) => { setConfig(fn); setDirty(true); setStatus(null); };
  const set = (patch: Partial<FormConfig>) => change((c) => ({ ...c, ...patch }));
  const setPayment = (patch: Partial<FormConfig["payment"]>) => change((c) => ({ ...c, payment: { ...c.payment, ...patch } }));
  const setProducts = (fn: (list: Product[]) => Product[]) => change((c) => ({ ...c, products: fn(c.products) }));
  const onError = (text: string) => setStatus(text ? { ok: false, text } : null);

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    setProducts((list) => arrayMove(list, list.findIndex((p) => p.id === active.id), list.findIndex((p) => p.id === over.id)));
  }
  async function save(nextPublished: boolean) {
    setBusy(true); setStatus(null);
    try {
      await api(`/api/admin/forms/${form.id}`, { method: "PUT", body: JSON.stringify({ config, published: nextPublished }) });
      setPublished(nextPublished); setDirty(false);
      setStatus({ ok: true, text: nextPublished ? "Đã lưu. Biểu mẫu đang mở nhận đơn." : "Đã lưu. Biểu mẫu chưa mở cho khách." });
    } catch (e) { onError((e as Error).message); }
    setBusy(false);
  }
  const text = (label: string, value: string, onChange: (v: string) => void, multi = false) => (
    <label className="field">{label}{multi ? <textarea value={value} onChange={(e) => onChange(e.target.value)} /> : <input value={value} onChange={(e) => onChange(e.target.value)} />}</label>
  );
  const rule = (label: string, key: keyof FormConfig["fields"]) => (
    <label className="field">{label}
      <select value={config.fields[key]} onChange={(e) => change((c) => ({ ...c, fields: { ...c.fields, [key]: e.target.value as FieldRule } }))}>
        <option value="hidden">Không hỏi</option><option value="optional">Không bắt buộc</option><option value="required">Bắt buộc</option>
      </select>
    </label>
  );

  return (
    <>
      <section className="card stack">
        <h2>1. Thông tin chung</h2>
        {text("Tiêu đề", config.title, (title) => set({ title }))}
        {text("Mô tả", config.description, (description) => set({ description }), true)}
        {text("Lời giới thiệu (không bắt buộc)", config.intro, (intro) => set({ intro }), true)}
        <label className="field">Hạn đặt hàng (giờ Việt Nam, không bắt buộc)
          <input type="datetime-local" value={toLocal(config.deadline)} onChange={(e) => set({ deadline: e.target.value ? `${e.target.value}:00+07:00` : "" })} />
        </label>
      </section>
      <section className="card stack">
        <h2>2. Cách tính giá</h2>
        <label className="choice"><input type="radio" checked={config.pricingMode === "same"} onChange={() => set({ pricingMode: "same" })} />Đồng giá mọi sản phẩm</label>
        <label className="choice"><input type="radio" checked={config.pricingMode === "individual"} onChange={() => set({ pricingMode: "individual" })} />Giá riêng từng sản phẩm</label>
        {config.pricingMode === "same" && <label className="field">Đơn giá chung (VND)<input inputMode="numeric" value={config.samePrice} onChange={(e) => set({ samePrice: digits(e.target.value) })} /></label>}
      </section>
      <h2>3. Sản phẩm</h2>
      <DndContext id="products" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={config.products.map((p) => p.id)} strategy={verticalListSortingStrategy}>
          {config.products.map((p) => (
            <ProductCard key={p.id} product={p} individual={config.pricingMode === "individual"} onError={onError}
              onChange={(patch) => setProducts((list) => list.map((x) => (x.id === p.id ? { ...x, ...patch } : x)))}
              onDuplicate={() => setProducts((list) => list.flatMap((x) => (x.id === p.id ? [x, { ...x, id: newProduct("").id, name: `${x.name} (bản sao)` }] : [x])))}
              onDelete={() => confirm(`Xoá "${p.name}"?`) && setProducts((list) => list.filter((x) => x.id !== p.id))} />
          ))}
        </SortableContext>
      </DndContext>
      <p><button type="button" className="button" onClick={() => setProducts((list) => [...list, newProduct("Sản phẩm mới")])}>+ Thêm sản phẩm</button></p>
      <section className="card stack">
        <h2>4. Thông tin khách hàng</h2>
        <p className="muted">Họ tên và số điện thoại luôn bắt buộc.</p>
        {rule("Thư điện tử", "email")}{rule("Địa chỉ nhận hàng", "address")}{rule("Ghi chú", "note")}
      </section>
      <section className="card stack">
        <h2>5. Thanh toán</h2>
        <label className="row"><input type="checkbox" checked={config.payment.cod} onChange={(e) => setPayment({ cod: e.target.checked })} />Thanh toán khi nhận hàng</label>
        <label className="row"><input type="checkbox" checked={config.payment.bank} onChange={(e) => setPayment({ bank: e.target.checked })} />Chuyển khoản ngân hàng</label>
        {config.payment.bank && <>
          <ImageField label="Ảnh mã QR" value={config.payment.qrImage} onChange={(qrImage) => setPayment({ qrImage })} onError={onError} />
          {text("Tên ngân hàng", config.payment.bankName, (bankName) => setPayment({ bankName }))}
          {text("Chủ tài khoản", config.payment.accountName, (accountName) => setPayment({ accountName }))}
          {text("Số tài khoản", config.payment.accountNumber, (accountNumber) => setPayment({ accountNumber }))}
          {text("Nội dung chuyển khoản", config.payment.transferNote, (transferNote) => setPayment({ transferNote }))}
        </>}
      </section>
      <section className="card stack">
        <h2>6. Trang cảm ơn</h2>
        {text("Lời nhắn sau khi đặt hàng", config.thankYou, (thankYou) => set({ thankYou }), true)}
      </section>
      <div className="card total stack">
        {status && <p className={status.ok ? "success" : "alert"} role="status">{status.text}</p>}
        <div className="row">
          <button className="button primary" disabled={busy} onClick={() => save(true)}>{published ? "Lưu thay đổi" : "Xuất bản"}</button>
          <button className="button" disabled={busy} onClick={() => save(false)}>{published ? "Đóng nhận đơn" : "Lưu nháp"}</button>
          {published && <a className="button" href={`/f/${form.slug}`} target="_blank">Xem trang khách</a>}
        </div>
      </div>
    </>
  );
}
