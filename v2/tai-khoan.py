#!/usr/bin/env python3
"""Đồng bộ tài khoản nhân sự bản 2 từ file Excel lên Supabase.

    python3 v2/tai-khoan.py xem     Supabase đang có ai, quyền gì. Không sửa gì.
    python3 v2/tai-khoan.py thu     So file với Supabase, in ra sẽ đổi gì. Không sửa gì.
    python3 v2/tai-khoan.py apply   Áp thật.

File Excel là nguồn sự thật: apply sẽ kéo Supabase về đúng những gì ghi trong file.
Tài khoản có trên Supabase mà không có trong file thì chỉ bị cảnh báo, không bị đụng.

Cần khoá service_role (Supabase → Project Settings → API keys):

    export SUPABASE_SERVICE_KEY='...'

Khoá đó mở mọi cửa và bỏ qua RLS. Chỉ chạy ở máy bạn, đừng bao giờ đưa vào mã trang.
"""
import json, os, sys, urllib.error, urllib.request
from pathlib import Path

URL    = os.environ.get("SUPABASE_URL", "https://nhwuyoeegzzzfqsdwgmd.supabase.co").rstrip("/")
KEY    = os.environ.get("SUPABASE_SERVICE_KEY", "").strip()
DOMAIN = os.environ.get("LM_LOGIN_DOMAIN", "erp.lammienstudio.com")
FILE   = Path(os.environ.get("LM_FILE_TAI_KHOAN",
           Path(__file__).resolve().parent.parent / "Lam-Mien-Tai-Khoan.xlsx"))

QUYEN = {                       # cột Quyền -> (is_owner, can_write)
    "chủ studio": (True,  True),
    "nhập liệu":  (False, True),
    "chỉ xem":    (False, False),
}
KHOA_VINH_VIEN = "876000h"      # ~100 năm


def thoat(msg):
    print("Dừng: " + msg, file=sys.stderr)
    sys.exit(1)


def goi(duong, method="GET", body=None):
    req = urllib.request.Request(
        URL + duong, method=method,
        data=None if body is None else json.dumps(body).encode(),
        headers={"apikey": KEY, "Authorization": "Bearer " + KEY,
                 "Content-Type": "application/json", "Prefer": "return=representation"})
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        thoat(f"{method} {duong} -> HTTP {e.code}: {e.read().decode()[:300]}")


def doc_file():
    try:
        from openpyxl import load_workbook
    except ImportError:
        thoat("thiếu openpyxl. Cài bằng:  python3 -m pip install --user openpyxl")
    if not FILE.exists():
        thoat(f"không thấy {FILE}")
    ws = load_workbook(FILE, data_only=True)["Tài khoản"]

    dau = next((r for r in range(1, 30)
                if str(ws.cell(r, 1).value or "").strip() == "Tài khoản"), None)
    if dau is None:
        thoat("không tìm thấy dòng tiêu đề (ô cột A phải ghi đúng 'Tài khoản')")

    dong, bo_qua = [], []
    for r in range(dau + 1, ws.max_row + 1):
        lay = lambda c: str(ws.cell(r, c).value or "").strip()
        user = lay(1).lower()
        if not user:
            continue
        ghi = lay(8)
        if "VÍ DỤ" in ghi.upper():          # dòng mẫu trong file, không phải người thật
            bo_qua.append(user)
            continue
        q = lay(6).lower()
        if q not in QUYEN:
            thoat(f"dòng {r}: cột Quyền ghi '{lay(6)}', phải là một trong: "
                  + ", ".join(QUYEN))
        tt = lay(5).lower()
        if tt not in ("bật", "khoá"):
            thoat(f"dòng {r}: cột Trạng thái ghi '{lay(5)}', phải là 'bật' hoặc 'khoá'")
        owner, write = QUYEN[q]
        dong.append({"dong": r, "user": user, "email": f"{user}@{DOMAIN}",
                     "mk": lay(2), "ten": lay(3), "staff_id": lay(4) or user,
                     "bat": tt == "bật", "owner": owner, "write": write})

    trung = {d["user"] for d in dong if [x["user"] for x in dong].count(d["user"]) > 1}
    if trung:
        thoat("cột Tài khoản bị trùng: " + ", ".join(sorted(trung)))
    return dong, bo_qua


def tai_supabase():
    users, trang = {}, 1
    while True:
        d = goi(f"/auth/v1/admin/users?page={trang}&per_page=200")
        lo = (d or {}).get("users", [])
        for u in lo:
            users[(u.get("email") or "").lower()] = u
        if len(lo) < 200:
            break
        trang += 1
    mems = {m["uid"]: m for m in (goi("/rest/v1/lm_members?select=*") or [])}
    return users, mems


def ma_nhan_su_hop_le():
    r = goi("/rest/v1/lm_docs?col=eq.cfg&id=eq.settings&select=data")
    if not r:
        return None
    staff = (r[0].get("data") or {}).get("staff") or []
    return {s.get("id") for s in staff if s.get("id")}


def tinh_viec(dong, users, mems):
    viec = []
    for d in dong:
        u = users.get(d["email"])
        if not u:
            viec.append(("tao", d, None))
            continue
        m = mems.get(u["id"])
        bi_khoa = bool(u.get("banned_until")) and u.get("banned_until") != "none"
        doi = []
        if d["mk"]:
            doi.append("đặt lại mật khẩu")
        if d["bat"]:
            if bi_khoa:
                doi.append("mở khoá")
            if not m:
                doi.append("cấp lại quyền")
            else:
                if m.get("is_owner") != d["owner"] or m.get("can_write") != d["write"]:
                    doi.append("đổi quyền")
                if (m.get("staff_id") or "") != d["staff_id"]:
                    doi.append(f"đổi mã nhân sự -> {d['staff_id']}")
        else:
            if not bi_khoa:
                doi.append("khoá đăng nhập")
            if m:
                doi.append("gỡ khỏi studio")
        if doi:
            viec.append(("sua", d, doi))
    trong_file = {d["email"] for d in dong}
    la = [e for e in users if e.endswith("@" + DOMAIN) and e not in trong_file]
    return viec, la


def ap(viec, users):
    for loai, d, _ in viec:
        if loai == "tao":
            u = goi("/auth/v1/admin/users", "POST",
                    {"email": d["email"], "password": d["mk"] or None,
                     "email_confirm": True,
                     "user_metadata": {"username": d["user"], "full_name": d["ten"],
                                       "email_verified": True}})
            users[d["email"]] = u
            print(f"  + tạo {d['user']}")
        else:
            u = users[d["email"]]
        sua = {}
        if d["mk"]:
            sua["password"] = d["mk"]
        sua["ban_duration"] = "none" if d["bat"] else KHOA_VINH_VIEN
        if d["ten"]:
            sua["user_metadata"] = {"username": d["user"], "full_name": d["ten"],
                                    "email_verified": True}
        goi(f"/auth/v1/admin/users/{u['id']}", "PUT", sua)

        if d["bat"]:
            goi("/rest/v1/lm_members?on_conflict=uid", "POST", [{
                "uid": u["id"], "email": d["email"], "is_owner": d["owner"],
                "can_write": d["write"], "staff_id": d["staff_id"]}])
            print(f"  ✓ {d['user']}: {'chủ studio' if d['owner'] else ('nhập liệu' if d['write'] else 'chỉ xem')}"
                  f", mã nhân sự {d['staff_id']}")
        else:
            goi(f"/rest/v1/lm_members?uid=eq.{u['id']}", "DELETE")
            print(f"  × {d['user']}: đã khoá, gỡ khỏi studio")


def main():
    lenh = sys.argv[1] if len(sys.argv) > 1 else ""
    if lenh not in ("xem", "thu", "apply"):
        print(__doc__)
        sys.exit(0 if lenh in ("", "-h", "--help") else 1)
    if not KEY:
        thoat("chưa có SUPABASE_SERVICE_KEY.\n"
              "  Lấy ở Supabase → Project Settings → API keys → service_role, rồi:\n"
              "  export SUPABASE_SERVICE_KEY='...'")

    users, mems = tai_supabase()

    if lenh == "xem":
        print(f"Supabase {URL}\n")
        uid2mail = {u["id"]: e for e, u in users.items()}
        if not mems:
            print("  (chưa ai được cấp quyền vào studio)")
        for m in sorted(mems.values(), key=lambda m: (not m["is_owner"], m.get("staff_id") or "")):
            q = "chủ studio" if m["is_owner"] else ("nhập liệu" if m["can_write"] else "chỉ xem")
            print(f"  {uid2mail.get(m['uid'],'?'):36} {q:12} mã nhân sự: {m.get('staff_id') or '(chưa đặt)'}")
        ngoai = [e for e in users if users[e]["id"] not in mems]
        if ngoai:
            print("\n  Có tài khoản nhưng CHƯA được vào studio:")
            for e in sorted(ngoai):
                print(f"    {e}")
        return

    dong, bo_qua = doc_file()
    print(f"Đọc {FILE.name}: {len(dong)} người"
          + (f" (bỏ qua dòng ví dụ: {', '.join(bo_qua)})" if bo_qua else "") + "\n")

    hop_le = ma_nhan_su_hop_le()
    if hop_le:
        sai = [d for d in dong if d["staff_id"] not in hop_le]
        if sai:
            print("  CẢNH BÁO — mã nhân sự không có trong Cài đặt → Nhân sự của app.")
            print("  App sẽ không biết những người này là ai, lương và 'Ca của tôi' sẽ trống:")
            for d in sai:
                print(f"    dòng {d['dong']}: {d['user']} -> mã '{d['staff_id']}'")
            print(f"  Mã đang có: {', '.join(sorted(hop_le))}\n")

    viec, la = tinh_viec(dong, users, mems)
    if la:
        print("  Trên Supabase có, trong file không có (script KHÔNG đụng tới):")
        for e in sorted(la):
            print(f"    {e}")
        print()

    if not viec:
        print("Supabase đã khớp với file, không có gì phải đổi.")
        return

    print(f"{'Sẽ đổi' if lenh == 'thu' else 'Đang áp'} {len(viec)} chỗ:")
    for loai, d, doi in viec:
        print(f"  {d['user']:10} " + ("TẠO MỚI" if loai == "tao" else ", ".join(doi)))

    if lenh == "thu":
        print("\nĐây mới là xem thử. Chạy lại với 'apply' để áp thật.")
        return
    print()
    ap(viec, users)
    print("\nXong.")


if __name__ == "__main__":
    main()
