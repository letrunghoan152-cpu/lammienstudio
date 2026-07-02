# Lam Miên Studio — Task Brief cho Claude Code

Đây là hệ thống quản lý album chọn ảnh cho studio nhiếp ảnh.
**Stack:** Vanilla JS (SPA) + Vercel Serverless Functions + Supabase + Google Drive.

```
app.js          — 2298 dòng, toàn bộ frontend logic
styles.css      — 60KB
index.html      — 39KB
api/_supa.js    — helper dùng chung (Supabase + auth nhân sự)
api/login.js    — POST /api/login
api/albums.js   — GET/POST/DELETE /api/albums  (nhân sự)
api/album.js    — GET/POST /api/album?id=      (khách)
api/drive-token.js  — GET /api/drive-token     (nhân sự)
api/google-auth.js  — OAuth flow kết nối Drive
```

---

## ĐÃ LÀM (hash routing — app.js)

Hash routing đã được thêm vào `app.js`. URL giờ phản ánh trang hiện tại:
- `#albums`, `#starred`, `#progress`, `#trash`, `#album/{id}`
- Nút Back/Forward hoạt động, refresh giữ đúng trang.
- Hàm `navigateFromHash()` + listener `hashchange` ở cuối file (trước init block).
- `openAlbumDetail(id, _skipHash)` — tham số thứ 2 tránh vòng lặp khi gọi từ hashchange.

---

## VIỆC CẦN LÀM

### 🔴 Ưu tiên 1 — Bảo mật (làm trước, không ảnh hưởng dữ liệu)

#### 1.1 Xoá API key hardcode + thêm biến môi trường

File: `app.js` dòng 12:
```js
const FIXED_DRIVE_KEY = 'AIzaSyB30IdJg_FKZpi2oOmF8bS7qMEna5P2dpg'; // XOÁ
```

Key này dùng tại 2 chỗ:
- `app.js` ~dòng 829: `buildDrivePhotos(folder, FIXED_DRIVE_KEY)` (tạo album từ Drive)
- `app.js` ~dòng 1493: `buildDrivePhotos(link.trim(), FIXED_DRIVE_KEY)` (thêm album con)

**Giải pháp:** Chuyển key về phía server. Tạo endpoint mới `api/drive-list.js`:

```js
// GET /api/drive-list?folderId=xxx  — liệt kê ảnh trong thư mục Drive (nhân sự)
// Dùng GOOGLE_DRIVE_API_KEY từ biến môi trường Vercel (không lộ ra client)
const { checkAuth } = require('./_supa');

module.exports = async (req, res) => {
  if (!(await checkAuth(req))) return res.status(401).json({ error: 'Chưa đăng nhập' });
  const folderId = (req.query || {}).folderId;
  if (!folderId) return res.status(400).json({ error: 'Thiếu folderId' });
  const key = process.env.GOOGLE_DRIVE_API_KEY;
  if (!key) return res.status(503).json({ error: 'Chưa cấu hình GOOGLE_DRIVE_API_KEY' });

  let files = [], pageToken = '';
  try {
    do {
      const url = new URL('https://www.googleapis.com/drive/v3/files');
      url.searchParams.set('q', `'${folderId}' in parents and mimeType contains 'image/' and trashed=false`);
      url.searchParams.set('key', key);
      url.searchParams.set('fields', 'nextPageToken,files(id,name,mimeType,imageMediaMetadata(width,height))');
      url.searchParams.set('pageSize', '1000');
      url.searchParams.set('orderBy', 'name_natural');
      url.searchParams.set('supportsAllDrives', 'true');
      url.searchParams.set('includeItemsFromAllDrives', 'true');
      if (pageToken) url.searchParams.set('pageToken', pageToken);
      const r = await fetch(url);
      if (!r.ok) { const e = await r.json().catch(() => ({})); return res.status(r.status).json({ error: e.error?.message || 'Drive API lỗi' }); }
      const d = await r.json();
      files.push(...(d.files || []));
      pageToken = d.nextPageToken || '';
    } while (pageToken);
    return res.status(200).json({ files });
  } catch (e) { return res.status(500).json({ error: String(e.message || e) }); }
};
```

Trong `app.js`, thay `listDriveFolder(folderId, apiKey)` thành gọi endpoint mới:
```js
async function listDriveFolder(folderId) {
  const r = await fetch('/api/drive-list?folderId=' + encodeURIComponent(folderId), { headers: apiHeaders(), cache: 'no-store' });
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.error || 'HTTP ' + r.status); }
  const d = await r.json();
  return d.files || [];
}
```

Cập nhật `buildDrivePhotos(folderText)` — bỏ tham số `apiKey`.
Xoá `FIXED_DRIVE_KEY` khỏi constants.
Thêm biến môi trường `GOOGLE_DRIVE_API_KEY` trên Vercel (cùng key nhưng nằm server-side, không lộ).

---

#### 1.2 Session token — không lưu mật khẩu trong localStorage

**Vấn đề:** `apiAuth = { u, p }` lưu mật khẩu raw vào localStorage. Mọi request gửi `x-user`/`x-pass` header.

**Giải pháp:** Thêm bảng `sessions` vào Supabase:
```sql
create table sessions (
  token text primary key,
  user_id text not null,
  user_name text not null,
  created_at timestamptz default now(),
  expires_at timestamptz not null
);
```

Tạo file `api/session.js`:
```js
// POST /api/session — tạo session mới sau login thành công
// DELETE /api/session — logout (xoá token)
const { supa, configured, validUser } = require('./_supa');
const crypto = require('crypto');

module.exports = async (req, res) => {
  if (!configured()) return res.status(503).json({ error: 'Chưa cấu hình máy chủ' });

  if (req.method === 'POST') {
    const { user, pass } = req.body || {};
    const found = await validUser(user, pass);
    if (!found) return res.status(401).json({ error: 'Sai tài khoản hoặc mật khẩu' });
    const token = crypto.randomBytes(32).toString('hex');
    const expires_at = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(); // 7 ngày
    await supa('sessions', {
      method: 'POST', prefer: 'return=minimal',
      body: JSON.stringify([{ token, user_id: found.user, user_name: found.name, expires_at }])
    });
    return res.status(200).json({ token, name: found.name, sync: true, expires_at });
  }

  if (req.method === 'DELETE') {
    const token = req.headers['x-token'];
    if (token) await supa(`sessions?token=eq.${encodeURIComponent(token)}`, { method: 'DELETE' }).catch(() => {});
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
```

Cập nhật `_supa.js` — thêm `checkAuth` mới chấp nhận cả token lẫn x-user/x-pass (backward compat):
```js
async function resolveToken(token) {
  if (!token) return null;
  const rows = await supa(`sessions?token=eq.${encodeURIComponent(token)}&select=user_id,user_name,expires_at`).catch(() => null);
  if (!rows || !rows[0]) return null;
  if (new Date(rows[0].expires_at) < new Date()) return null; // hết hạn
  return { user: rows[0].user_id, name: rows[0].user_name };
}

async function checkAuth(req) {
  // Ưu tiên token mới
  const token = req.headers['x-token'];
  if (token) return !!(await resolveToken(token));
  // Backward compat: x-user/x-pass
  return !!(await validUser(req.headers['x-user'], req.headers['x-pass']));
}
```

Cập nhật `app.js`:
- Sau login thành công: lưu `{ token, name }` thay vì `{ u, p, name }` vào localStorage key `lamMienApiAuth`
- `apiHeaders()`: gửi `x-token` thay vì `x-user`/`x-pass` nếu có token
- Logout: gọi `DELETE /api/session` trước khi xoá localStorage
- Thêm kiểm tra token hết hạn: nếu nhận 401 → tự logout và về màn hình đăng nhập

---

#### 1.3 Rate limiting cho /api/login

File `api/login.js` — thêm rate limiter in-memory:

```js
const { configured, validUser } = require('./_supa');

// Rate limit: 10 lần/phút/IP
const _rl = new Map(); // ip -> { count, resetAt }
function rateCheck(ip) {
  const now = Date.now();
  let r = _rl.get(ip);
  if (!r || now > r.resetAt) { r = { count: 0, resetAt: now + 60000 }; _rl.set(ip, r); }
  r.count++;
  return r.count <= 10;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (!rateCheck(ip)) return res.status(429).json({ error: 'Quá nhiều lần thử. Vui lòng đợi 1 phút.' });
  const { user, pass } = req.body || {};
  const found = await validUser(user, pass);
  if (!found) return res.status(401).json({ error: 'Sai tài khoản hoặc mật khẩu' });
  // Nếu có Supabase thì tạo session tại đây (gọi logic từ session.js)
  // Tạm thời vẫn trả { ok, sync, name } để backward compat
  return res.status(200).json({ ok: true, sync: configured(), name: found.name });
};
```

---

### 🟠 Ưu tiên 2 — Ổn định sync & upload

#### 2.1 Upload retry với exponential backoff

File `app.js`, hàm `uploadFilesToFolder` (~dòng 583).

Hiện tại khi upload fail: `results[i] = null` — im lặng bỏ qua.

**Giải pháp:** Wrap `driveUploadFile()` với retry logic:

```js
async function driveUploadFileWithRetry(file, folderId, token, onDelta, maxRetries = 3) {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await driveUploadFile(file, folderId, token, onDelta);
    } catch (err) {
      if (attempt === maxRetries - 1) throw err;
      await new Promise(r => setTimeout(r, 1000 * Math.pow(3, attempt))); // 1s, 3s, 9s
    }
  }
}
```

Thay `driveUploadFile(...)` bằng `driveUploadFileWithRetry(...)` trong worker của `uploadFilesToFolder`.

Sau khi upload xong, nếu có ảnh fail (`results` chứa null):
```js
const failed = files.filter((_, i) => !results[i]);
if (failed.length) {
  toast(`⚠ ${failed.length} ảnh không upload được: ${failed.slice(0,3).map(f=>f.name).join(', ')}${failed.length>3?'…':''}`);
}
```

---

#### 2.2 Tăng timeout cờ uploading bị kẹt

File `app.js` ~dòng 83:
```js
// Tự dọn cờ "đang tải" bị kẹt: album không còn hoạt động >90s
if (a.uploading && !activeUploads.has(a.id) && Date.now() - (a.lastActivity || 0) > 90000) {
```

Thay `90000` → `600000` (10 phút). Đủ cho upload ảnh lớn qua mạng chậm.

---

#### 2.3 Persist activeUploads qua reload (dùng sessionStorage)

Hiện tại `activeUploads` là `Set` in-memory — mất khi reload tab.

Thêm 2 helper:
```js
function persistActiveUpload(id) {
  activeUploads.add(id);
  try { const s = JSON.parse(sessionStorage.getItem('lmActiveUploads') || '[]'); s.push(id); sessionStorage.setItem('lmActiveUploads', JSON.stringify([...new Set(s)])); } catch (_) {}
}
function removeActiveUpload(id) {
  activeUploads.delete(id);
  try { const s = JSON.parse(sessionStorage.getItem('lmActiveUploads') || '[]'); sessionStorage.setItem('lmActiveUploads', JSON.stringify(s.filter(x => x !== id))); } catch (_) {}
}
```

Tại init, khôi phục:
```js
try { JSON.parse(sessionStorage.getItem('lmActiveUploads') || '[]').forEach(id => activeUploads.add(id)); } catch (_) {}
```

Thay `activeUploads.add(album.id)` → `persistActiveUpload(album.id)` và `activeUploads.delete(album.id)` → `removeActiveUpload(album.id)`.

---

#### 2.4 Dùng server timestamp thay client timestamp khi merge

File `api/albums.js` — GET endpoint, trả thêm `updated_at`:
```js
// Hiện tại:
const rows = await supa('albums?select=data&order=updated_at.desc');
return res.status(200).json((rows || []).map(r => r.data));

// Sửa thành: đính kèm server timestamp vào mỗi album
const rows = await supa('albums?select=data,updated_at&order=updated_at.desc');
return res.status(200).json((rows || []).map(r => ({ ...r.data, _serverUpdatedAt: new Date(r.updated_at).getTime() })));
```

File `app.js`, hàm `refreshAlbumsFromServer` (~dòng 68-78) — thay so sánh `lastActivity` bằng `_serverUpdatedAt`:
```js
// Thay:
if (lo && (lo.lastActivity || 0) > (sv.lastActivity || 0)) { apiPushAlbum(lo); return lo; }
// Thành:
if (lo && (lo.lastActivity || 0) > (sv._serverUpdatedAt || 0)) { apiPushAlbum(lo); return lo; }
```

---

### 📋 Ghi chú kỹ thuật

**Biến môi trường cần thêm trên Vercel:**
- `GOOGLE_DRIVE_API_KEY` — Google Drive API key (giữ server-side, thay cho FIXED_DRIVE_KEY)

**SQL cần chạy trên Supabase trước khi deploy session routing:**
```sql
create table sessions (
  token text primary key,
  user_id text not null,
  user_name text not null,
  created_at timestamptz default now(),
  expires_at timestamptz not null
);
-- Tự dọn session hết hạn (optional, chạy định kỳ)
create index sessions_expires_at_idx on sessions(expires_at);
```

**Thứ tự deploy an toàn:**
1. Deploy `api/drive-list.js` + xoá `FIXED_DRIVE_KEY` khỏi `app.js` → test tạo album từ Drive
2. Deploy rate limit `api/login.js` (độc lập, không breaking)
3. Chạy SQL tạo bảng `sessions` → deploy `api/session.js` + cập nhật `_supa.js` + cập nhật `app.js` auth flow
4. Deploy retry upload + timeout 10 phút + sessionStorage persist
5. Deploy server timestamp merge

**Backward compat quan trọng:**
- `checkAuth()` phải chấp nhận cả `x-token` MỚI lẫn `x-user`/`x-pass` CŨ trong cùng giai đoạn chuyển tiếp
- Link share khách (`?al=` và `#a=`) không được thay đổi format
- Album data structure trong Supabase không thay đổi (chỉ thêm field `_serverUpdatedAt` tạm thời)
