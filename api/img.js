// GET /api/img?id=<driveId>&s=<size>[&full=1]
// Image proxy: phục vụ ảnh Drive QUA DOMAIN mình, dùng token studio nên ảnh Drive
// có thể để RIÊNG TƯ (không cần public + không phụ thuộc lh3.googleusercontent hay
// google login cookie). Thay cho lh3 ở đường HIỂN THỊ.
//
//   s=s400 / s=w800   → thumbnail (mặc định) — lấy Drive thumbnailLink, đổi kích
//                        thước, stream ảnh nhỏ. Nhẹ, né giới hạn 4.5MB.
//   full=1            → ảnh gốc (alt=media). Ảnh >4.5MB sẽ vướng giới hạn Vercel.
//
// Cache: (id,size) là bất biến → đặt s-maxage dài để Vercel CDN cache ở biên,
// hầu hết request KHÔNG chạy lại function → rẻ & nhanh.

const { configured, getStudioDriveAccessToken } = require('./_supa');

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const ID_RE = /^[A-Za-z0-9_-]{10,}$/;      // Drive file id charset
const SIZE_RE = /^[sw]\d{1,4}$/;            // s400 | w800

module.exports.config = { maxDuration: 25 };

async function fetchRetry(url, opts, attempts = 2) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(20000) });
      if (res.ok) return res;
      lastErr = new Error('HTTP ' + res.status);
      if (res.status >= 400 && res.status < 500 && res.status !== 401 && res.status !== 429) throw lastErr;
    } catch (e) {
      lastErr = e;
      if (i === attempts - 1) throw e;
    }
    await new Promise(r => setTimeout(r, 500 * (i + 1)));
  }
  throw lastErr;
}

module.exports = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'method_not_allowed' });
  if (!configured()) return res.status(503).json({ error: 'Chưa cấu hình máy chủ' });

  const { id, full } = req.query || {};
  let size = (req.query || {}).s || 's400';
  if (!id || !ID_RE.test(id)) return res.status(400).json({ error: 'bad_id' });
  if (!SIZE_RE.test(size)) size = 's400';
  // Chặn kích thước quá lớn (tránh lạm dụng làm cầu tải ảnh nặng).
  const px = parseInt(size.slice(1), 10);
  if (px > 2000) size = size[0] + '2000';

  let tok;
  try { tok = await getStudioDriveAccessToken(); }
  catch (e) { return res.status(502).json({ error: 'drive_disconnected', message: e.message || e }); }
  const auth = { Authorization: 'Bearer ' + tok.access_token };

  try {
    if (full) {
      // ── Ảnh gốc ──
      const dl = `${DRIVE_API}/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`;
      const r = await fetchRetry(dl, { headers: auth }, 3);
      const buf = Buffer.from(await r.arrayBuffer());
      res.setHeader('Content-Type', r.headers.get('content-type') || 'image/jpeg');
      res.setHeader('Content-Length', buf.length);
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
      return res.send(buf);
    }

    // ── Thumbnail qua thumbnailLink ──
    const metaRes = await fetchRetry(
      `${DRIVE_API}/files/${encodeURIComponent(id)}?fields=thumbnailLink&supportsAllDrives=true`,
      { headers: auth }, 2
    );
    const meta = await metaRes.json();
    let link = meta.thumbnailLink;
    if (!link) return res.status(404).json({ error: 'no_thumbnail' });

    // thumbnailLink kết thúc bằng "=s220" → đổi sang kích thước yêu cầu.
    link = link.replace(/=[^=/]+$/, '=' + size);

    // Link thumbnail là capability-URL, tải được KHÔNG cần token; nếu bị chặn thì
    // thử lại kèm Bearer.
    let imgRes;
    try { imgRes = await fetchRetry(link, {}, 2); }
    catch { imgRes = await fetchRetry(link, { headers: auth }, 2); }

    const buf = Buffer.from(await imgRes.arrayBuffer());
    res.setHeader('Content-Type', imgRes.headers.get('content-type') || 'image/jpeg');
    res.setHeader('Content-Length', buf.length);
    // (id,size) bất biến → cache dài ở CDN biên; client giữ 1 ngày.
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000, immutable');
    return res.send(buf);
  } catch (e) {
    console.error('[img]', id, size, e.message || e);
    return res.status(502).json({ error: 'proxy_failed', message: e.message || e });
  }
};
