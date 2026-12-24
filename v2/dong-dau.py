#!/usr/bin/env python3
"""Gắn mã băm nội dung vào đường dẫn css/js trong bản deploy (deploy.sh gọi).

Không có bước này thì trình duyệt có thể ghép index.html mới với lm-supabase.js
cũ còn trong bộ nhớ đệm, và màn hình hỏng mà không báo lỗi gì.
"""
import hashlib, re, sys
from pathlib import Path

tam = Path(sys.argv[1])
trang = tam / "index.html"

def dong_dau(m):
    # m[2] có dấu / ở đầu (đường dẫn tuyệt đối, cần cho các địa chỉ nhiều tầng
    # như /luong/bang-tong), còn file nằm ở gốc thư mục deploy nên bỏ dấu / khi đọc.
    ma = hashlib.sha256((tam / m[2].lstrip("/")).read_bytes()).hexdigest()[:10]
    return f'{m[1]}{m[2]}?v={ma}"'

html, n = re.subn(r'((?:src|href)=")(/?(?:assets/)?[\w-]+\.(?:js|css))"', dong_dau,
                  trang.read_text(encoding="utf-8"))
if n < 7:
    sys.exit(f"Chỉ đóng dấu được {n} tệp css/js, cần ít nhất 7. Dừng deploy.")
trang.write_text(html, encoding="utf-8")

# Trang khách chỉ dùng chung tokens.css
khach = tam / "khach.html"
html2, n2 = re.subn(r'((?:src|href)=")(/?(?:assets/)?[\w-]+\.(?:js|css))"', dong_dau, khach.read_text(encoding="utf-8"))
if n2 != 1:
    sys.exit(f"Trang khách đóng dấu {n2} tệp, đáng lẽ là 1. Dừng deploy.")
khach.write_text(html2, encoding="utf-8")
print(f"Đã đóng dấu phiên bản cho {n} tệp css/js")
