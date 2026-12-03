/* =========================================
   시험지 (exam.html)
   문제: data/exam.js 의 EXAM_ROWS (data/exam.csv 에서 변환)
   한 줄 = [분야, 문제, 보기1~5, 정답(1~5), 해설, 오답풀이1~5]
   ========================================= */
(function () {
  const $ = id => document.getElementById(id);
  const MARK = ['①', '②', '③', '④', '⑤'];
  const STORE = 'yerang-exam-v1';
  const SHORT_N = 25;
  const MIN_PER_Q = 1;                  // 타이머: 1문항에 1분
  const MAX_RUN = 3;                    // 같은 정답 번호는 3번까지만 연달아

  if (typeof EXAM_ROWS === 'undefined') {
    $('examStart').hidden = false;
    $('examStart').innerHTML = '<div class="load-error">시험 문제 파일(data/exam.js)을 찾지 못했습니다.<br>data 폴더가 함께 있는지, "문제 변환하기.bat"을 실행했는지 확인해 주세요.</div>';
    return;
  }

  // ---------- 문제 데이터 ----------
  const items = EXAM_ROWS.map(r => {
    const c = r.map(v => String(v).trim());
    return { cat: c[0], q: c[1], o: c.slice(2, 7), a: Number(c[7]) - 1, e: c[8], w: c.slice(9, 14) };
  }).filter(it => it.q && it.a >= 0 && it.a < 5);
  const CATS = [...new Set(items.map(it => it.cat))];
  const MODES = {
    full:  { name: '전체 시험', en: 'FULL TEST' },
    short: { name: '짧은 시험', en: 'SHORT TEST' },
    cat:   { name: '분야 시험', en: 'TOPIC TEST' }
  };
  const ALL = items.map((it, i) => i);
  const modeName = s => s.mode === 'cat' ? `${s.cat} 분야 시험` : MODES[s.mode].name;

  // ---------- 저장 (나눠 풀기·새로고침 대비) ----------
  let st = null;   // { mode, ids, answers, timer, startedAt, limitMs, submitted, usedMs, timeUp }
  const save = () => localStorage.setItem(STORE, JSON.stringify(st));
  try { st = JSON.parse(localStorage.getItem(STORE)); } catch (e) { st = null; }
  if (st && (!Array.isArray(st.ids) || st.ids.some(i => !items[i]))) st = null;   // 문제 파일이 바뀌었으면 새로

  // ---------- 무작위 뽑기 (짧은 시험 25문제, 내려받기 "무작위 N개"가 함께 씀) ----------
  // 분야는 고른 문제들의 비율대로, 정답 번호 ①~⑤는 같은 개수로, 같은 번호 4번 연속 없이
  function pickBalanced(n, pool) {
    const byCat = CATS.map(c => pool.filter(i => items[i].cat === c)).filter(l => l.length);
    const exact = byCat.map(l => l.length * n / pool.length);
    const quota = exact.map(Math.floor);
    exact.map((x, k) => ({ k, r: x - quota[k] + Math.random() * 1e-6 }))
      .sort((p, q) => q.r - p.r)
      .slice(0, n - quota.reduce((s, x) => s + x, 0))
      .forEach(({ k }) => quota[k]++);
    const per = n / 5;
    let best = null, bestErr = Infinity;
    for (let t = 0; t < 60000; t++) {
      const ids = byCat.flatMap((l, k) => shuffle(l.slice()).slice(0, quota[k])).sort((x, y) => x - y);
      const cnt = [0, 0, 0, 0, 0];
      ids.forEach(i => cnt[items[i].a]++);
      let err = cnt.reduce((s, c) => s + Math.abs(c - per), 0);
      if (longestRun(ids) > MAX_RUN) err += 1;
      if (err < bestErr) { best = ids; bestErr = err; }
      if (err < 1e-9) break;
    }
    return best;
  }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function longestRun(ids) {
    let run = 1, max = 1;
    for (let n = 1; n < ids.length; n++) {
      run = items[ids[n]].a === items[ids[n - 1]].a ? run + 1 : 1;
      max = Math.max(max, run);
    }
    return max;
  }

  // ---------- 화면 1: 시험 고르기 ----------
  $('examCats').innerHTML = CATS.map(c => {
    const n = items.filter(it => it.cat === c).length;
    return `<div class="exam-cat"><b>${c}</b><span>${n}문항</span></div>`;
  }).join('');

  $('catPicks').innerHTML = CATS.map(c => {
    const n = items.filter(it => it.cat === c).length;
    return `<button type="button" class="cat-pick" data-cat="${c}">${c}<small>${n}문항</small></button>`;
  }).join('');

  function startExam(mode, cat) {
    if (st && !st.submitted && Object.keys(st.answers).length
        && !confirm(`풀던 시험(${modeName(st)})의 답이 지워져요. 새 시험을 시작할까요?`)) return;
    const ids = mode === 'short' ? pickBalanced(SHORT_N, ALL)
      : mode === 'cat' ? ALL.filter(i => items[i].cat === cat) : ALL.slice();
    st = {
      mode, cat, ids, answers: {}, timer: $('useTimer').checked, startedAt: Date.now(),
      limitMs: ids.length * MIN_PER_Q * 60000, submitted: false, usedMs: 0, timeUp: false
    };
    save();
    if (location.search) history.replaceState(null, '', location.pathname);   // ?cat= 은 한 번만
    showPaper();
    scrollTo({ top: 0 });
  }
  document.querySelectorAll('button.exam-mode').forEach(btn => btn.addEventListener('click', () => startExam(btn.dataset.mode)));
  $('catPicks').addEventListener('click', e => {
    const b = e.target.closest('.cat-pick');
    if (b) startExam('cat', b.dataset.cat);
  });
  $('resumeBtn').addEventListener('click', () => { showPaper(); scrollTo({ top: 0 }); });

  function showStart() {
    stopTimer();
    $('examPaper').hidden = true;
    $('examStart').hidden = false;
    const resume = st && !st.submitted;
    $('examResume').hidden = !resume;
    if (resume) $('resumeName').textContent = `${modeName(st)} · ${Object.keys(st.answers).length} / ${st.ids.length} 답함`;
  }

  // ---------- 화면 2: 시험지 ----------
  function showPaper() {
    $('examStart').hidden = true;
    $('examPaper').hidden = false;
    $('examModeName').textContent = `${modeName(st)} · ${st.ids.length}문항`;
    $('examModeEn').textContent = MODES[st.mode].en;
    renderList();
    renderOmr();
    renderResult();
    if (st.timer && !st.submitted) startTimer(); else stopTimer();
  }

  function renderList() {
    let lastCat = null;
    $('examList').innerHTML = st.ids.map((id, n) => {
      const it = items[id];
      const head = it.cat !== lastCat ? `<li class="exam-sec" aria-hidden="true">${it.cat}</li>` : '';
      lastCat = it.cat;
      return head + `<li class="exam-q" id="q${n + 1}" data-n="${n}">
        <div class="exam-q-head"><span class="exam-num">${n + 1}</span><p class="exam-text">${it.q}</p></div>
        <div class="exam-opts" role="group" aria-label="${n + 1}번 보기">
          ${it.o.map((o, k) => `<button type="button" class="exam-opt" data-k="${k}"><span class="exam-mark">${MARK[k]}</span><span>${o}</span></button>`).join('')}
        </div>
        <div class="exam-feedback"></div>
      </li>`;
    }).join('');
    st.ids.forEach((id, n) => paintQuestion(n));
  }

  // 문제 하나의 상태(고른 답, 채점 결과)를 화면에 칠한다
  function paintQuestion(n) {
    const li = $('q' + (n + 1));
    const it = items[st.ids[n]];
    const pick = st.answers[n];
    li.querySelectorAll('.exam-opt').forEach(b => {
      const k = Number(b.dataset.k);
      b.classList.toggle('picked', pick === k);
      b.setAttribute('aria-pressed', pick === k);
      b.disabled = st.submitted;
      b.classList.toggle('is-correct', st.submitted && k === it.a);
      b.classList.toggle('is-wrong', st.submitted && pick === k && k !== it.a);
    });
    li.classList.toggle('answered', pick !== undefined);
    li.classList.toggle('ok', st.submitted && pick === it.a);
    li.classList.toggle('bad', st.submitted && pick !== it.a);
    const fb = li.querySelector('.exam-feedback');
    if (!st.submitted) { fb.innerHTML = ''; return; }
    const ans = `<div class="fb-row fb-ok"><span class="fb-tag">정답</span><span><b>${MARK[it.a]} ${it.o[it.a]}</b><em>${it.e}</em></span></div>`;
    const mine = pick === undefined
      ? '<div class="fb-row fb-none"><span class="fb-tag">내 답</span><span><b>고르지 않았어요.</b></span></div>'
      : pick === it.a ? ''
      : `<div class="fb-row fb-bad"><span class="fb-tag">내 답</span><span><b>${MARK[pick]} ${it.o[pick]}</b><em>${it.w[pick] || '이 보기는 정답이 아니에요.'}</em></span></div>`;
    fb.innerHTML = (pick === it.a ? '<div class="fb-title ok">✅ 맞았어요!</div>' : '<div class="fb-title bad">❌ 틀렸어요</div>') + mine + ans;
  }

  // 보기 누르기 (같은 보기를 다시 누르면 선택 취소)
  $('examList').addEventListener('click', e => {
    const b = e.target.closest('.exam-opt');
    if (!b || st.submitted) return;
    const n = Number(b.closest('.exam-q').dataset.n);
    const k = Number(b.dataset.k);
    if (st.answers[n] === k) delete st.answers[n]; else st.answers[n] = k;
    save();
    paintQuestion(n);
    renderOmr();
  });

  // ---------- 답안표(OMR) ----------
  function renderOmr() {
    const total = st.ids.length;
    const done = Object.keys(st.answers).length;
    $('omrCount').textContent = st.submitted ? `${score()} / ${total} 맞음` : `${done} / ${total} 답함`;
    $('omrGrid').innerHTML = st.ids.map((id, n) => {
      const pick = st.answers[n];
      const cls = st.submitted ? (pick === items[id].a ? 'ok' : 'bad') : (pick !== undefined ? 'done' : '');
      return `<button type="button" class="omr-cell ${cls}" data-go="${n + 1}" aria-label="${n + 1}번${pick !== undefined ? ' ' + MARK[pick] : ' 안 풂'}">
        <span>${n + 1}</span><b>${pick !== undefined ? MARK[pick] : '·'}</b></button>`;
    }).join('');
    $('examSubmit').hidden = st.submitted;
  }
  $('omrGrid').addEventListener('click', e => {
    const c = e.target.closest('[data-go]');
    if (!c) return;
    const li = $('q' + c.dataset.go);
    if (li.hidden) toggleWrongOnly(false);
    li.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setOmrOpen(false);
  });
  function setOmrOpen(open) {
    $('omr').classList.toggle('open', open);
    $('omrToggle').setAttribute('aria-expanded', open);
  }
  $('omrToggle').addEventListener('click', () => setOmrOpen(!$('omr').classList.contains('open')));

  // ---------- 제출 · 채점 ----------
  const score = () => st.ids.filter((id, n) => st.answers[n] === items[id].a).length;

  $('examSubmit').addEventListener('click', () => {
    const left = st.ids.length - Object.keys(st.answers).length;
    if (left && !confirm(`아직 안 푼 문제가 ${left}개 있어요. 그래도 제출할까요?`)) return;
    submit(false);
  });
  function submit(timeUp) {
    st.submitted = true;
    st.timeUp = timeUp;
    st.usedMs = Math.min(Date.now() - st.startedAt, st.timer ? st.limitMs : Infinity);
    save();
    stopTimer();
    setOmrOpen(false);
    st.ids.forEach((id, n) => paintQuestion(n));
    renderOmr();
    renderResult();
    $('examResult').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderResult() {
    const box = $('examResult');
    if (!st.submitted) { box.innerHTML = ''; return; }
    const total = st.ids.length, s = score();
    const pct = Math.round(s / total * 100);
    const msg = pct === 100 ? '완벽해요! 우주 박사님 🚀'
      : pct >= 80 ? '아주 잘했어요! 틀린 문제의 해설만 확인해 봐요.'
      : pct >= 60 ? '잘했어요! 틀린 문제를 다시 보며 실력을 다져요.'
      : '괜찮아요. 해설을 읽고 한 번 더 도전해 봐요!';
    const byCat = CATS.map(c => {
      const ns = st.ids.map((id, n) => n).filter(n => items[st.ids[n]].cat === c);
      return { c, all: ns.length, ok: ns.filter(n => st.answers[n] === items[st.ids[n]].a).length };
    }).filter(x => x.all);
    const wrong = total - s;
    box.innerHTML = `<div class="exam-result">
      ${st.timeUp ? '<div class="exam-timeup">⏰ 시험 시간이 끝나 자동으로 제출했어요.</div>' : ''}
      <div class="exam-score">
        <div class="eyebrow">RESULT</div>
        <div class="result-score"><b>${s}</b> / ${total}</div>
        <p>${total === 100 ? `${s}점` : `100점 만점으로 바꾸면 ${pct}점`} · 걸린 시간 ${fmt(st.usedMs)}</p>
        <p class="exam-msg">${msg}</p>
      </div>
      <div class="exam-catscore">
        ${byCat.map(x => `<div class="cs-row"><span>${x.c}</span><i><em style="width:${x.ok / x.all * 100}%"></em></i><b>${x.ok} / ${x.all}</b></div>`).join('')}
      </div>
      <div class="exam-result-btns">
        ${wrong ? `<button class="btn btn-primary" type="button" id="wrongOnly" aria-pressed="false">틀린 문제만 보기 (${wrong})</button>` : ''}
        <button class="btn btn-ghost" type="button" id="retrySame">같은 문제 다시 풀기</button>
        <button class="btn btn-ghost" type="button" id="newExam">새 시험 보기</button>
      </div>
    </div>`;
    $('wrongOnly')?.addEventListener('click', () => toggleWrongOnly());
    $('retrySame').addEventListener('click', () => {
      st.answers = {}; st.submitted = false; st.timeUp = false; st.startedAt = Date.now(); st.usedMs = 0;
      save(); toggleWrongOnly(false); showPaper(); scrollTo({ top: 0, behavior: 'smooth' });
    });
    $('newExam').addEventListener('click', () => { localStorage.removeItem(STORE); st = null; showStart(); scrollTo({ top: 0 }); });
  }

  // 틀린 문제만 보기 ↔ 전체 보기
  function toggleWrongOnly(force) {
    const btn = $('wrongOnly');
    const on = force !== undefined ? force : btn?.getAttribute('aria-pressed') !== 'true';
    document.querySelectorAll('.exam-q').forEach(li => { li.hidden = on && !li.classList.contains('bad'); });
    document.querySelectorAll('.exam-sec').forEach(sec => {
      let el = sec.nextElementSibling, any = false;
      while (el && !el.classList.contains('exam-sec')) { if (!el.hidden) any = true; el = el.nextElementSibling; }
      sec.hidden = on && !any;
    });
    if (btn) {
      btn.setAttribute('aria-pressed', on);
      btn.textContent = on ? '모든 문제 보기' : `틀린 문제만 보기 (${st.ids.length - score()})`;
    }
  }

  // 처음으로 (풀던 답은 지움)
  $('examQuit').addEventListener('click', () => {
    if (!st.submitted && Object.keys(st.answers).length && !confirm('처음 화면으로 가면 지금까지 고른 답이 지워져요. 갈까요?')) return;
    localStorage.removeItem(STORE); st = null;
    showStart(); scrollTo({ top: 0 });
  });

  // ---------- 타이머 ----------
  let tick = null;
  const fmt = ms => {
    const t = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
    return (h ? `${h}시간 ` : '') + `${m}분 ${String(s).padStart(2, '0')}초`;
  };
  function startTimer() {
    stopTimer();
    const el = $('omrTimer');
    el.hidden = false;
    const step = () => {
      const left = st.limitMs - (Date.now() - st.startedAt);
      const sec = Math.max(0, Math.ceil(left / 1000));
      el.innerHTML = '⏱ <span class="t-label">남은 시간 </span>' + `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      el.setAttribute('aria-label', '남은 시간 ' + fmt(left));
      el.classList.toggle('warn', left <= 5 * 60000);
      if (left <= 0) submit(true);
    };
    step();
    if (!st.submitted) tick = setInterval(step, 1000);
  }
  function stopTimer() {
    clearInterval(tick); tick = null;
    $('omrTimer').hidden = true;
  }

  // ---------- 시험지·정답지 받기 (MD · PDF · 워드 · 한글) ----------
  // 시험지와 정답지는 늘 같은 문제 묶음. 무작위로 뽑은 묶음은 기억해 두었다가 다시 쓴다.
  const DL_STORE = 'yerang-exam-dl-v1';
  let dl = { kind: 'paper', range: 'all', cats: CATS.slice(), count: 'all', fmt: 'pdf', ids: null, key: '' };
  try { Object.assign(dl, JSON.parse(localStorage.getItem(DL_STORE)) || {}); } catch (e) { /* 처음 */ }
  dl.cats = dl.cats.filter(c => CATS.includes(c));
  const saveDl = () => localStorage.setItem(DL_STORE, JSON.stringify(dl));
  const dlg = $('dlDialog');
  const radio = name => dlg.querySelector(`input[name="${name}"]:checked`)?.value;
  const setRadio = (name, v) => { const r = dlg.querySelector(`input[name="${name}"][value="${v}"]`); if (r) r.checked = true; };

  $('dlCats').innerHTML = CATS.map(c => {
    const n = items.filter(it => it.cat === c).length;
    return `<label><input type="checkbox" value="${c}"><span>${c} <small>${n}</small></span></label>`;
  }).join('');

  const dlPool = () => ALL.filter(i => dl.cats.includes(items[i].cat));
  // 지금 고른 범위의 문제 번호 목록 (force: 무작위 새로 뽑기)
  function dlIds(force) {
    if (dl.range === 'current' && st) return st.ids;
    if (dl.range !== 'custom') return ALL;
    const pool = dlPool();
    if (dl.count === 'all' || pool.length <= dl.count) return pool;
    const key = dl.cats.join(',') + '|' + dl.count;
    const valid = Array.isArray(dl.ids) && dl.ids.length === dl.count && dl.ids.every(i => items[i] && dl.cats.includes(items[i].cat));
    if (force || dl.key !== key || !valid) { dl.ids = pickBalanced(dl.count, pool); dl.key = key; saveDl(); }
    return dl.ids;
  }

  function dlRender(force) {
    dl.kind = radio('dlKind') || dl.kind;
    dl.range = radio('dlRange') || dl.range;
    dl.fmt = radio('dlFmt') || dl.fmt;
    dl.cats = [...$('dlCats').querySelectorAll('input:checked')].map(x => x.value);
    const pool = dlPool();
    // 문항 수 고르기: 고른 분야 전부, 또는 5의 배수만큼 무작위
    const sel = $('dlCount');
    const prev = dl.count;
    sel.innerHTML = `<option value="all">고른 분야 전부 (${pool.length}문항)</option>`
      + Array.from({ length: Math.floor((pool.length - 1) / 5) }, (_, i) => (i + 1) * 5)
        .map(n => `<option value="${n}">무작위 ${n}문항</option>`).join('');
    dl.count = prev !== 'all' && prev < pool.length && prev % 5 === 0 ? prev : 'all';
    sel.value = String(dl.count);
    $('dlCustom').hidden = dl.range !== 'custom';
    $('dlTitle').textContent = { paper: '시험지 받기', key: '정답지 받기', both: '시험지 + 정답지 받기' }[dl.kind];

    if (dl.range === 'custom' && !pool.length) {
      $('dlSum').innerHTML = '<span class="dl-warn">분야를 하나 이상 골라 주세요.</span>';
      $('dlGo').disabled = true;
      saveDl();
      return;
    }
    const ids = dlIds(force);
    const cnt = [0, 0, 0, 0, 0];
    ids.forEach(i => cnt[items[i].a]++);
    const random = dl.range === 'custom' && dl.count !== 'all';
    $('dlSum').innerHTML = `<div><b>시험지 번호 ${ExamExport.codeOf(ids)}</b> · ${ids.length}문항
        <span class="dl-dist">정답 번호 ${cnt.map((c, k) => MARK[k] + c).join(' ')}</span></div>
      <small>시험지와 정답지에 같은 번호가 찍혀요. 번호가 같으면 문제도 똑같아요.</small>
      ${random ? '<button class="btn btn-ghost" type="button" id="dlRedraw">🎲 새로 뽑기</button>' : ''}`;
    $('dlGo').disabled = false;
    saveDl();
  }

  function openDl(kind) {
    dl.kind = kind;
    const inExam = !$('examPaper').hidden && st;
    $('dlCurrentWrap').hidden = !st;
    if (st) $('dlCurrentN').textContent = `${st.ids.length}문항`;
    if (inExam) dl.range = 'current';
    else if (dl.range === 'current') dl.range = 'all';
    setRadio('dlKind', dl.kind); setRadio('dlRange', dl.range); setRadio('dlFmt', dl.fmt);
    $('dlCats').querySelectorAll('input').forEach(x => { x.checked = dl.cats.includes(x.value); });
    $('dlMsg').textContent = '';
    dlRender(false);
    dlg.showModal();
  }
  document.querySelectorAll('[data-dl]').forEach(b => b.addEventListener('click', () => openDl(b.dataset.dl)));
  dlg.addEventListener('change', e => {
    if (e.target.id === 'dlCount') dl.count = e.target.value === 'all' ? 'all' : Number(e.target.value);
    $('dlMsg').textContent = '';
    dlRender(false);
  });
  dlg.addEventListener('click', e => {
    if (e.target.id === 'dlRedraw') dlRender(true);
    if (e.target === dlg) dlg.close();          // 창 바깥(어두운 곳)을 누르면 닫힘
  });

  $('dlGo').addEventListener('click', async () => {
    const go = $('dlGo'), msg = $('dlMsg');
    go.disabled = true;
    msg.className = 'dl-msg';
    msg.textContent = dl.fmt === 'pdf' ? 'PDF를 만드는 중이에요… (처음에는 글꼴을 읽느라 몇 초 걸려요)' : '파일을 만드는 중이에요…';
    try {
      const name = await ExamExport.download(dl.fmt, items, dlIds(false), dl.kind, { minPerQ: MIN_PER_Q });
      msg.className = 'dl-msg ok';
      msg.textContent = `✅ "${name}" 파일을 내려받았어요.`;
    } catch (err) {
      msg.className = 'dl-msg bad';
      msg.textContent = '파일을 만들지 못했어요. vendor 폴더와 js 폴더가 함께 있는지 확인해 주세요.';
      console.error(err);
    }
    go.disabled = false;
  });

  // ---------- 시작 ----------
  // 주제 페이지의 "이 분야 시험 보기" → exam.html?cat=블랙홀
  const wantCat = new URLSearchParams(location.search).get('cat');
  if (wantCat && CATS.includes(wantCat)) {
    showStart();
    const b = $('catPicks').querySelector(`[data-cat="${wantCat}"]`);
    b.classList.add('wanted');
    $('catMode').classList.add('wanted');
    requestAnimationFrame(() => { $('catMode').scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true }); });
  } else if (st) {
    showPaper();
    // 창을 닫아 둔 사이 시간이 끝났으면 바로 제출
    if (st.timer && !st.submitted && Date.now() - st.startedAt >= st.limitMs) submit(true);
  } else {
    showStart();
  }
  window.__exam = { pickBalanced, items, get state() { return st; }, get dl() { return dl; } };   // 점검용
})();
