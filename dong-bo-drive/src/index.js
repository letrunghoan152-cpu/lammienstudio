// Cloudflare Worker "lammien-sync": nghe Google báo thay đổi, và tự hỏi lại mỗi phút.
import { chay } from './dong-bo.js';
import { tai, taoLink, cors, loi } from './tai.js';
import { sua } from './sua.js';
import { khach } from './khach.js';

let the = { t: '', het: 0, ma: '' };
let soatLuc = 0;                      // lần cuối soi lại thẻ trong kho
const boNhoThe = () => { the = { t: '', het: 0, ma: '' }; soatLuc = 0; };
const QUYEN = 'https://www.googleapis.com/auth/drive';
const DU = env => env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY;
const SAN = env => DU(env) && env.THU_MUC_TONG;   // đủ khoá và đã chọn thư mục thì mới chạy
const doiThe = async (goi, env, ts) => {
  const r = await goi('https://oauth2.googleapis.com/token', { method: 'POST',
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, ...ts }) });
  return { ok: r.ok, d: await r.json() };
};

// Đăng nhập bằng quyền mà tài khoản Gmail của studio đã cho ở trang /noi.
// Gmail thường không dùng được service account: tài khoản máy không có dung lượng để tải ảnh lên.
async function layThe(env, goi, kho) {
  // Khoá vào Drive sống gần một tiếng. Nhớ suông thì đổi tài khoản xong, bản sao
  // worker nào đang chạy sẵn vẫn gõ cửa Drive bằng khoá của tài khoản cũ — 27/12/2026
  // đã dính đúng chuyện này, app báo "không lỗi" trong khi chỉ đọc được 2.564 trên
  // 143.625 mục. Nên cứ 30 giây soi lại thẻ trong kho một lần; thẻ đổi là bỏ khoá nhớ.
  if (the.t && Date.now() < the.het && Date.now() - soatLuc < 3e4) return the.t;
  const ma = await kho('lm_drive_the_doc', {});
  if (!ma) { boNhoThe(); throw new Error('Chưa nối Google Drive. Mở trang nối và đăng nhập bằng tài khoản studio.'); }
  soatLuc = Date.now();
  if (the.t && the.ma === ma && Date.now() < the.het) return the.t;
  const { ok, d } = await doiThe(goi, env, { grant_type: 'refresh_token', refresh_token: ma });
  if (!ok) { boNhoThe(); throw new Error(d.error === 'invalid_grant'
    ? 'Google không còn cho web vào Drive. Mở trang nối và đăng nhập lại bằng tài khoản studio.'
    : 'Không đăng nhập được Google: ' + (d.error_description || d.error)); }
  the = { t: d.access_token, het: Date.now() + (d.expires_in - 120) * 1000, ma };
  return the.t;
}

// ---------- Trang nối Google Drive: /noi → Google → /noi/xong ----------
const trang = (tieuDe, chu, status = 200) => new Response(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${tieuDe}</title><body style="font:17px/1.6 system-ui;max-width:520px;margin:14vh auto;padding:0 20px;color:#1C2230"><h1 style="font-size:26px">${tieuDe}</h1><p>${chu}</p>`,
  { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Set-Cookie': '__Host-noi=; Path=/; Secure; HttpOnly; Max-Age=0' } });

async function noi(req, env, fetch_ = fetch) {
  const u = new URL(req.url), ve = env.DIA_CHI.replace(/\/$/, '') + '/noi/xong';
  if (!DU(env)) return trang('Chưa nối được', 'Máy chủ còn thiếu khoá. Nhập đủ khoá trên Cloudflare rồi mở lại trang này.', 503);
  if (u.pathname === '/noi') {
    // Cookie giữ phiên nối mang tiền tố __Host- nên chỉ sống đúng một tên miền, mà Google
    // thì luôn trả về DIA_CHI. Mở /noi từ tên miền khác (app mở qua cdn.lammienstudio.com)
    // là lúc quay về cookie không theo, báo "phiên nối đã hết hạn". Nên chuyển về đúng nhà
    // trước đã — chuyển trước khi hỏi vé, để cú này không tiêu mất vé.
    const nha = env.DIA_CHI.replace(/\/$/, '');
    if (u.origin !== nha) return Response.redirect(nha + '/noi' + u.search, 302);
    // Google gọi ngược về trang này nên nó không mang theo phiên của app: ai cũng mở được.
    // Vì vậy phải có vé, mà vé thì chỉ chủ studio xin được trong Cài đặt → Google Drive.
    // Dùng một lần, sống 10 phút. Nhờ cái vé này mới bỏ được khoá cứng một địa chỉ Gmail.
    const coVe = await dungCu(env, fetch_).kho('lm_drive_ve_dung', { p_ma: u.searchParams.get('ve') || '' }).catch(() => false);
    if (coVe !== true) return trang('Chưa mở được trang nối',
      'Hãy vào app, mở Cài đặt → Google Drive rồi bấm nút nối ở đó. Đường dẫn này chỉ mở được một lần, trong 10 phút.', 403);
    const st = crypto.randomUUID(), g = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    // prompt=consent: bắt buộc, không thì lần nối thứ hai Google không trả refresh token.
    // select_account: để chọn được tài khoản khác, không dính luôn tài khoản đang đăng nhập.
    for (const [k, v] of Object.entries({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: ve, response_type: 'code', scope: 'openid email ' + QUYEN,
      access_type: 'offline', prompt: 'consent select_account', state: st })) g.searchParams.set(k, v);
    return new Response(null, { status: 302, headers: { Location: g.href, 'Cache-Control': 'no-store', 'Set-Cookie': `__Host-noi=${st}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600` } });
  }
  const st = /(?:^|;\s*)__Host-noi=([^;]+)/.exec(req.headers.get('Cookie') || '')?.[1];
  if (!st || st !== u.searchParams.get('state')) return trang('Chưa nối được', 'Phiên nối đã hết hạn. quay lại app bấm nối lần nữa.', 400);
  if (!u.searchParams.get('code')) return trang('Chưa nối', 'Bạn chưa bấm cho phép. quay lại app bấm nối lần nữa.', 400);
  const { ok, d } = await doiThe(fetch_, env, { grant_type: 'authorization_code', code: u.searchParams.get('code'), redirect_uri: ve });
  if (!ok) return trang('Chưa nối được', 'Google từ chối. Kiểm tra lại Client ID và Client secret, rồi <a href="/noi">làm lại</a>.', 502);
  const ai = await (await fetch_('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: 'Bearer ' + d.access_token } })).json();
  // Vé ở bước trước đã chứng minh người làm việc này là chủ studio, nên tới đây
  // họ chọn tài khoản Google nào cũng được. Chỉ đòi Google xác nhận địa chỉ đó có thật.
  if (!ai.email_verified) return trang('Chưa nối được', 'Google chưa xác nhận địa chỉ thư của tài khoản này. Hãy chọn tài khoản khác.', 403);
  if (!String(d.scope).split(' ').includes(QUYEN)) return trang('Thiếu quyền', 'Bạn chưa đánh dấu ô cho phép xem và sửa tệp Google Drive. quay lại app bấm nối lần nữa và đánh dấu ô đó.', 400);
  if (!d.refresh_token) return trang('Chưa nối được', 'Google chưa cho quyền lâu dài. quay lại app bấm nối lần nữa.', 502);
  await dungCu(env, fetch_).kho('lm_drive_the_ghi', { p_ma: d.refresh_token, p_email: ai.email });
  boNhoThe();
  return trang('Đã nối Google Drive', `Đang nối bằng <b>${String(ai.email).replace(/[<&]/g, c => c === '<' ? '&lt;' : '&amp;')}</b>. Xong rồi, bạn đóng trang này được.`);
}

function dungCu(env, fetch_ = fetch) {
  let dem = 0; const han = Date.now() + 9e4, toiDa = Number(env.TOI_DA_LENH || 50);
  const goi = (...a) => { dem++; return fetch_(...a); };
  const kho = async (ham, ts) => {
    const r = await goi(`${env.SUPABASE_URL}/rest/v1/rpc/${ham}`, { method: 'POST', body: JSON.stringify(ts),
      headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY, 'Content-Type': 'application/json' } });
    const chu = await r.text();
    if (!r.ok) throw new Error(`Kho ${ham}: ${chu.slice(0, 200)}`);
    return chu ? JSON.parse(chu) : null;
  };
  const drive = async (duong, { q = {}, body, method = body ? 'POST' : 'GET' } = {}) => {
    const u = new URL('https://www.googleapis.com/drive/v3' + duong);
    for (const k in q) u.searchParams.set(k, q[k]);
    for (let lan = 0; ; lan++) {
      const r = await goi(u, { method, body: body && JSON.stringify(body),
        headers: { Authorization: 'Bearer ' + await layThe(env, goi, kho), 'Content-Type': 'application/json' } });
      if (r.ok) return r.status === 204 ? {} : r.json().catch(() => ({}));
      const chu = await r.text();
      if (r.status === 401) boNhoThe();
      const nghen = r.status === 401 || r.status === 429 || r.status >= 500 || (r.status === 403 && /rateLimit/i.test(chu));
      if (!nghen || lan >= 2) { let m = chu.slice(0, 200); try { m = JSON.parse(chu).error.message; } catch {}
        throw Object.assign(new Error(`Drive ${r.status}: ${m}`), { status: r.status }); }
      await new Promise(k => setTimeout(k, 400 * 2 ** lan + Math.random() * 300));
    }
  };
  // Gói miễn phí cho 50 lệnh gọi mỗi lượt: dừng sớm, phút sau làm tiếp phần còn lại.
  return { drive, kho, con: () => dem < toiDa - 14 && Date.now() < han, goc: env.THU_MUC_TONG,
    moc: env.DIA_CHI && { url: env.DIA_CHI.replace(/\/$/, '') + '/bao', ma: env.MA_BAO } };
}

// ---------- Hai nút trong app: Cài đặt → Google Drive ----------
// Worker không tự quyết ai được bấm: hỏi Supabase bằng chính phiên của người bấm,
// giống cách /sua hỏi lm_kho_sua.
async function dongBoTay(req, env, ctx, c, fetch_ = fetch) {
  const h = cors(req, env);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (req.method !== 'POST') return loi(405, 'Không hỗ trợ', h);
  const phien = req.headers.get('Authorization') || '';
  if (!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(phien)) return loi(401, 'Bạn cần đăng nhập lại', h);
  const r = await fetch_(`${env.SUPABASE_URL}/rest/v1/rpc/lm_kho_drive_chu`, { method: 'POST', body: '{}',
    headers: { apikey: env.SUPABASE_ANON, Authorization: phien, 'Content-Type': 'application/json' } });
  if (!r.ok) return loi(r.status === 401 ? 401 : 502, r.status === 401 ? 'Bạn cần đăng nhập lại' : 'Không kiểm được quyền', h);
  if (await r.json() !== true) return loi(403, 'Chỉ chủ studio làm được việc này', h);
  const b = await req.json().catch(() => ({})) || {};
  if (b.viec !== 'ngay' && b.viec !== 'quet-lai') return loi(400, 'Yêu cầu không đúng', h);
  // Quét kho lớn mất vài phút, đừng bắt trình duyệt chờ: chạy nền, màn hình đọc lại
  // tình trạng trong lm_drive_tt sau đó.
  ctx.waitUntil(chay({ ...c, epQuet: b.viec === 'quet-lai' }));
  return new Response(JSON.stringify({ batDau: true }), { headers: { ...h, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}

const worker = {
  async scheduled(_e, env, ctx) { if (SAN(env)) ctx.waitUntil(chay(dungCu(env))); },
  async fetch(req, env, ctx) {
    const p = new URL(req.url).pathname;
    if (p === '/bao' && req.method === 'POST') {
      if (!env.MA_BAO || req.headers.get('X-Goog-Channel-Token') !== env.MA_BAO) return new Response(null, { status: 403 });
      if (req.headers.get('X-Goog-Resource-State') !== 'sync' && SAN(env)) ctx.waitUntil(chay(dungCu(env)));
      return new Response(null, { status: 204 });
    }
    if (req.method === 'GET' && (p === '/noi' || p === '/noi/xong')) return noi(req, env);
    if (p === '/link' || p.startsWith('/t/')) return tai(req, env, ctx, { the: () => layThe(env, fetch, dungCu(env).kho), boThe: boNhoThe });
    if (p.startsWith('/khach/') && DU(env)) return khach(req, env, dungCu(env));
    if (p === '/dong-bo' && SAN(env)) return dongBoTay(req, env, ctx, dungCu(env));
    if (p === '/sua' && SAN(env)) { const c = dungCu(env);
      // Lượt đồng bộ chạy kèm dùng chung 50 lệnh gọi của gói miễn phí, nên chỉ cho nó một phần
      return sua(req, env, ctx, { ...c, the: () => layThe(env, fetch, c.kho), boThe: boNhoThe, chayLai: () => chay(dungCu({ ...env, TOI_DA_LENH: 24 })) }); }
    return new Response('lammien-sync', { status: p === '/' ? 200 : 404 });
  },
};
// Cloudflare không nhận hàm lẻ xuất từ tệp chính, nên bài thử lấy hai hàm này qua worker.
worker.dungCu = dungCu; worker.noi = noi; worker.tai = tai; worker.taoLink = taoLink; worker.sua = sua; worker.khach = khach; worker.dongBoTay = dongBoTay;
export default worker;
