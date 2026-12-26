import { getStore } from "@/lib/store";
import { fail, handle } from "@/lib/http";
import { detectImage } from "@/lib/validation";

// Serves product and QR images in local mode. Receipts are never reachable here.
export const GET = handle<{ params: Promise<{ path: string[] }> }>(async (_req, { params }) => {
  const bytes = await getStore().readFile("images", (await params).path.join("/"));
  if (!bytes) return fail("Không tìm thấy ảnh.", 404);
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": detectImage(bytes)?.mime ?? "application/octet-stream", "X-Content-Type-Options": "nosniff" } });
});
