// api/_driveToken.js — Helper lấy + refresh Drive access token của studio
// Token lưu trong app_config table (studio_drive key, JSONB value)
// Tự động refresh khi hết hạn (cache in-memory 5 phút)

const { supa, getConfig, setConfig } = require('./_supa');

let _cache = { token: null, exp: 0 };

async function getValidDriveToken() {
  const now = Date.now();
  const MARGIN = 60000; // 1 phút safety margin

  if (_cache.token && now < _cache.exp - MARGIN) {
    return _cache.token;
  }

  const cfg = await getConfig('studio_drive');
  if (!cfg || !cfg.refresh_token) {
    throw new Error('Studio chưa kết nối Google Drive. Vui lòng kết nối trong Cài đặt.');
  }

  const cid = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const secret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  if (!cid || !secret) {
    throw new Error('Chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET');
  }

  try {
    const body = new URLSearchParams({
      client_id: cid,
      client_secret: secret,
      refresh_token: cfg.refresh_token,
      grant_type: 'refresh_token',
    });

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error_description || err.error || 'Refresh token failed');
    }

    const tok = await res.json();
    if (!tok.access_token) {
      throw new Error('Không nhận được access token');
    }

    const expiresIn = tok.expires_in || 3600;
    const expireTime = now + expiresIn * 1000;

    // Cache in-memory
    _cache = { token: tok.access_token, exp: expireTime };

    // Cập nhật expires_at trong database (optional, để biết khi nào hết hạn)
    try {
      await setConfig('studio_drive', {
        ...cfg,
        refresh_token: cfg.refresh_token,
        email: cfg.email || '',
        connectedAt: cfg.connectedAt || Date.now(),
        token_expires_at: new Date(expireTime).toISOString(),
      });
    } catch (e) {
      console.warn('[driveToken] Failed to update token expiry in DB:', e.message);
    }

    return tok.access_token;
  } catch (e) {
    console.error('[driveToken]', e.message);
    throw e;
  }
}

module.exports = { getValidDriveToken };
