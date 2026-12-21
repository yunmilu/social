const DEFAULT_TEACHER_CODE = "135660";
const DEFAULT_GAME_CODE = "165360";

const pages = {
  "/": document.getElementById("page-home"),
  "/teacher": document.getElementById("page-teacher"),
  "/game": document.getElementById("page-game")
};

const teacherCodeEl = document.getElementById("teacher-code");
const teacherCodeInput = document.getElementById("teacher-code-input");
const studentCodeInput = document.getElementById("student-code-input");
const gameCodeEl = document.getElementById("game-code");
const noticeList = document.getElementById("notice-list");

const MISSIONS = [
  { q: "1. 작업 전 가장 먼저 확인할 것은?", a: ["안전·역할 확인", "무작정 출발", "기록 생략"], ok: 0 },
  { q: "2. 팀 내 소통이 막혔을 때는?", a: ["방치", "기준 공유 및 조율", "독단 진행"], ok: 1 },
  { q: "3. 마무리 단계에서 필요한 행동은?", a: ["정리 및 회고", "장비 방치", "결과 삭제"], ok: 0 }
];

let stage = 0, score = 0, timeLeft = 30, timer = null, playing = false;

function getCurrentGameCode() {
  const q = new URLSearchParams(window.location.search).get("code");
  return (q || studentCodeInput.value || DEFAULT_GAME_CODE).trim();
}

function getCurrentTeacherCode() {
  const h = window.location.hash.replace("#", "");
  return (h || teacherCodeInput.value || DEFAULT_TEACHER_CODE).trim();
}

function navigate(path, { teacherCode, gameCode } = {}) {
  const url = new URL(window.location.origin + path);

  if (path === "/teacher") {
    const code = (teacherCode || getCurrentTeacherCode()).trim();
    url.hash = code ? `#${code}` : "";
  } else if (path === "/game") {
    const code = (gameCode || getCurrentGameCode()).trim();
    if (code) url.searchParams.set("code", code);
  }

  window.history.pushState({}, "", url.toString());
  renderRoute();
}

function renderNotices(tCode) {
  noticeList.innerHTML = [
    `현재 교직원 세션 코드: #${tCode}`,
    `학생 입장 링크 기준 코드: ?code=${getCurrentGameCode()}`
  ].map((txt) => `<li>${txt}</li>`).join("");
}

function renderRoute() {
  const path = pages[window.location.pathname] ? window.location.pathname : "/";
  Object.values(pages).forEach((el) => el.classList.remove("active"));
  pages[path].classList.add("active");

  const tCode = getCurrentTeacherCode();
  const gCode = getCurrentGameCode();

  teacherCodeEl.textContent = tCode;
  teacherCodeInput.value = tCode;
  gameCodeEl.textContent = gCode;
  studentCodeInput.value = gCode;
  renderNotices(tCode);
}

// 네비게이션 및 메인 버튼
document.querySelectorAll("[data-route]").forEach((btn) => {
  btn.addEventListener("click", () => navigate(btn.dataset.route));
});
document.getElementById("home-teacher-btn").addEventListener("click", () => {
  navigate("/teacher", { teacherCode: DEFAULT_TEACHER_CODE });
});
document.getElementById("home-game-btn").addEventListener("click", () => {
  navigate("/game", { gameCode: DEFAULT_GAME_CODE });
});

// 교직원 코드 제어
document.getElementById("save-teacher-code").addEventListener("click", () => {
  navigate("/teacher", { teacherCode: teacherCodeInput.value });
});
document.getElementById("open-game-with-code").addEventListener("click", () => {
  navigate("/game", { gameCode: studentCodeInput.value });
});

// 게임 로직
const stageEl = document.getElementById("stage");
const scoreEl = document.getElementById("score");
const timeEl = document.getElementById("time");
const missionText = document.getElementById("mission-text");
const optionsEl = document.getElementById("options");
const msgEl = document.getElementById("game-msg");

function syncHud() {
  stageEl.textContent = `${Math.min(stage + 1, MISSIONS.length)} / ${MISSIONS.length}`;
  scoreEl.textContent = String(score);
  timeEl.textContent = `${Math.max(0, timeLeft)}s`;
}

function renderMission() {
  optionsEl.innerHTML = "";
  if (!playing) return;
  if (stage >= MISSIONS.length) {
    playing = false;
    clearInterval(timer);
    missionText.textContent = `완료! 최종 점수: ${score}점`;
    return;
  }
  const cur = MISSIONS[stage];
  missionText.textContent = cur.q;
  cur.a.forEach((label, idx) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "opt-btn";
    b.textContent = label;
    b.addEventListener("click", () => {
      if (!playing) return;
      if (idx === cur.ok) { score += 100; msgEl.textContent = "정답 (+100)"; }
      else { msgEl.textContent = "오답"; }
      stage += 1;
      syncHud();
      renderMission();
    });
    optionsEl.appendChild(b);
  });
}

document.getElementById("start-game").addEventListener("click", () => {
  clearInterval(timer);
  stage = 0; score = 0; timeLeft = 30; playing = true; msgEl.textContent = "";
  syncHud(); renderMission();
  timer = setInterval(() => {
    timeLeft -= 1;
    syncHud();
    if (timeLeft <= 0) {
      clearInterval(timer); playing = false; optionsEl.innerHTML = "";
      missionText.textContent = `시간 종료! 최종 점수: ${score}점`;
    }
  }, 1000);
});

document.getElementById("reset-game").addEventListener("click", () => {
  clearInterval(timer);
  stage = 0; score = 0; timeLeft = 30; playing = false; msgEl.textContent = ""; optionsEl.innerHTML = "";
  missionText.textContent = "시작을 누르면 미션이 표시됩니다.";
  syncHud();
});

window.addEventListener("popstate", renderRoute);
window.addEventListener("hashchange", renderRoute);
window.addEventListener("DOMContentLoaded", () => {
  syncHud();
  renderRoute();
});
