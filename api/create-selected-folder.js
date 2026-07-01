// POST /api/create-selected-folder
// Body: { albumId, gate? }
// Tạo subfolder "Ảnh đã chọn" TRONG folder Drive của album, copy các ảnh khách đã
// chọn vào đó (để studio lấy đi hậu kỳ). Idempotent qua data.selectedFolderId.
// Best-effort: gọi sau khi khách chốt (fire-and-forget) hoặc backfill album cũ.

const { supa, configured, gateValid, getStudioDriveAccessToken, casUpdateAlbum } = require('./_supa');

const DRIVE_API = 'https://www.googleapis.com/drive/v3';

module.exports.config = { maxDuration: 60 };

async function driveVerifyFolder(folderId, token) {
  // Trả true nếu folder còn tồn tại (chưa bị xoá).
  try {
    const res = await fetch(`${DRIVE_API}/files/${folderId}?fields=id,trashed&supportsAllDrives=true`, {
      headers: { Authorization: 'Bearer ' + token },
    });
    if (!res.ok) return false;
    const f = await res.json();
    return f && !f.trashed;
  } catch { return false; }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  if (!configured()) return res.status(503).json({ error: 'Chưa cấu hình máy chủ' });

  try {
    const { albumId, gate } = req.body || {};
    if (!albumId) return res.status(400).json({ error: 'missing_albumId' });

    // Lấy album
    const rows = await supa(`albums?id=eq.${encodeURIComponent(albumId)}&select=data`);
    if (!rows || !rows.length) return res.status(404).json({ error: 'album_not_found' });
    const data = rows[0].data || {};

    // Album khoá SĐT: cần gate hợp lệ (endpoint được gọi ngay sau khi khách chốt)
    if (data.lockPhone && !gateValid(albumId, data, gate)) {
      return res.status(401).json({ error: 'gate_required' });
    }

    const sourceFolderId = data.folderId;
    if (!sourceFolderId) return res.status(400).json({ error: 'no_drive_folder' });

    // Ảnh đã chọn
    const selected = (data.photos || []).filter(p => p.review === 'selected' || p.selected);
    if (!selected.length) return res.status(400).json({ error: 'no_selected_photos' });

    // Token studio
    let tok;
    try { tok = await getStudioDriveAccessToken(); }
    catch (e) { return res.status(503).json({ error: 'drive_disconnected', message: e.message || e }); }

    // Idempotent: nếu đã có folder ảnh chọn còn tồn tại → trả về luôn (đồng bộ nếu thiếu ảnh)
    let selFolderId = data.selectedFolderId;
    if (selFolderId && !(await driveVerifyFolder(selFolderId, tok.access_token))) {
      selFolderId = null; // folder cũ đã bị xoá → tạo lại
    }

    if (!selFolderId) {
      // Tạo subfolder "Ảnh đã chọn" trong folder album
      const mkRes = await fetch(`${DRIVE_API}/files?supportsAllDrives=true`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + tok.access_token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Ảnh đã chọn',
          mimeType: 'application/vnd.google-apps.folder',
          parents: [sourceFolderId],
        }),
      });
      if (!mkRes.ok) {
        return res.status(502).json({ error: 'create_folder_failed', message: await mkRes.text() });
      }
      selFolderId = (await mkRes.json()).id;
    }

    // Danh sách file đã có trong folder ảnh chọn (tránh copy trùng khi backfill/gọi lại)
    const existingNames = new Set();
    try {
      let pageToken = null;
      do {
        const url = new URL(`${DRIVE_API}/files`);
        url.searchParams.set('q', `'${selFolderId}' in parents and trashed=false`);
        url.searchParams.set('fields', 'nextPageToken,files(name)');
        url.searchParams.set('pageSize', '1000');
        url.searchParams.set('supportsAllDrives', 'true');
        if (pageToken) url.searchParams.set('pageToken', pageToken);
        const r = await fetch(url.toString(), { headers: { Authorization: 'Bearer ' + tok.access_token } });
        if (!r.ok) break;
        const j = await r.json();
        (j.files || []).forEach(f => existingNames.add(f.name));
        pageToken = j.nextPageToken || null;
      } while (pageToken);
    } catch { /* bỏ qua — cùng lắm copy trùng */ }

    // Copy ảnh đã chọn vào folder (batch song song)
    const BATCH = 10;
    let copied = 0;
    const failed = [];
    for (let i = 0; i < selected.length; i += BATCH) {
      const batch = selected.slice(i, i + BATCH);
      await Promise.allSettled(batch.map(async (p) => {
        const driveId = p.driveId || p.id;
        const name = p.name || driveId;
        if (existingNames.has(name)) { copied++; return; } // đã có
        const r = await fetch(`${DRIVE_API}/files/${driveId}/copy?supportsAllDrives=true`, {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + tok.access_token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ parents: [selFolderId], name }),
        });
        if (r.ok) copied++;
        else { failed.push(name); console.warn('[sel-folder] copy fail', driveId, r.status); }
      }));
    }

    const folderUrl = `https://drive.google.com/drive/folders/${selFolderId}`;

    // Lưu selectedFolderId/url vào album (CAS an toàn, không đè lựa chọn khác)
    await casUpdateAlbum(albumId, (cur) => {
      const d = cur || data;
      d.selectedFolderId = selFolderId;
      d.selectedFolderUrl = folderUrl;
      d.selectedFolderAt = Date.now();
      d.selectedFolderCount = copied;
      return d;
    }).catch(e => console.warn('[sel-folder] save meta failed:', e.message || e));

    return res.status(200).json({
      ok: true,
      folderId: selFolderId,
      folderUrl,
      total: selected.length,
      copied,
      failed: failed.length,
    });
  } catch (e) {
    console.error('[create-selected-folder]', e.message || e);
    return res.status(500).json({ error: 'server_error', message: e.message || e });
  }
};
