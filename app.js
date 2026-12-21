const STORAGE_KEYS = {
  missions: "lcr_missions_v1",
  checked: "lcr_checked_v1",
  submissions: "lcr_submissions_v1",
  theme: "lcr_theme_v1"
};

const TEACHER_PASSCODE = "165360";

const DEFAULT_MISSIONS = [
  { id: "m1", title: "미션 1. 근로기준법 핵심 조항 찾기", desc: "임금명세서·휴게시간·최저임금 관련 기준 1가지 정리" },
  { id: "m2", title: "미션 2. 청소년 아르바이트 사례 분석", desc: "부당대우 상황의 원인과 해결 기관 확인" },
  { id: "m3", title: "미션 3. 모둠 토의 및 권리 카드 작성", desc: "직장 내 존중 문화 실천 약속 1줄 작성" }
];

const els = {
  studentView: document.getElementById("student-view"),
  teacherView: document.getElementById("teacher-view"),
  teacherLock: document.getElementById("teacher-lock"),
  teacherPanel: document.getElementById("teacher-panel"),
  teacherCodeInput: document.getElementById("teacher-code-input"),
  teacherUnlockBtn: document.getElementById("teacher-unlock-btn"),
  lockError: document.getElementById("lock-error"),
  btnStudent: document.getElementById("btn-student"),
  btnTeacher: document.getElementById("btn-teacher"),
  themeSelect: document.getElementById("theme-select"),
  missionList: document.getElementById("mission-list"),
  progressText: document.getElementById("progress-text"),
  progressFill: document.getElementById("progress-fill"),
  studentName: document.getElementById("student-name"),
  studentTeam: document.getElementById("student-team"),
  submitRally: document.getElementById("submit-rally"),
  studentStatus: document.getElementById("student-status"),
  addMissionForm: document.getElementById("add-mission-form"),
  newMissionTitle: document.getElementById("new-mission-title"),
  newMissionDesc: document.getElementById("new-mission-desc"),
  submissionsTbody: document.getElementById("submissions-tbody"),
  exportJson: document.getElementById("export-json"),
  resetRecords: document.getElementById("reset-records")
};

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function applyTheme(mode) {
  const root = document.documentElement;
  if (mode === "system") {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = prefersDark ? "dark" : "light";
  } else {
    root.dataset.theme = mode;
  }
  localStorage.setItem(STORAGE_KEYS.theme, mode);
}

function isTeacherRoute() {
  return window.location.pathname.includes("/teacher");
}

function getHashCode() {
  return window.location.hash.replace(/^#/, "").trim();
}

function syncRoute() {
  const teacherMode = isTeacherRoute();
  els.studentView.classList.toggle("hidden", teacherMode);
  els.teacherView.classList.toggle("hidden", !teacherMode);

  if (teacherMode) {
    const unlocked = getHashCode() === TEACHER_PASSCODE;
    els.teacherLock.classList.toggle("hidden", unlocked);
    els.teacherPanel.classList.toggle("hidden", !unlocked);
    if (unlocked) renderSubmissions();
  }
}

function renderMissions() {
  const missions = readJSON(STORAGE_KEYS.missions, DEFAULT_MISSIONS);
  const checked = readJSON(STORAGE_KEYS.checked, {});

  els.missionList.innerHTML = "";
  missions.forEach((m) => {
    const row = document.createElement("label");
    row.className = "mission-item";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = Boolean(checked[m.id]);
    cb.addEventListener("change", () => {
      const next = readJSON(STORAGE_KEYS.checked, {});
      next[m.id] = cb.checked;
      writeJSON(STORAGE_KEYS.checked, next);
      updateProgress();
    });

    const textWrap = document.createElement("div");
    textWrap.innerHTML = `<div class="mission-title">${m.title}</div><div class="mission-desc">${m.desc}</div>`;

    row.append(cb, textWrap);
    els.missionList.appendChild(row);
  });

  updateProgress();
}

function updateProgress() {
  const missions = readJSON(STORAGE_KEYS.missions, DEFAULT_MISSIONS);
  const checked = readJSON(STORAGE_KEYS.checked, {});
  const done = missions.filter((m) => checked[m.id]).length;
  const total = missions.length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  els.progressText.textContent = `${done} / ${total} 완료 (${pct}%)`;
  els.progressFill.style.width = `${pct}%`;
}

function renderSubmissions() {
  const list = readJSON(STORAGE_KEYS.submissions, []);
  els.submissionsTbody.innerHTML = "";

  if (!list.length) {
    els.submissionsTbody.innerHTML = `<tr><td colspan="4" class="muted">제출 기록이 없습니다.</td></tr>`;
    return;
  }

  list.slice().reverse().forEach((item) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.submittedAt}</td>
      <td>${item.name}</td>
      <td>${item.team}</td>
      <td>${item.done} / ${item.total}</td>
    `;
    els.submissionsTbody.appendChild(tr);
  });
}

// 이벤트 바인딩
els.btnStudent.addEventListener("click", () => {
  history.pushState({}, "", "./");
  syncRoute();
});

els.btnTeacher.addEventListener("click", () => {
  history.pushState({}, "", `./teacher#${TEACHER_PASSCODE}`);
  syncRoute();
});

els.teacherUnlockBtn.addEventListener("click", () => {
  const code = els.teacherCodeInput.value.trim();
  if (code === TEACHER_PASSCODE) {
    window.location.hash = `#${TEACHER_PASSCODE}`;
    els.lockError.textContent = "";
    syncRoute();
  } else {
    els.lockError.textContent = "코드가 일치하지 않습니다.";
  }
});

els.submitRally.addEventListener("click", () => {
  const name = els.studentName.value.trim();
  const team = els.studentTeam.value.trim();
  if (!name || !team) {
    els.studentStatus.textContent = "학번·이름과 모둠을 먼저 입력하세요.";
    return;
  }

  const missions = readJSON(STORAGE_KEYS.missions, DEFAULT_MISSIONS);
  const checked = readJSON(STORAGE_KEYS.checked, {});
  const done = missions.filter((m) => checked[m.id]).length;

  const submissions = readJSON(STORAGE_KEYS.submissions, []);
  submissions.push({
    submittedAt: new Date().toLocaleString("ko-KR"),
    name,
    team,
    done,
    total: missions.length
  });
  writeJSON(STORAGE_KEYS.submissions, submissions);
  els.studentStatus.textContent = "브라우저 기록에 저장되었습니다.";
});

els.addMissionForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = els.newMissionTitle.value.trim();
  const desc = els.newMissionDesc.value.trim();
  if (!title || !desc) return;

  const missions = readJSON(STORAGE_KEYS.missions, DEFAULT_MISSIONS);
  missions.push({ id: `m_${Date.now()}`, title, desc });
  writeJSON(STORAGE_KEYS.missions, missions);
  els.addMissionForm.reset();
  renderMissions();
});

els.exportJson.addEventListener("click", () => {
  const data = {
    missions: readJSON(STORAGE_KEYS.missions, DEFAULT_MISSIONS),
    submissions: readJSON(STORAGE_KEYS.submissions, [])
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "labor-class-rally-backup.json";
  a.click();
  URL.revokeObjectURL(url);
});

els.resetRecords.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEYS.submissions);
  renderSubmissions();
});

els.themeSelect.addEventListener("change", (e) => applyTheme(e.target.value));
window.addEventListener("hashchange", syncRoute);
window.addEventListener("popstate", syncRoute);

// 초기 실행
const savedTheme = localStorage.getItem(STORAGE_KEYS.theme) || "system";
els.themeSelect.value = savedTheme;
applyTheme(savedTheme);
if (!localStorage.getItem(STORAGE_KEYS.missions)) {
  writeJSON(STORAGE_KEYS.missions, DEFAULT_MISSIONS);
}
renderMissions();
syncRoute();
