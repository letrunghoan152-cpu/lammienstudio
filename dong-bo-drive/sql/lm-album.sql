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

-- Đổi trạng thái, ghi nhật ký, báo đúng người. KHÔNG đụng trạng thái buổi chụp (vì liên quan tiền công).
create or replace function lm_album_doi_tt(p_album uuid, p_moi text, p_ai text) returns text
  language plpgsql set search_path = public as
$$ declare cu text; n int; begin
     select trang_thai into cu from lm_album where id = p_album for update;
     if cu is null then raise exception 'Không có album này'; end if;
     if cu = p_moi then return cu; end if;
     update lm_album set trang_thai = p_moi, cap_nhat = now() where id = p_album;
     insert into lm_album_nhat_ky (album_id, ai, noi_dung) values (p_album, p_ai, format('chuyển sang “%s”', lm_album_ten_tt(p_moi)));
     select count(*) into n from lm_album_chon where album_id = p_album;
     if p_moi = 'xong' then insert into lm_album_bao (album_id, den, noi_dung) values (p_album, 'hauky', format('Khách chọn xong %s ảnh, chờ bạn nhận hậu kỳ', n));
     elsif p_moi = 'chon' and cu in ('xong','hk','sg','giao') then insert into lm_album_bao (album_id, den, noi_dung) values (p_album, 'hauky', 'Album mở lại cho khách chọn, tạm dừng sửa');
     elsif p_moi = 'sg' then insert into lm_album_bao (album_id, den, noi_dung) values (p_album, 'sale', 'Ảnh sẵn sàng bàn giao, gửi khách giúp nhé');
     elsif p_moi = 'giao' then insert into lm_album_bao (album_id, den, noi_dung) values (p_album, 'sale', 'Album đã bàn giao xong'); end if;
     return p_moi;
   end $$;

-- Khách thả hoặc bỏ tim. Khoá dòng album để hai máy cùng bấm không vượt số ảnh cho phép.
create or replace function lm_album_tim(p_album uuid, p_file text, p_chon boolean) returns int
  language plpgsql set search_path = public as
$$ declare a lm_album; n int; begin
     select * into a from lm_album where id = p_album for update;
     if a.id is null or not a.bat_link or a.het_han < (now() at time zone 'Asia/Ho_Chi_Minh')::date then raise exception 'LINK_DONG'; end if;
     if a.trang_thai not in ('xem','chon') then raise exception 'DA_KHOA'; end if;
     if p_chon then
       if not exists (with recursive len as (
           select f.id, f.cha, f.loai, array[f.id] as duong from lm_drive_files f where f.id = p_file and f.loai = 'anh' and not f.da_xoa
           union all select f.id, f.cha, f.loai, l.duong || f.id from lm_drive_files f join len l on f.id = l.cha where not f.da_xoa and l.id <> a.thu_muc)
         select 1 from len where id = a.thu_muc and not duong && (a.an || coalesce(a.thu_muc_hk, ''))) then raise exception 'NGOAI_ALBUM'; end if;
       select count(*) into n from lm_album_chon where album_id = p_album and file_id <> p_file;
       if a.toi_da is not null and n >= a.toi_da then raise exception 'DU_SO_ANH'; end if;
       insert into lm_album_chon (album_id, file_id) values (p_album, p_file) on conflict do nothing;
     else delete from lm_album_chon where album_id = p_album and file_id = p_file; end if;
     select count(*) into n from lm_album_chon where album_id = p_album; return n;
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

-- ---------- Quyền ----------
do $$ declare t text; begin
  foreach t in array array['lm_album','lm_album_chon','lm_album_nhat_ky','lm_album_bao'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists %I on %I', t || '_read', t);
    execute format('drop policy if exists %I on %I', t || '_write', t);
    execute format('create policy %I on %I for select using (lm_is_member())', t || '_read', t);
    execute format('create policy %I on %I for all using (lm_can_write()) with check (lm_can_write())', t || '_write', t);
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table %I', t); end if;
  end loop;
end $$;
-- Khách không đăng nhập: chỉ đi qua hàm máy chủ dùng service_role, không gọi thẳng được.
revoke all on function lm_album_tim(uuid, text, boolean) from public, anon, authenticated;
revoke all on function lm_album_gui(uuid, text) from public, anon, authenticated;
revoke all on function lm_album_doi_tt(uuid, text, text) from public, anon;
grant execute on function lm_album_tim(uuid, text, boolean), lm_album_gui(uuid, text) to service_role;
grant execute on function lm_album_doi_tt(uuid, text, text) to authenticated, service_role;
