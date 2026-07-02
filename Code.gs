/**
 * Lam Miên Studio — Apps Script cho Sheet Vận hành (v2: đa cơ sở + mô tả lịch đầy đủ)
 * Gắn: Extensions ▸ Apps Script ▸ dán file này ▸ Save.
 *
 *   • Menu "⚙️ Lam Miên"                         (onOpen)
 *   • Tự sinh Mã đơn + ngày tạo khi nhập khách    (onEdit)
 *   • Đồng bộ lịch chụp → Calendar (mô tả đẹp)    (syncCalendar)
 *   • Nhắc đơn sắp tới deadline                    (dailyDeadlineAlert)
 */

// ===== CẤU HÌNH =====
var CALENDAR_ID = 'primary';       // 'primary' = lịch chính. Hoặc dán ID lịch studio chung.
var NOTIFY_EMAIL = '';             // email nhận nhắc deadline (để trống = tắt).
var DEFAULT_DURATION_MIN = 120;    // thời lượng buổi chụp mặc định (phút).
var ORDER_PREFIX = 'HD';           // tiền tố mã đơn: HD0011, HD0012...
var FOOTER = 'Đi làm đúng giờ, đọc kĩ thông tin nha các tình iêu';
var SALE_SHEET_ID = '';            // >>> DÁN ID FILE SALE (Lam-Mien-NhapLieu-Sale) vào đây.

// Cột DonHang (1-based)
var C = { row0:4, ma:1, ngayTao:2, sale:3, ten:4, sdt:5, nguon:6, goiMa:7, goiTen:8,
          concept:9, ngayChup:10, gioBD:11, gioKT:12, coSo:13, makeup:14, photo:15,
          retouch:16, gia:17, giam:18, phuThu:19, dt:20, coc:21, conLai:22, ttDon:23,
          ttTT:24, deadline:25, link:26, ghiChu:27, eventId:28, sync:29, last:29 };

function onOpen() {
  SpreadsheetApp.getUi().createMenu('⚙️ Lam Miên')
    .addItem('⬇️ Nhập đơn từ Sale', 'importFromSale')
    .addItem('📅 Đồng bộ Lịch chụp', 'syncCalendar')
    .addItem('🔔 Kiểm tra deadline hôm nay', 'dailyDeadlineAlert')
    .addSeparator().addItem('ℹ️ Hướng dẫn', 'showHelp').addToUi();
}

// ---- Kéo đơn từ file Sale về DonHang (upsert theo Mã đơn, giữ nguyên cột công thức) ----
function importFromSale() {
  if (!SALE_SHEET_ID) { toast_('Chưa cấu hình SALE_SHEET_ID ở đầu file Code.gs'); return; }
  var src;
  try { src = SpreadsheetApp.openById(SALE_SHEET_ID).getSheetByName('NhapDon'); }
  catch (e) { toast_('Không mở được file Sale. Kiểm tra SALE_SHEET_ID & quyền chia sẻ.'); return; }
  if (!src) { toast_('Không thấy tab NhapDon trong file Sale.'); return; }
  var dst = SpreadsheetApp.getActive().getSheetByName('DonHang');

  var sLast = src.getLastRow();
  if (sLast < C.row0) { toast_('File Sale chưa có đơn.'); return; }
  var sData = src.getRange(C.row0, 1, sLast - C.row0 + 1, C.last).getValues();

  var dLast = dst.getLastRow();
  var dCol = dst.getRange(C.row0, C.ma, Math.max(dLast - C.row0 + 1, 1), 1).getValues();
  var map = {}, firstEmpty = -1;
  for (var i = 0; i < dCol.length; i++) {
    var v = dCol[i][0];
    if (v) map[v] = C.row0 + i;
    else if (firstEmpty < 0) firstEmpty = C.row0 + i;
  }
  if (firstEmpty < 0) firstEmpty = C.row0 + dCol.length;

  // Bỏ qua các cột công thức của file tổng: H(8) Tên gói, Q(17) Giá, T(20) Doanh thu, V(22) Còn lại
  var segs = [[1, 7], [9, 16], [18, 19], [21, 21], [23, 29]];
  var added = 0, upd = 0;
  for (var r = 0; r < sData.length; r++) {
    var ma = sData[r][C.ma - 1];
    if (!ma) continue;
    var target = map[ma];
    if (target) upd++; else { target = firstEmpty++; map[ma] = target; added++; }
    for (var s = 0; s < segs.length; s++) {
      var a = segs[s][0], b = segs[s][1];
      dst.getRange(target, a, 1, b - a + 1).setValues([sData[r].slice(a - 1, b)]);
    }
  }
  toast_('Nhập từ Sale: ' + added + ' đơn mới, ' + upd + ' cập nhật.');
}
function showHelp() {
  SpreadsheetApp.getUi().alert(
    'Lam Miên — Vận hành\n\n' +
    '• Nhập đơn ở tab DonHang; gõ Tên khách sẽ tự sinh Mã đơn (' + ORDER_PREFIX + '####).\n' +
    '• "Đồng bộ Lịch" đẩy buổi chụp lên Google Calendar kèm mô tả đầy đủ.\n' +
    '• Cơ sở/chi nhánh sửa ở tab DanhMuc (bảng F).\n' +
    '• Lương & Báo cáo tự tính bằng công thức.');
}

// ---- Tự sinh Mã đơn ----
function onEdit(e) {
  try {
    var sh = e.range.getSheet();
    if (sh.getName() !== 'DonHang') return;
    var r = e.range.getRow(), col = e.range.getColumn();
    if (col !== C.ten || r < C.row0 || !e.range.getValue()) return;
    var maCell = sh.getRange(r, C.ma);
    if (!maCell.getValue()) maCell.setValue(nextOrderId_(sh));
    var nt = sh.getRange(r, C.ngayTao);
    if (!nt.getValue()) nt.setValue(new Date());
  } catch (err) {}
}
function nextOrderId_(sh) {
  var n = Math.max(sh.getLastRow() - C.row0 + 1, 1);
  var vals = sh.getRange(C.row0, C.ma, n, 1).getValues();
  var max = 0;
  for (var i = 0; i < vals.length; i++) {
    var m = String(vals[i][0] || '').match(new RegExp('^' + ORDER_PREFIX + '(\\d+)$'));
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return ORDER_PREFIX + ('0000' + (max + 1)).slice(-4);
}

// ---- Đồng bộ Google Calendar ----
function syncCalendar() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName('DonHang');
  var cal = CALENDAR_ID === 'primary'
    ? CalendarApp.getDefaultCalendar() : CalendarApp.getCalendarById(CALENDAR_ID);
  if (!cal) { toast_('Không tìm thấy lịch. Kiểm tra CALENDAR_ID.'); return; }
  var lastRow = sh.getLastRow();
  if (lastRow < C.row0) { toast_('Chưa có đơn.'); return; }
  var data = sh.getRange(C.row0, 1, lastRow - C.row0 + 1, C.last).getValues();
  var created = 0, updated = 0;

  for (var i = 0; i < data.length; i++) {
    var row = data[i], sheetRow = C.row0 + i;
    var ma = row[C.ma - 1], ngay = row[C.ngayChup - 1];
    if (!ma || !(ngay instanceof Date)) continue;
    if (row[C.ttDon - 1] === 'Huỷ') continue;

    var start = combine_(ngay, row[C.gioBD - 1]);
    var end = row[C.gioKT - 1] instanceof Date ? combine_(ngay, row[C.gioKT - 1])
              : new Date(start.getTime() + DEFAULT_DURATION_MIN * 60000);
    if (end <= start) end = new Date(start.getTime() + DEFAULT_DURATION_MIN * 60000);

    var title = (row[C.ten - 1] || 'Khách') + ' – ' + (row[C.goiTen - 1] || '') +
                ' (' + (row[C.coSo - 1] || '') + ')';
    var desc = buildDesc_(row);
    var evId = row[C.eventId - 1], ev = null;
    if (evId) { try { ev = cal.getEventById(evId); } catch (er) { ev = null; } }

    if (ev) {
      ev.setTitle(title); ev.setTime(start, end);
      ev.setLocation(row[C.coSo - 1] || ''); ev.setDescription(desc);
      updated++;
    } else {
      ev = cal.createEvent(title, start, end,
        { location: row[C.coSo - 1] || '', description: desc });
      sh.getRange(sheetRow, C.eventId).setValue(ev.getId());
      created++;
    }
    sh.getRange(sheetRow, C.sync).setValue('✓ ' +
      Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'dd/MM HH:mm'));
  }
  toast_('Đồng bộ xong: ' + created + ' mới, ' + updated + ' cập nhật.');
}

function buildDesc_(row) {
  var line = '━━━━━━━━━━━━━━━━━━━━━━━━';
  var L = [];
  L.push(line);
  L.push('📋 THÔNG TIN LỊCH CHỤP');
  L.push(line);
  L.push('');
  L.push('🧾 Mã HĐ      : ' + (row[C.ma - 1] || ''));
  L.push('👤 Khách hàng : ' + (row[C.ten - 1] || ''));
  L.push('📞 Liên hệ    : ' + (row[C.sdt - 1] || ''));
  L.push('💼 Dịch vụ    : ' + (row[C.goiTen - 1] || ''));
  L.push('📍 Cơ sở      : ' + (row[C.coSo - 1] || ''));
  L.push('🏷️ Trạng thái : ' + (row[C.ttDon - 1] || ''));
  L.push('');
  L.push('━━ 💰 TÀI CHÍNH ━━');
  L.push('💵 Tổng giá trị : ' + vnd_(row[C.dt - 1]));
  L.push('✅ Đã cọc       : ' + vnd_(row[C.coc - 1]));
  L.push('⏳ Còn lại      : ' + vnd_(row[C.conLai - 1]));
  L.push('');
  L.push('━━ 🎬 NHÂN SỰ ━━');
  L.push('📸 Photo     : ' + (row[C.photo - 1] || ''));
  L.push('💄 Makeup    : ' + (row[C.makeup - 1] || ''));
  L.push('🖌️ Retoucher : ' + (row[C.retouch - 1] || ''));
  L.push('');
  L.push('━━ ✍️ GHI CHÚ CONCEPT ━━');
  L.push(row[C.concept - 1] || '(chưa có)');
  if (row[C.link - 1]) { L.push(''); L.push('🔗 Album: ' + row[C.link - 1]); }
  L.push('');
  L.push(line);
  L.push('💌 ' + FOOTER);
  return L.join('\n');
}

function vnd_(n) {
  if (n === '' || n === null || isNaN(n)) return '0 đ';
  return Math.round(Number(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' đ';
}
function combine_(dateVal, timeVal) {
  var d = new Date(dateVal);
  if (timeVal instanceof Date) d.setHours(timeVal.getHours(), timeVal.getMinutes(), 0, 0);
  else d.setHours(9, 0, 0, 0);
  return d;
}

// ---- Nhắc deadline ----
function dailyDeadlineAlert() {
  var sh = SpreadsheetApp.getActive().getSheetByName('DonHang');
  var lastRow = sh.getLastRow();
  if (lastRow < C.row0) return;
  var data = sh.getRange(C.row0, 1, lastRow - C.row0 + 1, C.last).getValues();
  var now = new Date(); now.setHours(0, 0, 0, 0);
  var soon = [];
  for (var i = 0; i < data.length; i++) {
    var r = data[i], dl = r[C.deadline - 1], st = r[C.ttDon - 1];
    if (!(dl instanceof Date)) continue;
    if (st === 'Đã giao' || st === 'Hoàn thành' || st === 'Huỷ') continue;
    var days = Math.floor((dl - now) / 86400000);
    if (days <= 3) soon.push('• ' + r[C.ma - 1] + ' — ' + r[C.ten - 1] + ' — hạn ' +
      Utilities.formatDate(dl, Session.getScriptTimeZone(), 'dd/MM') +
      (days < 0 ? ' (ĐÃ TRỄ)' : ' (' + days + ' ngày)'));
  }
  if (NOTIFY_EMAIL && soon.length)
    MailApp.sendEmail(NOTIFY_EMAIL, '[Lam Miên] ' + soon.length + ' đơn sắp tới deadline', soon.join('\n'));
  toast_(soon.length + ' đơn sắp/đã tới hạn.');
}

function toast_(m) { SpreadsheetApp.getActive().toast(m, 'Lam Miên', 6); }
