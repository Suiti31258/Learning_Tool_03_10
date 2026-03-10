/* ═══════════════════════════════════════
   tutor.js — Standalone quiz module
   (Drawer chat is handled in app.js)
════════════════════════════════════════ */

// Quiz generation is embedded in renderTutorPage() in app.js.
// This file sets up the global quiz runner callable from any module.

const QUIZ_TOPICS = {
  allocation: 'asset allocation, diversification, risk vs. return, rebalancing, and efficient frontier',
  factors:    'factor investing, value, momentum, quality, size, and low volatility factors',
};

async function runModuleQuiz(module) {
  const topic = QUIZ_TOPICS[module] || 'investment basics';
  const prompt = `Generate exactly 5 multiple-choice questions about ${topic} for a college student learning finance. 
Return ONLY valid JSON in this exact format, no other text:
[
  {
    "question": "...",
    "options": ["A) ...", "B) ...", "C) ...", "D) ..."],
    "answer": 0
  }
]
The "answer" field is the 0-based index of the correct option.`;

  const reply = await chatAPI([{ role: 'user', content: prompt }]);
  try {
    const jsonMatch = reply.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error('No JSON array found');
    return JSON.parse(jsonMatch[0]);
  } catch (e) {
    console.error('Quiz parse error:', e, reply);
    return null;
  }
}

function renderQuizSection(containerId, module) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = `
    <div class="card">
      <div class="card-title">🧠 Quick Quiz</div>
      <p class="text-muted text-sm mb16">Test your knowledge with 5 AI-generated questions.</p>
      <button class="btn btn-primary" id="quiz-start-btn" onclick="startQuiz('${containerId}','${module}')">Start Quiz</button>
      <div id="quiz-content-${containerId}"></div>
    </div>`;
}

async function startQuiz(containerId, module) {
  const startBtn = document.getElementById('quiz-start-btn');
  if (startBtn) { startBtn.disabled=true; startBtn.innerHTML='<div class="loading-spinner"></div> Generating…'; }
  const questions = await runModuleQuiz(module);
  if (!questions) {
    showToast('Failed to load quiz questions. Try again.','badge');
    if (startBtn) { startBtn.disabled=false; startBtn.textContent='Retry Quiz'; }
    return;
  }
  renderQuiz(document.getElementById(`quiz-content-${containerId}`), questions);
  if (startBtn) startBtn.style.display='none';
}

function renderQuiz(container, questions) {
  let current = 0, score = 0;

  const render = () => {
    if (current >= questions.length) {
      container.innerHTML = `
        <div style="text-align:center;padding:24px">
          <div style="font-size:48px;margin-bottom:12px">${score >= 4 ? '🏆' : score >= 2 ? '👍' : '📚'}</div>
          <h3 style="font-family:Outfit,sans-serif;margin-bottom:8px">Score: ${score}/${questions.length}</h3>
          <p class="text-muted text-sm">${score>=4?'Excellent work!':score>=2?'Good effort — keep reviewing!':'Keep studying — you\'ve got this!'}</p>
          <button class="btn btn-primary mt16" onclick="this.closest('.card').querySelector('#quiz-start-btn') && renderQuiz(this.closest('[id]'), questions)">Retry</button>
        </div>`;
      if (score >= 3) { addXP(50,'Quiz completed!'); earnBadge('quiz_master'); }
      else { addXP(20,'Quiz attempted'); }
      return;
    }
    const q = questions[current];
    container.innerHTML = `
      <div style="margin-top:16px">
        <div class="text-muted text-sm mb8">Question ${current+1} of ${questions.length}</div>
        <div class="xp-bar mb16"><div class="xp-fill" style="width:${(current/questions.length)*100}%"></div></div>
        <p style="font-size:15px;font-weight:600;margin-bottom:16px;line-height:1.5">${q.question}</p>
        ${q.options.map((opt,i)=>`<button class="quiz-opt" onclick="handleAnswer(${i},${q.answer},this)">${opt}</button>`).join('')}
      </div>`;
    window.handleAnswer = (chosen, correct, btn) => {
      document.querySelectorAll('.quiz-opt').forEach(b=>b.disabled=true);
      btn.classList.add(chosen===correct?'correct':'wrong');
      if (chosen!==correct) document.querySelectorAll('.quiz-opt')[correct].classList.add('correct');
      if (chosen===correct) score++;
      setTimeout(() => { current++; render(); }, 1200);
    };
  };
  render();
}
