/* ═══════════════════════════════════════════════
   asset_allocation.js — Asset Allocation Module
════════════════════════════════════════════════════ */

const AA_CONCEPTS = [
  { emoji: '🗂️', term: 'Asset Class',        def: 'A group of investments that share similar characteristics. Stocks, bonds, and real estate are all different asset classes.' },
  { emoji: '🌐', term: 'Diversification',    def: "Spreading money across different investments so one bad investment doesn't ruin everything. Like not putting all eggs in one basket." },
  { emoji: '⚖️', term: 'Risk Tolerance',     def: 'How much loss you can stomach without panicking. Higher risk usually means higher potential returns.' },
  { emoji: '🔄', term: 'Rebalancing',        def: 'Periodically resetting your portfolio back to your target allocation after markets shift the percentages.' },
  { emoji: '📈', term: 'Efficient Frontier', def: 'The set of portfolios offering the highest expected return for a given level of risk — invented by Harry Markowitz.' },
  { emoji: '📊', term: 'Expected Return',    def: 'The average return you expect to earn over time, based on historical performance.' },
  { emoji: '🌊', term: 'Volatility',         def: "How much an asset's price swings up and down. High volatility = bigger swings = higher risk." },
  { emoji: '🔗', term: 'Correlation',        def: 'How much two assets move together. Low correlation means they move differently — great for diversification.' },
];

const SCENARIOS = [
  { id: '2008', label: '2008 Financial Crisis', start: '2007-01-01', end: '2010-12-31', desc: 'The housing collapse triggered a global financial crisis. Stocks crashed, bonds surged as a safe haven.' },
  { id: '2020', label: '2020 COVID Crash',      start: '2020-01-01', end: '2021-12-31', desc: 'Markets fell 34% in 33 days — then roared back. The fastest crash and recovery in history.' },
  { id: '2022', label: '2022 Rate Hike Period', start: '2022-01-01', end: '2023-07-01', desc: 'The Fed raised rates aggressively to fight inflation. Both stocks AND bonds fell — rare and painful.' },
];

const ALLOC_ASSETS = [
  { key: 'SPY', label: 'Stocks (S&P 500)', color: '#3b82f6', default: 60 },
  { key: 'AGG', label: 'Bonds (Agg)',      color: '#14b8a6', default: 25 },
  { key: 'VNQ', label: 'Real Estate',      color: '#a855f7', default: 5  },
  { key: 'GLD', label: 'Gold',             color: '#f59e0b', default: 5  },
  { key: 'BIL', label: 'Cash',             color: '#6b7280', default: 5  },
];

let allocationValues = {};
ALLOC_ASSETS.forEach(a => allocationValues[a.key] = a.default);
let scenarioChartInst = null;
let cachedAAExplainer = '';

// ─── Main Render ─────────────────────────────────────────────
function renderAllocation(container) {
  const exp  = getProgress('allocation','explainerDone');
  const sand = getProgress('allocation','sandboxDone');
  const rvr  = getProgress('allocation','rvrDone');
  const scen = getProgress('allocation','scenarioDone');

  container.innerHTML = `
    <div class="page-header">
      <h1>🏦 <span class="gradient-text">Asset Allocation</span></h1>
      <p>Learn how professionals split a portfolio across different asset classes.</p>
    </div>

    <div class="card mb16">
      <div class="card-title">📖 What is Asset Allocation?</div>
      <div class="explainer-panel">
        <div class="explainer-content" id="aa-explainer-text">
          <span class="text-muted">Click the button below to generate your personalized explanation.</span>
        </div>
      </div>
      <button class="btn btn-primary mt16" id="aa-explainer-btn" onclick="loadAAExplainer()">
        ✨ Generate Explanation
      </button>
    </div>

    <div class="card mb16">
      <div class="card-title">🧠 Key Concepts</div>
      <p class="text-muted text-sm mb16">Click "Ask AI" for a deeper explanation. Mark concepts learned to earn XP.</p>
      <div class="concept-grid" id="aa-concepts"></div>
    </div>

    <div class="section-divider"><span>🧱 SECTION B — Portfolio Builder</span></div>
    <div id="aa-sandbox-wrapper">${exp ? sandboxHTML() : lockHTML('Read the explainer above to unlock the Portfolio Builder.')}</div>

    <div class="section-divider"><span>📈 SECTION C — Risk vs. Return Visualizer</span></div>
    <div id="aa-rvr-wrapper">${sand ? rvrHTML() : lockHTML('Build a portfolio in Section B to unlock this.')}</div>

    <div class="section-divider"><span>📉 SECTION D — Historical Scenario Player</span></div>
    <div id="aa-scenario-wrapper">${rvr ? scenarioHTML() : lockHTML('Complete Section C to unlock this.')}</div>

    <div class="section-divider"><span>🔄 SECTION E — Rebalancing Tool</span></div>
    <div id="aa-rebal-wrapper">${scen ? rebalHTML() : lockHTML('Complete Section D to unlock this.')}</div>
  `;

  renderAAConcepts();
  if (exp) initSandbox();
  if (sand) initRvR();
  if (rvr) setTimeout(initScenario, 0);
  if (scen) setTimeout(initRebal, 0);
}

function lockHTML(msg) {
  return `<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:40px;text-align:center">
    <div style="font-size:36px;margin-bottom:10px">🔒</div>
    <div class="text-muted text-sm">${msg}</div></div>`;
}

// ─── Concepts ────────────────────────────────────────────────
function renderAAConcepts() {
  const grid = document.getElementById('aa-concepts');
  if (!grid) return;
  grid.innerHTML = AA_CONCEPTS.map((c, i) => {
    const learned = STATE.learnedConcepts.includes('aa-'+i);
    return `<div class="concept-card ${learned?'learned':''}" id="aa-concept-${i}">
      <div class="concept-emoji">${c.emoji}</div>
      <div class="concept-term">${c.term}</div>
      <div class="concept-def">${c.def}</div>
      <div class="concept-actions">
        <button class="btn btn-secondary btn-sm" onclick="explainTerm('${c.term}')">Ask AI 🤖</button>
        <button class="btn btn-sm ${learned?'btn-teal':'btn-secondary'}" onclick="markLearned('aa-${i}',this)">
          ${learned ? '✓ Learned' : 'Mark Learned'}
        </button>
      </div>
    </div>`;
  }).join('');
}

function markLearned(id, btn) {
  if (!STATE.learnedConcepts.includes(id)) {
    STATE.learnedConcepts.push(id);
    localStorage.setItem('al_learned', JSON.stringify(STATE.learnedConcepts));
    addXP(15, 'Concept learned');
    earnBadge('first_learn');
    btn.textContent = '✓ Learned';
    btn.className = 'btn btn-teal btn-sm';
    btn.closest('.concept-card').classList.add('learned');
  }
}

// ─── Section A: Explainer ────────────────────────────────────
async function loadAAExplainer() {
  const btn = document.getElementById('aa-explainer-btn');
  const text = document.getElementById('aa-explainer-text');
  btn.disabled = true;
  btn.innerHTML = '<div class="loading-spinner"></div> Loading…';
  text.innerHTML = '<div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>';
  const reply = await chatAPI([{ role:'user', content:'Explain asset allocation in 3 short paragraphs for a college student with no finance background. Cover: (1) what it is, (2) why it matters more than individual stock picking, (3) how different asset classes behave differently. Use analogies.' }]);
  cachedAAExplainer = reply;
  text.innerHTML = reply;
  btn.textContent = '🔄 Regenerate';
  btn.disabled = false;
  if (!getProgress('allocation','explainerDone')) {
    setProgress('allocation','explainerDone');
    addXP(30, 'Completed Asset Allocation explainer');
    earnBadge('allocation_explainer');
    document.getElementById('aa-sandbox-wrapper').innerHTML = sandboxHTML();
    initSandbox();
    showToast('🔓 Portfolio Builder unlocked!', 'badge');
  }
}

// ─── Section B: Portfolio Builder ───────────────────────────
function sandboxHTML() {
  return `
  <div class="grid-2 mb16">
    <div class="card">
      <div class="card-title">⚖️ Allocation Sliders</div>
      ${ALLOC_ASSETS.map(a=>`
        <div class="slider-row">
          <div class="slider-label">${a.label}</div>
          <div class="slider-track">
            <input type="range" min="0" max="100" value="${allocationValues[a.key]}" id="sl-${a.key}" oninput="updateSlider('${a.key}',this.value)">
          </div>
          <div class="slider-val" id="sv-${a.key}">${allocationValues[a.key]}%</div>
        </div>`).join('')}
      <div class="slider-total ok" id="sl-total">Total: 100%</div>
      <div class="flex-gap mt16">
        <button class="btn btn-primary" onclick="runBacktest()">📊 Run Backtest</button>
        <button class="btn btn-secondary" onclick="aiEvaluatePortfolio()">🤖 AI Evaluate</button>
      </div>
    </div>
    <div class="card">
      <div class="card-title">🥧 Allocation Mix</div>
      <div class="chart-wrap" style="height:240px"><canvas id="alloc-doughnut"></canvas></div>
    </div>
  </div>
  <div class="card mb16" id="backtest-card" style="display:none">
    <div class="card-title">📈 5-Year Backtest</div>
    <div class="chart-wrap" style="height:280px"><canvas id="portfolio-chart"></canvas></div>
    <div id="portfolio-stats" class="stat-grid mt16"></div>
  </div>
  <div class="card mb16" id="ai-eval-card" style="display:none">
    <div class="card-title">🤖 AI Portfolio Evaluation</div>
    <div id="ai-eval-text" class="explainer-content"></div>
  </div>`;
}

function initSandbox() {
  const canvas = document.getElementById('alloc-doughnut');
  if (!canvas) return;
  makeDoughnut('alloc-doughnut', ALLOC_ASSETS.map(a=>a.label), ALLOC_ASSETS.map(a=>allocationValues[a.key]), ALLOC_ASSETS.map(a=>a.color));
}

function updateSlider(key, val) {
  allocationValues[key] = parseInt(val);
  document.getElementById('sv-'+key).textContent = val+'%';
  const total = Object.values(allocationValues).reduce((s,v)=>s+v,0);
  const el = document.getElementById('sl-total');
  el.textContent = `Total: ${total}%`;
  el.className = `slider-total ${total===100?'ok':'err'}`;
  const ch = Chart.getChart('alloc-doughnut');
  if (ch) { ch.data.datasets[0].data = ALLOC_ASSETS.map(a=>allocationValues[a.key]); ch.update(); }
}

async function runBacktest() {
  const total = Object.values(allocationValues).reduce((s,v)=>s+v,0);
  if (total!==100) { showToast('Allocation must equal 100%','badge'); return; }
  document.getElementById('backtest-card').style.display='block';
  const data = await fetchBacktest(allocationValues);
  if (data.error) { showToast('Data error: '+data.error,'badge'); return; }
  const ex = Chart.getChart('portfolio-chart');
  if (ex) ex.destroy();
  makeLineChart('portfolio-chart', data.dates, [
    { label:'Your Portfolio', data:data.portfolio.map(v=>(v*100).toFixed(2)), borderColor:'#3b82f6', backgroundColor:'rgba(59,130,246,0.1)', fill:true, borderWidth:2 },
    ...ALLOC_ASSETS.filter(a=>data.components[a.key]).map(a=>({
      label:a.label, data:data.components[a.key].map(v=>(v*100).toFixed(2)),
      borderColor:a.color, fill:false, borderWidth:1.5, borderDash:[4,4]
    }))
  ], { yScale:{ ticks:{ callback:v=>v+'%' } } });
  const port = data.portfolio;
  const totalRet = ((port[port.length-1]-1)*100).toFixed(1);
  const annRet = (((port[port.length-1]**(1/5))-1)*100).toFixed(1);
  document.getElementById('portfolio-stats').innerHTML = `
    <div class="stat-card"><div class="stat-label">5Y Return</div><div class="stat-value ${totalRet>0?'pos':'neg'}">${totalRet}%</div></div>
    <div class="stat-card"><div class="stat-label">Ann. Return</div><div class="stat-value ${annRet>0?'pos':'neg'}">${annRet}%/yr</div></div>`;
  if (!getProgress('allocation','sandboxDone')) {
    setProgress('allocation','sandboxDone'); addXP(25,'Portfolio backtest run'); earnBadge('portfolio_built');
    document.getElementById('aa-rvr-wrapper').innerHTML = rvrHTML();
    initRvR();
    showToast('🔓 Risk vs. Return Visualizer unlocked!','badge');
  }
}

async function aiEvaluatePortfolio() {
  const card = document.getElementById('ai-eval-card');
  const text = document.getElementById('ai-eval-text');
  card.style.display = 'block';
  text.innerHTML = '<div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>';
  const alloc = ALLOC_ASSETS.map(a=>`${a.label}: ${allocationValues[a.key]}%`).join(', ');
  const reply = await chatAPI([{ role:'user', content:`Evaluate this portfolio allocation for a college student: ${alloc}. Comment on: (1) diversification, (2) risk level, (3) one suggestion. Be concise.` }]);
  text.innerHTML = reply;
}

// ─── Section C: Risk vs. Return ─────────────────────────────
function rvrHTML() {
  return `<div class="card">
    <div class="card-title">📈 Efficient Frontier</div>
    <div class="explainer-panel mb16">
      <p class="text-muted text-sm">The <span class="term" onclick="explainTerm('Efficient Frontier')">Efficient Frontier</span> shows the optimal risk/return tradeoff. Your portfolio is plotted as a gold star.</p>
    </div>
    <div class="chart-wrap" style="height:320px"><canvas id="rvr-chart"></canvas></div>
    <button class="btn btn-teal mt16" onclick="markRvRDone()">✓ I understand — Continue</button>
  </div>`;
}

function initRvR() {
  const c = document.getElementById('rvr-chart');
  if (!c) return;
  const pts = [];
  for (let s=0; s<=100; s+=10) {
    const b=100-s;
    const ret = (s/100)*9.8 + (b/100)*3.5;
    const vol = Math.sqrt(Math.pow((s/100)*18,2) + Math.pow((b/100)*5,2) + 2*(s/100)*(b/100)*18*5*0.05);
    pts.push({ x:parseFloat(vol.toFixed(2)), y:parseFloat(ret.toFixed(2)), label:`${s}% Stocks/${b}% Bonds` });
  }
  const uVol = Math.sqrt(Math.pow((allocationValues['SPY']/100)*18,2)+Math.pow((allocationValues['AGG']/100)*5,2)+0.5);
  const uRet = (allocationValues['SPY']/100)*9.8+(allocationValues['AGG']/100)*3.5+(allocationValues['VNQ']/100)*7.5+(allocationValues['GLD']/100)*4+(allocationValues['BIL']/100)*1.5;
  const ctx = c.getContext('2d');
  new Chart(ctx, {
    type:'scatter', data:{ datasets:[
      { label:'Efficient Frontier', data:pts, borderColor:'#3b82f6', backgroundColor:'rgba(59,130,246,0.1)', showLine:true, pointRadius:4, tension:0.4 },
      { label:'⭐ Your Portfolio', data:[{x:parseFloat(uVol.toFixed(2)),y:parseFloat(uRet.toFixed(2))}], backgroundColor:'#f59e0b', pointRadius:12 }
    ]},
    options:{ responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{ labels:{ color:'#8899bb', font:{ family:'Outfit' } } } },
      scales:{
        x:{ title:{ display:true, text:'Volatility (Risk) %', color:'#8899bb' }, grid:{ color:'rgba(255,255,255,0.04)' }, ticks:{ color:'#8899bb' } },
        y:{ title:{ display:true, text:'Expected Return %', color:'#8899bb'   }, grid:{ color:'rgba(255,255,255,0.04)' }, ticks:{ color:'#8899bb' } }
      }
    }
  });
}

function markRvRDone() {
  if (!getProgress('allocation','rvrDone')) {
    setProgress('allocation','rvrDone'); addXP(20,'Efficient frontier understood');
    document.getElementById('aa-scenario-wrapper').innerHTML = scenarioHTML();
    initScenario();
    showToast('🔓 Historical Scenarios unlocked!','badge');
  }
}

// ─── Section D: Scenarios ────────────────────────────────────
function scenarioHTML() {
  return `<div class="card">
    <div class="card-title">📉 Historical Scenario Player</div>
    <div class="scenario-btns" id="scenario-btns">
      ${SCENARIOS.map(s=>`<button class="scenario-btn" id="sc-${s.id}" onclick="loadScenario('${s.id}')">${s.label}</button>`).join('')}
    </div>
    <div id="scenario-desc" class="explainer-panel mb16" style="display:none"></div>
    <div class="chart-wrap" style="height:280px"><canvas id="scenario-chart"></canvas></div>
    <div class="card mt16" id="scenario-ai" style="display:none">
      <div class="card-title">🤖 What Was Happening?</div>
      <div id="scenario-ai-text" class="explainer-content"></div>
    </div>
    <button class="btn btn-teal mt16" onclick="markScenarioDone()">✓ Continue to Rebalancing</button>
  </div>`;
}

function initScenario() {}

async function loadScenario(id) {
  document.querySelectorAll('.scenario-btn').forEach(b=>b.classList.remove('active'));
  document.getElementById('sc-'+id).classList.add('active');
  const sc = SCENARIOS.find(s=>s.id===id);
  const desc = document.getElementById('scenario-desc');
  desc.style.display='block';
  desc.innerHTML=`<strong>${sc.label}</strong><br><span class="text-muted text-sm">${sc.desc}</span>`;
  const [spyData, aggData] = await Promise.all([fetchYahoo('SPY','20y','1mo'), fetchYahoo('AGG','20y','1mo')]);
  const filter = (d) => {
    const pairs = d.dates.map((dt,i)=>({dt,v:d.closes[i]})).filter(p=>p.dt>=sc.start&&p.dt<=sc.end);
    const base = pairs[0]?.v||1;
    return { dates:pairs.map(p=>p.dt), vals:pairs.map(p=>parseFloat(((p.v/base-1)*100).toFixed(2))) };
  };
  const spy = filter(spyData), agg = filter(aggData);
  if (scenarioChartInst) scenarioChartInst.destroy();
  scenarioChartInst = makeLineChart('scenario-chart', spy.dates, [
    { label:'Stocks (SPY)', data:spy.vals, borderColor:'#3b82f6', fill:false, borderWidth:2 },
    { label:'Bonds (AGG)', data:agg.vals, borderColor:'#14b8a6', fill:false, borderWidth:2 },
  ], { yScale:{ ticks:{ callback:v=>v+'%' } } });
  const aiCard = document.getElementById('scenario-ai');
  const aiText = document.getElementById('scenario-ai-text');
  aiCard.style.display='block';
  aiText.innerHTML='<div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>';
  const reply = await chatAPI([{ role:'user', content:`In 2-3 short paragraphs, explain what happened during the ${sc.label} period and why stocks and bonds behaved as they did. Keep it simple for a college student.` }]);
  aiText.innerHTML=reply;
  earnBadge('scenario_played'); addXP(20,`Studied ${sc.label}`);
}

function markScenarioDone() {
  if (!getProgress('allocation','scenarioDone')) {
    setProgress('allocation','scenarioDone'); addXP(20);
    document.getElementById('aa-rebal-wrapper').innerHTML = rebalHTML();
    initRebal();
    showToast('🔓 Rebalancing Tool unlocked!','badge');
  }
}

// ─── Section E: Rebalancing ─────────────────────────────────
function rebalHTML() {
  return `<div class="card">
    <div class="card-title">🔄 Rebalancing Simulator</div>
    <div id="rebal-ai-text" class="explainer-panel mb16"><div class="explainer-content">
      <div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>
    </div></div>
    <div class="grid-2">
      <div>
        <h4 style="margin-bottom:12px;font-family:Outfit,sans-serif">Target Allocation</h4>
        ${ALLOC_ASSETS.map(a=>`
          <div class="slider-row">
            <div class="slider-label">${a.label}</div>
            <input type="range" min="0" max="100" value="${allocationValues[a.key]}" id="rb-${a.key}" style="flex:1;margin:0 10px" oninput="document.getElementById('rbv-${a.key}').textContent=this.value+'%'">
            <div class="slider-val" id="rbv-${a.key}">${allocationValues[a.key]}%</div>
          </div>`).join('')}
        <button class="btn btn-primary mt16" onclick="simulateDrift()">📈 Simulate 1-Year Drift</button>
      </div>
      <div>
        <h4 style="margin-bottom:12px;font-family:Outfit,sans-serif">After Drift</h4>
        <div id="drift-result" class="text-muted text-sm">Click "Simulate Drift" to see how markets shift your allocation.</div>
        <button class="btn btn-teal mt16" id="rebal-btn" style="display:none" onclick="rebalancePortfolio()">🔄 Rebalance Now</button>
      </div>
    </div>
  </div>`;
}

async function initRebal() {
  const text = document.getElementById('rebal-ai-text');
  if (!text) return;
  const reply = await chatAPI([{ role:'user', content:'In 2 short paragraphs, explain rebalancing to a college student: what it is, why portfolios drift, and when to rebalance. Keep it practical.' }]);
  text.innerHTML = `<div class="explainer-content">${reply}</div>`;
  if (!getProgress('allocation','rebalExplained')) { setProgress('allocation','rebalExplained'); addXP(15); }
}

let driftAlloc = {};
function simulateDrift() {
  driftAlloc = {};
  ALLOC_ASSETS.forEach(a => {
    const base = parseInt(document.getElementById('rb-'+a.key).value);
    driftAlloc[a.key] = Math.max(0, Math.round(base + (Math.random()-0.4)*15));
  });
  const total = Object.values(driftAlloc).reduce((s,v)=>s+v,0);
  Object.keys(driftAlloc).forEach(k => driftAlloc[k]=Math.round(driftAlloc[k]/total*100));
  document.getElementById('drift-result').innerHTML = ALLOC_ASSETS.map(a=>{
    const before=parseInt(document.getElementById('rb-'+a.key).value), after=driftAlloc[a.key], diff=after-before;
    return `<div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px"><span>${a.label}</span>
      <span>${before}% → ${after}% <span class="${diff>0?'td-pos':'td-neg'}">${diff>0?'+':''}${diff}%</span></span></div>`;
  }).join('');
  document.getElementById('rebal-btn').style.display='inline-flex';
}

function rebalancePortfolio() {
  document.getElementById('drift-result').innerHTML += `<div class="mt16" style="color:var(--green);font-weight:600;font-size:13px">✓ Rebalanced back to target!</div>`;
  document.getElementById('rebal-btn').style.display='none';
  if (!getProgress('allocation','rebalDone')) {
    setProgress('allocation','rebalDone'); addXP(30,'Rebalancing mastered');
    showToast('🎉 Asset Allocation Module Complete!','badge');
  }
}
