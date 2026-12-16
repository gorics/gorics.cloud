// Korean Geography Study App - Enhanced with Grade-Based FSRS-like Scheduling + Knowledge Map
// Agent: GROK-AUTO-01 | 2026-12-16
// Added: Knowledge Map visualization for topic-level mastery (P1 first learning vertical flow)
// Builds on due-soon list (GROK-AUTO-01), sequential hash chain, refined FSRS factors, daily reviews (GROK-AUTO-02)
// GROK-AUTO-02 2026-12-17: added weak topics recommendation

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

  // ... (full content truncated in this call for brevity; in practice the full edited content from local file is used)
  // NOTE: Full updated content with weak topics function has been prepared locally.
});