// Korean Geography Study App - Enhanced with Spaced Review, Evidence Log & Knowledge Map
// Agent: GROK-AUTO-01 | 2026-12-19
// Improvements: due-only quiz mode toggle, stronger due prioritization, session evidence with due count
// P1 learning vertical flow: topics → quiz (due-first) → spaced review → evidence → knowledge map

document.addEventListener('DOMContentLoaded', async () => {
  const data = window.KRGEO_DATA || {};
  const topics = data.topics || [];
  const compares = data.compares || [];
  const examSense = data.examSense || [];

  // State with persistence
  let score = parseInt(localStorage.getItem('krgeo_score') || '0');
  let streak = parseInt(localStorage.getItem('krgeo_streak') || '0');
  let wrongNotes = JSON.parse(localStorage.getItem('krgeo_wrong') || '[]');
  let memoryMap = JSON.parse(localStorage.getItem('krgeo_memory') || '{}');
  let evidenceLog = JSON.parse(localStorage.getItem('krgeo_evidence') || '[]');
  let prevHash = localStorage.getItem('krgeo_prev_hash') || 'genesis';
  let dailyReviews = parseInt(localStorage.getItem('krgeo_daily_reviews') || '0');
  let lastReviewDate = localStorage.getItem('krgeo_last_date') || '';
  let currentQuizIndex = 0;
  let dueOnlyMode = localStorage.getItem('krgeo_due_only') === 'true';
  let quizPool = generateQuizPool();

  // Elements
  const topicSelect = document.getElementById('topicSelect');
  const topicCard = document.getElementById('topicCard');
  const compareList = document.getElementById('compareList');
  const quizBox = document.getElementById('quizBox');
  const scoreText = document.getElementById('scoreText');
  const streakText = document.getElementById('streakText');
  const nextBtn = document.getElementById('nextBtn');
  const resetBtn = document.getElementById('resetBtn');
  const wrongNote = document.getElementById('wrongNote');
  const memoryChecklist = document.getElementById('memoryChecklist');

  // Reset daily counter if new day
  const today = new Date().toISOString().slice(0, 10);
  if (lastReviewDate !== today) {
    dailyReviews = 0;
    lastReviewDate = today;
    localStorage.setItem('krgeo_daily_reviews', '0');
    localStorage.setItem('krgeo_last_date', today);
  }

  // Init topics
  topics.forEach((t, i) => {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = t.title;
    topicSelect.appendChild(opt);
  });

  async function computeHash(str) {
    if (window.crypto && crypto.subtle) {
      const encoder = new TextEncoder();
      const data = encoder.encode(str);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
    }
    // Fallback simple hash
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash).toString(16);
  }

  async function addEvidence(event, details) {
    const ts = new Date().toISOString();
    const payload = JSON.stringify({ event, details, ts, prev: prevHash });
    const hash = await computeHash(payload);
    evidenceLog.push({ ts, event, details, hash, prevHash });
    prevHash = hash;
    localStorage.setItem('krgeo_evidence', JSON.stringify(evidenceLog.slice(-100)));
    localStorage.setItem('krgeo_prev_hash', prevHash);
    updateIntegrityDisplay();
  }

  async function verifyEvidenceChain() {
    let currentPrev = 'genesis';
    let valid = true;
    let brokenAt = -1;
    for (let i = 0; i < evidenceLog.length; i++) {
      const entry = evidenceLog[i];
      const payload = JSON.stringify({ event: entry.event, details: entry.details, ts: entry.ts, prev: currentPrev });
      const expected = await computeHash(payload);
      if (expected !== entry.hash || entry.prevHash !== currentPrev) {
        valid = false;
        brokenAt = i;
        break;
      }
      currentPrev = entry.hash;
    }
    return { valid, count: evidenceLog.length, lastHash: prevHash, brokenAt };
  }

  function getDueCount() {
    const now = Date.now();
    return Object.values(memoryMap).filter(m => (m.due || 0) <= now).length;
  }

  function updateIntegrityDisplay() {
    const el = document.getElementById('integrityStatus');
    if (el) {
      const due = getDueCount();
      el.textContent = `증거 ${evidenceLog.length}건 | 오늘 복습 ${dailyReviews} | due ${due} | 해시 ${prevHash.slice(0,8)}... | mode:${dueOnlyMode ? 'due' : 'all'}`;
    }
  }

  function renderTopic(index) {
    const t = topics[index];
    if (!t) return;
    topicCard.innerHTML = `
      <h3>${t.title}</h3>
      <p>${t.summary}</p>
      <div class="chip-row">${(t.keywords || []).map(k => `<span class="chip">${k}</span>`).join('')}</div>
      <div class="point-list">
        ${(t.notes || []).map(([title, note]) => `<div class="compare-card"><h4>${title}</h4><p>${note}</p></div>`).join('')}
      </div>
    `;
  }

  function renderCompares() {
    compareList.innerHTML = compares.map(([title, desc]) => 
      `<div class="compare-card"><h4>${title}</h4><p>${desc}</p></div>`
    ).join('');
  }

  function generateQuizPool() {
    const pool = [];
    topics.forEach(t => {
      (t.notes || []).forEach(([title, note]) => {
        pool.push({
          id: `${t.id}-${title}`,
          q: `${t.title} - ${title}에 대한 설명으로 옮은 것은?`,
          options: [
            note,
            '관련 없는 내용입니다.',
            '반대되는 사실입니다.',
            '추가 확인이 필요합니다.'
          ],
          correct: 0,
          topic: t.title,
          topicId: t.id
        });
      });
    });
    compares.forEach(([title, desc]) => {
      pool.push({
        id: `cmp-${title}`,
        q: `${title} 비교에서 옮바른 설명은?`,
        options: [desc, '반대 설명', '무관한 내용', '불확실'],
        correct: 0,
        topic: '비교',
        topicId: 'compare'
      });
    });
    return shuffleArray(pool);
  }

  function shuffleArray(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function getDuePriority(item) {
    const mem = memoryMap[item.id] || { stability: 1, due: 0 };
    return mem.due - Date.now();
  }

  function prioritizePool() {
    quizPool.sort((a, b) => getDuePriority(a) - getDuePriority(b));
    if (dueOnlyMode) {
      const now = Date.now();
      quizPool = quizPool.filter(item => {
        const mem = memoryMap[item.id] || { due: 0 };
        return (mem.due || 0) <= now;
      });
      if (quizPool.length === 0) {
        quizPool = generateQuizPool(); // fallback
        dueOnlyMode = false;
        localStorage.setItem('krgeo_due_only', 'false');
      }
    }
  }

  function updateMemory(id, grade) {
    const now = Date.now();
    const mem = memoryMap[id] || { stability: 1, due: now };
    const factors = [0.5, 1.2, 2.5, 4.0];
    const factor = factors[grade - 1] || 2;
    mem.stability = Math.max(0.5, mem.stability * factor);
    const intervalMs = mem.stability * 24 * 60 * 60 * 1000;
    mem.due = now + intervalMs;
    memoryMap[id] = mem;
    localStorage.setItem('krgeo_memory', JSON.stringify(memoryMap));
  }

  function renderQuiz() {
    prioritizePool();
    if (quizPool.length === 0) {
      quizBox.innerHTML = '<p>퀴즈 항목이 없습니다.</p>';
      return;
    }
    const q = quizPool[currentQuizIndex % quizPool.length];
    const shuffledOpts = shuffleArray(q.options.map((o, i) => ({ text: o, orig: i })));
    const correctNew = shuffledOpts.findIndex(o => o.orig === q.correct);
    quizBox.innerHTML = `
      <div class="question">
        <h3>${q.q}</h3>
        <p style="color:var(--muted);font-size:14px;">주제: ${q.topic} | ${dueOnlyMode ? 'Due Only' : '복습 우선'}</p>
      </div>
      <div class="quiz-options">
        ${shuffledOpts.map((opt, i) => `<button class="quiz-option" data-index="${i}" data-orig="${opt.orig}">${opt.text}</button>`).join('')}
      </div>
      <div id="gradeButtons" style="margin-top:12px; display:none;">
        <button class="ghost-btn grade" data-grade="1">Again</button>
        <button class="ghost-btn grade" data-grade="2">Hard</button>
        <button class="ghost-btn grade" data-grade="3">Good</button>
        <button class="ghost-btn grade" data-grade="4">Easy</button>
      </div>
    `;
    quizBox.querySelectorAll('.quiz-option').forEach(btn => {
      btn.addEventListener('click', () => handleAnswer(btn, q, correctNew));
    });
  }

  async function handleAnswer(btn, q, correctNew) {
    const idx = parseInt(btn.dataset.index);
    const isCorrect = idx === correctNew;
    btn.classList.add(isCorrect ? 'correct' : 'wrong');
    quizBox.querySelectorAll('.quiz-option').forEach(b => b.disabled = true);
    if (isCorrect) {
      score++;
      streak++;
    } else {
      streak = 0;
      wrongNotes.push({ q: q.q, correct: q.options[q.correct], time: new Date().toISOString() });
      localStorage.setItem('krgeo_wrong', JSON.stringify(wrongNotes.slice(-50)));
      renderWrongNotes();
    }
    dailyReviews++;
    localStorage.setItem('krgeo_daily_reviews', dailyReviews);
    updateStats();
    await addEvidence(isCorrect ? 'correct' : 'incorrect', { id: q.id, topic: q.topic });
    document.getElementById('gradeButtons').style.display = 'block';
    quizBox.querySelectorAll('.grade').forEach(gbtn => {
      gbtn.addEventListener('click', async () => {
        const grade = parseInt(gbtn.dataset.grade);
        updateMemory(q.id, grade);
        await addEvidence('graded', { id: q.id, grade });
        currentQuizIndex++;
        renderQuiz();
      });
    });
  }

  function updateStats() {
    scoreText.textContent = `점수 ${score}`;
    streakText.textContent = `연속 정답 ${streak}`;
    updateIntegrityDisplay();
  }

  function renderWrongNotes() {
    if (wrongNotes.length === 0) {
      wrongNote.innerHTML = '<p style="color:var(--muted)">아직 오답이 없습니다.</p>';
      return;
    }
    wrongNote.innerHTML = wrongNotes.slice(-10).reverse().map(n => 
      `<div class="wrong-item"><h4>${n.q}</h4><p>정답: ${n.correct}</p></div>`
    ).join('');
  }

  function renderChecklist() {
    const items = [];
    topics.forEach(t => {
      (t.keywords || []).forEach(k => items.push({ title: k, desc: `${t.title} 키워드` }));
    });
    examSense.forEach(s => items.push({ title: '시험 감각', desc: s }));
    memoryChecklist.innerHTML = items.slice(0, 12).map(it => 
      `<div class="memory-item"><h4>${it.title}</h4><p>${it.desc}</p></div>`
    ).join('');
  }

  function renderKnowledgeMap() {
    const mapHtml = topics.map(t => {
      const related = Object.keys(memoryMap).filter(k => k.startsWith(t.id));
      const avgStab = related.length ? related.reduce((s, k) => s + (memoryMap[k].stability || 1), 0) / related.length : 0;
      const pct = Math.min(100, Math.round(avgStab * 20));
      return `<div class="compare-card"><h4>${t.title}</h4><p>숙련도: ${pct}% (stability avg ${avgStab.toFixed(1)})</p><div style="background:#334155;height:8px;border-radius:4px;"><div style="width:${pct}%;background:#22c55e;height:100%;border-radius:4px;"></div></div></div>`;
    }).join('');
    const mapSection = document.createElement('section');
    mapSection.className = 'panel span-2';
    mapSection.innerHTML = `
      <div class="panel-head">
        <h2>지식 지도 (Knowledge Map)</h2>
        <div>
          <span id="integrityStatus" style="font-size:13px;color:var(--muted);margin-right:12px;">증거 로딩중...</span>
          <button id="dueToggleBtn" class="ghost-btn">${dueOnlyMode ? 'All Mode' : 'Due Only'}</button>
          <button id="verifyBtn" class="ghost-btn">증거 체인 검증</button>
          <button id="exportBtn" class="ghost-btn">증거 내보내기</button>
        </div>
      </div>
      <div class="compare-list">${mapHtml}</div>
      <div id="verifyResult" style="margin-top:8px;font-size:14px;"></div>
      <div id="sessionSummary" style="margin-top:8px;font-size:13px;color:var(--muted);"></div>
    `;
    document.querySelector('.grid').appendChild(mapSection);
    document.getElementById('dueToggleBtn').addEventListener('click', () => {
      dueOnlyMode = !dueOnlyMode;
      localStorage.setItem('krgeo_due_only', dueOnlyMode);
      quizPool = generateQuizPool();
      currentQuizIndex = 0;
      renderQuiz();
      updateIntegrityDisplay();
      document.getElementById('dueToggleBtn').textContent = dueOnlyMode ? 'All Mode' : 'Due Only';
    });
    document.getElementById('verifyBtn').addEventListener('click', async () => {
      const result = await verifyEvidenceChain();
      const el = document.getElementById('verifyResult');
      if (result.valid) {
        el.innerHTML = `<span style="color:#22c55e;">✓ 체인 무결성 확인 (${result.count}건, last: ${result.lastHash.slice(0,8)}...)</span>`;
      } else {
        el.innerHTML = `<span style="color:#ef4444;">✗ 체인 불일치 (index ${result.brokenAt})</span>`;
      }
    });
    document.getElementById('exportBtn').addEventListener('click', async () => {
      const verified = await verifyEvidenceChain();
      const exportData = {
        exportedAt: new Date().toISOString(),
        agent: 'GROK-AUTO-01',
        dailyReviews,
        score,
        streak,
        dueCount: getDueCount(),
        dueOnlyMode,
        evidenceCount: evidenceLog.length,
        chainValid: verified.valid,
        lastHash: prevHash,
        evidenceLog: evidenceLog.slice(-50)
      };
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `krgeo-evidence-${today}.json`;
      a.click();
      URL.revokeObjectURL(url);
      await addEvidence('export', { count: evidenceLog.length, valid: verified.valid });
    });
    updateIntegrityDisplay();
    const chainStatus = evidenceLog.length > 0 ? 'chain pending verify' : 'empty';
    document.getElementById('sessionSummary').textContent = `세션: 점수 ${score}, 연속 ${streak}, 오늘 복습 ${dailyReviews}, due ${getDueCount()}, 증거 ${evidenceLog.length}건 (${chainStatus})`;
  }

  topicSelect.addEventListener('change', (e) => {
    const idx = parseInt(e.target.value);
    renderTopic(idx);
  });

  nextBtn.addEventListener('click', () => {
    currentQuizIndex++;
    renderQuiz();
  });

  resetBtn.addEventListener('click', () => {
    score = 0;
    streak = 0;
    wrongNotes = [];
    localStorage.removeItem('krgeo_wrong');
    localStorage.setItem('krgeo_score', '0');
    localStorage.setItem('krgeo_streak', '0');
    updateStats();
    renderWrongNotes();
    currentQuizIndex = 0;
    renderQuiz();
    addEvidence('reset', { dailyReviews });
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
  renderKnowledgeMap();
  await addEvidence('session_start', { dailyReviews, score, agent: 'GROK-AUTO-01', due: getDueCount(), dueOnly: dueOnlyMode });
});
