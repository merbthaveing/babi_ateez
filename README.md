# Tiệm Mây — ứng dụng nhận đơn móc khoá, bưu thiếp

Next.js (App Router) + React + Supabase (Postgres, Storage, Auth) + Zod. Giao diện dùng font Lora (đi kèm dự án, không cần tải từ ngoài) và CSS thuần.

## Kiến trúc
- `app/` trang khách (`/f/[slug]`, `/cam-on/[id]`), trang quản trị (`/admin`) và API.
- `lib/pricing.ts`, `lib/validation.ts` dùng chung: trình duyệt hiển thị, máy chủ tính và kiểm tra lại.
- `lib/store.ts` lớp dữ liệu: Supabase khi đã cấu hình, nếu chưa thì ghi vào thư mục `.data` (chỉ để thử trên máy).
- Trình duyệt không truy cập trực tiếp cơ sở dữ liệu. Bảng bật RLS và không có chính sách công khai.

## 1. Chạy thử trên máy (chưa cần Supabase)
Cần Node.js 22 trở lên.

    npm install
    cp .env.example .env.local
    # điền ADMIN_PASSWORD (tự đặt) và SESSION_SECRET (ít nhất 32 ký tự)
    npm run dev

Mở http://localhost:3000/admin, bấm "Tạo biểu mẫu mới", chỉnh sản phẩm rồi bấm "Xuất bản".

## 2. Cấu hình Supabase
1. Tạo dự án tại https://supabase.com.
2. SQL Editor: chạy `supabase/schema.sql` rồi `supabase/storage.sql` (tạo kho `images` công khai và `receipts` riêng tư).
3. Authentication > Users > Add user: tạo tài khoản chủ tiệm (chọn tự xác nhận thư điện tử).
4. Authentication: tắt cho phép người lạ tự đăng ký.
5. Điền vào `.env.local`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`, `SESSION_SECRET`.

`SUPABASE_SERVICE_ROLE_KEY` là khoá bí mật: không đưa lên GitHub, không gửi cho ai.

## 3. Đưa lên mạng (Vercel)
1. Đẩy mã nguồn lên một kho GitHub riêng tư.
2. https://vercel.com > Add New > Project > chọn kho đó.
3. Thêm 5 biến môi trường ở mục 2 (không đặt `ADMIN_PASSWORD`, `ALLOW_LOCAL_STORE`).
4. Deploy. Đường dẫn gửi khách: nút "Sao chép đường dẫn" trong `/admin`.

## Quy tắc đã chọn
- Sản phẩm "bắt buộc": khách phải đặt ít nhất 1.
- Đơn đã huỷ không tính vào số món, doanh thu, đơn chờ xác minh.
- Đơn giữ nguyên tên và giá tại thời điểm đặt.
- Biểu mẫu đã có đơn thì không xoá được, chỉ đóng.
- Ảnh tối đa 4 MB (giới hạn dữ liệu gửi lên của Vercel).
- Xuất Excel/CSV theo biểu mẫu đang chọn. Nhập CSV vào Google Trang tính: bỏ chọn chuyển văn bản thành số để giữ số 0 đầu số điện thoại.

## Chưa có
- Đồng bộ trực tiếp Google Sheets (dùng tệp xuất).
- Chống đơn rác (nên thêm CAPTCHA nếu chia sẻ rộng). Giới hạn đăng nhập sai chỉ theo từng máy chủ.
- Tự xoá ảnh không còn dùng.

## Kiểm thử
    npm test              # tính giá, kiểm tra dữ liệu, xuất CSV
    npm run test:schema   # chạy schema.sql trên Postgres nhúng
    npm run test:e2e      # trình duyệt: COD và chuyển khoản (cần Python Playwright, máy chủ chế độ thử, thư mục .data trống)

Đã kiểm thử ở chế độ lưu trên máy. Phần kết nối Supabase thật (cơ sở dữ liệu, kho ảnh, đăng nhập) CHƯA được chạy với một dự án Supabase: hãy đặt thử một đơn COD và một đơn chuyển khoản sau khi cấu hình.
