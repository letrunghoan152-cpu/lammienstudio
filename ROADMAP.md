# Lam Miên Studio — Roadmap hệ thống chọn ảnh

**Stack:** Vanilla JS SPA · Vercel Serverless · Supabase (PostgreSQL) · Google Drive API  
**Domain:** `album.lammienstudio.com`  
**Scale:** ~80+ album/tháng · 2–3 nhân sự đồng thời

---

## Tổng quan các phase

| Phase | Tên | Trạng thái |
|-------|-----|------------|
| 1 | Foundation — Backend & Core Logic | ✅ Hoàn thành |
| 1B | Phân quyền 3 cấp (owner/editor/viewer) | ✅ Hoàn thành |
| 2 | UI hoàn chỉnh — Dashboard & Settings | 🔄 Đang làm |
| 3 | Deploy & Production | ⏳ Chờ |
| 4 | Enhancement | ⏳ Chờ |

---

## Phase 1 — Foundation ✅

> Rebuild toàn bộ từ đầu. Không vá code cũ.

### Backend (API files)

| File | Mô tả | Trạng thái |
|------|-------|------------|
| `api/_supa.js` | Supabase helper + auth (token & legacy x-user/x-pass) | ✅ |
| `api/login.js` | Rate limiting 10 req/min/IP · tạo session token | ✅ |
| `api/session.js` | POST tạo token · GET verify · DELETE logout | ✅ |
| `api/albums.js` | GET/POST/DELETE albums · RBAC owner/staff | ✅ |
| `api/album.js` | GET/POST cho khách (không cần login) | ✅ |
| `api/drive-token.js` | Cấp access token Drive ngắn hạn cho nhân sự | ✅ |
| `api/drive-list.js` | Liệt kê ảnh trong folder Drive (key ở server, không lộ) | ✅ |
| `api/google-auth.js` | OAuth flow kết nối Drive · chỉ owner được dùng | ✅ |

### Frontend (app.js v2.0 — 2,543 dòng)

| Module | Mô tả | Trạng thái |
|--------|-------|------------|
| Auth | Session token · verify khi mở app · auto-logout 401 | ✅ |
| Sync | SyncManager · `_refreshing` guard · server timestamp merge | ✅ |
| Albums list | Grid/list view · filter theo status · badge đang upload | ✅ |
| **UploadManager** | Max 6 worker đồng thời · token mutex · BroadcastChannel real-time | ✅ |
| **Gallery (sub-album)** | Tạo/đổi tên/xoá album con · upload vào từng gallery | ✅ |
| Album detail | Photo grid · pick mode · sort · lightbox | ✅ |
| Drive sync | Đồng bộ ảnh mới từ Drive vào album | ✅ |
| Progress page | Deadline tracking · cảnh báo trễ hạn | ✅ |
| Trash | Khôi phục · xoá vĩnh viễn | ✅ |
| Client picker | Guest view · chọn ảnh · ghi chú · gallery tabs | ✅ |
| GuestSaveManager | Retry 3 lần · exponential backoff · toast báo lỗi | ✅ |
| Error boundary | `window.onerror` + `unhandledrejection` | ✅ |
| RBAC | Owner/staff · ẩn tính năng theo role | ✅ |

### 10 lỗi đã fix

1. ✅ Không còn lưu mật khẩu trong localStorage (→ session token)
2. ✅ Token verify với server trước khi hiện app
3. ✅ AutoSave async đúng cách (không còn hack `= 1`)
4. ✅ SyncManager có `_refreshing` guard (không chạy song song)
5. ✅ GuestSave retry 3 lần + toast báo lỗi
6. ✅ `lh3()` CDN dùng xuyên suốt (không còn rate-limited thumbnail)
7. ✅ Drive token refresh trước mỗi batch upload
8. ✅ localStorage overflow xử lý gracefully
9. ✅ Xoá `FIXED_DRIVE_KEY` hardcode (→ server-side `/api/drive-list`)
10. ✅ Global error boundary


---

## Phase 1B — Phân quyền (RBAC) ✅

### 3 cấp role

| Role | Tên hiển thị | Thiết lập |
|------|-------------|-----------|
| `owner` | 👑 Chủ studio | Cột E Google Sheet = `owner` |
| `editor` | 🎨 Nhân sự chính | Cột E Google Sheet = `editor` |
| `viewer` | 👁 Nhân sự phụ | Cột E Google Sheet = `viewer` |

### Ma trận quyền hạn

| Tính năng | owner | editor | viewer |
|-----------|-------|--------|--------|
| Tạo album mới | ✅ | ✅ | ❌ |
| Sửa thông tin album | ✅ | ✅ | ❌ |
| Chuyển vào thùng rác | ✅ | ✅ | ❌ |
| Xoá vĩnh viễn | ✅ | ❌ | ❌ |
| Tạo / xoá gallery | ✅ | ✅ | ❌ |
| Tải ảnh lên Drive | ✅ | ✅ | ✅ |
| Kết nối Drive studio | ✅ | ❌ | ❌ |
| Xem tiến độ hậu kỳ | ✅ | ✅ | ❌ |
| Xem thùng rác | ✅ | ✅ | ❌ |
| Dọn sạch thùng rác | ✅ | ❌ | ❌ |
| Xem cài đặt | ✅ | ❌ | ❌ |

### Kiến trúc thực thi

- **Backend** (`_supa.js`): `PERMISSIONS` object + `can(role, resource, action)` — mọi API đều check server-side
- **Frontend** (`app.js`): Mirror `PERMISSIONS` + `can(resource, action)` — ẩn/hiện UI element
- **`applyRBAC()`**: Gọi sau login, ẩn nav items / buttons / controls theo role
- **Modal phân quyền**: Nút `sb-perms` trong sidebar → hiện bảng so sánh 3 role, highlight role hiện tại
- **Thay đổi role**: Sửa cột E Google Sheet → nhân sự đăng xuất + đăng nhập lại

---

## Phase 2 — UI hoàn chỉnh 🔄

### 2A — Dashboard tổng quan
> Màn hình mở đầu. Nhìn vào biết ngay việc gì cần làm hôm nay.

**Cần hiện:**
- Số album đang chờ khách chọn
- Số album khách đã chọn xong, chưa hậu kỳ
- Album sắp trễ deadline (≤ 3 ngày) và đang trễ
- Upload đang chạy (live, từ UploadManager)
- Hoạt động gần đây (5 album cập nhật mới nhất)

**File cần thay đổi:** `index.html` (thêm `#page-dashboard`), `app.js` (thêm module Dashboard), `styles.css`

**Status:** ⏳ Chưa làm

---

### 2B — Trang Cài đặt
> Gom toàn bộ cấu hình vào một chỗ.

**Sections:**
- **Google Drive** — kết nối studio, trạng thái, email tài khoản
- **Tài khoản** — tên, role hiện tại, đổi mật khẩu (future)
- **Studio** — tên studio, logo, email thông báo (NOTIFY_EMAIL)
- **Nhân sự** — link Google Sheet quản lý tài khoản (read-only view)

**File cần thay đổi:** `index.html`, `app.js`, `styles.css`

**Status:** ⏳ Chưa làm

---

### 2C — Cập nhật index.html cho Gallery UI
> HTML hiện tại dùng `sets` (cũ). Cần cập nhật để gallery management render đúng.

**Cần thêm:**
- Style cho `.set-acts`, `.set-act`, `.set-name`, `.set-count` trong sidebar gallery list
- Upload dashboard widget `.upl-gallery` row
- Gallery tab navigation trong client view

**Status:** ⏳ Chưa làm

---

### 2D — styles.css cập nhật
> File cũ 60KB. Cần thêm styles cho:
- Gallery management sidebar (rename/delete/upload buttons)
- Upload dashboard (multi-gallery rows)
- Dashboard cards
- Settings page

**Status:** ⏳ Chưa làm

---

## Phase 3 — Deploy & Production ⏳

### 3A — Supabase: chạy SQL migration

```sql
-- Bảng sessions (token auth)
CREATE TABLE sessions (
  token text PRIMARY KEY,
  user_id text NOT NULL,
  user_name text NOT NULL,
  role text NOT NULL DEFAULT 'staff',
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_expires_at_idx ON sessions(expires_at);

-- Tự dọn session hết hạn (chạy định kỳ hoặc dùng pg_cron)
-- DELETE FROM sessions WHERE expires_at < now();
```

**Status:** ⏳ Chưa chạy

---

### 3B — Google Sheet: thêm cột Role

Cột E = `role` (giá trị: `owner` hoặc `staff`)

| A (username) | B (password) | C (name) | D (active) | E (role) |
|---|---|---|---|---|
| admin | *** | Tên Studio | on | owner |
| nhansu1 | *** | Nhân sự 1 | on | staff |

**Status:** ⏳ Chưa làm

---

### 3C — Vercel: Environment Variables

Cần có đủ các biến sau trong Vercel → Settings → Environment Variables:

| Biến | Giá trị | Ghi chú |
|------|---------|---------|
| `SUPABASE_URL` | `https://xxx.supabase.co` | |
| `SUPABASE_SERVICE_KEY` | `eyJ...` | Service role key |
| `STAFF_SHEET_ID` | Google Sheet ID | |
| `GOOGLE_CLIENT_ID` | OAuth Client ID | |
| `GOOGLE_CLIENT_SECRET` | OAuth Client Secret | |
| `GOOGLE_DRIVE_API_KEY` | Drive API Key | Server-side, không lộ |
| `RESEND_API_KEY` | Resend API key | Email thông báo |
| `NOTIFY_EMAIL` | email@studio.com | Nhận thông báo khách chọn xong |
| `FROM_EMAIL` | `Lam Mien Studio <...>` | Người gửi email |

**Status:** ⏳ Kiểm tra lại

---

### 3D — Custom domain `album.lammienstudio.com`

**Bước 1 — Vercel:**
1. Project → Settings → Domains → Add `album.lammienstudio.com`
2. Copy giá trị CNAME Vercel cung cấp

**Bước 2 — DNS (tại nhà cung cấp domain):**
```
Type:  CNAME
Name:  album
Value: cname.vercel-dns.com
TTL:   Auto
```
> Nếu dùng Cloudflare: để Proxy = **DNS only** (icon xám) để Vercel tự cấp SSL.

**Bước 3:** Đợi 5–10 phút → truy cập `https://album.lammienstudio.com`

**Status:** ⏳ Chưa làm

---

### 3E — Thứ tự deploy an toàn

```
1. Chạy SQL migration (sessions table)  ← không breaking
2. Cập nhật _supa.js, login.js, session.js đã rebuild  ← đã xong
3. Cập nhật Google Sheet thêm cột E (role)
4. Deploy api/* files mới lên Vercel
5. Deploy app.js + index.html + styles.css mới
6. Thêm custom domain album.lammienstudio.com
7. Test: login → upload 1 album nhỏ → share link → khách chọn
```

**Status:** ⏳ Chưa bắt đầu

---

## Phase 4 — Enhancement ⏳

| Module | Mô tả | Ưu tiên |
|--------|-------|---------|
| **Thống kê** | Album/tháng, thời gian trung bình khách chọn, tỷ lệ đúng deadline | 🟡 Medium |
| **CRM khách hàng** | Lưu tên + SĐT + lịch sử chụp. Hữu ích nếu khách quay lại | 🟡 Medium |
| **Template email** | Tuỳ chỉnh nội dung email thông báo | 🟢 Low |
| **Watermark** | Đóng dấu bản quyền trên ảnh preview | 🟢 Low |
| **Tải về ZIP** | Khách tải toàn bộ ảnh đã chọn (.zip) | 🟡 Medium |

---

## Cấu trúc thư mục Drive (sau rebuild)

```
Lam Miên Studio/
├── 2026/
│   ├── 06 - Tháng 6/
│   │   ├── 8.6 Kiều Anh 12H/          ← album root
│   │   │   ├── Concept 1/             ← gallery sub-folder
│   │   │   ├── Concept 2/
│   │   │   └── Ảnh hậu kỳ/
│   │   └── 15.6 Thu Hà Studio/
│   └── 07 - Tháng 7/
└── 2025/
```

---

## Data model (Supabase)

### Bảng `albums`
```
id          text PK
data        jsonb   ← toàn bộ album object (photos, galleries, status...)
updated_at  timestamptz
```

### Bảng `sessions`
```
token       text PK
user_id     text
user_name   text
role        text  (owner | staff)
created_at  timestamptz
expires_at  timestamptz
```

### Bảng `app_config`
```
key         text PK
value       jsonb
updated_at  timestamptz
```
> `key='studio_drive'` → `{ refresh_token, email, connectedAt }`

---

## Ghi chú kỹ thuật

- **Image CDN:** `lh3.googleusercontent.com/d/{id}={size}` — không rate-limit, dùng xuyên suốt
- **Guest link:** `?al=ALBUM_ID` (server-synced) · `#a=BASE64` (embedded, no server)
- **Auth:** `x-token` header → bảng `sessions` (7 ngày). Legacy `x-user/x-pass` vẫn hoạt động backward compat
- **Upload:** Resumable Upload API · max 6 concurrent · retry 3 lần (1s/3s/9s backoff)
- **Sync:** 30s interval · `_refreshing` guard · merge dùng `_serverUpdatedAt` (Supabase timestamp)

---

*Cập nhật lần cuối: 2026-06-28*
