-- ============================================================
--  Lam Miên: màn Cài đặt → Google Drive
--  Chạy SAU lm-drive.sql, lm-drive-the.sql và lm-album.sql.
--  Chạy lại được nhiều lần, không mất dữ liệu.
--
--  Vì sao tên hàm bắt đầu bằng lm_kho_ chứ không phải lm_drive_:
--  cuối lm-drive.sql có vòng lặp thu hồi quyền của MỌI hàm lm_drive_%, chỉ để
--  lại cho máy đồng bộ. Hàm nào trình duyệt phải gọi được thì đặt tên khác đi,
--  giống lm_kho_cay và lm_kho_sua đã làm.
-- ============================================================

-- Thư mục tổng do chủ studio chọn trong app. Trống thì máy đồng bộ lấy cài đặt
-- sẵn trên Cloudflare (THU_MUC_TONG), nên đang chạy dở cũng không đứt.
alter table lm_drive_tt add column if not exists goc_dat text;

-- ---------- 1. Màn hình đọc ----------
-- Trả email tài khoản Google đang nối. TUYỆT ĐỐI không trả cột ma (refresh token):
-- bảng lm_drive_the cố ý khoá kín, hàm này là cái cửa sổ duy nhất nhìn vào nó.
create or replace function lm_kho_drive() returns jsonb
  language sql stable security definer set search_path = public as
$$ select case when (select lm_is_owner()) then jsonb_build_object(
     'email',   (select email from lm_drive_the where id = 1),
     'noi_luc', (select luc   from lm_drive_the where id = 1),
     'goc_dat', (select goc_dat from lm_drive_tt where id = 1)) end $$;

-- ---------- 2. Đổi thư mục tổng ----------
-- Chỉ ghi ý muốn. Lượt đồng bộ sau thấy khác thư mục đang theo dõi thì tự quét
-- lại từ đầu (xem chay() trong src/dong-bo.js), nên ở đây không đụng gì tới
-- danh sách tệp cũ — lỡ tay chọn nhầm, chọn lại là xong.
create or replace function lm_kho_drive_goc(p_id text) returns void
  language plpgsql security definer set search_path = public as
$$ begin
     if not (select lm_is_owner()) then
       raise exception 'Chỉ chủ studio đổi được thư mục đồng bộ' using errcode = '42501';
     end if;
     if p_id is null or p_id !~ '^[A-Za-z0-9_-]{10,}$' then
       raise exception 'Mã thư mục Drive không đúng';
     end if;
     update lm_drive_tt set goc_dat = p_id where id = 1;
   end $$;

-- ---------- 3. Ngắt kết nối ----------
-- Bỏ quyền vào Drive. Ảnh trên Drive không mất gì, danh sách tệp cũ vẫn còn,
-- chỉ là thôi cập nhật cho tới khi nối lại ở trang /noi.
create or replace function lm_kho_drive_ngat() returns void
  language plpgsql security definer set search_path = public as
$$ begin
     if not (select lm_is_owner()) then
       raise exception 'Chỉ chủ studio ngắt được kết nối' using errcode = '42501';
     end if;
     delete from lm_drive_the where id = 1;
   end $$;

-- ---------- 4. Máy đồng bộ hỏi lại ----------
-- Worker lammien-sync gọi hàm này KÈM PHIÊN của người đang bấm nút, để biết có
-- đúng là chủ studio không. Worker không tự quyết, giống cách /sua hỏi lm_kho_sua.
create or replace function lm_kho_drive_chu() returns boolean
  language sql stable security definer set search_path = public as
$$ select coalesce((select lm_is_owner()), false) $$;

-- ---------- 5. Quyền ----------
revoke all on function lm_kho_drive(), lm_kho_drive_goc(text), lm_kho_drive_ngat(), lm_kho_drive_chu()
  from public, anon;
grant execute on function lm_kho_drive(), lm_kho_drive_goc(text), lm_kho_drive_ngat(), lm_kho_drive_chu()
  to authenticated;

-- ---------- 6. Vé mở trang nối Google ----------
-- Trang cdn/noi ai mở cũng được (Google gọi ngược về đó, không mang theo phiên
-- của app). Trước đây nó tự vệ bằng cách chỉ nhận đúng một địa chỉ Gmail ghi
-- cứng trong wrangler.toml — nên "đổi sang tài khoản khác" thật ra không đổi
-- được. Nay nó đòi một tấm vé mà CHỈ chủ studio xin được, dùng một lần, sống
-- 10 phút; nhờ vậy bỏ được khoá cứng kia và chọn Gmail nào cũng nối được.
alter table lm_drive_tt add column if not exists ve jsonb;

create or replace function lm_kho_drive_ve() returns text
  language plpgsql security definer set search_path = public as
$$ declare m text; begin
     if not (select lm_is_owner()) then
       raise exception 'Chi chu studio noi duoc Google Drive' using errcode = '42501';
     end if;
     m := gen_random_uuid()::text;
     update lm_drive_tt
        set ve = jsonb_build_object('ma', m, 'het', extract(epoch from now())::bigint + 600)
      where id = 1;
     return m;
   end $$;

-- Máy đồng bộ hỏi bằng khoá máy chủ. Dùng rồi là xoá: một vé chỉ mở được một lần.
create or replace function lm_drive_ve_dung(p_ma text) returns boolean
  language plpgsql security definer set search_path = public as
$$ declare ok boolean; begin
     select ve->>'ma' = p_ma and (ve->>'het')::bigint > extract(epoch from now())::bigint
       into ok from lm_drive_tt where id = 1;
     if coalesce(ok, false) then update lm_drive_tt set ve = null where id = 1; end if;
     return coalesce(ok, false);
   end $$;

revoke all on function lm_kho_drive_ve(), lm_drive_ve_dung(text) from public, anon, authenticated;
grant execute on function lm_kho_drive_ve() to authenticated;
grant execute on function lm_drive_ve_dung(text) to service_role;

-- ---------- 7. Thư mục này chọn dưới tài khoản nào ----------
-- Đổi tài khoản Google KHÔNG tự đổi thư mục: ảnh vẫn nằm nguyên chỗ cũ. Nhưng
-- người dùng dễ tưởng là đổi theo, nên app phải hỏi lại. Ghi lại thư mục đang
-- dùng được chốt dưới tài khoản nào; khác tài khoản đang nối thì app nhắc.
alter table lm_drive_tt add column if not exists goc_tk text;

create or replace function lm_kho_drive_giu_goc() returns void
  language plpgsql security definer set search_path = public as
$$ begin
     if not (select lm_is_owner()) then
       raise exception 'Chi chu studio chot duoc thu muc dong bo' using errcode = '42501';
     end if;
     update lm_drive_tt set goc_tk = (select email from lm_drive_the where id = 1) where id = 1;
   end $$;

revoke all on function lm_kho_drive_giu_goc() from public, anon;
grant execute on function lm_kho_drive_giu_goc() to authenticated;

-- lm_kho_drive() trả thêm goc_tk, lm_kho_drive_goc() chốt luôn tài khoản hiện tại
create or replace function lm_kho_drive() returns jsonb
  language sql stable security definer set search_path = public as
$$ select case when (select lm_is_owner()) then jsonb_build_object(
     'email',   (select email from lm_drive_the where id = 1),
     'noi_luc', (select luc   from lm_drive_the where id = 1),
     'goc_dat', (select goc_dat from lm_drive_tt where id = 1),
     'goc_tk',  (select goc_tk  from lm_drive_tt where id = 1)) end $$;

create or replace function lm_kho_drive_goc(p_id text) returns void
  language plpgsql security definer set search_path = public as
$$ begin
     if not (select lm_is_owner()) then
       raise exception 'Chi chu studio doi duoc thu muc dong bo' using errcode = '42501';
     end if;
     if p_id is null or p_id !~ '^[A-Za-z0-9_-]{10,}$' then
       raise exception 'Ma thu muc Drive khong dung';
     end if;
     update lm_drive_tt
        set goc_dat = p_id,
            goc_tk  = (select email from lm_drive_the where id = 1)
      where id = 1;
   end $$;

-- ---------- 8. Đổi tài khoản Google thì phải quét lại toàn bộ ----------
-- 27/12/2026: đổi sang một tài khoản chỉ xem được 865 trên 143.625 mục, mà
-- đồng bộ gia tăng (/changes) không hề lộ ra — phải quét toàn bộ mới biết.
-- Nên từ nay hễ đổi tài khoản là tự đặt cờ, lượt đồng bộ sau quét lại hết.
alter table lm_drive_tt add column if not exists quet_lai boolean not null default false;

create or replace function lm_drive_the_ghi(p_ma text, p_email text) returns void
  language plpgsql set search_path = public as
$$ declare cu text; begin
     select email into cu from lm_drive_the where id = 1;
     insert into lm_drive_the (id, ma, email) values (1, p_ma, p_email)
       on conflict (id) do update set ma = excluded.ma, email = excluded.email, luc = now();
     if cu is distinct from p_email then
       update lm_drive_tt set quet_lai = true where id = 1;
     end if;
   end $$;
revoke all on function lm_drive_the_ghi(text, text) from public, anon, authenticated;
grant execute on function lm_drive_the_ghi(text, text) to service_role;

-- Bắt đầu quét là coi như đã nhận lời, bỏ cờ đi
create or replace function lm_drive_bat_dau(p_goc text, p_ten text, p_token text) returns void
  language plpgsql set search_path = public as
$$ begin
     update lm_drive_tt set goc = p_goc, luot = luot + 1, dang_quet = true, bu_them = 0, bo_di = 0,
            quet_lai = false, trang_token = coalesce(p_token, trang_token) where id = 1;
     delete from lm_drive_viec where so is not null;
     insert into lm_drive_files (id, cha, ten, loai, luot)
       select p_goc, null, p_ten, 'thu_muc', luot from lm_drive_tt
       on conflict (id) do update set luot = excluded.luot, da_xoa = false, cha = null, ten = excluded.ten;
     insert into lm_drive_viec (ids) values (array[p_goc]);
   end $$;
revoke all on function lm_drive_bat_dau(text, text, text) from public, anon, authenticated;
grant execute on function lm_drive_bat_dau(text, text, text) to service_role;
