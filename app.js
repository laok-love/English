// ==================== STATE ====================
const DB_KEY = 'cet4_vocab_status';
let currentTab = 'card';
let currentGroup = 0;
let currentCardIdx = 0;
let currentGroupWords = [];
let quizIdx = 0, quizScore = 0, quizAnswered = false;
let wordStatus = {};

function loadStatus() {
  try { wordStatus = JSON.parse(localStorage.getItem(DB_KEY)) || {}; } catch(e) { wordStatus = {}; }
}
function saveStatus() { localStorage.setItem(DB_KEY, JSON.stringify(wordStatus)); }

function getAllWords() {
  return GROUPS.flatMap(g => g.words.map(w => w.w));
}

// ==================== STATS ====================
function updateStats() {
  const all = getAllWords();
  let mastered=0, review=0, unlearned=0;
  all.forEach(w => {
    const s = wordStatus[w] || 'unlearned';
    if (s === 'mastered') mastered++;
    else if (s === 'review') review++;
    else unlearned++;
  });
  document.getElementById('stat-mastered').textContent = mastered;
  document.getElementById('stat-review').textContent = review;
  document.getElementById('stat-unlearned').textContent = unlearned;
  document.getElementById('stat-total').textContent = all.length;
  const pct = all.length ? Math.round((mastered/all.length)*100) : 0;
  document.getElementById('progress-bar').style.width = pct + '%';
}

// ==================== GROUP BAR ====================
function renderGroupBar(containerId, onClickFn) {
  const el = document.getElementById(containerId);
  el.innerHTML = '<span class="label">📅 分组:</span>';
  GROUPS.forEach((g, i) => {
    const mastered = g.words.filter(w => (wordStatus[w.w]||'unlearned')==='mastered').length;
    let cls = 'group-chip';
    if (i === currentGroup) cls += ' active';
    else if (mastered === g.words.length && g.words.length > 0) cls += ' current';
    const chip = document.createElement('button');
    chip.className = cls;
    chip.textContent = g.name + ' (' + mastered + '/' + g.words.length + ')';
    chip.onclick = () => onClickFn(i);
    el.appendChild(chip);
  });
}

function updateHeaderInfo() {
  const g = GROUPS[currentGroup];
  const mastered = g.words.filter(w => (wordStatus[w.w]||'unlearned')==='mastered').length;
  document.getElementById('header-group-info').textContent = g.name + ' · ' + mastered + '/' + g.words.length + ' 掌握';
}

// ==================== TAB SWITCH ====================
function switchTab(tab) {
  currentTab = tab;
  document.getElementById('nav-card').classList.toggle('active', tab==='card');
  document.getElementById('nav-quiz').classList.toggle('active', tab==='quiz');
  document.getElementById('nav-list').classList.toggle('active', tab==='list');
  document.getElementById('tab-card').style.display = tab==='card' ? 'block' : 'none';
  document.getElementById('tab-quiz').style.display = tab==='quiz' ? 'block' : 'none';
  document.getElementById('tab-list').style.display = tab==='list' ? 'block' : 'none';
  if (tab === 'card') initCardMode();
  if (tab === 'quiz') initQuizMode();
  if (tab === 'list') renderWordList();
}

// ==================== CARD MODE ====================
function initCardMode() {
  renderGroupBar('card-group-bar', (i) => { currentGroup=i; currentCardIdx=0; initCardMode(); updateHeaderInfo(); });
  currentGroupWords = GROUPS[currentGroup].words;
  if (currentCardIdx >= currentGroupWords.length) currentCardIdx = 0;
  renderCard();
  updateHeaderInfo();
}

function renderCard() {
  const word = currentGroupWords[currentCardIdx];
  const card = document.getElementById('card');
  card.classList.remove('flipped');
  document.getElementById('card-word').textContent = word.w;
  document.getElementById('card-phonetic').textContent = word.p;
  document.getElementById('card-meaning').textContent = word.m;
  document.getElementById('card-example').textContent = word.e;
  document.getElementById('card-progress-text').textContent = (currentCardIdx+1) + ' / ' + currentGroupWords.length;
  const status = wordStatus[word.w] || 'unlearned';
  const sc = status==='mastered' ? '#22c55e' : (status==='review' ? '#eab308' : 'transparent');
  document.getElementById('card-container').style.boxShadow = sc!=='transparent' ? '0 0 0 3px '+sc : 'none';
}

function flipCard() {
  document.getElementById('card').classList.toggle('flipped');
}

function markWord(status) {
  const word = currentGroupWords[currentCardIdx];
  wordStatus[word.w] = status;
  saveStatus();
  updateStats();
  renderCard();
  renderGroupBar('card-group-bar', (i) => { currentGroup=i; currentCardIdx=0; initCardMode(); updateHeaderInfo(); });
  updateHeaderInfo();
  setTimeout(() => nextCard(), 300);
}

function nextCard() {
  currentCardIdx = (currentCardIdx + 1) % currentGroupWords.length;
  renderCard();
}
function prevCard() {
  currentCardIdx = (currentCardIdx - 1 + currentGroupWords.length) % currentGroupWords.length;
  renderCard();
}

// ==================== QUIZ MODE ====================
function initQuizMode() {
  renderGroupBar('quiz-group-bar', (i) => { currentGroup=i; initQuizMode(); });
  currentGroupWords = [...GROUPS[currentGroup].words];
  for (let i=currentGroupWords.length-1; i>0; i--) { const j=Math.floor(Math.random()*(i+1)); [currentGroupWords[i],currentGroupWords[j]]=[currentGroupWords[j],currentGroupWords[i]]; }
  quizIdx = 0; quizScore = 0;
  document.getElementById('quiz-total').textContent = currentGroupWords.length;
  document.getElementById('quiz-score').textContent = '0';
  renderQuiz();
}

function renderQuiz() {
  if (quizIdx >= currentGroupWords.length) {
    document.getElementById('quiz-prompt').textContent = '🎉 测验完成！';
    document.getElementById('quiz-options').innerHTML = '';
    document.getElementById('quiz-result').textContent = '你答对了 ' + quizScore + ' / ' + currentGroupWords.length + ' 题！';
    document.getElementById('quiz-next').style.display = 'none';
    return;
  }
  quizAnswered = false;
  const correct = currentGroupWords[quizIdx];
  document.getElementById('quiz-prompt').textContent = correct.w;
  document.getElementById('quiz-result').textContent = '';
  document.getElementById('quiz-next').style.display = 'none';
  const allWords = getAllWords();
  const wrongPool = allWords.filter(w => w !== correct.w);
  const wrongs = []; const used = new Set();
  while (wrongs.length < 3) {
    const r = wrongPool[Math.floor(Math.random()*wrongPool.length)];
    if (!used.has(r)) { used.add(r); wrongs.push(r); }
  }
  const wrongMeanings = wrongs.map(w => {
    for (const g of GROUPS) { const f = g.words.find(x => x.w===w); if (f) return f.m; }
    return w;
  });
  const options = [correct.m, ...wrongMeanings];
  for (let i=options.length-1; i>0; i--) { const j=Math.floor(Math.random()*(i+1)); [options[i],options[j]]=[options[j],options[i]]; }
  document.getElementById('quiz-options').innerHTML = options.map(o =>
    '<button class="quiz-opt" onclick="answerQuiz(this,\'' + escapeHTML(o) + '\',\'' + escapeHTML(correct.m) + '\')">' + o + '</button>'
  ).join('');
}

function escapeHTML(str) { return str.replace(/&/g,'&amp;').replace(/'/g,'&#39;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

function answerQuiz(btn, chosen, correct) {
  if (quizAnswered) return;
  quizAnswered = true;
  document.querySelectorAll('.quiz-opt').forEach(b => { if (b.textContent === correct) b.classList.add('correct'); });
  if (chosen === correct) {
    quizScore++;
    document.getElementById('quiz-result').innerHTML = '<span style="color:#22c55e">✅ 正确！</span> — ' + correct;
    const word = currentGroupWords[quizIdx].w;
    if ((wordStatus[word]||'unlearned') !== 'mastered') { wordStatus[word]='review'; saveStatus(); updateStats(); }
  } else {
    btn.classList.add('wrong');
    document.getElementById('quiz-result').innerHTML = '<span style="color:#ef4444">❌ 错误！</span> 正确答案：' + correct;
  }
  document.getElementById('quiz-score').textContent = quizScore;
  document.getElementById('quiz-next').style.display = 'inline-block';
}

function nextQuiz() {
  quizIdx++;
  renderQuiz();
}

// ==================== WORD LIST ====================
function renderWordList() {
  const query = (document.getElementById('search-input').value || '').toLowerCase();
  let allWords = [];
  GROUPS.forEach((g, gi) => {
    g.words.forEach((w, wi) => {
      allWords.push({...w, groupIdx: gi, wordIdx: wi, status: wordStatus[w.w] || 'unlearned'});
    });
  });
  const filtered = query ? allWords.filter(w => w.w.toLowerCase().includes(query) || w.m.toLowerCase().includes(query)) : allWords;
  const labels = {mastered:'已掌握', review:'需复习', unlearned:'未学习'};
  document.getElementById('word-table-body').innerHTML = filtered.map(w =>
    '<tr><td>' + (w.wordIdx+1) + '</td><td style="font-weight:600">' + w.w + '</td><td style="color:#94a3b8">' + w.p + '</td><td>' + w.m + '</td><td><span class="status-dot ' + w.status + '"></span>' + labels[w.status] + '</td></tr>'
  ).join('');
}

// ==================== KEYBOARD ====================
document.addEventListener('keydown', function(e) {
  if (currentTab !== 'card') return;
  if (e.key === ' ' || e.code === 'Space') { e.preventDefault(); flipCard(); }
  else if (e.key === 'ArrowLeft') prevCard();
  else if (e.key === 'ArrowRight') nextCard();
  else if (e.key === '1') markWord('review');
  else if (e.key === '2') markWord('mastered');
});

// ==================== INIT ====================
loadStatus();
updateStats();
initCardMode();
updateHeaderInfo();
renderWordList();