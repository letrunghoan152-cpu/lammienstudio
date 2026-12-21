#!/usr/bin/env python3
"""Chuyển file xuất của FrameVis thành dữ liệu của app bản 2.

    python3 v2/nhap-framevis.py "<file.xlsx>"            # chạy thử, chỉ in ra
    python3 v2/nhap-framevis.py "<file.xlsx>" --sql thumuc/   # ghi các tệp .sql

Không tự nối mạng: bước đẩy lên kho dữ liệu làm bằng SQL sinh ra ở đây.

Mã đơn của FrameVis (bkXXXX) được dùng luôn làm id tài liệu, nên chạy lại lần
nữa thì ghi đè đúng buổi cũ chứ không nhân đôi.

Tiền: app tính "khách trả tổng" = price + fee. File xuất chỉ cho biết tên các
khoản phụ phí chứ không cho biết giá từng khoản, nên toàn bộ Tổng HĐ vào price,
fee để 0, còn tên dịch vụ ghi vào ghi chú. Nhờ vậy tổng tiền luôn khớp file gốc.
"""
import json, re, sys, unicodedata
from datetime import datetime, timezone
from pathlib import Path

import openpyxl

NGUON = "FrameVis"
MA_TIEN = "LM"              # trùng MA_TIEN trong index.html
DEF_PHUT = 180

# Gói chụp: xét theo tên dịch vụ chính, dừng ở luật đầu tiên khớp.
LUAT_GOI = [
    ("mecon",     ["me con", "hai me con", "2 me con"]),
    ("couple",    ["couple", "chup doi", "doi", "prewedding", "cuoi"]),
    ("haicanhan", ["2 nu", "hai ca nhan", "2 ca nhan"]),
    ("khac",      ["gia dinh", "3 nguoi", "chup mau", "phong su"]),
    ("canhan",    ["concept", "chan dung", "ca nhan"]),
]
# Trạng thái của FrameVis -> trạng thái trong app
LUAT_TT = {"Hoàn thành": "giaoanh", "Đang chụp": "chupxong", "Đã xác nhận": "datcoc",
           "Chờ xác nhận": "datcoc", "Hủy": "huy", "Huỷ": "huy"}
# Người: tên bên FrameVis -> (tên trong app, vai trò app xếp vào)
LUAT_NGUOI = {
    "Lê Trung Hoàn": ("Lê Trung Hoàn", "photo"),
    "Đặng Ánh": ("Đặng Ánh", "photo"),
    "Phương Make": ("Phương", "makeup"),
    "Mai Hiên Sale": ("Mai Hiên", "sale"),
    "Tuệ Anh": ("Tuệ Anh", "makeup"),        # chưa có trong Nhân sự của app
    "Studio Lam Miên": (None, None),          # tài khoản chung, không phải người
}
# Danh mục chi của FrameVis -> danh mục chi của app (đều thuộc nhóm vận hành,
# để "chi vận hành" cộng ra đúng con số FrameVis báo)
LUAT_CHI = {"Marketing": "ads", "Mặt bằng": "nha", "Nhân sự": "khac",
            "Thiết bị": "vattu", "Khác": "khac"}

khong_dau = lambda s: "".join(c for c in unicodedata.normalize("NFD", str(s or "").lower())
                              if unicodedata.category(c) != "Mn").replace("đ", "d")
# Gộp khách trùng tên giống hệt cách app làm (khNorm trong index.html)
ten_chuan = lambda s: re.sub(r"\s+", " ", khong_dau(s)).strip()
tien = lambda v: int(round(float(v or 0)))


def ngay(v):
    if isinstance(v, datetime):
        return v.strftime("%Y-%m-%d")
    return str(v or "")[:10]


def gio(v):
    s = str(v or "")
    m = re.search(r"(\d{1,2}):(\d{2})", s)
    return f"{int(m[1]):02d}:{m[2]}" if m else "09:00"


def so_phut(bd, kt):
    try:
        a, b = [int(x[:2]) * 60 + int(x[3:5]) for x in (gio(bd), gio(kt))]
        return b - a if 0 < b - a <= 12 * 60 else DEF_PHUT
    except Exception:
        return DEF_PHUT


def doc(duong):
    wb = openpyxl.load_workbook(duong, read_only=True, data_only=True)
    ra = {}
    for ten in wb.sheetnames:
        ra[ten] = [list(r) for r in wb[ten].iter_rows(values_only=True)]
    return ra


def bang(rows, dau):
    """Cắt một bảng con trong trang: tìm dòng tiêu đề chứa `dau`, đọc tới dòng trống."""
    for i, r in enumerate(rows):
        if r and str(r[0] or "").strip() == dau[0] and [str(x or "").strip() for x in r[:len(dau)]] == list(dau):
            H, ra = [str(x or "").strip() for x in r], []
            for r2 in rows[i + 1:]:
                if not r2 or all(x is None or str(x).strip() == "" for x in r2):
                    break
                ra.append(dict(zip(H, r2)))
            return ra
    return []


def goi_cua(dichvu):
    chinh = next((p.strip() for p in str(dichvu or "").split(",")
                  if p.strip() and "phụ phí" not in p.lower()), "")
    t = khong_dau(chinh)
    for ma, tu in LUAT_GOI:
        if any(k in t for k in tu):
            return ma, chinh
    return "khac", chinh


def chuyen(sheets, cfg, luc):
    bk = [r for r in bang(sheets["Booking"], ("Mã booking", "Tên buổi")) if r.get("Mã booking")]
    tra = bang(sheets["Tài chính"], ("Chi nhánh", "Mã booking", "Số tiền"))
    chi = bang(sheets["Tài chính"], ("Chi nhánh", "Tên", "Danh mục"))
    kh_sheet = bang(sheets["Khách hàng"], ("Tên", "SĐT"))
    lich = bang(sheets["Lịch làm việc"], ("Nhân viên", "Ngày"))

    # ---- khách hàng: gộp theo tên, số điện thoại lấy từ cả hai trang ----
    khach, canh_bao = {}, []
    def them_khach(ten, sdt):
        ten = str(ten or "").strip()
        if not ten:
            return None
        k = ten_chuan(ten)
        o = khach.setdefault(k, {"ten": ten, "phone": "", "sdt_khac": set()})
        sdt = re.sub(r"[^0-9+]", "", str(sdt or ""))
        if sdt:
            if not o["phone"]:
                o["phone"] = sdt
            elif sdt != o["phone"]:
                o["sdt_khac"].add(sdt)
        return k
    for r in kh_sheet:
        them_khach(r.get("Tên"), r.get("SĐT"))
    for r in bk:
        them_khach(r.get("Khách hàng"), r.get("SĐT"))

    # ---- lần trả tiền, gom theo mã booking ----
    pays = {}
    for r in tra:
        ma = str(r.get("Mã booking") or "").strip()
        if ma:
            pays.setdefault(ma, []).append({"date": ngay(r.get("Ngày thu")), "amount": tien(r.get("Số tiền"))})
    for v in pays.values():
        v.sort(key=lambda x: x["date"])

    # ---- ai làm buổi nào ----
    nguoi_cua = {}
    for r in lich:
        ma = str(r.get("Mã booking") or "").strip()
        if ma:
            nguoi_cua.setdefault(ma, set()).add(str(r.get("Nhân viên") or "").strip())
    for r in bk:
        for t in str(r.get("Nhân sự") or "").split(","):
            if t.strip():
                nguoi_cua.setdefault(str(r["Mã booking"]).strip(), set()).add(t.strip())

    # ---- bản giá riêng của từng buổi (snapBanGia trong index.html) ----
    def ban_gia(pkg):
        p = next((x for x in cfg["packages"] if x["id"] == pkg), None)
        return {"luc": luc,
                "hs": {x["id"]: x.get("hs") or 0 for x in cfg["packages"]},
                "giaGoi": {x["id"]: x.get("price") or 0 for x in cfg["packages"]},
                "coef": cfg["coef"],
                "rates": {x["id"]: {"rate": x.get("rate") or 0, "basis": x["basis"],
                                    "defQty": x.get("defQty", ""), "firstOnly": bool(x.get("firstOnly"))}
                          for x in cfg["roles"]},
                "soAnh": (p or {}).get("soAnh", 10)}

    bookings, dem_ma = {}, {}
    for r in sorted(bk, key=lambda x: (ngay(x.get("Ngày chụp")), gio(x.get("Bắt đầu")))):
        ma_fv = str(r["Mã booking"]).strip()
        d, tong = ngay(r.get("Ngày chụp")), tien(r.get("Tổng HĐ"))
        da_thu = tien(r.get("Đã thu"))
        pkg, dv_chinh = goi_cua(r.get("Dịch vụ"))
        tt = LUAT_TT.get(str(r.get("Trạng thái") or "").strip(), "datcoc")

        # Khai các lần trả: chỉ để "trả một lần" khi khách đã trả đủ và không có
        # lịch sử thu, vì app coi buổi không khai lần trả nào là đã thu đủ.
        ps = pays.get(ma_fv, [])
        if ps:
            lech = tong - sum(x["amount"] for x in ps)
            if lech > 0 and da_thu >= tong:      # có thu trước kỳ xuất file
                ps = [{"date": d, "amount": lech, "truocKy": True}] + ps
            kieu_tra = "multi"
        elif da_thu >= tong and tong > 0:
            kieu_tra = "once"
        else:
            kieu_tra, ps = "multi", [{"date": d, "amount": da_thu}]

        assign = {x["id"]: [] for x in cfg["roles"]}
        la = []
        for t in sorted(nguoi_cua.get(ma_fv, ())):
            ten_app, vai = LUAT_NGUOI.get(t, (t, "photo"))
            if not ten_app:
                continue
            assign[vai].append({"name": ten_app, "extra": 0, "xnote": ""}
                               if vai in ("sale",) else
                               {"name": ten_app, "qty": None if vai == "photo" else 1, "extra": 0, "xnote": ""})
            la.append(ten_app)

        goc = f"{MA_TIEN}-{d[2:4]}{d[5:7]}{d[8:10]}-"
        dem_ma[goc] = dem_ma.get(goc, 0) + 1
        dv = str(r.get("Dịch vụ") or "").strip()
        ghi = " · ".join(x for x in [dv, f"{NGUON} {ma_fv}"] if x)

        bookings[ma_fv] = {
            "date": d, "month": d[:7], "time": gio(r.get("Bắt đầu")),
            "phut": so_phut(r.get("Bắt đầu"), r.get("Kết thúc")),
            "customer": str(r.get("Khách hàng") or "").strip(),
            "khachId": them_khach(r.get("Khách hàng"), r.get("SĐT")) or "",
            "pkg": pkg, "pkg2": "", "price": tong, "fee": 0,
            "outfits": 0, "concepts": 0,
            "assign": assign, "status": "cancel" if tt == "huy" else "done",
            "trangThai": tt, "note": ghi, "tenJob": str(r.get("Tên buổi") or "").strip(),
            "loai": "", "giaNiemYet": next((x.get("price") or 0 for x in cfg["packages"] if x["id"] == pkg), 0),
            "pay": kieu_tra, "ma": goc + f"{dem_ma[goc]:02d}",
            "banGia": ban_gia(pkg), "nguon": NGUON, "nguonId": ma_fv,
            "createdAt": luc, "updatedAt": luc,
        }
        if kieu_tra == "multi":
            bookings[ma_fv]["pays"] = [{"date": x["date"], "amount": x["amount"]} for x in ps]
        if tong != da_thu + tien(r.get("Chưa thu")):
            canh_bao.append(f"{ma_fv}: tổng {tong:,} ≠ đã thu {da_thu:,} + chưa thu {tien(r.get('Chưa thu')):,}")
        if not la and tt != "huy":
            canh_bao.append(f"{ma_fv}: chưa biết ai làm")

    ledger = {}
    for i, r in enumerate(chi, 1):
        d = ngay(r.get("Ngày"))
        ledger[f"fv-chi-{d}-{i:02d}"] = {
            "kind": "chi", "date": d, "month": d[:7],
            "cat": LUAT_CHI.get(str(r.get("Danh mục") or "").strip(), "khac"),
            "amount": tien(r.get("Số tiền")), "source": "tk", "payer": "",
            "note": f'{str(r.get("Tên") or "").strip()} · {NGUON}',
            "refunded": False, "nguon": NGUON, "createdAt": luc, "updatedAt": luc,
        }

    kh_docs = {}
    for k, o in khach.items():
        ghi = ("SĐT khác: " + ", ".join(sorted(o["sdt_khac"]))) if o["sdt_khac"] else ""
        kh_docs[k] = {"ten": o["ten"], "phone": o["phone"], "ghiChu": ghi,
                      "taoLuc": luc, "nguon": NGUON}
    return {"bookings": bookings, "khach": kh_docs, "ledger": ledger}, canh_bao


def bao_cao(d, sheets, canh_bao):
    bks = list(d["bookings"].values())
    co = [b for b in bks if b["trangThai"] not in ("huy", "hoantien")]
    tong = sum(b["price"] + b["fee"] for b in co)
    thu = sum(sum(x["amount"] for x in b["pays"]) if b.get("pays") else b["price"] + b["fee"] for b in co)
    thang = {}
    for b in co:
        t = thang.setdefault(b["month"], [0, 0, 0])
        t[0] += 1; t[1] += b["price"] + b["fee"]
        t[2] += sum(x["amount"] for x in b["pays"]) if b.get("pays") else b["price"] + b["fee"]
    print(f"Buổi chụp: {len(bks)} (có doanh thu {len(co)}, huỷ {len(bks)-len(co)})")
    print(f"Khách hàng: {len(d['khach'])} · Khoản chi: {len(d['ledger'])} "
          f"= {sum(x['amount'] for x in d['ledger'].values()):,}đ")
    print(f"Tổng hợp đồng: {tong:,}đ · đã thu {thu:,}đ · còn nợ {tong-thu:,}đ")
    for m in sorted(thang):
        n, a, b = thang[m]
        print(f"   {m}: {n} buổi · HĐ {a:,} · thu {b:,} · nợ {a-b:,}")
    tc = bang(sheets["Tài chính"], ("Phạm vi", "Tháng", "Đã thu"))
    print("So với trang Tài chính của file gốc:")
    for r in tc:
        m = ngay(r.get("Tháng"))[:7] if isinstance(r.get("Tháng"), datetime) else str(r.get("Tháng"))
        if m in thang:
            n, a, b = thang[m]
            print(f"   {m}: HĐ gốc {tien(r.get('Tổng booking')):,} / ta {a:,}"
                  f"  | thu gốc {tien(r.get('Đã thu')):,} / ta {b:,}")
    nguoi = {}
    for b in bks:
        for vai, ds in b["assign"].items():
            for x in ds:
                nguoi[f'{x["name"]} ({vai})'] = nguoi.get(f'{x["name"]} ({vai})', 0) + 1
    print("Phân công lấy được:", ", ".join(f"{k} {v} buổi" for k, v in sorted(nguoi.items())) or "không có")
    goi = {}
    for b in bks:
        goi[b["pkg"]] = goi.get(b["pkg"], 0) + 1
    print("Gói:", ", ".join(f"{k} {v}" for k, v in sorted(goi.items(), key=lambda x: -x[1])))
    if canh_bao:
        print(f"Chỗ cần biết ({len(canh_bao)}):")
        for c in canh_bao[:8]:
            print("   -", c)
        if len(canh_bao) > 8:
            print(f"   … và {len(canh_bao)-8} dòng nữa")


def ra_sql(d, thumuc, moi_goi=60):
    """Ghi các câu lệnh insert. Bản giá giống hệt nhau ở mọi buổi trừ số ảnh, nên
    nó nằm một lần ở đầu câu lệnh rồi ghép vào từng dòng, cho tệp gọn lại."""
    thumuc = Path(thumuc); thumuc.mkdir(parents=True, exist_ok=True)
    nhay = lambda s: "'" + str(s).replace("'", "''") + "'"
    js = lambda v: nhay(json.dumps(v, ensure_ascii=False)) + "::jsonb"
    for col, docs in d.items():
        chung, soanh = None, {}
        if col == "bookings":
            for v in docs.values():
                g = dict(v.pop("banGia"))
                soanh[v["pkg"]] = g.pop("soAnh")
                chung = g
        dong = [f"({nhay(i)},{js(v)})" for i, v in docs.items()]
        goi = []
        for i in range(0, len(dong), moi_goi):
            than = "  select " + nhay(col) + ", id, " + (
                f"d || jsonb_build_object('banGia', {js(chung)} || jsonb_build_object("
                f"'soAnh', {js(soanh)} -> (d->>'pkg')))" if chung else "d")
            goi.append("insert into lm_docs (col,id,data)\n" + than
                       + "\n  from (values\n    " + ",\n    ".join(dong[i:i + moi_goi])
                       + "\n  ) as t(id,d)\non conflict (col,id) do update set data = excluded.data;")
        (thumuc / f"{col}.sql").write_text("\n\n".join(goi) + "\n", encoding="utf-8")
        print(f"đã ghi {thumuc/f'{col}.sql'} · {len(docs)} tài liệu")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    sheets = doc(sys.argv[1])
    cfg = json.loads(Path(sys.argv[sys.argv.index("--cfg") + 1]).read_text()) \
        if "--cfg" in sys.argv else json.loads(Path("v2/cfg-hien-tai.json").read_text())
    luc = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    d, canh_bao = chuyen(sheets, cfg, luc)
    bao_cao(d, sheets, canh_bao)
    if "--sql" in sys.argv:
        ra_sql(d, sys.argv[sys.argv.index("--sql") + 1])
