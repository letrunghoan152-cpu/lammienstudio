/* Khoá kết nối kho dữ liệu của bản 2.
   Để trống hai dòng url và anonKey thì app chạy bản thử trên máy (claude-shim.js):
   dữ liệu chỉ nằm trong trình duyệt của từng người, không ai thấy của ai.

   Điền vào để chạy kho thật:
   - url, anonKey lấy ở Supabase → Project Settings → API.
     anonKey là khoá công khai, nằm trong mã trang là đúng thiết kế; chặn truy cập
     là việc của RLS trong v2/sql/lm-v2-schema.sql. Đừng bao giờ dán service_role vào đây.
   - Trước đó nhớ chạy v2/sql/lm-v2-schema.sql một lần trong SQL Editor. */
window.LM_SUPABASE = {
  url: "",
  anonKey: "",
  loginDomain: "erp.lammienstudio.com",   // gõ "phuong" là đăng nhập phuong@erp.lammienstudio.com
  bucket: "lm-assets",
};
