// Đường tải của kho ảnh: link có chữ ký, có hạn, đúng tên tệp.
//   POST /link  {ids:[…], kieu}  kèm phiên đăng nhập của nhân viên → {links:{id:url}}
//   GET  /t/<kiểu>/<hạn>/<bản>/<chữ ký>/<mã tệp>/<tên tệp>
// Kiểu: g = tải ảnh gốc, x = xem tại chỗ (video), n = ảnh nhỏ cho lưới, l = ảnh lớn để xem.
// Trang khách (khach.js) gọi thẳng taoLink() sau khi kho đã kiểm album, hạn link và thư mục ẩn.
const KIEU = { g: { gio: 6 }, x: { gio: 6 }, n: { gio: 24, canh: 480 }, l: { gio: 24, canh: 1800 } };
const DEM_TOI_DA = 60e6;   // tệp lớn hơn thì không lưu đệm: vừa gửi vừa lưu sẽ tràn bộ nhớ khi máy khách mạng chậm
const ID = /^[\w-]{10,}$/;
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bo64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
let khoa = {};
const layKhoa = async env => khoa.chu === env.KHOA_LINK ? khoa.k : (khoa = { chu: env.KHOA_LINK,
  k: await crypto.subtle.importKey('raw', new TextEncoder().encode(env.KHOA_LINK), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']) }).k;
const noiDung = (k, han, ban, id, ten) => new TextEncoder().encode([k, han, ban, id, ten].join('\n'));

// Hạn làm tròn theo khung giờ: mở lại album trong cùng khung thì link y hệt, trình duyệt dùng lại ảnh đã có
export async function taoLink(env, tep, kieu, luc = Date.now()) {
  const buoc = KIEU[kieu].gio * 3600, han = ((Math.floor(luc / 1000 / buoc) + 2) * buoc).toString(36);
  const ban = (tep.md5 || tep.sua_luc || '0').replace(/\W/g, '').slice(0, 10) || '0', ten = tep.ten.replace(/[\x00-\x1f/\\]/g, '_').slice(0, 180);
  const ky = b64(await crypto.subtle.sign('HMAC', await layKhoa(env), noiDung(kieu, han, ban, tep.id, ten)));
  return `${(env.DIA_CHI_TAI || env.DIA_CHI).replace(/\/$/, '')}/t/${kieu}/${han}/${ban}/${ky}/${tep.id}/${encodeURIComponent(ten)}`;
}

export const cors = (req, env) => { const o = req.headers.get('Origin'), ok = o && (env.NGUON || '').split(',').map(s => s.trim()).includes(o);
  return { Vary: 'Origin', ...(ok ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Methods': 'GET,HEAD,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Authorization,Content-Type,Range',
    'Access-Control-Expose-Headers': 'Content-Length,Content-Range,Accept-Ranges,Content-Disposition', 'Access-Control-Max-Age': '86400' } : {}) }; };
export const loi = (ma, chu, h) => new Response(JSON.stringify({ loi: chu }), { status: ma, headers: { ...h, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

// Nhân viên xin link. Hỏi kho bằng chính phiên của họ, nên RLS quyết định họ thấy tệp nào.
async function xinLink(req, env, fetch_, h) {
  const phien = req.headers.get('Authorization') || '';
  if (!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(phien)) return loi(401, 'Chưa đăng nhập', h);
  const { ids, kieu } = await req.json().catch(() => ({}));
  if (!KIEU[kieu] || !Array.isArray(ids) || !ids.length || ids.length > 100 || !ids.every(i => typeof i === 'string' && ID.test(i))) return loi(400, 'Yêu cầu không đúng', h);
  const r = await fetch_(`${env.SUPABASE_URL}/rest/v1/lm_drive_files?select=id,ten,md5,sua_luc&da_xoa=is.false&loai=neq.thu_muc&id=in.(${ids.join(',')})`, { headers: { apikey: env.SUPABASE_ANON, Authorization: phien } });
  if (!r.ok) return loi(r.status === 401 ? 401 : 502, 'Không kiểm được quyền', h);
  const links = {}; for (const t of await r.json()) links[t.id] = await taoLink(env, t, kieu);
  return new Response(JSON.stringify({ links }), { headers: { ...h, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}

export async function tai(req, env, ctx, { the, boThe, fetch_ = fetch, dem = caches.default }) {
  const h = cors(req, env), u = new URL(req.url);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (!env.KHOA_LINK) return loi(503, 'Chưa sẵn sàng', h);
  if (u.pathname === '/link') return req.method === 'POST' ? xinLink(req, env, fetch_, h) : loi(405, 'Không hỗ trợ', h);
  if (req.method !== 'GET' && req.method !== 'HEAD') return loi(405, 'Không hỗ trợ', h);

  const [, , kieu, han, ban, ky, id, tenMa, thua] = u.pathname.split('/'); let ten = '', dung = false;
  try { ten = decodeURIComponent(tenMa || ''); dung = thua === undefined && KIEU[kieu] && ID.test(id) &&
    await crypto.subtle.verify('HMAC', await layKhoa(env), bo64(ky), noiDung(kieu, han, ban, id, ten)); } catch {}
  if (!dung) return loi(403, 'Link không đúng', h);
  if (parseInt(han, 36) * 1000 < Date.now()) return loi(410, 'Link đã hết hạn, mở lại album để lấy link mới', h);

  const canh = KIEU[kieu].canh, khung = req.headers.get('Range'), ma = canh ? kieu : 'g', khoaDem = `${u.origin}/_dem/${ma}/${ban}/${id}`;
  let r = await dem.match(new Request(khoaDem, { headers: khung ? { Range: khung } : {} })), tu = 'dem';
  if (!r) { tu = 'drive';
    r = canh ? await anhNho(id, canh, the, boThe, fetch_) : await goiDrive(`/files/${id}?alt=media&supportsAllDrives=true`, khung ? { Range: khung } : {}, the, boThe, fetch_);
    if (!r.ok) { r.body?.cancel(); return r.status === 416 ? new Response(null, { status: 416, headers: h }) : r.status === 404 ? loi(404, 'Không còn tệp này trên Drive', h) : loi(503, 'Google Drive đang bận, thử lại sau ít phút', { ...h, 'Retry-After': '60' }); }
    const co = Number(r.headers.get('Content-Length') || 0);
    if (r.status === 200 && req.method === 'GET' && co && co <= DEM_TOI_DA) {
      const luu = new Response(r.clone().body, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream', 'Content-Length': String(co), 'Cache-Control': 'public, max-age=2592000' } });
      ctx.waitUntil(dem.put(new Request(khoaDem), luu).catch(() => {}));
    }
  }
  const loai = (r.headers.get('Content-Type') || 'application/octet-stream').split(';')[0], xem = kieu !== 'g' && /^(image\/(?!svg)|video\/)/.test(loai), ra = new Headers(h);
  for (const k of ['Content-Length', 'Content-Range']) if (r.headers.get(k)) ra.set(k, r.headers.get(k));
  ra.set('Content-Type', loai); ra.set('Accept-Ranges', 'bytes'); ra.set('X-Content-Type-Options', 'nosniff'); ra.set('X-Robots-Tag', 'noindex'); ra.set('X-Nguon', tu);
  const con = Math.max(0, parseInt(han, 36) - Math.floor(Date.now() / 1000)); ra.set('Cache-Control', `private, max-age=${con}`);
  // Hai tên: tên không dấu cho máy cũ, tên đủ dấu cho máy mới
  const thuong = ten.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^\x20-\x7e]|["\\%]/g, '_');
  ra.set('Content-Disposition', `${xem ? 'inline' : 'attachment'}; filename="${thuong}"; filename*=UTF-8''${encodeURIComponent(ten).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())}`);
  if (req.method === 'HEAD') { r.body?.cancel(); return new Response(null, { status: r.status, headers: ra }); }
  return new Response(r.body, { status: r.status, headers: ra });
}

async function goiDrive(duong, dau, the, boThe, fetch_) {
  for (let lan = 0; ; lan++) {
    const r = await fetch_('https://www.googleapis.com/drive/v3' + duong, { headers: { ...dau, Authorization: 'Bearer ' + await the() } });
    if (r.ok || lan >= 2 || ![401, 403, 429, 500, 502, 503].includes(r.status)) return r;
    if (r.status === 403 && !/rateLimit/i.test(await r.clone().text())) return r;
    if (r.status === 401) boThe(); r.body?.cancel();
    await new Promise(k => setTimeout(k, 300 * 2 ** lan + Math.random() * 200));
  }
}
// Ảnh nhỏ lấy bản Google đã thu sẵn, dùng được cho cả HEIC và khung hình video
async function anhNho(id, canh, the, boThe, fetch_) {
  const m = await goiDrive(`/files/${id}?fields=thumbnailLink&supportsAllDrives=true`, {}, the, boThe, fetch_);
  if (!m.ok) return m;
  const { thumbnailLink: t } = await m.json();
  if (!t) return new Response(null, { status: 404 });
  return fetch_(t.replace(/=s\d+$/, '') + '=s' + canh, { headers: { Authorization: 'Bearer ' + await the() } });
}
