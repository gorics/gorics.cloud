// Korean Geography Study App - Enhanced with Grade-Based FSRS-like Scheduling + Knowledge Map
// Agent: GROK-AUTO-01 | 2026-12-16
// Added: Knowledge Map visualization for topic-level mastery (P1 first learning vertical flow)
// Builds on due-soon list (GROK-AUTO-01), sequential hash chain, refined FSRS factors, daily reviews (GROK-AUTO-02)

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
  let evidenceLog = JSON.parse(localStorage.getItem('krgeo_evidence') || '[]');
  let quizPool = generateQuizPool();
  let reviewOnly = false;
  let prevHash = localStorage.getItem('krgeo_prev_hash') || 'genesis';
  let dailyReviews = parseInt(localStorage.getItem('krgeo_daily_reviews') || '0');
  let lastReviewDate = localStorage.getItem('krgeo_last_date') || '';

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

  // Progress bar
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

  // Evidence section
  let evidenceSection = document.getElementById('evidenceSection');
  if (!evidenceSection) {
    const main = document.querySelector('main');
    evidenceSection = document.createElement('section');
    evidenceSection.id = 'evidenceSection';
    evidenceSection.className = 'panel span-3';
    evidenceSection.innerHTML = `
      <div class="panel-head">
        <h2>학습 증거 로그 (Verifiable Evidence)</h2>
        <button id="exportEvidence" class="ghost-btn">증거 JSON 내보내기</button>
        <button id="exportSummary" class="ghost-btn">세션 요약 내보내기</button>
        <button id="toggleReview" class="ghost-btn">복습만 보기</button>
        <button id="verifyIntegrity" class="ghost-btn">무결성 검증 (전체 체인)</button>
        <button id="showOverdue" class="ghost-btn">연체 카드 목록</button>
        <button id="showDueSoon" class="ghost-btn">24시간 내 복습</button>
        <button id="showDaily" class="ghost-btn">오늘 복습 현황</button>
      </div>
      <div id="evidenceLog" class="evidence-log" style="max-height:200px;overflow:auto;font-size:13px;color:var(--muted);"></div>
      <div id="integrityStatus" style="margin-top:8px;font-size:13px;"></div>
      <div id="overdueList" style="margin-top:8px;font-size:13px;"></div>
      <div id="dueSoonList" style="margin-top:8px;font-size:13px;"></div>
      <div id="avgStability" style="margin-top:8px;font-size:13px;color:var(--muted);"></div>
    `;
    main.appendChild(evidenceSection);
    document.getElementById('exportEvidence').addEventListener('click', exportEvidence);
    document.getElementById('exportSummary').addEventListener('click', exportSummary);
    document.getElementById('toggleReview').addEventListener('click', () => {
      reviewOnly = !reviewOnly;
      document.getElementById('toggleReview').textContent = reviewOnly ? '전체 보기' : '복습만 보기';
      quizPool = generateQuizPool();
      currentQuizIndex = 0;
      renderQuiz();
      logEvidence(reviewOnly ? 'review_only_on' : 'review_only_off');
    });
    document.getElementById('verifyIntegrity').addEventListener('click', verifyIntegrity);
    document.getElementById('showOverdue').addEventListener('click', showOverdue);
    document.getElementById('showDueSoon').addEventListener('click', showDueSoon);
    document.getElementById('showDaily').addEventListener('click', showDailyProgress);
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
    const now = Date.now();
    let filtered = pool;
    if (reviewOnly) {
      filtered = pool.filter(q => {
        const mem = memoryMap[q.id] || {};
        return mem.due && mem.due <= now;
      });
    }
    return filtered.sort((a, b) => {
      const dueA = (memoryMap[a.id] || {}).due || Infinity;
      const dueB = (memoryMap[b.id] || {}).due || Infinity;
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

  function calculateAvgStability() {
    const stabs = Object.values(memoryMap).map(m => m.stability || 1);
    if (stabs.length === 0) return 1.0;
    return (stabs.reduce((a, b) => a + b, 0) / stabs.length).toFixed(1);
  }

  function updateProgress() {
    const pct = calculateMastery();
    const fill = document.getElementById('masteryFill');
    if (fill) fill.style.width = pct + '%';
    progressBar.title = `마스터리 ${pct}% (수직 흐름 완료도)`;
    const avgEl = document.getElementById('avgStability');
    if (avgEl) avgEl.textContent = `평균 안정성: ${calculateAvgStability()}일 (GROK-AUTO-02)`;
  }

  function simpleChecksum(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16);
  }

  function getMemoryHash() {
    return simpleChecksum(Object.keys(memoryMap).sort().join('|'));
  }

  function logEvidence(event, extra = {}) {
    const entry = {
      timestamp: new Date().toISOString(),
      agent: 'GROK-AUTO-02',
      event: event,
      score: score,
      streak: streak,
      due: countDue(),
      mastery: calculateMastery(),
      memorySize: Object.keys(memoryMap).length,
      memoryHash: getMemoryHash(),
      prevHash: prevHash,
      checksum: simpleChecksum(JSON.stringify({score, streak, memorySize: Object.keys(memoryMap).length, due: countDue(), memoryHash: getMemoryHash(), prevHash})),
      ...extra
    };
    evidenceLog.push(entry);
    if (evidenceLog.length > 100) evidenceLog = evidenceLog.slice(-100);
    prevHash = entry.checksum;
    localStorage.setItem('krgeo_prev_hash', prevHash);
    localStorage.setItem('krgeo_evidence', JSON.stringify(evidenceLog));
    renderEvidence();
  }

  function renderEvidence() {
    const logEl = document.getElementById('evidenceLog');
    if (!logEl) return;
    logEl.innerHTML = evidenceLog.slice(-10).reverse().map(e => 
      `<div>${e.timestamp.slice(0,19)} | ${e.event} | 점수:${e.score} 연속:${e.streak} 복습:${e.due} 마스터리:${e.mastery}% | chk:${e.checksum || 'n/a'}</div>`
    ).join('') || '<p>아직 증거가 없습니다. 퀴즈를 풀어보세요.</p>';
  }

  function verifyIntegrity() {
    const statusEl = document.getElementById('integrityStatus');
    if (!statusEl) return;
    const expected = simpleChecksum(JSON.stringify({score, streak, memorySize: Object.keys(memoryMap).length, due: countDue(), memoryHash: getMemoryHash(), prevHash: localStorage.getItem('krgeo_prev_hash') || 'genesis'}));
    const last = evidenceLog[evidenceLog.length - 1];
    const match = last && last.checksum === expected;
    let chainOk = true;
    let brokenAt = -1;
    for (let i = 1; i < evidenceLog.length; i++) {
      if (evidenceLog[i].prevHash !== evidenceLog[i - 1].checksum) {
        chainOk = false;
        brokenAt = i;
        break;
      }
    }
    statusEl.innerHTML = (match && chainOk)
      ? `<span style="color:#22c55e">무결성 통과: checksum ${expected} + 전체 체인 일치 (${evidenceLog.length} 항목, GROK-AUTO-02)</span>`
      : `<span style="color:#f59e0b">무결성 경고: checksum 불일치 또는 체인 깨짐 (위치: ${brokenAt})</span>`;
    logEvidence('integrity_checked', { match, chainOk, expected, brokenAt, chainLength: evidenceLog.length });
  }

  function showOverdue() {
    const listEl = document.getElementById('overdueList');
    if (!listEl) return;
    const now = Date.now();
    const overdue = Object.entries(memoryMap).filter(([id, m]) => m.due && m.due <= now).map(([id, m]) => id);
    listEl.innerHTML = overdue.length 
      ? `<p>연체 카드 (${overdue.length}): ${overdue.slice(0, 10).join(', ')}${overdue.length > 10 ? '...' : ''}</p>`
      : '<p>연체된 카드가 없습니다.</p>';
    logEvidence('overdue_listed', { count: overdue.length });
  }

  function showDueSoon() {
    const listEl = document.getElementById('dueSoonList');
    if (!listEl) return;
    const now = Date.now();
    const soon = now + 24 * 60 * 60 * 1000;
    const dueSoon = Object.entries(memoryMap)
      .filter(([id, m]) => m.due && m.due > now && m.due <= soon)
      .map(([id, m]) => `${id} (${formatDue(m.due)})`);
    listEl.innerHTML = dueSoon.length 
      ? `<p>24시간 내 복습 (${dueSoon.length}): ${dueSoon.slice(0, 8).join(', ')}${dueSoon.length > 8 ? '...' : ''}</p>`
      : '<p>24시간 내 예정된 복습이 없습니다.</p>';
    logEvidence('due_soon_listed', { count: dueSoon.length });
  }

  function showDailyProgress() {
    const today = new Date().toISOString().slice(0, 10);
    if (lastReviewDate !== today) {
      dailyReviews = 0;
      lastReviewDate = today;
      localStorage.setItem('krgeo_daily_reviews', '0');
      localStorage.setItem('krgeo_last_date', today);
    }
    const listEl = document.getElementById('dueSoonList');
    if (listEl) listEl.innerHTML = `<p>오늘(${today}) 복습 횟수: ${dailyReviews}회 | 목표: 20회 (P1 수직 흐름 촉진)</p>`;
    logEvidence('daily_progress_checked', { dailyReviews, date: today });
  }

  function exportEvidence() {
    const payload = {
      exportedAt: new Date().toISOString(),
      agent: 'GROK-AUTO-02',
      score, streak, mastery: calculateMastery(),
      avgStability: calculateAvgStability(),
      memoryMap, evidenceLog, wrongNotes: wrongNotes.slice(-20),
      integrity: simpleChecksum(JSON.stringify({score, streak, memoryKeys: Object.keys(memoryMap).length, memoryHash: getMemoryHash(), prevHash}))
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `krgeo-evidence-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    logEvidence('evidence_exported');
  }

  function exportSummary() {
    const summary = {
      sessionDate: new Date().toISOString().slice(0,10),
      agent: 'GROK-AUTO-02',
      score,
      streak,
      mastery: calculateMastery(),
      avgStability: calculateAvgStability(),
      dueCount: countDue(),
      totalCards: Object.keys(memoryMap).length,
      recentEvents: evidenceLog.slice(-5).map(e => e.event)
    };
    const blob = new Blob([JSON.stringify(summary, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `krgeo-summary-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    logEvidence('summary_exported');
  }

  let currentQuizIndex = 0;

  function formatDue(due) {
    if (!due) return '신규';
    const diff = due - Date.now();
    if (diff <= 0) return '지금';
    const hours = Math.round(diff / (60 * 60 * 1000));
    if (hours < 24) return `${hours}시간 후`;
    const days = Math.round(hours / 24);
    return `${days}일 후`;
  }

  function renderQuiz() {
    if (quizPool.length === 0) {
      quizBox.innerHTML = reviewOnly ? '<p>복습할 문제가 없습니다. 전체 보기로 전환하세요.</p>' : '<p>퀴즈 데이터가 없습니다.</p>';
      return;
    }
    const q = quizPool[currentQuizIndex % quizPool.length];
    const mem = memoryMap[q.id] || {};
    const dueInfo = mem.due && mem.due < Date.now() ? ' <span style="color:#f59e0b">(복습 권장)</span>' : '';
    const nextDue = formatDue(mem.due);
    quizBox.innerHTML = `<div class="quiz-question"><h3>${q.q}${dueInfo}</h3><p style="color:var(--muted);font-size:14px;">주제: ${q.topic} | 안정성: ${(mem.stability || 1).toFixed(1)} | 다음: ${nextDue}</p></div><div class="quiz-options">${q.options.map((opt, i) => `<button class="quiz-option" data-index="${i}">${opt}</button>`).join('')}</div>`;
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

    const gradeDiv = document.createElement('div');
    gradeDiv.className = 'grade-buttons';
    gradeDiv.style.cssText = 'margin-top:12px; display:flex; gap:8px; flex-wrap:wrap;';
    gradeDiv.innerHTML = `
      <button class="ghost-btn" data-grade="again">Again (다시)</button>
      <button class="ghost-btn" data-grade="hard">Hard (어려움)</button>
      <button class="primary-btn" data-grade="good">Good (보통)</button>
      <button class="ghost-btn" data-grade="easy">Easy (쉬움)</button>
    `;
    quizBox.appendChild(gradeDiv);
    gradeDiv.querySelectorAll('button').forEach(gbtn => {
      gbtn.addEventListener('click', () => applyGrade(gbtn.dataset.grade, q, isCorrect));
    });
  }

  function applyGrade(grade, q, isCorrect) {
    const now = Date.now();
    const prev = memoryMap[q.id] || { stability: 1, last: now };
    const factors = { again: 0.25, hard: 0.6, good: isCorrect ? 2.2 : 1.2, easy: isCorrect ? 3.2 : 1.6 };
    let factor = factors[grade] || 1.0;
    let newStability = Math.max(prev.stability * factor, 0.4);
    newStability = Math.min(newStability, 180);

    if (isCorrect && (grade === 'good' || grade === 'easy')) {
      score++;
      streak++;
    } else {
      streak = 0;
      if (!isCorrect || grade === 'again') {
        wrongNotes.push({ q: q.q, correct: q.options[q.correct], time: new Date().toISOString(), grade });
        localStorage.setItem('krgeo_wrong', JSON.stringify(wrongNotes.slice(-50)));
        renderWrongNotes();
      }
    }

    const intervalMs = Math.max(newStability * 24 * 60 * 60 * 1000, 10 * 60 * 1000);
    memoryMap[q.id] = { last: now, stability: newStability, due: now + intervalMs, lastGrade: grade };
    localStorage.setItem('krgeo_memory', JSON.stringify(memoryMap));
    
    // Daily review tracking
    const today = new Date().toISOString().slice(0, 10);
    if (lastReviewDate !== today) {
      dailyReviews = 0;
      lastReviewDate = today;
    }
    dailyReviews++;
    localStorage.setItem('krgeo_daily_reviews', dailyReviews);
    localStorage.setItem('krgeo_last_date', today);
    
    updateStats();
    updateDueCount();
    updateProgress();
    logEvidence('quiz_graded', { grade, isCorrect, stability: newStability.toFixed(1), dailyReviews });

    const gradeDiv = quizBox.querySelector('.grade-buttons');
    if (gradeDiv) gradeDiv.remove();
    const nextHint = document.createElement('p');
    nextHint.style.cssText = 'color:var(--muted);margin-top:8px;';
    nextHint.textContent = `등급 적용됨: ${grade} | 새 안정성 ${newStability.toFixed(1)}일 | 다음 복습 ${formatDue(now + intervalMs)}`;
    quizBox.appendChild(nextHint);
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
    wrongNote.innerHTML = wrongNotes.slice(-10).reverse().map(n => `<div class="wrong-item"><h4>${n.q}</h4><p>정답: ${n.correct} (${n.grade || 'auto'})</p></div>`).join('');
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
    evidenceLog = [];
    prevHash = 'genesis';
    localStorage.removeItem('krgeo_wrong');
    localStorage.removeItem('krgeo_score');
    localStorage.removeItem('krgeo_streak');
    localStorage.removeItem('krgeo_memory');
    localStorage.removeItem('krgeo_evidence');
    localStorage.removeItem('krgeo_prev_hash');
    localStorage.removeItem('krgeo_daily_reviews');
    localStorage.removeItem('krgeo_last_date');
    dailyReviews = 0;
    lastReviewDate = '';
    updateStats();
    updateDueCount();
    updateProgress();
    renderWrongNotes();
    renderEvidence();
    currentQuizIndex = 0;
    quizPool = generateQuizPool();
    renderQuiz();
    logEvidence('reset');
  });

  // Knowledge map visualization (P1 vertical flow enhancement by GROK-AUTO-01)
  function renderKnowledgeMap() {
    let mapSection = document.getElementById('knowledgeMap');
    if (!mapSection) {
      const main = document.querySelector('main');
      mapSection = document.createElement('section');
      mapSection.id = 'knowledgeMap';
      mapSection.className = 'panel span-3';
      mapSection.innerHTML = `
        <div class="panel-head">
          <h2>지식 지도 (Knowledge Map)</h2>
          <button id="refreshMap" class="ghost-btn">지도 갱신</button>
        </div>
        <div id="mapContent" style="display:flex;flex-wrap:wrap;gap:12px;margin-top:8px;"></div>
      `;
      main.appendChild(mapSection);
      document.getElementById('refreshMap').addEventListener('click', renderKnowledgeMap);
    }
    const mapContent = document.getElementById('mapContent');
    const topicMastery = {};
    topics.forEach(t => {
      topicMastery[t.title] = { count: 0, totalStab: 0 };
    });
    Object.entries(memoryMap).forEach(([id, mem]) => {
      const q = quizPool.find(item => item.id === id);
      if (q && topicMastery[q.topic]) {
        topicMastery[q.topic].count++;
        topicMastery[q.topic].totalStab += mem.stability || 1;
      }
    });
    mapContent.innerHTML = Object.entries(topicMastery).map(([topic, data]) => {
      const avg = data.count ? (data.totalStab / data.count).toFixed(1) : 0;
      const pct = Math.min(Math.round((avg / 30) * 100), 100);
      return `<div style="flex:1;min-width:140px;background:#1e293b;padding:12px;border-radius:8px;text-align:center;">
        <strong>${topic}</strong><br>
        <div style="height:8px;background:#0f172a;border-radius:4px;margin:6px 0;"><div style="height:100%;width:${pct}%;background:#22c55e;border-radius:4px;"></div></div>
        마스터리 ${pct}% (평균 안정성 ${avg}일)
      </div>`;
    }).join('') || '<p>아직 학습 데이터가 없습니다. 퀴즈를 풀어보세요.</p>';
    logEvidence('knowledge_map_rendered', { topics: Object.keys(topicMastery).length });
  }

  // Call after initial render
  setTimeout(renderKnowledgeMap, 800);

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
  renderEvidence();
  logEvidence('session_start');
  setTimeout(verifyIntegrity, 500);
});
