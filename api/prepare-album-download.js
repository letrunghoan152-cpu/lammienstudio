// POST /api/prepare-album-download
// Body: { albumId }
// Headers: x-token (studio auth)
// Response: { downloadUrl, expiresAt, totalFiles, reused }
// Tạo folder tạm trên Drive của studio, copy ảnh vào, set anyone:reader

const { supa, configured, gateValid } = require('./_supa');
const { getValidDriveToken } = require('./_driveToken');

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;

module.exports.config = { maxDuration: 60 };

async function sb(path, opts = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...opts,
    headers: {
      apikey: SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { ok: res.ok, status: res.status, data };
}

async function driveGet(path, token, params = {}) {
  const url = new URL(`${DRIVE_API}${path}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url.toString(), { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Drive GET ${path} → ${res.status}: ${await res.text()}`);
  return res.json();
}

async function drivePost(path, token, body) {
  const res = await fetch(`${DRIVE_API}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text();
    console.error(`[DRIVE POST] ${path} failed:`, res.status, errText);
    throw new Error(`Drive POST ${path} → ${res.status}: ${errText}`);
  }
  return res.json();
}

async function driveDelete(path, token) {
  const res = await fetch(`${DRIVE_API}${path}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 404) {
    console.warn(`[prepare-download] Drive DELETE ${path} → ${res.status}`);
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  if (!configured()) {
    return res.status(503).json({ error: 'Chưa cấu hình máy chủ' });
  }

  try {
    const { albumId, photoIds, gate } = req.body || {};
    if (!albumId) {
      return res.status(400).json({ error: 'missing_albumId' });
    }

    // === Lấy album (để check quyền + map photoIds → driveId) ===
    const albumRes = await sb(`albums?id=eq.${encodeURIComponent(albumId)}&limit=1&select=data`);
    if (!albumRes.ok || !albumRes.data?.[0]) {
      return res.status(404).json({ error: 'album_not_found' });
    }
    const albumData = albumRes.data[0].data || {};

    // Guest-accessible: không cần studio login, nhưng tôn trọng quyền album.
    if (albumData.allowDownload === false) {
      return res.status(403).json({ error: 'download_disabled', message: 'Album này không cho phép tải về' });
    }
    if (albumData.lockPhone && !gateValid(albumId, albumData, gate)) {
      return res.status(401).json({ error: 'gate_required', message: 'Cần xác thực số điện thoại' });
    }

    // Chỉ copy các ảnh được chọn (nếu client gửi photoIds) → map sang driveId thật.
    const wantDriveIds = Array.isArray(photoIds) && photoIds.length
      ? new Set(
          (albumData.photos || [])
            .filter(p => photoIds.includes(p.id) || photoIds.includes(p.driveId))
            .map(p => p.driveId || p.id)
        )
      : null;

    // Lấy Drive token
    let accessToken;
    try {
      accessToken = await getValidDriveToken();
    } catch (e) {
      return res.status(503).json({ error: 'drive_disconnected', message: e.message });
    }

    // === Cleanup: xóa folder tạm hết hạn ===
    try {
      const expiredRes = await sb('temp_download_folders?expires_at=lt.now()&deleted_at=is.null&select=id,temp_folder_id');
      if (expiredRes.ok && Array.isArray(expiredRes.data)) {
        await Promise.allSettled(
          expiredRes.data.map(async (row) => {
            // Xóa folder trên Drive
            await driveDelete(`/files/${row.temp_folder_id}`, accessToken).catch(() => {});
            // Mark as deleted trong DB
            await sb(`temp_download_folders?id=eq.${row.id}`, {
              method: 'PATCH',
              headers: { Prefer: 'return=minimal' },
              body: JSON.stringify({ deleted_at: new Date().toISOString() }),
            });
          })
        );
      }
    } catch (e) {
      console.warn('[prepare-download] Cleanup error (non-fatal):', e.message);
    }

    // === Reuse: tìm folder tạm còn hạn cho album này ===
    // Chỉ tái dùng khi tải FULL album (không có subset photoIds) để tránh trả nhầm
    // folder chỉ chứa 1 phần ảnh.
    if (!wantDriveIds) {
      const reuseRes = await sb(
        `temp_download_folders?album_id=eq.${encodeURIComponent(albumId)}&expires_at=gt.now()&deleted_at=is.null&order=created_at.desc&limit=1`
      );
      if (reuseRes.ok && reuseRes.data?.[0]) {
        const ex = reuseRes.data[0];
        return res.status(200).json({
          downloadUrl: ex.download_url,
          expiresAt: ex.expires_at,
          totalFiles: null,
          reused: true,
        });
      }
    }

    const sourceFolderId = albumData.folderId;
    if (!sourceFolderId) {
      return res.status(400).json({ error: 'no_drive_folder', message: 'Album chưa có Drive folder' });
    }

    const albumName = albumData.name || 'Album';

    // === List files trong source folder ===
    const allFiles = [];
    let pageToken = null;
    do {
      const params = {
        q: `'${sourceFolderId}' in parents and trashed = false`,
        fields: 'nextPageToken,files(id,name,mimeType)',
        pageSize: '1000',
      };
      if (pageToken) params.pageToken = pageToken;

      const page = await driveGet('/files', accessToken, params);
      if (page.files) allFiles.push(...page.files);
      pageToken = page.nextPageToken || null;
    } while (pageToken);

    // Nếu client chỉ muốn tải ảnh đã chọn → lọc theo driveId.
    const filesToCopy = wantDriveIds
      ? allFiles.filter(f => wantDriveIds.has(f.id))
      : allFiles;

    if (filesToCopy.length === 0) {
      return res.status(400).json({ error: 'no_files_in_folder', message: 'Không tìm thấy ảnh trong folder' });
    }

    // === Tạo folder tạm ===
    const today = new Date().toLocaleDateString('vi-VN');
    const tempFolder = await drivePost('/files', accessToken, {
      name: `${albumName} - ${today}`,
      mimeType: 'application/vnd.google-apps.folder',
    });
    const tempFolderId = tempFolder.id;

    // === Set folder PUBLIC FIRST (before copying, so files inherit permission) ===
    try {
      await drivePost(`/files/${tempFolderId}/permissions`, accessToken, {
        role: 'reader',
        type: 'anyone',
        allowFileDiscovery: false,
      });
    } catch (e) {
      console.error('[prepare-download] Set folder public FAILED:', e.message, e);
      // Continue anyway - file might still be accessible
    }

    // === Copy files theo batch (10 files/batch) ===
    const BATCH_SIZE = 10;
    let copiedCount = 0;
    const failedFiles = [];

    for (let i = 0; i < filesToCopy.length; i += BATCH_SIZE) {
      const batch = filesToCopy.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map((file) =>
          fetch(`${DRIVE_API}/files/${file.id}/copy`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ parents: [tempFolderId] }),
          }).then(async (r) => {
            if (!r.ok) {
              failedFiles.push(file.name);
              console.warn(`[prepare-download] Copy ${file.id} failed: ${r.status}`);
            } else {
              const copied = await r.json();
              copiedCount++;

              // Set mỗi file public (reader:anyone)
              try {
                await fetch(`${DRIVE_API}/files/${copied.id}/permissions`, {
                  method: 'POST',
                  headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    role: 'reader',
                    type: 'anyone',
                  }),
                });
              } catch (e) {
                console.warn(`[prepare-download] Set file ${copied.id} public failed:`, e.message);
              }
            }
          })
        )
      );

      results.forEach((r) => {
        if (r.status === 'rejected') {
          console.warn('[prepare-download]', r.reason?.message);
        }
      });
    }

    // === Lưu vào DB ===
    const downloadUrl = `https://drive.google.com/drive/folders/${tempFolderId}?usp=sharing`;
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    // Subset (ảnh đã chọn) lưu dưới key có hậu tố ':sel' để lần tải FULL sau không
    // reuse nhầm folder thiếu ảnh. Cleanup 24h dựa trên expires_at nên vẫn dọn được.
    await sb('temp_download_folders', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        album_id: wantDriveIds ? `${albumId}:sel:${Date.now()}` : albumId,
        temp_folder_id: tempFolderId,
        download_url: downloadUrl,
        expires_at: expiresAt,
      }),
    });

    return res.status(200).json({
      downloadUrl,
      expiresAt,
      totalFiles: copiedCount,
      reused: false,
      failedCount: failedFiles.length,
    });
  } catch (e) {
    console.error('[prepare-download]', e.message || e);
    return res.status(500).json({ error: 'server_error', message: e.message || e });
  }
};
