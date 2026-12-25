// Web → Drive: POST /sua {viec, …} kèm phiên đăng nhập. Chủ studio sửa được cả kho; nhân sự
// chỉ trong album họ được xem, hậu kỳ chỉ trong thư mục Hậu kỳ — Supabase trả lời qua lm_kho_sua.
//   tao       {cha, ten}            → {tep:[dòng]}
//   doi_ten   {ids:[1 mã], ten}     → {tep, hong}
//   chuyen    {ids, den}            → {tep, hong}
//   rac, khoi_phuc {ids}            → {tep, hong}
//   tai_len   {cha, tep:[{ten, co, loai, luc}]} → {phien:[địa chỉ để trình duyệt gửi thẳng tệp cho Google]}
// Chỉ sửa được bên trong thư mục ghi ở lm_drive_tt.goc_sua. Để trống là khoá hết.
// Không có lệnh xoá vĩnh viễn, và không được thêm.
import { cors, loi } from './tai.js';
import { dong, COT } from './dong-bo.js';
const ID = /^[\w-]{10,}$/, TM = 'application/vnd.google-apps.folder', SD = { supportsAllDrives: 'true' };
const gonTen = t => typeof t === 'string' ? t.normalize('NFC').replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, 200) : '';
class Tu extends Error { constructor(ma, chu) { super(chu); this.ma = ma; } }

const dichLoi = e => e instanceof Tu ? e.message
  : /quota/i.test(e.message) && /storage/i.test(e.message) ? 'Google Drive đã hết dung lượng'
  : e.status === 404 ? 'Không còn mục này trên Drive'
  : e.status === 429 || e.status >= 500 || /rate limit/i.test(e.message) ? 'Google Drive đang bận, thử lại sau ít phút'
  : e.status ? 'Google Drive không cho làm việc này' : /Drive|Google/.test(e.message) ? e.message : 'Máy chủ chưa làm được, thử lại giúp mình';

async function duocSua(req, env, fetch_, ids, viec) {
  const phien = req.headers.get('Authorization') || '';
  if (!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(phien)) throw new Tu(401, 'Bạn cần đăng nhập lại');
  const r = await fetch_(`${env.SUPABASE_URL}/rest/v1/rpc/lm_kho_sua`, { method: 'POST', body: JSON.stringify({ p_ids: ids, p_viec: viec }),
    headers: { apikey: env.SUPABASE_ANON, Authorization: phien, 'Content-Type': 'application/json' } });
  if (!r.ok) throw new Tu(r.status === 401 ? 401 : 502, r.status === 401 ? 'Bạn cần đăng nhập lại' : 'Không kiểm được quyền');
  if (await r.json() !== true) throw new Tu(403, 'Bạn chưa có quyền sửa chỗ này trong kho ảnh');
}

export async function sua(req, env, ctx, { drive, kho, the, boThe, chayLai, fetch_ = fetch }) {
  const h = cors(req, env);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (req.method !== 'POST') return loi(405, 'Không hỗ trợ', h);
  try {
    const b = await req.json().catch(() => ({})) || {}, sai = new Tu(400, 'Yêu cầu không đúng');
    { // Mã liên quan tới việc này, để Supabase nói người đang đăng nhập có được sửa ở đó không
      const l = [...new Set([b.cha, b.den, ...(Array.isArray(b.ids) ? b.ids : [])].filter(x => typeof x === 'string' && ID.test(x)))];
      if (!l.length) throw sai;
      await duocSua(req, env, fetch_, l, String(b.viec || '').slice(0, 20));
    }
    const tra = x => new Response(JSON.stringify(x), { headers: { ...h, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    // Mọi mã đều phải nằm trong thư mục được phép sửa. cay: từ mục đó ngược lên tới thư mục được phép
    const xem = async ids => new Map((await kho('lm_drive_trong', { p_ids: ids }) || []).map(x => [x.id, x]));
    const thuMuc = async id => { if (typeof id !== 'string' || !ID.test(id)) throw sai; const t = (await xem([id])).get(id);
      if (!t || t.da_xoa || t.loai !== 'thu_muc') throw new Tu(403, 'Thư mục này không sửa được từ web'); return t; };
    const ghi = (tep, rac = []) => kho('lm_drive_ap_dung', { p_tep: tep, p_mat: rac, p_token: null, p_rac: rac }).catch(e => console.log('ghi sau khi sửa', e.message));

    if (b.viec === 'tao') {
      const ten = gonTen(b.ten); if (!ten) throw new Tu(400, 'Tên thư mục đang trống'); await thuMuc(b.cha);
      // Xin mã trước: gọi lại vì mạng chập chờn cũng không sinh hai thư mục
      const id = (await drive('/files/generateIds', { q: { count: 1, space: 'drive', type: 'files' } })).ids[0];
      let f; try { f = await drive('/files', { q: { ...SD, fields: COT }, body: { id, name: ten, mimeType: TM, parents: [b.cha] } }); }
      catch (e) { if (e.status !== 409) throw e; f = await drive('/files/' + id, { q: { ...SD, fields: COT } }); }
      const d = dong(f); await ghi([d]); return tra({ tep: [d] });
    }
    if (b.viec === 'tai_len') {
      const l = b.tep; if (!Array.isArray(l) || !l.length || l.length > 10 || !l.every(t => t && gonTen(t.ten) && Number.isSafeInteger(t.co) && t.co >= 0)) throw sai;
      await thuMuc(b.cha);
      const u = 'https://www.googleapis.com/upload/drive/v3/files?' + new URLSearchParams({ uploadType: 'resumable', ...SD, fields: COT });
      const xin = async t => { for (let lan = 0; ; lan++) {
        const loai = /^[\w.+-]+\/[\w.+-]+$/.test(t.loai || '') ? t.loai : 'application/octet-stream', luc = new Date(Number(t.luc) || NaN);
        const r = await fetch_(u, { method: 'POST', body: JSON.stringify({ name: gonTen(t.ten), parents: [b.cha], ...(isNaN(luc) ? {} : { modifiedTime: luc.toISOString() }) }),
          // Có Origin thì Google mới cho trình duyệt ở trang đó gửi tệp thẳng vào phiên này
          headers: { Authorization: 'Bearer ' + await the(), 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': loai, 'X-Upload-Content-Length': String(t.co), ...(h['Access-Control-Allow-Origin'] ? { Origin: h['Access-Control-Allow-Origin'] } : {}) } });
        const dc = r.headers.get('Location'), chu = await r.text(); if (r.ok && dc) return dc;
        if (r.status === 401) boThe();
        if (lan >= 1 || !(r.status === 401 || r.status === 429 || r.status >= 500 || /rateLimit/i.test(chu))) throw Object.assign(new Error('Drive ' + chu.slice(0, 300)), { status: r.status });
        await new Promise(k => setTimeout(k, 600)); } };
      return tra({ phien: await Promise.all(l.map(xin)) });
    }
    if (!['doi_ten', 'chuyen', 'rac', 'khoi_phuc'].includes(b.viec)) throw sai;
    const ids = Array.isArray(b.ids) ? [...new Set(b.ids)] : [];
    if (!ids.length || ids.length > 20 || !ids.every(i => typeof i === 'string' && ID.test(i)) || b.viec === 'doi_ten' && ids.length > 1) throw sai;
    const ten = gonTen(b.ten); if (b.viec === 'doi_ten' && !ten) throw new Tu(400, 'Tên đang trống');
    const dich = b.viec === 'chuyen' ? await thuMuc(b.den) : null, co = await xem(ids), song = [], rac = [], hong = [];
    const mot = async id => { const t = co.get(id), kp = b.viec === 'khoi_phuc';
      if (!t || t.cay.length < 2) throw new Tu(403, kp ? 'Hãy khôi phục thư mục chứa nó trước' : 'Mục này không sửa được từ web');
      if (!kp && t.da_xoa) throw new Tu(409, 'Mục này không còn trên web, tải lại trang giúp mình');
      if (dich && dich.cay.includes(id)) throw new Tu(400, 'Không chuyển thư mục vào chính nó được');
      if (dich && t.cha === b.den) return;
      const q = { ...SD, fields: COT, ...(dich ? { addParents: b.den, removeParents: t.cha } : {}) };
      const f = await drive('/files/' + id, { method: 'PATCH', q, body: dich ? {} : b.viec === 'doi_ten' ? { name: ten } : { trashed: !kp } });
      f.trashed ? rac.push(id) : song.push(dong(f)); };
    for (let i = 0; i < ids.length; i += 4) await Promise.all(ids.slice(i, i + 4).map(id => mot(id).catch(e => { if (!(e instanceof Tu)) console.log('sửa', b.viec, e.message); hong.push({ id, loi: dichLoi(e) }); })));
    if (song.length || rac.length) { await ghi(song, rac); if (chayLai) ctx.waitUntil(chayLai()); }
    return tra({ tep: song, hong });
  } catch (e) {
    if (!(e instanceof Tu)) console.log('sửa', e.message);
    return loi(e.ma || (/quota/i.test(e.message) && /storage/i.test(e.message) ? 507 : e.status === 404 ? 404 : e.status === 403 && !/rate/i.test(e.message) ? 403 : 503), dichLoi(e), h);
  }
}
