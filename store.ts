import "server-only";
import { createClient } from "@supabase/supabase-js";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Form, Order } from "./types";

export type Bucket = "images" | "receipts";
export interface Store {
  listForms(): Promise<Form[]>;
  getForm(by: "id" | "slug", value: string): Promise<Form | null>;
  saveForm(form: Form): Promise<void>;
  deleteForm(id: string): Promise<void>;
  listOrders(): Promise<Order[]>;
  getOrder(by: "id" | "idempotencyKey", value: string): Promise<Order | null>;
  insertOrder(order: Order): Promise<boolean>; // false = duplicate idempotency key
  updateOrder(id: string, patch: Partial<Pick<Order, "paymentStatus" | "orderStatus">>): Promise<void>;
  saveFile(bucket: Bucket, name: string, bytes: Uint8Array, mime: string): Promise<string>;
  readFile(bucket: Bucket, name: string): Promise<Uint8Array | null>;
}

const toForm = (r: any): Form => ({ id: r.id, slug: r.slug, published: r.published, config: r.config, createdAt: r.created_at });
const toOrder = (r: any): Order => ({
  id: r.id, formId: r.form_id, idempotencyKey: r.idempotency_key, createdAt: r.created_at, customer: r.customer, items: r.items,
  totalQuantity: r.total_quantity, totalAmount: Number(r.total_amount), paymentMethod: r.payment_method,
  paymentStatus: r.payment_status, orderStatus: r.order_status, receiptPath: r.receipt_path,
});

function supabaseStore(url: string, key: string): Store {
  const db = createClient(url, key, { auth: { persistSession: false } });
  const check = <T extends { error: any }>(result: T) => { if (result.error) throw result.error; return result; };
  return {
    async listForms() { return check(await db.from("forms").select("*").order("created_at")).data!.map(toForm); },
    async getForm(by, value) {
      const { data } = check(await db.from("forms").select("*").eq(by, value).maybeSingle());
      return data ? toForm(data) : null;
    },
    async saveForm(f) { check(await db.from("forms").upsert({ id: f.id, slug: f.slug, published: f.published, config: f.config, created_at: f.createdAt })); },
    async deleteForm(id) { check(await db.from("forms").delete().eq("id", id)); },
    async listOrders() {
      // The API returns at most 1000 rows per request, so read in pages.
      const all: Order[] = [];
      for (let from = 0; ; from += 1000) {
        const { data } = check(await db.from("orders").select("*").order("created_at", { ascending: false }).order("id").range(from, from + 999));
        all.push(...data!.map(toOrder));
        if (data!.length < 1000) return all;
      }
    },
    async getOrder(by, value) {
      const { data } = check(await db.from("orders").select("*").eq(by === "id" ? "id" : "idempotency_key", value).maybeSingle());
      return data ? toOrder(data) : null;
    },
    async insertOrder(o) {
      const { error } = await db.from("orders").insert({
        id: o.id, form_id: o.formId, idempotency_key: o.idempotencyKey, created_at: o.createdAt, customer: o.customer, items: o.items,
        total_quantity: o.totalQuantity, total_amount: o.totalAmount, payment_method: o.paymentMethod,
        payment_status: o.paymentStatus, order_status: o.orderStatus, receipt_path: o.receiptPath,
      });
      if (error?.code === "23505") return false;
      if (error) throw error;
      return true;
    },
    async updateOrder(id, patch) {
      check(await db.from("orders").update({
        ...(patch.paymentStatus && { payment_status: patch.paymentStatus }),
        ...(patch.orderStatus && { order_status: patch.orderStatus }),
      }).eq("id", id));
    },
    async saveFile(bucket, name, bytes, mime) {
      check(await db.storage.from(bucket).upload(name, bytes, { contentType: mime }));
      return bucket === "images" ? db.storage.from(bucket).getPublicUrl(name).data.publicUrl : name;
    },
    async readFile(bucket, name) {
      const { data } = await db.storage.from(bucket).download(name);
      return data ? new Uint8Array(await data.arrayBuffer()) : null;
    },
  };
}

/** Trial mode for one computer: everything is written to the .data folder. */
function localStore(): Store {
  const root = path.join(process.cwd(), ".data");
  const file = path.join(root, "db.json");
  type Db = { forms: Form[]; orders: Order[] };
  const read = async (): Promise<Db> => {
    try { return JSON.parse(await fs.readFile(file, "utf8")); }
    catch (e: any) { if (e.code === "ENOENT") return { forms: [], orders: [] }; throw e; }
  };
  const global_ = globalThis as { storeQueue?: Promise<unknown> };
  // Writes run one at a time and replace the file atomically.
  const write = <T>(change: (db: Db) => T): Promise<T> => {
    const run = (global_.storeQueue ?? Promise.resolve()).then(async () => {
      const db = await read();
      const result = change(db);
      await fs.mkdir(root, { recursive: true });
      await fs.writeFile(file + ".tmp", JSON.stringify(db));
      await fs.rename(file + ".tmp", file);
      return result;
    });
    global_.storeQueue = run.catch(() => {});
    return run;
  };
  const filePath = (bucket: Bucket, name: string) => path.join(root, bucket, path.basename(name));
  return {
    async listForms() { return (await read()).forms; },
    async getForm(by, value) { return (await read()).forms.find((f) => f[by] === value) ?? null; },
    saveForm: (form) => write((db) => {
      const i = db.forms.findIndex((f) => f.id === form.id);
      if (i < 0) db.forms.push(form); else db.forms[i] = form;
    }),
    deleteForm: (id) => write((db) => { db.forms = db.forms.filter((f) => f.id !== id); }),
    async listOrders() { return (await read()).orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)); },
    async getOrder(by, value) { return (await read()).orders.find((o) => o[by] === value) ?? null; },
    insertOrder: (order) => write((db) => {
      if (db.orders.some((o) => o.idempotencyKey === order.idempotencyKey)) return false;
      db.orders.push(order);
      return true;
    }),
    updateOrder: (id, patch) => write((db) => { Object.assign(db.orders.find((o) => o.id === id) ?? {}, patch); }),
    async saveFile(bucket, name, bytes) {
      await fs.mkdir(path.join(root, bucket), { recursive: true });
      await fs.writeFile(filePath(bucket, name), bytes);
      return bucket === "images" ? `/files/${name}` : name;
    },
    async readFile(bucket, name) { return fs.readFile(filePath(bucket, name)).catch(() => null); },
  };
}

export function getStore(): Store {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, NODE_ENV, ALLOW_LOCAL_STORE } = process.env;
  if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) return supabaseStore(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  if (NODE_ENV === "production" && ALLOW_LOCAL_STORE !== "1") throw new Error("Chưa cấu hình Supabase.");
  return localStore();
}
