export async function api(url: string, init?: RequestInit) {
  const res = await fetch(url, init).catch(() => { throw new Error("Mất kết nối. Vui lòng thử lại."); });
  const data = await res.json().catch(() => ({ error: "Có lỗi từ máy chủ." }));
  if (!res.ok) throw new Error(data.error);
  return data;
}
