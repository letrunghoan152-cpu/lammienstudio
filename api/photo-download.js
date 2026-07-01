// GET /api/photo-download?albumId=yyy&photoId=xxx
// Set file public (anyone:reader) bằng token studio, rồi redirect 302 tới Drive.
// Chạy cho cả album cũ lẫn mới, không giới hạn 4.5MB (redirect chứ không stream).

const { supa, configured, gateValid, getStudioDriveAccessToken } = require('./_supa');

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  if (!configured()) {
    return res.status(503).json({ error: 'Chưa cấu hình máy chủ' });
  }

  const { albumId, photoId, gate } = req.query || {};
  if (!albumId || !photoId) {
    return res.status(400).json({ error: 'missing_params', message: 'Cần albumId và photoId' });
  }

  try {
    // Lấy album, tìm ảnh → driveId thật
    const rows = await supa(`albums?id=eq.${encodeURIComponent(albumId)}&select=data`);
    if (!rows || !rows.length) return res.status(404).json({ error: 'album_not_found' });
    const data = rows[0].data || {};

    if (data.allowDownload === false) {
      return res.status(403).json({ error: 'download_disabled', message: 'Album này không cho phép tải về' });
    }
    // Album khoá SĐT: bắt buộc gate token hợp lệ
    if (data.lockPhone && !gateValid(albumId, data, gate)) {
      return res.status(401).json({ error: 'gate_required', message: 'Cần xác thực số điện thoại' });
    }

    const photo = (data.photos || []).find(p => p.id === photoId || p.driveId === photoId);
    if (!photo) return res.status(404).json({ error: 'photo_not_found' });
    const driveId = photo.driveId || photo.id;
    if (!driveId) return res.status(404).json({ error: 'missing_driveId' });

    // Dùng token studio set file public (anyone:reader) — idempotent, chạy cả file cũ.
    try {
      const tok = await getStudioDriveAccessToken();
      const permRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveId)}/permissions?supportsAllDrives=true`,
        {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + tok.access_token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'reader', type: 'anyone' }),
        }
      );
      // 200 = vừa set, 400 "already exists" cũng OK (file đã public từ trước)
      if (!permRes.ok && permRes.status !== 400) {
        console.warn('[photo-download] set public', driveId, permRes.status, await permRes.text());
      }
    } catch (e) {
      // Studio chưa kết nối Drive: vẫn thử redirect (biết đâu file đã public sẵn — album cũ)
      console.warn('[photo-download] token/perm failed:', e.message || e);
    }

    res.setHeader('Cache-Control', 'private, max-age=300');
    res.redirect(302, `https://drive.google.com/uc?export=download&id=${driveId}&confirm=t`);
  } catch (err) {
    console.error('[photo-download]', albumId, photoId, err.message || err);
    return res.status(502).json({ error: 'server_error', message: err.message || err });
  }
};
