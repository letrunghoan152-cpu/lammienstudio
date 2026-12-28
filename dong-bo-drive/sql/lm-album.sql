-- ============================================================
--  Lam Miên: album của khách
--  Chạy SAU lm-v2-schema.sql và lm-drive.sql. Chạy lại nhiều lần được.
--  Chỉ thêm bảng mới, không sửa lm_docs.
-- ============================================================
create table if not exists lm_album (
  id           uuid primary key default gen_random_uuid(),
  thu_muc      text not null unique,             -- lm_drive_files.id của thư mục album
  thu_muc_hk   text,                             -- thư mục "Hậu kỳ" bên trong
  booking_id   text not null unique,             -- lm_docs('bookings', id): một album một booking
  ma           text not null unique,             -- phần cuối của link gửi khách
  trang_thai   text not null default 'xem' check (trang_thai in ('xem','chon','xong','hk','sg','giao')),
  bat_link     boolean not null default true,
  cho_tai      boolean not null default true,
  toi_da       int check (toi_da > 0),           -- trống = không giới hạn
  ma_mo        text,
  het_han      date,
  han_tra      date,
  bia          text,                             -- lm_drive_files.id
  bia_x        int not null default 50 check (bia_x between 0 and 100),
  an           text[] not null default '{}',     -- thư mục con khách không được xem
  loi_nhan     text,
  tao_luc      timestamptz not null default now(),
  cap_nhat     timestamptz not null default now()
);
create table if not exists lm_album_chon (
  album_id uuid not null references lm_album(id) on delete cascade,
  file_id  text not null,
  ghi_chu  text,
  luc      timestamptz not null default now(),
  primary key (album_id, file_id)
);
create table if not exists lm_album_nhat_ky (
  id bigserial primary key, album_id uuid not null references lm_album(id) on delete cascade,
  luc timestamptz not null default now(), ai text not null, noi_dung text not null,
  la_tin boolean not null default false          -- true: tin trao đổi; false: hệ thống tự ghi
);
create index if not exists lm_album_nk_idx on lm_album_nhat_ky (album_id, id desc);
create table if not exists lm_album_bao (
  id bigserial primary key, album_id uuid not null references lm_album(id) on delete cascade,
  den text not null check (den in ('hauky','sale')),   -- app lọc tiếp theo phân công của booking
  noi_dung text not null, luc timestamptz not null default now(), da_doc uuid[] not null default '{}'
);

create or replace function lm_album_ten_tt(k text) returns text language sql immutable as
$$ select case k when 'xem' then 'Chờ khách xem' when 'chon' then 'Khách đang chọn' when 'xong' then 'Khách chọn xong'
     when 'hk' then 'Đang hậu kỳ' when 'sg' then 'Sẵn sàng bàn giao' when 'giao' then 'Đã bàn giao' end $$;

-- ve: vé của khách, chỉ phát khi đúng mã mở album. ve_thu: vé để studio bấm "Xem như khách", không bao giờ gửi cho khách.
alter table lm_album add column if not exists ve     text not null default replace(gen_random_uuid()::text, '-', '');
alter table lm_album add column if not exists ve_thu text not null default replace(gen_random_uuid()::text, '-', '');
create or replace function lm_album_truoc_ghi() returns trigger language plpgsql set search_path = public as
$$ begin
     new.cap_nhat := now(); new.ma_mo := nullif(trim(new.ma_mo), '');
     if new.ma_mo is distinct from old.ma_mo then new.ve := replace(gen_random_uuid()::text, '-', ''); end if;   -- đổi mã thì ai vào bằng mã cũ phải nhập lại
     return new;
   end $$;
drop trigger if exists lm_album_truoc_ghi on lm_album;
create trigger lm_album_truoc_ghi before update on lm_album for each row execute function lm_album_truoc_ghi();
-- Những lần nhập sai mã, để chặn dò mã
create table if not exists lm_album_sai (album_id uuid not null references lm_album(id) on delete cascade, ip text not null, luc timestamptz not null default now());
create index if not exists lm_album_sai_idx on lm_album_sai (album_id, luc);

-- Những ảnh, video trong p_ids mà khách của album này được thấy: nằm trong album, không thuộc thư mục ẩn,
-- và ảnh hậu kỳ thì chỉ khi đã sẵn sàng bàn giao.
create or replace function lm_khach_thay(p_album uuid, p_ids text[]) returns setof lm_drive_files
  language sql stable set search_path = public as
$$ with recursive a as (select * from lm_album where id = p_album), len as (
     select f.id as muc, f.cha, array[f.id] as duong from lm_drive_files f where f.id = any(p_ids) and f.loai in ('anh','video') and not f.da_xoa
     union all
     select l.muc, f.cha, l.duong || f.id from len l join lm_drive_files f on f.id = l.cha, a
       where not f.da_xoa and not f.id = any(l.duong) and not a.thu_muc = any(l.duong))
   select f.* from len l join lm_drive_files f on f.id = l.muc, a
     where a.thu_muc = any(l.duong) and not l.duong && a.an
       and (a.thu_muc_hk is null or a.trang_thai in ('sg','giao') or not a.thu_muc_hk = any(l.duong)) $$;

-- Các thư mục khách được thấy
create or replace function lm_khach_tm(p_album uuid) returns table (id text, cha text, ten text, hk boolean)
  language sql stable set search_path = public as
$$ with recursive a as (select * from lm_album where lm_album.id = p_album), tm as (
     select f.id, f.cha, f.ten, false as hk from lm_drive_files f, a where f.id = a.thu_muc and not f.da_xoa
     union all
     select f.id, f.cha, f.ten, tm.hk or f.id is not distinct from a.thu_muc_hk from tm join lm_drive_files f on f.cha = tm.id, a
       where f.loai = 'thu_muc' and not f.da_xoa and not f.id = any(a.an)
         and (f.id is distinct from a.thu_muc_hk or a.trang_thai in ('sg','giao')))
   select * from tm $$;

create or replace function lm_album_so_hk(p_album uuid) returns int
  language sql stable set search_path = public as
$$ with recursive tm as (
     select f.id from lm_drive_files f join lm_album a on a.thu_muc_hk = f.id where a.id = p_album and not f.da_xoa
     union all select f.id from lm_drive_files f join tm on f.cha = tm.id where f.loai = 'thu_muc' and not f.da_xoa)
   select count(*)::int from lm_drive_files f join tm on f.cha = tm.id where f.loai in ('anh','video') and not f.da_xoa $$;

-- Đổi trạng thái, ghi nhật ký, báo đúng người. KHÔNG đụng trạng thái buổi chụp (vì liên quan tiền công).
-- p_lui: studio bấm "Hoàn tác" ngay sau khi đổi, nên gỡ luôn thông báo vừa gửi.
drop function if exists lm_album_doi_tt(uuid, text, text);
-- Đổi trạng thái album. Tách làm hai: hàm _lam chỉ làm việc, hàm ngoài kiểm quyền
-- nhân sự rồi mới gọi vào.
-- 28/12/2026: trước đây chỉ có một hàm kèm sẵn phần kiểm quyền, mà lm_khach_mo
-- cũng gọi nó khi KHÁCH vào album lần đầu (xem → chon). Khách không có phiên nhân
-- sự nên lm_anh_co('anh.album') trả false, hàm ném KHONG_DU_QUYEN, worker không
-- hiểu mã đó nên trả 503 "Máy chủ đang bận" — khách không vào được album của mình.
create or replace function lm_album_doi_tt_lam(p_album uuid, p_moi text, p_ai text, p_lui boolean default false) returns text
  language plpgsql security definer set search_path = public as
$$ declare cu text; n int; begin
     select trang_thai into cu from lm_album where id = p_album for update;
     if cu is null then raise exception 'Không có album này'; end if;
     if cu = p_moi then return cu; end if;
     if p_moi = 'sg' and not p_lui and lm_album_so_hk(p_album) = 0 then raise exception 'CHUA_CO_ANH_HK'; end if;
     update lm_album set trang_thai = p_moi where id = p_album;
     insert into lm_album_nhat_ky (album_id, ai, noi_dung) values (p_album, p_ai, format(case when p_lui then 'hoàn tác về “%s”' else 'chuyển sang “%s”' end, lm_album_ten_tt(p_moi)));
     if p_lui then delete from lm_album_bao where album_id = p_album and luc > now() - interval '2 minutes'; return p_moi; end if;
     select count(*) into n from lm_album_chon where album_id = p_album;
     if p_moi = 'xong' then insert into lm_album_bao (album_id, den, noi_dung) values (p_album, 'hauky', format('Khách chọn xong %s ảnh, chờ bạn nhận hậu kỳ', n));
     elsif p_moi = 'chon' and cu in ('xong','hk','sg','giao') then insert into lm_album_bao (album_id, den, noi_dung) values (p_album, 'hauky', 'Album mở lại cho khách chọn, tạm dừng sửa');
     elsif p_moi = 'sg' then insert into lm_album_bao (album_id, den, noi_dung) values (p_album, 'sale', 'Ảnh sẵn sàng bàn giao, gửi khách giúp nhé');
     elsif p_moi = 'giao' then insert into lm_album_bao (album_id, den, noi_dung) values (p_album, 'sale', 'Album đã bàn giao xong'); end if;
     return p_moi;
   end $$;

-- Nhân sự bấm đổi trạng thái: kiểm quyền trước đã.
create or replace function lm_album_doi_tt(p_album uuid, p_moi text, p_ai text, p_lui boolean default false) returns text
  language plpgsql security definer set search_path = public as
$$ begin
     if not lm_anh_al(p_album) then raise exception 'KHONG_DU_QUYEN' using errcode = '42501'; end if;
     -- Sale theo suốt vòng đời album; hậu kỳ chỉ bấm được từ "Đang hậu kỳ" trở đi
     if not (lm_anh_co('anh.album') or lm_anh_co('anh.hauky') and p_moi in ('hk', 'sg', 'giao')) then
       raise exception 'KHONG_DU_QUYEN' using errcode = '42501'; end if;
     return lm_album_doi_tt_lam(p_album, p_moi, p_ai, p_lui);
   end $$;

-- Khách thả hoặc bỏ tim. Khoá dòng album để hai máy cùng bấm không vượt số ảnh cho phép.
create or replace function lm_album_tim(p_album uuid, p_file text, p_chon boolean) returns int
  language plpgsql set search_path = public as
$$ declare a lm_album; n int; begin
     select * into a from lm_album where id = p_album for update;
     if a.id is null or not a.bat_link or a.het_han < (now() at time zone 'Asia/Ho_Chi_Minh')::date then raise exception 'LINK_DONG'; end if;
     if a.trang_thai not in ('xem','chon') then raise exception 'DA_KHOA'; end if;
     if p_chon then
       if not exists (select 1 from lm_khach_thay(p_album, array[p_file]) where loai = 'anh') then raise exception 'NGOAI_ALBUM'; end if;
       -- Chỉ đếm ảnh khách còn thấy: ảnh đã bị xoá trên Drive hay bị ẩn không chiếm chỗ
       select count(*) into n from lm_khach_thay(p_album, array(select file_id from lm_album_chon where album_id = p_album and file_id <> p_file));
       if a.toi_da is not null and n >= a.toi_da then raise exception 'DU_SO_ANH'; end if;
       insert into lm_album_chon (album_id, file_id) values (p_album, p_file) on conflict do nothing;
     else delete from lm_album_chon where album_id = p_album and file_id = p_file; end if;
     select count(*) into n from lm_khach_thay(p_album, array(select file_id from lm_album_chon where album_id = p_album)); return n;
   end $$;

-- Khách bấm "Gửi cho studio"
create or replace function lm_album_gui(p_album uuid, p_loi_nhan text) returns void
  language plpgsql set search_path = public as
$$ declare a lm_album; begin
     select * into a from lm_album where id = p_album for update;
     if a.id is null or not a.bat_link or a.het_han < (now() at time zone 'Asia/Ho_Chi_Minh')::date then raise exception 'LINK_DONG'; end if;
     if a.trang_thai not in ('xem','chon') then raise exception 'DA_KHOA'; end if;
     if not exists (select 1 from lm_album_chon where album_id = p_album) then raise exception 'CHUA_CHON'; end if;
     if nullif(trim(p_loi_nhan), '') is not null then
       update lm_album set loi_nhan = trim(p_loi_nhan) where id = p_album;
       insert into lm_album_nhat_ky (album_id, ai, noi_dung, la_tin) values (p_album, 'Khách', trim(p_loi_nhan), true);
     end if;
     perform lm_album_doi_tt(p_album, 'xong', 'Khách');
   end $$;

-- ---------- Trang khách ----------
-- Chỉ máy chủ gọi (service_role). Khách đưa mã trên link và vé, không bao giờ đọc thẳng bảng.
create or replace function lm_khach_album(p_ma text, p_ve text) returns lm_album
  language plpgsql stable set search_path = public as
$$ declare a lm_album; begin
     select x.* into a from lm_album x join lm_drive_files f on f.id = x.thu_muc and not f.da_xoa where x.ma = p_ma;
     if a.id is null then raise exception 'KHONG_CO'; end if;
     if p_ve = a.ve_thu then return a; end if;
     if not a.bat_link then raise exception 'LINK_DONG'; end if;
     if a.het_han < (now() at time zone 'Asia/Ho_Chi_Minh')::date then raise exception 'HET_HAN'; end if;
     if p_ve is distinct from a.ve then raise exception 'CAN_MA'; end if;
     return a;
   end $$;

-- p_vao = false: chỉ lấy trang bìa. p_vao = true: khách bấm "Xem ảnh", cần đúng mã nếu album có mã.
-- Trả lỗi trong kết quả chứ không ném lỗi, để lần nhập sai được ghi lại.
create or replace function lm_khach_mo(p_ma text, p_ma_mo text, p_ve text, p_ip text, p_vao boolean) returns jsonb
  language plpgsql set search_path = public as
$$ declare a lm_album; b jsonb; v_thu boolean; r jsonb; v_bia lm_drive_files; begin
     select x.* into a from lm_album x join lm_drive_files f on f.id = x.thu_muc and not f.da_xoa where x.ma = p_ma for update of x;
     if a.id is null then return '{"loi":"KHONG_CO"}'; end if;
     v_thu := coalesce(p_ve = a.ve_thu, false);
     if not v_thu and not a.bat_link then return '{"loi":"LINK_DONG"}'; end if;
     if not v_thu and a.het_han < (now() at time zone 'Asia/Ho_Chi_Minh')::date then return '{"loi":"HET_HAN"}'; end if;
     if p_vao and not v_thu and a.ma_mo is not null and p_ve is distinct from a.ve then
       if (select count(*) filter (where ip = p_ip and luc > now() - interval '15 minutes') >= 8 or count(*) >= 60
             from lm_album_sai where album_id = a.id and luc > now() - interval '1 hour') then return '{"loi":"CHO"}'; end if;
       if nullif(trim(p_ma_mo), '') is null then return '{"loi":"CAN_MA"}'; end if;
       if trim(p_ma_mo) <> a.ma_mo then
         delete from lm_album_sai where luc < now() - interval '1 day';
         insert into lm_album_sai (album_id, ip) values (a.id, p_ip); return '{"loi":"SAI_MA"}'; end if;
     end if;
     if p_vao and not v_thu and a.trang_thai = 'xem' then a.trang_thai := lm_album_doi_tt_lam(a.id, 'chon', 'Khách'); end if;
     select data into b from lm_docs where col = 'bookings' and id = a.booking_id;
     select * into v_bia from lm_khach_thay(a.id, array[a.bia]) where loai = 'anh';
     if v_bia.id is null then
       select f.* into v_bia from lm_drive_files f join lm_khach_tm(a.id) t on t.id = f.cha where f.loai = 'anh' and not f.da_xoa and not t.hk order by t.ten, f.ten limit 1; end if;
     r := jsonb_build_object('thu', v_thu, 'kh', coalesce(nullif(b->>'customer', ''), (select ten from lm_drive_files where id = a.thu_muc)), 'ngay', b->>'date',
       'tt', a.trang_thai, 'toi_da', a.toi_da, 'han_tra', a.han_tra, 'bia_x', a.bia_x, 'can_ma', a.ma_mo is not null and not v_thu and p_ve is distinct from a.ve,
       'bia', case when v_bia.id is not null then jsonb_build_object('id', v_bia.id, 'ten', v_bia.ten, 'md5', v_bia.md5, 'sua_luc', v_bia.sua_luc) end,
       'so_anh', (select count(*) from lm_drive_files f join lm_khach_tm(a.id) t on t.id = f.cha where f.loai = 'anh' and not f.da_xoa and not t.hk));
     if not p_vao then return r; end if;
     return r || jsonb_build_object('ve', case when v_thu then a.ve_thu else a.ve end, 'cho_tai', a.cho_tai, 'loi_nhan', a.loi_nhan, 'goc', a.thu_muc,
       'tm', (select coalesce(jsonb_agg(jsonb_build_array(t.id, t.cha, t.ten, t.hk)), '[]') from lm_khach_tm(a.id) t),
       'tep', (select coalesce(jsonb_agg(jsonb_build_array(f.id, f.cha, f.ten, f.loai = 'video', f.kich_thuoc)), '[]') from lm_drive_files f join lm_khach_tm(a.id) t on t.id = f.cha where f.loai in ('anh','video') and not f.da_xoa),
       'chon', (select coalesce(jsonb_agg(jsonb_build_array(c.file_id, c.ghi_chu) order by c.luc), '[]') from lm_album_chon c where c.album_id = a.id
                  and c.file_id in (select id from lm_khach_thay(a.id, array(select file_id from lm_album_chon where album_id = a.id)))));
   end $$;

-- Tệp mà khách được lấy link xem hoặc tải
create or replace function lm_khach_tep(p_ma text, p_ve text, p_ids text[], p_tai boolean) returns jsonb
  language plpgsql stable set search_path = public as
$$ declare a lm_album := lm_khach_album(p_ma, p_ve); begin
     if p_tai and not a.cho_tai then raise exception 'KHONG_CHO_TAI'; end if;
     return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'ten', ten, 'md5', md5, 'sua_luc', sua_luc)), '[]') from lm_khach_thay(a.id, p_ids));
   end $$;

create or replace function lm_khach_sua(p_ma text, p_ve text) returns uuid
  language plpgsql stable set search_path = public as
$$ declare a lm_album := lm_khach_album(p_ma, p_ve); begin
     if p_ve = a.ve_thu then raise exception 'XEM_THU'; end if; return a.id;
   end $$;
create or replace function lm_khach_tim(p_ma text, p_ve text, p_file text, p_chon boolean) returns int
  language sql set search_path = public as $$ select lm_album_tim(lm_khach_sua(p_ma, p_ve), p_file, p_chon) $$;
create or replace function lm_khach_gui(p_ma text, p_ve text, p_loi_nhan text) returns void
  language sql set search_path = public as $$ select lm_album_gui(lm_khach_sua(p_ma, p_ve), left(p_loi_nhan, 2000)) $$;
create or replace function lm_khach_ghi(p_ma text, p_ve text, p_file text, p_chu text) returns void
  language plpgsql set search_path = public as
$$ declare v uuid := lm_khach_sua(p_ma, p_ve); begin
     perform 1 from lm_album where id = v and trang_thai in ('xem','chon') for update;
     if not found then raise exception 'DA_KHOA'; end if;
     update lm_album_chon set ghi_chu = nullif(trim(left(p_chu, 500)), '') where album_id = v and file_id = p_file;
     if not found then raise exception 'CHUA_CHON'; end if;
   end $$;

-- ---------- Ai xem được album nào ----------
-- Quyền lấy từ Cài đặt → Phân quyền (xem v2/sql/lm-quyen.sql). Chủ studio có tất cả.
--   anh.xem.tatca  : cả kho ảnh
--   anh.xem.cuaminh: album của buổi chụp mình được phân công
create or replace function lm_anh_album(t jsonb) returns setof uuid
  language sql stable set search_path = public as
$$ select a.id from lm_album a
    where t is not null and ((t->>'chu')::boolean or t->'q' ? 'anh.xem.tatca'
      or (t->'q' ? 'anh.xem.cuaminh' and nullif(t->>'ten', '') is not null and exists (
           select 1 from lm_docs d, jsonb_each(case when jsonb_typeof(d.data->'assign') = 'object' then d.data->'assign' else '{}'::jsonb end) e
            where d.col = 'bookings' and d.id = a.booking_id and lm_co_ten(e.value, t->>'ten')))) $$;

-- Thư mục người này thấy. trong = nằm trong album của họ (được mở ra xem);
-- trong = false là thư mục cha trên đường dẫn, chỉ để cây hiện đúng chỗ.
create or replace function lm_anh_tm(t jsonb) returns table (id text, trong boolean)
  language sql stable set search_path = public as
$$ with recursive g as (
     select a.thu_muc tm from lm_album a where a.id in (select lm_anh_album(t))),
   duoi as (
     select tm id from g
     union
     select f.id from lm_drive_files f join duoi d on f.cha = d.id where f.loai = 'thu_muc' and not f.da_xoa),
   tren as (
     select f.cha id from lm_drive_files f where f.id in (select tm from g)
     union
     select f.cha from lm_drive_files f join tren x on f.id = x.id)
   select id, true from duoi
   union all
   select id, false from tren where id is not null and id not in (select id from duoi) $$;

-- Thư mục "Hậu kỳ" của những album đó, kèm thư mục con
create or replace function lm_anh_hk(t jsonb) returns setof text
  language sql stable set search_path = public as
$$ with recursive g as (
     select a.thu_muc_hk tm from lm_album a where a.thu_muc_hk is not null and a.id in (select lm_anh_album(t))),
   duoi as (
     select tm id from g
     union
     select f.id from lm_drive_files f join duoi d on f.cha = d.id where f.loai = 'thu_muc' and not f.da_xoa)
   select id from duoi $$;

-- Ba hàm dưới đây dùng trong luật hàng, nên trình duyệt gọi được; chúng chỉ nói về chính người gọi.
create or replace function lm_anh_het() returns boolean
  language sql stable security definer set search_path = public as
$$ select coalesce((select (t->>'chu')::boolean or t->'q' ? 'anh.xem.tatca' from (select lm_toi() t) x), false) $$;
create or replace function lm_anh_co(p_q text) returns boolean
  language sql stable security definer set search_path = public as
$$ select coalesce((select (t->>'chu')::boolean or t->'q' ? p_q from (select lm_toi() t) x), false) $$;
-- lm_anh_het() đứng trước: album vừa tạo xong chưa nằm trong ảnh chụp dữ liệu của câu lệnh,
-- nên tra trong bảng sẽ ra "không thấy" ngay khi sale vừa tạo album.
create or replace function lm_anh_al(p_album uuid) returns boolean
  language sql stable security definer set search_path = public as
$$ select lm_anh_het() or p_album in (select lm_anh_album(lm_toi())) $$;
create or replace function lm_anh_tm_ids() returns text[]
  language sql stable security definer set search_path = public as
$$ select coalesce(array_agg(id), '{}') from lm_anh_tm(lm_toi()) where trong $$;

-- Mục này sửa được không: cho worker lammien-sync hỏi bằng chính phiên của người dùng.
create or replace function lm_kho_sua(p_ids text[], p_viec text default null) returns boolean
  language plpgsql stable security definer set search_path = public as
$$ declare me jsonb := lm_toi(); q jsonb; v text[]; n int; begin
     if me is null or not (me->>'ghi')::boolean then return false; end if;
     if (me->>'chu')::boolean then return true; end if;
     q := me->'q';
     n := coalesce(array_length(p_ids, 1), 0);
     if n = 0 then return false; end if;
     if q ? 'anh.quanly' then
       if lm_anh_het() then return true; end if;
       v := lm_anh_tm_ids();                                        -- trong album của mình
     elsif q ? 'anh.hauky' then
       select coalesce(array_agg(x), '{}') into v from lm_anh_hk(me) x;   -- chỉ trong thư mục Hậu kỳ
       -- lần đầu chưa có thư mục Hậu kỳ: cho tạo nó ngay trong album của mình
       if p_viec = 'tao' then select v || coalesce(array_agg(a.thu_muc), '{}') into v
         from lm_album a where a.id in (select lm_anh_album(me)); end if;
     else return false; end if;
     return (select count(*) = n and bool_and(f.id = any(v) or f.cha = any(v))
               from lm_drive_files f where f.id = any(p_ids));
   end $$;

-- ---------- Màn studio ----------
-- Mọi album kèm ảnh khách chọn và nhật ký. Album đã bàn giao chỉ trả số lượng, mở ra mới lấy chi tiết.
create or replace function lm_album_ds(p_id uuid default null) returns jsonb
  language sql stable security definer set search_path = public as
$$ select jsonb_build_object(
     'album', (select coalesce(jsonb_agg(to_jsonb(a) - 've' || jsonb_build_object(
         'so_chon', (select count(*) from lm_album_chon c where c.album_id = a.id),
         'chon', case when p_id is not null or a.trang_thai <> 'giao' then (select coalesce(jsonb_agg(to_jsonb(f) - array['luot','cap_nhat','mime','rac'] || jsonb_build_object('ghi_chu', c.ghi_chu)), '[]')
                    from lm_album_chon c join lm_drive_files f on f.id = c.file_id where c.album_id = a.id and not f.da_xoa) end,
         'nk', (select coalesce(jsonb_agg(to_jsonb(k) - 'album_id' order by k.id), '[]') from (select * from lm_album_nhat_ky k where k.album_id = a.id order by id desc limit 60) k))), '[]')
       from lm_album a where (p_id is null or a.id = p_id) and a.id in (select lm_anh_album(lm_toi()))),
     'bao', case when p_id is null then (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'album_id', b.album_id, 'den', b.den, 'noi_dung', b.noi_dung, 'luc', b.luc, 'doc', auth.uid() = any(b.da_doc)) order by b.id desc), '[]')
       from (select * from lm_album_bao b2 where b2.album_id in (select lm_anh_album(lm_toi())) order by id desc limit 60) b) end) $$;
create or replace function lm_album_da_doc(p_id bigint) returns void
  language sql security definer set search_path = public as
$$ update lm_album_bao set da_doc = da_doc || auth.uid() where id = p_id and lm_anh_al(album_id) and not auth.uid() = any(da_doc) $$;

-- ---------- Quyền ----------
do $$ declare t text; begin
  foreach t in array array['lm_album','lm_album_chon','lm_album_nhat_ky','lm_album_bao'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists %I on %I', t || '_read', t);
    execute format('drop policy if exists %I on %I', t || '_write', t);
    execute format('drop policy if exists %I on %I', t || '_them', t);
    execute format('drop policy if exists %I on %I', t || '_sua', t);
    execute format('drop policy if exists %I on %I', t || '_xoa', t);
    -- Đọc: album mình được xem. Mọi thứ khác (ảnh khách chọn, trao đổi, thông báo) đi theo album đó.
    execute format('create policy %I on %I for select using ((select lm_is_owner()) or lm_anh_al(%s))',
      t || '_read', t, case when t = 'lm_album' then 'id' else 'album_id' end);
    execute format('create policy %I on %I for delete using ((select lm_is_owner()))', t || '_xoa', t);
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table %I', t); end if;
  end loop;
end $$;
-- Tạo album, sửa album: sale. Hậu kỳ chỉ đổi được trạng thái và thư mục hậu kỳ (kiểm trong trigger dưới).
create policy lm_album_them on lm_album for insert
  with check ((select lm_can_write()) and ((select lm_is_owner()) or lm_anh_co('anh.album')));
create policy lm_album_sua on lm_album for update
  using ((select lm_can_write()) and ((select lm_is_owner()) or lm_anh_co('anh.album') or lm_anh_co('anh.hauky')) and lm_anh_al(id))
  with check (lm_anh_al(id));
-- Trao đổi với nhau trong album: ai xem được album thì nhắn được
create policy lm_album_nhat_ky_them on lm_album_nhat_ky for insert
  with check ((select lm_can_write()) and lm_anh_al(album_id));
-- Ảnh khách chọn và thông báo: chỉ máy chủ ghi, qua các hàm ở trên
create or replace function lm_album_truoc_sua() returns trigger
  language plpgsql set search_path = public as
$$ declare bo text[] := array['thu_muc_hk', 'trang_thai', 'cap_nhat']; begin
     if lm_is_owner() or lm_anh_co('anh.album') then return new; end if;
     if to_jsonb(new) - bo is distinct from to_jsonb(old) - bo then
       raise exception 'Vai trò của bạn chỉ đổi được trạng thái và album hậu kỳ.' using errcode = '42501'; end if;
     return new;
   end $$;
drop trigger if exists lm_album_truoc_sua on lm_album;
create trigger lm_album_truoc_sua before update on lm_album for each row execute function lm_album_truoc_sua();
-- Danh sách tệp Drive: xem toàn bộ kho thì đọc hết, chỉ xem album của mình thì chỉ đọc tệp
-- nằm trong những thư mục đó. Hai hàm chạy một lần cho cả câu lệnh, không chạy lại trên từng dòng.
drop policy if exists lm_drive_files_read on lm_drive_files;
create policy lm_drive_files_read on lm_drive_files for select
  using ((select lm_anh_het()) or (select lm_anh_tm_ids()) @> array[cha]);

alter table lm_album_sai enable row level security;   -- không có luật nào: trình duyệt không đọc được
-- Khách không đăng nhập: chỉ đi qua hàm máy chủ dùng service_role, không gọi thẳng được.
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'lm\_khach\_%' or p.proname like 'lm\_album\_%') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
grant execute on function lm_album_ten_tt(text), lm_album_so_hk(uuid), lm_album_doi_tt(uuid, text, text, boolean), lm_album_ds(uuid), lm_album_da_doc(bigint) to authenticated;
-- Hàm quyền: dùng trong luật hàng nên trình duyệt phải gọi được. Mỗi hàm chỉ nói về chính người gọi.
revoke all on function lm_anh_album(jsonb), lm_anh_tm(jsonb), lm_anh_hk(jsonb) from public, anon, authenticated;
grant execute on function lm_anh_het(), lm_anh_co(text), lm_anh_al(uuid), lm_anh_tm_ids(), lm_kho_sua(text[], text) to authenticated;
grant usage on sequence lm_album_nhat_ky_id_seq to authenticated;   -- để người trong album nhắn được cho nhau
