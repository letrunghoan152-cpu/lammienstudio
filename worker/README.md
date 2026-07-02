# lammien-cdn — Cloudflare Worker (CDN proxy ảnh gốc Drive)

Trung chuyển ảnh gốc Google Drive về khách qua `cdn.lammienstudio.com`, **né giới hạn 4.5MB
response của Vercel** để tải ảnh đơn / album / tất cả ở kích thước gốc.

- Endpoint: `GET https://cdn.lammienstudio.com/file/<driveFileId>`
- Tuỳ chọn ép tên khi tải: `?name=<tên-file>.jpg`
- Stream thẳng, gỡ CORS, cache biên 30 ngày theo `fileId`, hỗ trợ Range.
- Dùng chung `refresh_token` studio với Vercel (đọc Supabase `app_config.studio_drive`).

## Triển khai (làm 1 lần)

```bash
cd worker
npm install
npx wrangler login

# Nạp secrets — GIÁ TRỊ LẤY ĐÚNG NHƯ ĐANG DÙNG TRÊN VERCEL:
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_SERVICE_KEY
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET

npx wrangler deploy
```

## Custom domain `cdn.lammienstudio.com`

Cần DNS của `lammienstudio.com` do **Cloudflare** quản lý:

1. Add site `lammienstudio.com` vào Cloudflare (gói Free) → đổi nameserver tại nhà đăng ký
   tên miền theo hướng dẫn Cloudflare.
2. Giữ các bản ghi trỏ Vercel như cũ (DNS only / không proxy) để redirect + SSL của Vercel
   không đổi: `album`, `@`, `www` → Vercel.
3. Bỏ comment block `[[routes]]` trong `wrangler.toml` (pattern chỉ là hostname
   `cdn.lammienstudio.com`, KHÔNG có `/*`) rồi `wrangler deploy` — Cloudflare tự tạo DNS + SSL.

> Mặc định `wrangler.toml` để `workers_dev = true` → deploy ra ngay
> `https://lammien-cdn.<account>.workers.dev/file/<id>` **không cần đổi nameserver**, test liền.
> Cache vẫn hoạt động, chỉ mất URL thương hiệu — nâng lên custom domain sau cũng được.

## Cache Rules (Dashboard → Caching → Cache Rules → Create)

- **When:** `Hostname equals cdn.lammienstudio.com`
- **Then:** Eligible for cache = On · Edge TTL = *Use cache-control header* · Browser TTL = Respect origin
- **Cache Key → Query String: Ignore query string** ⭐ (để `?name=` không làm phân mảnh cache)
- Bật thêm **Tiered Cache → Smart Tiered Cache: On** (gom request nhiều biên → giảm gọi Drive).

## Kiểm thử nhanh

```bash
# health
curl https://cdn.lammienstudio.com/
# 1 ảnh (thay <id> bằng driveId thật) — phải ra ảnh, HTTP 200, kèm header CORS
curl -I "https://cdn.lammienstudio.com/file/<id>"
# lần 2 phải thấy cf-cache-status: HIT
```

Khi `curl` ra ảnh OK → báo lại để nối `cdn.lammienstudio.com` vào nút tải trong `app.js`.
