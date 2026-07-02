# Lam Miên Studio — Hệ thống Sheet Vận hành

Bản spec để **code sinh file `.xlsx`** (import lên Google Sheets) + **Apps Script** đồng bộ Google Calendar.

- **Nền tảng:** Google Sheets (import từ file `.xlsx` mẫu). Nhiều sale nhập đồng thời, xem trên điện thoại.
- **Tự động hoá:** Google Apps Script — đồng bộ lịch chụp → Google Calendar, tự sinh mã đơn, dựng bảng lương tháng.
- **Mô hình lương:**
  - Photo / Makeup / Retouch → **khoán theo sản phẩm** (đơn giá theo vai trò × gói/số lượng).
  - Sale → **lương cứng + hoa hồng %** trên doanh thu đơn đã chốt.
  - Mọi bộ phận → **thưởng riêng từng người** (nhập tay theo tháng).
  - Hoa hồng/đơn giá khoán → tra theo **vai trò × gói**.
- **Liên kết hệ thống chọn ảnh sẵn có:** mỗi đơn có cột `Link album` trỏ về `album.lammienstudio.com`.

---

## 1. Tổng quan luồng dữ liệu

```
        (Sale nhập)                  (Tự động)                 (Cuối tháng)
   ┌──────────────────┐        ┌──────────────────┐      ┌──────────────────┐
   │  Sheet DonHang   │──────► │   Sheet Lich     │────► │  Google Calendar │
   │ (đơn hàng gốc)   │        │ (view lịch chụp) │ AS   │  (event tự tạo)  │
   └────────┬─────────┘        └──────────────────┘      └──────────────────┘
            │
            │ (tổ sản xuất ghi công)
            ▼
   ┌──────────────────┐        ┌──────────────────┐      ┌──────────────────┐
   │ Sheet ChamCong   │──────► │   Sheet Luong    │────► │   Sheet BaoCao   │
   │ (khoán sản phẩm) │ SUMIFS │ (lương tháng)    │      │ (dashboard)      │
   └──────────────────┘        └──────────────────┘      └──────────────────┘
                    ▲                     ▲
                    └──── Sheet DanhMuc (gói, nhân sự, đơn giá, hoa hồng) ────┘
```

- **DonHang** là nguồn sự thật duy nhất về đơn.
- **DanhMuc** là nơi cấu hình (gói giá, nhân sự, đơn giá khoán, % hoa hồng, danh sách chọn).
- Các sheet còn lại **tự tính bằng công thức** hoặc **Apps Script**, sale không sửa tay.

---

## 2. Danh sách các tab (sheet)

| # | Tên tab | Vai trò | Ai nhập |
|---|---------|---------|---------|
| 0 | `HuongDan` | Hướng dẫn dùng, quy ước màu, quy trình | — (đọc) |
| 1 | `DanhMuc` | Cấu hình: nhân sự, gói, đơn giá khoán, hoa hồng, danh sách chọn | Chủ studio |
| 2 | `DonHang` | Đơn hàng — nhập liệu chính | Sale |
| 3 | `ChamCong` | Ghi công khoán theo sản phẩm | Photo/Makeup/Retouch |
| 4 | `Lich` | View lịch chụp → feed Calendar | Tự động |
| 5 | `Luong` | Bảng lương tháng từng người | Tự động + nhập thưởng/tạm ứng |
| 6 | `BaoCao` | Dashboard doanh thu, hiệu suất | Tự động |
| 7 | `KhachHang` | CRM — danh bạ khách, lịch sử chụp | Tự động + Sale |

Quy ước màu ô: **xanh nhạt = nhập tay**, **xám = công thức, đừng sửa**, **vàng = cần chú ý/deadline**.

---

## 3. Chi tiết từng sheet

### 3.1 `DanhMuc` (cấu hình)

Gồm nhiều bảng nhỏ, mỗi bảng một vùng. Đây là "bộ não" — sửa ở đây, các sheet khác tự cập nhật.

**Bảng A — Nhân sự** (vùng `A3:F...`)

| Mã NV | Tên | Vai trò | Lương cứng/tháng | % hoa hồng | Đang làm |
|-------|-----|---------|------------------|-----------|----------|
| NV01 | Ngọc (Sale) | Sale | 5,000,000 | 5% | ✓ |
| NV02 | Linh (Makeup) | Makeup | 0 | — | ✓ |
| NV03 | Huy (Photo) | Photo | 0 | — | ✓ |
| NV04 | Trang (Retouch) | Retouch | 0 | — | ✓ |

> Vai trò ∈ {Sale, Makeup, Photo, Retouch}. Lương cứng chỉ áp cho Sale; các vai trò khác = 0 (ăn khoán). % hoa hồng dùng cho sale nếu tính hoa hồng theo người thay vì theo đơn.

**Bảng B — Gói dịch vụ** (vùng `H3:L...`)

| Mã gói | Tên gói | Giá | Số ảnh giao | Ghi chú |
|--------|---------|-----|-------------|---------|
| G01 | Cá nhân Basic | 1,500,000 | 15 | 1 concept |
| G02 | Cá nhân Pro | 2,500,000 | 25 | 2 concept |
| G03 | Gia đình | 3,500,000 | 30 | ngoại cảnh |
| G04 | Kỷ yếu | 2,000,000 | 20 | |

**Bảng C — Đơn giá khoán theo Vai trò × Gói** (vùng `N3:R...`)

> Đây là bảng tra tiền công sản xuất. Mỗi ô = tiền khoán cho 1 lần làm gói đó ở vai trò đó.

| Mã gói | Makeup | Photo | Retouch (trọn gói) | Retouch (mỗi ảnh) |
|--------|--------|-------|--------------------|-------------------|
| G01 | 200,000 | 300,000 | 300,000 | 20,000 |
| G02 | 250,000 | 400,000 | 500,000 | 20,000 |
| G03 | 300,000 | 500,000 | 600,000 | 20,000 |
| G04 | 200,000 | 350,000 | 400,000 | 20,000 |

> Retouch hỗ trợ 2 kiểu: khoán trọn gói **hoặc** theo mỗi ảnh — chọn ở `ChamCong`.

**Bảng D — Hoa hồng theo Vai trò/Đơn** (vùng `T3:V...`)

| Vai trò | Kiểu hoa hồng | Giá trị |
|---------|---------------|---------|
| Sale | % doanh thu đơn | 5% |
| Sale (đơn > 3tr) | % doanh thu đơn | 7% |

**Bảng E — Danh sách chọn (cho dropdown)**

- `Nguồn khách`: Facebook, Instagram, TikTok, Giới thiệu, Khách cũ, Walk-in, Khác
- `Trạng thái đơn`: Mới, Đã cọc, Đã chụp, Đang hậu kỳ, Chờ khách chọn, Đã giao, Hoàn thành, Huỷ
- `Trạng thái TT`: Chưa cọc, Đã cọc, Đã thu đủ, Công nợ
- `Kiểu khoán`: Trọn gói, Mỗi ảnh

**Bảng F — Cơ sở / chi nhánh** (vùng `AC3:AD...`)

| Tên cơ sở | Địa chỉ / ghi chú |
|-----------|-------------------|
| 5A | Cơ sở chính |
| Cơ sở 2 | |

> **Thêm chi nhánh mới:** gõ thêm dòng ở bảng F (tối đa 8) → dropdown `Cơ sở` ở `DonHang` và ma trận báo cáo tự cập nhật.

> Các danh sách này là nguồn cho **Data Validation** ở `DonHang`. Dùng **Named Ranges** để dropdown luôn đúng.

---

### 3.2 `DonHang` (nhập liệu chính — Sale)

Mỗi dòng = 1 đơn. Cột tính tự động tô xám.

| Cột | Tên cột | Kiểu | Nguồn/Công thức |
|-----|---------|------|-----------------|
| A | Mã đơn | Auto | Apps Script sinh `LM-YYYY-####` khi có tên khách |
| B | Ngày tạo | Nhập | mặc định hôm nay |
| C | Sale phụ trách | Dropdown | Bảng A (vai trò Sale) |
| D | Tên khách | Nhập | |
| E | SĐT | Nhập | |
| F | Nguồn khách | Dropdown | Bảng E |
| G | Mã gói | Dropdown | Bảng B |
| H | Tên gói | Công thức | `VLOOKUP(G, gói, 2)` |
| I | Concept/Ghi chú | Nhập | |
| J | **Ngày chụp** | Nhập (date) | → feed Lich/Calendar |
| K | **Giờ bắt đầu** | Nhập (time) | |
| L | Giờ kết thúc | Nhập (time) | mặc định +2h nếu trống |
| M | Cơ sở / chi nhánh | Dropdown | Bảng F (sửa/thêm chi nhánh ở DanhMuc) |
| N | Makeup | Dropdown | Bảng A (Makeup) |
| O | Photo | Dropdown | Bảng A (Photo) |
| P | Retouch | Dropdown | Bảng A (Retouch) |
| Q | Giá gói | Công thức | `VLOOKUP(G, gói, 3)` |
| R | Giảm giá | Nhập | số âm/dương |
| S | Phụ thu | Nhập | |
| T | **Doanh thu** | Công thức | `Q - R + S` |
| U | Đã cọc | Nhập | |
| V | Còn lại | Công thức | `T - U` |
| W | Trạng thái đơn | Dropdown | Bảng E |
| X | Trạng thái TT | Dropdown | Bảng E |
| Y | Deadline giao | Nhập (date) | tô vàng nếu ≤3 ngày & chưa giao |
| Z | Link album | Nhập/URL | trỏ về hệ thống chọn ảnh |
| AA | Ghi chú nội bộ | Nhập | |

**Conditional formatting:**
- `W = Huỷ` → cả dòng xám mờ.
- `Y ≤ hôm nay+3` và `W ∉ {Đã giao, Hoàn tất}` → ô vàng cảnh báo.
- `X = Công nợ` → ô đỏ.

---

### 3.3 `ChamCong` (ghi công khoán — tổ sản xuất)

Mỗi dòng = 1 hạng mục công. Một đơn có thể nhiều dòng (nhiều người, phát sinh ảnh lẻ...).

| Cột | Tên | Kiểu | Công thức |
|-----|-----|------|-----------|
| A | Ngày | Nhập | |
| B | Mã đơn | Dropdown/nhập | tham chiếu DonHang |
| C | Tên khách | Công thức | `VLOOKUP(B, DonHang, ...)` |
| D | Mã gói | Công thức | `VLOOKUP(B, DonHang, ...)` |
| E | Nhân sự | Dropdown | Bảng A |
| F | Vai trò | Công thức | `VLOOKUP(E, nhân sự, 3)` |
| G | Kiểu tính | Dropdown | {Trọn gói, Mỗi ảnh} |
| H | Số lượng | Nhập | số buổi (trọn gói=1) hoặc số ảnh |
| I | Đơn giá khoán | Công thức | tra Bảng C theo Vai trò × Gói × Kiểu |
| J | **Thành tiền khoán** | Công thức | `H × I` |
| K | Ghi chú | Nhập | |

> Công thức I dùng `INDEX/MATCH` 2 chiều: hàng theo `Mã gói`, cột theo `Vai trò` (+ chọn cột "mỗi ảnh" nếu `Kiểu = Mỗi ảnh`).

---

### 3.4 `Lich` (view lịch → Google Calendar)

Bảng phẳng để Apps Script đọc. Có thể là công thức lọc từ `DonHang` (các đơn có `Ngày chụp` & chưa Huỷ), hoặc Apps Script tự quét thẳng `DonHang`.

| Cột | Tên | Nguồn |
|-----|-----|-------|
| A | Mã đơn | DonHang.A |
| B | Ngày chụp | DonHang.J |
| C | Giờ bắt đầu | DonHang.K |
| D | Giờ kết thúc | DonHang.L |
| E | Tiêu đề sự kiện | `Tên khách – Tên gói` |
| F | Địa điểm | DonHang.M |
| G | Nhân sự | Makeup + Photo |
| H | Mô tả | SĐT, concept, link album |
| I | **Calendar Event ID** | Apps Script ghi lại (để update/xoá, không tạo trùng) |
| J | Trạng thái sync | ✓ / lỗi / (trống = chưa sync) |

---

### 3.5 `Luong` (bảng lương tháng)

Có ô chọn **Tháng/Năm** ở đầu (vd `07/2026`). Mọi công thức lọc theo tháng đó.

Một dòng mỗi nhân sự:

| Cột | Tên | Công thức |
|-----|-----|-----------|
| A | Mã NV | Bảng A |
| B | Tên | Bảng A |
| C | Vai trò | Bảng A |
| D | Lương cứng | Bảng A (chỉ Sale > 0) |
| E | Tổng khoán sản phẩm | `SUMIFS(ChamCong.J; nhân sự=B; tháng(ngày)=tháng chọn)` |
| F | Doanh thu sale chốt | `SUMIFS(DonHang.T; Sale=B; tháng(ngày tạo)=tháng; trạng thái≠Huỷ)` |
| G | Hoa hồng | `F × % hoa hồng` (bậc thang nếu cần) |
| H | Thưởng riêng | **Nhập tay** từng người |
| I | Tạm ứng | **Nhập tay** (trừ) |
| J | **Thực lãnh** | `D + E + G + H − I` |

> Photo/Makeup/Retouch: D=0, G=0 → lương = khoán (E) + thưởng (H) − tạm ứng.
> Sale: E=0 → lương = cứng (D) + hoa hồng (G) + thưởng (H) − tạm ứng.

---

### 3.6 `BaoCao` (dashboard)

Các khối tổng hợp (dùng `SUMIFS`, `COUNTIFS`):

- **Doanh thu theo tháng** (12 tháng) + số đơn — có ô chọn **Năm báo cáo**.
- **Ma trận SỐ ĐƠN Tháng × Cơ sở** — kiểm soát số đơn từng tháng, tách rõ theo từng chi nhánh, có dòng/cột Tổng. Cột cơ sở tự lấy từ Bảng F.
- **Số đơn theo trạng thái** — đếm theo từng trạng thái.
- **Doanh thu theo gói** · **theo nguồn khách** — biết kênh nào hiệu quả.
- **Hiệu suất sale**: số đơn / doanh thu từng người.
- **Công nợ**: tổng `Còn lại` các đơn `Trạng thái TT = Công nợ`.

**Lọc theo tháng ngay tại `DonHang`:** hàng tiêu đề bật sẵn **bộ lọc** (AutoFilter) — bấm mũi tên cột *Ngày tạo* / *Cơ sở* / *Trạng thái* / *Sale* để lọc & đếm nhanh từng tháng, từng cơ sở.

---

### 3.7 `KhachHang` (CRM — tuỳ chọn)

| SĐT | Tên | Lần đầu | Lần gần nhất | Số đơn | Tổng chi | Ghi chú |
|-----|-----|---------|--------------|--------|----------|---------|

Tự tổng hợp từ `DonHang` theo SĐT (dùng `UNIQUE` + `SUMIFS`). Giúp nhận diện khách cũ, chăm sóc lại.

---

## 4. Google Apps Script (tự động hoá)

File `Code.gs` gắn vào Sheet. Các hàm:

| Hàm | Kích hoạt | Việc |
|-----|-----------|------|
| `onEdit(e)` | Khi sửa ô | Nếu nhập tên khách ở dòng trống → sinh Mã đơn `LM-YYYY-####`; auto điền ngày tạo. |
| `syncCalendar()` | Nút bấm / trigger mỗi giờ | Quét `Lich`: tạo/cập nhật event Google Calendar cho đơn có ngày chụp; ghi Event ID cột I; không tạo trùng. |
| `buildPayroll()` | Nút bấm | Dựng lại bảng `Luong` cho tháng đang chọn. |
| `refreshCRM()` | Trigger ngày | Cập nhật `KhachHang`. |
| `dailyDeadlineAlert()` | Trigger sáng | Gửi email/thông báo đơn sắp trễ deadline (dùng `NOTIFY_EMAIL` sẵn có của studio). |

**Menu tuỳ chỉnh** (`onOpen`): thêm menu "⚙️ Lam Miên" với các nút: *Đồng bộ Lịch*, *Tính lương tháng*, *Cập nhật CRM*.

> Calendar ID cấu hình trong `DanhMuc` (ô riêng) hoặc dùng calendar mặc định của tài khoản. Event mô tả kèm link album để mở nhanh.

---

## 5. Kế hoạch sinh file (bước code tiếp theo)

Script Python dùng **openpyxl** tạo `Lam-Mien-Van-Hanh.xlsx` gồm:

1. Tạo 8 sheet theo mục 2, đúng thứ tự.
2. `DanhMuc`: đổ **dữ liệu mẫu** (nhân sự, gói, đơn giá, hoa hồng, danh sách) — anh sửa lại theo thực tế studio.
3. `DonHang`: header + **5–10 dòng mẫu**, đủ công thức VLOOKUP/tính tiền, **Data Validation** dropdown trỏ named ranges, conditional formatting deadline/công nợ.
4. `ChamCong`: header + công thức INDEX/MATCH tra đơn giá khoán.
5. `Lich`: header + công thức lấy từ DonHang (cột Event ID để trống cho Apps Script ghi).
6. `Luong`: ô chọn tháng + công thức SUMIFS đầy đủ cho mọi nhân sự.
7. `BaoCao`: các bảng tổng hợp + vùng cho biểu đồ.
8. `HuongDan`: quy ước màu + quy trình + hướng dẫn import lên Google Sheets & cài Apps Script.
9. Định dạng: freeze header, khổ cột, màu (xanh=nhập / xám=công thức / vàng=cảnh báo), định dạng tiền VND.
10. Xuất kèm file `Code.gs` (Apps Script) + `HUONG-DAN-CAI-DAT.md`.

**Lưu ý import Google Sheets:** một số công thức mảng của Sheets (`QUERY`, `FILTER`, `UNIQUE`) không có trong Excel — sẽ ghi ở dạng công thức Google và ghi chú rõ; phần biểu đồ dashboard dựng lại sau khi import.

---

## 6. Việc anh cần chuẩn bị / xác nhận

Trước khi em sinh file, xác nhận hoặc gửi số thực tế (nếu chưa có, em điền mẫu để anh sửa sau):

1. **Danh sách nhân sự** thật: tên + vai trò + (sale) lương cứng + % hoa hồng.
2. **Bảng gói dịch vụ** thật: tên gói + giá + số ảnh.
3. **Đơn giá khoán** cho Makeup/Photo/Retouch theo từng gói.
4. **% hoa hồng sale** (một mức hay bậc thang theo giá trị đơn).
5. **Thưởng** tính theo gì (nhập tay từng tháng là đủ chưa, hay cần công thức theo KPI).

---

*Tạo: 2026-07-02 · Bản spec cho bước sinh file .xlsx + Apps Script.*
