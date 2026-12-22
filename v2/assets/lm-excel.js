/* Lam Miên Studio — XUẤT EXCEL (màn Cài đặt → Xuất Excel)
   Năm phần: 1 danh mục báo cáo · 2 khoảng thời gian · 3 số liệu · 4 dựng file · 5 màn chọn.
   Nạp trước mã chính của index.html nhưng chỉ chạy khi mở màn, nên được phép gọi các hàm
   tính tiền của app (computeReport, computePayroll, bookingLines…). Mọi con số ở đây phải
   lấy từ chính các hàm đó, không tự tính lại theo cách khác. */
(function () {
  "use strict";

  const so = (v) => Number(v) || 0;
  const thang = (m) => (m ? `${m.slice(5, 7)}/${m.slice(0, 4)}` : "");
  const lam2 = (v) => Math.round(v * 100) / 100;

  /* ================= 1. DANH MỤC BÁO CÁO =================
     Mỗi báo cáo là một trang trong file. Thêm báo cáo mới: thêm một mục ở đây
     và một hàm cùng id trong tinhSo().
     C(id, tên cột, rộng, kiểu, thêm) — kiểu: chu giua dai ngay tien so dem tt
       tong:true cộng hết · tong:"dk" cộng có điều kiện · rieng: thông tin riêng tư, che được
       gop:[khoá, tên] nhiều cột bật tắt chung một nút
     tronThang: luôn tính trọn tháng · coDinh: danh sách hiện tại, không theo khoảng thời gian */
  const C = (id, t, w, k, them) => Object.assign({ id, t, w, k: k || "chu" }, them);
  const T = { tong: true }, TD = { tong: "dk" };

  function cotLuong(du) {
    // Vai trò của cả những tháng đã chốt lương, phòng khi sau này bỏ bớt vai
    const vai = new Map(); S.cfgLive.roles.forEach((x) => { if (!x.noShoot) vai.set(x.id, x); });
    Object.values((du && du.locks) || {}).forEach((l) => { if (l.locked && l.cfg) mergeCfg(l.cfg).roles.forEach((x) => { if (!x.noShoot && !vai.has(x.id)) vai.set(x.id, x); }); });
    const gop = ["viec", "Chi tiết từng phần việc"];
    return [C("thang", "Tháng", 10, "giua"), C("ten", "Nhân sự", 20),
      ...[...vai.values()].flatMap((ro) => {
        const pt = ro.basis === "percent";
        return [C("q_" + ro.id, pt ? "Doanh số (đ)" : ro.basis === "cong" ? "Số công" : `Số ${ro.unit || "lượng"}`, pt ? 14 : 9, pt ? "tien" : "so", { tong: true, nhom: ro.name, gop }),
          C("t_" + ro.id, "Thành tiền (đ)", 13, "tien", { tong: true, nhom: ro.name, gop })];
      }),
      C("cung", "Lương cứng (đ)", 13, "tien", T), C("adj", "Thưởng, khấu trừ (đ)", 13, "tien", T), C("nhan", "THỰC NHẬN (đ)", 15, "tien", T),
      C("ghi", "Ghi chú", 24), C("chot", "Chốt lương", 12, "tt")];
  }

  const BC = [
    { id: "tongquan", ten: "Tổng quan", ic: "tongquan", mo: "Con số chính, việc đang chờ và mục lục" },
    { id: "buoi", ten: "Buổi chụp", ic: "lich", dv: "buổi", mo: "Khách, gói, giá, đã thu, còn nợ, trạng thái",
      td: "Danh sách buổi chụp", giu: "khach", dk: () => ({ cot: "tt", bo: [TT.huy, TT.hoantien] }),
      phu: (t, L) => `${t.ky.phu} · Dòng mờ là buổi ${L.anHuy ? "" : "đã huỷ hoặc "}hoàn tiền, không cộng vào dòng tổng.`,
      cot: () => [C("khach", "Khách hàng", 22), C("ngay", "Ngày chụp", 12, "ngay"), C("gio", "Giờ", 7, "giua"), C("ma", "Mã đơn", 15, "giua"),
        C("sdt", "Điện thoại", 14, "giua", { rieng: true }), C("ten", "Tên buổi chụp", 26), C("goi", "Gói chụp", 16), C("cong", "Công", 7, "so"),
        C("gia", "Giá gói (đ)", 13, "tien", TD), C("phi", "Phụ phí (đ)", 12, "tien", TD), C("tong", "Tổng tiền (đ)", 14, "tien", TD),
        C("thu", "Đã thu (đ)", 14, "tien", TD), C("no", "Còn nợ (đ)", 13, "tien", { tong: "dk", no: true }),
        C("tt", "Trạng thái", 14, "tt"), C("ai", "Người phụ trách", 28, "dai"), C("ghi", "Ghi chú", 34, "dai")] },
    { id: "tra", ten: "Thanh toán", ic: "sodu", dv: "lần trả", mo: "Từng lần khách trả: ngày, hình thức, số tiền", td: "Lịch sử thanh toán",
      phu: (t, L) => t.ky.tat ? `${t.ky.phu} · Mọi khoản khách đã trả, gồm cả tiền đã nhận của buổi sau đó bị huỷ.`
        : L.tra === "ngaychup" ? `Khách trả cho các buổi chụp: ${t.ky.phu} · Gồm cả khoản cọc trả từ trước đó.`
          : `Tiền khách trả: ${t.ky.phu} · Tính theo ngày trả, gồm cả cọc cho buổi chụp sau đó.`,
      cot: () => [C("ngay", "Ngày trả", 12, "ngay"), C("gio", "Giờ", 7, "giua"), C("khach", "Khách hàng", 24), C("tien", "Số tiền (đ)", 15, "tien", T),
        C("loai", "Loại", 16, "giua"), C("pt", "Hình thức", 14, "giua"), C("ma", "Mã đơn", 15, "giua"), C("chup", "Ngày chụp", 12, "ngay"),
        C("tt", "Trạng thái buổi", 15, "tt"), C("bl", "Biên lai", 9, "giua"), C("ghi", "Ghi chú", 34, "dai")] },
    { id: "no", ten: "Khách còn nợ", ic: "dienthoai", dv: "buổi", mo: "Buổi chưa thu đủ, kèm số điện thoại để gọi", td: "Khách còn nợ", giu: "khach",
      phu: (t) => `${t.ky.phu} · Xếp theo ngày chụp, buổi cũ nhất ở trên.`,
      cot: () => [C("khach", "Khách hàng", 24), C("sdt", "Điện thoại", 15, "giua", { rieng: true }), C("ngay", "Ngày chụp", 12, "ngay"), C("ma", "Mã đơn", 15, "giua"),
        C("tong", "Tổng tiền (đ)", 15, "tien", T), C("thu", "Đã thu (đ)", 15, "tien", T), C("no", "Còn nợ (đ)", 15, "tien", { tong: true, no: true }),
        C("gan", "Lần trả gần nhất", 14, "ngay"), C("tt", "Trạng thái", 14, "tt"), C("ghi", "Ghi chú", 34, "dai")] },
    { id: "khach", ten: "Khách hàng", ic: "khach", dv: "khách", mo: "Số buổi, tổng chi tiêu của từng khách", td: "Khách hàng", giu: "ten",
      phu: (t) => `${t.ky.tat ? "Toàn bộ danh mục khách" : `Khách có buổi chụp: ${t.ky.phu}`} · Xếp theo tổng chi tiêu. Không tính buổi huỷ và hoàn tiền.`,
      cot: () => [C("ten", "Khách hàng", 28), C("sdt", "Điện thoại", 15, "giua", { rieng: true }), C("buoi", "Số buổi", 9, "dem", T), C("chi", "Tổng chi tiêu (đ)", 17, "tien", T),
        C("thu", "Đã thu (đ)", 16, "tien", T), C("no", "Còn nợ (đ)", 15, "tien", { tong: true, no: true }), C("gan", "Buổi gần nhất", 14, "ngay"), C("ghi", "Ghi chú", 36, "dai")] },
    { id: "kqkd", ten: "Kết quả kinh doanh", ic: "ketqua", dv: "tháng", tronThang: true, mo: "Thu, chi, lãi và dòng tiền theo từng tháng" },
    { id: "so", ten: "Sổ thu chi", ic: "so", dv: "khoản", mo: "Từng khoản thu khác và chi, theo ngày", td: "Sổ thu chi",
      phu: (t) => `${t.ky.phu} · Tiền khách trả nằm ở trang Thanh toán, lương nằm ở trang Bảng lương, không lặp lại ở đây.`,
      cot: () => [C("ngay", "Ngày", 12, "ngay"), C("dm", "Danh mục", 26), C("nhom", "Nhóm", 22), C("nd", "Nội dung", 40, "dai"), C("nguoi", "Người chi / nộp", 18), C("nguon", "Nguồn tiền", 20),
        C("thu", "Thu (đ)", 15, "tien", T), C("chi", "Chi (đ)", 15, "tien", T), C("hoan", "Hoàn tiền túi", 13, "tt")] },
    { id: "ung", ten: "Tạm ứng, chi tiền", ic: "tamung", dv: "khoản", mo: "Khoản nhân sự đề nghị chi, đã duyệt hay chưa", td: "Tạm ứng, chi tiền",
      phu: (t) => `${t.ky.phu} · Khoản đã duyệt cũng có trong trang Sổ thu chi.`,
      cot: () => [C("ngay", "Ngày", 12, "ngay"), C("nguoi", "Người chi", 20), C("dm", "Danh mục", 26), C("nd", "Nội dung", 40, "dai"), C("nguon", "Nguồn tiền", 20), C("tien", "Số tiền (đ)", 15, "tien", T),
        C("tt", "Tình trạng", 14, "tt"), C("lydo", "Lý do từ chối", 26, "dai")] },
    { id: "luong", ten: "Bảng lương", ic: "luong", dv: "dòng", tronThang: true, mo: "Lương từng người theo phần việc, thực nhận", td: "Bảng lương", giu: "ten",
      phu: (t) => `${t.kyThang} · Chỉ tính buổi đã chụp xong hoặc đã giao ảnh. Tháng đã chốt dùng đơn giá lúc chốt.`, cot: cotLuong },
    { id: "lichlam", ten: "Lịch làm việc", ic: "vaitro", dv: "lượt", mo: "Từng người đi buổi nào, giờ nào. Không có số tiền", td: "Lịch làm việc từng người",
      phu: (t) => `${t.ky.phu} · Không gồm buổi đã huỷ.`,
      cot: () => [C("ngay", "Ngày chụp", 12, "ngay"), C("thu", "Thứ", 11, "giua"), C("gio", "Giờ", 7, "giua"), C("khach", "Khách hàng", 24), C("viec", "Phần việc", 20), C("ten", "Tên buổi chụp", 28),
        C("goi", "Gói chụp", 16), C("ma", "Mã đơn", 15, "giua"), C("tt", "Trạng thái", 14, "tt"), C("ghi", "Ghi chú", 34, "dai")] },
    { id: "phancong", ten: "Phân công", ic: "danhmuc", dv: "dòng", mo: "Ai làm việc gì ở từng buổi, được tính bao nhiêu", td: "Phân công chi tiết",
      dk: () => ({ cot: "tt", chi: ["Đã tính lương", "Thuê ngoài"] }), phu: (t) => `${t.ky.phu} · Dòng tổng chỉ cộng phần đã chốt (Đã tính lương và Thuê ngoài).`,
      cot: () => [C("ngay", "Ngày chụp", 12, "ngay"), C("gio", "Giờ", 7, "giua"), C("khach", "Khách hàng", 24), C("ma", "Mã đơn", 15, "giua"), C("viec", "Phần việc", 14), C("nguoi", "Người làm", 20),
        C("sl", "Số lượng", 12, "so"), C("dv", "Đơn vị", 12, "giua"), C("goc", "Theo đơn giá (đ)", 14, "tien"), C("them", "Cộng thêm (đ)", 13, "tien"), C("lydo", "Lý do cộng thêm", 24, "dai"),
        C("tien", "Thành tiền (đ)", 15, "tien", TD), C("tt", "Tình trạng", 18, "tt")] },
    { id: "ngoai", ten: "Thuê ngoài", ic: "taikhoan", dv: "lượt", mo: "Chi phí trả người ngoài studio theo từng buổi", td: "Chi phí thuê ngoài",
      phu: (t) => `${t.ky.phu} · Chỉ tính buổi đã chốt. Người không thuộc studio, thoả thuận theo từng buổi.`,
      cot: () => [C("nguoi", "Người thuê ngoài", 24), C("ngay", "Ngày chụp", 12, "ngay"), C("gio", "Giờ", 7, "giua"), C("khach", "Khách hàng", 24), C("ma", "Mã đơn", 15, "giua"),
        C("viec", "Phần việc", 14), C("tien", "Chi phí (đ)", 15, "tien", T), C("ghi", "Ghi chú", 30, "dai")] },
    { id: "thuong", ten: "Thưởng, khấu trừ", ic: "thuong", dv: "khoản", tronThang: true, mo: "Thưởng, phụ cấp, khấu trừ và tạm ứng lương", td: "Thưởng, phụ cấp, khấu trừ",
      phu: (t) => `${t.kyThang} · Số âm là khoản trừ vào lương.`,
      cot: () => [C("thang", "Tháng", 12, "giua"), C("nguoi", "Nhân sự", 24), C("loai", "Loại", 18), C("nd", "Nội dung", 46, "dai"), C("tien", "Số tiền (đ)", 17, "tien", T)] },
    { id: "nhansu", ten: "Nhân sự", ic: "nhansu", dv: "người", coDinh: true, mo: "Vai trò, số buổi, lương cứng, tài khoản nhận lương", td: "Nhân sự", giu: "ten",
      phu: (t) => `Danh sách tại lúc xuất file. Số buổi tính trong: ${t.ky.phu}.`,
      cot: () => [C("ten", "Họ tên", 24), C("vai", "Vai trò", 26), C("buoi", "Số buổi tham gia", 11, "dem"), C("cung", "Lương cứng (đ)", 16, "tien"), C("tt", "Tình trạng", 13, "giua"),
        C("sdt", "Điện thoại", 15, "giua", { rieng: true }), C("nh", "Ngân hàng", 20), C("stk", "Số tài khoản", 20, "giua", { rieng: true }), C("ghi", "Ghi chú", 36, "dai")] },
    { id: "thietbi", ten: "Thiết bị", ic: "thietbi", dv: "món", coDinh: true, mo: "Thiết bị, tài sản của studio", td: "Thiết bị, tài sản",
      phu: () => "Toàn bộ danh sách tại lúc xuất file, gồm cả thiết bị không còn dùng.",
      cot: () => [C("ten", "Tên thiết bị", 32), C("loai", "Loại", 22), C("ngay", "Ngày mua", 12, "ngay"), C("sl", "Số lượng", 10, "dem", T), C("gia", "Đơn giá (đ)", 15, "tien"),
        C("tien", "Thành tiền (đ)", 16, "tien", T), C("tt", "Tình trạng", 14, "giua"), C("ghi", "Ghi chú", 34, "dai")] },
    { id: "gia", ten: "Bảng giá", ic: "goi", dv: "mục", mo: "Gói chụp, đơn giá nhân công, hệ số" },
  ];

  /* Nút bật tắt cột của một báo cáo: mỗi cột một nút, trừ các cột gộp chung */
  function nutCot(b, du) {
    const m = new Map();
    if (b.cot) b.cot(du).forEach((c) => { const [k, t] = c.gop || [c.id, c.t.replace(/ \(đ\)$/, "")]; if (!m.has(k)) m.set(k, t); });
    return m;
  }

  /* ================= 2. KHOẢNG THỜI GIAN ================= */
  const KY = [["thangnay", "Tháng này"], ["thangtruoc", "Tháng trước"], ["quynay", "Quý này"], ["namnay", "Năm nay"], ["tat", "Tất cả"], ["tuy", "Tuỳ chỉnh"]];
  const dauThang = (y, m) => `${y}-${pad(m)}-01`;
  const cuoiThang = (y, m) => `${y}-${pad(m)}-${pad(new Date(y, m, 0).getDate())}`;

  function tinhKy(L, du) {
    const [y, m] = today().split("-").map(Number), k = { tat: L.kieu === "tat", tu: "", den: "", loi: "" };
    if (L.kieu === "thangtruoc") { const d = new Date(y, m - 2, 1); k.tu = dauThang(d.getFullYear(), d.getMonth() + 1); k.den = cuoiThang(d.getFullYear(), d.getMonth() + 1); }
    else if (L.kieu === "quynay") { const q = Math.floor((m - 1) / 3) * 3 + 1; k.tu = dauThang(y, q); k.den = cuoiThang(y, q + 2); }
    else if (L.kieu === "namnay") { k.tu = `${y}-01-01`; k.den = `${y}-12-31`; }
    else if (L.kieu === "tuy") { k.tu = L.tu; k.den = L.den; }
    else if (k.tat) { const d = du ? [...du.bookings, ...du.ledger].map((x) => x.date).filter(Boolean).sort() : []; k.tu = d[0] || today(); k.den = d[d.length - 1] || today(); }
    else { k.tu = dauThang(y, m); k.den = cuoiThang(y, m); }

    if (!k.tu || !k.den) k.loi = "Nhập đủ ngày bắt đầu và ngày kết thúc.";
    else if (k.tu > k.den) k.loi = "Ngày kết thúc phải sau ngày bắt đầu.";
    if (k.loi) return Object.assign(k, { ten: "", phu: "", day: "", tron: false });

    const a = k.tu.slice(0, 7), b = k.den.slice(0, 7), [y1, m1] = a.split("-").map(Number), [y2, m2] = b.split("-").map(Number);
    k.tron = k.tat || (k.tu === dauThang(y1, m1) && k.den === cuoiThang(y2, m2));
    k.day = k.tu === k.den ? dmy(k.tu) : `${dmy(k.tu)} đến ${dmy(k.den)}`;
    if (k.tat) k.ten = "Toàn bộ dữ liệu";
    else if (k.tron && a === b) k.ten = `Tháng ${thang(a)}`;
    else if (k.tron && y1 === y2 && m1 === 1 && m2 === 12) k.ten = `Năm ${y1}`;
    else if (k.tron && y1 === y2 && m1 % 3 === 1 && m2 === m1 + 2) k.ten = `Quý ${(m1 + 2) / 3}/${y1}`;
    else k.ten = k.tu === k.den ? `Ngày ${k.day}` : `Từ ${k.day}`;
    k.phu = k.ten.includes(k.day) || (k.tron && a === b && !k.tat) ? k.ten : `${k.ten} (${k.day})`;
    k.tep = k.tat ? `Toàn bộ dữ liệu đến ${dmy(today())}` : k.ten;
    return k;
  }
  // "01/12/2026", "1/12", hoặc "12/2026" nghĩa là cả tháng
  function docNgay(s, cuoi) {
    const m = /^(\d{1,2})[/.-](\d{4})$/.exec(String(s || "").trim());
    if (!m) return dmyToIso(s, "");
    return +m[1] < 1 || +m[1] > 12 ? "" : cuoi ? cuoiThang(+m[2], +m[1]) : dauThang(+m[2], +m[1]);
  }

  /* ================= 3. SỐ LIỆU TỪNG BÁO CÁO =================
     du: dữ liệu đọc từ kho · L: lựa chọn trên màn.
     Mỗi dòng: { o:{id cột: giá trị}, tinh: có cộng vào tổng có điều kiện không, mo: in mờ }
     hoặc { nhom, phu } là dòng tiêu đề nhóm. */
  // Ngày thật của Excel (lọc, sắp xếp được), không phải chữ. Excel đọc theo giờ UTC nên ghép bằng UTC.
  const ngay = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ""); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
  const sdt = (s) => { const t = String(s || "").trim(); return /^0\d{9}$/.test(t) ? `${t.slice(0, 4)} ${t.slice(4, 7)} ${t.slice(7)}` : t; };
  const THU = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

  function tinhSo(du, L) {
    const ky = tinhKy(L, du), live = S.cfgLive, nho = {}, mc = {};
    const mot = (k, f) => (k in nho ? nho[k] : (nho[k] = f()));
    // Tháng đã chốt lương thì dùng đơn giá đã đóng băng
    const cfgOf = (m) => (mc[m] ||= du.locks[m] && du.locks[m].locked && du.locks[m].cfg ? mergeCfg(du.locks[m].cfg) : live);
    const trong = (d) => ky.tat || (!!d && d >= ky.tu && d <= ky.den);
    const trongThang = (m) => !!m && (ky.tat || (m >= ky.tu.slice(0, 7) && m <= ky.den.slice(0, 7)));
    const moi = [...du.bookings].sort(chrono), bs = moi.filter((b) => trong(b.date)), coTien = bs.filter(coDoanhThu);
    const lietKe = L.anHuy ? bs.filter((b) => ttOf(b) !== "huy") : bs;

    /* Lương cứng và chốt lương đi theo tháng, nên mấy báo cáo này luôn tính trọn tháng
       dù khoảng chọn cắt ngang. */
    const thangKy = [...new Set([...moi, ...du.adjusts, ...du.ledger].map((x) => x.month).filter(trongThang))].sort();
    if (!thangKy.length) thangKy.push((ky.den || today()).slice(0, 7));
    const kyThang = ky.tron ? ky.phu : `Tính trọn tháng ${thangKy.map(thang).join(", ")}`;
    const cuaThang = (ds, m) => ds.filter((x) => x.month === m);
    const R = () => mot("_R", () => thangKy.map((m) => computeReport(cfgOf(m), cuaThang(moi, m), cuaThang(du.ledger, m), cuaThang(du.adjusts, m))));
    const PL = () => mot("_P", () => thangKy.map((m) => ({ m, p: computePayroll(cfgOf(m), cuaThang(moi, m), cuaThang(du.adjusts, m)) })));

    const kId = new Map(du.khach.map((k) => [k.id, k])), kTen = new Map();
    du.khach.forEach((k) => { const t = khNorm(k.ten); if (t && !kTen.has(t)) kTen.set(t, k); });
    const khachCua = (b) => kId.get(b.khachId) || kTen.get(khNorm(b.customer)) || null;
    const tenGoi = (b) => [b.pkg, b.pkg2].filter(Boolean).map((id) => (pkgOf(live, id) || {}).name || id).join(" + ");
    const no = (b) => Math.max(0, bookingOwed(b));
    // Buổi huỷ kiểu cũ "trả đủ một lần" không có nghĩa là khách đã trả
    const thu = (b) => (coDoanhThu(b) || b.pay === "multi" ? bookingPaid(b) : 0);

    /* Mọi lần khách trả, chưa lọc theo khoảng thời gian */
    const moiLanTra = () => mot("_tra", () => moi.flatMap((b) => {
      if (b.pay === "multi") return (b.pays || []).map((x, i) => ({ b, ngay: x.date || "", gio: x.time || "", loai: ttpLoai[x.loai] || (i === 0 ? "Đặt cọc" : "Thanh toán"),
        pt: ttpPt[x.pt] || "", tien: so(x.amount), bl: x.anh ? "Có" : "", ghi: x.note || "" }));
      return coDoanhThu(b) ? [{ b, ngay: "", gio: "", loai: "Trả đủ một lần", pt: "", tien: bookingTotal(b), bl: "", ghi: "Buổi cũ, không ghi ngày trả" }] : [];
    }));
    const traTrongKy = () => moiLanTra().filter((x) => trong(x.ngay || x.b.date));   // theo ngày trả

    /* Ai tham gia buổi nào: một người làm hai việc ở một buổi thì gộp làm một lượt */
    const luot = () => mot("_luot", () => {
      const ng = new Map(live.staff.map((x) => [x.name, []]));
      bs.filter((b) => ttOf(b) !== "huy").forEach((b) => {
        const c = cfgOf(b.month), a = normAssign(b, c), viec = new Map();
        c.roles.forEach((ro) => (a[ro.id] || []).forEach((r) => { if (r && r.name) viec.set(r.name, [...(viec.get(r.name) || []), ro.name]); }));
        viec.forEach((v, ten) => { if (!ng.has(ten)) ng.set(ten, []); ng.get(ten).push({ b, viec: v.join(", ") }); });
      });
      return ng;
    });

    const dong = {
      tongquan: () => [{ o: {} }],
      buoi: () => lietKe.map((b) => ({ tinh: coDoanhThu(b), mo: !coDoanhThu(b), o: {
        khach: b.customer || "", ngay: ngay(b.date), gio: b.time || "", ma: b.ma || "", sdt: sdt((khachCua(b) || {}).phone), ten: b.tenJob || "", goi: tenGoi(b),
        cong: bookingCong(cfgOf(b.month), b), gia: so(b.price), phi: so(b.fee), tong: bookingTotal(b), thu: thu(b), no: no(b), tt: TT[ttOf(b)],
        ai: assignText(b, cfgOf(b.month)).parts.join("\n"), ghi: b.note || "" } })),
      tra: () => (L.tra === "ngaychup" ? moiLanTra().filter((x) => trong(x.b.date)) : traTrongKy())
        .sort((a, b) => (a.ngay || a.b.date || "").localeCompare(b.ngay || b.b.date || "") || a.gio.localeCompare(b.gio))
        .map((x) => ({ o: { ngay: ngay(x.ngay), gio: x.gio, khach: x.b.customer || "", tien: x.tien, loai: x.loai, pt: x.pt, ma: x.b.ma || "", chup: ngay(x.b.date), tt: TT[ttOf(x.b)], bl: x.bl, ghi: x.ghi } })),
      no: () => coTien.filter((b) => no(b) > 0).map((b) => ({ o: { khach: b.customer || "", sdt: sdt((khachCua(b) || {}).phone), ngay: ngay(b.date), ma: b.ma || "", tong: bookingTotal(b), thu: thu(b), no: no(b),
        gan: ngay((b.pays || []).map((x) => x.date || "").sort().pop()), tt: TT[ttOf(b)], ghi: b.note || "" } })),
      khach: () => {
        const g = new Map();
        coTien.forEach((b) => { const k = khachCua(b), id = k ? k.id : "?" + khNorm(b.customer); if (!g.has(id)) g.set(id, { k, ten: b.customer, bs: [] }); g.get(id).bs.push(b); });
        if (ky.tat) du.khach.forEach((k) => { if (!g.has(k.id)) g.set(k.id, { k, ten: k.ten, bs: [] }); });
        const cong = (ds, f) => ds.reduce((t, b) => t + f(b), 0);
        return [...g.values()].map((x) => ({ o: { ten: (x.k && x.k.ten) || x.ten || "", sdt: sdt((x.k || {}).phone), buoi: x.bs.length, chi: cong(x.bs, bookingTotal), thu: cong(x.bs, thu), no: cong(x.bs, no),
          gan: ngay(x.bs.length ? x.bs[x.bs.length - 1].date : ""), ghi: (x.k && x.k.ghiChu) || "" } })).sort((a, b) => b.o.chi - a.o.chi || a.o.ten.localeCompare(b.o.ten, "vi"));
      },
      kqkd: () => thangKy.map((m) => ({ o: { m } })),
      so: () => du.ledger.filter((l) => trong(l.date)).sort((a, b) => (a.date || "").localeCompare(b.date || "")).map((l) => {
        const c = live.chiCats.find((x) => x.id === l.cat), t = l.kind === "thu";
        return { o: { ngay: ngay(l.date), dm: t ? "Thu khác" : (c && c.name) || l.cat || "", nhom: t ? "" : CHI_GROUPS[(c && c.group) || "vh"] || "", nd: l.note || "", nguoi: l.payer || "", nguon: SOURCES[l.source] || "",
          thu: t ? so(l.amount) : 0, chi: t ? 0 : so(l.amount), hoan: l.source === "tui" ? (l.refunded ? "Đã hoàn" : "Chưa hoàn") : "" } };
      }),
      ung: () => du.ungchi.filter((u) => trong(u.date)).sort((a, b) => (a.date || "").localeCompare(b.date || "")).map((u) => ({ o: { ngay: ngay(u.date), nguoi: u.nguoi || "", dm: uCatName(u.cat), nd: u.note || "",
        nguon: SOURCES[u.nguon] || "", tien: so(u.amount), tt: U_TT[u.trangThai] || "", lydo: u.lyDo || "" } })),
      luong: () => PL().flatMap(({ m, p }) => p.list.map((x) => {
        const o = { thang: thang(m), ten: x.name, cung: x.base, adj: x.adjTotal, nhan: x.total, ghi: x.unpaid ? "Không tính lương khoán" : "", chot: du.locks[m] && du.locks[m].locked ? "Đã chốt" : "Chưa chốt" };
        cotLuong(du).forEach((c) => { if (c.id.startsWith("q_")) { const id = c.id.slice(2); o[c.id] = x.r[id] ? x.r[id].qty : 0; o["t_" + id] = roleAmt(x, id); } });
        return { o };
      })),
      lichlam: () => [...luot()].filter(([, ds]) => ds.length).flatMap(([ten, ds]) => [{ nhom: ten, phu: `${ds.length} buổi` }, ...ds.map(({ b, viec }) => ({ o: {
        ngay: ngay(b.date), thu: THU[new Date(b.date + "T00:00:00").getDay()], gio: b.time || "", khach: b.customer || "", viec, ten: b.tenJob || "", goi: tenGoi(b), ma: b.ma || "", tt: TT[ttOf(b)], ghi: b.note || "" } }))]),
      phancong: () => lietKe.flatMap((b) => { const c = cfgOf(b.month); return bookingLines(c, b).map((l) => {
        const ro = c.roles.find((x) => x.id === l.role) || { name: l.role, unit: "", basis: "qty" }, huy = ttOf(b) === "huy", khongTinh = !l.ngoai && c.unpaid.includes(l.name);
        const tt = huy ? TT.huy : khongTinh ? "Không tính lương" : !daChot(b, l.role) ? "Dự trù, chưa chốt" : l.ngoai ? "Thuê ngoài" : "Đã tính lương";
        return { tinh: tt === "Đã tính lương" || tt === "Thuê ngoài", mo: huy, o: { ngay: ngay(b.date), gio: b.time || "", khach: b.customer || "", ma: b.ma || "", viec: ro.name, nguoi: l.name, sl: l.qty,
          dv: l.ngoai ? "buổi" : ro.basis === "percent" ? "đ doanh số" : ro.basis === "cong" ? "công" : ro.unit, goc: l.base, them: l.extra, lydo: l.xnote || "", tien: huy || khongTinh ? 0 : l.pay, tt } };
      }); }),
      ngoai: () => PL().flatMap(({ p }) => (p.ngoai || []).flatMap((n) => n.jobs.filter((j) => trong(j.date)).map((j) => ({ o: { nguoi: n.name, ngay: ngay(j.date), gio: j.time || "", khach: j.customer || "", ma: j.ma || "",
        viec: roleName(j.role), tien: so(j.pay), ghi: j.xnote || "" } })))),
      thuong: () => du.adjusts.filter((a) => trongThang(a.month)).sort((a, b) => (a.month || "").localeCompare(b.month || "") || (a.createdAt || "").localeCompare(b.createdAt || ""))
        .map((a) => ({ o: { thang: thang(a.month), nguoi: a.person || "", loai: adjLabel(a.type), nd: a.note || "", tien: (ADJ_SIGN[a.type] || 1) * so(a.amount) } })),
      nhansu: () => live.staff.map((x) => ({ o: { ten: x.name, vai: x.roles.map((id) => (live.roles.find((v) => v.id === id) || { name: id }).name).join(", "), buoi: (luot().get(x.name) || []).length, cung: so(x.base),
        tt: x.active ? "Đang làm" : "Đã nghỉ", sdt: sdt(x.phone), nh: x.bank || "", stk: x.acc || "", ghi: [x.unpaid ? "Không tính lương khoán" : "", x.note].filter(Boolean).join(" · ") } })),
      thietbi: () => [...du.thietbi].sort((a, b) => (a.date || "").localeCompare(b.date || "")).map((t) => ({ o: { ten: t.name || "", loai: tbCatName(t.cat), ngay: ngay(t.date), sl: so(t.qty) || 1, gia: so(t.price),
        tien: (so(t.qty) || 1) * so(t.price), tt: t.retired ? "Đã thanh lý" : "Đang dùng", ghi: t.note || "" } })),
      gia: () => [...live.packages, ...live.roles].map((x) => ({ o: { x } })),
    };
    const lay = (id) => mot(id, dong[id]);
    return { ky, kyThang, thangKy, live, bs, coTien, R, lay, thu, no, traTrongKy, dem: (id) => lay(id).filter((d) => !d.nhom).length };
  }

  /* ================= 4. DỰNG FILE ================= */
  const MAU = { navy: "FF2E4A7D", nen: "FFE8EDF6", vach: "FFD2DCEF", muc: "FF1C2230", mo: "FF6B6F7A", nhat: "FFA9A6A0", ke: "FFE4DFD5", soc: "FFFBFAF7", trang: "FFFFFFFF",
    tot: "FF2F6B4F", totNen: "FFE5F1EA", cam: "FFA6570B", camNen: "FFFBF0E2", xau: "FFA33A3A", xauNen: "FFF7E8E8" };
  const DANG = { tien: '#,##0;[Red]-#,##0;"–"', so: '#,##0.##;-#,##0.##;"–"', dem: '#,##0;-#,##0;"–"', pct: '0.0%;[Red]-0.0%;"–"', ngay: "dd/mm/yyyy", gio: "dd/mm/yyyy hh:mm" };
  const TT_MAU = {};
  [["tot", "Đã giao ảnh", "Đã tính lương", "Đã chốt", "Đã duyệt", "Đã hoàn"], ["cam", "Đã chụp xong", "Dự trù, chưa chốt", "Chờ duyệt", "Chưa hoàn"], ["xau", "Đã huỷ", "Hoàn tiền", "Từ chối"], ["navy", "Đã đặt cọc", "Thuê ngoài"]]
    .forEach(([m, ...ds]) => ds.forEach((t) => (TT_MAU[t] = [m, m === "navy" ? "nen" : m + "Nen"])));

  const chu = (o) => ({ name: "Arial", size: 10, color: { argb: MAU.muc }, ...o });
  const to = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
  const ke = (argb) => ({ style: "thin", color: { argb: argb || MAU.ke } });
  const khung = { top: ke(), left: ke(), bottom: ke(), right: ke() };
  const chuCot = (n) => { let r = ""; while (n > 0) { r = String.fromCharCode(65 + ((n - 1) % 26)) + r; n = Math.floor((n - 1) / 26); } return r; };
  const lk = (ten) => `#'${ten}'!A1`;                       // liên kết trong file, xem suaLienKet()
  // Số dòng chữ sẽ chiếm trong ô, để đặt chiều cao: Excel không tự giãn đều trên mọi máy
  const soDong = (v, w) => String(v == null ? "" : v).split("\n").reduce((t, d) => t + Math.max(1, Math.ceil((d.length * 1.08) / Math.max(4, w - 1))), 0);

  /* Che số riêng tư: chỉ để lại ba số cuối. Ghi chú cũng có thể chứa số điện thoại nên lọc cả ô chữ. */
  const cheSo = (s) => { const t = String(s || "").replace(/\D/g, ""); return t.length > 3 ? "••• " + t.slice(-3) : String(s || ""); };
  const cheChu = (s) => String(s || "").replace(/(^|\D)((?:\+?84|0)(?:[ .-]?\d){8,10})(?!\d)/g, (_, truoc, x) => truoc + cheSo(x));

  function trang(wb, ten, ngang) {
    return wb.addWorksheet(ten, {
      properties: { defaultRowHeight: 18 }, views: [{ showGridLines: false }],
      pageSetup: { paperSize: 9, orientation: ngang === false ? "portrait" : "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true,
        margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.3, footer: 0.3 } },
      headerFooter: { oddFooter: "&L&8Lam Miên Studio&C&8&A&R&8Trang &P / &N" },
    });
  }
  /* Tiêu đề trải qua đủ cột để không bị cắt, kể cả khi người dùng chỉ giữ lại một hai cột */
  function dauTrang(ws, tieuDe, phu, rongCot, veTq) {
    let n = 0, w = 0; while (n < rongCot.length || w < 72) { w += rongCot[n] || 9; n++; }
    ws.mergeCells(1, 1, 1, n); ws.mergeCells(2, 1, 2, n);
    const a = ws.getCell(1, 1); a.value = tieuDe.toUpperCase(); a.font = chu({ size: 16, bold: true, color: { argb: MAU.navy } }); a.alignment = { vertical: "middle" }; ws.getRow(1).height = 28;
    const b = ws.getCell(2, 1); b.value = phu; b.font = chu({ italic: true, color: { argb: MAU.mo } }); b.alignment = { vertical: "top", wrapText: true }; ws.getRow(2).height = 4 + 14 * soDong(phu, w);
    if (veTq) { const c = ws.getCell(3, 1); c.value = { text: "← Về trang Tổng quan", hyperlink: lk("Tổng quan") }; c.font = chu({ size: 9, underline: true, color: { argb: MAU.navy } }); }
  }
  function oDau(c, canh) {
    c.font = chu({ bold: true, color: { argb: MAU.trang } }); c.fill = to(MAU.navy);
    c.border = { top: ke(MAU.navy), bottom: ke(MAU.navy), left: ke(MAU.vach), right: ke(MAU.vach) };
    c.alignment = { vertical: "middle", horizontal: canh || "center", wrapText: true };
  }
  function oTong(c) {
    c.font = chu({ bold: true, color: { argb: MAU.navy } }); c.fill = to(MAU.nen);
    c.border = { top: { style: "medium", color: { argb: MAU.navy } }, bottom: ke(MAU.navy), left: ke(MAU.vach), right: ke(MAU.vach) };
  }

  /* Một bảng chuẩn: tiêu đề, chú thích, đầu bảng, dữ liệu, dòng tổng.
     Trả về { chu:{id cột: chữ cột}, tong: số dòng tổng } để trang Tổng quan trỏ công thức tới. */
  function bang(wb, b, cot, dong, o) {
    const ws = trang(wb, b.ten), n = cot.length, viTri = {};
    cot.forEach((c, i) => { ws.getColumn(i + 1).width = c.w; viTri[c.id] = chuCot(i + 1); });
    dauTrang(ws, b.td, o.phu, cot.map((c) => c.w), o.veTq);

    let dau = 4; const haiTang = cot.some((c) => c.nhom);
    if (haiTang) {
      for (let i = 0; i < n;) {
        const g = cot[i].nhom; let j = i;
        if (g) { while (j + 1 < n && cot[j + 1].nhom === g) j++; ws.getCell(4, i + 1).value = g; if (j > i) ws.mergeCells(4, i + 1, 4, j + 1); }
        else { ws.mergeCells(4, i + 1, 5, i + 1); ws.getCell(4, i + 1).value = cot[i].t; }
        i = j + 1;
      }
      cot.forEach((c, i) => { oDau(ws.getCell(4, i + 1)); if (c.nhom) { ws.getCell(5, i + 1).value = c.t; oDau(ws.getCell(5, i + 1)); } });
      ws.getRow(4).height = 20; ws.getRow(5).height = 30; dau = 5;
    } else {
      cot.forEach((c, i) => { const x = ws.getCell(4, i + 1); x.value = c.t; oDau(x); });
      ws.getRow(4).height = Math.max(24, 6 + 13 * Math.max(...cot.map((c) => soDong(c.t, c.w - 2))));
    }

    const d1 = dau + 1; let r = dau, stt = 0;
    dong.forEach((d) => {
      r++; const row = ws.getRow(r);
      if (d.nhom) {                                       // dòng tiêu đề nhóm
        stt = 0; if (n > 1) ws.mergeCells(r, 1, r, n);
        const x = row.getCell(1); x.value = { richText: [{ text: d.nhom, font: chu({ size: 11, bold: true, color: { argb: MAU.navy } }) }, { text: `   ${d.phu}`, font: chu({ color: { argb: MAU.mo } }) }] };
        x.fill = to(MAU.nen); x.border = { top: ke(MAU.navy), bottom: ke(MAU.vach), left: ke(MAU.vach), right: ke(MAU.vach) }; x.alignment = { vertical: "middle" }; row.height = 24; return;
      }
      let cao = 1; const soc = stt++ % 2;
      cot.forEach((c, i) => {
        const x = row.getCell(i + 1), k = c.k; let v = d.o[c.id];
        if (v === undefined || v === "") v = null;
        if (o.che && typeof v === "string") v = c.rieng ? cheSo(v) : k === "chu" || k === "dai" ? cheChu(v) : v;
        x.value = v; x.font = chu(); x.border = khung; if (soc) x.fill = to(MAU.soc);
        if (DANG[k]) x.numFmt = DANG[k];
        x.alignment = { vertical: "middle", wrapText: k === "dai" || k === "chu", horizontal: ["tien", "so", "dem"].includes(k) ? "right" : ["giua", "ngay", "tt"].includes(k) ? "center" : "left" };
        if (k === "tt" && TT_MAU[v]) { x.font = chu({ size: 9, bold: true, color: { argb: MAU[TT_MAU[v][0]] } }); x.fill = to(MAU[TT_MAU[v][1]]); }
        if (c.no && so(v) > 0) x.font = chu({ bold: true, color: { argb: MAU.cam } });
        if (d.mo && k !== "tt") x.font = chu({ color: { argb: MAU.nhat }, strike: k === "tien" });
        if ((k === "dai" || k === "chu") && v != null) cao = Math.max(cao, soDong(v, c.w));
      });
      row.height = Math.max(20, 6 + 13 * cao);
    });
    const dCuoi = r; let dTong = null;

    if (cot.some((c) => c.tong)) {
      dTong = ++r; const row = ws.getRow(r); row.height = 24;
      const dk = b.dk && b.dk(), cotDk = dk && viTri[dk.cot];
      cot.forEach((c, i) => {
        const x = row.getCell(i + 1); oTong(x); x.alignment = { vertical: "middle", horizontal: c.tong ? "right" : "left" };
        if (!c.tong) return;
        const L = chuCot(i + 1), vung = `${L}${d1}:${L}${dCuoi}`;
        const kq = lam2(dong.filter((d) => !d.nhom && (c.tong !== "dk" || d.tinh)).reduce((t, d) => t + so(d.o[c.id]), 0));
        let f = `SUM(${vung})`;
        if (c.tong === "dk") {
          // Bỏ mất cột trạng thái thì công thức hết chỗ dựa, đành ghi thẳng con số
          const vk = cotDk && `$${cotDk}$${d1}:$${cotDk}$${dCuoi}`;
          f = !cotDk ? null : dk.chi ? dk.chi.map((g) => `SUMIFS(${vung},${vk},"${g}")`).join("+") : `SUMIFS(${vung},${dk.bo.map((g) => `${vk},"<>${g}"`).join(",")})`;
        }
        x.value = f ? { formula: f, result: kq } : kq; x.numFmt = DANG[c.k];
      });
      const het = cot.findIndex((c) => c.tong);
      if (het > 0) { row.getCell(1).value = "TỔNG CỘNG"; if (het > 1) ws.mergeCells(r, 1, r, het); }
    }
    const giu = b.giu ? cot.findIndex((c) => c.id === b.giu) + 1 : 0;
    ws.views = [{ state: "frozen", xSplit: giu, ySplit: dau, showGridLines: false, topLeftCell: `${chuCot(giu + 1)}${d1}` }];
    if (!haiTang && !dong.some((d) => d.nhom)) ws.autoFilter = { from: { row: dau, column: 1 }, to: { row: dCuoi, column: n } };
    ws.pageSetup.printTitlesRow = `4:${dau}`;
    return { chu: viTri, tong: dTong };
  }

  /* Kết quả kinh doanh: mỗi tháng một cột, cộng dồn bằng công thức thật */
  function trangKqkd(wb, b, t, du, veTq) {
    const R = t.R(), nT = t.thangKy.length, cT = nT > 1 ? nT + 2 : 2;       // một tháng thì không cần cột tổng
    const ws = trang(wb, b.ten, nT > 4), O = {}, rong = [36]; for (let i = 2; i <= cT; i++) rong.push(16);
    rong.forEach((w, i) => (ws.getColumn(i + 1).width = w));
    dauTrang(ws, b.ten, `${t.kyThang} · Đơn vị: đồng. Doanh thu tính theo tháng của buổi chụp, không tính buổi huỷ và hoàn tiền.`, rong, veTq);
    ["Chỉ tiêu", ...t.thangKy.map((m) => "Tháng " + thang(m)), ...(nT > 1 ? ["Tổng cộng"] : [])].forEach((x, i) => { const c = ws.getCell(4, i + 1); c.value = x; oDau(c, i ? "right" : "left"); });
    ws.getRow(4).height = 24;
    let r = 4; const tongR = (f) => R.reduce((s, x, i) => s + so(f(x, i)), 0);
    const dongKd = (khoa, ten, lay, kieu = {}) => {
      r++; O[khoa] = r; const row = ws.getRow(r); row.height = kieu.dam ? 24 : 20;
      for (let i = 1; i <= cT; i++) {
        const c = row.getCell(i), L = chuCot(i), laTong = i > nT + 1;
        c.border = khung; c.font = chu({ bold: !!kieu.dam || laTong }); c.alignment = { vertical: "middle", horizontal: i === 1 ? "left" : "right", indent: i === 1 && !kieu.dam ? 1 : 0 };
        if (i === 1) c.value = ten;
        else {
          const kq = !laTong ? lay(R[i - 2], i - 2) : kieu.tong ? kieu.tong() : tongR(lay);
          const f = kieu.f ? kieu.f(L) : laTong && !kieu.tong ? `SUM(B${r}:${chuCot(cT - 1)}${r})` : null;
          c.value = kq == null ? null : f ? { formula: f, result: kq } : kq; c.numFmt = DANG[kieu.k || "tien"];
        }
        if (kieu.dam) oTong(c);
      }
    };
    const nhomKd = (ten) => { r++; ws.mergeCells(r, 1, r, cT); const c = ws.getCell(r, 1); c.value = ten.toUpperCase(); c.font = chu({ size: 9, bold: true, color: { argb: MAU.mo } }); c.alignment = { vertical: "bottom" }; ws.getRow(r).height = 24; };

    nhomKd("Doanh thu");
    dongKd("n", "Số buổi chụp có doanh thu", (x) => x.n, { k: "dem" });
    dongKd("hd", "Giá trị gói chụp", (x) => x.hd);
    dongKd("fee", "Phụ phí, mua thêm", (x) => x.fee);
    dongKd("tk", "Thu khác", (x) => x.thuKhac);
    dongKd("tt", "TỔNG THU", (x) => x.tongThu, { dam: true, f: (L) => `SUM(${L}${O.hd}:${L}${O.tk})` });
    nhomKd("Chi phí vận hành");
    dongKd("luong", "Nhân công (lương, thưởng, thuê ngoài)", (x) => x.luong.total);
    const dm = new Map(); R.forEach((x) => x.cats.forEach((c) => { if (c.group === "vh" && c.spent) dm.set(c.id, c.name); }));
    dm.forEach((ten, id) => dongKd("dm_" + id, ten, (x) => (x.cats.find((c) => c.id === id) || {}).spent || 0));
    dongKd("tc", "TỔNG CHI PHÍ", (x) => x.luong.total + x.vh, { dam: true, f: (L) => `SUM(${L}${O.luong}:${L}${O.luong + dm.size})` });
    nhomKd("Lợi nhuận");
    dongKd("lai", "LÃI VẬN HÀNH", (x) => x.laiVH, { dam: true, f: (L) => `${L}${O.tt}-${L}${O.tc}` });
    dongKd("ts", "Tỷ suất lãi trên tổng thu", (x) => (x.tongThu ? x.laiVH / x.tongThu : 0), { k: "pct", f: (L) => `IF(${L}${O.tt}=0,0,${L}${O.lai}/${L}${O.tt})`,
      tong: () => { const s = tongR((x) => x.tongThu); return s ? tongR((x) => x.laiVH) / s : 0; } });
    dongKd("chu", "Lương và rút của chủ studio", (x) => x.chu);
    dongKd("dt", "Đầu tư, chi một lần", (x) => x.dt);
    nhomKd("Dòng tiền");
    dongKd("no", "Khách còn nợ", (x) => x.no);
    dongKd("dong", "DÒNG TIỀN RÒNG", (x) => x.dongTien, { dam: true, f: (L) => `${L}${O.lai}-${L}${O.chu}-${L}${O.dt}-${L}${O.no}` });
    dongKd("tui", "Tiền túi chưa hoàn lại", (x) => x.tuiOpenTotal);
    if (t.thangKy.some((m) => du.bal[m])) dongKd("bal", "Số dư tài khoản cuối tháng (tự nhập)", (x, i) => balOf(du.bal[t.thangKy[i]]), { tong: () => null });
    ws.views = [{ state: "frozen", xSplit: 1, ySplit: 4, showGridLines: false, topLeftCell: "B5" }]; ws.pageSetup.printTitlesRow = "4:4";
    return { o: (k) => `'${b.ten}'!${chuCot(cT)}${O[k]}` };
  }

  /* Bảng giá: mấy bảng nhỏ xếp dọc */
  function trangGia(wb, b, t, du, veTq) {
    const ws = trang(wb, b.ten, false), rong = [32, 30, 18, 18], live = t.live; rong.forEach((w, i) => (ws.getColumn(i + 1).width = w));
    dauTrang(ws, "Bảng giá và cách tính công", "Mức đang áp dụng tại lúc xuất file. Buổi đã nhập giữ giá lúc tạo.", rong, veTq);
    let r = 3;
    const khoi = (ten, dau, dong, kieu) => {
      r += 2; const c = ws.getCell(r, 1); c.value = ten; c.font = chu({ size: 12, bold: true, color: { argb: MAU.navy } }); ws.getRow(r).height = 22; r++;
      dau.forEach((x, i) => { const o = ws.getCell(r, i + 1); o.value = x; oDau(o); }); ws.getRow(r).height = 22;
      dong.forEach((d) => { r++; ws.getRow(r).height = 20; d.forEach((v, i) => { const o = ws.getCell(r, i + 1), k = kieu[i]; o.value = v; o.font = chu(); o.border = khung;
        if (DANG[k] && typeof v === "number") o.numFmt = DANG[k]; o.alignment = { vertical: "middle", horizontal: DANG[k] ? "right" : "left" }; }); });
    };
    khoi("Gói chụp", ["Gói", "Hệ số công", "Giá niêm yết (đ)", "Số ảnh"], live.packages.map((p) => [p.name, so(p.hs), so(p.price), so(p.soAnh)]), ["chu", "so", "tien", "dem"]);
    khoi("Đơn giá nhân công", ["Vai trò", "Cách tính", "Mức", "Đơn vị"], live.roles.map((x) => (x.noShoot ? [x.name, "Chỉ hưởng lương cứng", null, null]
      : [x.name, BASIS[x.basis] || "", so(x.rate), x.basis === "percent" ? "% giá gói" : `đ / ${x.unit || "lượng"}`])), ["chu", "chu", "so", "chu"]);
    khoi("Hệ số cộng thêm", ["Mục", "Hệ số công"], [["Thêm một bộ trang phục", so(live.coef.outfit)], ["Thêm một concept", so(live.coef.concept)], ["Trừ khi chụp hai gói", so(live.coef.combo)]], ["chu", "so"]);
    const chot = Object.entries(du.locks).sort();
    if (chot.length) khoi("Tháng đã chốt lương", ["Tháng", "Trạng thái", "Thời điểm"], chot.map(([m, l]) => [thang(m), l.locked ? "Đã chốt" : "Đã mở chốt", l.at ? new Date(l.at).toLocaleString("vi-VN") : null]), ["chu", "chu", "chu"]);
  }

  /* Trang đầu: con số chính, việc đang chờ, mục lục */
  function trangTongQuan(ws, t, L, V, mucLuc, rong) {
    const { ky, live, coTien, bs } = t, st = live.studio || {}, cong = (ds, f) => ds.reduce((s, x) => s + f(x), 0);
    [34, 48, 20].forEach((w, i) => (ws.getColumn(i + 1).width = w));
    dauTrang(ws, st.ten || "Lam Miên Studio", `Báo cáo vận hành · ${ky.ten}`, [34, 48, 20], false);
    ws.getCell(2, 1).font = chu({ size: 12, color: { argb: MAU.mo } }); ws.getRow(2).height = 22;
    let r = 3; const luc = new Date();
    [["Khoảng thời gian", ky.day], ["Xuất lúc", new Date(Date.UTC(luc.getFullYear(), luc.getMonth(), luc.getDate(), luc.getHours(), luc.getMinutes()))],
      ["Liên hệ", [st.diaChi, st.phone, st.email].filter(Boolean).join(" · ")], ...(L.che ? [["Lưu ý", "Đã che số điện thoại và số tài khoản, chỉ để lại ba số cuối."]] : [])].forEach(([a, v]) => {
      r++; ws.mergeCells(r, 2, r, 3); const x = ws.getCell(r, 1), y = ws.getCell(r, 2); x.value = a; x.font = chu({ color: { argb: MAU.mo } }); y.value = v; y.font = chu();
      if (v instanceof Date) y.numFmt = DANG.gio; y.alignment = { horizontal: "left", vertical: "middle", wrapText: true }; ws.getRow(r).height = 18; });
    const muc = (ten) => { r += 2; const c = ws.getCell(r, 1); c.value = ten; c.font = chu({ size: 12, bold: true, color: { argb: MAU.navy } }); ws.getRow(r).height = 22; };
    const dongSo = ([a, gt, v, k, dam]) => {
      r++; ws.getRow(r).height = 24;
      [a, gt, v].forEach((x, j) => { const c = ws.getCell(r, j + 1); c.value = x; c.border = { bottom: ke() }; if (dam) oTong(c); if (j === 2) c.numFmt = DANG[k];
        c.font = j === 1 ? chu({ size: 9, color: { argb: MAU.mo } }) : chu({ bold: true, size: j === 2 ? 12 : 10, ...(dam ? { color: { argb: MAU.navy } } : {}) });
        c.alignment = { vertical: "middle", horizontal: j === 2 ? "right" : "left", wrapText: j === 1 }; });
    };
    /* Có trang chi tiết trong file thì trỏ công thức tới đó, không thì ghi thẳng con số */
    const tro = (o, kq) => (o ? { formula: o, result: kq } : kq);
    const oTongCua = (id, cot) => V[id] && V[id].tong && V[id].chu[cot] && `'${BC.find((b) => b.id === id).ten}'!${V[id].chu[cot]}${V[id].tong}`;
    const kd = (k) => V.kqkd && V.kqkd.o(k), R = ky.tron ? t.R() : null, noDs = coTien.filter((b) => t.no(b) > 0), boDi = bs.length - coTien.length;

    muc("Con số chính");
    dongSo(["Số buổi chụp", boDi ? `Không tính ${boDi} buổi huỷ hoặc hoàn tiền` : "", coTien.length, "dem"]);
    if (R) dongSo(["Tổng thu", "Giá gói, phụ phí và thu khác", tro(kd("tt"), cong(R, (x) => x.tongThu)), "tien"]);
    else dongSo(["Tổng tiền các buổi", "Giá gói và phụ phí", tro(oTongCua("buoi", "tong"), cong(coTien, bookingTotal)), "tien"]);
    dongSo(["Khách đã trả", "Cho các buổi chụp trong khoảng này", tro(oTongCua("buoi", "thu"), cong(coTien, t.thu)), "tien"]);
    dongSo(["Khách còn nợ", noDs.length ? `${noDs.length} buổi chưa thu đủ` : "Đã thu đủ", tro(oTongCua("no", "no") || oTongCua("buoi", "no"), cong(noDs, t.no)), "tien"]);
    if (!ky.tat) dongSo(["Tiền thu theo ngày trả", "Tiền khách trả trong khoảng này, gồm cả cọc cho buổi chụp sau đó",
      tro(L.tra === "ngaytra" && oTongCua("tra", "tien"), cong(t.traTrongKy(), (x) => x.tien)), "tien"]);
    if (R) {
      dongSo(["Tổng chi phí", "Nhân công và chi vận hành", tro(kd("tc"), cong(R, (x) => x.luong.total + x.vh)), "tien"]);
      dongSo(["Lãi vận hành", "Chưa trừ phần của chủ studio và đầu tư", tro(kd("lai"), cong(R, (x) => x.laiVH)), "tien", true]);
    }

    const nay = today(), dem = (f) => bs.filter(f).length;
    const viec = [["Sắp chụp", "Đã đặt cọc, chưa tới ngày chụp", dem((b) => ttOf(b) === "datcoc" && b.date >= nay)],
      ["Chưa bấm Chụp xong", "Đã qua ngày chụp mà trạng thái vẫn là đặt cọc", dem((b) => ttOf(b) === "datcoc" && b.date < nay)],
      ["Chờ giao ảnh", "Đã chụp xong, chưa giao ảnh cho khách", dem((b) => ttOf(b) === "chupxong")],
      ["Thiếu thông tin", "Chưa đủ người phụ trách hoặc chưa có giá", dem(isMiss)]].filter((x) => x[2]);
    muc("Việc đang chờ");
    if (viec.length) viec.forEach((x) => dongSo([...x, "dem"]));
    else { r++; const c = ws.getCell(r, 1); c.value = "Không có việc nào đang chờ."; c.font = chu({ color: { argb: MAU.mo } }); }

    muc("Trong file này có gì");
    r++; ["Trang", "Nội dung", "Số lượng"].forEach((x, i) => { const c = ws.getCell(r, i + 1); c.value = x; oDau(c, i === 2 ? "right" : "left"); }); ws.getRow(r).height = 22;
    mucLuc.forEach(({ b, n }) => { r++; const a = ws.getCell(r, 1), m = ws.getCell(r, 2), c = ws.getCell(r, 3);
      a.value = { text: b.ten, hyperlink: lk(b.ten) }; a.font = chu({ underline: true, color: { argb: MAU.navy } }); m.value = b.mo; m.font = chu(); c.value = `${n} ${b.dv}`; c.font = chu();
      [a, m, c].forEach((x) => { x.border = khung; x.alignment = { vertical: "middle", wrapText: true, horizontal: x === c ? "right" : "left" }; }); ws.getRow(r).height = Math.max(20, 6 + 13 * soDong(b.mo, 48)); });
    if (rong.length) { r++; ws.mergeCells(r, 1, r, 3); const c = ws.getCell(r, 1); c.value = `Không có dữ liệu trong khoảng này nên không tạo trang: ${rong.join(", ")}.`;
      c.font = chu({ size: 9, italic: true, color: { argb: MAU.mo } }); c.alignment = { wrapText: true, vertical: "middle" }; ws.getRow(r).height = 28; }
    ws.pageSetup.printArea = `A1:C${r}`;
  }

  /* Thư viện ghi liên kết trong file thành nửa trong nửa ngoài (có địa chỉ ô nhưng lại trỏ ra một tệp khác),
     bấm vào có máy nhảy, có máy báo lỗi. Sửa lại đúng chuẩn Excel ngay trước khi đóng gói. */
  function suaLienKet(wb) {
    const x = wb.xlsx, goc = x.addWorksheets;
    x.addWorksheets = function (zip, model) {
      return goc.call(this, { append(s, o) {
        if (/^xl\/worksheets\/sheet\d+\.xml$/.test(o.name)) s = s.replace(/<hyperlink ref="([A-Z]+\d+)" r:id="[^"]*" location="#/g, '<hyperlink ref="$1" location="');
        else if (/^xl\/worksheets\/_rels\//.test(o.name)) s = s.replace(/<Relationship [^>]*Target="#[^>]*>/g, "");
        return zip.append(s, o);
      } }, model);
    };
  }

  function dungFile(ExcelJS, du, L) {
    const t = tinhSo(du, L); if (t.ky.loi) throw new Error(t.ky.loi);
    const wb = new ExcelJS.Workbook(); wb.creator = "Lam Miên Studio"; wb.title = `Lam Miên Studio · ${t.ky.ten}`; wb.created = new Date(); wb.calcProperties = { fullCalcOnLoad: true };
    const chon = BC.filter((b) => !L.bo.includes(b.id)), coTq = chon[0] && chon[0].id === "tongquan";
    const tq = coTq ? trang(wb, "Tổng quan", false) : null, V = {}, mucLuc = [], rong = [];
    chon.forEach((b) => {
      if (b.id === "tongquan") return;
      const dong = t.lay(b.id); if (!dong.length) { rong.push(b.ten); return; }
      if (b.id === "kqkd") V.kqkd = trangKqkd(wb, b, t, du, coTq);
      else if (b.id === "gia") trangGia(wb, b, t, du, coTq);
      else {
        const an = L.cot[b.id] || [], cot = b.cot(du).filter((c) => !an.includes(c.gop ? c.gop[0] : c.id));
        V[b.id] = bang(wb, b, cot, dong, { phu: b.phu(t, L), veTq: coTq, che: L.che });
      }
      mucLuc.push({ b, n: t.dem(b.id) });
    });
    if (tq) trangTongQuan(tq, t, L, V, mucLuc, rong);
    if (!wb.worksheets.length) { const e = new Error("rong"); e.code = "rong"; throw e; }
    suaLienKet(wb);
    const mot = mucLuc.length === 1 && !coTq ? `${mucLuc[0].b.ten} - ` : "";
    return { wb, ten: `Lam Miên Studio - ${mot}${t.ky.tep}.xlsx`.replace(/[\\/:*?"<>|]/g, "-") };
  }

  /* ================= 5. MÀN CHỌN ================= */
  const MAC = () => ({ bo: [], cot: {}, kieu: "thangnay", tu: "", den: "", che: false, anHuy: false, tra: "ngaytra" });
  const XK = { L: null, du: null, t: null, ban: false, tin: "", loi: "", go: {}, sai: {}, cotCua: "" };
  const el = document.getElementById("exportCard");

  /* Nhớ lựa chọn lần trước trên máy này. Đọc lại thì lọc kỹ: bản cũ có thể chứa báo cáo, cột đã bỏ. */
  function docNho() {
    const L = MAC(); let c = null;
    try { c = JSON.parse(lsGet("lm_xuat") || "null"); } catch (e) { c = null; }
    if (!c || typeof c !== "object") return L;
    if (Array.isArray(c.bo)) L.bo = BC.map((b) => b.id).filter((id) => c.bo.includes(id));
    BC.forEach((b) => { const cu = c.cot && c.cot[b.id]; if (!b.cot || !Array.isArray(cu)) return;
      const co = [...nutCot(b, null).keys()], an = co.filter((k) => cu.includes(k)); if (an.length && an.length < co.length) L.cot[b.id] = an; });
    if (KY.some(([k]) => k === c.kieu)) L.kieu = c.kieu;
    ["tu", "den"].forEach((k) => { if (/^\d{4}-\d\d-\d\d$/.test(c[k])) L[k] = c[k]; });
    L.che = c.che === true; L.anHuy = c.anHuy === true; if (c.tra === "ngaychup") L.tra = "ngaychup";
    return L;
  }
  async function napDu() {
    const [bookings, adjusts, ledger, ungchi, khach, thietbi, locks, bal] = await Promise.all(
      ["bookings", "adjust", "ledger", "ungchi", "khach", "thietbi", "locks", "bal"].map(async (c) => snapList(await S.db.collection(c).get())));
    const theoId = (ds) => Object.fromEntries(ds.map(({ id, ...x }) => [id, x]));
    return { bookings, adjusts, ledger, ungchi, khach, thietbi, locks: theoId(locks), bal: theoId(bal) };
  }
  function napThuVien() {
    if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
    return napThuVien.p ||= new Promise((ok, hong) => {
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js"; s.crossOrigin = "anonymous";
      s.integrity = "sha512-dlPw+ytv/6JyepmelABrgeYgHI0O+frEwgfnPdXDTOIZz+eDgfW07QXG02/O8COfivBdGNINy+Vex+lYmJ5rxw==";
      const loi = () => { napThuVien.p = null; s.remove(); const e = new Error("thuvien"); e.code = "thuvien"; hong(e); };
      s.onload = () => (window.ExcelJS ? ok(window.ExcelJS) : loi()); s.onerror = loi;
      document.head.appendChild(s);
    });
  }

  const ic = (ten, nho) => `<svg class="ic${nho ? " ic-s" : ""}" aria-hidden="true"><use href="#ic-${ten}"></use></svg>`;
  const TICH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 12.5l4 4L18 8"></path></svg>';

  function theBaoCao(b) {
    const { L, t } = XK, on = !L.bo.includes(b.id), n = t && !t.ky.loi && b.dv ? t.dem(b.id) : null, trong = n === 0, an = (L.cot[b.id] || []).length;
    const tong = b.cot ? nutCot(b, XK.du).size : 0;
    return `<div class="xkO${on ? " on" : ""}${trong ? " trong" : ""}${on && b.cot ? " co" : ""}">
      <button type="button" class="xkChon" role="checkbox" aria-checked="${on}" data-xk="bc:${b.id}">
        <span class="xkIc">${ic(b.ic)}</span>
        <span class="xkChu"><b>${esc(b.ten)}</b>${n ? `<i>${n.toLocaleString("vi-VN")} ${b.dv}</i>` : ""}<small>${trong ? (b.coDinh ? "Chưa có dữ liệu" : "Không có dữ liệu trong khoảng này") : esc(b.mo)}</small></span>
        <span class="xkTich">${TICH}</span></button>
      ${on && b.cot ? `<button type="button" class="xkCot${an ? " bot" : ""}" data-xk="cot:${b.id}" aria-label="Chọn cột cho trang ${esc(b.ten)}">${an ? `${tong - an}/${tong} cột` : "Cột"}</button>` : ""}
    </div>`;
  }
  /* Màn chia thành từng vùng, vùng nào đổi mới vẽ lại vùng đó. Vẽ lại hết một lượt thì
     con trỏ văng khỏi ô ngày khi bấm Tab, và cú bấm nút ngay sau khi gõ ngày bị nuốt mất. */
  const VUNG = {};
  function vung(id, html) {
    const o = document.getElementById("xkv_" + id);
    if (o && VUNG[id] !== html) { o.innerHTML = html; VUNG[id] = html; }
  }
  function dungKhung() {
    if (document.getElementById("xkv_dau")) return;
    el.innerHTML = `<div class="xkDau" id="xkv_dau"></div>
      <div class="xkLuoi" id="xkv_luoi"></div>
      <div class="xkMuc"><h3>Khoảng thời gian</h3><div class="chips" role="group" aria-label="Khoảng thời gian" id="xkv_ky"></div><div id="xkv_ngay"></div><p class="note" id="xkv_ghi"></p></div>
      <div class="xkMuc" id="xkv_op"></div>
      <div class="xkChan"><div class="xkTom" role="status" id="xkv_tom"></div><div id="xkv_nut"></div></div>`;
  }
  const oNgay = (k, nhan) => `<div class="f"><label for="xk_${k}">${nhan}</label><input id="xk_${k}" data-xk="ngay:${k}" placeholder="VD: ${k === "tu" ? "01" : "31"}/12/2026" autocomplete="off"></div>`;

  function ve() {
    if (!el || !XK.L) return;
    dungKhung();
    const { L, t, du } = XK, ky = tinhKy(L, du), coSo = t && !t.ky.loi, nut = (k) => `data-xk="${k}"`;
    const loiKy = L.kieu === "tuy" && (XK.sai.tu || XK.sai.den) ? "Ngày không có thật hoặc gõ chưa đúng kiểu. VD 01/12/2026, hoặc 12/2026 cho cả tháng." : ky.loi;
    const chon = BC.filter((b) => !L.bo.includes(b.id));
    const trong = coSo ? chon.filter((b) => b.dv && !t.dem(b.id)).length : 0, boCot = chon.reduce((s, b) => s + (L.cot[b.id] || []).length, 0);
    const khac = JSON.stringify({ ...L, kieu: "", tu: "", den: "" }) !== JSON.stringify({ ...MAC(), kieu: "", tu: "", den: "" });
    const giu = document.activeElement && el.contains(document.activeElement) ? document.activeElement.getAttribute("data-xk") : null;

    vung("dau", `<div><h2>Chọn báo cáo cần xuất</h2><p class="note">Mỗi báo cáo thành một trang trong file Excel.</p></div>
      <div class="xkLinks">${khac ? `<button type="button" class="xkLink phu" ${nut("goc")}>Về mặc định</button>` : ""}
        ${chon.length && chon.length < BC.length ? `<button type="button" class="xkLink" ${nut("het")}>Chọn tất cả</button>` : ""}
        <button type="button" class="xkLink" ${nut("tatca")}>${chon.length ? "Bỏ chọn tất cả" : "Chọn tất cả"}</button></div>`);
    vung("luoi", BC.map(theBaoCao).join(""));
    vung("ky", KY.map(([k, ten]) => `<button type="button" class="chip" aria-pressed="${L.kieu === k}" ${nut("ky:" + k)}>${ten}</button>`).join(""));

    const thangCo = du ? [...new Set(du.bookings.map((b) => b.month).filter(Boolean))].sort().reverse() : [];
    vung("ngay", L.kieu !== "tuy" ? "" : `<div class="xkNgay">${oNgay("tu", "Từ ngày")}${oNgay("den", "Đến ngày")}
      <div class="f"><label for="xk_thang">Hoặc lấy trọn một tháng</label><select id="xk_thang" ${nut("thang")}><option value="">Chọn tháng…</option>${thangCo.map((m) => `<option value="${m}">Tháng ${thang(m)}</option>`).join("")}</select></div></div>`);
    ["tu", "den"].forEach((k) => { const o = document.getElementById("xk_" + k); if (!o) return;
      if (document.activeElement !== o) o.value = XK.go[k] !== undefined ? XK.go[k] : dmy(L[k]);
      o.classList.toggle("bad", !!XK.sai[k]); });
    { const o = document.getElementById("xk_thang"), m = ky.tu.slice(0, 7); if (o) o.value = !loiKy && ky.tron && ky.den.slice(0, 7) === m && thangCo.includes(m) ? m : ""; }

    const lech = !loiKy && !ky.tron && coSo;                // khoảng cắt ngang tháng
    vung("ghi", esc(loiKy || (lech ? `Khoảng này không trọn tháng. Riêng Kết quả kinh doanh, Bảng lương và Thưởng, khấu trừ vẫn tính trọn tháng ${t.thangKy.map(thang).join(", ")}.`
      : "Mọi báo cáo lọc theo khoảng này. Riêng Nhân sự, Thiết bị và Bảng giá luôn là danh sách hiện tại.")));
    document.getElementById("xkv_ghi").className = "note" + (loiKy ? " xkLoi" : lech ? " xkNhac" : "");

    vung("op", `<h3>Tuỳ chỉnh thêm</h3>
      <label class="ck xkOp"><input type="checkbox" ${nut("op:che")} ${L.che ? "checked" : ""}><span><b>Che số điện thoại và số tài khoản</b><small>Bật khi gửi file cho người ngoài studio. File chỉ còn ba số cuối.</small></span></label>
      <label class="ck xkOp"><input type="checkbox" ${nut("op:anHuy")} ${L.anHuy ? "checked" : ""}><span><b>Không liệt kê buổi đã huỷ</b><small>Áp dụng cho trang Buổi chụp và Phân công. Dòng tổng không đổi, vì vốn không cộng buổi huỷ.</small></span></label>
      <div class="xkOp hai"><span><b>Trang Thanh toán tính theo</b><small>${L.tra === "ngaychup" ? "Tiền của các buổi chụp trong khoảng này, gồm cả cọc trả từ trước đó." : "Tiền khách trả trong khoảng này, gồm cả cọc cho buổi chụp sau đó."}</small></span>
        <span class="seg" role="group" aria-label="Trang Thanh toán tính theo">${[["ngaytra", "Ngày khách trả"], ["ngaychup", "Ngày chụp"]].map(([k, ten]) => `<button type="button" class="${L.tra === k ? "on" : ""}" aria-pressed="${L.tra === k}" ${nut("tra:" + k)}>${ten}</button>`).join("")}</span></div>`);

    const tom = [coSo ? `${t.bs.length.toLocaleString("vi-VN")} buổi chụp` : "", trong ? `${trong} báo cáo chưa có dữ liệu sẽ được bỏ qua` : "", boCot ? `đã bỏ ${boCot} cột` : "",
      L.che ? "đang che số điện thoại, số tài khoản" : "", L.anHuy ? "không liệt kê buổi huỷ" : ""].filter(Boolean).join(" · ");
    vung("tom", `<b>${chon.length}/${BC.length} báo cáo đã chọn${loiKy ? "" : ` · ${ky.day}`}</b><span class="${XK.loi ? "xkLoi" : XK.tin && !XK.ban ? "xkXong" : ""}">${esc(XK.loi || XK.tin || tom)}</span>`);
    vung("nut", `<button type="button" class="btn" ${nut("xuat")} ${XK.ban || !chon.length || loiKy ? "disabled" : ""}>${ic("taixuong")}${XK.ban ? "Đang tạo file…" : "Xuất file Excel"}</button>`);

    // Vùng vừa vẽ lại làm mất nút đang chọn thì trả con trỏ về đúng nút đó, để dùng bàn phím không bị lạc
    if (giu && !el.contains(document.activeElement)) { const o = [...el.querySelectorAll("[data-xk]")].find((x) => x.getAttribute("data-xk") === giu); if (o) o.focus({ preventScroll: true }); }
  }
  function capNhat(xoaTin) {
    if (xoaTin) { XK.tin = ""; XK.loi = ""; lsSet("lm_xuat", JSON.stringify(XK.L)); }
    XK.t = null;
    if (XK.du) try { XK.t = tinhSo(XK.du, XK.L); } catch (e) { console.error(e); }
    ve();
  }

  async function xuat() {
    if (XK.ban) return;
    XK.ban = true; XK.loi = ""; XK.tin = "Đang tạo file…"; ve();
    try {
      const tai = await claude.use("downloads"), ExcelJS = await napThuVien();
      XK.du = await napDu();                                // đọc lại, phòng khi vừa có người nhập thêm
      const f = dungFile(ExcelJS, XK.du, XK.L), out = await f.wb.xlsx.writeBuffer();
      await tai.save({ filename: f.ten, data: new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }) });
      XK.tin = `Đã tải về: ${f.ten}`; toast("Đã xuất file Excel");
    } catch (err) {
      const c = err && err.code; XK.tin = "";
      XK.loi = c === "declined" ? "" : c === "rate_limited" ? "Đang có một hộp thoại tải xuống, thử lại sau giây lát." : c === "thuvien" ? "Không tải được phần tạo file Excel. Kiểm tra mạng rồi thử lại."
        : c === "rong" ? "Các báo cáo đã chọn đều chưa có dữ liệu trong khoảng này." : "Chưa xuất được file, thử lại.";
      if (c !== "rong" && c !== "declined") console.error(err);
    } finally { XK.ban = false; capNhat(); }
  }

  /* Cửa sổ chọn cột của một báo cáo */
  function veCot() {
    const b = BC.find((x) => x.id === XK.cotCua); if (!b) return;
    const an = XK.L.cot[b.id] || [], sh = $("khSheet"), giu = document.activeElement && sh.contains(document.activeElement) ? document.activeElement.getAttribute("data-xkc") : null;
    sh.classList.add("tk");
    sh.innerHTML = `<div class="head"><div><h2>Chọn cột: ${esc(b.ten)}</h2><span class="note">Bấm vào tên cột để bỏ hoặc thêm lại. Cột nền xanh sẽ có trong file.</span></div>
        <button class="close" data-kclose title="Đóng" aria-label="Đóng">${ic("dong", true)}</button></div>
      <div class="chips xkCots">${[...nutCot(b, XK.du)].map(([k, ten]) => `<button type="button" class="chip" aria-pressed="${!an.includes(k)}" data-xkc="${esc(k)}">${esc(ten)}</button>`).join("")}</div>
      <div class="row"><button type="button" class="btn ghost" data-xkc="*" ${an.length ? "" : "disabled"}>Hiện tất cả</button><span class="spacer"></span><button type="button" class="btn" data-kclose>Xong</button></div>`;
    if (giu) { const o = [...sh.querySelectorAll("[data-xkc]")].find((x) => x.getAttribute("data-xkc") === giu); if (o) o.focus({ preventScroll: true }); }
  }
  document.getElementById("khSheet").addEventListener("click", (e) => {
    const n = e.target.closest("[data-xkc]"); if (!n) return;
    const b = BC.find((x) => x.id === XK.cotCua), k = n.getAttribute("data-xkc"), het = [...nutCot(b, XK.du).keys()];
    let an = XK.L.cot[b.id] || [];
    if (k === "*") an = []; else an = an.includes(k) ? an.filter((x) => x !== k) : [...an, k];
    if (an.length >= het.length) { toast("Giữ lại ít nhất một cột"); return; }
    if (an.length) XK.L.cot[b.id] = an; else delete XK.L.cot[b.id];
    veCot(); capNhat(true);
  });

  el.addEventListener("click", (e) => {
    const n = e.target.closest("button[data-xk]"); if (!n || n.disabled) return;
    const L = XK.L, [viec, gt] = n.getAttribute("data-xk").split(":");
    if (viec === "xuat") return xuat();
    if (viec === "cot") { XK.cotCua = gt; veCot(); $("khModal").classList.remove("hidden"); $("khSheet").scrollTop = 0; animIn($("khSheet")); return; }
    if (viec === "bc") L.bo = L.bo.includes(gt) ? L.bo.filter((x) => x !== gt) : [...L.bo, gt];
    else if (viec === "tatca") L.bo = L.bo.length === BC.length ? [] : BC.map((b) => b.id);
    else if (viec === "het") L.bo = [];
    else if (viec === "goc") XK.L = { ...MAC(), kieu: L.kieu, tu: L.tu, den: L.den };
    else if (viec === "tra") L.tra = gt;
    else if (viec === "ky") {
      if (gt === "tuy" && L.kieu !== "tuy") { const k = tinhKy(L, XK.du); L.tu = k.tu; L.den = k.den; }   // bắt đầu từ khoảng đang xem
      XK.go = {}; XK.sai = {}; L.kieu = gt;
    }
    capNhat(true);
  });
  el.addEventListener("change", (e) => {
    const k = e.target.getAttribute("data-xk") || "", L = XK.L, v = e.target.value;
    if (k.startsWith("op:")) L[k.slice(3)] = e.target.checked;
    else if (k === "thang") { if (!v) return; const [y, m] = v.split("-").map(Number); L.tu = dauThang(y, m); L.den = cuoiThang(y, m); XK.go = {}; XK.sai = {}; }
    else if (k.startsWith("ngay:")) {                       // rời ô: nhận cả kiểu gõ tắt "1/12", sai thì báo
      const o = k.slice(5), d = docNgay(v, o === "den");
      if (d) { L[o] = d; delete XK.go[o]; delete XK.sai[o]; e.target.value = dmy(d); } else { XK.go[o] = v; XK.sai[o] = true; }
    } else return;
    capNhat(true);
  });
  el.addEventListener("input", (e) => {                     // đang gõ: đủ ngày tháng năm là tính lại ngay
    const k = e.target.getAttribute("data-xk") || ""; if (!k.startsWith("ngay:")) return;
    const o = k.slice(5), v = e.target.value, d = /^\s*\d{1,2}([/.-]\d{1,2})?[/.-]\d{4}\s*$/.test(v) ? docNgay(v, o === "den") : "";
    if (d) { XK.L[o] = d; delete XK.go[o]; delete XK.sai[o]; capNhat(true); } else XK.go[o] = v;
  });

  window.lmXuat = {
    /* Gọi mỗi lần mở màn: vẽ ngay, rồi đọc kho để hiện số lượng của từng báo cáo */
    async mo() {
      if (!XK.L) XK.L = docNho();
      XK.tin = ""; XK.loi = ""; capNhat();
      try { XK.du = await napDu(); } catch (e) { console.error(e); XK.loi = "Không tải được dữ liệu. Kiểm tra mạng rồi mở lại màn này."; }
      if (S.tab === "settings" && S.muc === "xls") capNhat();
    },
    /* Cho việc thử nghiệm: dựng file từ dữ liệu có sẵn mà không cần màn hình */
    _thu: { BC, MAC, tinhKy, tinhSo, dungFile, cheChu, cheSo, docNgay, nutCot },
  };
})();
