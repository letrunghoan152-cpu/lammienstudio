/* Lam Miên bản 2 — quản lý tài khoản (Supabase Edge Function "lm-tai-khoan").

   Tạo tài khoản, đặt mật khẩu, khoá và xoá đều cần khoá quản trị của Supabase.
   Khoá đó chỉ nằm ở đây, trên máy chủ, do Supabase tự cấp qua biến môi trường.
   Trang web chỉ gửi phiên đăng nhập của người đang bấm; hàm này tự kiểm người đó
   có đúng là chủ studio đang hoạt động không rồi mới làm.

   Màn dùng nó: Cài đặt → Tài khoản truy cập (user.thanhVien trong lm-supabase.js).
   Đổi tệp này xong phải deploy lại hàm, deploy.sh không đụng tới nó. */
import { createClient } from "npm:@supabase/supabase-js@2";
import { taoXuLy } from "./xu-ly.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

Deno.serve(taoXuLy(admin));
