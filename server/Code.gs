/**
 * SỔ ĐIỂM TỰ ĐỘNG CHO ĐỀ ÔN TẬP SỐ 01 – SINH HỌC 10
 * Dán toàn bộ tệp này vào Google Apps Script gắn với bảng tính Google Sheets.
 * Hướng dẫn chi tiết ở README.md, mục "Lưu điểm vào Google Sheets".
 */

// Đổi mật khẩu này thành một cụm riêng của bạn. Cần mật khẩu mới xem hoặc xóa được điểm.
var ADMIN_PASS = 'doi-mat-khau-nay';

var SHEET_NAME = 'Diem';
var HEADERS = [
  'Mã', 'Thời gian nộp (giờ máy học sinh)', 'Thời gian nhận', 'Lớp', 'STT',
  'Điểm', 'Phần I', 'Phần II', 'Phần III',
  'Đúng trọn vẹn', 'Đúng một phần', 'Sai', 'Bỏ trống',
  'Lần nộp', 'Chế độ làm', 'Số câu', 'Thiết bị'
];

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
  }
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#1b365d').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 200);
  }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function num_(v) {
  if (typeof v === 'number') return v;
  return String(v == null ? '' : v).replace(',', '.');
}

function doGet(e) {
  return json_({ ok: true, message: 'Sổ điểm đang chạy. Dùng trang giao-vien.html để xem điểm.' });
}

function doPost(e) {
  var data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'Du lieu khong hop le' });
  }
  var action = data.action;

  if (action === 'save') return saveAttempt_(data);
  if (action === 'list') return listAttempts_(data);
  if (action === 'delete') return deleteAttempts_(data);
  return json_({ ok: false, error: 'Hanh dong khong ho tro' });
}

function saveAttempt_(d) {
  if (!d.cls || !d.stt) return json_({ ok: false, error: 'Thieu lop hoac STT' });
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = getSheet_();
    var id = Utilities.getUuid();
    var ua = '';
    try { ua = String(d.ua || '').slice(0, 120); } catch (e) {}
    sh.appendRow([
      id,
      d.at ? new Date(d.at) : new Date(),
      new Date(),
      String(d.cls),
      Number(d.stt) || d.stt,
      num_(d.score), num_(d.p1), num_(d.p2), num_(d.p3),
      Number(d.correct) || 0, Number(d.partial) || 0, Number(d.wrong) || 0, Number(d.blank) || 0,
      Number(d.attempt) || 1,
      String(d.mode || 'Toàn đề'),
      Number(d.exam) || 40,
      ua
    ]);
    return json_({ ok: true, id: id });
  } finally {
    lock.releaseLock();
  }
}

function readAll_() {
  var sh = getSheet_();
  var last = sh.getLastRow();
  if (last < 2) return [];
  var values = sh.getRange(2, 1, last - 1, HEADERS.length).getValues();
  var out = [];
  values.forEach(function (r, i) {
    if (!r[0]) return;
    out.push({
      row: i + 2,
      id: r[0],
      at: r[1] instanceof Date ? r[1].toISOString() : String(r[1]),
      received: r[2] instanceof Date ? r[2].toISOString() : String(r[2]),
      cls: String(r[3]),
      stt: r[4],
      score: r[5], p1: r[6], p2: r[7], p3: r[8],
      correct: r[9], partial: r[10], wrong: r[11], blank: r[12],
      attempt: r[13], mode: r[14], exam: r[15]
    });
  });
  return out;
}

function checkPass_(d) {
  return String(d.pass || '') === String(ADMIN_PASS);
}

function listAttempts_(d) {
  if (!checkPass_(d)) return json_({ ok: false, error: 'Sai mat khau' });
  return json_({ ok: true, items: readAll_() });
}

function deleteAttempts_(d) {
  if (!checkPass_(d)) return json_({ ok: false, error: 'Sai mat khau' });
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = getSheet_();
    var last = sh.getLastRow();
    if (last < 2) return json_({ ok: true, deleted: 0 });
    if (d.all === true) {
      sh.deleteRows(2, last - 1);
      return json_({ ok: true, deleted: last - 1 });
    }
    var ids = {};
    (d.ids || []).forEach(function (id) { ids[String(id)] = true; });
    if (!Object.keys(ids).length) return json_({ ok: true, deleted: 0 });
    var values = sh.getRange(2, 1, last - 1, 1).getValues();
    var deleted = 0;
    for (var r = values.length - 1; r >= 0; r--) {
      if (ids[String(values[r][0])]) { sh.deleteRow(r + 2); deleted++; }
    }
    return json_({ ok: true, deleted: deleted });
  } finally {
    lock.releaseLock();
  }
}
