#!/usr/bin/env bash
# Đưa bản 2 lên https://erp.lammienstudio.com (project Vercel "lammien-erp").
#
# Bản 2 phải nằm ở THƯ MỤC GỐC của tên miền, mà trong repo nó lại nằm trong v2/,
# nên script dựng một thư mục tạm có v2/ ở gốc rồi deploy thư mục đó. Nhờ vậy
# repo không phải đổi cấu trúc, và project "lammienstudio" (hệ thống chọn ảnh ở
# album.lammienstudio.com) không bị đụng tới.
#
#   ./v2/deploy.sh          deploy lên production
#   ./v2/deploy.sh --thu    deploy bản xem thử, không đổi tên miền thật
set -euo pipefail

GOC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TAM="$(mktemp -d)"
trap 'rm -rf "$TAM"' EXIT

cp "$GOC"/index.html "$GOC"/claude-shim.js "$GOC"/thanh-phan.html "$GOC"/khach.html "$TAM"/
cp -R "$GOC"/assets "$TAM"/assets

python3 "$GOC/dong-dau.py" "$TAM"

cat > "$TAM/vercel.json" <<'JSON'
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": null,
  "buildCommand": null,
  "outputDirectory": ".",
  "cleanUrls": true,
  "rewrites": [
    { "source": "/a/:ma", "destination": "/khach" },
    { "source": "/:duong((?!assets/|_blob/|api/).*)", "destination": "/" }
  ],
  "headers": [
    { "source": "/a/(.*)", "headers": [{ "key": "X-Robots-Tag", "value": "noindex, nofollow" }, { "key": "Referrer-Policy", "value": "no-referrer" }, { "key": "Cache-Control", "value": "no-cache" }] },
    { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=0, must-revalidate" }] },
    { "source": "/index.html", "headers": [{ "key": "Cache-Control", "value": "no-cache" }] }
  ]
}
JSON

printf '.vercel\n.env*\n' > "$TAM/.vercelignore"

cd "$TAM"
npx -y vercel link --project lammien-erp --scope lammienstudio-s-projects --yes >/dev/null
rm -f "$TAM"/.env.local "$TAM"/.gitignore   # vercel link để lại token, đừng deploy kèm

if [ "${1:-}" = "--thu" ]; then
  npx -y vercel deploy --yes
else
  npx -y vercel deploy --prod --yes
fi
