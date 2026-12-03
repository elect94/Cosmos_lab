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
    short: { name: '짧은 시험', en: 'SHORT TEST' }
  };

  // ---------- 저장 (나눠 풀기·새로고침 대비) ----------
  let st = null;   // { mode, ids, answers, timer, startedAt, limitMs, submitted, usedMs, timeUp }
  const save = () => localStorage.setItem(STORE, JSON.stringify(st));
  try { st = JSON.parse(localStorage.getItem(STORE)); } catch (e) { st = null; }
  if (st && (!Array.isArray(st.ids) || st.ids.some(i => !items[i]))) st = null;   // 문제 파일이 바뀌었으면 새로

  // ---------- 짧은 시험: 25문제 뽑기 ----------
  // 분야는 전체 비율대로, 정답 번호 ①~⑤는 5개씩, 같은 번호 4번 연속 없이
  function pickShort() {
    const byCat = CATS.map(c => items.map((it, i) => i).filter(i => items[i].cat === c));
    const exact = byCat.map(l => l.length * SHORT_N / items.length);
    const quota = exact.map(Math.floor);
    exact.map((x, k) => ({ k, r: x - quota[k] + Math.random() * 1e-6 }))
      .sort((p, q) => q.r - p.r)
      .slice(0, SHORT_N - quota.reduce((s, x) => s + x, 0))
      .forEach(({ k }) => quota[k]++);
    const per = SHORT_N / 5;
    let best = null, bestErr = Infinity;
    for (let t = 0; t < 60000; t++) {
      const ids = byCat.flatMap((l, k) => shuffle(l.slice()).slice(0, quota[k])).sort((x, y) => x - y);
      const cnt = [0, 0, 0, 0, 0];
      ids.forEach(i => cnt[items[i].a]++);
      let err = cnt.reduce((s, c) => s + Math.abs(c - per), 0);
      if (longestRun(ids) > MAX_RUN) err += 1;
      if (err < bestErr) { best = ids; bestErr = err; }
      if (err === 0) break;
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

  document.querySelectorAll('.exam-mode').forEach(btn => btn.addEventListener('click', () => {
    const mode = btn.dataset.mode;
    const ids = mode === 'short' ? pickShort() : items.map((it, i) => i);
    st = {
      mode, ids, answers: {}, timer: $('useTimer').checked, startedAt: Date.now(),
      limitMs: ids.length * MIN_PER_Q * 60000, submitted: false, usedMs: 0, timeUp: false
    };
    save();
    showPaper();
    scrollTo({ top: 0 });
  }));

  function showStart() {
    stopTimer();
    $('examPaper').hidden = true;
    $('examStart').hidden = false;
  }

  // ---------- 화면 2: 시험지 ----------
  function showPaper() {
    $('examStart').hidden = true;
    $('examPaper').hidden = false;
    $('examModeName').textContent = `${MODES[st.mode].name} · ${st.ids.length}문항`;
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

  // ---------- 인쇄: 시험지 / 정답지 ----------
  let printing = false;
  function buildPrint(kind, ids) {
    const mode = ids.length === items.length ? '전체 시험' : '짧은 시험';
    const head = `<div class="pr-head">
      <div><b>예랑 우주과학 탐구실 · 우주과학 ${kind === 'key' ? '정답지' : '시험지'}</b>
      <span>${mode} ${ids.length}문항 · 5지선다 · 중학교 과학 수준${kind === 'paper' ? ` · 시험 시간 ${ids.length * MIN_PER_Q}분` : ''}</span></div>
      ${kind === 'paper' ? '<div class="pr-name">이름 ____________ &nbsp; 날짜 ________ &nbsp; 점수 ______</div>' : ''}
    </div>`;
    let body;
    if (kind === 'paper') {
      let lastCat = null;
      body = '<ol class="pr-list">' + ids.map((id, n) => {
        const it = items[id];
        const sec = it.cat !== lastCat ? `<li class="pr-sec">[${it.cat}]</li>` : '';
        lastCat = it.cat;
        return sec + `<li class="pr-q"><p><b>${n + 1}.</b> ${it.q}</p>
          <ol class="pr-opts">${it.o.map((o, k) => `<li>${MARK[k]} ${o}</li>`).join('')}</ol></li>`;
      }).join('') + '</ol>';
    } else {
      body = '<table class="pr-key"><tbody>' + chunk(ids.map((id, n) => `<td><span>${n + 1}</span><b>${MARK[items[id].a]}</b></td>`), 10)
        .map(row => `<tr>${row.join('')}</tr>`).join('') + '</tbody></table>'
        + '<h3 class="pr-sub">해설</h3><ol class="pr-expl">' + ids.map((id, n) => {
          const it = items[id];
          return `<li><b>${n + 1}. ${MARK[it.a]} ${it.o[it.a]}</b> — ${it.e}</li>`;
        }).join('') + '</ol>';
    }
    $('printArea').innerHTML = head + body;
  }
  const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

  document.querySelectorAll('[data-print]').forEach(btn => btn.addEventListener('click', () => {
    const ids = btn.hasAttribute('data-print-full') || !st ? items.map((it, i) => i) : st.ids;
    buildPrint(btn.dataset.print, ids);
    printing = true;
    document.body.classList.add('printing');
    print();
  }));
  // 브라우저 메뉴(Ctrl+P)로 인쇄해도 시험지가 나오게
  addEventListener('beforeprint', () => {
    if (printing) return;
    buildPrint('paper', st ? st.ids : items.map((it, i) => i));
    document.body.classList.add('printing');
  });
  addEventListener('afterprint', () => { printing = false; document.body.classList.remove('printing'); });

  // ---------- 시작 ----------
  if (st) {
    showPaper();
    // 창을 닫아 둔 사이 시간이 끝났으면 바로 제출
    if (st.timer && !st.submitted && Date.now() - st.startedAt >= st.limitMs) submit(true);
  } else {
    showStart();
  }
  window.__exam = { pickShort, items, get state() { return st; } };   // 점검용
})();
