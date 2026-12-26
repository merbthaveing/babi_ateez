import "@fontsource/lora/400.css";
import "@fontsource/lora/400-italic.css";
import "@fontsource/lora/600.css";
import "@fontsource/lora/600-italic.css";
import "./globals.css";

export const metadata = { title: "Tiệm Mây", description: "Đặt móc khoá, bưu thiếp và những món nhỏ xinh." };
export const viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <div className="bubbles" aria-hidden="true">
          <i /><i /><i /><i /><i /><b>✦</b><b>✧</b><b>✦</b><b>✧</b>
        </div>
        {children}
      </body>
    </html>
  );
}
