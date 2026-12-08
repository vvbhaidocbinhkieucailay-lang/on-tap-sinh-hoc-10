(function () {
  const EXAM = window.EXAM_DATA;
  const STORAGE_KEY = EXAM.storageKey;

  const state = {
    answers: {},        // { [num]: "A" | {a:true, b:false...} | "125" }
    submitted: false,
    filter: "all",      // "all" | "I" | "II" | "III" | "unanswered" | "wrong"
    practiceNums: null, // null = full 40 questions; Array<number> = retry wrong subset
    lastSaved: null
  };

  function safeLoad() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        state.answers = parsed.answers || {};
        state.submitted = Boolean(parsed.submitted);
        state.practiceNums = Array.isArray(parsed.practiceNums) ? parsed.practiceNums : null;
        state.lastSaved = parsed.lastSaved || null;
        return true;
      }
    } catch (e) {}
    return false;
  }

  function safeSave() {
    state.lastSaved = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        answers: state.answers,
        submitted: state.submitted,
        practiceNums: state.practiceNums,
        lastSaved: state.lastSaved
      }));
    } catch (e) {}
    updateSaveBadge();
  }

  function safeClearStorage() {
    try { window.localStorage.removeItem(STORAGE_KEY); } catch (e) {}
  }

  function normalizeShortAnswer(val) {
    if (typeof val !== "string") return "";
    return val.trim().replace(/,/g, ".");
  }

  function isQuestionAnswered(q) {
    const ans = state.answers[q.num];
    if (q.type === "mcq") return typeof ans === "string" && ans.length > 0;
    if (q.type === "short") return typeof ans === "string" && ans.trim().length > 0;
    if (q.type === "tf") {
      if (!ans || typeof ans !== "object") return false;
      return q.statements.every(s => typeof ans[s.id] === "boolean");
    }
    return false;
  }

  function isQuestionPartial(q) {
    if (q.type !== "tf") return false;
    const ans = state.answers[q.num];
    if (!ans || typeof ans !== "object") return false;
    const cnt = q.statements.filter(s => typeof ans[s.id] === "boolean").length;
    return cnt > 0 && cnt < q.statements.length;
  }

  function gradeQuestion(q, answersMap) {
    const ans = answersMap[q.num];
    if (q.type === "mcq") {
      if (!ans) return { score: 0, max: 0.25, status: "blank", correctCount: 0 };
      const ok = ans === q.answer;
      return { score: ok ? 0.25 : 0, max: 0.25, status: ok ? "correct" : "wrong", correctCount: ok ? 1 : 0 };
    }
    if (q.type === "short") {
      const norm = normalizeShortAnswer(ans || "");
      if (!norm) return { score: 0, max: 0.25, status: "blank", correctCount: 0 };
      const accepted = (q.acceptedAnswers || [q.answer]).map(normalizeShortAnswer);
      const ok = accepted.includes(norm);
      return { score: ok ? 0.25 : 0, max: 0.25, status: ok ? "correct" : "wrong", correctCount: ok ? 1 : 0 };
    }
    if (q.type === "tf") {
      let correctCount = 0;
      let answeredCount = 0;
      const details = {};
      q.statements.forEach(s => {
        const picked = ans && typeof ans[s.id] === "boolean" ? ans[s.id] : null;
        if (picked !== null) answeredCount++;
        const ok = picked === s.answer;
        if (ok) correctCount++;
        details[s.id] = { picked, expected: s.answer, ok };
      });
      const score = correctCount * 0.0625;
      let status = "wrong";
      if (answeredCount === 0) status = "blank";
      else if (correctCount === 4) status = "correct";
      else if (correctCount > 0) status = "partial";
      return { score, max: 0.25, status, correctCount, details };
    }
    return { score: 0, max: 0.25, status: "blank", correctCount: 0 };
  }

  function gradeExam(questionsList, answersMap) {
    let total = 0;
    let p1 = 0, p2 = 0, p3 = 0;
    let fullCorrect = 0, partialCount = 0, wrongCount = 0, blankCount = 0;
    const perQuestion = {};
    questionsList.forEach(q => {
      const res = gradeQuestion(q, answersMap);
      perQuestion[q.num] = res;
      total += res.score;
      if (q.part === "I") p1 += res.score;
      else if (q.part === "II") p2 += res.score;
      else if (q.part === "III") p3 += res.score;
      if (res.status === "correct") fullCorrect++;
      else if (res.status === "partial") partialCount++;
      else if (res.status === "blank") blankCount++;
      else wrongCount++;
    });
    return {
      totalExact: total,
      totalDisplay: total.toFixed(2).replace(".", ","),
      p1Display: p1.toFixed(2).replace(".", ","),
      p2Display: p2.toFixed(4).replace(/0+$/, "").replace(/\.$/, "").replace(".", ","),
      p2Fixed: p2.toFixed(2).replace(".", ","),
      p3Display: p3.toFixed(2).replace(".", ","),
      fullCorrect, partialCount, wrongCount, blankCount,
      perQuestion
    };
  }

  // Expose grading helpers for automated tests
  window.__SH10_TEST_API__ = { gradeQuestion, gradeExam, normalizeShortAnswer, EXAM };

  function fmtNum(n, digits) {
    return n.toFixed(digits).replace(".", ",");
  }

  function getActiveQuestions() {
    if (!state.practiceNums) return EXAM.questions;
    const set = new Set(state.practiceNums);
    return EXAM.questions.filter(q => set.has(q.num));
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function updateSaveBadge() {
    const badge = document.getElementById("save-badge");
    if (!badge) return;
    badge.textContent = state.lastSaved ? `Đã lưu lúc ${state.lastSaved}` : "Tự lưu trên trình duyệt";
  }

  function updateProgress() {
    const active = getActiveQuestions();
    const total = active.length;
    const done = active.filter(isQuestionAnswered).length;
    const unanswered = total - done;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    const fill = document.getElementById("progress-fill");
    const txt = document.getElementById("progress-text");
    const unTxt = document.getElementById("unanswered-text");
    if (fill) fill.style.width = `${pct}%`;
    if (txt) txt.textContent = `Tiến độ: ${done}/${total} câu đã hoàn thành (${pct}%)`;
    if (unTxt) unTxt.textContent = unanswered > 0 ? `Còn ${unanswered} câu chưa xong` : "Đã trả lời đủ tất cả câu!";

    const tabUn = document.getElementById("tab-unanswered");
    if (tabUn) tabUn.textContent = `Chưa làm (${unanswered})`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderResultBanner(report) {
    const box = document.getElementById("result-banner");
    if (!box) return;
    if (!state.submitted) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }
    const active = getActiveQuestions();
    const maxScore = active.length * 0.25;
    const wrongOrPartial = active.filter(q => report.perQuestion[q.num].score < 0.25).map(q => q.num);
    const modeLabel = state.practiceNums
      ? `Chế độ luyện lại câu sai (${active.length} câu)`
      : "Kết quả toàn đề (40 câu)";

    box.classList.remove("hidden");
    box.innerHTML = `
      <div class="result-top">
        <div>
          <div style="font-size:13px;font-weight:700;color:#2563eb;margin-bottom:4px;">${modeLabel}</div>
          <div class="score-box">
            <span class="score-big">${report.totalDisplay}</span>
            <span class="score-max">/ ${fmtNum(maxScore, 2)} điểm</span>
          </div>
        </div>
        <div style="font-size:13.5px;color:#475569;">
          Đúng trọn vẹn: <strong>${report.fullCorrect}</strong> •
          Đúng 1 phần (Đ/S): <strong>${report.partialCount}</strong> •
          Sai: <strong>${report.wrongCount}</strong> •
          Bỏ trống: <strong>${report.blankCount}</strong>
        </div>
      </div>
      <div class="result-grid">
        <div class="stat-card"><div class="stat-label">Phần I · Nhiều lựa chọn</div><div class="stat-val">${report.p1Display} / 5,00 đ</div></div>
        <div class="stat-card"><div class="stat-label">Phần II · Đúng – Sai</div><div class="stat-val">${report.p2Fixed} / 2,50 đ</div></div>
        <div class="stat-card"><div class="stat-label">Phần III · Trả lời ngắn</div><div class="stat-val">${report.p3Display} / 2,50 đ</div></div>
      </div>
      <div class="result-actions">
        ${wrongOrPartial.length > 0
          ? `<button type="button" class="btn btn-warn" id="btn-retry-wrong">Luyện lại ${wrongOrPartial.length} câu làm sai</button>`
          : `<span class="save-badge">Xuất sắc! Đạt điểm tối đa tất cả câu hỏi.</span>`
        }
        <button type="button" class="btn btn-primary" id="btn-retry-all-res">Làm lại toàn đề (40 câu)</button>
      </div>
    `;
    const btnRW = document.getElementById("btn-retry-wrong");
    if (btnRW) btnRW.addEventListener("click", () => startRetryWrong(wrongOrPartial));
    const btnRA = document.getElementById("btn-retry-all-res");
    if (btnRA) btnRA.addEventListener("click", openResetModal);
  }

  function renderQuestions() {
    const root = document.getElementById("exam-root");
    if (!root) return;
    const active = getActiveQuestions();
    const report = state.submitted ? gradeExam(active, state.answers) : null;
    renderResultBanner(report);

    let list = active;
    if (state.filter === "I" || state.filter === "II" || state.filter === "III") {
      list = active.filter(q => q.part === state.filter);
    } else if (state.filter === "unanswered") {
      list = active.filter(q => !isQuestionAnswered(q));
    } else if (state.filter === "wrong" && report) {
      list = active.filter(q => report.perQuestion[q.num].score < 0.25);
    }

    if (list.length === 0) {
      root.innerHTML = `<div class="q-card" style="text-align:center;padding:28px;color:#64748b;">Không có câu hỏi nào trong bộ lọc này.</div>`;
      updateProgress();
      return;
    }

    const partMeta = {
      I: { title: "PHẦN I. TRẮC NGHIỆM NHIỀU LỰA CHỌN (Câu 1–20)", desc: "Chọn 1 phương án đúng nhất • 0,25 điểm/câu • Tổng 5,00 điểm" },
      II: { title: "PHẦN II. TRẮC NGHIỆM ĐÚNG – SAI (Câu 21–30)", desc: "Chọn Đúng hoặc Sai cho từng ý a, b, c, d • 0,0625 điểm/ý đúng • Tối đa 0,25 điểm/câu" },
      III: { title: "PHẦN III. TRẮC NGHIỆM TRẢ LỜI NGẮN (Câu 31–40)", desc: "Nhập số hoặc dãy chỉ số viết liền tăng dần • 0,25 điểm/câu • Tổng 2,50 điểm" }
    };

    let lastPart = null;
    const chunks = [];

    list.forEach(q => {
      if (q.part !== lastPart) {
        lastPart = q.part;
        chunks.push(`<div class="part-header"><h2>${partMeta[q.part].title}</h2><p>${partMeta[q.part].desc}</p></div>`);
      }

      const res = report ? report.perQuestion[q.num] : null;
      let cardCls = isQuestionAnswered(q) ? "is-answered" : "is-unanswered";
      let scorePill = "";
      if (res) {
        if (res.status === "correct") {
          cardCls = "is-correct";
          scorePill = `<span class="q-score-pill pill-ok">+${fmtNum(res.score, q.type === "tf" ? 4 : 2)} đ · Đúng</span>`;
        } else if (res.status === "partial") {
          cardCls = "is-partial";
          scorePill = `<span class="q-score-pill pill-warn">+${fmtNum(res.score, 4)} đ · Đúng ${res.correctCount}/4 ý</span>`;
        } else {
          cardCls = "is-wrong";
          scorePill = `<span class="q-score-pill pill-err">0 đ · ${res.status === "blank" ? "Bỏ trống" : "Sai"}</span>`;
        }
      }

      let tableHtml = "";
      if (q.table) {
        const ths = q.table.headers.map(h => `<th>${escapeHtml(h)}</th>`).join("");
        const trs = q.table.rows.map(r => `<tr>${r.map(c => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`).join("");
        tableHtml = `<div class="q-table-wrap"><table class="q-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
      }

      let imgsHtml = "";
      if (q.images && q.images.length > 0) {
        const imgBoxes = q.images.map((src, idx) => `
          <div class="q-img-box">
            <img src="${src}" alt="Hình minh họa Câu ${q.num}" data-zoom-src="${src}" data-zoom-cap="Hình minh họa Câu ${q.num}${q.images.length > 1 ? ` (Hình ${idx + 1})` : ""}" />
            <button type="button" class="zoom-hint" data-zoom-src="${src}" data-zoom-cap="Hình minh họa Câu ${q.num}">Phóng to hình</button>
          </div>
        `).join("");
        imgsHtml = `<div class="q-images">${imgBoxes}</div>`;
      }

      let bodyHtml = "";
      if (q.type === "mcq") {
        const cur = state.answers[q.num] || "";
        const opts = ["A", "B", "C", "D"].map(k => {
          let cls = cur === k ? "selected" : "";
          if (state.submitted) {
            if (k === q.answer) cls = "opt-correct";
            else if (cur === k && k !== q.answer) cls = "opt-wrong";
          }
          return `
            <label class="mcq-opt ${cls}">
              <input type="radio" name="q_${q.num}" value="${k}" ${cur === k ? "checked" : ""} ${state.submitted ? "disabled" : ""} data-q="${q.num}" data-type="mcq" />
              <span class="mcq-key">${k}.</span>
              <span>${escapeHtml(q.options[k])}</span>
            </label>
          `;
        }).join("");
        bodyHtml = `<div class="mcq-list">${opts}</div>`;
      } else if (q.type === "tf") {
        const curObj = state.answers[q.num] || {};
        const rows = q.statements.map(s => {
          const picked = typeof curObj[s.id] === "boolean" ? curObj[s.id] : null;
          let rowCls = "";
          let tag = "";
          if (state.submitted && res) {
            const d = res.details[s.id];
            rowCls = d.ok ? "tf-ok" : "tf-err";
            tag = `<div style="font-size:12px;margin-top:4px;font-weight:700;color:${d.ok ? "#065f46" : "#991b1b"}">Em chọn: ${picked === null ? "Bỏ trống" : (picked ? "Đúng" : "Sai")} • Đáp án: ${s.answer ? "Đúng" : "Sai"}</div>`;
          }
          return `
            <div class="tf-row ${rowCls}">
              <div class="tf-text"><strong>${s.id})</strong> ${escapeHtml(s.text)}${tag}</div>
              <div class="tf-btns">
                <button type="button" class="tf-choice ${picked === true ? "active-true" : ""}" data-q="${q.num}" data-st="${s.id}" data-val="true" ${state.submitted ? "disabled" : ""}>Đúng</button>
                <button type="button" class="tf-choice ${picked === false ? "active-false" : ""}" data-q="${q.num}" data-st="${s.id}" data-val="false" ${state.submitted ? "disabled" : ""}>Sai</button>
              </div>
            </div>
          `;
        }).join("");
        bodyHtml = `<div class="tf-list">${rows}</div>`;
      } else if (q.type === "short") {
        const cur = state.answers[q.num] || "";
        let inpCls = "";
        if (state.submitted && res) inpCls = res.status === "correct" ? "inp-ok" : "inp-err";
        bodyHtml = `
          <div class="short-wrap">
            <input type="text" class="short-input ${inpCls}" placeholder="Nhập đáp án của em..." value="${escapeHtml(cur)}" data-q="${q.num}" data-type="short" ${state.submitted ? "disabled" : ""} autocomplete="off" />
          </div>
        `;
      }

      let fbHtml = "";
      if (state.submitted && res) {
        let userAnsTxt = "";
        let rightAnsTxt = "";
        if (q.type === "mcq") {
          userAnsTxt = state.answers[q.num] || "Bỏ trống";
          rightAnsTxt = q.answer;
        } else if (q.type === "tf") {
          const obj = state.answers[q.num] || {};
          userAnsTxt = q.statements.map(s => `${s.id}) ${typeof obj[s.id] === "boolean" ? (obj[s.id] ? "Đ" : "S") : "—"}`).join(" | ");
          rightAnsTxt = q.statements.map(s => `${s.id}) ${s.answer ? "Đ" : "S"}`).join(" | ");
        } else {
          userAnsTxt = (state.answers[q.num] || "").trim() || "Bỏ trống";
          rightAnsTxt = q.answer;
        }
        fbHtml = `
          <div class="feedback-box">
            <p><strong>Câu trả lời của em:</strong> ${escapeHtml(userAnsTxt)} &nbsp;|&nbsp; <span class="feedback-ans">Đáp án đúng: ${escapeHtml(rightAnsTxt)}</span></p>
            ${q.explanation ? `<p class="feedback-exp"><strong>Lời giải:</strong> ${escapeHtml(q.explanation)}</p>` : ""}
          </div>
        `;
      }

      chunks.push(`
        <article class="q-card ${cardCls}" id="question-${q.num}">
          <div class="q-meta">
            <div class="q-num-badge">Câu ${q.num} <span class="q-tag">${escapeHtml(q.topic)}</span></div>
            ${scorePill}
          </div>
          <p class="q-stem">${escapeHtml(q.stem)}</p>
          ${tableHtml}
          ${imgsHtml}
          ${bodyHtml}
          ${fbHtml}
        </article>
      `);
    });

    root.innerHTML = chunks.join("");
    updateProgress();
    updateBottomControls();
  }

  function updateBottomControls() {
    const btnSub = document.getElementById("btn-submit");
    const btnWrongTab = document.getElementById("tab-wrong");
    if (btnSub) btnSub.classList.toggle("hidden", state.submitted);
    if (btnWrongTab) btnWrongTab.classList.toggle("hidden", !state.submitted);
  }

  function openNavModal() {
    const modal = document.getElementById("nav-modal");
    const grid = document.getElementById("nav-grid");
    if (!modal || !grid) return;
    const active = getActiveQuestions();
    const report = state.submitted ? gradeExam(active, state.answers) : null;
    grid.innerHTML = active.map(q => {
      let cls = "";
      if (report) {
        const st = report.perQuestion[q.num].status;
        cls = st === "correct" ? "nav-ok" : (st === "partial" ? "nav-partial" : "nav-err");
      } else {
        if (isQuestionAnswered(q)) cls = "nav-done";
        else if (isQuestionPartial(q)) cls = "nav-partial";
      }
      return `<button type="button" class="nav-item ${cls}" data-jump="${q.num}">${q.num}</button>`;
    }).join("");
    modal.classList.add("open");
  }

  function closeModal(id) {
    const m = document.getElementById(id);
    if (m) m.classList.remove("open");
  }

  function openSubmitModal() {
    const active = getActiveQuestions();
    const done = active.filter(isQuestionAnswered).length;
    const un = active.length - done;
    const msg = document.getElementById("submit-msg");
    if (msg) {
      msg.innerHTML = un > 0
        ? `Em đã hoàn thành <strong>${done}/${active.length}</strong> câu. Còn <strong>${un} câu chưa trả lời</strong> (hoặc làm thiếu ý Đúng–Sai) sẽ tính 0 điểm. Em chắc chắn muốn nộp bài không?`
        : `Em đã hoàn thành đủ <strong>${done}/${active.length}</strong> câu. Xác nhận nộp bài để xem điểm và lời giải chi tiết?`;
    }
    document.getElementById("submit-modal").classList.add("open");
  }

  function confirmSubmit() {
    state.submitted = true;
    state.filter = "all";
    syncFilterTabs();
    safeSave();
    closeModal("submit-modal");
    renderQuestions();
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast("Đã nộp bài và chấm điểm!");
  }

  function openResetModal() {
    document.getElementById("reset-modal").classList.add("open");
  }

  function confirmResetAll() {
    state.answers = {};
    state.submitted = false;
    state.practiceNums = null;
    state.filter = "all";
    state.lastSaved = null;
    safeClearStorage();
    syncFilterTabs();
    closeModal("reset-modal");
    renderQuestions();
    updateSaveBadge();
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast("Đã xóa toàn bộ lựa chọn cũ. Bắt đầu làm lại!");
  }

  function startRetryWrong(wrongNums) {
    wrongNums.forEach(n => { delete state.answers[n]; });
    state.practiceNums = wrongNums;
    state.submitted = false;
    state.filter = "all";
    syncFilterTabs();
    safeSave();
    renderQuestions();
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast(`Đang luyện lại ${wrongNums.length} câu chưa đạt điểm tối đa!`);
  }

  function syncFilterTabs() {
    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.filter === state.filter);
    });
  }

  function openLightbox(src, caption) {
    const img = document.getElementById("lightbox-img");
    const cap = document.getElementById("lightbox-cap");
    if (img) img.src = src;
    if (cap) cap.textContent = caption || "";
    document.getElementById("lightbox-modal").classList.add("open");
  }

  function bindEvents() {
    const root = document.getElementById("exam-root");
    root.addEventListener("change", e => {
      const t = e.target;
      if (t.dataset.type === "mcq") {
        state.answers[Number(t.dataset.q)] = t.value;
        safeSave();
        const card = t.closest(".q-card");
        if (card) {
          card.classList.remove("is-unanswered");
          card.classList.add("is-answered");
          card.querySelectorAll(".mcq-opt").forEach(l => l.classList.remove("selected"));
          t.closest(".mcq-opt").classList.add("selected");
        }
        updateProgress();
      }
    });

    root.addEventListener("input", e => {
      const t = e.target;
      if (t.dataset.type === "short") {
        state.answers[Number(t.dataset.q)] = t.value;
        safeSave();
        const card = t.closest(".q-card");
        if (card) {
          const hasVal = t.value.trim().length > 0;
          card.classList.toggle("is-answered", hasVal);
          card.classList.toggle("is-unanswered", !hasVal);
        }
        updateProgress();
      }
    });

    root.addEventListener("click", e => {
      const zoomEl = e.target.closest("[data-zoom-src]");
      if (zoomEl) {
        openLightbox(zoomEl.dataset.zoomSrc, zoomEl.dataset.zoomCap);
        return;
      }
      const tfBtn = e.target.closest(".tf-choice");
      if (tfBtn && !state.submitted) {
        const qNum = Number(tfBtn.dataset.q);
        const stId = tfBtn.dataset.st;
        const val = tfBtn.dataset.val === "true";
        if (!state.answers[qNum] || typeof state.answers[qNum] !== "object") state.answers[qNum] = {};
        state.answers[qNum][stId] = val;
        safeSave();
        const row = tfBtn.closest(".tf-row");
        if (row) {
          row.querySelectorAll(".tf-choice").forEach(b => b.classList.remove("active-true", "active-false"));
          tfBtn.classList.add(val ? "active-true" : "active-false");
        }
        const qObj = EXAM.questions.find(x => x.num === qNum);
        const card = tfBtn.closest(".q-card");
        if (card && qObj) {
          const done = isQuestionAnswered(qObj);
          card.classList.toggle("is-answered", done);
          card.classList.toggle("is-unanswered", !done);
        }
        updateProgress();
      }
    });

    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        state.filter = btn.dataset.filter;
        syncFilterTabs();
        renderQuestions();
      });
    });

    document.getElementById("btn-open-nav").addEventListener("click", openNavModal);
    document.getElementById("btn-nav-bottom").addEventListener("click", openNavModal);
    document.getElementById("btn-close-nav").addEventListener("click", () => closeModal("nav-modal"));
    document.getElementById("nav-grid").addEventListener("click", e => {
      const j = e.target.closest("[data-jump]");
      if (!j) return;
      const num = Number(j.dataset.jump);
      state.filter = "all";
      syncFilterTabs();
      renderQuestions();
      closeModal("nav-modal");
      const target = document.getElementById(`question-${num}`);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    document.getElementById("btn-submit").addEventListener("click", openSubmitModal);
    document.getElementById("btn-cancel-submit").addEventListener("click", () => closeModal("submit-modal"));
    document.getElementById("btn-confirm-submit").addEventListener("click", confirmSubmit);

    document.getElementById("btn-reset-top").addEventListener("click", openResetModal);
    document.getElementById("btn-cancel-reset").addEventListener("click", () => closeModal("reset-modal"));
    document.getElementById("btn-confirm-reset").addEventListener("click", confirmResetAll);

    document.getElementById("btn-close-lightbox").addEventListener("click", () => closeModal("lightbox-modal"));
    document.querySelectorAll(".modal-backdrop").forEach(m => {
      m.addEventListener("click", e => { if (e.target === m) m.classList.remove("open"); });
    });
  }

  function init() {
    const titleEl = document.getElementById("exam-title");
    const subEl = document.getElementById("exam-subtitle");
    if (titleEl) titleEl.textContent = EXAM.title;
    if (subEl) subEl.textContent = EXAM.subtitle;
    const restored = safeLoad();
    bindEvents();
    renderQuestions();
    updateSaveBadge();
    if (restored && Object.keys(state.answers).length > 0) {
      showToast("Đã khôi phục bài làm gần nhất của em!");
    }
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
  }
})();
