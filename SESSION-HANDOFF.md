# SESSION HANDOFF — Lam Miên Album App

> File bàn giao để chuyển sang session Claude mới. Đọc file này trước, rồi mở các file liên quan khi cần.
> Cập nhật: 2026-07-01.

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

### Download album (Tải ảnh dưới dạng ZIP)
- **Mode 1: Paste Drive link** (studio chỉ định folder Google Drive)
  - Endpoint: `/api/create-drive-zip` (POST) → tạo ZIP từ Google Drive infra (bypass 4.5MB limit)
  - Luồng: Download ảnh từ Drive API → JSZip trên server → Upload ZIP thành file temp trên Drive → Trả download link cho khách
  - Khách tải ZIP từ Drive CDN (không qua Vercel, không 4.5MB limit) → lưu `album.folderId` khi paste link
  - Code: `app.js:2772-2820` (`downloadClientPhotos()`), `api/create-drive-zip.js` (mới)
  - ✅ Deployed commit `b6fec0b`
- **Mode 2: Upload web** (khách tải ảnh lên web trực tiếp)
  - Stream qua `/api/photo-proxy` với photo-proxy stream individual images → client JSZip
  - Giới hạn: 4.5MB/ảnh (Vercel Hobby response limit)
  - Code: `app.js:2772-2841` (fallback trong `downloadClientPhotos()`)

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

1. **Test E2E "Paste Drive link"** (ưu tiên #1):
   - Studio tạo album → paste Google Drive folder link → lưu folderId ✅
   - Khách tải ảnh đã chọn → app gọi `/api/create-drive-zip` → tải ZIP từ Drive ✅
   - **NHƯNG:** Chưa test thực tế trên production (album.lammienstudio.com)
   - Cần verify: Studio Drive OAuth token refresh có hoạt động không, ZIP có được tạo đúng không, khách tải OK không.

2. **Thêm OAuth redirect URI** `https://album.lammienstudio.com/api/google-auth` vào Google Cloud Console (nếu chưa có).

3. **Test E2E upload thật**: file lớn + ngắt mạng → xác nhận resume (ưu tiên #1 của user).

4. **Phase 4** (chưa làm, chờ user yêu cầu): thống kê, CRM, watermark...

---

## 7. File tham chiếu

- `SETUP-BACKEND.md` — hướng dẫn Supabase/Vercel/Drive/OAuth (đã có SQL bảng `sessions` + disable RLS).
- `ROADMAP.md` — kế hoạch các Phase.
- Bộ nhớ Claude: `album-deploy-topology.md` (chi tiết deploy), `env-build.md` (node /opt/homebrew/bin; Next pin 15.5.19).
- Transcript session cũ: `/Users/macbook/.claude/projects/-Users-macbook-Documents-LammienStudio-ManagerApp/998e5bf2-607a-4b75-82e6-0f6dfebf6ddc.jsonl`
