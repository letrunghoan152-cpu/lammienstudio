/* Chọn kho dữ liệu cho bản 2. Ba đường, xét theo thứ tự này:

   1. Điền url và anonKey của Supabase  → chạy trên Supabase, có đăng nhập.
      Lấy ở Supabase → Project Settings → API. Nhớ chạy v2/sql/lm-v2-schema.sql
      một lần trong SQL Editor trước. anonKey là khoá công khai, nằm trong mã
      trang là đúng thiết kế — chặn truy cập là việc của RLS trong tệp SQL đó.
      Tuyệt đối không dán service_role vào đây.

   2. Để trống, nhưng mở trang bằng server/lam-mien.mjs → chạy trên máy chủ
      riêng của studio: SQLite, đăng nhập, kho ảnh. Không cần sửa gì ở đây.

   3. Để trống và mở bằng máy chủ tĩnh → bản thử trong máy (claude-shim.js),
      dữ liệu chỉ nằm trong trình duyệt của từng người.

   Muốn xem thử mà không đụng dữ liệu thật: mở trên máy mình với đuôi ?demo,
   ví dụ http://localhost:8787/?demo. Chỉ có tác dụng ở localhost. */
window.LM_KHO = {
  supabase: {
    url: "https://nhwuyoeegzzzfqsdwgmd.supabase.co",
    anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5od3V5b2VlZ3p6emZxc2R3Z21kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODEyODMwMDgsImV4cCI6MjA5Njg1OTAwOH0.u8ro27z5jM1ywJZZo2AOiI9anYzYjP-e760zB9rM69g",
  },
  loginDomain: "erp.lammienstudio.com",   // gõ "phuong" là đăng nhập phuong@erp.lammienstudio.com
  bucket: "lm-assets",
};
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("demo")) {
  window.LM_KHO = { demo: true };
}
