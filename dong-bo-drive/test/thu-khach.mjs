// Trang khách: gọi đúng đường /khach/* của Worker, kho là Postgres thật (PGlite)
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import worker from '../src/index.js';
const doc = f => readFileSync(new URL('../sql/' + f, import.meta.url), 'utf8'), db = new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role; create publication supabase_realtime;
  create function lm_is_member() returns boolean language sql as 'select true'; create function lm_can_write() returns boolean language sql as 'select true'; create function lm_is_owner() returns boolean language sql as 'select true';
  create function lm_toi() returns jsonb language sql as $x$ select '{"chu":true,"ghi":true,"q":{}}'::jsonb $x$;
  create function lm_co_ten(nhom jsonb, ten text) returns boolean language sql as $x$ select coalesce(ten is not null and nhom @> jsonb_build_array(jsonb_build_object('name', ten)), false) $x$;
  create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create table lm_docs (col text, id text, data jsonb, primary key (col, id));`);
for (const f of ['lm-drive.sql', 'lm-album.sql']) await db.exec(doc(f));
let hong = 0; const kt = (t, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) hong++; console.log(ok ? '  đạt ' : '  HỎNG', t, ok ? '' : JSON.stringify([a, b])); };
const mot = async (q, p) => Object.values((await db.query(q, p)).rows[0] ?? {})[0], I = x => x.padEnd(12, '0');
const tep = [['al', 'x', 'Album', 'thu_muc'], ['s1', 'al', 'Set 1', 'thu_muc'], ['s2', 'al', 'Set 2', 'thu_muc'], ['con', 's1', 'Con', 'thu_muc'], ['an', 'al', 'Nội bộ', 'thu_muc'], ['ancon', 'an', 'Trong nội bộ', 'thu_muc'], ['hk', 'al', 'Hậu kỳ', 'thu_muc'], ['hk1', 'hk', 'Set 1', 'thu_muc'],
  ['a1', 's1', '1.jpg', 'anh'], ['a2', 's1', '2.jpg', 'anh'], ['a3', 'con', '3.jpg', 'anh'], ['v1', 's2', 'v.mp4', 'video'], ['xl', 's1', 'phieu.xlsx', 'bang_tinh'], ['n1', 'an', 'n.jpg', 'anh'], ['n2', 'ancon', 'n2.jpg', 'anh'], ['h1', 'hk1', 'h.jpg', 'anh'],
  ['kh', 'x', 'Album khác', 'thu_muc'], ['k1', 'kh', 'k.jpg', 'anh']];
for (const [id, cha, ten, loai] of tep) await db.query('insert into lm_drive_files (id, cha, ten, loai, md5, kich_thuoc) values ($1,$2,$3,$4,$5,10)', [I(id), I(cha), ten, loai, 'md' + id]);
await db.query(`insert into lm_docs values ('bookings', 'bk1', '{"customer":"Khách A","date":"2026-12-20","price":9000000,"phone":"0900"}')`);
const al = await mot(`insert into lm_album (thu_muc, thu_muc_hk, booking_id, ma, toi_da, an, ma_mo) values ($1,$2,'bk1','khach-a-x9k2m4p7',2,$3,'4821') returning id`, [I('al'), I('hk'), [I('an')]]);
await db.query(`insert into lm_album (thu_muc, booking_id, ma) values ($1,'bk2','khach-b-aaaabbbb')`, [I('kh')]);

const env = { KHOA_LINK: 'khoa-thu', DIA_CHI_TAI: 'https://cdn.thu', NGUON: 'https://erp.thu', SUPABASE_URL: 'https://kho', SUPABASE_SERVICE_KEY: 'sk', GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b' };
globalThis.fetch = async (u, o) => { const ham = String(u).split('/rpc/')[1], ts = JSON.parse(o.body), k = Object.keys(ts);
  try { const v = await mot(`select ${ham}(${k.map((x, i) => `${x} => $${i + 1}`).join(', ')})`, k.map(x => ts[x])); return new Response(v === undefined || v === '' ? '' : JSON.stringify(v)); }
  catch (e) { return new Response(JSON.stringify({ code: e.code, message: e.message }), { status: 400 }); } };
const MA = 'khach-a-x9k2m4p7', goi = async (viec, b, ip = '1.1.1.1', nguon = 'https://erp.thu') => { const r = await worker.fetch(new Request('https://cdn.thu/khach/' + viec, { method: 'POST', body: JSON.stringify(b), headers: { Origin: nguon, 'CF-Connecting-IP': ip } }), env, {}); return { so: r.status, h: r.headers, ...(await r.json()) }; };
const cot = (c, v) => db.query(`update lm_album set ${c} = $1 where id = $2`, [v, al]), tt = () => mot('select trang_thai from lm_album where id = $1', [al]);

console.log('Vào album');
let r = await goi('mo', { ma: MA });
kt('trang bìa trước khi nhập mã', [r.so, r.kh, r.ngay, r.so_anh, r.can_ma, 'tep' in r, 've' in r, /\/t\/l\//.test(r.bia.url), 'md5' in r.bia], [200, 'Khách A', '2026-12-20', 3, true, false, false, true, false]);
kt('không lộ thông tin buổi chụp', /9000000|0900|booking|4821/.test(JSON.stringify(r)), false);
kt('mở bìa chưa đổi trạng thái', await tt(), 'xem');
kt('chưa nhập mã thì không vào được', [(await goi('mo', { ma: MA, vao: true })).ma, (await goi('link', { ma: MA, ids: [I('a1')], kieu: 'n' })).ma, (await goi('tim', { ma: MA, id: I('a1'), chon: true })).ma], ['CAN_MA', 'CAN_MA', 'CAN_MA']);
kt('sai mã', [(r = await goi('mo', { ma: MA, ma_mo: '1111', vao: true })).so, r.ma, await tt()], [401, 'SAI_MA', 'xem']);
for (let i = 0; i < 7; i++) await goi('mo', { ma: MA, ma_mo: '0000', vao: true });
kt('sai 8 lần thì khoá, nhập đúng cũng phải chờ', [(r = await goi('mo', { ma: MA, ma_mo: '4821', vao: true })).so, r.ma], [429, 'CHO']);
r = await goi('mo', { ma: MA, ma_mo: ' 4821 ', vao: true }, '2.2.2.2'); const ve = r.ve, K = { ma: MA, ve };
kt('máy khác nhập đúng thì vào được', [r.so, r.thu, await tt()], [200, false, 'chon']);
kt('thấy đúng thư mục', r.tm.map(x => x[2]).sort(), ['Album', 'Con', 'Set 1', 'Set 2']);
kt('chỉ thấy ảnh và video được phép', r.tep.map(x => x[2]).sort(), ['1.jpg', '2.jpg', '3.jpg', 'v.mp4']);
kt('có vé rồi thì không cần mã, kể cả máy đang bị khoá', (await goi('mo', { ...K, vao: true })).so, 200);

console.log('Xem ảnh');
r = await goi('link', { ...K, ids: ['a1', 'v1', 'n1', 'n2', 'h1', 'k1', 'xl', 's1'].map(I), kieu: 'n' });
kt('chỉ cấp link cho tệp khách được thấy', Object.keys(r.links).sort(), [I('a1'), I('v1')]);
kt('vé của album này không dùng cho album khác', (await goi('link', { ma: 'khach-b-aaaabbbb', ve, ids: [I('k1')], kieu: 'n' })).ma, 'CAN_MA');
await cot('cho_tai', false); kt('tắt tải ảnh gốc', [(await goi('link', { ...K, ids: [I('a1')], kieu: 'g' })).ma, (await goi('link', { ...K, ids: [I('a1')], kieu: 'l' })).so], ['KHONG_CHO_TAI', 200]); await cot('cho_tai', true);
kt('yêu cầu lạ', [(await goi('link', { ...K, ids: ["a' or 1=1"], kieu: 'n' })).so, (await goi('link', { ...K, ids: Array(101).fill(I('a1')), kieu: 'n' })).so, (await goi('mo', { ma: "x' or '1'='1" })).so, (await goi('mo', { ma: 'khong-co-that' })).ma, (await goi('gi', K)).so], [400, 400, 404, 'KHONG_CO', 404]);
kt('trang lạ không gọi được từ trình duyệt', [(await goi('mo', { ma: MA }, '1', 'https://la.com')).h.get('Access-Control-Allow-Origin'), (await goi('mo', { ma: MA })).h.get('Access-Control-Allow-Origin')], [null, 'https://erp.thu']);

console.log('Chọn ảnh');
kt('ghi chú khi chưa chọn', (await goi('ghi', { ...K, id: I('a1'), chu: 'x' })).ma, 'CHUA_CHON');
kt('thả tim', [(await goi('tim', { ...K, id: I('a1'), chon: true })).n, (await goi('tim', { ...K, id: I('a3'), chon: true })).n], [1, 2]);
kt('đủ số ảnh', [(r = await goi('tim', { ...K, id: I('a2'), chon: true })).so, r.ma], [409, 'DU_SO_ANH']);
kt('không chọn được ảnh ẩn, ảnh hậu kỳ, ảnh album khác', (await Promise.all(['n2', 'h1', 'k1'].map(x => goi('tim', { ...K, id: I(x), chon: true })))).map(x => x.ma), Array(3).fill('NGOAI_ALBUM'));
await goi('ghi', { ...K, id: I('a1'), chu: '  Làm sáng da ' }); r = await goi('mo', { ...K, vao: true });
kt('mở lại còn đủ tim và ghi chú', r.chon, [[I('a1'), 'Làm sáng da'], [I('a3'), null]]);
await Promise.all(['a1', 'a2', 'a3', 'a1', 'a2', 'a3'].map(x => goi('tim', { ...K, id: I(x), chon: true }))); kt('bấm dồn dập không vượt số ảnh', await mot('select count(*)::int from lm_album_chon where album_id = $1', [al]), 2);

console.log('Studio xem thử');
const thu = await mot('select ve_thu from lm_album where id = $1', [al]); await cot('bat_link', false); await cot('trang_thai', 'xem');
r = await goi('mo', { ma: MA, ve: thu, vao: true }); kt('xem được cả khi link tắt, không đổi trạng thái', [r.so, r.thu, r.can_ma, await tt()], [200, true, false, 'xem']);
kt('không thả tim, không gửi được', [(await goi('tim', { ma: MA, ve: thu, id: I('a2'), chon: true })).ma, (await goi('gui', { ma: MA, ve: thu })).ma, (await goi('ghi', { ma: MA, ve: thu, id: I('a1'), chu: '' })).ma], ['XEM_THU', 'XEM_THU', 'XEM_THU']);
kt('tắt link thì khách bị chặn mọi đường', [(await goi('mo', { ma: MA })).ma, (await goi('mo', { ...K, vao: true })).ma, (await goi('link', { ...K, ids: [I('a1')], kieu: 'n' })).ma, (await goi('tim', { ...K, id: I('a1'), chon: false })).ma, (await goi('gui', K)).ma], Array(5).fill('LINK_DONG'));
await cot('bat_link', true); await cot('trang_thai', 'chon'); await cot('het_han', '2020-01-01'); kt('hết hạn', [(await goi('mo', { ma: MA })).ma, (await goi('link', { ...K, ids: [I('a1')], kieu: 'n' })).ma], ['HET_HAN', 'HET_HAN']); await cot('het_han', null);

console.log('Gửi và nhận ảnh');
kt('gửi', [(await goi('gui', { ...K, loi_nhan: 'Giữ da tự nhiên' })).so, await tt()], [200, 'xong']);
kt('gửi rồi thì khoá', [(await goi('tim', { ...K, id: I('a1'), chon: false })).ma, (await goi('ghi', { ...K, id: I('a1'), chu: 'x' })).ma, (await goi('gui', K)).ma], ['DA_KHOA', 'DA_KHOA', 'DA_KHOA']);
r = await goi('mo', { ...K, vao: true }); kt('vẫn xem lại được', [r.tt, r.chon.length, r.loi_nhan, r.tep.some(x => x[0] === I('h1'))], ['xong', 2, 'Giữ da tự nhiên', false]);
await db.query(`select lm_album_doi_tt($1, 'sg', 'Hậu kỳ')`, [al]); r = await goi('mo', { ...K, vao: true });
kt('sẵn sàng bàn giao thì thấy ảnh đã chỉnh', [r.tm.filter(x => x[3]).map(x => x[2]).sort(), r.tep.some(x => x[0] === I('h1')), r.so_anh], [['Hậu kỳ', 'Set 1'], true, 3]);
kt('tải ảnh đã chỉnh', Object.keys((await goi('link', { ...K, ids: [I('h1')], kieu: 'g' })).links), [I('h1')]);
await cot('ma_mo', '9999'); kt('đổi mã thì vé cũ hết dùng', [(await goi('mo', { ...K, vao: true }, '3.3.3.3')).ma, (await goi('mo', { ma: MA, ma_mo: '9999', vao: true }, '3.3.3.3')).so], ['CAN_MA', 200]);
await db.query('update lm_drive_files set da_xoa = true where id = $1', [I('al')]); kt('thư mục đã bỏ thùng rác', (await goi('mo', { ma: MA })).ma, 'KHONG_CO');
console.log(hong ? hong + ' HỎNG' : 'Tất cả đạt'); process.exit(hong ? 1 : 0);
