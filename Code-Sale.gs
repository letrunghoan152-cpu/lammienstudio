/**
 * Lam Miên — Apps Script cho FILE SALE (Lam-Mien-NhapLieu-Sale)
 * Gắn vào file Sale: Extensions ▸ Apps Script ▸ dán ▸ Save.
 *
 *   • Tự sinh Mã HĐ khi nhập Tên khách   (onEdit)
 *   • Đồng bộ lịch chụp → LỊCH STUDIO chung (syncCalendar)
 *
 * Sale KHÔNG truy cập file tổng. Chủ studio kéo dữ liệu về bằng "Nhập đơn từ Sale".
 */

// ===== CẤU HÌNH =====
var CALENDAR_ID = 'primary';   // >>> DÁN ID LỊCH STUDIO CHUNG vào đây (xem hướng dẫn). 'primary' = lịch cá nhân của sale.
var DEFAULT_DURATION_MIN = 120;
var ORDER_PREFIX = 'HD';
var FOOTER = 'Đi làm đúng giờ, đọc kĩ thông tin nha các tình iêu';
var SHEET = 'NhapDon';

var C = { row0:4, ma:1, ngayTao:2, sale:3, ten:4, sdt:5, nguon:6, goiMa:7, goiTen:8,
          concept:9, ngayChup:10, gioBD:11, gioKT:12, coSo:13, makeup:14, photo:15,
          retouch:16, gia:17, giam:18, phuThu:19, dt:20, coc:21, conLai:22, ttDon:23,
          ttTT:24, deadline:25, link:26, ghiChu:27, eventId:28, sync:29, last:29 };

function onOpen() {
  SpreadsheetApp.getUi().createMenu('⚙️ Lam Miên')
    .addItem('📅 Đồng bộ Lịch chụp', 'syncCalendar')
    .addSeparator().addItem('ℹ️ Hướng dẫn', 'showHelp').addToUi();
}
function showHelp() {
  SpreadsheetApp.getUi().alert(
    'Nhập đơn (Sale)\n\n' +
    '• Gõ Tên khách ở tab NhapDon → tự sinh Mã HĐ.\n' +
    '• Điền đủ thông tin, chọn Cơ sở / Gói / Nhân sự từ dropdown.\n' +
    '• Bấm "Đồng bộ Lịch" để đẩy buổi chụp lên lịch studio.\n\n' +
    'Chủ studio sẽ tự lấy đơn về file tổng — bạn không cần làm gì thêm.');
}

function onEdit(e) {
  try {
    var sh = e.range.getSheet();
    if (sh.getName() !== SHEET) return;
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

function syncCalendar() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(SHEET);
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
      ev.setLocation(row[C.coSo - 1] || ''); ev.setDescription(desc); updated++;
    } else {
      ev = cal.createEvent(title, start, end, { location: row[C.coSo - 1] || '', description: desc });
      sh.getRange(sheetRow, C.eventId).setValue(ev.getId()); created++;
    }
    sh.getRange(sheetRow, C.sync).setValue('✓ ' +
      Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'dd/MM HH:mm'));
  }
  toast_('Đồng bộ xong: ' + created + ' mới, ' + updated + ' cập nhật.');
}

function buildDesc_(row) {
  var line = '━━━━━━━━━━━━━━━━━━━━━━━━', L = [];
  L.push(line); L.push('📋 THÔNG TIN LỊCH CHỤP'); L.push(line); L.push('');
  L.push('🧾 Mã HĐ      : ' + (row[C.ma - 1] || ''));
  L.push('👤 Khách hàng : ' + (row[C.ten - 1] || ''));
  L.push('📞 Liên hệ    : ' + (row[C.sdt - 1] || ''));
  L.push('💼 Dịch vụ    : ' + (row[C.goiTen - 1] || ''));
  L.push('📍 Cơ sở      : ' + (row[C.coSo - 1] || ''));
  L.push('🏷️ Trạng thái : ' + (row[C.ttDon - 1] || '')); L.push('');
  L.push('━━ 💰 TÀI CHÍNH ━━');
  L.push('💵 Tổng giá trị : ' + vnd_(row[C.dt - 1]));
  L.push('✅ Đã cọc       : ' + vnd_(row[C.coc - 1]));
  L.push('⏳ Còn lại      : ' + vnd_(row[C.conLai - 1])); L.push('');
  L.push('━━ 🎬 NHÂN SỰ ━━');
  L.push('📸 Photo     : ' + (row[C.photo - 1] || ''));
  L.push('💄 Makeup    : ' + (row[C.makeup - 1] || ''));
  L.push('🖌️ Retoucher : ' + (row[C.retouch - 1] || '')); L.push('');
  L.push('━━ ✍️ GHI CHÚ CONCEPT ━━');
  L.push(row[C.concept - 1] || '(chưa có)');
  if (row[C.link - 1]) { L.push(''); L.push('🔗 Album: ' + row[C.link - 1]); }
  L.push(''); L.push(line); L.push('💌 ' + FOOTER);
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
function toast_(m) { SpreadsheetApp.getActive().toast(m, 'Lam Miên', 6); }
