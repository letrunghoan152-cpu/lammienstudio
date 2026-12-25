-- ============================================================
--  Lam Miên: đồng bộ Drive → web
--  Chạy SAU lm-v2-schema.sql, trong Supabase → SQL Editor → Run.
--  Chạy lại được nhiều lần, không mất dữ liệu, không đụng bảng cũ.
-- ============================================================

-- ---------- 1. Bảng ----------
-- Bản sao danh sách tệp trên Drive (không chứa ảnh, chỉ thông tin).
create table if not exists lm_drive_files (
  id         text primary key,                 -- mã tệp trên Drive, không đổi khi đổi tên hay chuyển chỗ
  cha        text,                             -- mã thư mục cha
  ten        text not null,
  loai       text not null,                    -- thu_muc, anh, video, bang_tinh, khac
  mime       text,
  kich_thuoc bigint,
  md5        text,
  rong       int,
  cao        int,
  sua_luc    timestamptz,
  da_xoa     boolean not null default false,   -- chỉ đánh dấu, không xoá hẳn: tim khách đã chọn vẫn còn
  luot       int not null default 0,
  cap_nhat   timestamptz not null default now()
);
alter table lm_drive_files add column if not exists rac boolean not null default false;   -- chính mục này bị bỏ thùng rác (không phải bị kéo theo)
create index if not exists lm_drive_files_rac_idx on lm_drive_files (cap_nhat desc) where rac;
create index if not exists lm_drive_files_cha_idx on lm_drive_files (cha) where not da_xoa;

create table if not exists lm_drive_tt (
  id            int primary key default 1 check (id = 1),
  goc           text,                          -- thư mục tổng
  trang_token   text,                          -- đã đọc thay đổi tới đâu
  luot          int not null default 0,
  dang_quet     boolean not null default false,
  bu_them       int not null default 0,        -- lượt quét gần nhất phải bù bao nhiêu mục
  bo_di         int not null default 0,
  canh_bao      text,
  loi           text,
  kenh          jsonb,
  lan_cuoi      timestamptz,
  quet_xong     timestamptz,
  khoa_ma       text,
  khoa_den      timestamptz not null default 'epoch'
);
alter table lm_drive_tt add column if not exists goc_sua text;   -- web chỉ được sửa bên trong thư mục này. Trống là khoá hết
insert into lm_drive_tt (id) values (1) on conflict do nothing;

-- Việc quét còn dở. Đứt giữa chừng thì lần sau làm tiếp từ đây.
create table if not exists lm_drive_viec (
  so    bigserial primary key,
  ids   text[] not null,
  trang text
);

-- ---------- 2. Khoá: mỗi lúc chỉ một lượt đồng bộ chạy ----------
create or replace function lm_drive_khoa(p_ma text, p_giay int) returns boolean
  language plpgsql set search_path = public as
$$ begin
     update lm_drive_tt set khoa_ma = p_ma, khoa_den = clock_timestamp() + make_interval(secs => p_giay)
       where id = 1 and khoa_den < clock_timestamp();
     return found;
   end $$;

create or replace function lm_drive_mo_khoa(p_ma text, p_loi text) returns void
  language sql set search_path = public as
$$ update lm_drive_tt set khoa_den = 'epoch', loi = p_loi,
          lan_cuoi = case when p_loi is null then now() else lan_cuoi end
     where id = 1 and khoa_ma = p_ma $$;

create or replace function lm_drive_doc() returns jsonb
  language sql stable set search_path = public as
$$ select to_jsonb(t) || jsonb_build_object('gio', now(),
     'con_viec', (select count(*) from lm_drive_viec)) from lm_drive_tt t where id = 1 $$;

create or replace function lm_drive_kenh(p_kenh jsonb) returns void
  language sql set search_path = public as
$$ update lm_drive_tt set kenh = p_kenh where id = 1 $$;

-- ---------- 3. Bắt đầu quét toàn bộ ----------
-- p_token có giá trị: đặt lại mốc đọc thay đổi (lần đầu, hoặc mốc cũ hỏng).
create or replace function lm_drive_bat_dau(p_goc text, p_ten text, p_token text) returns void
  language plpgsql set search_path = public as
$$ begin
     update lm_drive_tt set goc = p_goc, luot = luot + 1, dang_quet = true, bu_them = 0, bo_di = 0,
            trang_token = coalesce(p_token, trang_token) where id = 1;
     delete from lm_drive_viec where so is not null;   -- Supabase chặn DELETE không có WHERE khi gọi qua API
     insert into lm_drive_files (id, cha, ten, loai, luot)
       select p_goc, null, p_ten, 'thu_muc', luot from lm_drive_tt
       on conflict (id) do update set luot = excluded.luot, da_xoa = false, cha = null, ten = excluded.ten;
     insert into lm_drive_viec (ids) values (array[p_goc]);
   end $$;

-- Ghi một loạt mục. Trả về mã các thư mục vừa xuất hiện (mới, hoặc vừa khôi phục).
-- Dòng không đổi gì thì không báo cho web, chỉ đóng dấu lượt quét.
create or replace function lm_drive_ghi(p_tep jsonb) returns table (id text, moi boolean, loai text)
  language plpgsql set search_path = public as
$$ declare v_luot int; begin
     select t.luot into v_luot from lm_drive_tt t where t.id = 1;
     return query
     with vao as (
       select distinct on (x.id) x.* from jsonb_to_recordset(p_tep) as x(
         id text, cha text, ten text, loai text, mime text, kich_thuoc bigint, md5 text, rong int, cao int, sua_luc timestamptz)
       order by x.id
     ), cu as (
       select f.id, f.da_xoa from lm_drive_files f join vao v on v.id = f.id
     ), ghi as (
       insert into lm_drive_files as f (id, cha, ten, loai, mime, kich_thuoc, md5, rong, cao, sua_luc, luot)
       select v.id, v.cha, v.ten, v.loai, v.mime, v.kich_thuoc, v.md5, v.rong, v.cao, v.sua_luc, v_luot from vao v
       on conflict on constraint lm_drive_files_pkey do update set
         cap_nhat = case when f.da_xoa or (f.cha, f.ten, f.md5, f.sua_luc) is distinct from
                              (excluded.cha, excluded.ten, excluded.md5, excluded.sua_luc) then now() else f.cap_nhat end,
         cha = excluded.cha, ten = excluded.ten, loai = excluded.loai, mime = excluded.mime,
         kich_thuoc = excluded.kich_thuoc, md5 = excluded.md5, rong = excluded.rong, cao = excluded.cao,
         sua_luc = excluded.sua_luc, luot = excluded.luot, da_xoa = false, rac = false
       returning f.id, f.loai
     )
     select g.id, coalesce(c.da_xoa, true), g.loai from ghi g left join cu c on c.id = g.id;
   end $$;

create or replace function lm_drive_them_viec(p_ids text[]) returns void
  language sql set search_path = public as
$$ insert into lm_drive_viec (ids)
     select array_agg(x) from (select x, (row_number() over () - 1) / 25 as nhom from unnest(p_ids) x) s group by nhom $$;

-- ---------- 4. Nhận một trang danh sách khi quét ----------
-- Ghi tệp và ghi "còn trang nào" trong CÙNG một giao dịch: không thể mất trang.
create or replace function lm_drive_nhan_trang(p_so bigint, p_tep jsonb, p_tiep text) returns void
  language plpgsql set search_path = public as
$$ declare v_con text[]; v_moi int; begin
     select array_agg(g.id) filter (where g.loai = 'thu_muc'), count(*) filter (where g.moi)
       into v_con, v_moi from lm_drive_ghi(p_tep) g;
     if v_con is not null then perform lm_drive_them_viec(v_con); end if;
     update lm_drive_tt set bu_them = bu_them + v_moi where id = 1 and dang_quet;
     if p_tiep is null then delete from lm_drive_viec where so = p_so;
     else update lm_drive_viec set trang = p_tiep where so = p_so; end if;
   end $$;

create or replace function lm_drive_lay_viec() returns jsonb
  language sql stable set search_path = public as
$$ select to_jsonb(v) from lm_drive_viec v order by so limit 1 $$;

-- Nhóm có thư mục không đọc được: tách ra từng cái. Một mình mà vẫn lỗi thì bỏ.
create or replace function lm_drive_tach(p_so bigint) returns void
  language plpgsql set search_path = public as
$$ begin
     insert into lm_drive_viec (ids) select array[x] from lm_drive_viec v, unnest(v.ids) x
       where v.so = p_so and cardinality(v.ids) > 1;
     delete from lm_drive_viec where so = p_so;
   end $$;

create or replace function lm_drive_dat_lai_trang(p_so bigint) returns void
  language sql set search_path = public as $$ update lm_drive_viec set trang = null where so = p_so $$;

-- Đánh dấu mất, kèm mọi thứ bên trong
create or replace function lm_drive_mat(p_ids text[]) returns int
  language plpgsql set search_path = public as
$$ declare n int; begin
     with recursive cay as (
       select f.id from lm_drive_files f where f.id = any(p_ids) and not f.da_xoa
         and not exists (select 1 from lm_drive_tt t where t.id = 1 and f.id in (t.goc, t.goc_sua))
       union select f.id from lm_drive_files f join cay on f.cha = cay.id where not f.da_xoa)
     update lm_drive_files f set da_xoa = true, cap_nhat = now() from cay where f.id = cay.id;
     get diagnostics n = row_count; return n;
   end $$;

-- ---------- 5. Nhận các thay đổi mới ----------
-- p_tep: mục còn sống. p_mat: mục bị xoá hoặc bỏ thùng rác. p_token: mốc mới (null: giữ mốc cũ, dùng khi web vừa sửa).
-- p_rac: những mục trong p_mat còn khôi phục được.
drop function if exists lm_drive_ap_dung(jsonb, text[], text);
create or replace function lm_drive_ap_dung(p_tep jsonb, p_mat text[], p_token text, p_rac text[] default '{}') returns void
  language plpgsql set search_path = public as
$$ declare v_con jsonb := p_tep; v_nhan jsonb; v_tm text[] := '{}'; v_moi text[]; begin
     perform lm_drive_mat(p_mat);
     loop  -- thư mục cha có thể nằm sau con trong danh sách, nên lặp tới khi không nhận thêm được
       select jsonb_agg(x) into v_nhan from jsonb_array_elements(v_con) x
         where x->>'id' = (select goc from lm_drive_tt where id = 1)
            or exists (select 1 from lm_drive_files f where f.id = x->>'cha' and f.loai = 'thu_muc' and not f.da_xoa);
       exit when v_nhan is null;
       select array_agg(g.id) into v_moi from lm_drive_ghi(
         (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(v_nhan) x
            where x->>'id' <> (select goc from lm_drive_tt where id = 1))) g where g.moi and g.loai = 'thu_muc';
       v_tm := v_tm || coalesce(v_moi, '{}');
       select coalesce(jsonb_agg(x), '[]') into v_con from jsonb_array_elements(v_con) x
         where not exists (select 1 from jsonb_array_elements(v_nhan) y where y->>'id' = x->>'id');
     end loop;
     -- Còn lại: đã bị chuyển ra ngoài thư mục tổng (hoặc chưa bao giờ thuộc về nó)
     perform lm_drive_mat((select array_agg(x->>'id') from jsonb_array_elements(v_con) x));
     -- Thư mục mới: đọc cả bên trong, vì Drive không báo riêng từng tệp có sẵn trong đó
     if cardinality(v_tm) > 0 then perform lm_drive_them_viec(v_tm); end if;
     update lm_drive_files f set rac = f.id = any(p_rac) where f.id = any(p_mat) and f.da_xoa and f.rac is distinct from (f.id = any(p_rac));
     update lm_drive_tt set trang_token = coalesce(p_token, trang_token) where id = 1;
   end $$;

-- ---------- 6. Kết thúc quét toàn bộ ----------
-- Chỉ dọn khi đã đọc hết mọi trang. Thiếu quá nhiều thì nghi có sự cố: dừng và cảnh báo, không dọn.
create or replace function lm_drive_ket_thuc() returns void
  language plpgsql set search_path = public as
$$ declare v_luot int; v_thieu text[]; v_tong int; begin
     select luot into v_luot from lm_drive_tt where id = 1 and dang_quet;
     if not found or exists (select 1 from lm_drive_viec) then return; end if;
     select array_agg(id) filter (where luot < v_luot), count(*) into v_thieu, v_tong from lm_drive_files where not da_xoa;
     if coalesce(cardinality(v_thieu), 0) > greatest(20, v_tong * 0.2) then
       update lm_drive_tt set dang_quet = false, quet_xong = now(),
         canh_bao = format('Lần đối chiếu này không thấy %s trên %s mục. Web giữ nguyên, chưa ẩn gì. Hãy kiểm tra quyền chia sẻ thư mục trên Drive.', cardinality(v_thieu), v_tong) where id = 1;
     else
       update lm_drive_tt set bo_di = lm_drive_mat(v_thieu), dang_quet = false, quet_xong = now(), canh_bao = null where id = 1;
     end if;
   end $$;

-- ---------- 6b. Web sửa Drive: mục nào nằm trong thư mục được phép ----------
-- cay: từ chính mục đó ngược lên tới thư mục được phép sửa. Không nằm trong đó thì không trả dòng nào.
create or replace function lm_drive_trong(p_ids text[]) returns jsonb
  language sql stable set search_path = public as
$$ with recursive len as (
     select f.id as muc, f.id, f.cha, array[f.id] as cay from lm_drive_files f where f.id = any(p_ids)
     union all
     select l.muc, f.id, f.cha, l.cay || f.id from len l join lm_drive_files f on f.id = l.cha
       where f.loai = 'thu_muc' and not f.da_xoa and not f.id = any(l.cay))
   select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'cha', f.cha, 'loai', f.loai, 'da_xoa', f.da_xoa, 'cay', l.cay)), '[]')
     from len l join lm_drive_files f on f.id = l.muc where l.id = (select goc_sua from lm_drive_tt where id = 1) $$;

-- ---------- 7. Quyền ----------
alter table lm_drive_files enable row level security;
alter table lm_drive_tt    enable row level security;
alter table lm_drive_viec  enable row level security;
drop policy if exists lm_drive_files_read on lm_drive_files;
drop policy if exists lm_drive_tt_read on lm_drive_tt;
-- Chủ studio. Luật đầy đủ theo vai trò đặt trong lm-album.sql, vì nó cần biết album của ai.
create policy lm_drive_files_read on lm_drive_files for select using ((select lm_is_owner()));
create policy lm_drive_tt_read    on lm_drive_tt    for select using ((select lm_is_owner()));
-- Không có quyền ghi nào cho trình duyệt. Chỉ máy đồng bộ (service key) gọi được các hàm trên.
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'lm\_drive\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- ---------- 8. Đẩy thay đổi xuống trình duyệt ngay ----------
do $$ declare t text; begin
  foreach t in array array['lm_drive_files', 'lm_drive_tt'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table %I', t);
    end if;
  end loop;
end $$;

-- ---------- 9. Cây thư mục kèm số ảnh cho màn Quản lí album ----------
-- Không trả từng tệp: kho hơn 100.000 ảnh, tệp chỉ nạp khi mở thư mục.
create or replace function lm_kho_cay() returns jsonb
  language plpgsql stable security definer set search_path = public as
$$ declare me jsonb := lm_toi(); q jsonb; het boolean; sua text; begin
     if me is null then raise exception 'KHONG_DU_QUYEN' using errcode = '42501'; end if;
     q := me->'q'; het := (me->>'chu')::boolean or q ? 'anh.xem.tatca';
     if not (het or q ? 'anh.xem.cuaminh') then raise exception 'KHONG_DU_QUYEN' using errcode = '42501'; end if;
     -- Thư mục được sửa: để trống thì màn hình khoá hết nút tải lên, đổi tên, chuyển, bỏ thùng rác
     if (me->>'ghi')::boolean and ((me->>'chu')::boolean or q ? 'anh.quanly' or q ? 'anh.hauky')
       then select goc_sua into sua from lm_drive_tt where id = 1; end if;
     if het then return (
       with t as (
         select cha, count(*) filter (where loai = 'anh') a, count(*) filter (where loai = 'video') v,
                count(*) filter (where loai not in ('anh','video')) k, sum(kich_thuoc) b,
                (array_agg(id order by ten) filter (where loai = 'anh'))[1:3] m
           from lm_drive_files where not da_xoa and loai <> 'thu_muc' group by cha)
       select jsonb_build_object(
         'goc', (select goc from lm_drive_tt where id = 1),
         'sua', sua,
         'dang_quet', (select dang_quet from lm_drive_tt where id = 1),
         'tm', coalesce(jsonb_agg(jsonb_build_array(f.id, f.cha, f.ten, coalesce(t.a,0), coalesce(t.v,0), coalesce(t.k,0), coalesce(t.b,0), coalesce(to_jsonb(t.m), '[]'::jsonb))), '[]'::jsonb))
       from lm_drive_files f left join t on t.cha = f.id where f.loai = 'thu_muc' and not f.da_xoa); end if;
     -- Chỉ thấy album của mình: gửi về album đó kèm thư mục con, và các thư mục cha để cây hiện đúng chỗ.
     -- Thư mục cha gửi số 0, vì người này không được mở nó ra xem.
     return (
       with v as (select * from lm_anh_tm(me)),
       t as (
         select cha, count(*) filter (where loai = 'anh') a, count(*) filter (where loai = 'video') v,
                count(*) filter (where loai not in ('anh','video')) k, sum(kich_thuoc) b,
                (array_agg(id order by ten) filter (where loai = 'anh'))[1:3] m
           from lm_drive_files where not da_xoa and loai <> 'thu_muc'
            and cha in (select id from v where trong) group by cha)
       select jsonb_build_object(
         'goc', (select goc from lm_drive_tt where id = 1),
         'sua', sua,
         'dang_quet', (select dang_quet from lm_drive_tt where id = 1),
         'tm', coalesce(jsonb_agg(jsonb_build_array(f.id, f.cha, f.ten, coalesce(t.a,0), coalesce(t.v,0), coalesce(t.k,0), coalesce(t.b,0), coalesce(to_jsonb(t.m), '[]'::jsonb))), '[]'::jsonb))
       from lm_drive_files f join v on v.id = f.id left join t on t.cha = f.id
        where f.loai = 'thu_muc' and not f.da_xoa);
   end $$;
revoke all on function lm_kho_cay() from public, anon;
grant execute on function lm_kho_cay() to authenticated;
