'use strict';
const CONFIG = {
  MODE: 'supabase',    // 'supabase' = 실제 수업용, 'local' = 혼자 테스트용
  SUPABASE_URL: 'https://bjovtcbpecqiseyggiwh.supabase.co',    // 예: 'https://abcdefgh.supabase.co'
  SUPABASE_KEY: 'sb_publishable_kp6sDgxCsMaCrof8JbfauA_vJHrtXgZ',    // Project Settings > API 의 anon(public) 키 또는 publishable 키
  POLL_MS: 1500,       // 서버 확인 주기(ms)
  DEFAULT_LIMIT: 20,   // 문제당 제한 시간(초)
};

/* ---------- 유틸 ---------- */
const SHAPES = ['▲', '◆', '●', '■'];
const SAMPLE_QUESTIONS = [
  { q: '근로기준법이 정한 성인 근로자의 1주 법정 근로시간(휴게시간 제외)은?', o: ['30시간', '40시간', '44시간', '52시간'], a: 1 },
  { q: '최저임금을 심의·의결하는 기관은?', o: ['국회', '대법원', '최저임금위원회', '한국은행'], a: 2 },
  { q: '헌법이 보장하는 노동 3권에 속하지 않는 것은?', o: ['단결권', '단체교섭권', '단체행동권', '선거권'], a: 3 },
  { q: '부당해고를 당했을 때 구제를 신청하는 기관은?', o: ['노동위원회', '선거관리위원회', '교육청', '소비자원'], a: 0 },
  { q: '주휴수당은 1주 소정근로시간이 몇 시간 이상일 때 받을 수 있을까?', o: ['10시간', '15시간', '25시간', '35시간'], a: 1 },
];

const $ = (s, r = document) => r.querySelector(s);
const toArr = v => (!v ? [] : Array.isArray(v) ? v.filter(x => x != null) : Object.values(v));
const rid = (n = 8) => Array.from({ length: n }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  kids.flat(Infinity).forEach(c => {
    if (c == null || c === false) return;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  });
  return el;
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- 저장소(서버 / 로컬) ---------- */
function setPath(obj, path, val) {
  const ks = path.split('/');
  let o = obj;
  for (let i = 0; i < ks.length - 1; i++) {
    if (typeof o[ks[i]] !== 'object' || o[ks[i]] === null) o[ks[i]] = {};
    o = o[ks[i]];
  }
  if (val === null) delete o[ks[ks.length - 1]];
  else o[ks[ks.length - 1]] = val;
}

const sha = async str => {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
};
function flatten(path, val, out) {
  if (val !== null && typeof val === 'object') {
    for (const [k, v] of Object.entries(val)) flatten(path ? path + '/' + k : k, v, out);
  } else if (val !== undefined && val !== null) out.push({ path, value: val });
}
function build(rows) {
  const root = {};
  for (const { path, value } of rows) setPath(root, path, value);
  return root;
}

const Store = CONFIG.MODE === 'local' ? {
  mode: 'local',
  async get(room) { const s = localStorage.getItem('rally:room:' + room); return s ? JSON.parse(s) : null; },
  async set(room, obj) { localStorage.setItem('rally:room:' + room, JSON.stringify(obj)); },
  async patch(room, obj) {
    const cur = (await this.get(room)) || {};
    for (const [k, v] of Object.entries(obj)) setPath(cur, k, v);
    await this.set(room, cur);
  },
  async del(room) { localStorage.removeItem('rally:room:' + room); },
  async checkPin(room, pin) { const r = await this.get(room); return !!r && String(r.pin) === String(pin); },
  async ping() { return { ok: true }; },
} : {
  mode: 'online',
  async req(method, query, body, extra = {}) {
    if (!CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_KEY) throw new Error('app.js 맨 위 CONFIG 에 SUPABASE_URL 과 SUPABASE_KEY 를 넣어 주세요.');
    const headers = { apikey: CONFIG.SUPABASE_KEY, 'Content-Type': 'application/json', ...extra };
    if (CONFIG.SUPABASE_KEY.startsWith('eyJ')) headers.Authorization = 'Bearer ' + CONFIG.SUPABASE_KEY;
    const r = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/room_fields${query}`, {
      method, headers, cache: 'no-store', body: body ? JSON.stringify(body) : undefined,
    });
    const txt = await r.text();
    let j = null;
    try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
    if (!r.ok) throw new Error((j && (j.message || j.hint)) || ('서버 오류 ' + r.status));
    return j;
  },
  async get(room) {
    const rows = (await this.req('GET', `?room=eq.${room}&select=path,value`)) || [];
    if (!rows.length) return null;
    const data = build(rows);
    delete data.pinHash; // 교사 PIN 해시는 화면 데이터에 포함하지 않음
    return data;
  },
  async upsert(room, obj) {
    const rows = [];
    for (const [k, v] of Object.entries(obj)) if (v !== null) flatten(k, v, rows);
    rows.forEach(r => { r.room = room; });
    if (rows.length) await this.req('POST', '?on_conflict=room,path', rows, { Prefer: 'resolution=merge-duplicates,return=minimal' });
  },
  async remove(room, keys) {
    if (!keys.length) return;
    const conds = keys.flatMap(k => [`path.eq.${k}`, `path.like.${k}/*`]).join(',');
    await this.req('DELETE', `?room=eq.${room}&or=(${conds})`, null, { Prefer: 'return=minimal' });
  },
  async set(room, obj) {
    const { pin, ...rest } = obj;
    if (pin != null) rest.pinHash = await sha(room + ':' + pin);
    await this.del(room);
    await this.upsert(room, rest);
  },
  async patch(room, obj) {
    await this.remove(room, Object.keys(obj).filter(k => obj[k] === null));
    await this.upsert(room, obj);
  },
  async del(room) { await this.req('DELETE', `?room=eq.${room}`, null, { Prefer: 'return=minimal' }); },
  async checkPin(room, pin) {
    const rows = (await this.req('GET', `?room=eq.${room}&path=eq.pinHash&select=value`)) || [];
    return rows.length > 0 && rows[0].value === await sha(room + ':' + pin);
  },
  async ping() { await this.req('GET', '?select=path&limit=1'); return { ok: true }; },
};

/* ---------- 상태 ---------- */
const S = {
  view: 'home',      // home | edit | room
  session: null,     // { role:'teacher'|'student', room, id, name }
  room: null,        // 정규화된 방 데이터
  draft: null,       // 교사 문제 편집 중 임시 데이터
  overlay: false,    // 순위 패널
  localAns: {},      // 학생: 이미 제출한 답 { qIndex: choice }
};
const startAt = {};  // qIndex -> performance.now() (이 기기가 문제를 처음 본 시각)
let lastJSON = '';
let revealing = false;
let pollTimer = null;

const saveSession = () => S.session
  ? localStorage.setItem('rally:session', JSON.stringify(S.session))
  : localStorage.removeItem('rally:session');

function normalize(r) {
  r.questions = toArr(r.questions).map(q => ({ q: q.q, o: toArr(q.o), a: Number(q.a) }));
  r.players = r.players || {};
  r.limit = Number(r.limit) || CONFIG.DEFAULT_LIMIT;
  r.qIndex = Number(r.qIndex) || 0;
  return r;
}

const rankList = room => Object.entries(room.players || {})
  .map(([id, p]) => ({ id, name: p.name || '이름없음', score: p.score || 0, last: p.last || 0, kart: p.kart }))
  .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'ko'));

/* ---------- 폴링 ---------- */
function startPolling() {
  stopPolling();
  poll();
  pollTimer = setInterval(poll, CONFIG.POLL_MS);
}
function stopPolling() { clearInterval(pollTimer); pollTimer = null; }

async function poll() {
  if (!S.session) return;
  try {
    const r = await Store.get(S.session.room);
    if (r === null) {
      if (S.session.role === 'student') { toast('방이 닫혔어요'); leaveRoom(); }
      return;
    }
    const j = JSON.stringify(r);
    if (j === lastJSON) return;
    lastJSON = j;
    S.room = normalize(r);
    onRoomChange();
    render();
  } catch (e) { /* 일시적인 네트워크 오류는 무시하고 다음 주기에 재시도 */ }
}

function onRoomChange() {
  const r = S.room;
  if (r.phase === 'lobby') { for (const k in startAt) delete startAt[k]; S.localAns = {}; }
  if (r.phase === 'question' && !(r.qIndex in startAt)) startAt[r.qIndex] = performance.now();
}

/* ---------- 타이머 틱 (화면 전체 재렌더 없이 막대만 갱신) ---------- */
setInterval(() => {
  const r = S.room;
  if (!r || r.phase !== 'question' || !(r.qIndex in startAt)) return;
  const elapsed = (performance.now() - startAt[r.qIndex]) / 1000;
  const left = Math.max(0, r.limit - elapsed);
  const bar = $('#tbar'), num = $('#tnum');
  if (bar) { bar.style.width = (left / r.limit * 100) + '%'; bar.parentElement.classList.toggle('low', left <= 5); }
  if (num) num.textContent = Math.ceil(left) + '초';
  if (S.session && S.session.role === 'teacher') {
    const total = Object.keys(r.players).length;
    const answered = answeredCount(r);
    if (left <= 0 || (total > 0 && answered >= total)) reveal();
  }
}, 250);

function answeredCount(r) {
  return Object.values(r.players).filter(p => p.answers && p.answers[r.qIndex]).length;
}

/* ---------- 교사 동작 ---------- */
async function createRoom() {
  const d = S.draft;
  const err = validateDraft(d);
  if (err) return setErr(err);
  let code, tries = 0;
  do { code = String(Math.floor(1000 + Math.random() * 9000)); tries++; }
  while ((await Store.get(code)) && tries < 20);
  const room = {
    code, pin: d.pin, phase: 'lobby', qIndex: 0, limit: d.limit, createdAt: Date.now(),
    questions: d.questions.map(q => ({ q: q.q.trim(), o: q.o.map(x => x.trim()), a: q.a })),
  };
  await Store.set(code, room);
  localStorage.setItem('rally:draft', JSON.stringify(d));
  enterRoom({ role: 'teacher', room: code, id: 'teacher', name: '교사' });
}

async function teacherLogin(code, pin) {
  if (!/^\d{4}$/.test(code)) return setErr('방 코드는 숫자 4자리예요.');
  const r = await Store.get(code);
  if (!r) return setErr('그런 방이 없어요.');
  if (!(await Store.checkPin(code, pin))) return setErr('교사 PIN이 달라요.');
  enterRoom({ role: 'teacher', room: code, id: 'teacher', name: '교사' });
}

const patchRoom = async p => { await Store.patch(S.session.room, p); await poll(); };
const startGame = () => patchRoom({ phase: 'question', qIndex: 0 });

async function reveal() {
  const r = S.room;
  if (revealing || !r || r.phase !== 'question') return;
  revealing = true;
  const q = r.questions[r.qIndex];
  const patch = { phase: 'reveal' };
  for (const [id, p] of Object.entries(r.players)) {
    const a = p.answers && p.answers[r.qIndex];
    let pts = 0;
    if (a && Number(a.c) === q.a) pts = 500 + Math.round(500 * Math.max(0, 1 - a.t / (r.limit * 1000)));
    patch[`players/${id}/score`] = (p.score || 0) + pts;
    patch[`players/${id}/last`] = pts;
  }
  try { await patchRoom(patch); } finally { revealing = false; }
}

const nextQuestion = () => {
  const r = S.room;
  return r.qIndex + 1 < r.questions.length
    ? patchRoom({ phase: 'question', qIndex: r.qIndex + 1 })
    : patchRoom({ phase: 'final' });
};

async function resetGame() {
  const patch = { phase: 'lobby', qIndex: 0 };
  for (const id of Object.keys(S.room.players)) {
    patch[`players/${id}/score`] = 0; patch[`players/${id}/last`] = 0; patch[`players/${id}/answers`] = null;
  }
  await patchRoom(patch);
}

async function closeRoom() {
  if (!confirm('방을 닫을까요? 학생들은 접속이 끊겨요.')) return;
  await Store.del(S.session.room);
  leaveRoom();
}

/* ---------- 학생 동작 ---------- */
async function studentJoin(code, name, kart) {
  name = name.trim();
  if (!/^\d{4}$/.test(code)) return setErr('방 코드는 숫자 4자리예요.');
  if (!name) return setErr('이름을 입력해 주세요.');
  const r = await Store.get(code);
  if (!r) return setErr('그런 방이 없어요. 코드를 다시 확인해 주세요.');
  const id = rid();
  await Store.patch(code, { [`players/${id}`]: { name: name.slice(0, 12), score: 0, last: 0, kart: Number(kart) || 0, joined: Date.now() } });
  enterRoom({ role: 'student', room: code, id, name, kart: Number(kart) || 0 });
}

async function submitAnswer(c) {
  const r = S.room, i = r.qIndex;
  if (r.phase !== 'question' || S.localAns[i] != null || !(i in startAt)) return;
  const t = performance.now() - startAt[i];
  if (t > r.limit * 1000 + 400) return toast('시간이 끝났어요');
  S.localAns[i] = c;
  render();
  await Store.patch(S.session.room, { [`players/${S.session.id}/answers/${i}`]: { c, t: Math.round(Math.min(t, r.limit * 1000)) } });
}

/* ---------- 입장 / 퇴장 ---------- */
function enterRoom(session) {
  S.session = session; S.view = 'room'; S.room = null; lastJSON = '';
  for (const k in startAt) delete startAt[k];
  saveSession();
  history.replaceState(null, '', location.pathname);
  render();
  startPolling();
}
function leaveRoom() {
  stopPolling();
  S.session = null; S.room = null; S.view = 'home'; S.overlay = false; lastJSON = '';
  saveSession();
  render();
}

/* ---------- 문제 편집 ---------- */
function newDraft() {
  try {
    const saved = JSON.parse(localStorage.getItem('rally:draft'));
    if (saved && saved.questions && saved.questions.length) return saved;
  } catch (e) {}
  return { limit: CONFIG.DEFAULT_LIMIT, pin: '', questions: JSON.parse(JSON.stringify(SAMPLE_QUESTIONS)) };
}
function validateDraft(d) {
  if (!/^\d{4}$/.test(String(d.pin))) return '교사 PIN을 숫자 4자리로 정해 주세요.';
  if (!d.questions.length) return '문제를 1개 이상 만들어 주세요.';
  for (let i = 0; i < d.questions.length; i++) {
    const q = d.questions[i];
    if (!q.q.trim()) return `${i + 1}번 문제 내용을 입력해 주세요.`;
    if (q.o.some(x => !x.trim())) return `${i + 1}번 문제의 보기 4개를 모두 채워 주세요.`;
  }
  return '';
}
const setErr = m => { const e = $('#err'); if (e) e.textContent = m; };
const persistDraft = () => localStorage.setItem('rally:draft', JSON.stringify(S.draft));
const showErr = e => { const m = '⚠️ ' + ((e && e.message) || '서버와 연결하지 못했어요'); setErr(m); toast(m); };
const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { showErr(e); } };

async function checkServer() {
  const el = $('#status');
  if (!el) return;
  try {
    await Store.ping();
    if (!$('#status')) return;
    el.textContent = Store.mode === 'local' ? '🧪 로컬 테스트 모드' : '✅ 서버 연결 정상';
    el.style.color = 'var(--ok)';
  } catch (e) {
    if (!$('#status')) return;
    el.textContent = '⚠️ 서버 연결 문제: ' + e.message;
    el.style.color = 'var(--bad)';
  }
}

/* ==========================================================================
   화면 렌더링
   ========================================================================== */
function render() {
  const app = $('#app');
  app.replaceChildren();
  const tr = $('#topRight');
  tr.replaceChildren();

  if (S.view === 'home') app.append(viewHome());
  else if (S.view === 'edit') app.append(viewEdit());
  else if (S.view === 'room') {
    if (S.session) {
      tr.append(
        h('span', { class: 'pill' }, `${S.session.role === 'teacher' ? '교사' : S.session.name} · 방 ${S.session.room}`),
        h('button', { class: 'btn ghost', style: 'padding:6px 12px', onclick: () => { S.overlay = true; render(); } }, '🏆 순위'),
        h('button', { class: 'btn ghost', style: 'padding:6px 12px', onclick: () => { if (S.session.role === 'student' || confirm('교사 화면에서 나갈까요? (방은 유지돼요)')) leaveRoom(); } }, '나가기'),
      );
    }
    if (!S.room) app.append(h('div', { class: 'waiting' }, h('div', { class: 'spin' }, '🏃'), h('p', {}, '방에 연결하는 중…')));
    else app.append(S.session.role === 'teacher' ? viewTeacher() : viewStudent());
    if (S.overlay && S.room) document.body.append(viewOverlay());
  }
  if (!(S.overlay && S.view === 'room')) document.querySelectorAll('.overlay').forEach(o => o.remove());
}

/* ----- 홈 ----- */
function viewHome() {
  const params = new URLSearchParams(location.search);
  const preCode = (params.get('room') || '').replace(/\D/g, '').slice(0, 4);
  const code = h('input', { type: 'text', inputmode: 'numeric', maxlength: 4, placeholder: '방 코드 (숫자 4자리)', value: preCode });
  const name = h('input', { type: 'text', maxlength: 12, placeholder: '내 이름' });
  const tcode = h('input', { type: 'text', inputmode: 'numeric', maxlength: 4, placeholder: '방 코드' });
  const tpin = h('input', { type: 'password', inputmode: 'numeric', maxlength: 4, placeholder: '교사 PIN' });
  setTimeout(checkServer, 0);
  let pickedKart = Number(localStorage.getItem('rally:kart')) || 0;
  const pickWrap = h('div', {});
  const drawPick = () => pickWrap.replaceChildren(kartPicker(pickedKart, k => { pickedKart = k; localStorage.setItem('rally:kart', k); drawPick(); }));
  drawPick();

  return h('div', {},
    h('h1', {}, '생각의 레이스'),
    h('p', { class: 'sub' }, '교실 퀴즈 · 빠르고 정확하게 답하고, 우리 반 레이스에서 1등을 노려보세요!'),
    Store.mode === 'local' ? h('div', { class: 'card hint' }, '⚠️ 로컬 테스트 모드예요. 같은 브라우저의 다른 탭끼리만 연결됩니다. 실제 수업에서는 app.js 맨 위 CONFIG.MODE 를 api 로 바꿔 주세요.') : null,
    h('div', { class: 'grid2' },
      h('div', { class: 'card' },
        h('h2', {}, '🙋 학생으로 입장'),
        h('label', {}, '방 코드'), code,
        h('label', {}, '이름'), name,
        h('label', {}, '내 카트 고르기'), pickWrap,
        h('div', { style: 'margin-top:12px' }, h('button', { class: 'btn block big', onclick: guard(() => studentJoin(code.value, name.value, pickedKart)) }, '입장하기')),
      ),
      h('div', { class: 'card' },
        h('h2', {}, '👩‍🏫 교사'),
        h('p', { class: 'sub', style: 'margin-bottom:8px' }, '새 수업방을 만들어요.'),
        h('button', { class: 'btn block', onclick: () => { S.draft = newDraft(); S.view = 'edit'; render(); } }, '＋ 새 수업방 만들기'),
        h('hr', { style: 'border:0;border-top:1px solid var(--line);margin:18px 0' }),
        h('p', { class: 'sub', style: 'margin-bottom:0' }, '이미 만든 방에 다시 들어가기'),
        tcode, h('div', { style: 'height:8px' }), tpin,
        h('div', { style: 'margin-top:12px' }, h('button', { class: 'btn ghost block', onclick: guard(() => teacherLogin(tcode.value, tpin.value)) }, '교사로 재입장')),
      ),
    ),
    h('div', { id: 'status', class: 'hint', style: 'margin-top:8px' }, '서버 확인 중…'),
    h('div', { id: 'err', class: 'err' }),
  );
}

/* ----- 교사: 문제 편집 ----- */
function viewEdit() {
  const d = S.draft;
  const list = h('div', {});
  const redraw = () => { list.replaceChildren(...d.questions.map(qCard)); };

  function qCard(q, i) {
    return h('div', { class: 'qedit' },
      h('div', { class: 'row between' },
        h('strong', {}, `문제 ${i + 1}`),
        h('button', { class: 'btn danger', style: 'padding:4px 10px', onclick: () => { d.questions.splice(i, 1); persistDraft(); redraw(); } }, '삭제'),
      ),
      h('textarea', { placeholder: '문제 내용을 입력하세요', oninput: e => { q.q = e.target.value; persistDraft(); } }, q.q),
      q.o.map((opt, k) => h('div', { class: 'oprow' },
        h('input', { type: 'radio', name: 'ans' + i, checked: q.a === k, title: '정답', onchange: () => { q.a = k; persistDraft(); } }),
        h('span', { class: 'tag c' + k }, SHAPES[k]),
        h('input', { type: 'text', value: opt, placeholder: `보기 ${k + 1}`, oninput: e => { q.o[k] = e.target.value; persistDraft(); } }),
      )),
      h('div', { class: 'hint', style: 'margin-top:6px' }, '● 라디오 버튼을 누른 보기가 정답이에요.'),
    );
  }
  redraw();

  const limit = h('input', { type: 'number', min: 5, max: 120, value: d.limit, oninput: e => { d.limit = Math.max(5, Math.min(120, +e.target.value || 20)); persistDraft(); } });
  const pin = h('input', { type: 'password', inputmode: 'numeric', maxlength: 4, placeholder: '숫자 4자리', value: d.pin, oninput: e => { d.pin = e.target.value; persistDraft(); } });

  return h('div', {},
    h('div', { class: 'row between' }, h('h1', {}, '수업방 만들기'), h('button', { class: 'btn ghost', onclick: () => { S.view = 'home'; render(); } }, '← 홈')),
    h('p', { class: 'sub' }, '기본으로 노동 단원 예시 문제 5개가 들어 있어요. 자유롭게 고치고 추가하세요.'),
    h('div', { class: 'card' },
      h('div', { class: 'grid2' },
        h('div', {}, h('label', {}, '문제당 제한 시간(초)'), limit),
        h('div', {}, h('label', {}, '교사 PIN (재입장용)'), pin),
      ),
    ),
    list,
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost', onclick: () => { d.questions.push({ q: '', o: ['', '', '', ''], a: 0 }); persistDraft(); redraw(); } }, '＋ 문제 추가'),
      h('button', { class: 'btn big', onclick: guard(createRoom) }, '🚀 방 열기'),
    ),
    h('div', { id: 'err', class: 'err' }),
  );
}

/* ----- 카트(캐릭터) ----- */
const KARTS = [
  { name: '민트', src: 'kart-mint.png', color: '#1fd1c0' },
  { name: '핑크', src: 'kart-pink.png', color: '#ff5fa2' },
  { name: '오렌지', src: 'kart-orange.png', color: '#ff9f1a' },
];
const kartOf = p => KARTS[Number(p.kart)] || KARTS[[...String(p.id || '')].reduce((n, c) => n + c.charCodeAt(0), 0) % KARTS.length];
const kartImg = (p, cls = 'kimg') => h('img', { class: cls, src: kartOf(p).src, alt: '', draggable: 'false' });
function kartPicker(current, onPick) {
  return h('div', { class: 'kart-pick' }, KARTS.map((k, i) => h('button', {
    type: 'button', class: 'kart-opt' + (Number(current) === i ? ' on' : ''), style: `--c:${k.color}`, onclick: () => onPick(i),
  }, h('img', { src: k.src, alt: k.name, draggable: 'false' }), h('span', {}, k.name))));
}
async function changeKart(k) {
  S.session.kart = k; saveSession();
  await Store.patch(S.session.room, { [`players/${S.session.id}/kart`]: k });
  await poll();
}

/* ----- 공통: 레이스 트랙 ----- */
const RACE_COLORS = ['#e03131', '#1c7ed6', '#f08c00', '#2f9e44', '#9c36b5', '#0c8599', '#d6336c', '#5c940d'];
const colorOf = id => RACE_COLORS[[...String(id)].reduce((n, c) => n + c.charCodeAt(0), 0) % RACE_COLORS.length];

// animate=true 이면 이번 문제에서 얻은 점수만큼 "출발 위치 → 새 위치"로 달려가는 애니메이션을 보여줘요.
function raceTrack(room, meId, { animate = false, limitRows = 10 } = {}) {
  const all = rankList(room);
  const maxScore = Math.max(1, room.questions.length * 1000);
  const posOf = sc => 4 + Math.min(1, Math.max(0, sc) / maxScore) * 84;
  let rows = all.slice(0, limitRows);
  const me = all.find(p => p.id === meId);
  if (me && !rows.includes(me)) rows = [...rows.slice(0, limitRows - 1), me];

  const lanes = rows.map(p => {
    const target = posOf(p.score);
    const from = animate ? posOf(p.score - p.last) : target;
    const isLeader = p.score > 0 && all[0].id === p.id;
    const racer = h('div', { class: 'racer' + (target > 58 ? ' left' : ''), style: `left:${from}%;--c:${colorOf(p.id)}` },
      h('span', { class: 'bub', style: `border-color:${kartOf(p).color}` }, isLeader ? h('span', { class: 'crown' }, '👑') : null, kartImg(p, 'kimg-fill')),
      h('span', { class: 'tag' }, p.name),
    );
    if (animate && from !== target) requestAnimationFrame(() => requestAnimationFrame(() => { racer.style.left = target + '%'; }));
    return h('div', { class: 'rlane' + (p.id === meId ? ' me' : '') },
      h('span', { class: 'rk' }, all.indexOf(p) + 1),
      h('div', { class: 'road' }, h('div', { class: 'start' }), h('div', { class: 'finish' }), racer),
      h('span', { class: 'sc' }, p.score),
    );
  });
  return h('div', { class: 'race' }, lanes, all.length > rows.length ? h('div', { class: 'hint center' }, `외 ${all.length - rows.length}명`) : null);
}

function rankingList(room, meId) {
  const all = rankList(room);
  if (!all.length) return h('p', { class: 'sub' }, '아직 참가자가 없어요.');
  return h('ol', { class: 'rank' }, all.map((p, i) => h('li', { class: p.id === meId ? 'me' : '' },
    h('span', { class: 'n' }, i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1),
    kartImg(p, 'kimg sm'),
    h('span', { class: 'nm' }, p.name),
    h('span', { class: 'sc' }, p.score + '점'),
  )));
}

function podium(room) {
  const t = rankList(room).slice(0, 3);
  const slot = (p, cls, medal) => p ? h('div', { class: 'pod ' + cls }, h('div', { class: 'medal' }, medal), kartImg(p, 'kimg pod-img'), h('div', { class: 'nm' }, p.name), h('div', { class: 'bar' }, p.score)) : h('div', { class: 'pod' });
  return h('div', { class: 'podium' }, slot(t[1], 'p2', '🥈'), slot(t[0], 'p1', '🥇'), slot(t[2], 'p3', '🥉'));
}

function viewOverlay() {
  document.querySelectorAll('.overlay').forEach(o => o.remove());
  const close = () => { S.overlay = false; render(); };
  return h('div', { class: 'overlay', onclick: e => { if (e.target.classList.contains('overlay')) close(); } },
    h('div', { class: 'sheet' },
      h('div', { class: 'row between' }, h('h2', {}, '🏆 우리 반 전체 순위'), h('button', { class: 'btn ghost', onclick: close }, '닫기')),
      rankingList(S.room, S.session.id),
    ),
  );
}

/* ----- 공통: 문제 + 보기 ----- */
function questionBlock(r, { interactive, showAnswer, myChoice, counts }) {
  const q = r.questions[r.qIndex];
  return h('div', { class: 'card' },
    h('div', { class: 'qhead' }, h('span', {}, `문제 ${r.qIndex + 1} / ${r.questions.length}`), h('span', { id: 'tnum' }, showAnswer ? '' : r.limit + '초')),
    showAnswer ? null : h('div', { class: 'timer' }, h('div', { id: 'tbar' })),
    h('div', { class: 'qtext' }, q.q),
    h('div', { class: 'opts' }, q.o.map((text, k) => h('button', {
      class: `opt c${k}` + (showAnswer ? (k === q.a ? ' correct' : ' dim') : '') + (myChoice === k ? ' picked' : ''),
      disabled: !interactive,
      onclick: () => submitAnswer(k),
    },
      h('span', { class: 'shape' }, SHAPES[k]), h('span', {}, text),
      counts ? h('span', { class: 'count' }, counts[k]) : null,
    ))),
  );
}

/* ----- 교사 화면 ----- */
function viewTeacher() {
  const r = S.room, players = rankList(r);
  const link = `${location.origin}${location.pathname}?room=${r.code}`;

  if (r.phase === 'lobby') {
    return h('div', {},
      h('div', { class: 'card center' },
        h('p', { class: 'sub', style: 'margin:0' }, '학생들은 이 링크로 접속해서 방 코드를 입력해요'),
        h('div', { class: 'code' }, r.code),
        h('div', { class: 'row', style: 'justify-content:center' },
          h('button', { class: 'btn ghost', onclick: () => { navigator.clipboard?.writeText(link); toast('링크를 복사했어요'); } }, '🔗 학생용 링크 복사'),
          h('span', { class: 'hint' }, link),
        ),
      ),
      h('div', { class: 'card' },
        h('h3', {}, `🏁 출발선 · 참가자 ${players.length}명`),
        players.length ? raceTrack(r, null, { limitRows: 12 }) : h('p', { class: 'sub' }, '학생이 들어오길 기다리는 중…'),
      ),
      h('div', { class: 'row' },
        h('button', { class: 'btn big', disabled: !players.length, onclick: startGame }, `▶ 게임 시작 (문제 ${r.questions.length}개)`),
        h('button', { class: 'btn danger', onclick: closeRoom }, '방 닫기'),
      ),
    );
  }

  if (r.phase === 'question') {
    const total = players.length, answered = answeredCount(r);
    return h('div', {},
      questionBlock(r, { interactive: false }),
      h('div', { class: 'card row between' },
        h('strong', {}, `✍️ 응답 ${answered} / ${total}명`),
        h('button', { class: 'btn', onclick: reveal }, '정답 공개'),
      ),
      h('div', { class: 'card' }, h('h3', {}, '🏁 레이스 현황'), raceTrack(r, null, { limitRows: 10 })),
    );
  }

  if (r.phase === 'reveal') {
    const q = r.questions[r.qIndex];
    const counts = q.o.map((_, k) => Object.values(r.players).filter(p => p.answers && p.answers[r.qIndex] && Number(p.answers[r.qIndex].c) === k).length);
    const last = r.qIndex + 1 >= r.questions.length;
    return h('div', {},
      questionBlock(r, { interactive: false, showAnswer: true, counts }),
      h('div', { class: 'card' }, h('h3', {}, '🏎️ 이번 문제 결과 — 달려라!'), raceTrack(r, null, { animate: true, limitRows: 12 })),
      h('div', { class: 'row' },
        h('button', { class: 'btn big', onclick: nextQuestion }, last ? '🏁 최종 결과 보기' : '다음 문제 ▶'),
      ),
    );
  }

  // final
  return h('div', {},
    h('div', { class: 'card center' }, h('h1', {}, '🏁 최종 결과'), podium(r)),
    h('div', { class: 'card' }, h('h3', {}, '🏁 최종 레이스'), raceTrack(r, null, { limitRows: 12 })),
    h('div', { class: 'card' }, h('h3', {}, '전체 순위'), rankingList(r, null)),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: resetGame }, '🔄 같은 문제로 다시 하기'),
      h('button', { class: 'btn danger', onclick: closeRoom }, '방 닫기'),
    ),
  );
}

/* ----- 학생 화면 ----- */
function viewStudent() {
  const r = S.room, id = S.session.id;
  const me = r.players[id];
  if (!me) { // 교사가 초기화했거나 지워진 경우 자동 재등록
    Store.patch(S.session.room, { [`players/${id}`]: { name: S.session.name, score: 0, last: 0, kart: S.session.kart || 0, joined: Date.now() } });
    return h('div', { class: 'waiting' }, h('div', { class: 'spin' }, '🔄'), h('p', {}, '다시 연결하는 중…'));
  }
  const rk = rankList(r);
  const myRank = rk.findIndex(p => p.id === id) + 1;

  if (r.phase === 'lobby') {
    return h('div', { class: 'card waiting' },
      h('div', { class: 'spin' }, '🏃'),
      h('h2', {}, `${me.name}님, 입장 완료!`),
      h('p', { class: 'sub' }, '선생님이 게임을 시작할 때까지 잠시만 기다려 주세요.'),
      h('h3', {}, '내 카트 바꾸기'),
      kartPicker(me.kart, k => changeKart(k)),
      raceTrack(r, id, { limitRows: 8 }),
    );
  }

  if (r.phase === 'question') {
    const chosen = S.localAns[r.qIndex] ?? (me.answers && me.answers[r.qIndex] ? Number(me.answers[r.qIndex].c) : null);
    return h('div', {},
      questionBlock(r, { interactive: chosen == null, myChoice: chosen }),
      chosen != null ? h('div', { class: 'card center' }, h('strong', {}, '✅ 제출 완료! 다른 친구들을 기다리는 중…')) : null,
      h('div', { class: 'card' }, h('h3', {}, '🏁 레이스 현황'), raceTrack(r, id, { limitRows: 6 })),
    );
  }

  if (r.phase === 'reveal') {
    const q = r.questions[r.qIndex];
    const a = me.answers && me.answers[r.qIndex];
    const ok = a && Number(a.c) === q.a;
    return h('div', {},
      h('div', { class: 'card result ' + (ok ? 'ok' : 'bad') },
        kartImg({ ...me, id }, 'kimg hero'),
        h('p', { class: 'big' }, ok ? '정답! 🎉' : a ? '아쉬워요 😢' : '시간 초과 ⏰'),
        ok ? h('p', { class: 'pts' }, `+${me.last}점`) : h('p', { class: 'sub' }, `정답: ${q.o[q.a]}`),
        h('p', {}, `현재 ${myRank}위 · ${me.score}점`),
      ),
      h('div', { class: 'card' }, h('h3', {}, '🏎️ 달려라!'), raceTrack(r, id, { animate: true, limitRows: 8 })),
      h('p', { class: 'center sub' }, '선생님이 다음 문제로 넘길 때까지 기다려 주세요.'),
    );
  }

  // final
  return h('div', {},
    h('div', { class: 'card center' },
      kartImg({ ...me, id }, 'kimg hero'),
      h('h1', {}, '🏁 게임 종료!'),
      h('p', { class: 'pts' }, `나는 ${rk.length}명 중 ${myRank}위 · ${me.score}점`),
      podium(r),
    ),
    h('div', { class: 'card' }, h('h3', {}, '🏁 최종 레이스'), raceTrack(r, id, { limitRows: 8 })),
    h('div', { class: 'card' }, h('h3', {}, '전체 순위'), rankingList(r, id)),
  );
}

/* ---------- 오류 알림 ---------- */
window.addEventListener('unhandledrejection', e => {
  const m = (e.reason && e.reason.message) || '';
  toast('⚠️ ' + (m || '서버와 연결하지 못했어요'));
});

/* ---------- 시작 ---------- */
(function init() {
  try {
    const saved = JSON.parse(localStorage.getItem('rally:session'));
    if (saved && saved.room) { enterRoom(saved); return; }
  } catch (e) {}
  render();
})();
