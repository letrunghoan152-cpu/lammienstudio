# Hướng dẫn cài đặt — Hệ thống 2 file (Tổng + Sale)

Kiến trúc tách quyền:

```
  ┌────────────────────────────┐         ┌────────────────────────────┐
  │  FILE SALE                 │         │  FILE TỔNG (của bạn)        │
  │  Lam-Mien-NhapLieu-Sale    │         │  Lam-Mien-Van-Hanh         │
  │  • Sale nhập đơn           │  kéo    │  • DonHang (nhận từ Sale)  │
  │  • Bấm Đồng bộ Lịch ───────┼──lịch──►│  • Lương / Báo cáo / CRM   │
  │  • KHÔNG thấy lương/báo cáo│  studio │  • Bấm "Nhập đơn từ Sale"  │
  └────────────────────────────┘    ▲    └──────────────┬─────────────┘
              │ chia sẻ (bạn xem)    │                   │ đọc file Sale
              └──────────────────────┴───────────────────┘
```

- **Sale chỉ được chia sẻ File Sale.** Không được chia sẻ File Tổng → sale không xem được lương/báo cáo.
- **File Tổng chủ động kéo dữ liệu** từ File Sale (bạn có quyền đọc File Sale). Sale không cần quyền vào File Tổng.
- **Lịch:** cả hai đẩy sự kiện vào **một lịch Google chung của studio**. Nhờ lưu Event ID nên không tạo trùng.

---

## Bước 1 — Tạo lịch studio chung

1. [calendar.google.com](https://calendar.google.com) (tài khoản chủ studio) → cạnh "Lịch khác" bấm **+ ▸ Tạo lịch mới** → đặt tên *Lịch chụp Lam Miên* → **Tạo**.
2. Vào **Cài đặt** lịch vừa tạo → mục **Chia sẻ với người/nhóm cụ thể** → thêm email sale, quyền **"Thực hiện thay đổi với sự kiện"**.
3. Kéo xuống mục **Tích hợp lịch** → copy **ID lịch** (dạng `xxxxx@group.calendar.google.com`).

---

## Bước 2 — Đưa 2 file lên Google Sheets

Với **mỗi** file (`Lam-Mien-NhapLieu-Sale.xlsx` và `Lam-Mien-Van-Hanh.xlsx`):

1. [drive.google.com](https://drive.google.com) → **Mới ▸ Tải tệp lên**.
2. Chuột phải → **Mở bằng ▸ Google Sheets** → **Tệp ▸ Lưu dưới dạng Google Sheets**.
3. Kiểm tra dropdown (cột Cơ sở / Gói / Nhân sự). Nếu không hiện → **Dữ liệu ▸ Xác thực dữ liệu**, chọn lại vùng ở tab `Ref` (file Sale) hoặc `DanhMuc` (file Tổng).

> Lấy **ID file**: mở file, nhìn URL `docs.google.com/spreadsheets/d/`**`<ID Ở ĐÂY>`**`/edit`.

---

## Bước 3 — Gắn Apps Script

### 3A. File SALE → dán `Code-Sale.gs`
1. Mở **File Sale** ▸ **Tiện ích mở rộng ▸ Apps Script** ▸ dán toàn bộ `Code-Sale.gs`.
2. Sửa dòng đầu:
   ```js
   var CALENDAR_ID = 'dán ID lịch studio ở Bước 1';
   ```
3. Lưu ▸ chạy hàm `onOpen` một lần ▸ cấp quyền (Allow).
4. Chia sẻ File Sale cho sale (nút **Chia sẻ**, quyền *Người chỉnh sửa*).

### 3B. File TỔNG → dán `Code.gs`
1. Mở **File Tổng** ▸ **Apps Script** ▸ dán toàn bộ `Code.gs`.
2. Sửa 2 dòng đầu:
   ```js
   var CALENDAR_ID  = 'dán ID lịch studio (giống Bước 1)';
   var SALE_SHEET_ID = 'dán ID FILE SALE (Bước 2)';
   ```
3. Lưu ▸ chạy `onOpen` ▸ cấp quyền. Lần đầu Google hỏi quyền truy cập file khác + lịch → **Allow**.
4. **KHÔNG chia sẻ File Tổng cho sale.**

---

## Bước 4 — Vận hành hằng ngày

| Ai | Việc | Thao tác |
|----|------|----------|
| Sale | Nhập đơn | Tab `NhapDon` (File Sale), gõ Tên khách → tự sinh Mã HĐ |
| Sale | Lên lịch | Menu **⚙️ Lam Miên ▸ Đồng bộ Lịch chụp** → sự kiện vào lịch studio |
| Chủ | Lấy đơn về | File Tổng ▸ **⚙️ Lam Miên ▸ Nhập đơn từ Sale** → đơn chảy vào `DonHang` |
| Chủ | Xem lương/báo cáo | Tab `Luong`, `BaoCao` (tự tính) |

> **Upsert:** "Nhập đơn từ Sale" gộp theo Mã HĐ — đơn mới thì thêm, đơn đã có (sale sửa lại) thì cập nhật. Cột công thức (giá, doanh thu, còn lại) ở File Tổng vẫn giữ nguyên, tự tính lại.

---

## Tự động (tuỳ chọn)

Trong Apps Script ▸ biểu tượng **đồng hồ (Triggers)**:
- File Tổng: hàm `importFromSale` · *Time-driven ▸ Hour timer* → tự kéo đơn về mỗi giờ.
- File Tổng: hàm `dailyDeadlineAlert` · *Day timer 7–8h* (điền `NOTIFY_EMAIL` để nhận email).

---

## Sự kiện lịch sẽ hiển thị

```
━━━━━━━━━━━━━━━━━━━━━━━━
📋 THÔNG TIN LỊCH CHỤP
━━━━━━━━━━━━━━━━━━━━━━━━

🧾 Mã HĐ      : HD0011
👤 Khách hàng : Phương Lan
📞 Liên hệ    : 0366681661
💼 Dịch vụ    : Concept
📍 Cơ sở      : 5A
🏷️ Trạng thái : Hoàn thành

━━ 💰 TÀI CHÍNH ━━
💵 Tổng giá trị : 1.950.000 đ
✅ Đã cọc       : 500.000 đ
⏳ Còn lại      : 1.450.000 đ

━━ 🎬 NHÂN SỰ ━━
📸 Photo     : Trịnh Đức
💄 Makeup    : Bống Bng
🖌️ Retoucher : Ánh

━━ ✍️ GHI CHÚ CONCEPT ━━
setup bên nhà phương, cbi hoa ly kép

━━━━━━━━━━━━━━━━━━━━━━━━
💌 Đi làm đúng giờ, đọc kĩ thông tin nha các tình iêu
```

---

## Sau khi chạy được

1. File Tổng ▸ tab `DanhMuc`: thay số thật (nhân sự, gói, đơn giá khoán, % hoa hồng, cơ sở).
2. File Sale ▸ tab `Ref`: cập nhật **cùng** danh sách nhân sự / gói / cơ sở cho khớp (chỉ tên & giá, không có lương).
3. Xoá đơn mẫu ở cả hai file (chỉ xoá phần ô xanh đã nhập, giữ công thức).

> **Lưu ý đồng bộ danh mục:** khi thêm cơ sở/gói/nhân sự mới, cập nhật ở **cả** `DanhMuc` (File Tổng) và `Ref` (File Sale). Muốn khỏi nhập 2 lần, có thể để tab `Ref` của File Sale dùng `=IMPORTRANGE(File Tổng)` — báo mình nếu cần bản đó.

---

*Kèm: `KE-HOACH-SHEET-VAN-HANH.md` · `Lam-Mien-Van-Hanh.xlsx` (tổng) · `Lam-Mien-NhapLieu-Sale.xlsx` (sale) · `Code.gs` (tổng) · `Code-Sale.gs` (sale).*
