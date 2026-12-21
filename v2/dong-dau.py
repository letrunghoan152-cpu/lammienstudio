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
    ma = hashlib.sha256((tam / m[2]).read_bytes()).hexdigest()[:10]
    return f'{m[1]}{m[2]}?v={ma}"'

html, n = re.subn(r'((?:src|href)=")((?:assets/)?[\w-]+\.(?:js|css))"', dong_dau,
                  trang.read_text(encoding="utf-8"))
if n < 7:
    sys.exit(f"Chỉ đóng dấu được {n} tệp css/js, cần ít nhất 7. Dừng deploy.")
trang.write_text(html, encoding="utf-8")
print(f"Đã đóng dấu phiên bản cho {n} tệp css/js")
