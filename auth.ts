import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

export const SESSION_COOKIE = "admin_session";
export const SESSION_SECONDS = 60 * 60 * 12;

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("SESSION_SECRET phải có ít nhất 32 ký tự.");
  return value;
}
const sign = (data: string) => createHmac("sha256", secret()).update(data).digest("hex");
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function createSession() {
  const expires = String(Date.now() + SESSION_SECONDS * 1000);
  return `${expires}.${sign(expires)}`;
}
export async function isAdmin() {
  const [expires, signature] = ((await cookies()).get(SESSION_COOKIE)?.value ?? "").split(".");
  return !!signature && same(signature, sign(expires)) && Number(expires) > Date.now();
}
export async function requireAdmin() { if (!(await isAdmin())) redirect("/admin/login"); }

export async function checkPassword(email: string, password: string) {
  const { SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (SUPABASE_URL) {
    if (!SUPABASE_ANON_KEY || !ADMIN_EMAIL || email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) return false;
    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
    return !(await client.auth.signInWithPassword({ email, password })).error;
  }
  return !!ADMIN_PASSWORD && same(sign(password), sign(ADMIN_PASSWORD));
}
