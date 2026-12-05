// Korean Geography Study App - Functional Implementation
// Agent: GROK-AUTO-01 | 2026-12-05
// Improved quiz shuffling: GROK-AUTO-02 | 2026-12-06

document.addEventListener('DOMContentLoaded', () => {
  const data = window.KRGEO_DATA || {};
  const topics = data.topics || [];
  const compares = data.compares || [];
  const examSense = data.examSense || [];

  // State
  let currentTopicIndex = 0;
  let score = 0;
  let streak = 0;
  let wrongNotes = JSON.parse(localStorage.getItem('krgeo_wrong') || '[]');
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

  // Init topics
  topics.forEach((t, i) => {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = t.title;
    topicSelect.appendChild(opt);
  });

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
    topics.forEach(t => {
      (t.notes || []).forEach(([title, note]) => {
        const distractors = [
          '관련 없는 내용입니다.',
          '반대되는 사실입니다.',
          '추가 확인이 필요합니다.'
        ];
        const options = shuffleArray([note, ...distractors]);
        const correct = options.indexOf(note);
        pool.push({
          q: `${t.title} - ${title}에 대한 설명으로 옮은 것은?`,
          options,
          correct,
          topic: t.title
        });
      });
    });
    compares.forEach(([title, desc]) => {
      const distractors = ['반대 설명', '무관한 내용', '불확실'];
      const options = shuffleArray([desc, ...distractors]);
      const correct = options.indexOf(desc);
      pool.push({
        q: `${title} 비교에서 옳바른 설명은?`,
        options,
        correct,
        topic: '비교'
      });
    });
    return pool.sort(() => Math.random() - 0.5);
  }

  let currentQuizIndex = 0;

  function renderQuiz() {
    if (quizPool.length === 0) {
      quizBox.innerHTML = '<p>퀴즈 데이터가 없습니다.</p>';
      return;
    }
    const q = quizPool[currentQuizIndex % quizPool.length];
    quizBox.innerHTML = `
      <div class="quiz-question">
        <h3>${q.q}</h3>
        <p style="color:var(--muted);font-size:14px;">주제: ${q.topic}</p>
      </div>
      <div class="quiz-options">
        ${q.options.map((opt, i) => `<button class="quiz-option" data-index="${i}">${opt}</button>`).join('')}
      </div>
    `;
    quizBox.querySelectorAll('.quiz-option').forEach(btn => {
      btn.addEventListener('click', () => handleAnswer(btn, q));
    });
  }

  function handleAnswer(btn, q) {
    const idx = parseInt(btn.dataset.index);
    const isCorrect = idx === q.correct;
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
    updateStats();
  }

  function updateStats() {
    scoreText.textContent = `점수 ${score}`;
    streakText.textContent = `연속 정답 ${streak}`;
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

  topicSelect.addEventListener('change', (e) => {
    currentTopicIndex = parseInt(e.target.value);
    renderTopic(currentTopicIndex);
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
    updateStats();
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
});
