/* ═══════════════════════════════════════ app.js
   Core router, XP/progress system, shared utilities
════════════════════════════════════════════════════ */

// ─── State ────────────────────────────────────────────────────
const STATE = {
  xp: parseInt(localStorage.getItem('al_xp') || '0'),
  level: parseInt(localStorage.getItem('al_level') || '1'),
  badges: JSON.parse(localStorage.getItem('al_badges') || '[]'),
  moduleProgress: JSON.parse(localStorage.getItem('al_progress') || '{}'),
  learnedConcepts: JSON.parse(localStorage.getItem('al_learned') || '[]'),
};

const XP_PER_LEVEL = 200;

// ─── XP & Level ───────────────────────────────────────────────
function addXP(amount, reason = '') {
  STATE.xp += amount;
  if (STATE.xp >= XP_PER_LEVEL) {
    STATE.xp -= XP_PER_LEVEL;
    STATE.level++;
    showToast(`🎉 Level Up! Now Level ${STATE.level}`, 'badge');
    localStorage.setItem('al_level', STATE.level);
  }
  localStorage.setItem('al_xp', STATE.xp);
  if (reason) showToast(`+${amount} XP — ${reason}`, 'xp');
  renderXP();
}

function renderXP() {
  document.getElementById('xp-level').textContent = STATE.level;
  document.getElementById('xp-val').textContent = `${STATE.xp} / ${XP_PER_LEVEL} XP`;
  document.getElementById('xp-fill').style.width = `${(STATE.xp / XP_PER_LEVEL) * 100}%`;
}

// ─── Badges ───────────────────────────────────────────────────
const ALL_BADGES = [
  { id: 'first_learn', icon: '🌱', name: 'First Lesson' },
  { id: 'allocation_explainer', icon: '🏦', name: 'Allocator' },
  { id: 'portfolio_built', icon: '🧱', name: 'Builder' },
  { id: 'scenario_played', icon: '📉', name: 'Time Traveler' },
  { id: 'factor_explainer', icon: '📊', name: 'Factor Scout' },
  { id: 'factor_built', icon: '🔬', name: 'Factor Designer' },
  { id: 'quiz_master', icon: '🧠', name: 'Quiz Master' },
  { id: 'chatty', icon: '🤖', name: 'AI Whisperer' },
];

function earnBadge(id) {
  if (STATE.badges.includes(id)) return;
  STATE.badges.push(id);
  localStorage.setItem('al_badges', JSON.stringify(STATE.badges));
  const badge = ALL_BADGES.find(b => b.id === id);
  if (badge) showToast(`${badge.icon} Badge Unlocked: ${badge.name}!`, 'badge');
}

// ─── Module Progress ───────────────────────────────────────────
function setProgress(module, key, value = true) {
  if (!STATE.moduleProgress[module]) STATE.moduleProgress[module] = {};
  STATE.moduleProgress[module][key] = value;
  localStorage.setItem('al_progress', JSON.stringify(STATE.moduleProgress));
}

function getProgress(module, key) {
  return STATE.moduleProgress[module]?.[key] || false;
}

// ─── Toasts ───────────────────────────────────────────────────
function showToast(msg, type = 'xp') {
  const c = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => t.remove(), 3200);
}

// ─── Term Popup (click-to-explain) ────────────────────────────
function explainTerm(term) {
  document.getElementById('term-popup-title').textContent = term;
  const body = document.getElementById('term-popup-body');
  body.innerHTML = `<div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>`;
  document.getElementById('term-popup').classList.add('show');
  document.getElementById('term-popup-overlay').classList.add('show');

  chatAPI([{ role: 'user', content: `Define "${term}" in investing in 2-3 sentences for a college student. Use a simple real-world analogy.` }])
    .then(reply => { body.innerHTML = reply; });
}

function closeTermPopup() {
  document.getElementById('term-popup').classList.remove('show');
  document.getElementById('term-popup-overlay').classList.remove('show');
}

// ─── Chat API ──────────────────────────────────────────────────
async function chatAPI(messages, system = null) {
  const payload = { messages };
  if (system) payload.system = system;
  try {
    const resp = await fetch('/api/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await resp.json();
    return data.reply || data.error || 'No response.';
  } catch (e) {
    return 'Error connecting to AI. Check your server.';
  }
}

// ─── Yahoo Finance Helper ──────────────────────────────────────
async function fetchYahoo(ticker, period = '5y', interval = '1mo') {
  const resp = await fetch(`/api/yahoo?ticker=${ticker}&period=${period}&interval=${interval}`);
  return resp.json();
}

async function fetchBacktest(alloc, period = '5y') {
  const allocStr = Object.entries(alloc).map(([k, v]) => `${k}:${v}`).join(',');
  const resp = await fetch(`/api/backtest?alloc=${allocStr}&period=${period}`);
  return resp.json();
}

async function fetchStocks(tickers) {
  const resp = await fetch(`/api/stocks?tickers=${tickers.join(',')}`);
  return resp.json();
}

// ─── Chart Helpers ─────────────────────────────────────────────
function makeLineChart(canvasId, labels, datasets, opts = {}) {
  const ctx = document.getElementById(canvasId).getContext('2d');
  return new Chart(ctx, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { labels: { color: '#8899bb', font: { family: 'Outfit', size: 12 } } }, tooltip: { mode: 'index', intersect: false } },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#8899bb', maxTicksLimit: 8, font: { size: 11 } } },
        y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#8899bb', font: { size: 11 } }, ...opts.yScale }
      },
      elements: { point: { radius: 0, hoverRadius: 5 }, line: { tension: 0.4 } },
    }
  });
}

function makeDoughnut(canvasId, labels, data, colors) {
  const ctx = document.getElementById(canvasId).getContext('2d');
  return new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data, backgroundColor: colors, borderWidth: 0, hoverOffset: 8 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '68%',
      plugins: {
        legend: { position: 'right', labels: { color: '#8899bb', font: { family: 'Outfit', size: 12 }, padding: 16, boxWidth: 12 } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${ctx.raw}%` } }
      }
    }
  });
}

// ─── Router ────────────────────────────────────────────────────
const ROUTES = {
  home:       renderHome,
  allocation: renderAllocation,
  factors:    renderFactors,
  tutor:      renderTutorPage,
  progress:   renderProgress,
};

function navigate(module) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const navEl = document.getElementById(`nav-${module}`);
  if (navEl) navEl.classList.add('active');
  const main = document.getElementById('main-content');
  main.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:300px;"><div class="loading-spinner"></div></div>';
  const fn = ROUTES[module];
  if (fn) fn(main);
}

// ─── Home Page ─────────────────────────────────────────────────
function renderHome(container) {
  container.innerHTML = `
    <div class="home-hero">
      <h1>Learn to Invest <span class="gradient-text">Smarter</span></h1>
      <p>Master the two pillars of professional portfolio management: Asset Allocation & Factor Design — powered by AI and real market data.</p>
      <div class="flex-gap" style="justify-content:center;">
        <button class="btn btn-primary" onclick="navigate('allocation')">🏦 Start with Allocation</button>
        <button class="btn btn-teal" onclick="navigate('factors')">📊 Explore Factors</button>
      </div>
    </div>

    <div class="home-modules">
      <div class="module-card" onclick="navigate('allocation')">
        <div class="module-card-icon">🏦</div>
        <h3>Asset Allocation</h3>
        <p>Learn how to split money across stocks, bonds, real estate, and more. Understand risk vs. return, diversification, and rebalancing through hands-on simulations.</p>
        <div class="mt16 text-muted text-sm">5 sections · Portfolio Builder · Historical Scenarios</div>
      </div>
      <div class="module-card" onclick="navigate('factors')">
        <div class="module-card-icon">📊</div>
        <h3>Factor Design</h3>
        <p>Discover why certain stock characteristics — like value, momentum, and quality — systematically predict higher returns. Build your own factor strategy.</p>
        <div class="mt16 text-muted text-sm">5 sections · Factor Explorer · Build Your Factor</div>
      </div>
      <div class="module-card" onclick="navigate('tutor')">
        <div class="module-card-icon">🤖</div>
        <h3>AI Tutor</h3>
        <p>A dedicated chat interface to ask anything about finance. Get jargon-free explanations and personalized quizzes from your AI tutor.</p>
      </div>
      <div class="module-card" onclick="navigate('progress')">
        <div class="module-card-icon">🏆</div>
        <h3>Your Progress</h3>
        <p>Track your learning journey: XP earned, badges unlocked, concepts mastered, and quizzes completed.</p>
      </div>
    </div>
  `;
}

// ─── Progress Page ─────────────────────────────────────────────
function renderProgress(container) {
  const learnedCount = STATE.learnedConcepts.length;
  const pct = p => Math.min(100, Math.round(p));
  const allocPct = pct(Object.keys(STATE.moduleProgress.allocation || {}).length / 5 * 100);
  const factorPct = pct(Object.keys(STATE.moduleProgress.factors || {}).length / 5 * 100);
  const offset = v => 163 - (163 * v / 100);

  const badgeHTML = ALL_BADGES.map(b => {
    const earned = STATE.badges.includes(b.id);
    return `<div class="badge ${earned ? 'earned' : ''}">
      <div class="badge-icon">${b.icon}</div>
      <div class="badge-name">${b.name}</div>
    </div>`;
  }).join('');

  container.innerHTML = `
    <div class="page-header">
      <h1>🏆 Your Progress</h1>
      <p>Track everything you've learned and unlocked.</p>
    </div>

    <div class="grid-3 mb16">
      <div class="card">
        <div class="card-title">⚡ Total XP</div>
        <div class="stat-value blue">${STATE.xp + (STATE.level - 1) * XP_PER_LEVEL} XP</div>
        <div class="text-muted text-sm mt8">Level ${STATE.level}</div>
      </div>
      <div class="card">
        <div class="card-title">📚 Concepts Learned</div>
        <div class="stat-value blue">${learnedCount}</div>
        <div class="text-muted text-sm mt8">across both modules</div>
      </div>
      <div class="card">
        <div class="card-title">🎖️ Badges</div>
        <div class="stat-value blue">${STATE.badges.length} / ${ALL_BADGES.length}</div>
      </div>
    </div>

    <div class="grid-2 mb16">
      <div class="card">
        <div class="card-title">🏦 Asset Allocation</div>
        <div class="ring-wrap">
          <svg class="ring" viewBox="0 0 58 58">
            <circle class="bg" cx="29" cy="29" r="26"/>
            <circle class="fill" cx="29" cy="29" r="26" style="stroke-dashoffset:${offset(allocPct)};stroke:#3b82f6"/>
          </svg>
          <div>
            <div style="font-size:26px;font-weight:800;font-family:Outfit,sans-serif">${allocPct}%</div>
            <div class="text-muted text-sm">Complete</div>
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-title">📊 Factor Design</div>
        <div class="ring-wrap">
          <svg class="ring" viewBox="0 0 58 58">
            <circle class="bg" cx="29" cy="29" r="26"/>
            <circle class="fill" cx="29" cy="29" r="26" style="stroke-dashoffset:${offset(factorPct)};stroke:#14b8a6"/>
          </svg>
          <div>
            <div style="font-size:26px;font-weight:800;font-family:Outfit,sans-serif">${factorPct}%</div>
            <div class="text-muted text-sm">Complete</div>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">🎖️ Badges</div>
      <div class="badge-grid">${badgeHTML}</div>
    </div>
  `;
}

// ─── Tutor Page (dedicated) ────────────────────────────────────
function renderTutorPage(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>🤖 AI Tutor</h1>
      <p>Ask anything about investing, finance, or concepts you've seen in the app.</p>
    </div>
    <div class="card" style="max-width:700px">
      <div id="page-chat-messages" class="chat-messages" style="min-height:320px;max-height:480px;overflow-y:auto;display:flex;flex-direction:column;gap:10px;padding:4px;">
        <div class="chat-bubble ai">Hi! I'm your AI finance tutor. What do you want to learn today?</div>
      </div>
      <div class="chat-starters mt16" style="border:none;padding:0;">
        <button class="starter-btn" onclick="pageTutorAsk('Explain the difference between stocks and bonds')">Stocks vs. Bonds</button>
        <button class="starter-btn" onclick="pageTutorAsk('What is the Sharpe ratio?')">Sharpe Ratio?</button>
        <button class="starter-btn" onclick="pageTutorAsk('What is alpha in investing?')">What is alpha?</button>
        <button class="starter-btn" onclick="pageTutorAsk('Give me a 5-question quiz on asset allocation')">📝 Quiz me!</button>
      </div>
      <div class="chat-input-row mt16" style="border:none;padding:0;">
        <input type="text" id="page-chat-input" placeholder="Ask anything…" autocomplete="off" style="flex:1" />
        <button id="page-chat-send" class="btn btn-primary">Send</button>
      </div>
    </div>
  `;

  const input = document.getElementById('page-chat-input');
  const send = document.getElementById('page-chat-send');
  const msgs = document.getElementById('page-chat-messages');
  const history = [];

  async function ask(text) {
    if (!text.trim()) return;
    input.value = '';
    appendBubble(msgs, 'user', text);
    history.push({ role: 'user', content: text });
    const typing = appendBubble(msgs, 'ai', '<div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>');
    const reply = await chatAPI(history, 'You are a friendly finance tutor for college students. Give clear, jargon-light explanations with real-world analogies. Keep answers concise but thorough.');
    typing.innerHTML = reply;
    history.push({ role: 'assistant', content: reply });
    msgs.scrollTop = msgs.scrollHeight;
    addXP(5, 'AI chat');
    earnBadge('chatty');
  }

  send.onclick = () => ask(input.value);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') ask(input.value); });
  window.pageTutorAsk = ask;
}

function appendBubble(container, role, html) {
  const d = document.createElement('div');
  d.className = `chat-bubble ${role}`;
  d.innerHTML = html;
  container.appendChild(d);
  container.scrollTop = container.scrollHeight;
  return d;
}

// ─── Init ──────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  renderXP();
  navigate('home');

  // Sidebar nav clicks
  document.querySelectorAll('.nav-item').forEach(el => {
    el.addEventListener('click', e => {
      e.preventDefault();
      navigate(el.dataset.module);
    });
  });

  // AI Drawer FAB
  const fab = document.getElementById('tutor-fab');
  const drawer = document.getElementById('tutor-drawer');
  const closeBtn = document.getElementById('drawer-close');
  fab.addEventListener('click', () => drawer.classList.toggle('open'));
  closeBtn.addEventListener('click', () => drawer.classList.remove('open'));

  // Drawer chat
  const chatInput = document.getElementById('chat-input');
  const chatSend  = document.getElementById('chat-send');
  const chatMsgs  = document.getElementById('chat-messages');
  const drawerHistory = [];

  async function sendDrawerMsg(text) {
    if (!text.trim()) return;
    chatInput.value = '';
    appendBubble(chatMsgs, 'user', text);
    drawerHistory.push({ role: 'user', content: text });
    const typing = appendBubble(chatMsgs, 'ai', '<div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>');
    const reply = await chatAPI(drawerHistory);
    typing.innerHTML = reply;
    drawerHistory.push({ role: 'assistant', content: reply });
    earnBadge('chatty');
    addXP(5);
  }

  chatSend.addEventListener('click', () => sendDrawerMsg(chatInput.value));
  chatInput.addEventListener('keydown', e => { if (e.key === 'Enter') sendDrawerMsg(chatInput.value); });
  window.quickAsk = text => { drawer.classList.add('open'); sendDrawerMsg(text); };
});
