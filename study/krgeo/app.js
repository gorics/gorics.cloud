// Korean Geography Study App - Restored & Enhanced
// Agent: GROK-AUTO-02 | 2026-12-20
// P1: Concept → Quiz → Grade → FSRS-like next due → Evidence log with integrity hash
// Builds on prior GROK-AUTO-01/02 enhancements. LocalStorage persistence. SAFE_RUN.

(function () {
  'use strict';

  const DATA = window.KRGEO_DATA || { topics: [], compares: [], examSense: [] };
  const STORAGE_KEY = 'krgeo_state_v1';
  const HASH_SALT = 'gorics-krgeo-evidence-2026';

  let state = loadState();
  let currentQuiz = null;
  let currentTopicId = DATA.topics[0]?.id || null;

  // ---------- State & Persistence ----------
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      if (!verifyIntegrity(parsed)) {
        console.warn('Integrity check failed, resetting');
        return defaultState();
      }
      return parsed;
    } catch {
      return defaultState();
    }
  }

  function defaultState() {
    return {
      cards: {},          // id -> { stability, difficulty, last, next, reviews, lapses }
      wrongNotes: [],     // [{q, a, topic, ts}]
      daily: { date: today(), count: 0 },
      evidenceLog: [],    // [{ts, action, hash, payload}]
      score: 0,
      streak: 0,
      version: 1
    };
  }

  function saveState() {
    state.integrity = computeHash(state);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function computeHash(obj) {
    const copy = { ...obj };
    delete copy.integrity;
    const str = JSON.stringify(copy) + HASH_SALT;
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(31, h) + str.charCodeAt(i) | 0;
    }
    return (h >>> 0).toString(16);
  }

  function verifyIntegrity(obj) {
    if (!obj || typeof obj !== 'object') return false;
    const expected = obj.integrity;
    const actual = computeHash(obj);
    return expected === actual;
  }

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function ensureDaily() {
    const t = today();
    if (state.daily.date !== t) {
      state.daily = { date: t, count: 0 };
    }
  }

  // ---------- FSRS-like Scheduling (simplified, evidence-aligned) ----------
  // Stability grows with good grades, difficulty adjusts. Intervals ~ stability * multiplier.
  function updateMemory(cardId, grade) {
    // grade: 1=again, 2=hard, 3=good, 4=easy
    if (!state.cards[cardId]) {
      state.cards[cardId] = { stability: 1, difficulty: 5, last: Date.now(), next: Date.now(), reviews: 0, lapses: 0 };
    }
    const c = state.cards[cardId];
    c.reviews++;
    c.last = Date.now();

    const multipliers = { 1: 0.4, 2: 0.8, 3: 2.2, 4: 3.5 };
    const mult = multipliers[grade] || 1;
    c.stability = Math.max(0.5, c.stability * mult);
    if (grade <= 2) {
      c.difficulty = Math.min(10, c.difficulty + 1);
      c.lapses++;
    } else {
      c.difficulty = Math.max(1, c.difficulty - 0.2);
    }

    const intervalDays = Math.max(1, Math.round(c.stability * (grade >= 3 ? 1.5 : 0.5)));
    c.next = Date.now() + intervalDays * 86400000;

    logEvidence('review', { cardId, grade, stability: c.stability.toFixed(2), nextDays: intervalDays });
    ensureDaily();
    state.daily.count++;
    saveState();
    return c;
  }

  function formatNextDue(ts) {
    const d = new Date(ts);
    const diff = Math.round((ts - Date.now()) / 86400000);
    if (diff <= 0) return '오늘 복습';
    if (diff === 1) return '내일';
    return `${diff}일 후 (${d.toLocaleDateString('ko-KR')})`;
  }

  function logEvidence(action, payload) {
    const entry = { ts: Date.now(), action, payload };
    entry.hash = computeHash(entry);
    state.evidenceLog.push(entry);
    if (state.evidenceLog.length > 200) state.evidenceLog.shift();
  }

  // ---------- UI Helpers ----------
  function $(id) { return document.getElementById(id); }

  function renderTopics() {
    const sel = $('topicSelect');
    if (!sel) return;
    sel.innerHTML = DATA.topics.map(t => `<option value="${t.id}">${t.title}</option>`).join('');
    sel.value = currentTopicId;
    sel.onchange = () => { currentTopicId = sel.value; renderTopicCard(); };
    renderTopicCard();
  }

  function renderTopicCard() {
    const t = DATA.topics.find(x => x.id === currentTopicId);
    const el = $('topicCard');
    if (!t || !el) return;
    el.innerHTML = `
      <h3>${t.title}</h3>
      <p>${t.summary}</p>
      <div class="keywords">${t.keywords.map(k => `<span>${k}</span>`).join('')}</div>
      <ul>${t.notes.map(n => `<li><strong>${n[0]}</strong>: ${n[1]}</li>`).join('')}</ul>
    `;
  }

  function renderCompares() {
    const el = $('compareList');
    if (!el) return;
    el.innerHTML = DATA.compares.map(c => `<div class="compare-item"><strong>${c[0]}</strong><br>${c[1]}</div>`).join('');
  }

  function renderChecklist() {
    const el = $('memoryChecklist');
    if (!el) return;
    el.innerHTML = DATA.examSense.map(s => `<label><input type="checkbox"> ${s}</label>`).join('');
  }

  // ---------- Quiz ----------
  const QUIZ_POOL = [
    { id: 'q1', topic: 'physical', q: '동해안의 특징은?', options: ['단조로운 해안선과 석호', '복잡한 해안선과 갯벌', '리아스식 해안', '갯벌 발달'], a: 0 },
    { id: 'q2', topic: 'physical', q: '제주도와 울릉도의 화산 지형 비교?', options: ['둘 다 순상', '제주 순상·울릉 종상', '둘 다 종상', '제주 종상·울릉 순상'], a: 1 },
    { id: 'q3', topic: 'climate', q: '영동지역 겨울 폭설의 주요 원인은?', options: ['해기차와 북서 계절풍', '폰 현상', '장마', '태풍'], a: 0 },
    { id: 'q4', topic: 'population', q: '세종시의 역할은?', options: ['공공기관 이전', '행정 기능 분산', '혁신도시', '교외화'], a: 1 },
    { id: 'q5', topic: 'industry', q: '첨단 산업 입지의 핵심 요인은?', options: ['원료와 시장', '연구 인력과 정보 접근성', '항만', '고속철도'], a: 1 }
  ];

  function pickQuiz() {
    // Prefer due cards if any, else random
    const due = QUIZ_POOL.filter(q => {
      const c = state.cards[q.id];
      return !c || c.next <= Date.now();
    });
    const pool = due.length ? due : QUIZ_POOL;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function renderQuiz() {
    currentQuiz = pickQuiz();
    const box = $('quizBox');
    if (!box || !currentQuiz) return;
    const dueInfo = state.cards[currentQuiz.id] ? formatNextDue(state.cards[currentQuiz.id].next) : '신규';
    box.innerHTML = `
      <p class="quiz-q">${currentQuiz.q}</p>
      <div class="options">${currentQuiz.options.map((o, i) => `<button class="opt-btn" data-i="${i}">${o}</button>`).join('')}</div>
      <p class="due-info">다음 복습: ${dueInfo} | 오늘 복습: ${state.daily.count}</p>
    `;
    box.querySelectorAll('.opt-btn').forEach(btn => {
      btn.onclick = () => gradeQuiz(parseInt(btn.dataset.i, 10));
    });
  }

  function gradeQuiz(chosen) {
    const correct = chosen === currentQuiz.a;
    const grade = correct ? (Math.random() > 0.3 ? 3 : 4) : 1; // simple: good/easy or again
    updateMemory(currentQuiz.id, grade);
    if (correct) {
      state.score++;
      state.streak++;
    } else {
      state.streak = 0;
      state.wrongNotes.push({
        q: currentQuiz.q,
        a: currentQuiz.options[currentQuiz.a],
        topic: currentQuiz.topic,
        ts: Date.now()
      });
    }
    updateStats();
    renderWrong();
    setTimeout(renderQuiz, 600);
  }

  function updateStats() {
    if ($('scoreText')) $('scoreText').textContent = `점수 ${state.score}`;
    if ($('streakText')) $('streakText').textContent = `연속 정답 ${state.streak}`;
  }

  function renderWrong() {
    const el = $('wrongNote');
    if (!el) return;
    el.innerHTML = state.wrongNotes.slice(-10).reverse().map(w =>
      `<div class="wrong-item"><strong>${w.q}</strong><br>정답: ${w.a}</div>`
    ).join('') || '<p>오답 없음</p>';
  }

  function reset() {
    if (confirm('기록을 초기화할까요? 학습 증거는 보존됩니다.')) {
      const log = state.evidenceLog;
      state = defaultState();
      state.evidenceLog = log;
      saveState();
      updateStats();
      renderWrong();
      renderQuiz();
    }
  }

  // ---------- Init ----------
  function init() {
    ensureDaily();
    renderTopics();
    renderCompares();
    renderChecklist();
    renderQuiz();
    renderWrong();
    updateStats();
    if ($('nextBtn')) $('nextBtn').onclick = renderQuiz;
    if ($('resetBtn')) $('resetBtn').onclick = reset;
    saveState();
    logEvidence('session_start', { daily: state.daily.count });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
