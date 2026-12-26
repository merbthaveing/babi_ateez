"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="page"><div className="card"><h2>Đã có lỗi xảy ra</h2><p>Vui lòng thử lại sau ít phút.</p>
      <button className="button primary" onClick={reset}>Thử lại</button></div></main>
  );
}
