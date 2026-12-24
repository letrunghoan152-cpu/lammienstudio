-- ============================================================
--  Lam Miên: nơi giữ quyền vào Google Drive của tài khoản studio
--  Chạy SAU lm-drive.sql. Trình duyệt không đọc, không ghi được bảng này.
-- ============================================================
create table if not exists lm_drive_the (
  id    int primary key default 1 check (id = 1),
  ma    text not null,                         -- refresh token của Google
  email text not null,
  luc   timestamptz not null default now()
);
alter table lm_drive_the enable row level security;      -- không có policy nào: chỉ service_role vào được
revoke all on table lm_drive_the from public, anon, authenticated;

create or replace function lm_drive_the_doc() returns text
  language sql stable set search_path = public as $$ select ma from lm_drive_the where id = 1 $$;
create or replace function lm_drive_the_ghi(p_ma text, p_email text) returns void
  language sql set search_path = public as
$$ insert into lm_drive_the (id, ma, email) values (1, p_ma, p_email)
   on conflict (id) do update set ma = excluded.ma, email = excluded.email, luc = now() $$;
revoke all on function lm_drive_the_doc() from public, anon, authenticated;
revoke all on function lm_drive_the_ghi(text, text) from public, anon, authenticated;
grant execute on function lm_drive_the_doc(), lm_drive_the_ghi(text, text) to service_role;
