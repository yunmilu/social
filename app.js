const views = document.querySelectorAll(".view");
const navButtons = document.querySelectorAll("[data-target]");
const code = document.getElementById("code");

function showView(targetName) {
  const targetSection = document.getElementById(`view-${targetName}`);
  if (!targetSection) return;
// 수업 코드 숫자 6자리 제한
code.addEventListener("input", () => {

  views.forEach((section) => section.classList.remove("active"));
  targetSection.classList.add("active");
  window.location.hash = targetName === "home" ? "" : targetName;
}

navButtons.forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    showView(btn.dataset.target);
  });
});

function syncViewFromHash() {
  const hash = window.location.hash.replace("#", "");
  showView(hash === "staff" || hash === "game" ? hash : "home");
}

window.addEventListener("hashchange", syncViewFromHash);
window.addEventListener("DOMContentLoaded", syncViewFromHash);

// --- 교직원용 공지 기능 ---
const noticeForm = document.getElementById("notice-form");
const noticeInput = document.getElementById("notice-input");
const noticeList = document.getElementById("notice-list");
const NOTICE_KEY = "yunmilu_notices_v1";

function loadNotices() {
  try {
    return JSON.parse(localStorage.getItem(NOTICE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveNotices(items) {
  localStorage.setItem(NOTICE_KEY, JSON.stringify(items));
}
  code.value = code.value
    .replace(/[^0-9]/g, "")
    .slice(0, 6);

function renderNotices() {
  const items = loadNotices();
  noticeList.innerHTML = "";

  items.forEach((text, index) => {
    const li = document.createElement("li");
    const span = document.createElement("span");
    span.textContent = text;

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "delete-btn";
    delBtn.textContent = "삭제";
    delBtn.addEventListener("click", () => {
      const next = loadNotices().filter((_, i) => i !== index);
      saveNotices(next);
      renderNotices();
    });

    li.append(span, delBtn);
    noticeList.appendChild(li);
  });
}

noticeForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const value = noticeInput.value.trim();
  if (!value) return;

  const next = [value, ...loadNotices()];
  saveNotices(next);
  noticeInput.value = "";
  renderNotices();
});

renderNotices();
// URL에 수업 코드가 있으면 자동 입력
const savedCode = new URLSearchParams(
  location.search
).get("code");

// --- 미니게임 기능 ---
const startGameBtn = document.getElementById("start-game-btn");
const tapBtn = document.getElementById("tap-btn");
const scoreEl = document.getElementById("score");
const timeLeftEl = document.getElementById("time-left");
const bestScoreEl = document.getElementById("best-score");
const gameStatusEl = document.getElementById("game-status");
const BEST_KEY = "yunmilu_best_score_v1";
if (/^[0-9]{6}$/.test(savedCode)) {

let score = 0;
let timeLeft = 10;
let timerId = null;
let bestScore = Number(localStorage.getItem(BEST_KEY) || 0);
bestScoreEl.textContent = String(bestScore);
  code.value = savedCode;

function startGame() {
  clearInterval(timerId);
  score = 0;
  timeLeft = 10;
  scoreEl.textContent = "0";
  timeLeftEl.textContent = "10.0";
  gameStatusEl.textContent = "진행 중!";
  tapBtn.disabled = false;
  startGameBtn.disabled = true;

  const startedAt = Date.now();
  timerId = setInterval(() => {
    const elapsed = (Date.now() - startedAt) / 1000;
    timeLeft = Math.max(0, 10 - elapsed);
    timeLeftEl.textContent = timeLeft.toFixed(1);

    if (timeLeft <= 0) {
      clearInterval(timerId);
      tapBtn.disabled = true;
      startGameBtn.disabled = false;

      if (score > bestScore) {
        bestScore = score;
        localStorage.setItem(BEST_KEY, String(bestScore));
        bestScoreEl.textContent = String(bestScore);
        gameStatusEl.textContent = `종료! 새 최고 기록: ${score}점`;
      } else {
        gameStatusEl.textContent = `종료! 최종 점수: ${score}점`;
      }
    }
  }, 100);
}

startGameBtn.addEventListener("click", startGame);
tapBtn.addEventListener("click", () => {
  if (tapBtn.disabled) return;
  score += 1;
  scoreEl.textContent = String(score);
});
