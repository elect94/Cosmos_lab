/* =========================================
   예랑 우주과학 탐구실 스크립트
   별 배경 · 태양계 · 문제 카드
   ========================================= */

/* ---------- Starfield ---------- */
const cv = document.getElementById('stars');   // 3D 페이지에는 없음 (3D 별을 씀)
const cx = cv?.getContext('2d');
let stars = [];
function resize() {
  cv.width = innerWidth * devicePixelRatio;
  cv.height = innerHeight * devicePixelRatio;
  cv.style.width = innerWidth + 'px';
  cv.style.height = innerHeight + 'px';
  const n = Math.floor(innerWidth * innerHeight / 3500);
  stars = Array.from({ length: n }, () => ({
    x: Math.random() * cv.width,
    y: Math.random() * cv.height,
    r: Math.random() * 1.3 * devicePixelRatio + 0.2,
    a: Math.random(),
    s: Math.random() * 0.015 + 0.003,
    v: Math.random() * 0.08 + 0.01
  }));
}
function draw() {
  cx.clearRect(0, 0, cv.width, cv.height);
  for (const st of stars) {
    st.a += st.s;
    st.y += st.v;
    if (st.y > cv.height) st.y = 0;
    const al = 0.35 + Math.abs(Math.sin(st.a)) * 0.65;
    cx.fillStyle = `rgba(220,228,255,${al})`;
    cx.beginPath(); cx.arc(st.x, st.y, st.r, 0, Math.PI * 2); cx.fill();
  }
  requestAnimationFrame(draw);
}
if (cv) { addEventListener('resize', resize); resize(); draw(); }

/* ---------- Planets ---------- */
// 행성 데이터 (태양에서 가까운 순)
// size: 화면용 공 크기(px), period: 공전 애니메이션 시간(초, 실제 비율 아님)
const planets = [
  { name: '수성', en: 'MERCURY', type: '지구형', au: '0.39 AU', dia: '4,879 km', year: '88일', day: '약 59일', moons: '0개',
    size: 14, c1: '#9a9a9a', c2: '#4a4a4a', period: 6,
    desc: '태양에 가장 가까운 가장 작은 행성. 대기가 거의 없어 낮과 밤의 온도 차가 매우 큽니다.' },
  { name: '금성', en: 'VENUS', type: '지구형', au: '0.72 AU', dia: '12,104 km', year: '225일', day: '약 243일 (역방향)', moons: '0개',
    size: 22, c1: '#f3d9a4', c2: '#b08440', period: 9,
    desc: '두꺼운 이산화 탄소 대기의 온실 효과로 태양계에서 표면 온도가 가장 높은 행성입니다.' },
  { name: '지구', en: 'EARTH', type: '지구형', au: '1.00 AU', dia: '12,742 km', year: '365일', day: '약 24시간', moons: '1개',
    size: 24, c1: '#7fc4ff', c2: '#1e5fb8', period: 12,
    desc: '액체 상태의 물과 생명체가 확인된 유일한 행성. 자기장이 태양풍을 막아 줍니다.' },
  { name: '화성', en: 'MARS', type: '지구형', au: '1.52 AU', dia: '6,779 km', year: '687일', day: '약 24시간 37분', moons: '2개',
    size: 18, c1: '#ff9a6a', c2: '#a33a14', period: 16,
    desc: '산화철 때문에 붉게 보이는 행성. 태양계에서 가장 높은 화산인 올림푸스 산이 있습니다.' },
  { name: '목성', en: 'JUPITER', type: '목성형', au: '5.20 AU', dia: '139,820 km', year: '약 11.9년', day: '약 9시간 56분', moons: '95개 이상',
    size: 64, c1: '#f0d2b0', c2: '#a8744a', period: 24,
    desc: '태양계에서 가장 큰 행성. 지구보다 큰 거대한 폭풍인 대적점이 있습니다.' },
  { name: '토성', en: 'SATURN', type: '목성형', au: '9.58 AU', dia: '116,460 km', year: '약 29.5년', day: '약 10시간 34분', moons: '270개 이상',
    size: 54, c1: '#f5e3b0', c2: '#b89650', period: 32,
    desc: '얼음과 암석 조각으로 된 아름다운 고리가 가장 뚜렷한 행성. 평균 밀도가 물보다 작습니다.' },
  { name: '천왕성', en: 'URANUS', type: '목성형', au: '19.2 AU', dia: '50,724 km', year: '약 84년', day: '약 17시간 (역방향)', moons: '28개',
    size: 36, c1: '#bff3f5', c2: '#4fb3c0', period: 42,
    desc: '자전축이 약 98° 기울어져 거의 누운 채로 공전합니다. 메테인 때문에 청록색으로 보입니다.' },
  { name: '해왕성', en: 'NEPTUNE', type: '목성형', au: '30.1 AU', dia: '49,244 km', year: '약 165년', day: '약 16시간', moons: '16개',
    size: 34, c1: '#7aa2ff', c2: '#1f3aa8', period: 52,
    desc: '태양에서 가장 먼 행성. 태양계에서 가장 강한 바람이 부는 것으로 알려져 있습니다.' }
];
// 행성 공 스타일 (데이터로 계산하는 값이라 인라인 허용 — 스타일.md 1-1 참고)
const ballStyle = (p, s = p.size) =>
  `width:${s}px;height:${s}px;background:radial-gradient(circle at 32% 30%,${p.c1},${p.c2} 70%,#000);box-shadow:0 0 18px ${p.c2}55`;

// 한 줄 요약 (index.html, solar.html)
const planetsRow = document.getElementById('planetsRow');
if (planetsRow) {
  planetsRow.innerHTML = planets.map(p => `<div class="p-item">
    <div class="ball" style="${ballStyle(p)}"></div>
    <b>${p.name}</b><span>${p.au}</span></div>`).join('');
}

// 공전 궤도 (solar.html)
const orbit = document.getElementById('orbit');
const orbitWrap = document.getElementById('orbitWrap');
function drawOrbit() {
  orbit.querySelectorAll('.ring').forEach(el => el.remove());
  // 칸(orbitWrap) 크기에 맞춰 궤도 반지름 계산 — 실제 거리 비율 아님
  const max = Math.min(orbitWrap.clientWidth, orbitWrap.clientHeight) / 2 - 14;
  const min = 38;
  orbit.insertAdjacentHTML('beforeend', planets.map((p, i) => {
    const r = min + i * (max - min) / (planets.length - 1);
    const s = Math.max(7, Math.round(p.size / 3.6));
    return `<div class="ring" style="width:${r * 2}px;height:${r * 2}px;animation-duration:${p.period}s">
      <div class="ring-planet" style="${ballStyle(p, s)}" title="${p.name}"></div></div>`;
  }).join(''));
}
if (orbit && orbitWrap) {
  drawOrbit();
  new ResizeObserver(drawOrbit).observe(orbitWrap);
}

// 지구형 ↔ 목성형 전환 네비게이션 (solar.html)
document.querySelectorAll('.member-list').forEach(list => {
  // 행성을 누르면 가운데 팝업으로 태양계 문제가 열림
  list.innerHTML = planets.filter(p => p.type === list.dataset.members).map(p => `<button class="member" onclick="openQuiz('${p.name}'); playPlanetSfx('${p.name}', this)">
    <div class="ball" style="${ballStyle(p, 34)}"></div>
    <div class="member-name"><b>${p.name}</b><span>${p.en}</span></div>
    <div class="member-data"><span>지름 ${p.dia}</span><span>위성 ${p.moons}</span>
      <span class="member-go">문제 풀기 →</span></div>
  </button>`).join('');
});
const typeTabs = document.querySelectorAll('.type-tab');
function setType(type) {
  typeTabs.forEach(tab => tab.setAttribute('aria-selected', tab.dataset.type === type));
  document.querySelectorAll('.type-panel').forEach(panel => { panel.hidden = panel.dataset.type !== type; });
}
typeTabs.forEach((tab, i) => {
  tab.addEventListener('click', () => setType(tab.dataset.type));
  // 키보드 ← → 로도 전환
  tab.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const next = typeTabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + typeTabs.length) % typeTabs.length];
    next.focus(); setType(next.dataset.type);
  });
});

// 행성 도감 카드 (solar.html)
const planetCards = document.getElementById('planetCards');
if (planetCards) {
  planetCards.innerHTML = planets.map(p => `<article class="pcard">
    <div class="pcard-head">
      <div class="ball" style="${ballStyle(p, 44)}"></div>
      <div><h3>${p.name}</h3><span class="pcard-en">${p.en}</span></div>
      <span class="q-cat">${p.type}</span>
    </div>
    <p>${p.desc}</p>
    <dl>
      <div><dt>태양과의 거리</dt><dd>${p.au}</dd></div>
      <div><dt>지름</dt><dd>${p.dia}</dd></div>
      <div><dt>공전 주기</dt><dd>${p.year}</dd></div>
      <div><dt>자전 주기</dt><dd>${p.day}</dd></div>
      <div><dt>위성</dt><dd>${p.moons}</dd></div>
    </dl>
  </article>`).join('');
}

/* ---------- Quiz ---------- */
// 문제는 data/questions.csv 에서 불러온다 (아래 loadQuestions 참고)
// CSV 열: 분야, 행성, 문제, 보기A, 보기B, 보기C, 보기D, 정답(A~D), 해설, 오답풀이A~D
let questions = [];
const keys = ['A', 'B', 'C', 'D'];
let state = {};   // idx -> chosen option
// 사이드바의 data-filter로 페이지별 기본 분야를 정함 (solar.html → 태양계)
let filter = document.getElementById('quiz')?.dataset.filter || '전체';
let planetChip = null;   // 팝업에서 행성별 문제가 있을 때 보여 줄 행성 이름 칩
// 행성별 문제(planet 값이 있는 문제)는 그 행성 칩을 골랐을 때만 보이고,
// 홈 사이드바의 '전체'·'태양계' 등에는 기본 문제만 나온다.
const inFilter = q => q.planet ? filter === q.planet : (filter === '전체' || q.cat === filter);
const visibleIdx = () => questions.map((q, i) => i).filter(i => inFilter(questions[i]));

function renderFilters() {
  const cats = ['전체', ...(planetChip ? [planetChip] : []), ...new Set(questions.map(q => q.cat))];
  document.getElementById('filters').innerHTML = cats.map(c =>
    `<button class="chip ${c === filter ? 'active' : ''}" onclick="setFilter('${c}')">${c}</button>`).join('');
}
// 분야를 바꾸면: 사이드바는 처음부터, 팝업은 아직 안 푼 첫 문제부터
function setFilter(c) {
  filter = c;
  const idx = visibleIdx();
  const firstTodo = idx.findIndex(i => state[i] === undefined);
  slide = firstTodo === -1 ? idx.length : firstTodo;   // 다 풀었으면 결과 화면
  slideDir = '';
  renderFilters(); renderCards();
}

// 팝업(solar.html)이면 한 문제씩 넘기는 슬라이드형, 사이드바(index.html)면 목록형
const isSlideMode = () => document.getElementById('quiz')?.classList.contains('modal');
let slide = 0;        // 지금 보고 있는 문제 순서 (0부터). 문제 수와 같으면 결과 화면
let slideDir = '';    // 'next' | 'prev' → 넘어가는 방향 애니메이션

function cardHTML(i, n) {
  const q = questions[i];
  const chosen = state[i];
  const answered = chosen !== undefined;
  const cls = answered ? (chosen === q.a ? 'correct answered' : 'wrong answered') : '';
  return `<div class="card ${cls}">
    <div class="card-top"><span class="q-num">Q.${String(n + 1).padStart(2, '0')}</span><span class="q-cat">${q.planet || q.cat}</span></div>
    <div class="q-text">${q.q}</div>
    <div class="opts">${q.o.map((opt, j) => {
      let oc = '';
      if (answered && j === q.a) oc = 'is-correct';
      else if (answered && j === chosen) oc = 'is-wrong';
      return `<button class="opt ${oc}" ${answered ? 'disabled' : ''} onclick="answer(${i},${j})"><span class="k">${keys[j]}</span>${opt}</button>`;
    }).join('')}</div>
    <div class="explain">${answered && chosen !== q.a ? wrongWhy(q, chosen) : ''}${answered ? (chosen === q.a ? '✅ 정답! ' : '💡 ') : ''}${q.e}</div>
  </div>`;
}

// 내가 고른 오답이 왜 틀렸는지 (CSV 오답풀이 칸)
function wrongWhy(q, chosen) {
  const why = q.w?.[chosen];
  return `<div class="why-wrong">❌ 내가 고른 <b>${keys[chosen]}. ${q.o[chosen]}</b>${why ? ` — ${why}` : '은(는) 정답이 아니에요.'}</div>`;
}

// 결과 화면 아래 오답풀이 목록
function reviewHTML(idx) {
  const wrong = idx.map((i, n) => ({ i, n })).filter(({ i }) => state[i] !== undefined && state[i] !== questions[i].a);
  if (!wrong.length) return '';
  return `<div class="review">
    <div class="review-head"><h3>오답풀이</h3><span>틀린 문제 ${wrong.length}개</span></div>
    ${wrong.map(({ i, n }) => {
      const q = questions[i], c = state[i];
      return `<article class="review-item">
        <div class="review-q"><span class="q-num">Q.${String(n + 1).padStart(2, '0')}</span>${q.q}</div>
        <div class="review-row bad"><span class="review-tag">내 답</span><span><b>${keys[c]}. ${q.o[c]}</b>${q.w?.[c] ? `<em>${q.w[c]}</em>` : ''}</span></div>
        <div class="review-row ok"><span class="review-tag">정답</span><span><b>${keys[q.a]}. ${q.o[q.a]}</b><em>${q.e}</em></span></div>
        <button class="review-go" onclick="goSlide(${n})">이 문제로 가기 →</button>
      </article>`;
    }).join('')}
  </div>`;
}

// 틀린 문제만 지우고 첫 번째 틀린 문제부터 다시
function retryWrong() {
  const idx = visibleIdx();
  const first = idx.findIndex(i => state[i] !== undefined && state[i] !== questions[i].a);
  idx.forEach(i => { if (state[i] !== questions[i].a) delete state[i]; });
  slideDir = 'prev';
  slide = Math.max(0, first);
  renderCards();
}

function renderCards() {
  const wrap = document.getElementById('cards');
  const idx = visibleIdx();
  if (!isSlideMode()) {                       // 목록형 (홈 사이드바)
    wrap.innerHTML = idx.map(cardHTML).join('');
    updateScore();
    return;
  }

  // ----- 슬라이드형 (태양계 팝업) -----
  slide = Math.max(0, Math.min(slide, idx.length));
  const dots = `<div class="slide-dots">${idx.map((k, n) => {
    const st = state[k] === undefined ? '' : state[k] === questions[k].a ? 'ok' : 'bad';
    return `<button class="slide-dot ${st} ${n === slide ? 'now' : ''}" onclick="goSlide(${n})" aria-label="${n + 1}번 문제로 이동"></button>`;
  }).join('')}</div>`;

  if (slide === idx.length) {                 // 결과 화면
    const score = idx.filter(i => state[i] === questions[i].a).length;
    const done = idx.filter(i => state[i] !== undefined).length;
    const pct = idx.length ? Math.round(score / idx.length * 100) : 0;
    const msg = done < idx.length ? `아직 안 푼 문제가 ${idx.length - done}개 있어요.`
      : pct === 100 ? '완벽해요! 우주 박사님 🚀'
      : pct >= 60 ? '잘했어요! 틀린 문제만 다시 볼까요?'
      : '괜찮아요, 해설을 보며 한 번 더 도전해 봐요!';
    wrap.innerHTML = `${dots}
      <div class="slide-result ${slideDir}">
        <div class="eyebrow">RESULT</div>
        <div class="result-score"><b>${score}</b> / ${idx.length}</div>
        <p>${msg}</p>
        <div class="slide-nav">
          <button class="btn btn-ghost" onclick="resetQuiz()">↺ 처음부터 다시</button>
          ${score < done ? '<button class="btn btn-primary" onclick="retryWrong()">틀린 문제만 다시 풀기</button>'
                         : '<button class="btn btn-primary" onclick="goSlide(0)">문제 다시 보기</button>'}
        </div>
        ${reviewHTML(idx)}
      </div>`;
  } else {                                    // 문제 한 장
    const i = idx[slide];
    const answered = state[i] !== undefined;
    wrap.innerHTML = `${dots}
      <div class="slide ${slideDir}">${cardHTML(i, slide)}</div>
      <div class="slide-nav">
        <button class="btn btn-ghost" onclick="goSlide(${slide - 1})" ${slide === 0 ? 'disabled' : ''}>← 이전</button>
        <span class="slide-count">${slide + 1} / ${idx.length}</span>
        <button class="btn ${answered ? 'btn-primary' : 'btn-ghost'} slide-next" onclick="nextSlide()" ${answered ? '' : 'disabled'}>
          ${answered ? (isLastStep() ? '결과 보기 →' : '다음 문제 →') : '답을 골라 주세요'}
        </button>
      </div>`;
  }
  updateScore();
}

// 다음 버튼을 누르면 결과 화면으로 가는지 (안 푼 문제가 없고 마지막 문제일 때)
function isLastStep() {
  const idx = visibleIdx();
  return justFinished || (slide === idx.length - 1 && idx.every(i => state[i] !== undefined));
}
// '다음': 안 푼 문제가 남아 있으면 그 문제로 건너뛰고 (틀린 문제만 다시 풀 때),
// 모두 풀었으면 한 칸씩 (마지막 다음은 결과 화면)
function nextSlide() {
  const idx = visibleIdx();
  const todo = idx.map((i, n) => n).filter(n => state[idx[n]] === undefined);
  if (justFinished) return goSlide(idx.length);        // 방금 마지막 남은 문제를 풀었으면 결과로
  if (!todo.length) return goSlide(slide + 1);
  goSlide(todo.find(n => n > slide) ?? todo[0]);
}

let justFinished = false;   // 방금 고른 답으로 안 푼 문제가 0개가 되었는지
function goSlide(n) {
  justFinished = false;
  const len = visibleIdx().length;
  if (n < 0 || n > len) return;
  slideDir = n > slide ? 'next' : n < slide ? 'prev' : '';
  slide = n;
  renderCards();
}

function answer(i, j) {
  const wasTodo = visibleIdx().filter(k => state[k] === undefined).length;
  state[i] = j;
  justFinished = wasTodo === 1;
  slideDir = '';
  renderCards();
  // 슬라이드형이면 답을 고른 뒤 '다음 문제' 버튼에 포커스 → Enter로 바로 넘어감
  if (isSlideMode()) document.querySelector('.slide-next')?.focus();
}

// 점수·진행 바는 지금 보이는 문제 기준
function updateScore() {
  const idx = visibleIdx();
  const done = idx.filter(i => state[i] !== undefined).length;
  const score = idx.filter(i => state[i] === questions[i].a).length;
  document.getElementById('score').textContent = score;
  document.getElementById('total').textContent = idx.length;
  document.getElementById('bar').style.width = (idx.length ? done / idx.length * 100 : 0) + '%';
}
function resetQuiz() {
  visibleIdx().forEach(i => delete state[i]);
  slide = 0; slideDir = '';
  renderCards();
  document.getElementById('cards').scrollTop = 0;
}

/* ---------- Mobile sidebar (index.html) ---------- */
// 휴대폰(860px 이하)에서는 문제 카드가 오른쪽 서랍이 된다.
// 닫혀 있을 때는 inert(누를 수 없음)로 만들어 키보드 초점이 숨은 서랍에 들어가지 않게 한다.
const drawerMq = matchMedia('(max-width: 860px)');
const sideEl = () => { const el = document.getElementById('quiz'); return el && el.tagName === 'ASIDE' ? el : null; };
function syncSidebar() {
  const el = sideEl();
  if (!el) return;
  el.inert = drawerMq.matches && !el.classList.contains('open');
  document.querySelector('.menu-btn')?.setAttribute('aria-expanded', el.classList.contains('open'));
}
function toggleSidebar() { sideEl()?.classList.toggle('open'); syncSidebar(); }
function openSidebar() { sideEl()?.classList.add('open'); syncSidebar(); }
function closeSidebar() { sideEl()?.classList.remove('open'); syncSidebar(); }
if (sideEl()) {
  syncSidebar();
  drawerMq.addEventListener('change', syncSidebar);
  // 서랍 바깥을 누르면 닫기 (여는 버튼·링크는 제외)
  document.addEventListener('click', e => {
    if (!sideEl().classList.contains('open') || !drawerMq.matches) return;
    if (e.target.closest('#quiz, .menu-btn, a[href="#quiz"]')) return;
    closeSidebar();
  });
  // Esc 키로 닫기
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && sideEl().classList.contains('open') && drawerMq.matches) {
      closeSidebar(); document.querySelector('.menu-btn')?.focus();
    }
  });
}

/* ---------- 문제 팝업 (solar.html) ---------- */
let lastFocus = null;
function openQuiz(planetName) {
  const modal = document.getElementById('quiz');
  if (!modal.classList.contains('modal')) return openSidebar();
  const p = planets.find(x => x.name === planetName);
  document.getElementById('quizEyebrow').textContent = p ? p.en : 'SOLAR SYSTEM';
  // 그 행성 전용 문제가 있으면 그 문제만, 없으면 태양계 문제 전체
  const hasOwn = !!p && questions.some(q => q.planet === p.name);
  planetChip = hasOwn ? p.name : null;
  document.getElementById('quizTitle').textContent =
    hasOwn ? `${p.name} 문제` : p ? `${p.name}에서 출발! 태양계 문제` : '태양계 문제';
  const ball = document.getElementById('quizBall');
  ball.hidden = !p;
  if (p) ball.setAttribute('style', ballStyle(p, 40));
  setFilter(hasOwn ? p.name : (modal.dataset.filter || '전체'));
  lastFocus = document.activeElement;
  modal.classList.add('open');
  document.body.classList.add('modal-open');
  modal.querySelector('.modal-close').focus();
}
function closeQuiz() {
  document.getElementById('quiz').classList.remove('open');
  document.body.classList.remove('modal-open');
  lastFocus?.focus();
}
// 팝업 키보드: Esc 닫기 · ← → 이전/다음 · 1~4 또는 A~D 로 답 고르기
addEventListener('keydown', e => {
  const modal = document.querySelector('.modal.open');
  if (!modal) return;
  if (e.key === 'Escape') return closeQuiz();
  // Tab 키 초점이 팝업 밖으로 나가지 않게 (처음 ↔ 끝을 돌게)
  if (e.key === 'Tab') {
    const f = [...modal.querySelectorAll('.modal-box button:not([disabled]), .modal-box a[href]')]
      .filter(el => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    return;
  }
  const idx = visibleIdx();
  const i = idx[slide];
  const answered = i !== undefined && state[i] !== undefined;
  if (e.key === 'ArrowRight' && answered) { e.preventDefault(); nextSlide(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); goSlide(slide - 1); }
  else if (i !== undefined && !answered) {
    const k = '1234'.indexOf(e.key) >= 0 ? '1234'.indexOf(e.key) : 'abcd'.indexOf(e.key.toLowerCase());
    if (k >= 0 && e.key.length === 1) { e.preventDefault(); answer(i, k); }
  }
});

/* ---------- 효과음 SFX (solar.html) ---------- */
// 소리 파일 없이 Web Audio로 직접 만든다: "슈우욱"(바람 소리) + "띠리링"(별빛 화음)
// 행성마다 음 높이가 다르다 — 태양에 가까운 수성이 가장 높고, 해왕성이 가장 낮다.
const SFX_BASE = { 수성: 988, 금성: 880, 지구: 784, 화성: 698, 목성: 523, 토성: 466, 천왕성: 392, 해왕성: 349 };
let audioCtx = null;
let sfxOn = localStorage.getItem('cosmos-sfx') !== 'off';

function playPlanetSfx(name, el) {
  // 빛이 퍼지는 연출 (소리를 꺼도 보임)
  // 누른 행성 공 + 팝업 머리의 행성 공이 함께 빛난다
  [el?.querySelector('.ball'), document.getElementById('quizBall')].forEach(ball => {
    if (!ball) return;
    ball.classList.remove('sfx-pulse'); void ball.offsetWidth; ball.classList.add('sfx-pulse');
  });
  if (!sfxOn) return;

  audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const ctx = audioCtx, t = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.value = 0.5;
  out.connect(ctx.destination);

  // 1) 슈우욱 — 흰 잡음을 대역 필터로 걸러, 낮은 소리에서 높은 소리로 휘감기게
  const len = Math.floor(ctx.sampleRate * 0.6);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource(); noise.buffer = buf;
  const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.Q.value = 6;
  band.frequency.setValueAtTime(300, t);
  band.frequency.exponentialRampToValueAtTime(3200, t + 0.45);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.0001, t);
  ng.gain.exponentialRampToValueAtTime(0.35, t + 0.12);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
  noise.connect(band).connect(ng).connect(out);
  noise.start(t); noise.stop(t + 0.6);

  // 2) 띠리링 — 도·솔·도(옥타브) 화음을 차례로, 잔향처럼 길게 사라지게
  const base = SFX_BASE[name] || 660;
  [1, 1.5, 2, 3].forEach((ratio, k) => {
    const start = t + 0.18 + k * 0.09;
    const osc = ctx.createOscillator();
    osc.type = k === 3 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(base * ratio, start);
    osc.detune.setValueAtTime((k % 2 ? 6 : -6), start);   // 살짝 어긋나게 → 반짝이는 느낌
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(k === 3 ? 0.08 : 0.18, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 1.1);
    osc.connect(g).connect(out);
    osc.start(start); osc.stop(start + 1.2);
  });
}

// 소리 켜기/끄기 버튼 (설정은 브라우저에 저장)
function toggleSfx() {
  sfxOn = !sfxOn;
  localStorage.setItem('cosmos-sfx', sfxOn ? 'on' : 'off');
  updateSfxButton();
}
function updateSfxButton() {
  const btn = document.getElementById('sfxToggle');
  if (!btn) return;
  btn.setAttribute('aria-pressed', sfxOn);
  btn.setAttribute('aria-label', sfxOn ? '소리 켬' : '소리 끔');
  // 작은 휴대폰에서는 글자(.sfx-text)를 숨기고 아이콘만 보인다
  btn.innerHTML = sfxOn ? '🔊<span class="sfx-text"> 소리 켬</span>' : '🔇<span class="sfx-text"> 소리 끔</span>';
}
updateSfxButton();

/* ---------- 3D 조절 바 높이 (solar3d.html) ---------- */
// 휴대폰에서 조절 바가 여러 줄로 꺾이면 높이가 달라진다.
// 그 높이를 CSS 변수(--s3-bar-h)로 알려 주어, 천체 목록·정보 창이 바와 겹치지 않게 한다.
const s3Bar = document.querySelector('.s3-bar');
if (s3Bar) {
  const setBarH = () => document.documentElement.style.setProperty('--s3-bar-h', s3Bar.offsetHeight + 'px');
  setBarH();
  new ResizeObserver(setBarH).observe(s3Bar);
}

/* ---------- 문제 불러오기 ---------- */
// 문제는 data/questions.csv(엑셀)에서 고치고, "문제 변환하기.bat"으로 data/questions.js 를 만든다.
// HTML에서 <script src="data/questions.js">로 먼저 읽어 두므로 더블클릭으로 열어도 동작한다.
// QUESTION_ROWS 한 줄 = [분야, 행성, 문제, 보기A, 보기B, 보기C, 보기D, 정답(A~D), 해설, 오답풀이A~D]
function loadQuestions() {
  const cards = document.getElementById('cards');
  if (typeof QUESTION_ROWS === 'undefined') {
    cards.innerHTML = '<div class="load-error">문제 파일(data/questions.js)을 찾지 못했습니다.<br>data 폴더가 함께 있는지, "문제 변환하기.bat"을 실행했는지 확인해 주세요.</div>';
    console.error('data/questions.js 가 없습니다.');
    return;
  }
  questions = QUESTION_ROWS.map((r, n) => {
    const [cat, planet, q, A, B, C, D, ans, e, wA = '', wB = '', wC = '', wD = ''] = r.map(c => String(c).trim());
    const a = 'ABCD'.indexOf(ans.toUpperCase());
    if (!cat || !q || a < 0) { console.warn(`questions.csv ${n + 2}번째 줄을 건너뜀 (분야·문제·정답 확인)`); return null; }
    return { cat, planet: planet || undefined, q, o: [A, B, C, D], a, e, w: [wA, wB, wC, wD] };
  }).filter(Boolean);
  renderFilters();
  renderCards();
}
loadQuestions();
