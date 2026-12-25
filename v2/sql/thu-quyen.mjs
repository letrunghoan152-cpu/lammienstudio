/* Thử chặn quyền trên Postgres thật chạy trong máy (PGlite), không đụng Supabase.
   Chạy: npm i @electric-sql/pglite ở một thư mục tạm, rồi
         node thu-quyen.mjs <đường dẫn tới thư mục v2> */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const V2 = process.argv[2] || new URL('..', import.meta.url).pathname, doc = f => readFileSync(V2 + '/sql/' + f, 'utf8'), db = new PGlite();
const U = n => `00000000-0000-0000-0000-0000000000${String(n).padStart(2, '0')}`;
await db.exec(`create role anon; create role authenticated; create role service_role; create publication supabase_realtime;
  create schema auth; create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('thu.uid', true), '')::uuid $$;
  create schema storage; create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (bucket_id text, name text, owner_id text); alter table storage.objects enable row level security;
  grant usage on schema public, auth, storage to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant execute on functions to anon, authenticated;
  create table lm_album (id int, ma text); create table lm_drive_files (id text); insert into lm_album values (1, 'x'); insert into lm_drive_files values ('f');
  alter table lm_album enable row level security; alter table lm_drive_files enable row level security;`);
await db.exec(`grant all on storage.objects to anon, authenticated`);
for (const f of ['lm-v2-schema.sql', 'lm-quyen.sql', 'lm-quyen-khoa.sql', 'lm-v2-schema.sql', 'lm-quyen.sql', 'lm-quyen-khoa.sql']) await db.exec(doc(f));

/* ---------- dữ liệu mẫu ---------- */
const html = readFileSync(V2 + '/index.html', 'utf8'), tinh = html.slice(html.indexOf('/* ===== CALC START ===== */'), html.indexOf('/* ===== CALC END ===== */'));
const app = new Function(tinh + ';return {VAITRO_MAC_DINH, mergeCfg, snapBanGia, computePayroll, MOI_QUYEN}')();
const ns = (id, name, roles, o = {}) => ({ id, name, roles, base: 0, unpaid: false, active: true, phone: '09' + id, bank: 'VCB', acc: 'TK-' + id, qrId: '', note: 'riêng ' + id, ...o });
const cfg = { goal: 5e8, coef: { outfit: 0.25, concept: 0.5, combo: 0.5 }, loaiJob: ['Gia đình'], studio: { ten: 'Lam Miên', logo: 'logoStudio12' }, base: { 'Chi Sale': 7e6 }, rates: { photo: 1 },
  packages: [{ id: 'canhan', name: 'Cá nhân', hs: 1, price: 2950000, soAnh: 10 }, { id: 'couple', name: 'Couple', hs: 1.5, price: 3500000 }],
  roles: [{ id: 'photo', name: 'Photo', basis: 'cong', rate: 250000, unit: 'công', defQty: '' }, { id: 'makeup', name: 'Makeup', basis: 'qty', rate: 300000, unit: 'người', defQty: 1 },
    { id: 'retouch', name: 'Retouch', basis: 'qty', rate: 15000, unit: 'ảnh', defQty: 10 }, { id: 'sale', name: 'Sale', basis: 'percent', rate: 5, unit: '%', defQty: '', firstOnly: true }],
  chiCats: [{ id: 'ads', name: 'Quảng cáo', group: 'vh', budget: 1e7 }],
  staff: [ns('sale', 'Chi Sale', ['sale'], { base: 7e6, qrId: 'qrChiSale123' }), ns('photo', 'Anh Photo', ['photo', 'retouch']), ns('mk', 'Mai Makeup', ['makeup'], { base: 1e6 }), ns('tay', 'Người Mới', []),
    ns('kt', 'Kế Toán', ['ketoan']), ns('dp', 'Điều Phối', ['dieuphoi']), ns('xem', 'Chỉ Xem', ['sale']), ns('khoa', 'Bị Khoá', ['sale'])] };
const buoi = (o = {}) => { const b = { ma: 'LM-261201-01', customer: 'Khách A', khachId: 'kA', date: '2026-12-20', month: '2026-12', time: '09:00', phut: 120, pkg: 'canhan', pkg2: '', outfits: 0, concepts: 0, price: 2950000, fee: 100000,
  pay: 'multi', pays: [{ amount: 1e6, date: '2026-12-01', anh: 'bienLai00001' }], giaNiemYet: 2950000, note: 'ghi chú', nguon: 'FrameVis', status: 'done', trangThai: 'datcoc', createdAt: '2026-12-01T00:00:00Z', assign: {}, ...o };
  b.banGia = app.snapBanGia(app.mergeCfg(cfg), b); return b; };
const nguoi = (name, o = {}) => ({ name, qty: null, extra: 0, xnote: '', ...o });
const dat = async (col, id, data) => db.query('insert into lm_docs (col, id, data) values ($1, $2, $3) on conflict (col, id) do update set data = excluded.data', [col, id, data]);
const VAI = { chu: 1, sale: 2, photo: 3, mk: 4, tay: 5, kt: 6, dp: 7, xem: 8, khoa: 9 };
const nap = async (vaiTro) => {
  await db.exec('reset role; delete from lm_docs; delete from lm_nhip; delete from storage.objects;');
  await dat('cfg', 'settings', vaiTro ? { ...cfg, vaiTro } : cfg);
  await dat('bookings', 'b1', buoi({ assign: { photo: [nguoi('Anh Photo', { extra: 50000, xnote: 'xa' })], makeup: [nguoi('Mai Makeup', { extra: 70000 }), { name: 'Hoa ngoài', ngoai: true, thue: 900000 }], sale: [nguoi('Chi Sale')] } }));
  await dat('bookings', 'b2', buoi({ ma: 'LM-261201-02', customer: 'Khách B', khachId: 'kB', assign: { makeup: [nguoi('Mai Makeup')] }, trangThai: 'chupxong' }));
  await dat('bookings', 'b3', buoi({ ma: 'LM-261001-01', date: '2026-10-05', month: '2026-10', assign: { photo: [nguoi('Anh Photo')] }, trangThai: 'giaoanh' }));
  await dat('khach', 'kA', { ten: 'Khách A', phone: '0901', ghiChu: 'khó tính' }); await dat('khach', 'kB', { ten: 'Khách B', phone: '' });
  await dat('locks', '2026-10', { locked: true, cfg: app.mergeCfg(cfg) });
  await dat('adjust', 'a1', { month: '2026-12', person: 'Anh Photo', type: 'bonus', amount: 2e5 }); await dat('adjust', 'a2', { month: '2026-12', person: 'Mai Makeup', type: 'deduct', amount: 1e5 });
  await dat('ledger', 'l1', { amount: 5e6 }); await dat('bal', '2026-12', { balance: 9e7 }); await dat('thietbi', 't1', { ten: 'Máy' }); await dat('phieu', 'p1', { sdt: '09' }); await dat('nhatky', 'n1', { ai: 'Chủ studio' });
  await dat('ungchi', 'u1', { nguoi: 'Anh Photo', trangThai: 'cho', amount: 5e4, month: '2026-12', anh: 'hoaDonPhoto1' }); await dat('ungchi', 'u2', { nguoi: 'Mai Makeup', trangThai: 'duyet', amount: 5e4, month: '2026-12' });
  for (const [n, c] of [['bienLai00001', 1], ['hoaDonPhoto1', 3], ['logoStudio12', 1], ['qrChiSale123', 1], ['anhMoiCuaSale', 2]]) await db.query('insert into storage.objects values ($1, $2, $3)', ['lm-assets', n, U(c)]);
};
for (const [v, n] of Object.entries(VAI)) { await db.query('insert into auth.users values ($1, $2)', [U(n), v]);
  await db.query('insert into lm_members (uid, email, is_owner, can_write, staff_id, khoa) values ($1, $2, $3, $4, $5, $6)', [U(n), v, v === 'chu', v !== 'xem', v === 'chu' ? null : v, v === 'khoa']); }
await db.query('insert into auth.users values ($1, $2)', [U(50), 'nguoi-ngoai']); VAI.ngoai = 50;

/* ---------- công cụ ---------- */
let hong = 0, dat_ = 0; const sx = o => Array.isArray(o) ? o.map(sx) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, sx(o[k])])) : o;
const kt = (t, a, b) => { const ok = JSON.stringify(sx(a)) === JSON.stringify(sx(b)); ok ? dat_++ : hong++; if (!ok || process.env.HET) console.log(ok ? '  đạt ' : '  HỎNG', t, ok ? '' : '\n     được  ' + JSON.stringify(a) + '\n     cần   ' + JSON.stringify(b)); };
const la = async (vai, q, p) => { await db.exec(`reset role; select set_config('thu.uid', '${vai ? U(VAI[vai]) : ''}', false); set role ${vai ? 'authenticated' : 'anon'};`);
  try { return (await db.query(q, p)).rows; } catch (e) { return { loi: e.message, ma: e.code }; } finally { await db.exec('reset role'); } };
const xem = async v => { const r = await la(v, 'select * from lm_xem()'); if (r.loi) return r; const o = {}; r.forEach(x => (o[x.col] ??= {})[x.id] = x.data); return o; };
const ghi = async (v, col, id, sua, bo = []) => { const r = await la(v, 'select lm_ghi($1, $2, $3, $4) r', [col, id, sua, bo]); return r.loi ? r.loi : r[0].r; };
const xoa = async (v, col, id) => { const r = await la(v, 'select lm_xoa($1, $2)', [col, id]); return r.loi || 'xong'; };
const kho = async (col, id) => (await db.query('select data from lm_docs where col = $1 and id = $2', [col, id])).rows[0]?.data;
const ma = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Object.keys(v).length]));

/* ---------- khớp với app ---------- */
await nap();
kt('bộ quyền mặc định giống app', Object.fromEntries((await db.query('select lm_quyen_mac() r')).rows[0].r.map(v => [v.id, v.quyen])), Object.fromEntries(app.VAITRO_MAC_DINH.map(v => [v.id, v.quyen])));
for (const p of ['canhan', 'couple']) { const a = (await db.query('select lm_ban_gia($1) r', [p])).rows[0].r, b = app.snapBanGia(app.mergeCfg(cfg), { pkg: p }); delete a.luc; delete b.luc; kt('bản giá giống app: ' + p, a, b); }

/* ---------- đọc thẳng bảng ---------- */
for (const v of ['sale', 'photo', 'xem', 'khoa', 'ngoai']) kt('đọc thẳng kho: ' + v, [(await la(v, 'select * from lm_docs')).length, (await la(v, 'select * from lm_album')).length, (await la(v, 'select * from lm_drive_files')).length], [0, 0, 0]);
kt('chủ đọc thẳng đủ', [(await la('chu', 'select * from lm_docs')).length, (await la('chu', 'select * from lm_album')).length], [16, 1]);
kt('chưa đăng nhập', [(await la(null, 'select * from lm_docs')).ma, (await la(null, 'select * from lm_xem()')).ma, (await la(null, 'select * from lm_nhip')).ma], Array(3).fill('42501'));
kt('nhân sự ghi thẳng kho', [(await la('sale', `insert into lm_docs values ('ledger', 'x', '{}')`)).ma, (await la('sale', `update lm_docs set data = '{}' returning id`)).length, (await la('sale', `delete from lm_docs returning id`)).length, (await la('sale', 'truncate lm_docs')).ma], ['42501', 0, 0, '42501']);
kt('tự nâng quyền', [(await la('sale', `update lm_members set is_owner = true returning uid`)).length, (await la('sale', `select * from lm_members`)).length], [0, 1]);
kt('không gọi được hàm bên trong', await Promise.all([1]).then(async () => [(await la('sale', 'select lm_toi()')).ma, (await la('sale', `select lm_che_cfg('{"q":{"luong.xem.tatca":true}}', '{}')`)).ma, (await la('sale', `select lm_ma_moi('x')`)).ma]), Array(3).fill('42501'));
kt('khoá và người ngoài không thấy gì', [await xem('khoa'), await xem('ngoai')], [{}, {}]);

/* ---------- từng vai đọc được gì ---------- */
const c = await xem('chu'), s = await xem('sale'), p = await xem('photo'), m = await xem('mk'), t = await xem('tay');
kt('chủ thấy hết', c.cfg.settings, cfg);
kt('sale: số tài liệu', ma(s), { bookings: 3, cfg: 1, khach: 2, locks: 1 });
kt('sale: thấy tiền khách, số điện thoại', [s.bookings.b1.price, s.bookings.b1.pays.length, s.khach.kA.phone], [2950000, 1, '0901']);
kt('sale: người khác chỉ còn tên', s.bookings.b1.assign, { photo: [{ name: 'Anh Photo' }], makeup: [{ name: 'Mai Makeup' }, { name: 'Hoa ngoài', ngoai: true }], sale: [nguoi('Chi Sale')] });
kt('sale: đơn giá chỉ của mình', [Object.keys(s.bookings.b1.banGia.rates), Object.keys(s.bookings.b2.banGia.rates), s.cfg.settings.roles.map(r => r.rate)], [['sale'], [], [0, 0, 0, 5]]);
kt('sale: cài đặt đã che', [s.cfg.settings.staff[1], 'goal' in s.cfg.settings, 'base' in s.cfg.settings, 'rates' in s.cfg.settings, s.cfg.settings.chiCats[0]], [{ id: 'photo', name: 'Anh Photo', roles: ['photo', 'retouch'], active: true }, false, false, false, { id: 'ads', name: 'Quảng cáo', group: 'vh' }]);
kt('sale: thông tin của mình đủ', [s.cfg.settings.staff[0].base, s.cfg.settings.staff[0].acc], [7e6, 'TK-sale']);
kt('bản chốt tháng cũng che', [s.locks['2026-10'].locked, s.locks['2026-10'].cfg.staff[2].base, s.locks['2026-10'].cfg.base, s.locks['2026-10'].cfg.staff[0].base], [true, undefined, undefined, 7e6]);
kt('photo: số tài liệu', ma(p), { bookings: 2, cfg: 1, locks: 1, adjust: 1, ungchi: 1 });
kt('photo: không thấy tiền khách', ['price', 'fee', 'pay', 'pays', 'giaNiemYet'].filter(k => k in p.bookings.b1), []);
kt('photo: thưởng của mình, phiếu của mình', [p.adjust.a1.amount, Object.keys(p.ungchi)], [2e5, ['u1']]);
kt('photo: đơn giá hai vai của mình', p.cfg.settings.roles.map(r => r.rate), [250000, 0, 15000, 0]);
kt('makeup: phiếu, thưởng phạt của mình', [Object.keys(m.bookings), Object.keys(m.adjust), Object.keys(m.ungchi)], [['b1', 'b2'], ['a2'], ['u2']]);
kt('chưa có vai: chỉ cài đặt chung', [ma(t), t.cfg.settings.roles.map(r => r.rate)], [{ cfg: 1, locks: 1 }, [0, 0, 0, 0]]);
{ const chuoi = JSON.stringify([s, p, m, t]); kt('không lọt lương, số tài khoản, thu chi', ['TK-kt', 'TK-dp', 'riêng', '900000', '90000000', 'Máy'].filter(x => chuoi.includes(x)), []);
  kt('photo không lọt số điện thoại, số tài khoản người khác', ['0901', 'TK-sale', 'TK-mk', '2950000,"rates'].filter(x => JSON.stringify(p).includes(x)), []); }
/* lương tính trên máy nhân sự phải bằng lương tính trên máy chủ studio */
{ const luong = (o, ten, th) => { const g = app.mergeCfg(o.cfg.settings), r = app.computePayroll(g, Object.values(o.bookings || {}).filter(b => b.month === th).map(b => ({ ...b, trangThai: 'giaoanh' })), Object.values(o.adjust || {})).list.find(x => x.name === ten); return r && [r.workTotal, r.base, r.adjTotal, r.total]; };
  for (const [o, ten] of [[s, 'Chi Sale'], [p, 'Anh Photo'], [m, 'Mai Makeup']]) { kt('lương của ' + ten + ' giống bên chủ', luong(o, ten, '2026-12'), luong(c, ten, '2026-12')); } }

/* ---------- ghi ---------- */
const moi = { ...buoi({ ma: 'LM-000000-99', customer: 'Khách C', price: 3e6 }), trangThai: 'giaoanh', assign: { photo: [nguoi('Anh Photo')] }, banGia: { rates: { sale: { rate: 99, basis: 'percent' } } }, nguoiTao: 'Chủ studio', la: 1 };
{ const r = await ghi('sale', 'bookings', 'moi1', moi), k = await kho('bookings', 'moi1');
  kt('sale tạo đơn: máy chủ tự điền phần quan trọng', [k.trangThai, k.nguoiTao, k.assign, k.banGia.rates.sale.rate, k.banGia.rates.photo.rate, /^LM-\d{6}-01$/.test(k.ma), 'la' in k, k.price, r.banGia.rates.photo], ['datcoc', 'Chi Sale', { sale: [{ name: 'Chi Sale', extra: 0, xnote: '' }] }, 5, 250000, true, false, 3e6, undefined]);
  await ghi('sale', 'bookings', 'moi2', { ...moi, ma: k.ma }); kt('trùng mã thì lấy số kế tiếp', (await kho('bookings', 'moi2')).ma, k.ma.replace(/01$/, '02')); }
kt('photo tạo đơn', await ghi('photo', 'bookings', 'moi3', moi), 'Vai trò của bạn chưa được bật quyền tạo buổi chụp.');
{ const truoc = await kho('bookings', 'b1'); await ghi('sale', 'bookings', 'b1', { note: 'mới', price: 3e6 }); const sau = await kho('bookings', 'b1');
  kt('sale sửa buổi: tiền công người khác còn nguyên', [sau.note, sau.price, sau.assign, sau.banGia], ['mới', 3e6, truoc.assign, truoc.banGia]);
  await ghi('sale', 'bookings', 'b1', { customer: 'K' }, ['nguon', 'banGia', 'assign', 'ma', 'note']); const s2 = await kho('bookings', 'b1'); kt('không bỏ được mục máy chủ giữ', [s2.nguon, !!s2.banGia, !!s2.assign.photo, s2.ma, 'note' in s2], ['FrameVis', true, true, 'LM-261201-01', false]); }
kt('sale phân công', await ghi('sale', 'bookings', 'b1', { assign: {} }), 'Vai trò của bạn không được phân công nhân sự.');
kt('sale đổi trạng thái', await ghi('sale', 'bookings', 'b1', { trangThai: 'chupxong' }), 'Vai trò của bạn không được đổi trạng thái buổi chụp này.');
kt('sale gửi lại trạng thái cũ thì thôi', (await ghi('sale', 'bookings', 'b1', { trangThai: 'datcoc', note: 'x' })).note, 'x');
kt('sale xoá buổi', await xoa('sale', 'bookings', 'b1'), 'Chỉ chủ studio xoá được mục này.');
kt('tháng đã chốt', [await ghi('sale', 'bookings', 'b3', { note: 'x' }), await ghi('sale', 'bookings', 'b1', { date: '2026-10-09' }), await ghi('sale', 'bookings', 'moi4', { ...moi, date: '2026-10-09' })], Array(3).fill('Tháng này đã chốt lương, chỉ chủ studio sửa được.'));
kt('dời ngày thì tháng theo ngày', (await ghi('sale', 'bookings', 'b1', { date: '2027-01-02', month: '2020-01' })).month, '2027-01');
kt('photo sửa buổi của mình, buổi không thấy', [await ghi('photo', 'bookings', 'b1', { note: 'x' }), await ghi('photo', 'bookings', 'b2', { note: 'x' })], ['Vai trò của bạn chưa được bật quyền sửa buổi chụp.', 'Vai trò của bạn không xem được mục này nên không sửa được.']);
for (const col of ['ledger', 'bal', 'thietbi', 'phieu', 'locks', 'linh-tinh']) kt('sale ghi ' + col, /Chỉ chủ studio|không xem được/.test(await ghi('sale', col, 'z', { locked: true })), true);
kt('sale sửa cài đặt', [await ghi('sale', 'cfg', 'settings', { staff: [] }), await ghi('sale', 'cfg', 'settings', { loaiJob: ['A'], roles: [] }), await ghi('sale', 'cfg', 'settings', {}, ['staff'])], Array(3).fill('Chỉ chủ studio sửa được cài đặt.'));
{ await ghi('sale', 'cfg', 'settings', { loaiJob: ['A', 'B'] }, ['staff']); const k = await kho('cfg', 'settings'); kt('sale sửa mẫu tên buổi: phần khác còn nguyên', k, { ...cfg, loaiJob: ['A', 'B'] }); }
kt('photo sửa mẫu tên buổi', await ghi('photo', 'cfg', 'settings', { loaiJob: [] }), 'Chỉ chủ studio sửa được cài đặt.');
kt('sale sửa khách, photo thì không', [(await ghi('sale', 'khach', 'kA', { phone: '0999' })).phone, await ghi('photo', 'khach', 'kA', { phone: '1' }), await xoa('sale', 'khach', 'kA')], ['0999', 'Vai trò của bạn không xem được mục này nên không sửa được.', 'Chỉ chủ studio xoá được mục này.']);
{ await ghi('photo', 'ungchi', 'u9', { nguoi: 'Mai Makeup', trangThai: 'duyet', date: '2026-12-24', month: '2020-01', amount: 1e5, note: 'taxi', nguon: 'tui' }); const k = await kho('ungchi', 'u9'); kt('phiếu ứng đứng tên mình, chờ duyệt', [k.nguoi, k.trangThai, k.month, k.daHoan], ['Anh Photo', 'cho', '2026-12', false]); }
kt('phiếu ứng: tự duyệt, bỏ của người khác, bỏ đã duyệt, bỏ của mình', [await ghi('photo', 'ungchi', 'u1', { trangThai: 'duyet' }), await xoa('photo', 'ungchi', 'u2'), await xoa('mk', 'ungchi', 'u2'), await xoa('photo', 'ungchi', 'u1'), await kho('ungchi', 'u1')],
  ['Phiếu đã gửi thì không sửa được. Bỏ phiếu rồi gửi lại.', 'Chỉ bỏ được phiếu của mình khi còn chờ duyệt.', 'Chỉ bỏ được phiếu của mình khi còn chờ duyệt.', 'xong', undefined]);
{ await ghi('photo', 'nhatky', 'n9', { ai: 'Chủ studio', luc: '2000', loai: 'khach', tomTat: 'x' }); const k = await kho('nhatky', 'n9'); kt('nhật ký đứng tên mình, không sửa không xoá được', [k.ai, k.luc > '2026', await ghi('photo', 'nhatky', 'n1', { tomTat: '' }), await xoa('photo', 'nhatky', 'n1')], ['Anh Photo', true, 'Nhật ký không sửa được.', 'Chỉ chủ studio xoá được mục này.']); }
kt('tự ghi thưởng', await ghi('photo', 'adjust', 'a9', { person: 'Anh Photo', amount: 1e7 }), 'Vai trò của bạn không được ghi thưởng, phạt, tạm ứng.');
kt('chỉ xem, bị khoá, người ngoài', [await ghi('xem', 'bookings', 'b1', { note: '' }), await ghi('khoa', 'bookings', 'b1', { note: '' }), await ghi('ngoai', 'bookings', 'b1', { note: '' }), await xoa('ngoai', 'bookings', 'b1')], Array(4).fill('Tài khoản này không có quyền ghi.'));
kt('mã lạ', await ghi('sale', 'bookings', '../x', moi), 'Dữ liệu gửi lên không hợp lệ.');

/* ---------- vai trò tự đặt ---------- */
const bo = (...k) => Object.fromEntries(k.map(x => [x, true]));
await nap([...app.VAITRO_MAC_DINH.map(v => ({ ...v, quyen: v.id === 'makeup' ? { 'lich.xem.cuaminh': true } : v.id === 'sale' ? bo('lich.xem.cuaminh', 'lich.tao', 'lich.sua', 'luong.xem.cuaminh') : v.quyen })), { id: 'ketoan', ten: 'Kế toán', quyen: bo('lich.xem.tatca', 'luong.xem.tatca', 'luong.dieuchinh') },
  { id: 'dieuphoi', ten: 'Điều phối', quyen: bo('lich.xem.tatca', 'lich.sua', 'lich.phancong', 'duyet.chupxong') }]);
{ const k = await xem('kt'), d = await xem('dp'), mm = await xem('mk'), ss = await xem('sale');
  kt('kế toán: lương mọi người, không số điện thoại', [k.cfg.settings.staff[0].base, k.cfg.settings.staff[0].phone, k.bookings.b1.assign.makeup[0].extra, k.cfg.settings.roles[0].rate, Object.keys(k.adjust), 'khach' in k, 'ledger' in k, 'price' in k.bookings.b1, 'price' in k.bookings.b2, 'pays' in k.bookings.b1], [7e6, undefined, 70000, 250000, ['a1', 'a2'], false, false, true, false, false]);
  kt('kế toán tính ra đúng tổng lương', app.computePayroll(app.mergeCfg(k.cfg.settings), Object.values(k.bookings), Object.values(k.adjust)).grand, app.computePayroll(app.mergeCfg(cfg), Object.values((await xem('chu')).bookings), Object.values((await xem('chu')).adjust)).grand);
  kt('kế toán ghi và bỏ thưởng phạt', [(await ghi('kt', 'adjust', 'a5', { month: '2026-12', person: 'Mai Makeup', type: 'bonus', amount: 1 })).person, await xoa('kt', 'adjust', 'a5')], ['Mai Makeup', 'xong']);
  kt('điều phối: thấy đủ dòng phân công, không thấy đơn giá', [d.bookings.b1.assign.makeup[1].thue, d.bookings.b1.banGia.rates, d.khach.kA], [900000, {}, { ten: 'Khách A' }]);
  kt('makeup tắt xem lương: không thấy cả của mình', [mm.bookings.b1.assign.makeup[0], mm.cfg.settings.staff[2].base, mm.cfg.settings.roles[1].rate, 'adjust' in mm], [{ name: 'Mai Makeup' }, undefined, 0, false]);
  kt('sale không xem công nợ: còn giá vì lương tính theo %', [ss.bookings.b1.price, 'pays' in ss.bookings.b1, ss.khach.kA], [2950000, false, { ten: 'Khách A' }]); }
kt('điều phối phân công', (await ghi('dp', 'bookings', 'b2', { assign: { photo: [nguoi('Anh Photo', { extra: 1 })] } })).assign.photo[0].extra, 1);
kt('điều phối bấm Chụp xong, không bấm được Giao ảnh', [(await ghi('dp', 'bookings', 'b1', { trangThai: 'chupxong', chupXongLuc: 'giả' })).trangThai, (await kho('bookings', 'b1')).chupXongLuc > '2026', await ghi('dp', 'bookings', 'b1', { trangThai: 'giaoanh' }), await ghi('dp', 'bookings', 'b1', { trangThai: 'huy' })], ['chupxong', true, ...Array(2).fill('Vai trò của bạn không được đổi trạng thái buổi chụp này.')]);
{ const r = await ghi('dp', 'bookings', 'b1', { pkg: 'couple', price: 0, fee: 0 }), k = await kho('bookings', 'b1'); kt('không thấy tiền thì sửa gói không làm mất giá', [r.pkg, k.price, k.fee, k.pays.length], ['couple', 2950000, 100000, 1]);
  kt('không thấy tiền mà gõ giá thì báo', await ghi('dp', 'bookings', 'b1', { price: 1 }), 'Vai trò của bạn không xem được tiền của khách nên không sửa được phần này.'); }
{ await ghi('sale', 'khach', 'kB', { phone: '0777' }); kt('sale không có danh mục khách: thêm số khi còn trống, không đè số cũ', [(await kho('khach', 'kB')).phone, await ghi('sale', 'khach', 'kA', { phone: '1' }), (await ghi('sale', 'khach', 'kC', { ten: 'Khách C', phone: '' })).ten], ['0777', 'Khách này đã có số điện thoại trong danh mục.', 'Khách C']); }

/* ---------- ảnh, báo thay đổi ---------- */
await nap(); const anh = async v => (await la(v, 'select name from storage.objects')).map(x => x.name).sort();
kt('ảnh: chủ, sale, photo, người ngoài', [(await anh('chu')).length, await anh('sale'), await anh('photo'), await anh('ngoai'), await anh('khoa')], [5, ['anhMoiCuaSale', 'bienLai00001', 'logoStudio12', 'qrChiSale123'], ['hoaDonPhoto1', 'logoStudio12'], [], []]);
kt('ảnh: chưa đăng nhập thì không thấy gì, không báo lỗi lạ', await la(null, 'select name from storage.objects'), []);
kt('ảnh: tải lên, xoá', [(await la('photo', `insert into storage.objects values ('lm-assets', 'moi', '${U(3)}')`)).loi, (await la('xem', `insert into storage.objects values ('lm-assets', 'moi2', '${U(8)}')`)).ma, (await la('photo', `delete from storage.objects where name in ('logoStudio12', 'moi') returning name`)).map(x => x.name)], [undefined, '42501', ['moi']]);
{ await ghi('sale', 'bookings', 'b2', { note: 'nhịp' }); const r = await la('photo', 'select col, id from lm_nhip order by col'); kt('báo thay đổi: chỉ mã, không có nội dung', [r.find(x => x.col === 'bookings').id, r.map(x => x.col)], ['b2', ['adjust', 'bookings', 'cfg', 'khach', 'locks', 'ungchi']]);
  kt('nhịp: nhân sự không sửa được, người ngoài không thấy', [(await la('sale', `update lm_nhip set id = 'x'`)).ma, (await la('ngoai', 'select * from lm_nhip')).length], ['42501', 0]); }
kt('chủ ghi thẳng như cũ', (await la('chu', `insert into lm_docs (col, id, data) values ('ledger', 'moi', '{"a":1}') on conflict (col, id) do update set data = excluded.data returning id`))[0].id, 'moi');

/* ---------- tốc độ với kho lớn gấp mười ---------- */
await db.exec(`insert into lm_docs (col, id, data) select 'bookings', 'to' || n, d.data || jsonb_build_object('ma', 'LM-250101-' || n) from generate_series(1, 2000) n, lm_docs d where d.col = 'bookings' and d.id = 'b1'`);
for (const v of ['sale', 'photo']) { const a = performance.now(); const n = (await la(v, `select * from lm_xem() limit 1000`)).length; console.log(`  ${v}: ${n} dòng, ${Math.round(performance.now() - a)} ms trên 2.000 buổi`); }
{ const a = performance.now(); await la('photo', `select lm_tep_thay('hoaDonPhoto1')`); console.log(`  mở một ảnh: ${Math.round(performance.now() - a)} ms`); }
console.log(hong ? hong + ' HỎNG, ' + dat_ + ' đạt' : 'Tất cả đạt: ' + dat_); process.exit(hong ? 1 : 0);
