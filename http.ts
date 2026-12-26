import "server-only";
import { NextResponse } from "next/server";
import { isAdmin } from "./auth";

export const fail = (message: string, status = 400, extra: object = {}) => NextResponse.json({ error: message, ...extra }, { status });

/** Wraps a handler so unexpected errors never leak details to the browser. */
export function handle<C>(fn: (req: Request, ctx: C) => Promise<Response>, admin = false) {
  return async (req: Request, ctx: C) => {
    try {
      if (req.method !== "GET") {
        const origin = req.headers.get("origin");
        if (origin && new URL(origin).host !== req.headers.get("host")) return fail("Yêu cầu không hợp lệ.", 403);
      }
      if (admin && !(await isAdmin())) return fail("Vui lòng đăng nhập lại.", 401);
      return await fn(req, ctx);
    } catch (error) {
      console.error(error);
      return fail("Có lỗi từ máy chủ. Vui lòng thử lại.", 500);
    }
  };
}
