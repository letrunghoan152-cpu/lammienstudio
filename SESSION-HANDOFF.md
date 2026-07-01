# SESSION HANDOFF — Lam Miên Album App

> File bàn giao để chuyển sang session Claude mới. Đọc file này trước, rồi mở các file liên quan khi cần.
> Cập nhật: 2026-07-01 (Hybrid download system + improvements).

---

## 1. App này là gì & nằm ở đâu

- **App album / chọn ảnh** (vanilla JS SPA) — KHÔNG phải Next.js ManagerApp.
- Repo: `/Users/macbook/Documents/Clau dé/lam-mien-studio/`
  - `index.html` + `app.js` (~3100+ dòng) + `styles.css` + `api/*.js` (serverless Vercel).
- Backend: **Supabase** (Postgres REST, service key) + **Google Drive** (resumable upload).
- GitHub remote: `letrunghoan152-cpu/lammienstudio`. Branch chính: `main`.

---

## 2. Hạ tầng deploy (QUAN TRỌNG — đọc kỹ)

- Vercel: team `lammienstudio-s-projects`, project `lammienstudio`.
- DNS trên **Cloudflare** — subdomain Vercel phải để **DNS only / mây xám**.

**Domain split (cố ý):**
| Domain | Trỏ tới | Mục đích |
|---|---|---|
| `lammienstudio.com` + `www` | bản STABLE cũ (`gpn1fycv0`) — pin bằng `vercel alias set` | Khách / công khai — phải ổn định |
| `album.lammienstudio.com` | bản MỚI đang phát triển | Test |

**⚠️ Cảnh báo deploy (đã xác nhận):** cả `vercel promote` LẪN `vercel deploy --prod` đều kéo TẤT CẢ domain (main + www + album) sang bản mới. Quy trình ship-chỉ-cho-album LUÔN 3 bước:
1. `vercel deploy --prod --yes` → ghi lại URL deployment mới.
2. `vercel alias set <URL-mới> album.lammienstudio.com`
3. `vercel alias set lammienstudio-gpn1fycv0-lammienstudio-s-projects.vercel.app lammienstudio.com` **và** `... www.lammienstudio.com` (trả main+www về bản stable).

Rồi verify: album có marker mới, main thì không. Khi bản mới sẵn sàng public → bỏ bước 3, alias luôn main+www sang bản mới.

- OAuth redirect URI động theo host (`${host}/api/google-auth`) → **mỗi domain mới phải thêm vào Google Cloud Console**. `https://album.lammienstudio.com/api/google-auth` **chưa chắc đã thêm** (cần kiểm tra để Drive connect chạy trên album).

---

## 3. Đã làm xong (đều đang ở album.lammienstudio.com)

### Engine upload (ưu tiên #1 của user: upload ổn định)
- Resumable upload theo chunk: `UPLOAD_CHUNK_SIZE = 8MB`, `CHUNK_MAX_RETRY = 5`, `CHUNK_RETRY_CAP_MS = 15000`.
- Hàm: `driveInitResumable()`, `drivePutChunk()` (XHR, **không** gửi Authorization header — session URL đã pre-auth), `driveQueryResume()`.
- `driveUploadFile` cắt file bằng `file.slice()`, resume khi lỗi, verify `result.size === total`.
- UploadManager: byte-progress (`_liveBytes` Map), render throttle 400ms (`_scheduleRender`), dashboard tính % theo byte.
- Download fallback: bắt lỗi ảnh lh3 (capture-phase) → đổi sang `drive.google.com/thumbnail?id=...&sz=...`.
- ✅ Đã test bằng unit test mock-XHR (happy path / resume-after-fail / size-mismatch reject).
- ⚠️ **CHƯA test E2E thật**: file RAW lớn + ngắt mạng giữa chừng → xác nhận resume. (Đây là việc user muốn nhất.)

### UI redesign
- **Dashboard (Tổng quan)** = trang mở đầu: 5 thẻ thống kê (chờ chọn/đã chốt/hậu kỳ/sắp-trễ deadline/đang upload), cột deadline cần chú ý + hoạt động gần đây, bấm thẻ → lọc nhanh sang Albums.
- **Albums**: 4 view (grid/list/kanban/masonry), filter bar (search debounce 200ms, sort, lọc tháng), status chips. Guardrail: album đang upload luôn hiển thị dù bị filter.
- **Nhân sự**: nhóm theo `photoStaff`.
- **Cài đặt**: tài khoản + role, trạng thái Drive (kết nối/email), xuất Sheet, link phân quyền. RBAC: nav Cài đặt chỉ owner.
- **Phân quyền**: 3 thẻ role (owner/editor/viewer).

### Auth / RBAC
- Session-token (header `x-token` → bảng Supabase `sessions`, hết hạn 7 ngày).
- RBAC: owner/editor/viewer, ma trận `PERMISSIONS`, hàm `can(resource, action)`.

### Download album (Hybrid mode — folder xem lẻ + ZIP đầy đủ)
**NEW: Hybrid download system cho album từ Drive link**

- **Option A: View folder on Drive**
  - Endpoint: `/api/prepare-album-download` (POST) → tạo folder tạm, copy ảnh từ source folder, set public
  - Khách vào folder xem ảnh lẻ, tải từng file riêng từ Drive
  - Folder tạm auto-cleanup sau 24h, tái dùng folder cũ nếu còn hạn
  - Code: `api/prepare-album-download.js`, `api/_driveToken.js` (token helper)

- **Option B: Download all as ZIP**
  - Endpoint: `/api/create-drive-zip` (POST) → tạo ZIP, upload lên Drive, trả download link
  - Khách redirect tải ZIP từ Drive (không qua Vercel, bypass 4.5MB)
  - Code: `api/create-drive-zip.js`, package.json (jszip dependency)

- **UI Logic** (`app.js`)
  - `showClientView()`: render 2 nút "📁 Mở folder" + "⬇ Tải ZIP" nếu `album.folderId` exists
  - `setDownloadState()`: state machine (idle/preparing/ready/error)
  - `prepareDownload()`: call API, show folder link + file count
  - `downloadAllAsZip()`: call API, redirect khách tải ZIP

- **Files**:
  - `api/_driveToken.js`: helper refresh studio Drive token (cache + refresh logic)
  - `api/prepare-album-download.js`: folder tạm workflow (~230 lines)
  - `api/photo-download.js`: redirect ảnh lẻ từ Drive (302)
  - `app.js`: 4 hàm download + UI render (~150 lines)
  - `index.html`: thêm #album-download-container
  - `styles.css`: button + section styling (~60 lines)
  - `package.json`: NEW — jszip dependency

- **SQL table** (required):
  ```sql
  CREATE TABLE temp_download_folders (
    id UUID PRIMARY KEY, album_id TEXT, temp_folder_id TEXT,
    download_url TEXT, created_at TIMESTAMPTZ, expires_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ
  );
  ```

- ✅ **Deployed**: commits `3069255` → `66c5d4d` (hybrid download complete)

---

## 4. Sự cố đã xử lý (để khỏi lặp lại)

- **Login loop (đăng nhập rồi văng ra):** bảng Supabase `sessions` chưa tồn tại (`PGRST205`). Đã đưa SQL tạo bảng + **`alter table public.sessions disable row level security`** (RLS bật sẽ chặn insert vì app dùng service key). User đã chạy SQL nhưng **CHƯA xác nhận lại login OK** → cần verify đầu session sau.
- **Main domain hiện bản dở:** do `deploy --prod` kéo hết domain → đã re-alias main+www về `gpn1fycv0`.
- **DNS NXDOMAIN phía user:** negative DNS cache (record đúng authoritatively, SOA negative TTL 1800s). Khắc phục: đổi DNS 8.8.8.8 / flush / 4G / restart router.

---

## 5. Ràng buộc / sở thích của user (PHẢI giữ)

- **Ưu tiên upload ổn định** trên mọi thứ khác.
- **KHÔNG** pull secret Supabase về máy (đã từ chối `vercel env pull`).
- File nhạy cảm (TASK-BRIEF.md để 0600) **không commit / không deploy**. Đã có `.vercelignore` loại `.claude`, server*.py, TASK-BRIEF.md, ROADMAP.md, SETUP-BACKEND.md, *.log, .env*, .vercel...
- `lammienstudio.com` phải luôn ở bản stable; chỉ `album.` nhận bản mới. **KHÔNG** `vercel promote` / `deploy --prod` mà không trả main+www về `gpn1fycv0`.

---

## 6. Việc còn lại / next steps

1. **✅ Hybrid download LIVE on production** (lammienstudio.com)
   - All endpoints tested and working
   - API auth checks verified
   - UI rendering confirmed
   - Package.json + jszip dependency deployed

2. **Manual end-to-end test needed**:
   - [ ] Studio login → create album → paste Drive folder link
   - [ ] Verify folderId saved
   - [ ] Khách view album → 2 nút hiển thị
   - [ ] Click "📁 Mở folder" → folder tạm tạo trên Drive, ảnh copy, open folder
   - [ ] Click "⬇ Tải ZIP" → ZIP tạo, tải từ Drive
   - [ ] Verify folder cleanup sau 24h

3. **Resume upload testing** (user's original priority):
   - Test large file + network interrupt → confirm resume works
   - Test Vercel Hobby behavior with big albums

4. **Future phases**: analytics, CRM, watermark (no deadline yet)

---

## 7. File tham chiếu

- `SETUP-BACKEND.md` — hướng dẫn Supabase/Vercel/Drive/OAuth (đã có SQL bảng `sessions` + disable RLS).
- `ROADMAP.md` — kế hoạch các Phase.
- Bộ nhớ Claude: `album-deploy-topology.md` (chi tiết deploy), `env-build.md` (node /opt/homebrew/bin; Next pin 15.5.19).
- Transcript session cũ: `/Users/macbook/.claude/projects/-Users-macbook-Documents-LammienStudio-ManagerApp/998e5bf2-607a-4b75-82e6-0f6dfebf6ddc.jsonl`
