// Trang khách: mọi thứ đi qua đây, trang không có khoá kho dữ liệu nào.
//   POST /khach/mo   {ma, ma_mo, ve, vao}   trang bìa, hoặc toàn bộ album khi vao = true
//   POST /khach/link {ma, ve, ids, kieu}    link xem, link tải, tối đa 100 tệp
//   POST /khach/tim  {ma, ve, id, chon}     /khach/ghi {ma, ve, id, chu}     /khach/gui {ma, ve, loi_nhan}
// Được thấy gì, được làm gì đều do các hàm lm_khach_* trong kho quyết định.
import { taoLink, cors, loi } from './tai.js';

const ID = /^[\w-]{10,}$/, MA = /^[\w-]{4,80}$/;
const LOI = { KHONG_CO: [404, 'Không có album này. Bạn kiểm tra lại link giúp nhé'], LINK_DONG: [403, 'Album đang tạm đóng'], HET_HAN: [403, 'Link đã hết hạn'],
  CAN_MA: [401, 'Bạn nhập mã mở album giúp nhé'], SAI_MA: [401, 'Mã chưa đúng, bạn thử lại nhé'], CHO: [429, 'Nhập sai nhiều lần quá. Bạn thử lại sau 15 phút'],
  DA_KHOA: [409, 'Bạn đã gửi ảnh chọn. Muốn đổi thì nhắn studio mở lại nhé'], DU_SO_ANH: [409, 'Bạn đã chọn đủ số ảnh. Bỏ bớt một ảnh để chọn ảnh này'],
  NGOAI_ALBUM: [404, 'Ảnh này không còn trong album'], CHUA_CHON: [409, 'Bạn chưa chọn ảnh nào'], KHONG_CHO_TAI: [403, 'Studio chưa mở tải ảnh cho album này'],
  XEM_THU: [403, 'Đang xem thử như khách, không thay đổi được'] };

export async function khach(req, env, { kho }) {
  const h = cors(req, env), viec = new URL(req.url).pathname.slice(7);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (req.method !== 'POST') return loi(405, 'Không hỗ trợ', h);
  const ra = d => new Response(JSON.stringify(d), { headers: { ...h, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  const hong = ma => { const [so, chu] = LOI[ma]; return new Response(JSON.stringify({ ma, loi: chu }), { status: so, headers: { ...h, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }); };
  try {
    const b = await req.json().catch(() => null) || {}, chu = x => typeof x === 'string' ? x : null, sai = () => loi(400, 'Yêu cầu không đúng', h);
    if (!MA.test(chu(b.ma) || '')) return hong('KHONG_CO');
    const ai = { p_ma: b.ma, p_ve: chu(b.ve) };
    if (viec === 'mo') {
      // Không lưu địa chỉ mạng của khách, chỉ lưu dấu của nó để đếm số lần nhập sai
      const dau = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(env.KHOA_LINK + (req.headers.get('CF-Connecting-IP') || '')));
      const d = await kho('lm_khach_mo', { ...ai, p_ma_mo: chu(b.ma_mo), p_vao: b.vao === true, p_ip: [...new Uint8Array(dau)].slice(0, 9).map(x => x.toString(16).padStart(2, '0')).join('') });
      if (d.loi) return hong(d.loi);
      if (d.bia) d.bia = { id: d.bia.id, url: await taoLink(env, d.bia, 'l') };
      return ra(d);
    }
    if (viec === 'link') {
      if (!['g', 'x', 'n', 'l'].includes(b.kieu) || !Array.isArray(b.ids) || !b.ids.length || b.ids.length > 100 || !b.ids.every(i => ID.test(chu(i) || ''))) return sai();
      const links = {}; for (const t of await kho('lm_khach_tep', { ...ai, p_ids: b.ids, p_tai: b.kieu === 'g' })) links[t.id] = await taoLink(env, t, b.kieu);
      return ra({ links });
    }
    if (viec === 'tim') return ID.test(chu(b.id) || '') && typeof b.chon === 'boolean' ? ra({ n: await kho('lm_khach_tim', { ...ai, p_file: b.id, p_chon: b.chon }) }) : sai();
    if (viec === 'ghi') { if (!ID.test(chu(b.id) || '')) return sai(); await kho('lm_khach_ghi', { ...ai, p_file: b.id, p_chu: chu(b.chu) || '' }); return ra({}); }
    if (viec === 'gui') { await kho('lm_khach_gui', { ...ai, p_loi_nhan: chu(b.loi_nhan) || '' }); return ra({}); }
    return loi(404, 'Không có', h);
  } catch (e) {
    const ma = /"message":\s*"([A-Z_]+)"/.exec(e.message)?.[1];
    if (LOI[ma]) return hong(ma);
    console.log('khách', viec, e.message); return loi(503, 'Máy chủ đang bận, bạn thử lại nhé', h);
  }
}
