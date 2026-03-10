/* ═══════════════════════════════════════════════
   factor_design.js — Factor Design Module
════════════════════════════════════════════════════ */

const FACTORS = [
  { id:'value',    cls:'fp-value',    emoji:'💰', name:'Value',       def:'Cheap stocks (low P/E, P/B) tend to outperform expensive ones over time. You are buying a dollar for 70 cents.',   metrics:['P/E Ratio','Price/Book','EV/EBITDA'], tickers:['BRK-B','JPM','XOM'] },
  { id:'momentum', cls:'fp-momentum', emoji:'🚀', name:'Momentum',    def:'Stocks that have done well recently tend to keep doing well. Winners keep winning — at least for a while.',        metrics:['12M Return','6M Return','3M Return'],  tickers:['NVDA','MSFT','AAPL'] },
  { id:'size',     cls:'fp-size',     emoji:'📦', name:'Size',        def:'Small-cap stocks historically outperform large ones over long periods — but with higher risk and lower liquidity.', metrics:['Market Cap','Float','Revenue'],         tickers:['IWM','VBR','SLYV'] },
  { id:'quality',  cls:'fp-quality',  emoji:'⭐', name:'Quality',     def:'Companies with strong profitability metrics (high ROE, low debt, stable earnings) tend to outperform.',           metrics:['ROE','Debt/Equity','Profit Margin'],    tickers:['AAPL','MSFT','JNJ'] },
  { id:'lowvol',   cls:'fp-lowvol',   emoji:'🛡️', name:'Low Volatility', def:'Counterintuitively, lower-risk stocks sometimes outperform — because investors overpay for exciting, volatile stocks.', metrics:['Beta','Std Dev','Max Drawdown'],  tickers:['MCD','KO','PG'] },
];

const FM_CONCEPTS = [
  { emoji:'📐', term:'Factor',           def:'A quantifiable stock characteristic that explains returns. Examples: cheapness (value), past performance (momentum), company quality.' },
  { emoji:'🏆', term:'Alpha',            def:'Return above the market benchmark. Good factor strategies aim to generate alpha — extra return not explained by market movement.' },
  { emoji:'📉', term:'Factor Premium',   def:'The extra return earned by tilting toward a factor. Value premium: cheap stocks earn ~4% more per year than expensive ones historically.' },
  { emoji:'🔄', term:'Factor Cyclicality', def:'Factors go in and out of style. Value crushed growth in 2000-2010 but underperformed in 2010-2020. No factor works every year.' },
  { emoji:'🧩', term:'Multi-Factor',     def:'Combining several factors (value + quality + momentum) to build a more robust strategy that performs across more market conditions.' },
  { emoji:'📊', term:'Quintile Analysis', def:'Sorting stocks into 5 groups (quintiles) by factor score. Top quintile vs. bottom quintile return difference measures the factor premium.' },
];

let selectedFactor = null;
let selectedMetrics = [];
let cachedFDExplainer = '';
let factorVsChartInst = null;
let comboChartInst = null;

// ─── Main Render ─────────────────────────────────────────────
function renderFactors(container) {
  const exp   = getProgress('factors','explainerDone');
  const expl  = getProgress('factors','explorerDone');
  const build = getProgress('factors','buildDone');
  const vs    = getProgress('factors','vsDone');

  container.innerHTML = `
    <div class="page-header">
      <h1>📊 <span class="gradient-text">Factor Design</span></h1>
      <p>Discover why certain stock characteristics systematically predict higher returns — and build your own factor strategy.</p>
    </div>

    <div class="card mb16">
      <div class="card-title">📖 What is a Factor?</div>
      <div class="explainer-panel">
        <div class="explainer-content" id="fd-explainer-text">
          <span class="text-muted">Click below to generate your AI-powered introduction to factor investing.</span>
        </div>
      </div>
      <button class="btn btn-primary mt16" id="fd-explainer-btn" onclick="loadFDExplainer()">✨ Generate Explanation</button>
    </div>

    <div class="card mb16">
      <div class="card-title">🧠 Key Concepts</div>
      <div class="concept-grid" id="fd-concepts"></div>
    </div>

    <div class="section-divider"><span>🔍 SECTION B — Factor Explorer</span></div>
    <div id="fd-explorer-wrapper">${exp ? explorerHTML() : fdLock('Complete the explainer above to unlock the Factor Explorer.')}</div>

    <div class="section-divider"><span>🔬 SECTION C — Build Your Own Factor</span></div>
    <div id="fd-build-wrapper">${expl ? buildHTML() : fdLock('Complete Section B to unlock this.')}</div>

    <div class="section-divider"><span>⚔️ SECTION D — Factor vs. Factor Showdown</span></div>
    <div id="fd-vs-wrapper">${build ? vsHTML() : fdLock('Complete Section C to unlock this.')}</div>

    <div class="section-divider"><span>🔗 SECTION E — Combo Lab: Factors + Allocation</span></div>
    <div id="fd-combo-wrapper">${vs ? comboHTML() : fdLock('Complete Section D to unlock this.')}</div>
  `;

  renderFDConcepts();
  if (exp) initExplorer();
  if (expl) initBuild();
  if (build) initVs();
  if (vs) initCombo();
}

function fdLock(msg) {
  return `<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:40px;text-align:center">
    <div style="font-size:36px;margin-bottom:10px">🔒</div>
    <div class="text-muted text-sm">${msg}</div></div>`;
}

// ─── Concepts ────────────────────────────────────────────────
function renderFDConcepts() {
  const grid = document.getElementById('fd-concepts');
  if (!grid) return;
  grid.innerHTML = FM_CONCEPTS.map((c,i)=>{
    const learned = STATE.learnedConcepts.includes('fd-'+i);
    return `<div class="concept-card ${learned?'learned':''}">
      <div class="concept-emoji">${c.emoji}</div>
      <div class="concept-term">${c.term}</div>
      <div class="concept-def">${c.def}</div>
      <div class="concept-actions">
        <button class="btn btn-secondary btn-sm" onclick="explainTerm('${c.term}')">Ask AI 🤖</button>
        <button class="btn btn-sm ${learned?'btn-teal':'btn-secondary'}" onclick="markLearnedFD('fd-${i}',this)">
          ${learned?'✓ Learned':'Mark Learned'}
        </button>
      </div>
    </div>`;
  }).join('');
}

function markLearnedFD(id, btn) {
  if (!STATE.learnedConcepts.includes(id)) {
    STATE.learnedConcepts.push(id);
    localStorage.setItem('al_learned', JSON.stringify(STATE.learnedConcepts));
    addXP(15,'Concept learned'); earnBadge('first_learn');
    btn.textContent='✓ Learned'; btn.className='btn btn-teal btn-sm';
    btn.closest('.concept-card').classList.add('learned');
  }
}

// ─── Section A: Explainer ────────────────────────────────────
async function loadFDExplainer() {
  const btn = document.getElementById('fd-explainer-btn');
  const text = document.getElementById('fd-explainer-text');
  btn.disabled=true; btn.innerHTML='<div class="loading-spinner"></div> Loading…';
  text.innerHTML='<div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>';
  const reply = await chatAPI([{ role:'user', content:'Explain factor investing in 3 short paragraphs for a college student: (1) what a factor is with a concrete example, (2) why value/momentum/quality/size/low-volatility factors work, (3) how factor investing differs from just picking stocks. Use engaging analogies.' }]);
  cachedFDExplainer = reply;
  text.innerHTML = reply;
  btn.textContent='🔄 Regenerate'; btn.disabled=false;
  if (!getProgress('factors','explainerDone')) {
    setProgress('factors','explainerDone'); addXP(30,'Factor explainer completed'); earnBadge('factor_explainer');
    document.getElementById('fd-explorer-wrapper').innerHTML = explorerHTML();
    initExplorer();
    showToast('🔓 Factor Explorer unlocked!','badge');
  }
}

// ─── Section B: Factor Explorer ─────────────────────────────
function explorerHTML() {
  return `<div class="card">
    <div class="card-title">🔍 Factor Explorer</div>
    <p class="text-muted text-sm mb16">Select a factor to explore its definition, characteristics, and historical context.</p>
    <div class="flex-gap mb24" style="flex-wrap:wrap">
      ${FACTORS.map(f=>`<button class="factor-pill ${f.cls}" id="fp-${f.id}" onclick="selectFactor('${f.id}')">${f.emoji} ${f.name}</button>`).join('')}
    </div>
    <div id="factor-detail" class="explainer-panel">
      <span class="text-muted">← Select a factor above</span>
    </div>
    <div id="factor-ai-explain" class="card mt16" style="display:none">
      <div class="card-title">🤖 AI Deep Dive</div>
      <div id="factor-ai-text" class="explainer-content"></div>
    </div>
    <div class="chart-wrap mt16" style="height:240px;display:none" id="factor-chart-wrap">
      <canvas id="factor-chart"></canvas>
    </div>
    <button class="btn btn-teal mt16" onclick="markExplorerDone()">✓ I've explored the factors — Continue</button>
  </div>`;
}

function initExplorer() {}

async function selectFactor(id) {
  document.querySelectorAll('.factor-pill').forEach(p=>p.classList.remove('selected'));
  document.getElementById('fp-'+id).classList.add('selected');
  selectedFactor = FACTORS.find(f=>f.id===id);
  const detail = document.getElementById('factor-detail');
  detail.innerHTML = `
    <div style="font-size:28px;margin-bottom:10px">${selectedFactor.emoji}</div>
    <h3 style="font-family:Outfit,sans-serif;font-weight:700;margin-bottom:8px">${selectedFactor.name} Factor</h3>
    <p style="color:#c8d8ff;line-height:1.7;margin-bottom:12px">${selectedFactor.def}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      ${selectedFactor.metrics.map(m=>`<span class="metric-pill selected">${m}</span>`).join('')}
    </div>`;

  // AI deep dive
  const aiCard = document.getElementById('factor-ai-explain');
  const aiText = document.getElementById('factor-ai-text');
  aiCard.style.display='block';
  aiText.innerHTML='<div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>';
  const reply = await chatAPI([{ role:'user', content:`Explain the ${selectedFactor.name} factor in investing to a college student in 2 paragraphs. Cover: (1) the economic intuition behind why it works, (2) when it tends to do well vs. struggle. Use a relatable analogy.` }]);
  aiText.innerHTML=reply;
  addXP(10,`${selectedFactor.name} factor explored`);
}

function markExplorerDone() {
  if (!getProgress('factors','explorerDone')) {
    setProgress('factors','explorerDone'); addXP(25,'Factor Explorer mastered');
    document.getElementById('fd-build-wrapper').innerHTML = buildHTML();
    initBuild();
    showToast('🔓 Build Your Factor unlocked!','badge');
  }
}

// ─── Section C: Build Your Factor ───────────────────────────
function buildHTML() {
  return `<div class="card">
    <div class="card-title">🔬 Build Your Own Factor</div>
    <div class="explainer-panel mb16">
      <p class="text-muted text-sm">Pick 1-3 metrics, assign weights (total must = 100%), and let AI evaluate your custom factor strategy.</p>
    </div>
    <h4 style="font-family:Outfit,sans-serif;margin-bottom:10px">Step 1 — Pick Metrics</h4>
    <div class="metric-pills" id="metric-pills">
      ${['P/E Ratio','Price/Book','ROE','Debt/Equity','12M Momentum','6M Momentum','Beta','Market Cap','Profit Margin','EV/EBITDA'].map(m=>`
        <button class="metric-pill" onclick="toggleMetric(this,'${m}')">${m}</button>`).join('')}
    </div>
    <h4 style="font-family:Outfit,sans-serif;margin-bottom:10px;margin-top:20px">Step 2 — Assign Weights</h4>
    <div id="metric-weights"></div>
    <div class="flex-gap mt16">
      <button class="btn btn-teal" onclick="evaluateFactor()">🤖 AI Evaluate My Factor</button>
    </div>
    <div class="card mt16" id="factor-eval-card" style="display:none">
      <div class="card-title">🤖 Factor Evaluation</div>
      <div id="factor-eval-text" class="explainer-content"></div>
    </div>
    <button class="btn btn-primary mt16" onclick="markBuildDone()">✓ My factor is built — Continue</button>
  </div>`;
}

function initBuild() { selectedMetrics = []; }

function toggleMetric(btn, metric) {
  if (btn.classList.contains('selected')) {
    btn.classList.remove('selected');
    selectedMetrics = selectedMetrics.filter(m=>m!==metric);
  } else {
    if (selectedMetrics.length >= 3) { showToast('Max 3 metrics','badge'); return; }
    btn.classList.add('selected');
    selectedMetrics.push(metric);
  }
  const eq = Math.round(100/selectedMetrics.length);
  document.getElementById('metric-weights').innerHTML = selectedMetrics.map((m,i)=>`
    <div class="slider-row">
      <div class="slider-label" style="width:160px">${m}</div>
      <input type="range" min="0" max="100" value="${eq}" id="mw-${i}" style="flex:1;margin:0 10px">
      <div class="slider-val" id="mwv-${i}">${eq}%</div>
    </div>`).join('');
  selectedMetrics.forEach((_,i)=>{
    const sl = document.getElementById('mw-'+i);
    if (sl) sl.oninput = function() { document.getElementById('mwv-'+i).textContent=this.value+'%'; };
  });
}

async function evaluateFactor() {
  if (selectedMetrics.length===0) { showToast('Pick at least one metric!','badge'); return; }
  const weights = selectedMetrics.map((_,i)=>{
    const el = document.getElementById('mw-'+i);
    return el ? parseInt(el.value) : 33;
  });
  const summary = selectedMetrics.map((m,i)=>`${m} (${weights[i]}%)`).join(', ');
  const card = document.getElementById('factor-eval-card');
  const text = document.getElementById('factor-eval-text');
  card.style.display='block';
  text.innerHTML='<div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>';
  const reply = await chatAPI([{ role:'user', content:`A college student built this custom stock factor: ${summary}. Evaluate it: (1) What established factor does it most resemble (value/momentum/quality/etc.)? (2) What does research say about these metrics? (3) One strength and one weakness. Be encouraging and educational.` }]);
  text.innerHTML=reply;
  addXP(20,'Built custom factor'); earnBadge('factor_built');
}

function markBuildDone() {
  if (!getProgress('factors','buildDone')) {
    setProgress('factors','buildDone'); addXP(20);
    document.getElementById('fd-vs-wrapper').innerHTML = vsHTML();
    initVs();
    showToast('🔓 Factor vs. Factor Showdown unlocked!','badge');
  }
}

// ─── Section D: Factor vs. Factor ───────────────────────────
function vsHTML() {
  return `<div class="card">
    <div class="card-title">⚔️ Factor vs. Factor Showdown</div>
    <p class="text-muted text-sm mb16">Select two factors to compare their historical performance characteristics. Based on academic research data.</p>
    <div class="grid-2 mb16">
      <div>
        <div class="mb8 text-sm" style="color:var(--text-muted)">Factor A</div>
        <div style="display:flex;flex-direction:column;gap:8px" id="vs-a-pills">
          ${FACTORS.map(f=>`<button class="factor-pill ${f.cls}" onclick="selectVsFactor('a','${f.id}',this)">${f.emoji} ${f.name}</button>`).join('')}
        </div>
      </div>
      <div>
        <div class="mb8 text-sm" style="color:var(--text-muted)">Factor B</div>
        <div style="display:flex;flex-direction:column;gap:8px" id="vs-b-pills">
          ${FACTORS.map(f=>`<button class="factor-pill ${f.cls}" onclick="selectVsFactor('b','${f.id}',this)">${f.emoji} ${f.name}</button>`).join('')}
        </div>
      </div>
    </div>
    <button class="btn btn-primary mb16" onclick="runFactorVs()">⚔️ Compare Factors</button>
    <div id="vs-result" style="display:none">
      <div class="chart-wrap mb16" style="height:260px"><canvas id="vs-chart"></canvas></div>
      <div class="card" id="vs-ai-card">
        <div class="card-title">🤖 Analysis</div>
        <div id="vs-ai-text" class="explainer-content"></div>
      </div>
    </div>
    <button class="btn btn-teal mt16" onclick="markVsDone()">✓ Continue to Combo Lab</button>
  </div>`;
}

let vsFactorA = null, vsFactorB = null;
function initVs() {}

function selectVsFactor(slot, id, btn) {
  document.querySelectorAll(`#vs-${slot}-pills .factor-pill`).forEach(b=>b.classList.remove('selected'));
  btn.classList.add('selected');
  if (slot==='a') vsFactorA = FACTORS.find(f=>f.id===id);
  else vsFactorB = FACTORS.find(f=>f.id===id);
}

// Simulated annual return premia from academic research
const FACTOR_RETURNS = {
  value:    [ 8, 3, 12, -2, 6, 15, -5, 10, 4, 9 ],
  momentum: [14, 8, 20, -8, 18, 25, -12, 22, 10, 16 ],
  size:     [ 6, 2, 10, 1, 8, 12, -3, 7, 3, 5 ],
  quality:  [ 9, 6, 14, 3, 11, 18, 0, 13, 7, 10 ],
  lowvol:   [ 7, 5, 11, 2, 9, 14, 1, 10, 6, 8 ],
};
const FACTOR_YEARS = ['2014','2015','2016','2017','2018','2019','2020','2021','2022','2023'];

async function runFactorVs() {
  if (!vsFactorA || !vsFactorB) { showToast('Select two factors!','badge'); return; }
  document.getElementById('vs-result').style.display='block';
  const ex = Chart.getChart('vs-chart');
  if (ex) ex.destroy();
  makeLineChart('vs-chart', FACTOR_YEARS, [
    { label:`${vsFactorA.emoji} ${vsFactorA.name}`, data:FACTOR_RETURNS[vsFactorA.id], borderColor:'#3b82f6', fill:false, borderWidth:2.5 },
    { label:`${vsFactorB.emoji} ${vsFactorB.name}`, data:FACTOR_RETURNS[vsFactorB.id], borderColor:'#f59e0b', fill:false, borderWidth:2.5 },
  ], { yScale:{ ticks:{ callback:v=>v+'%' } } });
  const aiText = document.getElementById('vs-ai-text');
  aiText.innerHTML='<div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>';
  const reply = await chatAPI([{ role:'user', content:`Compare the ${vsFactorA.name} and ${vsFactorB.name} investment factors for a college student: (1) when does each tend to outperform, (2) how do they interact in a portfolio (complementary or redundant?), (3) which market conditions favor each. Be concise and engaging.` }]);
  aiText.innerHTML=reply;
  addXP(20,'Factor comparison done');
}

function markVsDone() {
  if (!getProgress('factors','vsDone')) {
    setProgress('factors','vsDone'); addXP(20);
    document.getElementById('fd-combo-wrapper').innerHTML = comboHTML();
    initCombo();
    showToast('🔓 Combo Lab unlocked!','badge');
  }
}

// ─── Section E: Combo Lab ────────────────────────────────────
function comboHTML() {
  return `<div class="card">
    <div class="card-title">🔗 Combo Lab — Factors + Allocation</div>
    <div class="explainer-panel mb16">
      <p class="text-muted text-sm">Combine what you've learned: overlay a factor tilt on top of an asset allocation. See how a factor-tilted portfolio compares to a plain 60/40 blend.</p>
    </div>
    <div class="grid-2 mb16">
      <div>
        <h4 style="font-family:Outfit,sans-serif;margin-bottom:12px">Base Allocation</h4>
        <div class="slider-row"><div class="slider-label">Stocks</div><input type="range" min="0" max="100" value="60" id="combo-stocks" style="flex:1;margin:0 10px" oninput="document.getElementById('combo-stocks-v').textContent=this.value+'%'"><div class="slider-val" id="combo-stocks-v">60%</div></div>
        <div class="slider-row"><div class="slider-label">Bonds</div><input type="range" min="0" max="100" value="40" id="combo-bonds" style="flex:1;margin:0 10px" oninput="document.getElementById('combo-bonds-v').textContent=this.value+'%'"><div class="slider-val" id="combo-bonds-v">40%</div></div>
        <h4 style="font-family:Outfit,sans-serif;margin:16px 0 12px">Factor Tilt (on Stock portion)</h4>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
          ${FACTORS.map(f=>`<button class="factor-pill ${f.cls}" id="cl-${f.id}" onclick="selectComboFactor('${f.id}',this)">${f.emoji} ${f.name}</button>`).join('')}
        </div>
        <button class="btn btn-teal" onclick="runCombo()">📊 Run Combo Backtest</button>
      </div>
      <div>
        <div id="combo-result" class="text-muted text-sm" style="padding-top:20px">Configure your portfolio on the left and run the comparison.</div>
      </div>
    </div>
    <div id="combo-chart-wrap" style="display:none">
      <div class="chart-wrap" style="height:260px"><canvas id="combo-chart"></canvas></div>
      <div class="card mt16" id="combo-ai-card">
        <div class="card-title">🤖 Final Takeaway</div>
        <div id="combo-ai-text" class="explainer-content"></div>
      </div>
    </div>
    <button class="btn btn-primary mt16" onclick="markComboDone()">🎉 Complete Factor Design Module</button>
  </div>`;
}

let comboFactor = null;
function initCombo() {}

function selectComboFactor(id, btn) {
  document.querySelectorAll('#fd-combo-wrapper .factor-pill').forEach(b=>b.classList.remove('selected'));
  btn.classList.add('selected');
  comboFactor = FACTORS.find(f=>f.id===id);
}

async function runCombo() {
  const stocks = parseInt(document.getElementById('combo-stocks').value);
  const bonds  = parseInt(document.getElementById('combo-bonds').value);
  document.getElementById('combo-chart-wrap').style.display='block';
  // Simulated returns: plain 60/40 vs factor-tilted
  const plain60 = FACTOR_YEARS.map((_,i)=>{
    const yr = i;
    return parseFloat((100 + FACTOR_RETURNS['value'][yr]*0.1 + (-FACTOR_RETURNS['value'][yr]*0.04)).toFixed(2));
  });
  const factorBoost = comboFactor ? FACTOR_RETURNS[comboFactor.id] : FACTOR_RETURNS['quality'];
  const tilted = FACTOR_YEARS.map((_,i)=>parseFloat((100 + plain60[i]-100 + factorBoost[i]*0.25).toFixed(2)));
  const exCh = Chart.getChart('combo-chart');
  if (exCh) exCh.destroy();
  makeLineChart('combo-chart', FACTOR_YEARS, [
    { label:`Plain ${stocks}/${bonds} Portfolio`, data:plain60.map((v,i)=>plain60.slice(0,i+1).reduce((s,r)=>s*(1+r/100),1).toFixed(3)), borderColor:'#6b7280', fill:false, borderWidth:2 },
    { label:`Factor-Tilted (${comboFactor?.name||'Quality'})`, data:tilted.map((v,i)=>tilted.slice(0,i+1).reduce((s,r)=>s*(1+r/100),1).toFixed(3)), borderColor:'#3b82f6', backgroundColor:'rgba(59,130,246,0.08)', fill:true, borderWidth:2.5 },
  ]);
  const aiText = document.getElementById('combo-ai-text');
  aiText.innerHTML='<div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>';
  const factorName = comboFactor?.name || 'Quality';
  const reply = await chatAPI([{ role:'user', content:`Summarize for a college student: what have they learned by combining a ${stocks}/${bonds} stock/bond allocation with a ${factorName} factor tilt? What are the key takeaways about how asset allocation and factor design work together? Make it inspiring and practical.` }]);
  aiText.innerHTML=reply;
  addXP(25,'Combo Lab completed');
}

function markComboDone() {
  if (!getProgress('factors','comboDone')) {
    setProgress('factors','comboDone'); addXP(40,'Factor Design Module Complete!');
    showToast('🎉 Factor Design Module Complete! Incredible work!','badge');
  }
}
