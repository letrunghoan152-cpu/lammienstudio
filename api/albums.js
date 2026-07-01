// /api/albums — dành cho nhân sự (cần x-token hoặc x-user/x-pass)
// GET            -> danh sách album (kèm _serverUpdatedAt)
// POST {album}   -> tạo / cập nhật 1 album
// DELETE ?id=    -> xoá album (phân quyền theo role)
const { supa, configured, checkAuthFull, can, casUpdateAlbum } = require('./_supa');

// Bản GỌN của album cho DANH SÁCH: bỏ mảng photos nặng (500+ ảnh/album), chỉ giữ
// metadata + đếm tổng/đã chọn + ảnh bìa. Ảnh chi tiết nạp riêng qua ?id= khi mở album.
function slimAlbum(data) {
  const photos = Array.isArray(data.photos) ? data.photos : [];
  let cover = data.cover
    ? photos.find(x => x.id === data.cover || x.driveId === data.cover || (x.driveId || x.id) === data.cover)
    : null;
  if (!cover) cover = photos[0];
  const cid = cover ? (cover.driveId || cover.id) : '';
  const out = Object.assign({}, data);
  delete out.photos;
  out.photoCount = photos.length;
  out.selectedCount = photos.filter(p => p.selected || p.review === 'selected').length;
  out._cover = cid ? `https://lh3.googleusercontent.com/d/${cid}=s400` : '';
  out._slim = 1;
  return out;
}

// Loại các trường tạm chỉ có ý nghĩa ở client, giữ blob `data` trong DB sạch.
function stripTransient(a) {
  const out = Object.assign({}, a);
  delete out._slim; delete out._full; delete out._cover; delete out._coverId;
  delete out._hydratedAt; delete out._serverUpdatedAt;
  delete out.photoCount; delete out.selectedCount;
  return out;
}

module.exports = async (req, res) => {
  if (!configured()) return res.status(503).json({ error: 'Chưa cấu hình máy chủ' });

  try {
    const auth = await checkAuthFull(req);
    if (!auth) return res.status(401).json({ error: 'Chưa đăng nhập' });
    const role = auth.role || 'viewer';

    if (req.method === 'GET') {
      const q = req.query || {};
      // ?id= → trả 1 album ĐẦY ĐỦ ảnh (hydrate màn chi tiết studio).
      if (q.id) {
        const rows = await supa(`albums?id=eq.${encodeURIComponent(q.id)}&select=data,updated_at`);
        if (!rows || !rows.length) return res.status(404).json({ error: 'Không tìm thấy album' });
        return res.status(200).json(
          Object.assign({}, rows[0].data, { _serverUpdatedAt: new Date(rows[0].updated_at).getTime() })
        );
      }
      // Danh sách: bản GỌN + phân trang tuỳ chọn (?limit=&offset=).
      const limit  = Math.min(Math.max(parseInt(q.limit, 10) || 0, 0), 500);
      const offset = Math.max(parseInt(q.offset, 10) || 0, 0);
      let path = 'albums?select=data,updated_at&order=updated_at.desc';
      if (limit) path += `&limit=${limit}&offset=${offset}`;
      const rows = await supa(path);
      return res.status(200).json(
        (rows || []).map(r => slimAlbum(Object.assign({}, r.data, { _serverUpdatedAt: new Date(r.updated_at).getTime() })))
      );
    }

    if (req.method === 'POST') {
      const album = (req.body || {}).album;
      if (!album || !album.id) return res.status(400).json({ error: 'Thiếu album.id' });

      // Kiểm tra quyền: tạo mới vs cập nhật
      const existing = await supa(`albums?id=eq.${encodeURIComponent(album.id)}&select=data`).catch(() => null);
      const isNew = !existing || !existing[0];

      if (isNew && !can(role, 'album', 'create')) {
        return res.status(403).json({ error: 'Tài khoản của bạn không có quyền tạo album mới' });
      }
      if (!isNew && !can(role, 'album', 'edit')) {
        return res.status(403).json({ error: 'Tài khoản của bạn không có quyền sửa album' });
      }

      // Ghi qua optimistic locking. Việc merge lựa chọn của khách (review, note,
      // selectedAt) được thực hiện TRÊN bản server mới nhất ngay trước khi ghi,
      // nên không còn cửa sổ TOCTOU làm mất lựa chọn khách khi studio push.
      const result = await casUpdateAlbum(album.id, (sv) => {
        const incoming = stripTransient(album);
        const incomingHasPhotos = Array.isArray(incoming.photos) && incoming.photos.some(p => p.id || p.driveId);
        // LƯỚI AN TOÀN: cập nhật GỌN (đổi trạng thái/deadline… từ danh sách, không kèm
        // ảnh thật) KHÔNG được phép xoá ảnh — giữ nguyên ảnh bản server.
        if (!incomingHasPhotos) {
          incoming.photos = (sv && Array.isArray(sv.photos)) ? sv.photos : (incoming.photos || []);
          return incoming;
        }
        // Có ảnh thật → merge lựa chọn/ghi chú của khách từ bản server mới nhất.
        if (sv && Array.isArray(sv.photos)) {
          const byId = {};
          sv.photos.forEach(p => { byId[p.id] = p; });
          (incoming.photos || []).forEach(p => {
            const o = byId[p.id];
            if (o && (o.review || o.note)) {
              p.review = o.review || '';
              p.selected = o.review === 'selected';
              if (o.note && !p.note) p.note = o.note;
            }
          });
          if (sv.selectedAt && !incoming.selectedAt) {
            incoming.selectedAt = sv.selectedAt;
            if (!incoming.deadline) incoming.deadline = sv.deadline || '';
          }
        }
        return incoming;
      });
      if (!result.ok) return res.status(409).json({ error: 'Không thể lưu album (xung đột đồng bộ)' });
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'DELETE') {
      const id = (req.query || {}).id;
      if (!id) return res.status(400).json({ error: 'Thiếu id' });
      const permanent = (req.query || {}).permanent === '1';

      if (permanent) {
        // Xoá vĩnh viễn: chỉ owner
        if (!can(role, 'album', 'delete')) {
          return res.status(403).json({ error: 'Chỉ chủ studio (owner) mới được xoá vĩnh viễn' });
        }
      } else {
        // Chuyển vào thùng rác: owner hoặc editor
        if (!can(role, 'album', 'trash')) {
          return res.status(403).json({ error: 'Tài khoản của bạn không có quyền xoá album' });
        }
      }

      await supa(`albums?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
};
