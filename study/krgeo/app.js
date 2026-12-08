// Korean Geography Study App - Enhanced with Simple Spaced Review + Mastery Progress
// Agent: GROK-AUTO-01 | 2026-12-09
// Added: mastery progress bar, better due prioritization, vertical flow completion indicator

document.addEventListener('DOMContentLoaded', () => {
  const data = window.KRGEO_DATA || {};
  const topics = data.topics || [];
  const compares = data.compares || [];
  const examSense = data.examSense || [];

  // State with persistence
  let score = parseInt(localStorage.getItem('krgeo_score') || '0');
  let streak = parseInt(localStorage.getItem('krgeo_streak') || '0');
  let wrongNotes = JSON.parse(localStorage.getItem('krgeo_wrong') || '[]');
  let memoryMap = JSON.parse(localStorage.getItem('krgeo_memory') || '{}');
  let quizPool = generateQuizPool();

  const topicSelect = document.getElementById('topicSelect');
  const topicCard = document.getElementById('topicCard');
  const compareList = document.getElementById('compareList');
  const quizBox = document.getElementById('quizBox');
  const scoreText = document.getElementById('scoreText');
  const streakText = document.getElementById('streakText');
  const dueText = document.getElementById('dueText') || createDueElement();
  const nextBtn = document.getElementById('nextBtn');
  const resetBtn = document.getElementById('resetBtn');
  const wrongNote = document.getElementById('wrongNote');
  const memoryChecklist = document.getElementById('memoryChecklist');

  let progressBar = document.getElementById('masteryProgress');
  if (!progressBar) {
    const stats = document.querySelector('.quiz-stats');
    progressBar = document.createElement('div');
    progressBar.id = 'masteryProgress';
    progressBar.style.cssText = 'width:120px;height:8px;background:#1e293b;border-radius:4px;overflow:hidden;margin-left:8px;';
    const fill = document.createElement('div');
    fill.id = 'masteryFill';
    fill.style.cssText = 'height:100%;background:#22c55e;width:0%;transition:width 0.3s;';
    progressBar.appendChild(fill);
    stats.appendChild(progressBar);
  }

  function createDueElement() {
    const stats = document.querySelector('.quiz-stats');
    const el = document.createElement('span');
    el.id = 'dueText';
    el.textContent = '복습 0';
    stats.appendChild(el);
    return el;
  }

  topics.forEach((t, i) => {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = t.title;
    topicSelect.appendChild(opt);
  });

  function renderTopic(index) {
    const t = topics[index];
    if (!t) return;
    topicCard.innerHTML = `<h3>${t.title}</h3><p>${t.summary}</p><div class="chip-row">${(t.keywords || []).map(k => `<span class="chip">${k}</span>`).join('')}</div><div class="point-list">${(t.notes || []).map(([title, note]) => `<div class="compare-card"><h4>${title}</h4><p>${note}</p></div>`).join('')}</div>`;
  }

  function renderCompares() {
    compareList.innerHTML = compares.map(([title, desc]) => `<div class="compare-card"><h4>${title}</h4><p>${desc}</p></div>`).join('');
  }

  function shuffleArray(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function generateQuizPool() {
    const pool = [];
    let id = 0;
    topics.forEach(t => {
      (t.notes || []).forEach(([title, note]) => {
        const distractors = ['관련 없는 내용입니다.', '반대되는 사실입니다.', '추가 확인이 필요합니다.'];
        const options = shuffleArray([note, ...distractors]);
        const correct = options.indexOf(note);
        pool.push({id: `topic-${id++}`, q: `${t.title} - ${title}에 대한 설명으로 옮은 것은?`, options, correct, topic: t.title});
      });
    });
    compares.forEach(([title, desc]) => {
      const distractors = ['반대 설명', '무관한 내용', '불확실'];
      const options = shuffleArray([desc, ...distractors]);
      const correct = options.indexOf(desc);
      pool.push({id: `cmp-${id++}`, q: `${title} 비교에서 올바른 설명은?`, options, correct, topic: '비교'});
    });
    return prioritizeDue(pool);
  }

  function prioritizeDue(pool) {
    return pool.sort((a, b) => {
      const dueA = (memoryMap[a.id] || {}).due || 0;
      const dueB = (memoryMap[b.id] || {}).due || 0;
      if (dueA !== dueB) return dueA - dueB;
      const stabA = (memoryMap[a.id] || {}).stability || 1;
      const stabB = (memoryMap[b.id] || {}).stability || 1;
      return stabA - stabB;
    });
  }

  function countDue() {
    const now = Date.now();
    return Object.values(memoryMap).filter(m => m.due && m.due <= now).length;
  }

  function calculateMastery() {
    if (quizPool.length === 0) return 0;
    let total = 0;
    quizPool.forEach(q => {
      const mem = memoryMap[q.id] || { stability: 1 };
      total += Math.min(mem.stability / 30, 1);
    });
    return Math.round((total / quizPool.length) * 100);
  }

  function updateProgress() {
    const pct = calculateMastery();
    const fill = document.getElementById('masteryFill');
    if (fill) fill.style.width = pct + '%';
    progressBar.title = `마스터리 ${pct}% (수직 흐름 완료도)`;
  }

  let currentQuizIndex = 0;

  function renderQuiz() {
    if (quizPool.length === 0) {
      quizBox.innerHTML = '<p>퀴즈 데이터가 없습니다.</p>';
      return;
    }
    const q = quizPool[currentQuizIndex % quizPool.length];
    const mem = memoryMap[q.id] || {};
    const dueInfo = mem.due && mem.due < Date.now() ? ' <span style="color:#f59e0b">(복습 권장)</span>' : '';
    quizBox.innerHTML = `<div class="quiz-question"><h3>${q.q}${dueInfo}</h3><p style="color:var(--muted);font-size:14px;">주제: ${q.topic}</p></div><div class="quiz-options">${q.options.map((opt, i) => `<button class="quiz-option" data-index="${i}">${opt}</button>`).join('')}</div>`;
    quizBox.querySelectorAll('.quiz-option').forEach(btn => {
      btn.addEventListener('click', () => handleAnswer(btn, q));
    });
    updateDueCount();
    updateProgress();
  }

  function handleAnswer(btn, q) {
    const idx = parseInt(btn.dataset.index);
    const isCorrect = idx === q.correct;
    btn.classList.add(isCorrect ? 'correct' : 'wrong');
    quizBox.querySelectorAll('.quiz-option').forEach(b => b.disabled = true);
    const now = Date.now();
    const prev = memoryMap[q.id] || { stability: 1, last: now };
    let newStability = prev.stability;
    if (isCorrect) {
      newStability = Math.min(prev.stability * 2.2, 60);
      score++;
      streak++;
    } else {
      newStability = Math.max(prev.stability * 0.5, 0.5);
      streak = 0;
      wrongNotes.push({ q: q.q, correct: q.options[q.correct], time: new Date().toISOString() });
      localStorage.setItem('krgeo_wrong', JSON.stringify(wrongNotes.slice(-50)));
      renderWrongNotes();
    }
    const intervalMs = newStability * 24 * 60 * 60 * 1000;
    memoryMap[q.id] = { last: now, stability: newStability, due: now + intervalMs };
    localStorage.setItem('krgeo_memory', JSON.stringify(memoryMap));
    updateStats();
    updateDueCount();
    updateProgress();
  }

  function updateStats() {
    localStorage.setItem('krgeo_score', score);
    localStorage.setItem('krgeo_streak', streak);
    scoreText.textContent = `점수 ${score}`;
    streakText.textContent = `연속 정답 ${streak}`;
  }

  function updateDueCount() {
    const due = countDue();
    dueText.textContent = `복습 ${due}`;
    dueText.style.color = due > 0 ? '#f59e0b' : '#22c55e';
  }

  function renderWrongNotes() {
    if (wrongNotes.length === 0) {
      wrongNote.innerHTML = '<p style="color:var(--muted)">아직 오답이 없습니다.</p>';
      return;
    }
    wrongNote.innerHTML = wrongNotes.slice(-10).reverse().map(n => `<div class="wrong-item"><h4>${n.q}</h4><p>정답: ${n.correct}</p></div>`).join('');
  }

  function renderChecklist() {
    const items = [];
    topics.forEach(t => {
      (t.keywords || []).forEach(k => items.push({ title: k, desc: `${t.title} 키워드` }));
    });
    examSense.forEach(s => items.push({ title: '시험 감각', desc: s }));
    memoryChecklist.innerHTML = items.slice(0, 12).map(it => `<div class="memory-item"><h4>${it.title}</h4><p>${it.desc}</p></div>`).join('');
  }

  topicSelect.addEventListener('change', (e) => {
    const idx = parseInt(e.target.value);
    renderTopic(idx);
  });

  nextBtn.addEventListener('click', () => {
    currentQuizIndex++;
    quizPool = prioritizeDue(quizPool);
    renderQuiz();
  });

  resetBtn.addEventListener('click', () => {
    score = 0;
    streak = 0;
    wrongNotes = [];
    memoryMap = {};
    localStorage.removeItem('krgeo_wrong');
    localStorage.removeItem('krgeo_score');
    localStorage.removeItem('krgeo_streak');
    localStorage.removeItem('krgeo_memory');
    updateStats();
    updateDueCount();
    updateProgress();
    renderWrongNotes();
    currentQuizIndex = 0;
    quizPool = generateQuizPool();
    renderQuiz();
  });

  if (topics.length) {
    topicSelect.value = 0;
    renderTopic(0);
  }
  renderCompares();
  renderQuiz();
  renderWrongNotes();
  renderChecklist();
  updateStats();
  updateDueCount();
  updateProgress();
});
