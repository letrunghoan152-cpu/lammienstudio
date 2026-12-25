// Web → Drive trên Drive giả và Postgres thật (PGlite)
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { chay } from '../src/dong-bo.js';
import worker from '../src/index.js';
const SQL = readFileSync(new URL('../sql/lm-drive.sql', import.meta.url), 'utf8'), TM = 'application/vnd.google-apps.folder';
let dat = 0, hong = 0; const kt = (t, a, b = true) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? dat++ : hong++; console.log(ok ? '  đạt ' : '  HỎNG', t, ok ? '' : `→ ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); };
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role; create publication supabase_realtime;
  create function lm_is_member() returns boolean language sql as 'select true'; create function lm_is_owner() returns boolean language sql as 'select true';
  create function lm_toi() returns jsonb language sql as $x$ select '{"chu":true,"ghi":true,"q":{}}'::jsonb $x$;
  create function lm_co_ten(nhom jsonb, ten text) returns boolean language sql as $x$ select coalesce(ten is not null and nhom @> jsonb_build_array(jsonb_build_object('name', ten)), false) $x$;`);
await db.exec(SQL); await db.exec(SQL);
const kho = async (ham, ts) => { const k = Object.keys(ts); return (await db.query(`select ${ham}(${k.map((x, i) => `${x} => $${i + 1}`)}) as r`, k.map(x => x === 'p_tep' || x === 'p_kenh' ? JSON.stringify(ts[x]) : ts[x]))).rows[0].r; };
const hang = async id => (await db.query('select cha, ten, da_xoa, rac from lm_drive_files where id=$1', [id])).rows[0];

// ---------- Drive giả ----------
const T = new Map(), log = []; let so = 0, chan = null, dem = 0;
const them = (cha, name, mime = 'image/jpeg') => { const id = 'tep_' + String(++so).padStart(8, '0'); T.set(id, { id, name, mimeType: mime, parents: [cha], trashed: false, explicitlyTrashed: false, size: '9', md5Checksum: 'm' + so, modifiedTime: new Date(1e12 + so * 1e3).toISOString() }); log.push(id); return id; };
const con = id => [...T.values()].filter(f => f.parents[0] === id).flatMap(f => [f.id, ...con(f.id)]);
const GOC = them('ngoai', '2026', TM), THU = them('ngoai', 'Thử', TM);
const drive = async (p, { q = {}, body, method = body ? 'POST' : 'GET' } = {}) => { dem++; if (chan) { const e = chan(p, method); if (e) throw e; }
  if (p === '/files/generateIds') return { ids: ['moi_' + String(++so).padStart(8, '0')] };
  if (p === '/changes/startPageToken') return { startPageToken: String(log.length) };
  if (p === '/changes') return { changes: log.slice(+q.pageToken).map(i => ({ fileId: i, removed: !T.has(i), file: T.has(i) ? structuredClone(T.get(i)) : undefined })), newStartPageToken: String(log.length) };
  if (p === '/files' && method === 'GET') { const ids = [...q.q.matchAll(/'([^']+)' in parents/g)].map(m => m[1]); return { files: structuredClone([...T.values()].filter(f => ids.includes(f.parents[0]) && !f.trashed)) }; }
  if (p === '/files' && method === 'POST') { if (T.has(body.id)) throw Object.assign(new Error('exists'), { status: 409 }); T.set(body.id, { ...body, trashed: false, modifiedTime: new Date().toISOString() }); log.push(body.id); if (chan === null && D.matTraLoi) { D.matTraLoi = 0; throw Object.assign(new Error('exists'), { status: 409 }); } return structuredClone(T.get(body.id)); }
  const id = p.split('/')[2], f = T.get(id); if (!f) throw Object.assign(new Error('File not found'), { status: 404 });
  if (method === 'PATCH') { if (q.addParents) { if (q.removeParents !== f.parents[0]) throw Object.assign(new Error('bad parent'), { status: 400 }); f.parents = [q.addParents]; }
    if (body.name) f.name = body.name; if ('trashed' in body) { f.trashed = f.explicitlyTrashed = body.trashed; con(id).forEach(i => { if (!T.get(i).explicitlyTrashed) T.get(i).trashed = body.trashed; }); } log.push(id); }
  if (method === 'DELETE') throw new Error('KHÔNG ĐƯỢC XOÁ HẲN');
  return structuredClone(f); };
const D = { matTraLoi: 0 };

// ---------- Gọi như trình duyệt ----------
const env = { NGUON: 'https://erp.x', SUPABASE_URL: 'https://kho', SUPABASE_ANON: 'an' }, cho = []; let xin = [], traTL = null;
const fetch_ = async (u, o) => { u = String(u);
  if (u.startsWith('https://kho')) return o.headers.Authorization.includes('hetphien') ? new Response('{}', { status: 401 }) : Response.json(o.headers.Authorization.includes('chu'));
  xin.push({ u, h: o.headers, b: JSON.parse(o.body) }); if (traTL) { const r = traTL(xin.length); if (r) return r; } return new Response('', { headers: { Location: 'https://google/phien/' + xin.length } }); };
const goi = async (body, ai = 'a.chu.c', o = {}) => { const r = await worker.sua(new Request('https://cdn.x/sua', { method: 'POST', body: JSON.stringify(body), headers: { Origin: 'https://erp.x', ...(ai ? { Authorization: 'Bearer ' + ai } : {}) }, ...o }), env, { waitUntil: p => cho.push(p) },
  { drive, kho, fetch_, the: async () => 't', boThe() {}, chayLai: () => dongBo() }); const d = r.status === 204 ? null : await r.json(); await Promise.all(cho.splice(0)); return { ma: r.status, d, h: r.headers }; };
const dongBo = () => chay({ drive, kho, goc: GOC });

const that = them(GOC, 'Khách thật', TM), anhThat = them(that, 'that.jpg'), A = them(THU, 'A', TM), B = them(THU, 'B', TM), a1 = them(A, '1.jpg'), a2 = them(A, '2.jpg');
await dongBo();
kt('chưa mở khoá: không sửa được gì', (await goi({ viec: 'tao', cha: that, ten: 'x' })).ma, 403);
await db.query(`insert into lm_drive_files (id, ten, loai) values ($1, 'Thử', 'thu_muc')`, [THU]); await db.query('update lm_drive_tt set goc_sua=$1', [THU]); await kho('lm_drive_them_viec', { p_ids: [THU] }); await dongBo();
kt('thư mục thử nằm ngoài "2026" vẫn đọc được', (await hang(a1))?.da_xoa, false);
kt('cây trả thư mục được sửa', (await kho('lm_kho_cay', {})).sua, THU);

console.log('\n1. Quyền');
const truoc = structuredClone([...T.values()]);
kt('chưa đăng nhập', (await goi({ viec: 'rac', ids: [a1] }, '')).ma, 401); kt('phiên hết hạn', (await goi({ viec: 'rac', ids: [a1] }, 'a.hetphien.c')).ma, 401);
kt('nhân sự không phải chủ', (await goi({ viec: 'rac', ids: [a1] }, 'a.sale.c')).ma, 403);
for (const [t, b] of [['bỏ ảnh thật', { viec: 'rac', ids: [anhThat] }], ['đổi tên thư mục thật', { viec: 'doi_ten', ids: [that], ten: 'x' }], ['bỏ chính thư mục gốc', { viec: 'rac', ids: [THU] }], ['bỏ thư mục 2026', { viec: 'rac', ids: [GOC] }], ['chuyển ảnh thật vào vùng thử', { viec: 'chuyen', ids: [anhThat], den: A }]]) { const r = await goi(b); kt('ngoài vùng cho phép: ' + t, [r.d.tep, r.d.hong.length], [[], 1]); }
kt('chuyển ra ngoài vùng cho phép', (await goi({ viec: 'chuyen', ids: [a1], den: that })).ma, 403); kt('tải lên ngoài vùng', (await goi({ viec: 'tai_len', cha: that, tep: [{ ten: 'a', co: 1 }] })).ma, 403);
kt('tạo trong tệp, không phải thư mục', (await goi({ viec: 'tao', cha: a1, ten: 'x' })).ma, 403);
for (const b of [{}, { viec: 'xoa', ids: [a1] }, { viec: 'rac', ids: ["x' or 1=1"] }, { viec: 'rac', ids: [] }, { viec: 'rac', ids: Array.from({ length: 21 }, (_, i) => 'tep_' + 1e7 + i) }, { viec: 'doi_ten', ids: [a1, a2], ten: 'x' }, { viec: 'doi_ten', ids: [a1], ten: '  ' }, { viec: 'tai_len', cha: A, tep: [{ ten: 'a', co: -1 }] }]) kt('yêu cầu bậy: ' + JSON.stringify(b).slice(0, 50), (await goi(b)).ma, 400);
kt('Drive không hề bị đổi', [...T.values()], truoc);
kt('web lạ không được gọi', (await goi({}, 'a.chu.c', { headers: { Origin: 'https://la.com' } })).h.get('Access-Control-Allow-Origin'), null);

console.log('\n2. Sửa');
let r = await goi({ viec: 'tao', cha: A, ten: '  Set 1 ' }); const S1 = r.d.tep[0].id; kt('tạo thư mục, bảng có ngay', [r.ma, (await hang(S1)).ten, T.get(S1).parents], [200, 'Set 1', [A]]);
D.matTraLoi = 1; r = await goi({ viec: 'tao', cha: A, ten: 'Set 2' }); kt('mất trả lời giữa chừng: không sinh hai thư mục', [r.ma, [...T.values()].filter(f => f.name === 'Set 2').length], [200, 1]);
await goi({ viec: 'doi_ten', ids: [a1], ten: 'Ảnh cưới.jpg' }); kt('đổi tên', [T.get(a1).name, (await hang(a1)).ten], ['Ảnh cưới.jpg', 'Ảnh cưới.jpg']);
r = await goi({ viec: 'chuyen', ids: [a1, a2], den: S1 }); kt('chuyển', [r.d.hong, T.get(a1).parents, (await hang(a2)).cha], [[], [S1], S1]);
kt('chuyển vào chính nó thì chặn', (await goi({ viec: 'chuyen', ids: [A], den: S1 })).d.hong.length, 1); kt('đang ở đó rồi thì bỏ qua', (await goi({ viec: 'chuyen', ids: [a1], den: S1 })).d, { tep: [], hong: [] });
await goi({ viec: 'rac', ids: [a1] }); kt('bỏ thùng rác một ảnh', [T.get(a1).trashed, await hang(a1)], [true, { cha: S1, ten: 'Ảnh cưới.jpg', da_xoa: true, rac: true }]);
await goi({ viec: 'rac', ids: [A] }); kt('bỏ cả thư mục: bên trong ẩn theo, chỉ thư mục hiện ở thùng rác', [(await hang(a2)).da_xoa, (await hang(a2)).rac, (await hang(A)).rac], [true, false, true]);
kt('khôi phục ảnh khi thư mục chứa còn trong thùng rác', (await goi({ viec: 'khoi_phuc', ids: [a1] })).d.hong[0].loi, 'Hãy khôi phục thư mục chứa nó trước');
await goi({ viec: 'khoi_phuc', ids: [A] }); await dongBo(); kt('khôi phục thư mục: ảnh bên trong hiện lại, ảnh bỏ riêng thì chưa', [(await hang(A)).rac, (await hang(a2)).da_xoa, (await hang(a1)).da_xoa, (await hang(a1)).rac], [false, false, true, true]);
await goi({ viec: 'khoi_phuc', ids: [a1] }); kt('khôi phục ảnh', await hang(a1), { cha: S1, ten: 'Ảnh cưới.jpg', da_xoa: false, rac: false });
T.get(a2).trashed = T.get(a2).explicitlyTrashed = true; log.push(a2); await dongBo(); kt('bỏ thùng rác trên Drive cũng hiện ở thùng rác của web', (await hang(a2)).rac, true);
T.delete(a2); log.push(a2); await dongBo(); kt('Drive xoá hẳn thì thùng rác của web cũng thôi hiện', [(await hang(a2)).da_xoa, (await hang(a2)).rac], [true, false]);
log.push(THU); await dongBo(); kt('Drive báo đổi chính thư mục thử: không bị ẩn', (await hang(THU)).da_xoa, false);
const n = Array.from({ length: 20 }, (_, i) => them(B, i + '.jpg')); await dongBo(); chan = (p, m) => m === 'PATCH' && p.endsWith(n[3]) ? Object.assign(new Error('Rate Limit Exceeded'), { status: 429 }) : null; dem = 0;
r = await goi({ viec: 'rac', ids: n }); chan = null; kt('20 mục, một mục lỗi: 19 mục vẫn xong, báo đúng mục lỗi', [r.d.hong.map(x => x.id), (await hang(n[4])).da_xoa, (await hang(n[3])).da_xoa], [[n[3]], true, false]); kt('không vượt 50 lệnh gọi mỗi lượt', dem < 40, true);
kt('ảnh thật vẫn nguyên', [T.get(anhThat).trashed, await hang(anhThat)], [false, { cha: that, ten: 'that.jpg', da_xoa: false, rac: false }]);

console.log('\n3. Tải lên');
r = await goi({ viec: 'tai_len', cha: B, tep: [{ ten: 'Hoà.jpg', co: 5e6, loai: 'image/jpeg', luc: 1.7e12 }, { ten: 'b.xyz', co: 0, loai: 'bậy\r\nX: 1' }] });
kt('trả phiên cho từng tệp, đúng thứ tự', r.d.phien, ['https://google/phien/1', 'https://google/phien/2']);
kt('gửi đúng thông tin', [xin[0].b, xin[0].h.Origin, xin[0].h['X-Upload-Content-Length'], xin[1].h['X-Upload-Content-Type'], 'modifiedTime' in xin[1].b], [{ name: 'Hoà.jpg', parents: [B], modifiedTime: new Date(1.7e12).toISOString() }, 'https://erp.x', '5000000', 'application/octet-stream', false]);
xin = []; traTL = i => i === 1 ? new Response('', { status: 503 }) : null; kt('Google bận một nhịp thì thử lại', (await goi({ viec: 'tai_len', cha: B, tep: [{ ten: 'a', co: 1 }] })).ma, 200);
traTL = () => new Response(JSON.stringify({ error: { message: "The user's Drive storage quota has been exceeded." } }), { status: 403 }); r = await goi({ viec: 'tai_len', cha: B, tep: [{ ten: 'a', co: 1 }] }); kt('hết dung lượng thì báo rõ', [r.ma, r.d.loi], [507, 'Google Drive đã hết dung lượng']);
console.log(`\n${dat} đạt, ${hong} hỏng`); process.exit(hong ? 1 : 0);
