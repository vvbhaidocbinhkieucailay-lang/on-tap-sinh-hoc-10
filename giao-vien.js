(function () {
  var LS_ENDPOINT = "sh10_admin_endpoint";
  var SS_PASS = "sh10_admin_pass";
  var items = [];
  var selected = {};
  var pendingDelete = null;

  function $(id) { return document.getElementById(id); }
  function el(id) { return $(id); }

  function toast(msg) {
    var t = el("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("show"); }, 2400);
  }

  function endpoint() { return el("inp-endpoint").value.trim(); }
  function pass() { return el("inp-pass").value; }

  function post(payload) {
    var url = endpoint();
    if (!url) return Promise.reject(new Error("Chưa có đường dẫn Web App"));
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); });
  }

  function fmtScore(v) {
    var n = typeof v === "number" ? v : parseFloat(String(v).replace(",", "."));
    if (isNaN(n)) return String(v == null ? "" : v);
    return n.toFixed(2).replace(".", ",");
  }

  function fmtTime(v) {
    if (!v) return "";
    var d = new Date(v);
    if (isNaN(d.getTime())) return String(v);
    return d.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function visibleItems() {
    var cls = el("sel-class").value;
    var q = el("inp-search").value.trim();
    return items.filter(function (it) {
      if (cls && String(it.cls) !== cls) return false;
      if (q && String(it.stt) !== String(parseInt(q, 10))) return false;
      return true;
    }).sort(function (a, b) {
      if (String(a.cls) !== String(b.cls)) return String(a.cls).localeCompare(String(b.cls));
      return Number(a.stt) - Number(b.stt) || Number(a.attempt) - Number(b.attempt);
    });
  }

  function render() {
    var list = visibleItems();
    var tb = el("rows");
    el("count-badge").textContent = list.length + " dòng";
    if (!list.length) {
      tb.innerHTML = '<tr><td colspan="11" style="text-align:center;color:#64748b;padding:20px;">Chưa có bài nộp nào.</td></tr>';
    } else {
      tb.innerHTML = list.map(function (it) {
        var on = selected[it.id] ? "checked" : "";
        return '<tr class="' + (selected[it.id] ? "row-sel" : "") + '">' +
          '<td><input type="checkbox" data-id="' + esc(it.id) + '" ' + on + ' /></td>' +
          '<td>' + esc(fmtTime(it.at)) + '</td>' +
          '<td><strong>' + esc(it.cls) + '</strong></td>' +
          '<td>' + esc(it.stt) + '</td>' +
          '<td>' + esc(it.attempt) + '</td>' +
          '<td><strong>' + fmtScore(it.score) + '</strong></td>' +
          '<td>' + fmtScore(it.p1) + '</td>' +
          '<td>' + fmtScore(it.p2) + '</td>' +
          '<td>' + fmtScore(it.p3) + '</td>' +
          '<td style="font-size:12.5px;">' + esc(it.correct) + ' / ' + esc(it.partial) + ' / ' + esc(it.wrong) + ' / ' + esc(it.blank) + '</td>' +
          '<td style="font-size:12.5px;">' + esc(it.mode) + '</td>' +
          '</tr>';
      }).join("");
    }
    var n = Object.keys(selected).filter(function (k) { return selected[k]; }).length;
    el("btn-delete-sel").disabled = n === 0;
    el("btn-delete-sel").textContent = n ? "Xóa " + n + " dòng đã chọn" : "Xóa dòng đã chọn";
    renderStats();
  }

  function renderStats() {
    var seen = {};
    var best = {};
    items.forEach(function (it) {
      var k = it.cls + "|" + Number(it.stt);
      seen[k] = true;
      var s = parseFloat(String(it.score).replace(",", "."));
      if (isNaN(s)) s = 0;
      if (best[k] == null || s > best[k]) best[k] = s;
    });
    var keys = Object.keys(best);
    el("st-total").textContent = items.length;
    el("st-students").textContent = keys.length;
    if (keys.length) {
      var sum = keys.reduce(function (a, k) { return a + best[k]; }, 0);
      var max = keys.reduce(function (a, k) { return Math.max(a, best[k]); }, 0);
      el("st-avg").textContent = (sum / keys.length).toFixed(2).replace(".", ",");
      el("st-max").textContent = max.toFixed(2).replace(".", ",");
    } else {
      el("st-avg").textContent = "–";
      el("st-max").textContent = "–";
    }
  }

  function fillClasses() {
    var sel = el("sel-class");
    var cur = sel.value;
    var classes = {};
    items.forEach(function (it) { classes[it.cls] = true; });
    sel.innerHTML = '<option value="">Tất cả</option>' + Object.keys(classes).sort().map(function (c) {
      return '<option value="' + esc(c) + '">' + esc(c) + "</option>";
    }).join("");
    if (classes[cur]) sel.value = cur;
  }

  function load() {
    el("status-line").textContent = "Đang tải sổ điểm...";
    post({ action: "list", pass: pass() }).then(function (res) {
      if (!res || !res.ok) {
        el("status-line").textContent = res && res.error ? "Không tải được: " + res.error : "Không tải được sổ điểm.";
        el("panel").classList.remove("hidden");
        return;
      }
      items = res.items || [];
      selected = {};
      el("panel").classList.remove("hidden");
      el("status-line").textContent = "Đã tải " + items.length + " lượt nộp lúc " + new Date().toLocaleTimeString("vi-VN");
      try { sessionStorage.setItem(SS_PASS, pass()); } catch (e) {}
      fillClasses();
      render();
    }).catch(function (err) {
      el("panel").classList.remove("hidden");
      el("status-line").textContent = "Lỗi kết nối: " + err.message + ". Kiểm tra lại đường dẫn Web App và quyền truy cập.";
    });
  }

  function csvEscape(v) {
    var s = String(v == null ? "" : v);
    return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function exportCsv() {
    var list = visibleItems();
    if (!list.length) { toast("Không có dữ liệu để xuất"); return; }
    var head = ["Lớp", "STT", "Lần nộp", "Thời gian nộp", "Điểm", "Phần I", "Phần II", "Phần III",
      "Đúng trọn vẹn", "Đúng một phần", "Sai", "Bỏ trống", "Chế độ", "Số câu"];
    var lines = [head.join(";")];
    list.forEach(function (it) {
      lines.push([
        it.cls, it.stt, it.attempt, fmtTime(it.at), fmtScore(it.score), fmtScore(it.p1), fmtScore(it.p2), fmtScore(it.p3),
        it.correct, it.partial, it.wrong, it.blank, it.mode, it.exam
      ].map(csvEscape).join(";"));
    });
    var blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    var cls = el("sel-class").value || "tat-ca";
    a.href = URL.createObjectURL(blob);
    a.download = "diem-sinh10-de01-" + cls + "-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast("Đã xuất tệp CSV. Mở bằng Excel sẽ thấy đúng tiếng Việt.");
  }

  function askDelete(ids, all) {
    pendingDelete = { ids: ids, all: all };
    el("del-msg").textContent = all
      ? "Xóa toàn bộ " + items.length + " lượt nộp trong sổ điểm? Không thể hoàn tác."
      : "Xóa " + ids.length + " dòng đã chọn? Không thể hoàn tác.";
    el("del-modal").classList.add("open");
  }

  function doDelete() {
    if (!pendingDelete) return;
    var payload = { action: "delete", pass: pass() };
    if (pendingDelete.all) payload.all = true;
    else payload.ids = pendingDelete.ids;
    el("del-modal").classList.remove("open");
    el("status-line").textContent = "Đang xóa...";
    post(payload).then(function (res) {
      if (res && res.ok) {
        toast("Đã xóa " + res.deleted + " dòng");
        pendingDelete = null;
        load();
      } else {
        el("status-line").textContent = res && res.error ? "Không xóa được: " + res.error : "Không xóa được.";
      }
    }).catch(function (err) {
      el("status-line").textContent = "Lỗi kết nối: " + err.message;
    });
  }

  function bind() {
    el("inp-endpoint").value = localStorage.getItem(LS_ENDPOINT) || "";
    try { el("inp-pass").value = sessionStorage.getItem(SS_PASS) || ""; } catch (e) {}

    el("btn-save-setup").addEventListener("click", function () {
      if (!endpoint()) { el("setup-msg").textContent = "Chưa nhập đường dẫn Web App."; return; }
      localStorage.setItem(LS_ENDPOINT, endpoint());
      el("setup-msg").textContent = "Đã lưu đường dẫn trên trình duyệt này.";
      toast("Đã lưu đường dẫn");
    });
    el("btn-load").addEventListener("click", function () {
      if (!endpoint()) { el("setup-msg").textContent = "Chưa nhập đường dẫn Web App."; return; }
      if (!pass()) { el("setup-msg").textContent = "Chưa nhập mật khẩu giáo viên."; return; }
      localStorage.setItem(LS_ENDPOINT, endpoint());
      el("setup-msg").textContent = "";
      load();
    });
    el("btn-refresh").addEventListener("click", load);
    el("btn-export").addEventListener("click", exportCsv);
    el("btn-delete-all").addEventListener("click", function () {
      if (!items.length) { toast("Sổ điểm đang trống"); return; }
      askDelete([], true);
    });
    el("btn-delete-sel").addEventListener("click", function () {
      var ids = Object.keys(selected).filter(function (k) { return selected[k]; });
      if (ids.length) askDelete(ids, false);
    });
    el("btn-cancel-del").addEventListener("click", function () {
      pendingDelete = null;
      el("del-modal").classList.remove("open");
    });
    el("btn-confirm-del").addEventListener("click", doDelete);
    el("sel-class").addEventListener("change", render);
    el("inp-search").addEventListener("input", render);
    el("chk-all").addEventListener("change", function (e) {
      var on = e.target.checked;
      visibleItems().forEach(function (it) { selected[it.id] = on; });
      render();
    });
    el("rows").addEventListener("change", function (e) {
      var cb = e.target.closest("input[data-id]");
      if (!cb) return;
      selected[cb.dataset.id] = cb.checked;
      render();
    });
  }

  document.addEventListener("DOMContentLoaded", bind);
})();
