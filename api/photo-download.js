// GET /api/photo-download?fileId=xxx&albumId=yyy
// Redirect 302 tới Drive download link (file đã anyone:reader trong folder tạm)

const { configured } = require('./_supa');

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  if (!configured()) {
    return res.status(503).json({ error: 'Chưa cấu hình máy chủ' });
  }

  const { fileId, albumId } = req.query || {};
  if (!fileId || !albumId) {
    return res.status(400).json({ error: 'missing_params', message: 'Cần fileId và albumId' });
  }

  // Note: Không verify ownership vì file đã public (anyone:reader) trên Drive
  // Cơ chế bảo mật: folder tạm được tạo động, không public toàn cầu
  // (user phải lấy URL từ album để access)

  const downloadUrl = `https://drive.google.com/uc?export=download&id=${fileId}&confirm=t`;

  res.setHeader('Cache-Control', 'private, max-age=300');
  res.redirect(302, downloadUrl);
};
