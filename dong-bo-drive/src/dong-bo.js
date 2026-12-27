// Lõi đồng bộ Drive → web. Không phụ thuộc Cloudflare để chạy thử được trên máy.
//   drive(duong, {q, body}) : gọi Drive API, trả JSON; lỗi thì ném ra {status, message}
//   kho(ham, thamSo)        : gọi hàm SQL lm_drive_*
const TM = 'application/vnd.google-apps.folder';
export const COT = 'id,name,mimeType,parents,trashed,explicitlyTrashed,size,md5Checksum,modifiedTime,imageMediaMetadata(width,height)';
const RAC = /^(\.|~\$|Thumbs\.db$|desktop\.ini$)|\.(tmp|part|crdownload)$/i;
const CHUNG = { supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' };

export const loai = f => {
  const m = f.mimeType || '';
  if (m === TM) return 'thu_muc';
  if (m.startsWith('image/')) return 'anh';
  if (m.startsWith('video/')) return 'video';
  if (/spreadsheet|excel|csv/.test(m)) return 'bang_tinh';
  return 'khac';
};
export const dong = f => ({
  id: f.id, cha: f.parents?.[0] ?? null, ten: f.name, loai: loai(f), mime: f.mimeType,
  kich_thuoc: f.size ?? null, md5: f.md5Checksum ?? null,
  rong: f.imageMediaMetadata?.width ?? null, cao: f.imageMediaMetadata?.height ?? null, sua_luc: f.modifiedTime ?? null,
});
const giu = f => f.mimeType === TM || !RAC.test(f.name || '');

// Đọc mọi thay đổi từ mốc cũ. Mỗi trang được ghi cùng với mốc mới, nên đứt giữa chừng không mất gì.
async function docThayDoi(drive, kho, token, con) {
  while (con()) {
    const d = await drive('/changes', { q: { ...CHUNG, pageToken: token, pageSize: 500, includeRemoved: 'true',
      fields: `nextPageToken,newStartPageToken,changes(fileId,removed,file(${COT}))` } });
    const song = [], mat = [], rac = [];
    for (const c of d.changes || []) {
      if (!c.fileId) continue;
      if (!c.removed && c.file?.trashed && c.file.explicitlyTrashed && giu(c.file)) rac.push(c.fileId);   // để web bày ra ở mục Thùng rác
      if (c.removed || !c.file || c.file.trashed || !giu(c.file)) mat.push(c.fileId); else song.push(dong(c.file));
    }
    const moi = d.nextPageToken || d.newStartPageToken;
    if (!moi) throw new Error('Drive không trả mốc mới');
    if (song.length || mat.length || moi !== token) await kho('lm_drive_ap_dung', { p_tep: song, p_mat: mat, p_token: moi, p_rac: rac });
    token = moi;
    if (!d.nextPageToken) return true;
  }
  return false;
}

// Đọc danh sách, từng trang một, cho tới khi Drive nói hết (không còn nextPageToken).
// Không bao giờ suy ra "hết" từ việc trang trả về ít tệp.
async function quet(drive, kho, con) {
  while (con()) {
    const v = await kho('lm_drive_lay_viec', {});
    if (!v) return true;
    try {
      const d = await drive('/files', { q: { ...CHUNG, pageSize: 1000, ...(v.trang ? { pageToken: v.trang } : {}),
        q: `(${v.ids.map(i => `'${i}' in parents`).join(' or ')}) and trashed=false`,
        fields: `nextPageToken,incompleteSearch,files(${COT})` } });
      if (d.incompleteSearch) throw new Error('Drive báo danh sách chưa đầy đủ, sẽ đọc lại');
      await kho('lm_drive_nhan_trang', { p_so: v.so, p_tep: (d.files || []).filter(giu).map(dong), p_tiep: d.nextPageToken || null });
    } catch (e) {
      if (e.status === 404) await kho('lm_drive_tach', { p_so: v.so });
      else if (e.status === 400 && v.trang) await kho('lm_drive_dat_lai_trang', { p_so: v.so });
      else throw e;
    }
  }
  return false;
}

// Kênh báo của Google sống tối đa 7 ngày và không tự gia hạn: còn dưới 1 ngày là mở kênh mới.
async function giuKenh(drive, kho, tt, moc) {
  if (!moc?.url || (tt.kenh?.den > Date.parse(tt.gio) + 864e5 && tt.kenh.url === moc.url)) return;
  const id = crypto.randomUUID(), cu = tt.kenh;
  const k = await drive('/changes/watch', { q: { ...CHUNG, pageToken: tt.trang_token },
    body: { id, type: 'web_hook', address: moc.url, token: moc.ma, expiration: String(Date.parse(tt.gio) + 6048e5 - 6e4) } });
  await kho('lm_drive_kenh', { p_kenh: { id, url: moc.url, nguon: k.resourceId, den: Number(k.expiration) } });
  if (cu) await drive('/channels/stop', { body: { id: cu.id, resourceId: cu.nguon } }).catch(() => {});
}

/** Một lượt đồng bộ. An toàn khi gọi chồng nhau hoặc bị ngắt giữa chừng. */
export async function chay({ drive, kho, goc, moc, con = () => true, epQuet = false }) {
  const ma = crypto.randomUUID();
  if (!(await kho('lm_drive_khoa', { p_ma: ma, p_giay: 120 }))) return { ban: true };
  let loi = null;
  try {
    let tt = await kho('lm_drive_doc', {});
    // Thư mục chủ studio chọn trong Cài đặt → Google Drive. Chưa chọn thì lấy cài đặt sẵn
    // trên Cloudflare, nên bản cũ đang chạy dở cũng không đứt.
    const dich = tt.goc_dat || goc;
    const batDau = async layMoc => {
      // Lấy mốc TRƯỚC khi quét: thay đổi xảy ra trong lúc quét vẫn được đọc sau đó.
      const t = layMoc ? (await drive('/changes/startPageToken', { q: { supportsAllDrives: 'true' } })).startPageToken : null;
      const g = await drive(`/files/${dich}`, { q: { fields: 'id,name', supportsAllDrives: 'true' } });
      await kho('lm_drive_bat_dau', { p_goc: dich, p_ten: g.name, p_token: t });
      tt = await kho('lm_drive_doc', {});
    };
    // Đổi thư mục tổng = quét lại từ đầu, vì danh sách cũ nói về thư mục khác
    if (!tt.trang_token || tt.goc !== dich) await batDau(true);
    try { await docThayDoi(drive, kho, tt.trang_token, con); }
    catch (e) { if (e.status !== 400 && e.status !== 404 && e.status !== 410) throw e; await batDau(true); }
    // Đọc trọn thư mục tổng chỉ một lần đầu (hoặc khi Google không nhận mốc cũ nữa), sau đó chỉ nhận thay đổi.
    // Chủ studio chốt 24/12/2026: không đọc lại toàn bộ hằng đêm. epQuet để dành khi cần đối chiếu bằng tay.
    // quet_lai: cờ do lm_drive_the_ghi đặt khi đổi tài khoản Google. Không quét lại thì
    // không bao giờ biết tài khoản mới đọc được bao nhiêu phần kho.
    if ((epQuet || tt.quet_lai) && !tt.dang_quet) await batDau(false);
    if (await quet(drive, kho, con)) await kho('lm_drive_ket_thuc', {});
    // Kênh báo hỏng thì vẫn còn lịch mỗi phút, nên không để nó làm hỏng cả lượt
    try { if (con()) await giuKenh(drive, kho, await kho('lm_drive_doc', {}), moc); } catch (e) { loi = 'Kênh báo: ' + e.message; }
  } catch (e) { loi = String(e.message || e).slice(0, 500); }
  await kho('lm_drive_mo_khoa', { p_ma: ma, p_loi: loi });
  return { loi };
}
