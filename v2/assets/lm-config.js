/* Chọn kho dữ liệu cho bản 2. Ba đường, xét theo thứ tự này:

   1. Điền url và anonKey của Supabase  → chạy trên Supabase, có đăng nhập.
      Lấy ở Supabase → Project Settings → API. Nhớ chạy v2/sql/lm-v2-schema.sql
      một lần trong SQL Editor trước. anonKey là khoá công khai, nằm trong mã
      trang là đúng thiết kế — chặn truy cập là việc của RLS trong tệp SQL đó.
      Tuyệt đối không dán service_role vào đây.

   2. Để trống, nhưng mở trang bằng server/lam-mien.mjs → chạy trên máy chủ
      riêng của studio: SQLite, đăng nhập, kho ảnh. Không cần sửa gì ở đây.

   3. Để trống và mở bằng máy chủ tĩnh → bản thử trong máy (claude-shim.js),
      dữ liệu chỉ nằm trong trình duyệt của từng người. */
window.LM_KHO = {
  supabase: {
    url: "",
    anonKey: "",
  },
  loginDomain: "erp.lammienstudio.com",   // gõ "phuong" là đăng nhập phuong@erp.lammienstudio.com
  bucket: "lm-assets",
};
