import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { chay, loai } from '../src/dong-bo.js';
import { moKhoDrive } from '../src/lm-drive-live.js';
import worker from '../src/index.js';
const { dungCu, noi } = worker;
const SQL = readFileSync(new URL('../sql/lm-drive.sql', import.meta.url), 'utf8');
let dat = 0, hong = 0; const kt = (t, a, b = true) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? dat++ : hong++; console.log(ok ? '  đạt ' : '  HỎNG', t, ok ? '' : `→ ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); };
const TM = 'application/vnd.google-apps.folder';

// ---------- Drive giả: trả rất ít mỗi trang, có trang rỗng giữa chừng, như Drive được phép làm ----------
function driveGia({ trang = 5 } = {}) {
  const T = new Map([['goc', { id: 'goc', name: '2026', mimeType: TM, parents: ['x'], trashed: false }]]), log = []; let so = 0, h = 1e12;
  const D = { T, log, dem: 0, loi: null, trang, watch: [],
    them(cha, name, mime = 'image/jpeg') { const id = 'f' + ++so; T.set(id, { id, name, mimeType: mime, parents: [cha], trashed: false, size: '9', md5Checksum: 'm' + id, modifiedTime: new Date(h += 1e3).toISOString() }); log.push(id); return id; },
    tm(cha, name) { return D.them(cha, name, TM); },
    sua(id, o) { Object.assign(T.get(id), o); log.push(id); }, xoa(id) { T.delete(id); log.push(id); },
    // Bỏ thùng rác thư mục: Drive chỉ báo thư mục, tệp bên trong tự mang trạng thái trashed
    con(id) { const r = [...T.values()].filter(f => f.parents[0] === id); return r.flatMap(f => [f.id, ...D.con(f.id)]); },
    rac(id, v = true) { T.get(id).trashed = v; D.con(id).forEach(i => T.get(i).trashed = v); log.push(id); },
    song() { const o = new Set(['goc']), q = ['goc']; while (q.length) { const c = q.pop(); for (const f of T.values()) if (f.parents[0] === c && !f.trashed && !o.has(f.id)) { o.add(f.id); q.push(f.id); } } return o; },
    async goi(p, { q = {}, body } = {}) { D.dem++; if (D.loi) { const e = D.loi(p, q); if (e) throw e; }
      if (p === '/changes/startPageToken') return { startPageToken: String(log.length) };
      if (p === '/changes') { const a = +q.pageToken, b = Math.min(a + D.trang, log.length);
        const ch = log.slice(a, b).map(i => T.has(i) ? { fileId: i, removed: false, file: structuredClone(T.get(i)) } : { fileId: i, removed: true });
        return b < log.length ? { changes: ch, nextPageToken: String(b) } : { changes: ch, newStartPageToken: String(b) }; }
      if (p === '/files') { const ids = [...q.q.matchAll(/'([^']+)' in parents/g)].map(m => m[1]);
        for (const i of ids) if (!T.has(i)) throw Object.assign(new Error('File not found'), { status: 404 });
        const all = [...T.values()].filter(f => ids.includes(f.parents[0]) && !f.trashed), [n, rong] = (q.pageToken || '0:0').split(':').map(Number);
        if (n > 0 && !rong && n % 10 === 0 && n < all.length) return { files: [], nextPageToken: n + ':1' };
        const m = n + D.trang; return { files: structuredClone(all.slice(n, m)), ...(m < all.length ? { nextPageToken: m + ':0' } : {}) }; }
      if (p === '/changes/watch') { D.watch.push(body); return { resourceId: 'r', expiration: body.expiration }; }
      if (p === '/channels/stop') return {};
      return structuredClone(T.get(p.split('/')[2])); } };
  return D;
}
async function khoMoi() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create publication supabase_realtime;
    create function lm_is_member() returns boolean language sql as 'select true'; create function lm_is_owner() returns boolean language sql as 'select true';
  create function lm_toi() returns jsonb language sql as $x$ select '{"chu":true,"ghi":true,"q":{}}'::jsonb $x$;
  create function lm_co_ten(nhom jsonb, ten text) returns boolean language sql as $x$ select coalesce(ten is not null and nhom @> jsonb_build_array(jsonb_build_object('name', ten)), false) $x$;`);
  await db.exec(SQL); await db.exec(SQL); // chạy hai lần: phải không lỗi
  const kho = async (ham, ts) => { const k = Object.keys(ts); const r = await db.query(`select ${ham}(${k.map((x, i) => `${x} => $${i + 1}`)}) as r`, k.map(x => ts[x] && typeof ts[x] === 'object' && !(Array.isArray(ts[x]) && x !== 'p_tep') ? JSON.stringify(ts[x]) : x === 'p_tep' ? JSON.stringify(ts[x]) : ts[x])); return r.rows[0]?.r ?? null; };
  const song = async () => new Set((await db.query('select id from lm_drive_files where not da_xoa')).rows.map(r => r.id));
  const tt = async () => (await db.query('select * from lm_drive_tt')).rows[0];
  return { db, kho, song, tt };
}
const bang = (a, b) => a.size === b.size && [...a].every(x => b.has(x));

console.log('\n1. Dựng lại lỗi lúc đầu, đúng cây "Ảnh Mẫu"');
{
  const D = driveGia(), K = await khoMoi(), am = D.tm('goc', 'Ảnh Mẫu');
  const cay = { 'Áo dài c Mầu': { BTS: [0, 10], Done: [11, 0], 'Ảnh film': [10, 0] }, 'Gia đình Mia Nguyễn': { Ảnh: [18, 0], BTS: [0, 45] }, 'Khánh Hoà': { 'Set 1': [24, 0], 'Set 2': [18, 0] }, 'Mẫu áo dài 2 bộ': { BTS: [0, 0], MagiMir: [0, 0], Ảnh: [24, 0] }, 'Sinh Nhật': { '5.12 Van Anh Le 8H': [17, 0] } }, la = [];
  for (const [b, c] of Object.entries(cay)) { const i = D.tm(am, b); for (const [t, [a, v]] of Object.entries(c)) { const j = D.tm(i, t); la.push(j); for (let n = 0; n < a; n++) D.them(j, `a${n}.jpg`); for (let n = 0; n < v; n++) D.them(j, `v${n}.MOV`, 'video/quicktime'); } }
  let cu = 0; for (const j of la) cu += (await D.goi('/files', { q: { q: `'${j}' in parents`, pageSize: 1000 } })).files.length;
  console.log(`       cách cũ (chỉ đọc trang đầu): ${cu}/177 tệp`); kt('cách cũ bị thiếu', cu < 177);
  await chay({ drive: D.goi, kho: K.kho, goc: 'goc' });
  const r = (await K.db.query(`select count(*) filter (where loai='anh')::int a, count(*) filter (where loai='video')::int v from lm_drive_files where not da_xoa`)).rows[0];
  kt('cách mới lấy đủ 122 ảnh, 55 video', [r.a, r.v], [122, 55]); kt('khớp từng tệp với Drive', bang(await K.song(), D.song())); kt('không còn lỗi', (await K.tt()).loi, null);
}
console.log('\n2. Thay đổi trên Drive khi đang vận hành');
{
  const D = driveGia({ trang: 3 }), K = await khoMoi(), run = o => chay({ drive: D.goi, kho: K.kho, goc: 'goc', ...o }), khop = async t => { await run(); kt(t, bang(await K.song(), D.song())); };
  const A = D.tm('goc', 'A'), B = D.tm('goc', 'B'), a1 = D.them(A, '1.jpg'); for (let i = 0; i < 30; i++) D.them(A, i + 'x.jpg'); await run();
  D.dem = 0; for (let i = 0; i < 2; i++) D.them(A, 'moi' + i); await khop('thêm ảnh'); kt('chỉ 1 lệnh đọc Drive, không quét lại', D.dem, 1);
  { const l = (await K.tt()).luot; await K.db.exec(`update lm_drive_tt set quet_xong = now() - interval '30 days'`); D.dem = 0; D.them(A, 'sau 30 ngay.jpg');
    await khop('30 ngày sau: ảnh mới vẫn sang'); kt('30 ngày sau: không đọc lại toàn bộ', [(await K.tt()).luot, D.dem], [l, 1]); }
  D.sua(a1, { name: 'doi ten.jpg' }); await run(); kt('đổi tên', (await K.db.query(`select ten from lm_drive_files where id='${a1}'`)).rows[0].ten, 'doi ten.jpg');
  D.sua(a1, { parents: [B] }); await khop('chuyển ảnh sang thư mục khác');
  D.rac(a1); await khop('bỏ ảnh vào thùng rác'); D.rac(a1, false); await khop('khôi phục ảnh');
  D.rac(A); await khop('bỏ cả thư mục vào thùng rác'); D.rac(A, false); await khop('khôi phục thư mục, ảnh bên trong hiện lại');
  D.sua(B, { parents: ['ngoai'] }); await khop('kéo thư mục ra ngoài thư mục tổng'); D.sua(B, { parents: ['goc'] }); await khop('kéo thư mục vào lại');
  D.xoa(a1); await khop('xoá hẳn');
  let p = 'goc'; for (let i = 0; i < 6; i++) { p = D.tm(p, 'sâu' + i); D.them(p, 's.jpg'); } await khop('tải lên cây 6 tầng');
  D.them(A, '.DS_Store'); await run(); kt('bỏ qua tệp rác', !(await K.db.query(`select 1 from lm_drive_files where ten='.DS_Store'`)).rows.length);
}
console.log('\n3. Sự cố');
{
  const D = driveGia(), K = await khoMoi(), run = o => chay({ drive: D.goi, kho: K.kho, goc: 'goc', ...o });
  for (let i = 0; i < 40; i++) { const f = D.tm('goc', 'k' + i); for (let j = 0; j < 12; j++) D.them(f, j + '.jpg'); }
  let vong = 0; do { let n = 0; await run({ con: () => ++n < 12 }); vong++; } while ((await K.tt()).dang_quet && vong < 99);
  kt(`bị ngắt liên tục vẫn đủ (${vong} lượt)`, bang(await K.song(), D.song()));
  let n = 0; D.loi = p => p === '/files' && ++n === 4 ? Object.assign(new Error('mất mạng'), { status: 500 }) : null;
  await run({ epQuet: true }); kt('mất mạng giữa chừng: báo lỗi, không ẩn ảnh nào', [!!(await K.tt()).loi, bang(await K.song(), D.song())], [true, true]);
  D.loi = null; await run(); kt('lượt sau tự làm tiếp', [(await K.tt()).loi, (await K.tt()).dang_quet], [null, false]);
  const f = D.them('goc', 'sot.jpg'); D.log.pop(); await run(); kt('Drive báo sót một ảnh', (await K.song()).has(f), false);
  await run({ epQuet: true }); kt('đối chiếu bằng tay bù lại ảnh đó', [(await K.song()).has(f), (await K.tt()).bu_them], [true, 1]);
  const T2 = new Map(D.T); for (const x of D.con('goc').slice(0, 400)) if (x !== 'goc') D.T.delete(x); const tr = (await K.song()).size;
  await run({ epQuet: true }); kt('bỗng mất hàng loạt: giữ nguyên và cảnh báo', [(await K.song()).size === tr, !!(await K.tt()).canh_bao], [true, true]);
  T2.forEach((v, k) => D.T.set(k, v)); await run({ epQuet: true }); kt('Drive trở lại: hết cảnh báo', (await K.tt()).canh_bao, null);
  D.loi = (p, q) => p === '/changes' && q.pageToken !== String(D.log.length) ? Object.assign(new Error('mốc hỏng'), { status: 400 }) : null;
  D.them('goc', 'z.jpg'); await run(); D.loi = null; kt('mốc đọc bị hỏng: tự quét lại', bang(await K.song(), D.song()));
  D.them('goc', 'y.jpg'); const [x, y] = await Promise.all([run(), run()]); kt('hai lượt chồng nhau: một lượt nhường', [!!x.ban, !!y.ban].sort(), [false, true]);
}
console.log('\n4. Kênh báo của Google');
{
  const D = driveGia(), K = await khoMoi(), moc = { url: 'https://x/bao', ma: 'm' }, run = () => chay({ drive: D.goi, kho: K.kho, goc: 'goc', moc });
  await run(); await run(); kt('mở một kênh, không mở thừa', D.watch.length, 1);
  await K.db.exec(`update lm_drive_tt set kenh = jsonb_set(kenh, '{den}', to_jsonb((extract(epoch from now())*1000+3600000)::bigint))`); await run(); kt('sắp hết hạn: tự gia hạn', D.watch.length, 2);
  const goi = h => worker.fetch(new Request('https://x/bao', { method: 'POST', headers: h }), { MA_BAO: 'm' }, { waitUntil() {} });
  kt('người lạ gọi vào bị chặn', [(await goi({})).status, (await goi({ 'X-Goog-Channel-Token': 'm', 'X-Goog-Resource-State': 'sync' })).status], [403, 204]);
}
console.log('\n5. Ngẫu nhiên: 12 lần, mỗi lần 150 thao tác, có ngắt và lỗi mạng');
{
  let sai = 0; for (let l = 0; l < 12; l++) {
    let s = l + 7; const R = n => (s = (s * 1103515245 + 12345) % 2147483648) % n, D = driveGia({ trang: 1 + R(6) }), K = await khoMoi();
    D.loi = () => R(25) === 0 ? Object.assign(new Error('x'), { status: 500 }) : null;
    for (let i = 0; i < 150; i++) { const a = [...D.T.values()].filter(f => f.id !== 'goc'), tm = ['goc', ...a.filter(f => f.mimeType === TM && !f.trashed).map(f => f.id)], c = tm[R(tm.length)], x = a[R(a.length || 1)], o = R(10);
      if (o < 4 || !x) D.them(c, i + '.jpg'); else if (o < 6) D.tm(c, 't' + i); else if (o === 6 && !D.T.get(x.parents[0])?.trashed) D.rac(x.id, !x.trashed);
      else if (o === 7 && !x.trashed && x.id !== c && !D.con(x.id).includes(c)) D.sua(x.id, { parents: [c] }); else if (o === 8) D.sua(x.id, { name: 'r' + i }); else if (o === 9 && x.mimeType !== TM) D.xoa(x.id);
      if (R(4) === 0) { let n = 0, m = 3 + R(20); await chay({ drive: D.goi, kho: K.kho, goc: 'goc', con: () => ++n < m, epQuet: R(8) === 0 }); } }
    D.loi = null; for (let i = 0; i < 4; i++) await chay({ drive: D.goi, kho: K.kho, goc: 'goc' });
    if (!bang(await K.song(), D.song())) { sai++; const a = await K.song(), b = D.song(); console.log('   lệch lần', l, 'thừa', [...a].filter(x => !b.has(x)), 'thiếu', [...b].filter(x => !a.has(x))); } }
  kt('luôn khớp Drive', sai, 0);
}
console.log('\n6. Trình duyệt và đăng nhập Google');
{
  const rows = Array.from({ length: 2500 }, (_, i) => ({ id: 'i' + String(i).padStart(5, '0'), da_xoa: false })); let cb, st, goi = 0;
  const q = () => { let s = ''; const o = { select: () => o, eq: () => o, gt: (_, v) => (s = v, o), order: () => o, limit: async n => (goi++, { data: rows.filter(r => r.id > s).slice(0, Math.min(n, 1000)) }) }; return o; };
  const ch = { on: (_, __, f) => (cb = f, ch), subscribe: f => (st = f, ch) }; let ve = 0; const k = await moKhoDrive({ from: q, channel: () => ch, removeChannel() {} }, () => ve++);
  st('SUBSCRIBED'); await new Promise(r => setTimeout(r, 300)); kt('đọc đủ 2.500 dòng dù mỗi lần chỉ được 1.000', k.ds.size, 2500);
  cb({ new: { id: 'moi', da_xoa: false } }); cb({ new: { id: 'i00001', da_xoa: true } }); await new Promise(r => setTimeout(r, 300)); kt('có thay đổi thì vẽ lại ngay', [k.ds.has('moi'), k.ds.has('i00001'), ve], [true, false, 2]);
  const env = { GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'cs', SUPABASE_URL: 'https://kho', SUPABASE_SERVICE_KEY: 'k', DIA_CHI: 'https://w.dev/' };
  let ma = null, lan = 0, google = { access_token: 't', expires_in: 3600 }, gOk = true, email = 'nguoimoi@gmail.com', chuaXacNhan = false; const gui = [];
  const gia = async (u, o = {}) => { u = String(u);
    if (u.includes('oauth2.googleapis')) { gui.push(Object.fromEntries(o.body)); return Response.json(google, { status: gOk ? 200 : 400 }); }
    if (u.includes('userinfo')) return Response.json({ email, email_verified: !chuaXacNhan });
    if (u.endsWith('lm_drive_ve_dung')) return Response.json(JSON.parse(o.body).p_ma === 've-that');
    if (u.endsWith('lm_drive_the_doc')) return Response.json(ma);
    if (u.endsWith('lm_drive_the_ghi')) { ma = JSON.parse(o.body).p_ma; return new Response(null, { status: 204 }); }
    return ++lan < 3 ? new Response('{"error":{"message":"rateLimitExceeded"}}', { status: 403 }) : Response.json({ ok: 1 }); };
  const loi = async f => { try { await f(); return ''; } catch (e) { return e.message; } }, d = dungCu(env, gia);
  kt('chưa nối thì báo rõ', /Chưa nối Google Drive/.test(await loi(() => d.drive('/files'))));
  const mo = async (p, ck = '') => noi(new Request('https://w.dev' + p, { headers: { Cookie: ck } }), env, gia);
  { // Mở từ tên miền khác: phải chuyển về đúng nhà TRƯỚC, và không được tiêu mất vé
    const r = await noi(new Request('https://cdn.khac/noi?ve=ve-that'), env, gia);
    kt('mở từ tên miền khác thì chuyển về đúng nhà', [r.status, r.headers.get('Location')], [302, 'https://w.dev/noi?ve=ve-that']);
  }
  kt('không có vé thì không mở được trang nối', (await mo('/noi')).status, 403);
  kt('vé sai cũng không mở được', (await mo('/noi?ve=ve-bay')).status, 403);
  const di = await mo('/noi?ve=ve-that'), g = new URL(di.headers.get('Location')), ck = di.headers.get('Set-Cookie').split(';')[0], xong = '/noi/xong?code=c&state=' + g.searchParams.get('state');
  kt('sang Google xin đúng quyền lâu dài', [g.searchParams.get('access_type'), g.searchParams.get('redirect_uri'), g.searchParams.get('scope').includes('auth/drive')], ['offline', 'https://w.dev/noi/xong', true]);
  kt('cho chọn tài khoản, không dính tài khoản đang đăng nhập', [g.searchParams.get('prompt'), g.searchParams.get('login_hint')], ['consent select_account', null]);
  google = { ...google, refresh_token: 'rt', scope: 'openid email https://www.googleapis.com/auth/drive' };
  kt('không đúng phiên thì chặn', [(await mo(xong)).status, (await mo(xong, '__Host-noi=khac')).status, ma], [400, 400, null]);
  { const cu = chuaXacNhan; chuaXacNhan = true; kt('Google chưa xác nhận địa chỉ thì chặn', [(await mo(xong, ck)).status, ma], [403, null]); chuaXacNhan = cu; }
  const du = google.scope; google.scope = 'openid email'; kt('thiếu quyền Drive thì chặn', [(await mo(xong, ck)).status, ma], [400, null]); google.scope = du;
  kt('cầm vé thì nối tài khoản Gmail nào cũng được', [(await mo(xong, ck)).status, ma], [200, 'rt']);
  const r = await d.drive('/files'); kt('dùng quyền đã lưu, Drive nghẽn thì tự thử lại', [gui.at(-1).refresh_token, r.ok, lan], ['rt', 1, 3]);
  await mo(xong, ck); gOk = false; google = { error: 'invalid_grant' }; kt('mất quyền thì nhắc nối lại', /đăng nhập lại/.test(await loi(() => d.drive('/files'))));
  kt('thiếu khoá thì trang nối báo, không chạy', (await noi(new Request('https://w.dev/noi?ve=ve-that'), { ...env, GOOGLE_CLIENT_SECRET: '' }, gia)).status, 503);
  { // Đổi tài khoản: bản sao worker đang chạy sẵn phải bỏ khoá nhớ, không gõ cửa bằng khoá cũ
    gOk = true; google = { access_token: 'khoa-cu', expires_in: 3600, refresh_token: 'rt', scope: du };
    ma = 'the-cua-tai-khoan-cu';
    const d2 = dungCu(env, gia);
    await d2.drive('/files'); const lan1 = gui.at(-1).refresh_token;
    google = { ...google, access_token: 'khoa-moi' };
    ma = 'the-cua-tai-khoan-moi';          // chủ studio vừa nối tài khoản khác
    const soNgay = gui.length; await d2.drive('/files');
    kt('trong 30 giây đầu vẫn dùng khoá nhớ, không gọi Google thêm', gui.length, soNgay);
    // Giả bộ 31 giây trôi qua: khoá cũ còn hạn cả tiếng, chỉ hết cữ soi lại thẻ
    const nowCu = Date.now; Date.now = () => nowCu() + 31e3;
    try { await d2.drive('/files'); } finally { Date.now = nowCu; }
    const lan2 = gui.at(-1).refresh_token;
    kt('soi lại thấy thẻ đổi thì xin khoá mới, không dùng khoá nhớ', [lan1, lan2], ['the-cua-tai-khoan-cu', 'the-cua-tai-khoan-moi']);
    const soCu = gui.length; await d2.drive('/files');
    kt('thẻ không đổi thì vẫn dùng khoá nhớ, không xin lại', gui.length, soCu);
  }
  kt('nhận đúng loại tệp', [loai({ mimeType: 'video/quicktime' }), loai({ mimeType: 'image/png' })], ['video', 'anh']);
}
console.log(`\n${dat} đạt, ${hong} hỏng`); process.exit(hong ? 1 : 0);
