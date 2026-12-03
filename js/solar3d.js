/* =========================================
   예랑 우주과학 탐구실 · 태양계 3D (solar3d.html)
   Three.js 0.147 (vendor 폴더, 일반 script) — 더블클릭으로 열림
   행성 데이터·문제 팝업·효과음은 main.js의
   planets / openQuiz / playPlanetSfx / ballStyle 을 그대로 쓴다.
   ========================================= */
(() => {   // 이 파일의 이름들이 main.js 와 겹치지 않도록 한 덩어리로 감쌈
'use strict';

// Three.js 0.147 (vendor/three/) — 더블클릭(file://)으로 열어도 되는 일반 script 버전
if (typeof THREE === 'undefined') {
  window.s3Fail?.('3D 프로그램 파일(vendor/three)을 찾지 못했어요.<br>폴더를 통째로 받았는지 확인해 주세요.');
  return;
}
THREE.ColorManagement.legacyMode = false;   // 색 코드(#fff1dd 등)를 화면 색 그대로 해석


/* ---------- 설정값 ----------
   크기(r)·거리(dist): 한눈에 보이게 줄인 값 (실제 비율 아님)
   공전 주기(days)·자전축 기울기(tilt, °): 실제 값
   spin: 자전 빠르기 (보기용) */
const CONFIG = {
  수성:   { dist: 18,  r: 0.9, days: 87.97,  tilt: 0.03,  spin: 0.08 },
  금성:   { dist: 25,  r: 1.5, days: 224.7,  tilt: 177.4, spin: 0.05 },
  지구:   { dist: 33,  r: 1.6, days: 365.26, tilt: 23.4,  spin: 0.5 },
  화성:   { dist: 42,  r: 1.1, days: 686.98, tilt: 25.2,  spin: 0.48 },
  목성:   { dist: 62,  r: 4.2, days: 4332.6, tilt: 3.1,   spin: 1.1 },
  토성:   { dist: 82,  r: 3.6, days: 10759,  tilt: 26.7,  spin: 1.0 },
  천왕성: { dist: 100, r: 2.4, days: 30687,  tilt: 97.8,  spin: 0.7 },
  해왕성: { dist: 116, r: 2.3, days: 60190,  tilt: 28.3,  spin: 0.75 }
};
const SUN_R = 6;
const MOON = { dist: 2.9, r: 0.42, days: 27.32 };                 // 달 (지구 둘레)
const BELT = { inner: 48, outer: 55, days: 1680, count: 2600 };   // 소행성대 (화성과 목성 사이, 평균 약 4.6년)
// 태양 정보 (planets 목록에는 없으므로 여기서)
const SUN_INFO = {
  name: '태양', en: 'SUN', c1: '#ffe9a8', c2: '#ff8a1e',
  facts: [['분류', '항성 (G형 주계열성)'], ['지름', '약 1,392,000 km'], ['표면 온도', '약 5,500 °C'],
          ['나이', '약 46억 년'], ['질량', '태양계 전체의 약 99.86%']],
  desc: '스스로 빛을 내는 별. 중심에서 수소가 헬륨으로 바뀌는 핵융합으로 에너지를 만듭니다.'
};
const SPEEDS = [1, 10, 100];                                       // 일/초
const HOME_POS = new THREE.Vector3(0, 60, 98);
const HOME_TARGET = new THREE.Vector3(0, 0, 0);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FLY_SEC = reduceMotion ? 0.5 : 1.2;

/* ---------- DOM ---------- */
const $ = id => document.getElementById(id);
const host = $('scene3d');
const statusEl = $('s3Status');
const infoPanel = $('infoPanel');

function init() {
  /* ---------- 렌더러 · 장면 · 카메라 ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.appendChild(renderer.domElement);

  const labelRenderer = new THREE.CSS2DRenderer();
  labelRenderer.domElement.className = 's3-labels';
  host.appendChild(labelRenderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 4000);
  // 세로로 긴 화면(휴대폰)에서는 더 뒤로 물러나 해왕성까지 다 보이게
  const homePos = () => HOME_POS.clone().multiplyScalar(Math.min(3, Math.max(1, 1.5 / camera.aspect)));

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 3;
  controls.maxDistance = 650;
  controls.target.copy(HOME_TARGET);

  // 밝기 1을 넘는 빛(태양)을 담을 수 있는 버퍼 → 블룸 → 마지막에 톤 매핑(ACES)·sRGB 변환
  const composer = new THREE.EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
  composer.addPass(new THREE.RenderPass(scene, camera));
  composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.5, 1.0)); // 세기, 번짐 반경, 문턱(태양만 번지게)
  composer.addPass(new THREE.ShaderPass(OUTPUT_SHADER));

  /* ---------- 우주: 별 · 성운 · 소행성대 ---------- */
  const starField = makeStars(6000);
  scene.add(starField);
  scene.add(makeNebula());
  const belt = makeBelt();
  scene.add(belt);

  /* ---------- 태양 ---------- */
  const sunGroup = new THREE.Object3D();
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(SUN_R, 64, 32),
    new THREE.MeshBasicMaterial({ map: tex(paintSun()), color: new THREE.Color(1.45, 1.25, 1.05) })
  );
  sunGroup.add(sun);
  const corona = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex(glowCanvas('255,150,60')), blending: THREE.AdditiveBlending,
    transparent: true, opacity: 0.5, depthWrite: false
  }));
  corona.scale.setScalar(SUN_R * 6);
  sunGroup.add(corona);
  scene.add(sunGroup);
  scene.add(new THREE.PointLight(0xfff1dd, 1.0, 0, 0));   // 거리와 상관없이 비춤 (줄인 비율이라)
  scene.add(new THREE.AmbientLight(0x8090c0, 0.025));      // 밤쪽이 완전히 사라지지 않게 아주 약하게

  /* ---------- 천체 공통: 이름표 · 클릭 영역 ---------- */
  function makeLabel(text, y, parent) {
    const el = document.createElement('button');
    el.className = 's3-label';
    el.type = 'button';
    el.textContent = text;
    el.setAttribute('aria-label', `${text} 보기`);
    const label = new THREE.CSS2DObject(el);
    label.position.set(0, y, 0);
    parent.add(label);
    return el;
  }
  function makeHit(r, parent) {   // 작은 행성도 누르기 쉽게 실제보다 넓은 보이지 않는 공
    const hit = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8), new THREE.MeshBasicMaterial({ visible: false }));
    parent.add(hit);
    return hit;
  }

  const sunBody = {
    p: SUN_INFO, isSun: true, holder: sunGroup, mesh: sun, viewR: SUN_R, orbit: null,
    hit: makeHit(SUN_R * 1.05, sunGroup), el: makeLabel('태양', SUN_R + 2, sunGroup)
  };

  /* ---------- 행성 ---------- */
  const PAINTERS = { 수성: paintMercury, 금성: paintVenus, 지구: paintEarth, 화성: paintMars,
                     목성: paintJupiter, 토성: paintSaturn, 천왕성: paintUranus, 해왕성: paintNeptune };
  let moonPivot = null;
  const planetBodies = planets.map((p, i) => {
    const c = CONFIG[p.name];
    const holder = new THREE.Object3D();               // 공전 위치
    const tilt = new THREE.Object3D();                 // 자전축 기울기 (실제 값)
    tilt.rotation.z = THREE.MathUtils.degToRad(c.tilt);
    holder.add(tilt);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(c.r, 64, 32),
      new THREE.MeshStandardMaterial({ map: tex(PAINTERS[p.name]()), roughness: 0.95, metalness: 0 })
    );
    tilt.add(mesh);

    let clouds = null;
    if (p.name === '지구') {
      clouds = new THREE.Mesh(
        new THREE.SphereGeometry(c.r * 1.02, 64, 32),
        new THREE.MeshStandardMaterial({ map: tex(paintClouds()), transparent: true, depthWrite: false, roughness: 1 })
      );
      tilt.add(clouds);
      // 달: 지구 둘레를 실제 주기(27.3일)로 돈다
      moonPivot = new THREE.Object3D();
      const moon = new THREE.Mesh(new THREE.SphereGeometry(MOON.r, 32, 16),
        new THREE.MeshStandardMaterial({ map: tex(paintMoon()), roughness: 1 }));
      moon.position.set(MOON.dist, 0, 0);
      moonPivot.add(moon);
      holder.add(moonPivot);
    }
    let viewR = c.r;
    if (p.name === '토성') { tilt.add(makeRing(c.r * 1.25, c.r * 2.3)); viewR = c.r * 2.3; }
    if (p.name === '지구') viewR = MOON.dist;

    // 궤도선
    const pts = [];
    for (let k = 0; k <= 256; k++) {
      const a = k / 256 * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * c.dist, 0, -Math.sin(a) * c.dist));
    }
    const orbit = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0xc8d0ff, transparent: true, opacity: 0.16, depthWrite: false }));
    scene.add(orbit);
    scene.add(holder);

    return {
      p, c, holder, mesh, clouds, orbit, viewR,
      hit: makeHit(Math.max(c.r * 1.6, c.r + 1.6), holder),
      el: makeLabel(p.name, (p.name === '토성' ? viewR * 0.6 : c.r) + 1.5, holder),
      angle0: i * 2.399                                   // 황금각으로 흩어 놓기 (일렬로 서지 않게)
    };
  });
  const bodies = [sunBody, ...planetBodies];
  for (const b of bodies) {
    b.hit.userData.body = b;
    b.el.addEventListener('click', () => select(b));
    b.el.addEventListener('pointerenter', () => setHover(b));
    b.el.addEventListener('pointerleave', () => setHover(null));
  }
  const hitMeshes = bodies.map(b => b.hit);

  /* ---------- 왼쪽 천체 목록 ---------- */
  const list = $('bodyList');
  list.innerHTML = bodies.map((b, i) =>
    `<button class="s3-body" type="button" data-i="${i}"><span class="ball" style="${ballStyle(b.p, 16)}"></span>${b.p.name}</button>`
  ).join('');
  const listBtns = [...list.children];
  listBtns.forEach((btn, i) => btn.addEventListener('click', () => select(bodies[i])));

  /* ---------- 상태 ---------- */
  let daysPerSec = reduceMotion ? 1 : 10;
  let paused = false;
  let simDays = 0;                      // 지난 날 수 (실제 공전 주기 기준)
  let hovered = null, selected = null;
  let fly = null;                       // 카메라 비행 중
  let follow = null;                    // 따라가는 천체
  const lastPos = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  function placeBodies() {
    for (const b of planetBodies) {
      const a = b.angle0 + (simDays / b.c.days) * Math.PI * 2;
      b.holder.position.set(Math.cos(a) * b.c.dist, 0, -Math.sin(a) * b.c.dist);
    }
    if (moonPivot) moonPivot.rotation.y = (simDays / MOON.days) * Math.PI * 2;
    belt.rotation.y = (simDays / BELT.days) * Math.PI * 2;
  }
  placeBodies();

  /* ---------- 선택 · 카메라 비행 ---------- */
  function setActive(body) {   // 목록에서 지금 보는 천체 표시 (전체 보기 = 태양)
    listBtns.forEach((btn, i) => btn.setAttribute('aria-pressed', bodies[i] === body));
  }

  function select(body) {
    if (selected && selected !== body) highlight(selected, false);
    selected = body;
    highlight(body, true);
    setActive(body);

    // 행성은 낮쪽(태양 쪽)이 보이도록 태양 방향 + 지금 카메라 방향을 섞고, 조금 위에서 내려다보도록
    const pos = body.holder.position;
    const dir = tmp.copy(camera.position).sub(pos).normalize();
    if (!body.isSun) dir.multiplyScalar(0.35).add(pos.clone().negate().normalize().multiplyScalar(0.65));
    dir.y = Math.max(dir.y, 0.28);
    dir.normalize();
    const offset = dir.clone().multiplyScalar(body.viewR * (body.isSun ? 4.5 : 4.2) + 3);
    follow = null;
    startFly(() => body.holder.position.clone().add(offset), () => body.holder.position, () => {
      follow = body;
      lastPos.copy(body.holder.position);
    });

    showInfo(body);
    playPlanetSfx(body.p.name, infoPanel);
  }

  function resetView() {
    if (selected) highlight(selected, false);
    selected = null; follow = null;
    setActive(sunBody);
    hideInfo();
    startFly(homePos, () => HOME_TARGET);
  }

  function startFly(getCam, getTarget, onDone) {
    fly = { t: 0, fromPos: camera.position.clone(), fromTarget: controls.target.clone(), getCam, getTarget, onDone };
    controls.enabled = false;
  }

  function stepFly(dt) {
    fly.t += dt;
    const k = Math.min(1, fly.t / FLY_SEC);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;   // 부드럽게 출발·도착
    camera.position.lerpVectors(fly.fromPos, fly.getCam(), e);
    controls.target.lerpVectors(fly.fromTarget, fly.getTarget(), e);
    if (k >= 1) {
      const done = fly.onDone;
      fly = null;
      controls.enabled = true;
      done?.();
    }
  }

  function highlight(body, on) {
    body.el.classList.toggle('selected', on);
    if (body.orbit) body.orbit.material.opacity = on ? 0.45 : 0.16;
  }

  function setHover(body) {
    if (hovered === body) return;
    hovered?.el.classList.remove('hover');
    hovered = body;
    hovered?.el.classList.add('hover');
    renderer.domElement.style.cursor = body ? 'pointer' : '';
  }

  /* ---------- 정보 창 ---------- */
  function showInfo(body) {
    const p = body.p;
    $('infoBall').setAttribute('style', ballStyle(p, 44));
    $('infoEn').textContent = p.en;
    $('infoName').textContent = p.name;
    $('infoType').textContent = body.isSun ? '항성' : `${p.type} 행성`;
    const facts = body.isSun ? p.facts
      : [['태양과의 거리', p.au], ['지름', p.dia], ['공전 주기', p.year], ['자전 주기', p.day], ['위성', p.moons]];
    $('infoFacts').innerHTML = facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    $('infoDesc').textContent = p.desc;
    $('infoQuiz').textContent = body.isSun ? '태양계 문제 풀기' : `${p.name} 문제 풀기`;
    infoPanel.hidden = false;
  }
  function hideInfo() { infoPanel.hidden = true; }

  $('infoQuiz').addEventListener('click', () => {
    if (!selected) return;
    selected.isSun ? openQuiz() : openQuiz(selected.p.name);
  });
  $('infoClose').addEventListener('click', hideInfo);

  /* ---------- 마우스: 끌기와 클릭 구분 ---------- */
  const ray = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  let mouseMoved = false, down = null, lastMove = null;

  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    return ray.intersectObjects(hitMeshes, false)[0]?.object.userData.body || null;
  }
  renderer.domElement.addEventListener('pointerdown', ev => { down = { x: ev.clientX, y: ev.clientY }; });
  renderer.domElement.addEventListener('pointerup', ev => {
    if (!down) return;
    const moved = Math.hypot(ev.clientX - down.x, ev.clientY - down.y);
    down = null;
    if (moved > 5) return;                       // 끌어서 돌린 것 → 선택 아님
    const body = pick(ev);
    if (body) select(body);
  });
  renderer.domElement.addEventListener('pointermove', ev => { lastMove = ev; mouseMoved = true; });
  renderer.domElement.addEventListener('pointerleave', () => { lastMove = null; setHover(null); });

  /* ---------- 키보드: Esc = 전체 보기 (문제 팝업이 열려 있으면 팝업만 닫힘) ---------- */
  // capture 단계로 받아서, main.js가 팝업을 닫기 "전"의 상태를 본다
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || document.querySelector('.modal.open')) return;
    if (selected || !infoPanel.hidden) resetView();
  }, true);

  /* ---------- 아래 조절 바 ---------- */
  const pauseBtn = $('pauseBtn');
  const speedBtns = [...document.querySelectorAll('[data-speed]')];
  function setSpeed(v) {
    daysPerSec = v;
    speedBtns.forEach(b => b.setAttribute('aria-pressed', +b.dataset.speed === v));
    if (paused) setPaused(false);
  }
  function setPaused(v) {
    paused = v;
    pauseBtn.setAttribute('aria-pressed', v);
    pauseBtn.textContent = v ? '▶' : '⏸';
    pauseBtn.setAttribute('aria-label', v ? '다시 움직이기' : '일시정지');
  }
  speedBtns.forEach(b => b.addEventListener('click', () => setSpeed(+b.dataset.speed)));
  pauseBtn.addEventListener('click', () => setPaused(!paused));
  $('showOrbits').addEventListener('change', e => planetBodies.forEach(b => (b.orbit.visible = e.target.checked)));
  $('showLabels').addEventListener('change', e => labelRenderer.domElement.classList.toggle('off', !e.target.checked));
  $('resetView').addEventListener('click', resetView);
  setSpeed(SPEEDS.includes(daysPerSec) ? daysPerSec : 10);
  setActive(sunBody);

  // 경과 시간: "경과 5년 231일"
  const elapsedEl = $('elapsed');
  let shownDay = -1;
  function showElapsed() {
    const d = Math.floor(simDays);
    if (d === shownDay) return;
    shownDay = d;
    elapsedEl.textContent = `경과 ${Math.floor(d / 365.25)}년 ${Math.floor(d % 365.25)}일`;
  }

  /* ---------- 크기 맞춤 ---------- */
  function fit() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setPixelRatio(Math.min(devicePixelRatio, 2));
    composer.setSize(w, h);
    labelRenderer.setSize(w, h);
  }
  new ResizeObserver(fit).observe(host);
  fit();
  camera.position.copy(homePos());

  /* ---------- 매 프레임 ---------- */
  // setAnimationLoop은 탭이 안 보이면 저절로 멈춘다 (dt를 0.1초로 잘라 돌아왔을 때 튀지 않게)
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1);
    if (!paused) {
      simDays += dt * daysPerSec;
      for (const b of planetBodies) {
        b.mesh.rotation.y += dt * b.c.spin;
        if (b.clouds) b.clouds.rotation.y += dt * b.c.spin * 1.15;
      }
      sun.rotation.y += dt * 0.03;
    }
    placeBodies();
    showElapsed();
    starField.material.uniforms.uTime.value += dt;

    if (fly) stepFly(dt);
    else if (follow) {
      // 천체가 움직인 만큼 카메라도 같이 옮긴다 → 돌려 보기·확대는 그대로 가능
      const pos = follow.holder.position;
      camera.position.add(tmp.copy(pos).sub(lastPos));
      controls.target.copy(pos);
      lastPos.copy(pos);
    }
    controls.update();

    if (mouseMoved && lastMove && !fly) {
      mouseMoved = false;
      if (!down) setHover(pick(lastMove));
    }

    composer.render();
    labelRenderer.render(scene, camera);
  });

  /* ---------- 준비 완료 ---------- */
  window.__solar3dReady = true;
  statusEl.classList.add('done');
  setTimeout(() => (statusEl.hidden = true), 700);
}

/* ---------- 소행성대: 화성과 목성 사이의 작은 암석 점들 ---------- */
function makeBelt() {
  const n = BELT.count, pos = new Float32Array(n * 3), rand = rng(53);
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2;
    const r = BELT.inner + (BELT.outer - BELT.inner) * (0.5 + (rand() - 0.5) * (0.6 + rand() * 0.4));
    pos.set([Math.cos(a) * r, (rand() - 0.5) * 1.6, -Math.sin(a) * r], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  const c = dot.getContext('2d');
  const grd = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.6)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = grd; c.fillRect(0, 0, 32, 32);
  return new THREE.Points(g, new THREE.PointsMaterial({
    size: 0.38, map: tex(dot), color: 0xd9c7a8, transparent: true, opacity: 0.85, depthWrite: false
  }));
}

/* =========================================
   만드는 도구들
   ========================================= */

// 캔버스 → 텍스처
function tex(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  return t;
}

/* ---------- 별: 수천 개의 점, 크기·밝기 제각각, 천천히 반짝 ---------- */
function makeStars(n) {
  const pos = new Float32Array(n * 3), size = new Float32Array(n), phase = new Float32Array(n), tint = new Float32Array(n * 3);
  const rand = rng(7);
  for (let i = 0; i < n; i++) {
    const u = rand() * 2 - 1, th = rand() * Math.PI * 2, rad = 900 + rand() * 600;
    const s = Math.sqrt(1 - u * u);
    pos.set([Math.cos(th) * s * rad, u * rad, Math.sin(th) * s * rad], i * 3);
    const big = rand() < 0.04;
    size[i] = big ? 2.4 + rand() * 1.6 : 0.8 + rand() * 1.4;
    phase[i] = rand();
    const warm = rand();   // 푸른 별 · 흰 별 · 노란 별
    tint.set(warm < 0.25 ? [0.75, 0.82, 1] : warm > 0.88 ? [1, 0.9, 0.75] : [0.92, 0.94, 1], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  g.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPR: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `
      attribute float size; attribute float phase; attribute vec3 tint;
      uniform float uTime; uniform float uPR;
      varying vec3 vTint; varying float vAlpha;
      void main() {
        vTint = tint;
        vAlpha = 0.45 + 0.4 * sin(uTime * (0.3 + phase * 0.6) + phase * 6.2832);
        gl_PointSize = size * uPR;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vTint; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vTint * 0.85, a * vAlpha);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  return new THREE.Points(g, m);
}

/* ---------- 성운: 아주 옅은 보라·파랑 (스타일.md 성운 색감) ---------- */
function makeNebula() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512);
  g.filter = 'blur(30px)';
  [[230, 190, 260, 130, '80,60,180', 0.55], [700, 330, 300, 120, '40,90,200', 0.45],
   [480, 260, 200, 70, '120,80,200', 0.3], [880, 150, 180, 90, '60,70,170', 0.3]].forEach(([x, y, rx, ry, col, a]) => {
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    grd.addColorStop(0, `rgba(${col},${a})`);
    grd.addColorStop(1, `rgba(${col},0)`);
    g.save(); g.translate(x, y); g.scale(rx, ry);
    g.fillStyle = grd; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill();
    g.restore();
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24),
    new THREE.MeshBasicMaterial({ map: tex(c), side: THREE.BackSide, depthWrite: false, color: new THREE.Color(0.55, 0.55, 0.55) }));
  mesh.rotation.z = 0.4;
  return mesh;
}

/* ---------- 둥근 빛 (태양 코로나) ---------- */
function glowCanvas(rgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, `rgba(${rgb},0.9)`);
  grd.addColorStop(0.25, `rgba(${rgb},0.35)`);
  grd.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  return c;
}

/* ---------- 토성 고리: 반투명 띠 ---------- */
function makeRing(inner, outer) {
  const geo = new THREE.RingGeometry(inner, outer, 160, 1);
  const p = geo.attributes.position, uv = geo.attributes.uv, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {          // u = 안쪽(0) → 바깥(1)
    v.fromBufferAttribute(p, i);
    uv.setXY(i, (v.length() - inner) / (outer - inner), 0.5);
  }
  const c = document.createElement('canvas');
  c.width = 512; c.height = 4;
  const g = c.getContext('2d');
  const rand = rng(29);
  for (let x = 0; x < 512; x++) {
    const t = x / 512;
    let a = 0.25 + rand() * 0.25 + 0.3 * Math.sin(t * 40) * Math.sin(t * 7);
    if (t > 0.62 && t < 0.67) a = 0.04;        // 카시니 간극
    if (t < 0.06 || t > 0.97) a *= 0.3;
    const l = 200 + Math.round(rand() * 40);
    g.fillStyle = `rgba(${l},${l - 20},${l - 60},${Math.max(0, Math.min(0.85, a))})`;
    g.fillRect(x, 0, 1, 4);
  }
  const ring = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    map: tex(c), transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 1
  }));
  ring.rotation.x = -Math.PI / 2;
  return ring;
}

/* ---------- 행성 겉모습: 이미지 없이 코드로 그림 ---------- */
function rng(seed) {   // 늘 같은 무늬가 나오도록 씨앗이 있는 난수
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 좌우가 이어지는 값 잡음 (구에 감아도 이음매가 없게)
function makeNoise(seed) {
  const N = 256, R = rng(seed), grid = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) grid[i] = R();
  const at = (x, y) => grid[(((y % N) + N) % N) * N + (((x % N) + N) % N)];
  const noise = (x, y, period) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % period) + period) % period, x1 = (x0 + 1) % period;
    const a = at(x0, yi), b = at(x1, yi), c = at(x0, yi + 1), d = at(x1, yi + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  // u, v: 0~1 · base: 가로 칸 수 · oct: 겹 수
  return (u, v, base, oct) => {
    let sum = 0, amp = 0.5, norm = 0, f = base;
    for (let o = 0; o < oct; o++) {
      sum += amp * noise(u * f, v * f / 2, f);
      norm += amp; amp *= 0.5; f *= 2;
    }
    return sum / norm;
  };
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = t => Math.max(0, Math.min(1, t));
const smooth = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

function paint(fn, w = 512, h = 256, after) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const img = g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const col = fn(x / w, y / h), i = (y * w + x) * 4;
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = col[3] ?? 255;
    }
  }
  g.putImageData(img, 0, 0);
  after?.(g, w, h);
  return c;
}
// 가로 줄무늬 (목성형)
function bands(v, turb, cols, f1, f2) {
  const t = v + turb;
  let c = mix(cols[0], cols[1], 0.5 + 0.5 * Math.sin(t * f1));
  return mix(c, cols[2], 0.35 * (0.5 + 0.5 * Math.sin(t * f2 + 1.3)));
}

function paintSun() {   // 쌀알 무늬(대류) + 어두운 얼룩
  const n = makeNoise(1), m = makeNoise(11);
  return paint((u, v) => {
    const c = mix([214, 72, 12], [255, 196, 92], smooth(0.25, 0.8, n(u, v, 24, 3)));
    return mix(c, [150, 40, 6], 0.45 * smooth(0.6, 0.8, m(u, v, 5, 3)));
  }, 512, 256);
}
function paintMoon() {
  const n = makeNoise(12);
  return paint((u, v) => { const g = 110 + 90 * n(u, v, 6, 5); return [g, g, g * 0.98]; }, 256, 128);
}
function paintMercury() {
  const n = makeNoise(2);
  return paint((u, v) => { const g = 95 + 90 * n(u, v, 6, 5); return [g, g * 0.97, g * 0.93]; }, 512, 256, (g, w, h) => {
    const R = rng(21);
    for (let i = 0; i < 90; i++) {              // 운석 구덩이
      const x = R() * w, y = h * (0.15 + R() * 0.7), r = 2 + R() * R() * 14;
      g.fillStyle = 'rgba(40,38,36,0.35)'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(220,215,205,0.25)'; g.lineWidth = 1; g.beginPath(); g.arc(x - 0.6, y - 0.6, r, Math.PI, Math.PI * 1.8); g.stroke();
    }
  });
}
function paintVenus() {
  const n = makeNoise(3);
  return paint((u, v) => {
    const c = bands(v, 0.12 * n(u, v, 4, 4), [[238, 212, 158], [196, 156, 96], [250, 232, 190]], 18, 47);
    return mix(c, [255, 245, 215], 0.25 * n(u, v, 8, 3));
  });
}
function paintEarth() {
  const n = makeNoise(4), m = makeNoise(41);
  return paint((u, v) => {
    const lat = Math.abs(v - 0.5) * 2, h = n(u, v, 3, 6);
    if (lat > 0.88 + 0.05 * m(u, v, 8, 2)) return [236, 242, 248];                       // 극지방 얼음
    if (h < 0.53) return mix([10, 36, 92], [28, 84, 160], smooth(0.3, 0.53, h));          // 바다
    const dry = smooth(0.2, 0.6, 1 - lat) * smooth(0.55, 0.75, m(u, v, 5, 3));             // 적도 근처 사막
    return mix(mix([46, 104, 46], [104, 128, 64], smooth(0.53, 0.7, h)), [176, 150, 98], dry);
  });
}
function paintClouds() {
  const n = makeNoise(5);
  return paint((u, v) => { const c = n(u, v, 5, 5); return [255, 255, 255, 235 * smooth(0.52, 0.78, c)]; });
}
function paintMars() {
  const n = makeNoise(6), m = makeNoise(61);
  return paint((u, v) => {
    const lat = Math.abs(v - 0.5) * 2;
    if (lat > 0.9) return [240, 232, 225];
    const c = mix([200, 102, 58], [150, 62, 34], n(u, v, 4, 5));
    return mix(c, [92, 44, 30], 0.5 * smooth(0.55, 0.75, m(u, v, 3, 4)));                // 어두운 지형
  });
}
function paintJupiter() {
  const n = makeNoise(7);
  return paint((u, v) => {
    let c = bands(v, 0.035 * n(u, v, 6, 4), [[236, 214, 184], [176, 126, 86], [250, 238, 220]], 42, 97);
    const dx = (u - 0.3) / 0.075, dy = (v - 0.64) / 0.035, e = dx * dx + dy * dy;            // 대적점
    if (e < 1) c = mix(c, [196, 96, 62], 0.85 * (1 - e));
    return c;
  });
}
function paintSaturn() {
  const n = makeNoise(8);
  return paint((u, v) => bands(v, 0.02 * n(u, v, 6, 3), [[240, 224, 178], [200, 170, 110], [252, 240, 205]], 36, 80));
}
function paintUranus() {
  const n = makeNoise(9);
  return paint((u, v) => mix([176, 228, 232], [140, 206, 214], 0.3 * (0.5 + 0.5 * Math.sin((v + 0.01 * n(u, v, 4, 2)) * 30))));
}
function paintNeptune() {
  const n = makeNoise(10);
  return paint((u, v) => {
    let c = bands(v, 0.03 * n(u, v, 5, 3), [[70, 110, 225], [38, 64, 170], [110, 150, 240]], 26, 60);
    const dx = (u - 0.62) / 0.06, dy = (v - 0.6) / 0.03, e = dx * dx + dy * dy;              // 대흑점
    if (e < 1) c = mix(c, [22, 32, 96], 0.8 * (1 - e));
    return c;
  });
}

/* ---------- 마지막 화면 처리: ACES 톤 매핑 + sRGB (0.147에는 OutputPass가 없어 직접 만듦) ---------- */
const OUTPUT_SHADER = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    vec3 RRTAndODTFit(vec3 v) {
      vec3 a = v * (v + 0.0245786) - 0.000090537;
      vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
      return a / b;
    }
    vec3 aces(vec3 c) {
      const mat3 inM = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
      const mat3 outM = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
      c = outM * RRTAndODTFit(inM * (c / 0.6));
      return clamp(c, 0.0, 1.0);
    }
    vec3 toSRGB(vec3 c) {
      return mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
    }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      gl_FragColor = vec4(toSRGB(aces(c.rgb)), 1.0);
    }`
};

/* ---------- 시작 (도구 함수가 모두 정의된 뒤에) ---------- */
try {
  init();
} catch (err) {
  console.error('3D 초기화 실패:', err);
  window.s3Fail?.('이 브라우저에서는 3D 화면(WebGL)을 표시할 수 없어요.<br>다른 브라우저로 열어 보세요.');
}
})();
