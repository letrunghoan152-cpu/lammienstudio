-- ============================================================
--  Lam Miên — bản 2: lược đồ kho dữ liệu
--  Chạy một lần trong Supabase → SQL Editor → New query → Run.
--  Chạy lại được nhiều lần, không làm mất dữ liệu đang có.
-- ============================================================

-- ---------- 1. Người dùng được vào app ----------
-- Mỗi người đăng nhập phải có một dòng ở đây thì mới đọc được dữ liệu.
-- is_owner: chủ studio, thấy mọi thứ và sửa được cài đặt.
-- can_write: được nhập liệu. Tắt đi là chế độ chỉ xem.
create table if not exists lm_members (
  uid        uuid primary key references auth.users(id) on delete cascade,
  email      text,
  is_owner   boolean not null default false,
  can_write  boolean not null default true,
  staff_id   text,                       -- khớp với id nhân sự trong cài đặt của app
  created_at timestamptz not null default now()
);
-- khoa: khoá tạm, vẫn giữ quyền và nhân sự để mở lại là dùng được ngay.
alter table lm_members add column if not exists khoa boolean not null default false;
alter table lm_members add column if not exists ghi_chu text;

-- ---------- 2. Kho tài liệu ----------
-- App bản 2 làm việc theo tài liệu JSON (bookings, ledger, khach, …) nên kho
-- giữ đúng hình dạng đó: mỗi dòng là một tài liệu, khoá chính là (col, id).
-- Báo cáo bằng SQL sau này viết view trên cột data là đủ.
create table if not exists lm_docs (
  col        text not null,
  id         text not null,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  primary key (col, id)
);

create index if not exists lm_docs_col_idx on lm_docs (col);
create index if not exists lm_docs_data_idx on lm_docs using gin (data);
-- Lọc theo tháng là truy vấn hay dùng nhất của app
create index if not exists lm_docs_month_idx on lm_docs ((data->>'month')) where data ? 'month';

-- ---------- 3. Hàm tiện ích ----------
create or replace function lm_is_member() returns boolean
  language sql stable security definer set search_path = public as
$$ select exists (select 1 from lm_members where uid = auth.uid() and not khoa) $$;

create or replace function lm_can_write() returns boolean
  language sql stable security definer set search_path = public as
$$ select exists (select 1 from lm_members where uid = auth.uid() and can_write and not khoa) $$;

create or replace function lm_is_owner() returns boolean
  language sql stable security definer set search_path = public as
$$ select exists (select 1 from lm_members where uid = auth.uid() and is_owner and not khoa) $$;

-- Ghi lại ai sửa và sửa lúc nào, app không phải tự gửi
create or replace function lm_touch() returns trigger
  language plpgsql set search_path = public as
$$ begin
     new.updated_at := now();
     new.updated_by := auth.uid();
     return new;
   end $$;

drop trigger if exists lm_docs_touch on lm_docs;
create trigger lm_docs_touch before insert or update on lm_docs
  for each row execute function lm_touch();

-- Không bao giờ để studio mất chủ: thao tác nào làm hết chủ studio thì bị từ chối.
create or replace function lm_giu_chu() returns trigger
  language plpgsql set search_path = public as
$$ begin
     if old.is_owner and not old.khoa
        and (tg_op = 'DELETE' or not new.is_owner or new.khoa)
        and not exists (select 1 from lm_members where is_owner and not khoa and uid <> old.uid) then
       raise exception 'Phải còn ít nhất một chủ studio đang dùng được app.';
     end if;
     return case when tg_op = 'DELETE' then old else new end;
   end $$;

drop trigger if exists lm_members_giu_chu on lm_members;
create trigger lm_members_giu_chu before update or delete on lm_members
  for each row execute function lm_giu_chu();

-- ---------- 4. Khoá hàng (RLS) ----------
alter table lm_members enable row level security;
alter table lm_docs    enable row level security;

drop policy if exists lm_members_read  on lm_members;
drop policy if exists lm_members_admin on lm_members;
-- Ai cũng đọc được dòng của chính mình; chủ studio đọc và sửa được tất cả.
create policy lm_members_read  on lm_members for select
  using (uid = auth.uid() or lm_is_owner());
create policy lm_members_admin on lm_members for all
  using (lm_is_owner()) with check (lm_is_owner());

drop policy if exists lm_docs_read  on lm_docs;
drop policy if exists lm_docs_write on lm_docs;
-- Người trong studio đọc hết. Lọc theo vai trò do app làm ở lớp giao diện;
-- ở đây chỉ chặn người ngoài.
create policy lm_docs_read  on lm_docs for select
  using (lm_is_member());
create policy lm_docs_write on lm_docs for all
  using (lm_can_write()) with check (lm_can_write());

-- ---------- 5. Phát thay đổi theo thời gian thực ----------
-- Để nhiều máy cùng mở app thì thấy nhau nhập liệu.
alter table lm_docs replica identity full;
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'lm_docs'
  ) then
    alter publication supabase_realtime add table lm_docs;
  end if;
end $$;

-- ---------- 6. Kho ảnh (logo, QR, ảnh hoá đơn) ----------
insert into storage.buckets (id, name, public)
  values ('lm-assets', 'lm-assets', false)
  on conflict (id) do nothing;

drop policy if exists lm_assets_read  on storage.objects;
drop policy if exists lm_assets_write on storage.objects;
create policy lm_assets_read on storage.objects for select
  using (bucket_id = 'lm-assets' and lm_is_member());
create policy lm_assets_write on storage.objects for all
  using (bucket_id = 'lm-assets' and lm_can_write())
  with check (bucket_id = 'lm-assets' and lm_can_write());

-- ============================================================
--  Sau khi chạy xong: tạo người dùng đầu tiên
--  1) Authentication → Users → Add user → email + mật khẩu
--  2) Chạy câu dưới, thay đúng email, để cấp quyền chủ studio:
--
--     insert into lm_members (uid, email, is_owner, can_write)
--     select id, email, true, true from auth.users where email = 'ten@erp.lammienstudio.com'
--     on conflict (uid) do update set is_owner = true, can_write = true;
-- ============================================================
