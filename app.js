const QUESTIONS = [
  {
    prompt: "1. 단체협약과 근로계약의 관계로 가장 알맞은 것은?",
    choices: ["근로계약이 유리하면 우선 적용", "단체협약이 무조건 무효", "구두 합의만 효력 있음"]
  },
  {
    prompt: "2. 최저임금제도의 주된 목적으로 꼽기 어려운 것은?",
    choices: ["임금의 최저수준 보장", "노동자 생활 안정", "임금명세서 교부 면제"]
  },
  {
    prompt: "3. 교실 퀴즈 토론: 우리 반에서 가장 먼저 지켜야 할 노동 권리는?",
    choices: ["휴게시간 보장", "부당해고 예방", "공정한 평가 기준"]
  }
];

const INITIAL_RANKING = [
  { team: "1모둠", score: 90 },
  { team: "2모둠", score: 80 },
  { team: "3모둠", score: 70 },
  { team: "4모둠", score: 60 }
];

const els = {
  roomHashInput: document.getElementById("room-hash-input"),
  teacherRoomLink: document.getElementById("teacher-room-link"),
  questionSelect: document.getElementById("question-select"),
  questionBadge: document.getElementById("question-badge"),
  questionPrompt: document.getElementById("question-prompt"),
  choicesList: document.getElementById("choices-list"),
  nextQuestionBtn: document.getElementById("next-question-btn"),
  liveRankingList: document.getElementById("live-ranking-list"),
  drawerRankingList: document.getElementById("drawer-ranking-list"),
  addScoreBtn: document.getElementById("add-score-btn"),
  openRankingBtn: document.getElementById("open-ranking-btn"),
  closeRankingBtn: document.getElementById("close-ranking-btn"),
  rankingBackdrop: document.getElementById("ranking-backdrop")
};

let currentIndex = 0;
let selectedChoice = null;
let ranking = [...INITIAL_RANKING];

function syncHash() {
  const raw = window.location.hash.replace(/^#/, "").trim() || "165360";
  els.roomHashInput.value = raw;
  els.teacherRoomLink.href = `./teacher#${raw}`;
}

function renderQuestionSelect() {
  els.questionSelect.innerHTML = QUESTIONS.map(
    (q, i) => `<option value="${i}">문항 ${i + 1}</option>`
  ).join("");
  els.questionSelect.value = String(currentIndex);
}

function renderQuestion() {
  const q = QUESTIONS[currentIndex];
  els.questionBadge.textContent = `${currentIndex + 1} / ${QUESTIONS.length}`;
  els.questionPrompt.textContent = q.prompt;
  els.choicesList.innerHTML = "";

  q.choices.forEach((choice, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `choice-btn${selectedChoice === idx ? " selected" : ""}`;
    btn.textContent = choice;
    btn.addEventListener("click", () => {
      selectedChoice = idx;
      renderQuestion();
    });
    els.choicesList.appendChild(btn);
  });
}

function renderRankings() {
  const sorted = [...ranking].sort((a, b) => b.score - a.score);
  const markup = sorted
    .map(
      (row, idx) =>
        `<li class="ranking-item"><span>${idx + 1}위 · ${row.team}</span><strong>${row.score}점</strong></li>`
    )
    .join("");
  els.liveRankingList.innerHTML = markup;
  els.drawerRankingList.innerHTML = markup;
}

els.roomHashInput.addEventListener("input", () => {
  const clean = els.roomHashInput.value.trim() || "165360";
  window.location.hash = `#${clean}`;
  els.teacherRoomLink.href = `./teacher#${clean}`;
});

els.questionSelect.addEventListener("change", (e) => {
  currentIndex = Number(e.target.value) || 0;
  selectedChoice = null;
  renderQuestion();
});

els.nextQuestionBtn.addEventListener("click", () => {
  currentIndex = (currentIndex + 1) % QUESTIONS.length;
  selectedChoice = null;
  els.questionSelect.value = String(currentIndex);
  renderQuestion();
});

els.addScoreBtn.addEventListener("click", () => {
  const target = ranking[currentIndex % ranking.length];
  target.score += 10;
  renderRankings();
});

els.openRankingBtn.addEventListener("click", () => {
  els.rankingBackdrop.classList.remove("hidden");
});

els.closeRankingBtn.addEventListener("click", () => {
  els.rankingBackdrop.classList.add("hidden");
});

els.rankingBackdrop.addEventListener("click", (e) => {
  if (e.target === els.rankingBackdrop) {
    els.rankingBackdrop.classList.add("hidden");
  }
});

window.addEventListener("hashchange", syncHash);

syncHash();
renderQuestionSelect();
renderQuestion();
renderRankings();
