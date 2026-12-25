-- ============================================================
--  Lam Miên — bản 2: chặn quyền ở máy chủ, phần 2 (khoá lại)
--  Chỉ chạy sau khi lm-quyen.sql đã có và app mới đã lên erp.
--  Chạy lại được nhiều lần, không đụng dữ liệu.
--
--  Cần mở lại gấp: chạy hai luật lm_docs_read / lm_docs_write với
--  lm_is_member() / lm_can_write() như trước là nhân sự vào được như cũ.
-- ============================================================

-- Kho tài liệu: đọc ghi thẳng chỉ còn chủ studio. Nhân sự đi qua lm_xem, lm_ghi, lm_xoa.
drop policy if exists lm_docs_read  on lm_docs;
drop policy if exists lm_docs_write on lm_docs;
create policy lm_docs_read  on lm_docs for select using ((select lm_is_owner()));
create policy lm_docs_write on lm_docs for all using ((select lm_is_owner())) with check ((select lm_is_owner()));

-- Ảnh hoá đơn, biên lai, mã QR
drop policy if exists lm_assets_read  on storage.objects;
drop policy if exists lm_assets_write on storage.objects;
drop policy if exists lm_assets_them  on storage.objects;
drop policy if exists lm_assets_xoa   on storage.objects;
create policy lm_assets_read on storage.objects for select to authenticated
  using (bucket_id = 'lm-assets' and ((lm_is_member() and owner_id = auth.uid()::text) or lm_tep_thay(name)));
create policy lm_assets_them on storage.objects for insert to authenticated
  with check (bucket_id = 'lm-assets' and lm_can_write());
create policy lm_assets_xoa on storage.objects for delete to authenticated
  using (bucket_id = 'lm-assets' and (lm_is_owner() or (lm_can_write() and owner_id = auth.uid()::text)));

-- Album, danh sách tệp Drive và kho ảnh: luật theo vai trò nằm trong dong-bo-drive/sql
-- (lm-drive.sql rồi lm-album.sql), vì chúng cần biết album nào thuộc buổi chụp của ai.
-- Chạy hai tệp đó sau tệp này.

revoke all on lm_docs, lm_members from anon;
revoke truncate, references, trigger on lm_docs, lm_members from authenticated;
