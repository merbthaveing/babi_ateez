"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Customer, FormConfig, PaymentMethod } from "@/lib/types";
import { calculateOrder, parseQuantity, unitPrice } from "@/lib/pricing";
import { detectImage, MAX_UPLOAD_BYTES, validateCustomer, validateQuantities } from "@/lib/validation";
import { formatVnd, PAYMENT_METHOD } from "@/lib/labels";

const STEPS = ["Chọn món", "Thông tin", "Thanh toán", "Xác nhận"];
const emptyCustomer: Customer = { name: "", phone: "", email: "", address: "", note: "" };
const newKey = () => "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
  (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));

export default function OrderWizard({ slug, config }: { slug: string; config: FormConfig }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [other, setOther] = useState<Record<string, boolean>>({});
  const [customer, setCustomer] = useState(emptyCustomer);
  const [method, setMethod] = useState<PaymentMethod | "">("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [ready, setReady] = useState(false);
  const key = useRef("");
  const locked = useRef(false);
  const storageKey = `draft:${slug}`;

  // Keep the draft when the page is reloaded. The receipt file cannot be stored.
  useEffect(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      if (d) { setQuantities(d.quantities); setOther(d.other); setCustomer(d.customer); setMethod(d.method); setStep(Math.min(d.step, 2)); key.current = d.key; }
    } catch {}
    key.current ||= newKey();
    setReady(true);
  }, [storageKey]);
  useEffect(() => {
    if (ready) try { sessionStorage.setItem(storageKey, JSON.stringify({ quantities, other, customer, method, step, key: key.current })); } catch {}
  }, [ready, storageKey, quantities, other, customer, method, step]);
  useEffect(() => {
    if (!receipt) return setPreview("");
    const url = URL.createObjectURL(receipt);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [receipt]);

  const order = calculateOrder(config, quantities);
  const chosen = order.items.filter((i) => i.quantity > 0);

  const go = (next: number) => { setErrors({}); setStep(next); window.scrollTo({ top: 0 }); };

  function next() {
    let found: Record<string, string> = {};
    if (step === 0) {
      found = validateQuantities(config, quantities);
      for (const p of config.products) if (other[p.id] && parseQuantity(quantities[p.id]) === null) found[p.id] = "Vui lòng nhập một số nguyên từ 0 đến 9999.";
      if (!Object.keys(found).length && order.totalQuantity < 1) found.form = "Vui lòng chọn ít nhất một sản phẩm.";
    }
    if (step === 1) found = validateCustomer(config, customer);
    if (step === 2) {
      if (!method) found.form = "Vui lòng chọn phương thức thanh toán.";
      else if (method === "bank" && !receipt) found.receipt = "Vui lòng tải ảnh biên lai chuyển khoản.";
    }
    if (Object.keys(found).length) return setErrors({ form: "Vui lòng kiểm tra lại các mục được đánh dấu.", ...found });
    go(step + 1);
  }

  async function chooseReceipt(file?: File) {
    setReceipt(null);
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) return setErrors({ receipt: "Ảnh biên lai tối đa 4 MB." });
    if (!detectImage(new Uint8Array(await file.slice(0, 12).arrayBuffer()))) return setErrors({ receipt: "Chỉ nhận ảnh JPG, JPEG, PNG hoặc WEBP." });
    setErrors({});
    setReceipt(file);
  }

  async function submit() {
    if (locked.current) return;
    locked.current = true;
    setSending(true);
    setErrors({});
    const body = new FormData();
    body.set("payload", JSON.stringify({
      slug, idempotencyKey: key.current, customer, paymentMethod: method, expectedTotal: order.totalAmount,
      quantities: Object.fromEntries(chosen.map((i) => [i.productId, i.quantity])),
    }));
    if (method === "bank" && receipt) body.set("receipt", receipt);
    try {
      const res = await fetch("/api/orders", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      try { sessionStorage.removeItem(storageKey); } catch {}
      setReady(false);
      router.push(`/cam-on/${data.id}?k=${key.current}`);
    } catch (e) {
      const message = e instanceof Error && !(e instanceof TypeError) && !(e instanceof SyntaxError) ? e.message : "Không gửi được đơn. Kiểm tra mạng rồi thử lại.";
      setErrors({ form: message });
      setSending(false);
      locked.current = false;
    }
  }

  const summary = (
    <table><tbody>
      {chosen.map((i) => <tr key={i.productId}><td>{i.name}<div className="muted">{i.quantity} × {formatVnd(i.unitPrice)}</div></td><td className="number">{formatVnd(i.subtotal)}</td></tr>)}
      <tr><th>Tổng cộng ({order.totalQuantity} món)</th><th className="number">{formatVnd(order.totalAmount)}</th></tr>
    </tbody></table>
  );
  const fieldError = (name: string) => errors[name] && <p className="error">{errors[name]}</p>;
  const input = (name: keyof Customer, label: string, required: boolean, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="field">
      <span>{label} {required ? <span className="error">*</span> : <span className="muted">(không bắt buộc)</span>}</span>
      {name === "note" || name === "address"
        ? <textarea name={name} value={customer[name]} onChange={(e) => setCustomer({ ...customer, [name]: e.target.value })} />
        : <input name={name} value={customer[name]} onChange={(e) => setCustomer({ ...customer, [name]: e.target.value })} {...props} />}
      {fieldError(name)}
    </label>
  );

  if (!ready) return <div className="card">Đang tải…</div>;
  return (
    <>
      <ol className="steps">{STEPS.map((s, i) => <li key={s} className={i <= step ? "done" : ""} aria-current={i === step ? "step" : undefined}>{s}</li>)}</ol>
      {step === 0 && <>
        {config.intro && <div className="card pre">{config.intro}</div>}
        {config.products.map((p) => {
          const current = quantities[p.id] ?? (p.options.includes(0) ? "0" : "");
          const item = order.items.find((i) => i.productId === p.id)!;
          return (
            <fieldset className="card" key={p.id} style={{ marginInline: 0 }}>
              {p.image && <img className="thumb" src={p.image} alt={p.name} />}
              <h2>{p.name} {p.required && <span className="error">*</span>}</h2>
              {p.description && <p className="muted pre">{p.description}</p>}
              <p>{formatVnd(unitPrice(config, p.id))} / món</p>
              <div className="row">
                {p.options.map((n) => (
                  <label className="choice" key={n}>
                    <input type="radio" name={p.id} checked={!other[p.id] && current === String(n)}
                      onChange={() => { setOther({ ...other, [p.id]: false }); setQuantities({ ...quantities, [p.id]: String(n) }); }} />{n}
                  </label>
                ))}
                <label className="choice">
                  <input type="radio" name={p.id} checked={!!other[p.id]}
                    onChange={() => { setOther({ ...other, [p.id]: true }); setQuantities({ ...quantities, [p.id]: "" }); }} />Khác
                </label>
              </div>
              {other[p.id] && <input aria-label={`Số lượng ${p.name}`} inputMode="numeric" placeholder="Nhập số lượng" autoFocus style={{ marginTop: 10 }}
                value={quantities[p.id] ?? ""} onChange={(e) => { if (/^\d{0,4}$/.test(e.target.value)) setQuantities({ ...quantities, [p.id]: e.target.value }); }} />}
              <p className="muted">Thành tiền: <strong>{formatVnd(item.subtotal)}</strong></p>
              {fieldError(p.id)}
            </fieldset>
          );
        })}
      </>}
      {step === 1 && <div className="card stack">
        <h2>Thông tin nhận hàng</h2>
        {input("name", "Họ và tên", true, { autoComplete: "name" })}
        {input("phone", "Số điện thoại", true, { inputMode: "tel", autoComplete: "tel" })}
        {config.fields.email !== "hidden" && input("email", "Thư điện tử", config.fields.email === "required", { inputMode: "email", autoComplete: "email" })}
        {config.fields.address !== "hidden" && input("address", "Địa chỉ nhận hàng", config.fields.address === "required")}
        {config.fields.note !== "hidden" && input("note", "Ghi chú", config.fields.note === "required")}
      </div>}
      {step === 2 && <>
        <div className="card">
          <h2>Chọn cách thanh toán</h2>
          <div className="row">
            {(["cod", "bank"] as const).filter((m) => config.payment[m]).map((m) => (
              <label className="choice" key={m}><input type="radio" name="method" checked={method === m} onChange={() => { setMethod(m); setErrors({}); }} />{PAYMENT_METHOD[m]}</label>
            ))}
          </div>
        </div>
        {method && <div className="card">{summary}</div>}
        {method === "bank" && <div className="card stack">
          <h2>Thông tin chuyển khoản</h2>
          {config.payment.qrImage && <img className="small-image" src={config.payment.qrImage} alt="Mã QR chuyển khoản" />}
          <div>
            Ngân hàng: <strong>{config.payment.bankName}</strong><br />
            Chủ tài khoản: <strong>{config.payment.accountName}</strong><br />
            Số tài khoản: <strong>{config.payment.accountNumber}</strong><br />
            Nội dung chuyển khoản: <strong>{config.payment.transferNote}</strong><br />
            Số tiền: <strong>{formatVnd(order.totalAmount)}</strong>
          </div>
          <label className="field">
            <span>Ảnh biên lai (JPG, PNG, WEBP, tối đa 4 MB) <span className="error">*</span></span>
            <span className="button">{receipt ? "Đổi ảnh khác" : "Chọn ảnh"}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" style={{ position: "absolute", width: 1, height: 1, minHeight: 0, opacity: 0, padding: 0 }}
              onChange={(e) => chooseReceipt(e.target.files?.[0])} />
          </label>
          {preview && <img className="small-image" src={preview} alt="Biên lai bạn đã chọn" />}
          {fieldError("receipt")}
        </div>}
      </>}
      {step === 3 && <div className="card stack">
        <h2>Kiểm tra lại đơn hàng</h2>
        {summary}
        <div>
          <strong>{customer.name}</strong> · {customer.phone}
          {customer.email && <div>{customer.email}</div>}
          {customer.address && <div className="pre">{customer.address}</div>}
          {customer.note && <div className="muted pre">Ghi chú: {customer.note}</div>}
        </div>
        <div>Thanh toán: {method && PAYMENT_METHOD[method]}</div>
        {preview && <img className="small-image" src={preview} alt="Biên lai" />}
        {method === "bank" && !receipt && <p className="alert">Vui lòng quay lại và chọn lại ảnh biên lai.</p>}
      </div>}
      {errors.form && <p className="alert" role="alert">{errors.form}</p>}
      <div className="card total">
        <div className="row between">
          <div><span className="muted">{order.totalQuantity} món</span><br /><strong aria-live="polite">{formatVnd(order.totalAmount)}</strong></div>
          <div className="row">
            {step > 0 && <button className="button" disabled={sending} onClick={() => go(step - 1)}>Quay lại</button>}
            {step < 3
              ? <button className="button primary" onClick={next}>Tiếp tục</button>
              : <button className="button primary" disabled={sending || (method === "bank" && !receipt)} onClick={submit}>{sending ? "Đang gửi…" : "Gửi đơn"}</button>}
          </div>
        </div>
      </div>
    </>
  );
}
