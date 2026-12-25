/* Thử quyền xem và sửa kho ảnh, trên Postgres chạy trong máy. Không đụng Supabase.
   Chạy: node thu-quyen-anh.mjs <đường dẫn v2> <đường dẫn dong-bo-drive> */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const V2 = process.argv[2] || new URL('..', import.meta.url).pathname, DB = process.argv[3] || V2 + '/../dong-bo-drive', db = new PGlite();
const U = n => `00000000-0000-0000-0000-0000000000${String(n).padStart(2, '0')}`;
await db.exec(`create role anon; create role authenticated; create role service_role; create publication supabase_realtime;
  create schema auth; create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('thu.uid', true), '')::uuid $$;
  create schema storage; create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (bucket_id text, name text, owner_id text); alter table storage.objects enable row level security;
  grant usage on schema public, auth, storage to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant execute on functions to anon, authenticated;
  grant all on storage.objects to authenticated;`);
for (const f of [V2 + '/sql/lm-v2-schema.sql', V2 + '/sql/lm-quyen.sql', V2 + '/sql/lm-quyen-khoa.sql', DB + '/sql/lm-drive.sql', DB + '/sql/lm-album.sql',
                 DB + '/sql/lm-drive.sql', DB + '/sql/lm-album.sql'])   // chạy hai lượt: phải không lỗi
  await db.exec(readFileSync(f, 'utf8'));

/* ---------- kho ảnh mẫu ----------
   Kho 2026 ▸ Tháng 12 ▸ (Khách A ▸ Set 1, Hậu kỳ) và (Khách B ▸ Set 1); một thư mục ngoài album */
const TM = [['kho', null, 'Kho 2026'], ['t12', 'kho', 'Tháng 12'], ['alA', 't12', 'Khách A'], ['s1A', 'alA', 'Set 1'], ['hkA', 'alA', 'Hậu kỳ'],
  ['alB', 't12', 'Khách B'], ['s1B', 'alB', 'Set 1'], ['rieng', 't12', 'Việc riêng của chủ']];
const TEP = [['a1', 's1A'], ['a2', 's1A'], ['h1', 'hkA'], ['b1', 's1B'], ['r1', 'rieng']];
await db.exec(`insert into lm_drive_tt (id, goc, goc_sua) values (1, 'kho', 'kho') on conflict (id) do update set goc = 'kho', goc_sua = 'kho'`);
for (const [id, cha, ten] of TM) await db.query(`insert into lm_drive_files (id, cha, ten, loai) values ($1, $2, $3, 'thu_muc')`, [id, cha, ten]);
for (const [id, cha] of TEP) await db.query(`insert into lm_drive_files (id, cha, ten, loai, kich_thuoc) values ($1, $2, $1 || '.jpg', 'anh', 9000000)`, [id, cha]);

const ns = (id, name, roles) => ({ id, name, roles, base: 0, unpaid: false, active: true, phone: '', bank: '', acc: '', qrId: '', note: '' });
const cfg = { coef: { outfit: 0.25, concept: 0.5, combo: 0.5 }, packages: [{ id: 'canhan', name: 'Cá nhân', hs: 1, price: 2950000, soAnh: 10 }],
  roles: [{ id: 'photo', name: 'Photo', basis: 'cong', rate: 250000, unit: 'công', defQty: '' }, { id: 'retouch', name: 'Retouch', basis: 'qty', rate: 15000, unit: 'ảnh', defQty: 10 },
    { id: 'sale', name: 'Sale', basis: 'percent', rate: 5, unit: '%', defQty: '', firstOnly: true }],
  staff: [ns('sale', 'Chi Sale', ['sale']), ns('photo', 'Anh Photo', ['photo']), ns('rt', 'Bảo Hậu Kỳ', ['retouch']), ns('rt2', 'Hậu Kỳ Khác', ['retouch']), ns('mk', 'Người Mới', []), ns('mk2', 'Mai Makeup', ['makeup'])] };
const buoi = (kh, ai) => ({ customer: kh, date: '2026-12-20', month: '2026-12', pkg: 'canhan', price: 2950000, trangThai: 'giaoanh',
  assign: Object.fromEntries(Object.entries(ai).map(([r, n]) => [r, [{ name: n, extra: 0, xnote: '' }]])) });
await db.query(`insert into lm_docs (col, id, data) values ('cfg', 'settings', $1), ('bookings', 'bkA', $2), ('bookings', 'bkB', $3)`,
  [cfg, buoi('Khách A', { photo: 'Anh Photo', retouch: 'Bảo Hậu Kỳ', sale: 'Chi Sale' }), buoi('Khách B', { photo: 'Ai Đó', retouch: 'Hậu Kỳ Khác', sale: 'Chi Sale' })]);
const alA = (await db.query(`insert into lm_album (thu_muc, thu_muc_hk, booking_id, ma, trang_thai) values ('alA', 'hkA', 'bkA', 'khach-a-1', 'hk') returning id`)).rows[0].id;
const alB = (await db.query(`insert into lm_album (thu_muc, booking_id, ma) values ('alB', 'bkB', 'khach-b-1') returning id`)).rows[0].id;
await db.query(`insert into lm_album_chon (album_id, file_id) values ($1, 'a1')`, [alA]);
await db.query(`insert into lm_album_nhat_ky (album_id, ai, noi_dung) values ($1, 'Chi Sale', 'tạo album')`, [alA]);
await db.query(`insert into lm_album_bao (album_id, den, noi_dung) values ($1, 'hauky', 'Khách chọn xong'), ($2, 'sale', 'Album B')`, [alA, alB]);

const VAI = { chu: 1, sale: 2, photo: 3, rt: 4, rt2: 5, mk: 6, mk2: 7 };
for (const [v, n] of Object.entries(VAI)) { await db.query('insert into auth.users values ($1, $2)', [U(n), v]);
  await db.query('insert into lm_members (uid, email, is_owner, can_write, staff_id) values ($1, $2, $3, true, $4)', [U(n), v, v === 'chu', v === 'chu' ? null : v]); }

let hong = 0, dat = 0;
const kt = (t, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? dat++ : hong++; if (!ok || process.env.HET) console.log(ok ? '  đạt ' : '  HỎNG', t, ok ? '' : '\n     được  ' + JSON.stringify(a) + '\n     cần   ' + JSON.stringify(b)); };
const la = async (vai, q, p) => { await db.exec(`reset role; select set_config('thu.uid', '${vai ? U(VAI[vai]) : ''}', false); set role ${vai ? 'authenticated' : 'anon'};`);
  try { return (await db.query(q, p)).rows; } catch (e) { return { loi: e.message, ma: e.code }; } finally { await db.exec('reset role'); } };
const mot = async (vai, q, p) => { const r = await la(vai, q, p); return r.loi ? r.loi : Object.values(r[0] ?? {})[0]; };
const cay = async vai => { const r = await mot(vai, 'select lm_kho_cay() r'); return typeof r === 'string' ? r : { sua: r.sua, tm: r.tm.map(x => [x[0], x[3]]).sort() }; };
const ds = async vai => { const r = await mot(vai, 'select lm_album_ds() r'); return typeof r === 'string' ? r : { album: r.album.map(a => a.ma).sort(), bao: (r.bao || []).map(b => b.noi_dung).sort() }; };
const tep = async (vai, cha) => { const r = await la(vai, 'select id from lm_drive_files where cha = $1 and loai <> $2 order by id', [cha, 'thu_muc']); return r.loi ? r.loi : r.map(x => x.id); };

/* ---------- xem ---------- */
kt('chủ studio: cả cây, sửa được', await cay('chu'), { sua: 'kho', tm: [['alA', 0], ['alB', 0], ['hkA', 1], ['kho', 0], ['rieng', 1], ['s1A', 2], ['s1B', 1], ['t12', 0]] });
kt('sale (xem tất cả): cả cây, sửa được', await cay('sale'), { sua: 'kho', tm: [['alA', 0], ['alB', 0], ['hkA', 1], ['kho', 0], ['rieng', 1], ['s1A', 2], ['s1B', 1], ['t12', 0]] });
kt('photo: chỉ album buổi mình, thư mục cha không có số', await cay('photo'), { sua: 'kho', tm: [['alA', 0], ['hkA', 1], ['kho', 0], ['s1A', 2], ['t12', 0]] });
kt('hậu kỳ A: chỉ album của mình', await cay('rt'), { sua: 'kho', tm: [['alA', 0], ['hkA', 1], ['kho', 0], ['s1A', 2], ['t12', 0]] });
kt('hậu kỳ B: album B, không thấy A', await cay('rt2'), { sua: 'kho', tm: [['alB', 0], ['kho', 0], ['s1B', 1], ['t12', 0]] });
kt('chưa có vai trò: không vào được kho ảnh', (await cay('mk')).slice(0, 14), 'KHONG_DU_QUYEN');
kt('makeup có quyền xem album của mình, nhưng chưa được phân công buổi nào', await cay('mk2'), { sua: null, tm: [] });
kt('chưa đăng nhập thì không gọi được hàm nào', [(await mot(null, 'select lm_kho_cay()')).slice(0, 17), (await mot(null, 'select lm_album_ds()')).slice(0, 17)], Array(2).fill('permission denied'));
kt('danh sách album: chủ, sale, photo, hậu kỳ B', [await ds('chu'), await ds('sale'), await ds('photo'), await ds('rt2')],
  [{ album: ['khach-a-1', 'khach-b-1'], bao: ['Album B', 'Khách chọn xong'] }, { album: ['khach-a-1', 'khach-b-1'], bao: ['Album B', 'Khách chọn xong'] },
   { album: ['khach-a-1'], bao: ['Khách chọn xong'] }, { album: ['khach-b-1'], bao: ['Album B'] }]);
kt('chưa có vai trò, và makeup chưa có buổi: không thấy album nào', [await ds('mk'), await ds('mk2')], [{ album: [], bao: [] }, { album: [], bao: [] }]);
kt('tệp: photo mở được album mình, không mở được của người khác hay thư mục riêng',
  [await tep('photo', 's1A'), await tep('photo', 's1B'), await tep('photo', 'rieng'), await tep('photo', 'hkA')], [['a1', 'a2'], [], [], ['h1']]);
kt('tệp: sale mở được hết, makeup không mở được gì', [await tep('sale', 'rieng'), await tep('mk2', 's1A'), await tep(null, 's1A')], [['r1'], [], []]);
kt('tìm theo tên: chỉ trong album của mình', await la('photo', `select id from lm_drive_files where loai = 'anh' and ten ilike '%.jpg' order by id`), [{ id: 'a1' }, { id: 'a2' }, { id: 'h1' }]);
kt('ảnh khách chọn, trao đổi: photo thấy của album mình', [(await la('photo', 'select file_id from lm_album_chon')).map(x => x.file_id), (await la('rt2', 'select noi_dung from lm_album_nhat_ky')).length], [['a1'], 0]);

/* ---------- ghi ---------- */
const sua = (vai, cot, gt, id = alA) => mot(vai, `update lm_album set ${cot} = $1 where id = $2 returning ma`, [gt, id]);
kt('sale sửa album', await sua('sale', 'han_tra', '2026-12-31'), 'khach-a-1');
kt('hậu kỳ chỉ đổi được trạng thái và thư mục hậu kỳ', [await sua('rt', 'trang_thai', 'sg'), (await sua('rt', 'han_tra', '2027-01-01')).slice(0, 40)],
  ['khach-a-1', 'Vai trò của bạn chỉ đổi được trạng thái ']);
kt('photo không sửa được album', (await sua('photo', 'trang_thai', 'xem')) ?? 'không đổi dòng nào', 'không đổi dòng nào');
kt('hậu kỳ không đụng được album người khác', (await sua('rt', 'trang_thai', 'xem', alB)) ?? 'không đổi dòng nào', 'không đổi dòng nào');
kt('không ai xoá được album ngoài chủ studio', [(await mot('sale', 'delete from lm_album where id = $1 returning ma', [alB])) ?? 'không xoá', (await mot('chu', 'delete from lm_album where id = $1 returning ma', [alB])) ?? 'không xoá'], ['không xoá', 'khach-b-1']);
await db.query(`insert into lm_album (thu_muc, booking_id, ma) values ('alB', 'bkB', 'khach-b-1')`);
kt('tạo album: sale được, photo không', [await mot('sale', `insert into lm_album (thu_muc, booking_id, ma) values ('s1A', 'bkA2', 'moi-1') returning ma`),
  (await mot('photo', `insert into lm_album (thu_muc, booking_id, ma) values ('s1B', 'bkB2', 'moi-2') returning ma`)).slice(0, 25)], ['moi-1', 'new row violates row-leve']);
await db.exec(`delete from lm_album where ma = 'moi-1'`);
const doiTT = (vai, k, id = alA) => mot(vai, 'select lm_album_doi_tt($1, $2, $3)', [id, k, 'thử']);
kt('đổi trạng thái: sale cả vòng, hậu kỳ chỉ từ Đang hậu kỳ trở đi', [await doiTT('sale', 'chon'), await doiTT('rt', 'hk'), (await doiTT('rt', 'chon')).slice(0, 14), (await doiTT('photo', 'hk')).slice(0, 14), (await doiTT('rt', 'hk', alB)).slice(0, 14)],
  ['chon', 'hk', 'KHONG_DU_QUYEN', 'KHONG_DU_QUYEN', 'KHONG_DU_QUYEN']);
kt('nhắn trong album: thấy album thì nhắn được, không thấy thì không',
  [await mot('rt', `insert into lm_album_nhat_ky (album_id, ai, noi_dung) values ($1, 'Bảo', 'xong rồi') returning noi_dung`, [alA]),
   (await mot('rt2', `insert into lm_album_nhat_ky (album_id, ai, noi_dung) values ($1, 'x', 'y') returning id`, [alA])).slice(0, 25)], ['xong rồi', 'new row violates row-leve']);

/* ---------- sửa trên Drive (worker hỏi lm_kho_sua) ---------- */
const sd = (vai, ids, viec) => mot(vai, 'select lm_kho_sua($1, $2)', [ids, viec || null]);
kt('chủ sửa được mọi chỗ', [await sd('chu', ['r1']), await sd('chu', ['kho'])], [true, true]);
kt('sale có anh.quanly và xem tất cả: sửa được cả kho', [await sd('sale', ['r1']), await sd('sale', ['alB'])], [true, true]);
kt('photo chỉ sửa trong album của mình', [await sd('photo', ['a1']), await sd('photo', ['s1A']), await sd('photo', ['b1']), await sd('photo', ['r1']), await sd('photo', ['a1', 'r1'])], [true, true, false, false, false]);
kt('hậu kỳ chỉ sửa trong thư mục Hậu kỳ', [await sd('rt', ['h1']), await sd('rt', ['hkA']), await sd('rt', ['a1']), await sd('rt', ['alA'])], [true, true, false, false]);
kt('hậu kỳ được tạo thư mục Hậu kỳ lần đầu trong album của mình', [await sd('rt', ['alA'], 'tao'), await sd('rt', ['alB'], 'tao'), await sd('rt2', ['alB'], 'tao')], [true, false, true]);
kt('chưa có vai trò, người chưa đăng nhập, mã rỗng', [await sd('mk', ['a1']), await sd(null, ['a1']), await sd('photo', [])], [false, false, false]);
{ await db.query('update lm_members set can_write = false where email = $1', ['photo']);
  kt('tài khoản chỉ xem: không sửa Drive, không nhắn', [await sd('photo', ['a1']), (await mot('photo', `insert into lm_album_nhat_ky (album_id, ai, noi_dung) values ($1, 'x', 'y') returning id`, [alA])).slice(0, 25)], [false, 'new row violates row-leve']);
  await db.query('update lm_members set can_write = true where email = $1', ['photo']); }
{ await db.query(`update lm_docs set data = jsonb_set(data, '{vaiTro}', $1) where col = 'cfg'`, [JSON.stringify([{ id: 'photo', ten: 'Photo', quyen: { 'anh.xem.tatca': true } }, { id: 'retouch', ten: 'Hậu kỳ', quyen: {} }])]);
  kt('đổi phân quyền: photo thành xem tất cả, hậu kỳ mất quyền ảnh', [(await cay('photo')).tm.length, (await cay('rt')).slice(0, 14), await sd('photo', ['r1'])], [8, 'KHONG_DU_QUYEN', false]);
  await db.query(`update lm_docs set data = data - 'vaiTro' where col = 'cfg'`); }

/* ---------- tốc độ ---------- */
await db.exec(`insert into lm_drive_files (id, cha, ten, loai, kich_thuoc) select 'x' || n, case when n % 3 = 0 then 's1A' else 'rieng' end, n || '.jpg', 'anh', 5e6 from generate_series(1, 20000) n`);
for (const v of ['sale', 'photo']) { const t = performance.now(); const n = (await tep(v, 's1A')).length; const c = (await cay(v)).tm.length;
  console.log(`  ${v}: ${n} tệp, cây ${c} thư mục, ${Math.round(performance.now() - t)} ms trên 20.000 tệp`); }
console.log(hong ? hong + ' HỎNG, ' + dat + ' đạt' : 'Tất cả đạt: ' + dat); process.exit(hong ? 1 : 0);
