// Hai nút trong app: Cài đặt → Google Drive.
// Kiểm cái cổng quyền của /dong-bo, và việc thư mục tổng do app chọn thắng cài đặt máy.
// Không cần Postgres: kho và Drive đều là đồ giả, chỉ ghi lại xem được hỏi gì.
import worker from '../src/index.js';
import { chay } from '../src/dong-bo.js';

let dat = 0, hong = 0;
const kt = (t, a, b = true) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? dat++ : hong++;
  console.log(ok ? '  đạt ' : '  HỎNG', t, ok ? '' : `→ ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); };

const env = { NGUON: 'https://erp.x', SUPABASE_URL: 'https://kho', SUPABASE_ANON: 'an',
  THU_MUC_TONG: 'thu_muc_tren_cloudflare', GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b', SUPABASE_SERVICE_KEY: 'k' };

/* Supabase giả: phiên có chữ "chu" là chủ studio, "hetphien" là hết hạn */
const fetchGia = async (u, o) => {
  if (!String(u).startsWith('https://kho')) throw new Error('gọi lạ: ' + u);
  const p = o.headers.Authorization || '';
  if (p.includes('hetphien')) return new Response('{}', { status: 401 });
  return Response.json(p.includes('chu'));
};
/* Máy đồng bộ giả: khoá luôn bận, nên chay() quay ra ngay, không đụng Drive */
const cGia = () => { const hoi = []; return { hoi,
  drive: async () => { throw new Error('không được gọi Drive'); },
  kho: async (ham) => { hoi.push(ham); return ham === 'lm_drive_khoa' ? false : null; },
  goc: env.THU_MUC_TONG, con: () => true } };

const goi = async (body, ai = 'a.chu.c', cach = {}) => {
  const cho = [];
  const r = await worker.dongBoTay(new Request('https://cdn.x/dong-bo', {
    method: cach.method || 'POST', body: body === null ? undefined : JSON.stringify(body),
    headers: { Origin: 'https://erp.x', ...(ai ? { Authorization: 'Bearer ' + ai } : {}) },
  }), env, { waitUntil: (p) => cho.push(p) }, cGia(), fetchGia);
  await Promise.all(cho);
  return { ma: r.status, than: await r.json().catch(() => null) };
};

console.log('Cổng quyền của /dong-bo');
kt('chưa đăng nhập thì không vào', (await goi({ viec: 'ngay' }, '')).ma, 401);
kt('phiên méo mó cũng không vào', (await goi({ viec: 'ngay' }, 'khong-phai-the')).ma, 401);
kt('phiên hết hạn: bảo đăng nhập lại', (await goi({ viec: 'ngay' }, 'a.hetphien.c')).ma, 401);
kt('nhân sự thường bị chặn', (await goi({ viec: 'ngay' }, 'a.nhansu.c')).ma, 403);
kt('việc lạ thì không làm', (await goi({ viec: 'xoa-het' })).ma, 400);
kt('gửi rỗng cũng không làm', (await goi(null)).ma, 400);
kt('OPTIONS cho trình duyệt hỏi trước', (await goi({ viec: 'ngay' }, 'a.chu.c', { method: 'OPTIONS' })).ma, 204);
kt('chủ studio: đồng bộ ngay', await goi({ viec: 'ngay' }), { ma: 200, than: { batDau: true } });
kt('chủ studio: quét lại từ đầu', await goi({ viec: 'quet-lai' }), { ma: 200, than: { batDau: true } });

console.log('Thư mục tổng');
/* Kho giả: nói đang theo dõi thư mục cũ, và chủ studio đã chọn thư mục khác trong app */
const chayThu = async (goc_dat) => {
  const hoiDrive = [], ghi = [];
  const tt = { goc: 'thu_muc_cu', goc_dat, trang_token: 'mốc', gio: new Date().toISOString(), kenh: null };
  await chay({
    goc: env.THU_MUC_TONG,
    drive: async (p) => { hoiDrive.push(p);
      if (p === '/changes/startPageToken') return { startPageToken: 'mốc-mới' };
      if (p === '/changes') return { changes: [], newStartPageToken: 'mốc-mới' };
      return { id: p.split('/')[2], name: 'Thư mục' }; },
    kho: async (ham, ts) => { ghi.push([ham, ts]);
      if (ham === 'lm_drive_khoa') return true;
      if (ham === 'lm_drive_doc') return tt;
      if (ham === 'lm_drive_lay_viec') return null;
      return null; },
    con: () => true,
  });
  return { hoiDrive, batDau: (ghi.find(([h]) => h === 'lm_drive_bat_dau') || [])[1] };
};
{
  const r = await chayThu('thu_muc_app_chon');
  kt('chọn trong app thì quét thư mục đó', r.batDau && r.batDau.p_goc, 'thu_muc_app_chon');
  kt('và hỏi Drive đúng thư mục đó', r.hoiDrive.includes('/files/thu_muc_app_chon'));
}
{
  const r = await chayThu(null);
  kt('chưa chọn thì vẫn dùng cài đặt máy', r.batDau && r.batDau.p_goc, env.THU_MUC_TONG);
}
{
  const r = await chayThu('thu_muc_cu');
  kt('đang theo dõi đúng thư mục thì không quét lại', !r.batDau);
}

console.log('Đổi tài khoản Google');
/* Cờ quet_lai do lm_drive_the_ghi đặt: lượt sau phải quét lại toàn bộ, giữ nguyên mốc */
{
  const ghi = [];
  await chay({
    goc: 'thu_muc_cu',
    drive: async (p) => (p === '/changes' ? { changes: [], newStartPageToken: 'mốc' } : { id: 'x', name: 'Thư mục' }),
    kho: async (ham, ts) => { ghi.push([ham, ts]);
      if (ham === 'lm_drive_khoa') return true;
      if (ham === 'lm_drive_doc') return { goc: 'thu_muc_cu', goc_dat: null, trang_token: 'mốc', quet_lai: true, gio: new Date().toISOString(), kenh: null };
      if (ham === 'lm_drive_lay_viec') return null;
      return null; },
    con: () => true,
  });
  const bd = (ghi.find(([h]) => h === 'lm_drive_bat_dau') || [])[1];
  kt('vừa đổi tài khoản thì quét lại toàn bộ', !!bd);
  kt('và giữ nguyên mốc đọc thay đổi', bd && bd.p_token, null);
}

console.log(`${dat} đạt, ${hong} hỏng`);
if (hong) process.exit(1);
