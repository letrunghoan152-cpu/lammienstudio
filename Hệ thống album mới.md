# IMPLEMENTATION — Albums UI Redesign
> Hướng dẫn cho Claude Code. Đọc kỹ từng section trước khi code.

## Mục tiêu tổng quan

Thiết kế lại trang Albums và bổ sung trang Nhân sự trong hệ thống Lam Miên Studio.
Không thay đổi logic business, API calls, hoặc các modal hiện có. Chỉ thay đổi:
1. `index.html` — thêm HTML structure mới
2. `styles.css` — thêm CSS cho các component mới
3. `app.js` — thêm/sửa render functions cho views mới

---

## Phần 1 — SIDEBAR (`index.html` + `styles.css`)

### 1A. Thêm nav items vào sidebar

Trong `index.html`, tìm `<nav class="sb-nav">` (dòng ~99).
Thêm 3 nav item mới sau item "Tiến độ hậu kỳ" và trước item "Thùng rác":

```html
<!-- Thêm sau dòng <a data-page="progress"> -->
<div class="sb-nav-section">Hệ thống</div>
<a data-page="staff">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
  Nhân sự
</a>
<a data-page="settings">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
  Cài đặt
</a>
<a data-page="perms">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
  Phân quyền
</a>
```

Đồng thời xoá item `<a data-page="starred">` (Gắn dấu sao) — không dùng nữa.

### 1B. CSS cho sidebar section header

Thêm vào `styles.css`:

```css
/* Sidebar section label */
.sb-nav-section {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--muted-2);
  padding: 14px 10px 4px;
}
```

---

## Phần 2 — TRANG ALBUMS: FILTER BAR + STATUS CHIPS

### 2A. Xóa toolbar cũ, thêm filter bar mới

Trong `index.html`, tìm section `<section class="page active" id="page-albums">`.

Thay thế toàn bộ khối `<div class="toolbar">...</div>` bằng:

```html
<!-- Filter bar -->
<div class="album-filter-bar" id="album-filter-bar">
  <!-- Search -->
  <div class="alb-search">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
    <input type="text" id="alb-q" placeholder="Tìm tên khách, ngày chụp…" autocomplete="off">
  </div>

  <div class="alb-divider"></div>

  <!-- Sort -->
  <div class="seg mini" id="alb-sort">
    <button data-sort="date" class="active" title="Sắp xếp theo ngày chụp">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
      Ngày
    </button>
    <button data-sort="name" title="Sắp xếp theo tên A→Z">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h10M4 18h6"/></svg>
      Tên
    </button>
    <button data-sort="deadline" title="Sắp xếp theo deadline gần nhất">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>
      Deadline
    </button>
    <button data-sort="photos" title="Sắp xếp theo số ảnh nhiều nhất">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
      Ảnh
    </button>
  </div>

  <div class="alb-divider"></div>

  <!-- Month filter -->
  <select class="alb-sel" id="alb-month">
    <option value="">Tất cả tháng</option>
  </select>

  <div class="alb-divider"></div>

  <!-- View mode -->
  <div class="seg mini" id="alb-viewmode">
    <button data-v="grid" class="active" title="Grid — dạng thẻ ảnh bìa">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
    </button>
    <button data-v="list" title="List — dạng bảng chi tiết">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>
    </button>
    <button data-v="kanban" title="Kanban — cột theo trạng thái">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="4" height="18" rx="1"/><rect x="10" y="3" width="4" height="12" rx="1"/><rect x="17" y="3" width="4" height="15" rx="1"/></svg>
    </button>
    <button data-v="masonry" title="Masonry — kiểu Pinterest">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="3" y="15" width="7" height="6" rx="1.5"/><rect x="14" y="11" width="7" height="10" rx="1.5"/></svg>
    </button>
  </div>
</div>

<!-- Status chips -->
<div class="album-status-bar" id="album-status-bar">
  <!-- Render bằng JS: renderAlbumStatusBar() -->
</div>
```

### 2B. Xóa `<div class="section-card">` wrapper xung quanh `albums-grid`

Thay bằng:
```html
<div class="alb-count-label" id="alb-count-label"></div>
<div id="albums-grid"></div>
<div class="empty" id="albums-empty" hidden>
  <div class="ico">📁</div>
  <strong>Chưa có album nào</strong>
  <span>Bấm "Tạo album mới" để bắt đầu gửi ảnh cho khách chọn.</span>
  <button class="btn primary" id="empty-new-btn" style="margin-top:6px">+ Tạo album mới</button>
</div>
```

---

## Phần 3 — TRANG NHÂN SỰ (`index.html`)

Thêm section mới vào `<main class="app-main">`, ngay sau section `page-albums`:

```html
<!-- ===== NHÂN SỰ ===== -->
<section class="page" id="page-staff">
  <div class="page-head">
    <div>
      <h1>Nhân sự — phân công chụp</h1>
      <p class="sub">Xem từng photographer đã up bao nhiêu bộ, số ảnh tổng và các bộ cụ thể.</p>
    </div>
  </div>
  <div id="staff-list">
    <!-- Render bằng JS: renderStaffPage() -->
  </div>
</section>
```

---

## Phần 4 — TRANG CÀI ĐẶT & PHÂN QUYỀN (`index.html`)

Thêm 2 section placeholder vào `<main class="app-main">`:

```html
<!-- ===== CÀI ĐẶT ===== -->
<section class="page" id="page-settings">
  <div class="page-head">
    <div><h1>Cài đặt</h1><p class="sub">Thông tin studio, kết nối Drive, cấu hình xuất dữ liệu.</p></div>
  </div>
  <div class="section-card" style="max-width:480px">
    <div class="settings-group">
      <h3>Google Drive studio</h3>
      <p class="sub">Kết nối Drive để toàn bộ nhân sự upload ảnh mà không cần đăng nhập Google riêng.</p>
      <button class="btn primary" id="settings-drive-connect">Kết nối lại Drive (cập nhật Sheets scope)</button>
    </div>
    <div class="settings-group">
      <h3>Google Sheet xuất dữ liệu</h3>
      <div class="field">
        <label for="settings-sheet-id">EXPORT_SHEET_ID</label>
        <input id="settings-sheet-id" placeholder="Dán ID Google Sheet…">
        <span class="hint">Tìm trong URL: docs.google.com/spreadsheets/d/<b>ID_Ở_ĐÂY</b>/edit</span>
      </div>
      <button class="btn primary" id="settings-sheet-save">Lưu</button>
    </div>
  </div>
</section>

<!-- ===== PHÂN QUYỀN ===== -->
<section class="page" id="page-perms">
  <div class="page-head">
    <div><h1>Phân quyền nhân sự</h1><p class="sub">3 cấp độ — thay đổi bằng cột E trong Google Sheet nhân sự.</p></div>
  </div>
  <div class="perms-grid">
    <div class="perm-card perm-owner">
      <div class="perm-role">👑 Chủ studio <code>owner</code></div>
      <ul>
        <li>Tạo, sửa, xoá vĩnh viễn album</li>
        <li>Kết nối Google Drive studio</li>
        <li>Xuất dữ liệu ra Google Sheet</li>
        <li>Xem và dọn sạch Thùng rác</li>
        <li>Truy cập Cài đặt hệ thống</li>
      </ul>
    </div>
    <div class="perm-card perm-editor">
      <div class="perm-role">🎨 Nhân sự chính <code>editor</code></div>
      <ul>
        <li>Tạo, sửa album — không xoá vĩnh viễn</li>
        <li>Tạo, xoá gallery con</li>
        <li>Upload ảnh lên Drive</li>
        <li>Xuất dữ liệu ra Sheet</li>
        <li>Xem Thùng rác (không dọn sạch)</li>
      </ul>
    </div>
    <div class="perm-card perm-viewer">
      <div class="perm-role">👁 Nhân sự phụ <code>viewer</code></div>
      <ul>
        <li>Xem tất cả album</li>
        <li>Upload ảnh lên Drive</li>
        <li>Không tạo/sửa/xoá album</li>
        <li>Không truy cập Thùng rác</li>
      </ul>
    </div>
  </div>
  <div class="hint" style="margin-top:16px">
    Để thay đổi role: mở Google Sheet nhân sự → cột E → nhập <code>owner</code> / <code>editor</code> / <code>viewer</code> → nhân sự đăng xuất và đăng nhập lại.
  </div>
</section>
```

---

## Phần 5 — CSS MỚI (`styles.css`)

Thêm toàn bộ khối CSS sau vào cuối file `styles.css`:

```css
/* =============================================
   ALBUMS — FILTER BAR
   ============================================= */
.album-filter-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 10px 0 8px;
  margin-bottom: 2px;
}
.alb-search {
  display: flex;
  align-items: center;
  gap: 7px;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 0 11px;
  height: 34px;
  transition: border-color .15s;
}
.alb-search:focus-within { border-color: var(--brand); }
.alb-search svg { color: var(--muted); flex-shrink: 0; }
.alb-search input {
  border: none;
  background: transparent;
  outline: none;
  font-size: 13px;
  color: var(--text);
  width: 160px;
}
.alb-search input::placeholder { color: var(--muted-2); }

.alb-divider {
  width: 1px;
  height: 20px;
  background: var(--line);
  flex-shrink: 0;
  margin: 0 2px;
}

.alb-sel {
  padding: 0 10px;
  height: 34px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--panel);
  color: var(--text);
  font-size: 13px;
  cursor: pointer;
  outline: none;
}
.alb-sel:hover { border-color: var(--line-soft); }

/* Override .seg.mini for sort + viewmode inside filter bar */
#alb-sort button,
#alb-viewmode button {
  height: 34px;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0 10px;
}
#alb-viewmode button { padding: 0 9px; }

/* =============================================
   ALBUMS — STATUS CHIPS BAR
   ============================================= */
.album-status-bar {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.status-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 12px;
  border-radius: 20px;
  border: 1px solid var(--line);
  background: var(--panel);
  color: var(--muted);
  font-size: 12px;
  cursor: pointer;
  transition: all .15s;
  white-space: nowrap;
}
.status-chip:hover { border-color: var(--muted-2); color: var(--text); }
.status-chip.active { border-color: var(--brand); color: var(--text); background: var(--brand-soft); font-weight: 600; }
.status-chip .chip-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.status-chip strong { font-weight: 600; }

.alb-count-label {
  font-size: 12px;
  color: var(--muted);
  margin-bottom: 10px;
}

/* =============================================
   ALBUMS — GRID VIEW (updated card)
   ============================================= */
/* Giữ .albums-grid và .album-card styles hiện có.
   Chỉ bổ sung thêm: */
.album-card .card-prog {
  height: 3px;
  background: var(--line);
  border-radius: 2px;
  margin-top: 5px;
  overflow: hidden;
}
.album-card .card-prog-fill {
  height: 100%;
  background: var(--green);
  border-radius: 2px;
  transition: width .3s;
}
.album-card .card-photo-staff {
  font-size: 11px;
  color: var(--muted-2);
  margin-top: 3px;
  display: flex;
  align-items: center;
  gap: 4px;
}
.card-dl-over { font-size: 11px; color: var(--red); margin-top: 3px; }
.card-dl-soon { font-size: 11px; color: var(--amber); margin-top: 3px; }
.card-dl-ok   { font-size: 11px; color: var(--muted-2); margin-top: 3px; }

/* =============================================
   ALBUMS — LIST VIEW
   ============================================= */
.albums-list-view {
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
}
.alv-head {
  display: grid;
  grid-template-columns: 40px 1fr 75px 120px 100px 90px 90px 50px;
  gap: 8px;
  padding: 8px 14px;
  background: var(--panel-2);
  border-bottom: 1px solid var(--line);
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.alv-row {
  display: grid;
  grid-template-columns: 40px 1fr 75px 120px 100px 90px 90px 50px;
  gap: 8px;
  padding: 9px 14px;
  border-bottom: 1px solid var(--line-soft);
  align-items: center;
  cursor: pointer;
  transition: background .12s;
  font-size: 13px;
}
.alv-row:last-child { border-bottom: none; }
.alv-row:hover { background: var(--panel-2); }
.alv-thumb {
  width: 38px;
  height: 38px;
  border-radius: 9px;
  object-fit: cover;
  background: var(--panel-3);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  overflow: hidden;
  flex-shrink: 0;
}
.alv-name { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.alv-sub  { font-size: 11px; color: var(--muted); margin-top: 1px; }
.alv-prog-wrap { display: flex; flex-direction: column; gap: 2px; }
.alv-prog-text { font-size: 11px; color: var(--muted); }
.alv-prog-bar { height: 3px; background: var(--panel-3); border-radius: 2px; overflow: hidden; }
.alv-prog-fill { height: 100%; background: var(--green); border-radius: 2px; }
.alv-staff-av {
  width: 26px; height: 26px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 10px; font-weight: 700;
  background: var(--brand-soft); color: var(--brand-200);
}

/* =============================================
   ALBUMS — KANBAN VIEW
   ============================================= */
.albums-kanban-view {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 10px;
  overflow-x: auto;
}
.kanban-col {
  background: var(--panel-2);
  border: 1px solid var(--line-soft);
  border-radius: var(--radius);
  padding: 10px 9px;
  min-height: 200px;
}
.kanban-col-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 9px;
  padding-bottom: 7px;
  border-bottom: 1px solid var(--line);
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.kanban-col-count {
  font-size: 11px;
  background: var(--panel-3);
  border-radius: 8px;
  padding: 1px 6px;
  color: var(--muted);
}
.kanban-card {
  background: var(--panel);
  border: 1px solid var(--line-soft);
  border-radius: 10px;
  padding: 9px 10px;
  margin-bottom: 6px;
  cursor: pointer;
  transition: border-color .12s;
}
.kanban-card:hover { border-color: var(--line); }
.kanban-card-name {
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.kanban-card-meta { font-size: 11px; color: var(--muted); }
.kanban-empty { font-size: 11px; color: var(--muted-2); text-align: center; padding: 16px 0; }

/* =============================================
   ALBUMS — MASONRY VIEW
   ============================================= */
.albums-masonry-view {
  column-count: 4;
  column-gap: 10px;
}
@media (max-width: 1100px) { .albums-masonry-view { column-count: 3; } }
@media (max-width: 780px)  { .albums-masonry-view { column-count: 2; } }
.masonry-card {
  break-inside: avoid;
  background: var(--panel);
  border: 1px solid var(--line-soft);
  border-radius: var(--radius);
  overflow: hidden;
  cursor: pointer;
  margin-bottom: 10px;
  transition: border-color .12s;
}
.masonry-card:hover { border-color: var(--line); }
.masonry-thumb {
  width: 100%;
  object-fit: cover;
  display: block;
  background: var(--panel-3);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26px;
}
.masonry-body { padding: 9px 11px; }
.masonry-name {
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* =============================================
   NHÂN SỰ PAGE
   ============================================= */
#staff-list { display: flex; flex-direction: column; gap: 14px; }

.staff-card {
  background: var(--panel);
  border: 1px solid var(--line-soft);
  border-radius: var(--radius);
  overflow: hidden;
}
.staff-card-header {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 18px;
  border-bottom: 1px solid var(--line-soft);
  cursor: pointer;
  transition: background .12s;
}
.staff-card-header:hover { background: var(--panel-2); }
.staff-avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 700;
  flex-shrink: 0;
  background: var(--brand-soft);
  color: var(--brand-200);
}
.staff-info { flex: 1; min-width: 0; }
.staff-info strong { font-size: 15px; display: block; margin-bottom: 2px; }
.staff-info small { font-size: 12px; color: var(--muted); }
.staff-stats {
  display: flex;
  gap: 20px;
  margin-right: 10px;
}
.staff-stat { text-align: center; }
.staff-stat-n {
  font-size: 20px;
  font-weight: 700;
  color: var(--text);
  display: block;
  line-height: 1;
}
.staff-stat-l { font-size: 10px; color: var(--muted); margin-top: 2px; }
.staff-chevron {
  transition: transform .2s;
  color: var(--muted-2);
}
.staff-chevron.open { transform: rotate(180deg); }

.staff-card-body {
  padding: 14px 18px;
  display: none;
}
.staff-card-body.open { display: block; }

/* Status breakdown bar */
.staff-status-bar {
  display: flex;
  gap: 3px;
  height: 5px;
  border-radius: 3px;
  overflow: hidden;
  margin-bottom: 8px;
}
.staff-status-seg { height: 100%; border-radius: 2px; transition: flex .3s; }

.staff-status-legend {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
  font-size: 11px;
  color: var(--muted);
}
.staff-legend-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 4px;
  vertical-align: middle;
}

/* Album grid trong staff card */
.staff-album-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: 9px;
}
.staff-album-card {
  border: 1px solid var(--line-soft);
  border-radius: 11px;
  overflow: hidden;
  cursor: pointer;
  transition: border-color .12s;
}
.staff-album-card:hover { border-color: var(--line); }
.staff-album-thumb {
  height: 72px;
  background: var(--panel-3);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  overflow: hidden;
}
.staff-album-thumb img { width: 100%; height: 100%; object-fit: cover; }
.staff-album-body { padding: 7px 9px; }
.staff-album-name {
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 4px;
}
.staff-album-row { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }

/* =============================================
   PHÂN QUYỀN PAGE
   ============================================= */
.perms-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  max-width: 800px;
  margin-bottom: 14px;
}
.perm-card {
  background: var(--panel);
  border: 1px solid var(--line-soft);
  border-radius: var(--radius);
  padding: 16px 18px;
}
.perm-role {
  font-size: 14px;
  font-weight: 700;
  margin-bottom: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.perm-role code {
  font-size: 11px;
  background: var(--panel-3);
  padding: 2px 7px;
  border-radius: 6px;
  font-family: monospace;
  color: var(--muted);
}
.perm-card ul {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: var(--muted);
}
.perm-card ul li::before { content: "✓ "; color: var(--green); font-weight: 700; }
.perm-owner { border-left: 3px solid var(--amber); border-radius: 0 var(--radius) var(--radius) 0; }
.perm-editor { border-left: 3px solid var(--blue); border-radius: 0 var(--radius) var(--radius) 0; }
.perm-viewer { border-left: 3px solid var(--green); border-radius: 0 var(--radius) var(--radius) 0; }

/* =============================================
   CÀI ĐẶT PAGE
   ============================================= */
.settings-group {
  padding-bottom: 18px;
  margin-bottom: 18px;
  border-bottom: 1px solid var(--line-soft);
}
.settings-group:last-child { border-bottom: none; margin-bottom: 0; padding-bottom: 0; }
.settings-group h3 { font-size: 14px; font-weight: 700; margin: 0 0 6px; }
.settings-group .sub { color: var(--muted); font-size: 13px; margin: 0 0 12px; }
```

---

## Phần 6 — JAVASCRIPT (`app.js`)

### 6A. Thêm state vào `S` object

Tìm `const S = {` và thêm vào cuối object:
```js
albumSort: 'date',      // 'date' | 'name' | 'deadline' | 'photos'
albumStatusFilter: null, // null = tất cả, hoặc string status
albumMonth: '',          // '' = tất cả
albumViewMode: 'grid',  // 'grid' | 'list' | 'kanban' | 'masonry'
```

### 6B. Hàm `renderAlbumStatusBar()`

Thêm hàm mới — gọi khi render lại albums:

```js
function renderAlbumStatusBar() {
  const bar = document.getElementById('album-status-bar');
  if (!bar) return;

  // Đếm theo status từ S.albums (bao gồm cả trashed=false)
  const counts = {};
  const active = S.albums.filter(a => !a.trashed);
  active.forEach(a => { counts[a.status] = (counts[a.status] || 0) + 1; });

  const STATUS_COLORS = {
    new:       'var(--muted-2)',
    choosing:  'var(--amber)',
    done:      'var(--green)',
    editing:   'var(--blue)',
    delivered: 'var(--teal)',
  };
  const STATUS_LABELS = {
    new: 'Mới tạo', choosing: 'Đang chọn', done: 'Đã chốt',
    editing: 'Hậu kỳ', delivered: 'Đã giao',
  };

  const chips = [
    `<button class="status-chip ${!S.albumStatusFilter ? 'active' : ''}"
       onclick="setAlbumStatusFilter(null)">
       Tất cả <strong>${active.length}</strong>
     </button>`
  ];

  ['new','choosing','done','editing','delivered'].forEach(st => {
    const n = counts[st] || 0;
    chips.push(`
      <button class="status-chip ${S.albumStatusFilter === st ? 'active' : ''}"
        onclick="setAlbumStatusFilter('${st}')">
        <span class="chip-dot" style="background:${STATUS_COLORS[st]}"></span>
        ${STATUS_LABELS[st]} <strong>${n}</strong>
      </button>
    `);
  });

  bar.innerHTML = chips.join('');
}

function setAlbumStatusFilter(status) {
  S.albumStatusFilter = status;
  renderAlbums();
}
```

### 6C. Cập nhật hàm `renderAlbums()` (hoặc tên tương đương hiện tại)

Hàm render albums hiện tại cần được mở rộng để:

1. **Lọc + sắp xếp** trước khi render:
```js
function getFilteredAlbums() {
  const q = (document.getElementById('alb-q')?.value || '').toLowerCase().trim();
  const month = document.getElementById('alb-month')?.value || '';

  let list = S.albums.filter(a => {
    if (a.trashed) return false;
    if (S.albumStatusFilter && a.status !== S.albumStatusFilter) return false;
    if (month) {
      // Lấy tháng từ tên album (VD: "8.6 Kiều Anh" → tháng 6)
      const m = parseShootMonth(a.name);
      if (m && String(m) !== month) return false;
    }
    if (q) {
      const hay = (a.name + ' ' + (a.clientName || '')).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Sort
  if (S.albumSort === 'name') {
    list.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  } else if (S.albumSort === 'deadline') {
    list.sort((a, b) => {
      const da = calcDeadlineDays(a);
      const db = calcDeadlineDays(b);
      return (da ?? 9999) - (db ?? 9999);
    });
  } else if (S.albumSort === 'photos') {
    list.sort((a, b) => (b.photos?.length || 0) - (a.photos?.length || 0));
  } else {
    // date (default) — mới nhất lên đầu
    list.sort((a, b) => (b.shootTs || b.createdAt || 0) - (a.shootTs || a.createdAt || 0));
  }

  return list;
}

// Helper: parse tháng từ tên album "8.6 Kiều Anh 12H" → 6
function parseShootMonth(name) {
  const m = name.match(/^(\d{1,2})\.(\d{1,2})/);
  return m ? parseInt(m[2]) : null;
}

// Helper: tính số ngày còn lại đến deadline
function calcDeadlineDays(album) {
  if (!album.selectedAt || !album.deadlineDays) return null;
  const deadline = new Date(album.selectedAt).getTime() + album.deadlineDays * 86400000;
  return Math.ceil((deadline - Date.now()) / 86400000);
}
```

2. **Populate month select** khi load:
```js
function populateMonthSelect() {
  const sel = document.getElementById('alb-month');
  if (!sel) return;
  const months = new Set();
  S.albums.filter(a => !a.trashed).forEach(a => {
    const m = parseShootMonth(a.name);
    if (m) months.add(m);
  });
  // Giữ option "Tất cả tháng", thêm các tháng có album
  const currentVal = sel.value;
  sel.innerHTML = '<option value="">Tất cả tháng</option>';
  [...months].sort((a,b) => b-a).forEach(m => {
    sel.innerHTML += `<option value="${m}">Tháng ${m}</option>`;
  });
  sel.value = currentVal;
}
```

3. **Switch giữa 4 view modes**:
```js
function renderAlbumsByMode(list) {
  const container = document.getElementById('albums-grid');
  const countLabel = document.getElementById('alb-count-label');
  if (countLabel) countLabel.textContent = `${list.length} album`;

  if (S.albumViewMode === 'grid')    container.innerHTML = renderAlbumGrid(list);
  else if (S.albumViewMode === 'list')   container.innerHTML = renderAlbumList(list);
  else if (S.albumViewMode === 'kanban') container.innerHTML = renderAlbumKanban(list);
  else                                   container.innerHTML = renderAlbumMasonry(list);
}
```

### 6D. Hàm render từng view mode

#### `renderAlbumGrid(list)` — giữ style thẻ hiện có, bổ sung progress bar và deadline tag:
- Giữ cấu trúc `.album-card` hiện tại
- Thêm `<div class="card-prog"><div class="card-prog-fill" style="width:${pct}%"></div></div>`
- Thêm deadline tag dưới status pill

#### `renderAlbumList(list)` — dạng bảng:
```js
function renderAlbumList(list) {
  if (!list.length) return '<div class="empty"><div class="ico">📁</div><strong>Không tìm thấy album nào</strong></div>';
  
  const rows = list.map(a => {
    const pct = a.photos?.length ? Math.round((a.photos.filter(p=>p.review==='selected').length / a.photos.length) * 100) : 0;
    const selCount = a.photos?.filter(p => p.review === 'selected').length || 0;
    const totalCount = a.photos?.length || 0;
    const dl = calcDeadlineDays(a);
    const dlHtml = dl == null ? '—' : dl < 0
      ? `<span class="card-dl-over">Trễ ${Math.abs(dl)}n</span>`
      : dl <= 3
      ? `<span class="card-dl-soon">Còn ${dl}n</span>`
      : `<span class="card-dl-ok">${dl}n</span>`;
    const staffInitials = (a.photoStaff || 'LA').slice(0,2).toUpperCase();
    const coverUrl = a.coverPhoto ? `https://lh3.googleusercontent.com/d/${a.coverPhoto}=w80` : '';
    
    return `<div class="alv-row" onclick="openAlbumDetail('${a.id}')">
      <div class="alv-thumb">
        ${coverUrl ? `<img src="${coverUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:9px">` : '📷'}
      </div>
      <div>
        <div class="alv-name">${a.name}</div>
        <div class="alv-sub">${a.clientPhone || '—'}</div>
      </div>
      <span style="font-size:12px">${a.shootDate || '—'}</span>
      <span>${statusPill(a.status)}</span>
      <div class="alv-prog-wrap">
        <span class="alv-prog-text">${selCount}/${totalCount}${totalCount ? ` · ${pct}%` : ''}</span>
        ${totalCount > 0 ? `<div class="alv-prog-bar"><div class="alv-prog-fill" style="width:${pct}%"></div></div>` : ''}
      </div>
      <span style="font-size:12px">${dlHtml}</span>
      <span style="font-size:12px;color:var(--muted)">${a.shootDate || '—'}</span>
      <div class="alv-staff-av" title="${a.photoStaff || ''}">${staffInitials}</div>
    </div>`;
  }).join('');

  return `<div class="albums-list-view">
    <div class="alv-head">
      <span></span><span>Album</span><span>Ngày</span><span>Trạng thái</span>
      <span>Ảnh đã chọn</span><span>Deadline</span><span>Ngày chụp</span><span></span>
    </div>
    ${rows}
  </div>`;
}
```

#### `renderAlbumKanban(list)`:
```js
function renderAlbumKanban(list) {
  const STATUS_ORDER = ['new','choosing','done','editing','delivered'];
  const STATUS_LABELS = { new:'Mới tạo', choosing:'Đang chọn', done:'Đã chốt', editing:'Hậu kỳ', delivered:'Đã giao' };
  const groups = {};
  STATUS_ORDER.forEach(s => groups[s] = []);
  list.forEach(a => groups[a.status]?.push(a));

  const cols = STATUS_ORDER.map(st => {
    const items = groups[st];
    const cards = items.map(a => {
      const selCount = a.photos?.filter(p => p.review === 'selected').length || 0;
      const totalCount = a.photos?.length || 0;
      const dl = calcDeadlineDays(a);
      const dlText = dl == null ? '' : dl < 0 ? ` · Trễ` : ` · ${dl}n`;
      return `<div class="kanban-card" onclick="openAlbumDetail('${a.id}')">
        <div class="kanban-card-name">${a.name}</div>
        <div class="kanban-card-meta">${selCount}/${totalCount} ảnh${dlText}</div>
      </div>`;
    }).join('');
    
    return `<div class="kanban-col">
      <div class="kanban-col-head">
        <span>${STATUS_LABELS[st]}</span>
        <span class="kanban-col-count">${items.length}</span>
      </div>
      ${cards || '<div class="kanban-empty">Trống</div>'}
    </div>`;
  }).join('');

  return `<div class="albums-kanban-view">${cols}</div>`;
}
```

#### `renderAlbumMasonry(list)`:
```js
function renderAlbumMasonry(list) {
  if (!list.length) return '<div class="empty"><div class="ico">📁</div><strong>Không tìm thấy</strong></div>';
  
  const HEIGHTS = [100, 85, 120, 95, 80, 115, 90, 110];
  const cards = list.map((a, i) => {
    const coverUrl = a.coverPhoto ? `https://lh3.googleusercontent.com/d/${a.coverPhoto}=w300` : '';
    const selCount = a.photos?.filter(p => p.review === 'selected').length || 0;
    const totalCount = a.photos?.length || 0;
    const dl = calcDeadlineDays(a);
    const dlHtml = dl == null ? '' 
      : dl < 0 ? `<div class="card-dl-over">Trễ ${Math.abs(dl)}n</div>`
      : dl <= 3 ? `<div class="card-dl-soon">Còn ${dl}n</div>`
      : `<div class="card-dl-ok">${dl}n</div>`;
    const h = HEIGHTS[i % HEIGHTS.length];
    
    return `<div class="masonry-card" onclick="openAlbumDetail('${a.id}')">
      <div class="masonry-thumb" style="height:${h}px">
        ${coverUrl ? `<img src="${coverUrl}" style="width:100%;height:100%;object-fit:cover">` : '📷'}
      </div>
      <div class="masonry-body">
        <div class="masonry-name">${a.name}</div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          ${statusPill(a.status)}
          <span style="font-size:11px;color:var(--muted)">${selCount}/${totalCount}</span>
        </div>
        ${dlHtml}
      </div>
    </div>`;
  }).join('');

  return `<div class="albums-masonry-view">${cards}</div>`;
}
```

### 6E. Hàm `renderStaffPage()`

```js
function renderStaffPage() {
  const container = document.getElementById('staff-list');
  if (!container) return;

  // Nhóm albums (không trashed) theo thuộc tính `photoStaff`
  // `photoStaff` là tên/id của photographer đã upload ảnh gốc vào album
  const byStaff = {};
  S.albums.filter(a => !a.trashed).forEach(a => {
    const key = a.photoStaff || a.createdBy || 'unknown';
    if (!byStaff[key]) byStaff[key] = { name: a.photoStaffName || key, albums: [] };
    byStaff[key].albums.push(a);
  });

  if (!Object.keys(byStaff).length) {
    container.innerHTML = '<div class="empty"><div class="ico">👥</div><strong>Chưa có dữ liệu nhân sự</strong><span>Album cần có trường photoStaff.</span></div>';
    return;
  }

  const STATUS_COLORS = {
    new: 'var(--muted-2)', choosing: 'var(--amber)', done: 'var(--green)',
    editing: 'var(--blue)', delivered: 'var(--teal)',
  };
  const STATUS_LABELS = {
    new:'Mới tạo', choosing:'Đang chọn', done:'Đã chốt', editing:'Hậu kỳ', delivered:'Đã giao',
  };
  const STATUS_ORDER = ['new','choosing','done','editing','delivered'];

  const cards = Object.entries(byStaff)
    .sort((a,b) => b[1].albums.length - a[1].albums.length)
    .map(([staffId, data]) => {
      const albums = data.albums;
      const totalPhotos = albums.reduce((n, a) => n + (a.photos?.length || 0), 0);
      const totalSelected = albums.reduce((n, a) => n + (a.photos?.filter(p => p.review === 'selected').length || 0), 0);
      
      // Status counts cho thanh màu
      const counts = {};
      albums.forEach(a => { counts[a.status] = (counts[a.status] || 0) + 1; });
      
      const initials = data.name.split(' ').map(w => w[0]).slice(-2).join('').toUpperCase();
      
      // Bar segments
      const barSegs = STATUS_ORDER.filter(st => counts[st]).map(st =>
        `<div class="staff-status-seg" style="flex:${counts[st]};background:${STATUS_COLORS[st]}" title="${STATUS_LABELS[st]}: ${counts[st]}"></div>`
      ).join('');
      
      // Legend
      const legend = STATUS_ORDER.filter(st => counts[st]).map(st =>
        `<span><span class="staff-legend-dot" style="background:${STATUS_COLORS[st]}"></span>${STATUS_LABELS[st]} (${counts[st]})</span>`
      ).join('');
      
      // Album mini-cards
      const albumCards = [...albums].sort((a,b) => (b.shootTs||0) - (a.shootTs||0)).map(a => {
        const coverUrl = a.coverPhoto ? `https://lh3.googleusercontent.com/d/${a.coverPhoto}=w160` : '';
        const selCount = a.photos?.filter(p => p.review === 'selected').length || 0;
        const totalCount = a.photos?.length || 0;
        return `<div class="staff-album-card" onclick="openAlbumDetail('${a.id}')">
          <div class="staff-album-thumb">
            ${coverUrl ? `<img src="${coverUrl}">` : '📷'}
          </div>
          <div class="staff-album-body">
            <div class="staff-album-name">${a.name}</div>
            <div class="staff-album-row">
              ${statusPill(a.status)}
              <span style="font-size:10px;color:var(--muted)">${selCount}/${totalCount}</span>
            </div>
          </div>
        </div>`;
      }).join('');
      
      return `<div class="staff-card" id="staff-card-${staffId}">
        <div class="staff-card-header" onclick="toggleStaffCard('${staffId}')">
          <div class="staff-avatar">${initials}</div>
          <div class="staff-info">
            <strong>${data.name}</strong>
            <small>Photo — up ảnh gốc</small>
          </div>
          <div class="staff-stats">
            <div class="staff-stat">
              <span class="staff-stat-n">${albums.length}</span>
              <span class="staff-stat-l">bộ ảnh</span>
            </div>
            <div class="staff-stat">
              <span class="staff-stat-n">${totalPhotos.toLocaleString('vi')}</span>
              <span class="staff-stat-l">ảnh up</span>
            </div>
            <div class="staff-stat">
              <span class="staff-stat-n">${totalSelected}</span>
              <span class="staff-stat-l">đã chọn</span>
            </div>
          </div>
          <svg class="staff-chevron open" id="chev-${staffId}" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>
        </div>
        <div class="staff-card-body open" id="scb-${staffId}">
          <div class="staff-status-bar">${barSegs}</div>
          <div class="staff-status-legend">${legend}</div>
          <div class="staff-album-grid">${albumCards}</div>
        </div>
      </div>`;
    }).join('');

  container.innerHTML = cards;
}

function toggleStaffCard(staffId) {
  const body = document.getElementById('scb-' + staffId);
  const chev = document.getElementById('chev-' + staffId);
  if (!body) return;
  const isOpen = body.classList.contains('open');
  body.classList.toggle('open', !isOpen);
  chev?.classList.toggle('open', !isOpen);
}
```

### 6F. Event wiring trong `init()`

Thêm vào hàm `init()`:

```js
// Album filter bar events
document.getElementById('alb-q')?.addEventListener('input', () => renderAlbums());
document.getElementById('alb-month')?.addEventListener('change', () => renderAlbums());

// Sort buttons
document.getElementById('alb-sort')?.addEventListener('click', e => {
  const btn = e.target.closest('button[data-sort]');
  if (!btn) return;
  S.albumSort = btn.dataset.sort;
  document.querySelectorAll('#alb-sort button').forEach(b => b.classList.toggle('active', b === btn));
  renderAlbums();
});

// View mode buttons
document.getElementById('alb-viewmode')?.addEventListener('click', e => {
  const btn = e.target.closest('button[data-v]');
  if (!btn) return;
  S.albumViewMode = btn.dataset.v;
  document.querySelectorAll('#alb-viewmode button').forEach(b => b.classList.toggle('active', b === btn));
  renderAlbums();
});
```

Trong hàm navigate/switchPage (khi user click nav item), thêm:
```js
case 'staff':
  renderStaffPage();
  break;
```

### 6G. Cập nhật hàm `renderAlbums()` chính

Hàm `renderAlbums()` hoặc `renderAlbumList()` / `renderAlbumGrid()` hiện tại cần gọi:
```js
function renderAlbums() {
  populateMonthSelect();
  renderAlbumStatusBar();
  const list = getFilteredAlbums();
  renderAlbumsByMode(list);
  
  // Ẩn/hiện empty state
  const isEmpty = list.length === 0 && !S.albumStatusFilter && !document.getElementById('alb-q')?.value;
  document.getElementById('albums-empty')?.toggleAttribute('hidden', !isEmpty);
  document.getElementById('albums-grid').style.display = isEmpty ? 'none' : '';
}
```

---

## Phần 7 — DATA MODEL (ghi chú)

Trường `photoStaff` cần được lưu vào album khi tạo mới:
- Khi `can('drive','upload')` và user upload ảnh vào album → ghi `album.photoStaff = S.auth.user`
- Khi tạo album mới → ghi `album.photoStaff = S.auth.user` và `album.photoStaffName = S.auth.name`
- Nếu album cũ chưa có trường này → hiển thị dưới nhóm "Không rõ"

---

## Checklist khi xong

- [ ] Sidebar có đủ 6 nav items: Albums, Nhân sự, Tiến độ hậu kỳ, Thùng rác, Cài đặt, Phân quyền
- [ ] Trang Albums có filter bar (search + sort + month + view toggle)
- [ ] Trang Albums có status chips (Tất cả / Mới tạo / Đang chọn / Đã chốt / Hậu kỳ / Đã giao)
- [ ] 4 view modes hoạt động: grid, list, kanban, masonry
- [ ] Trang Nhân sự hiển thị đúng — nhóm theo photoStaff, expand/collapse
- [ ] Trang Cài đặt và Phân quyền render được (placeholder ok)
- [ ] Không có lỗi JS console khi chuyển giữa các page
- [ ] Dark mode và light mode đều đẹp
- [ ] `renderAlbums()` cũ không bị phá — chỉ extend, không rewrite từ đầu
