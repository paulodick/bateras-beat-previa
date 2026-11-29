/* Passo 1: corpo em 3D — banco, pad, braços e mãos, com ajustes e retorno de certo ou errado */
window.BBCorpo = (function () {
const $ = id => document.getElementById(id);
const S = {seat: 52, padH: 69, padX: 45, mode: 'sentado', tense: false, play: true};
const IDEAL = {seat: 52, padH: 69, padX: 45};

function start() {
  const fig = $('c-fig'), cv = $('c-cv');
  if (!window.THREE || !THREE.OrbitControls) { fig.insertAdjacentHTML('beforeend', '<p class="err">Não foi possível carregar a cena 3D.</p>'); return; }
  const V3 = THREE.Vector3, D = Math.PI / 180;
  const R = new THREE.WebGLRenderer({canvas: cv, antialias: true});
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  function radTex(stops, size) {
    const c = document.createElement('canvas'); c.width = c.height = size || 128;
    const h = c.width / 2, x = c.getContext('2d'), g = x.createRadialGradient(h, h, 0, h, h, h);
    stops.forEach(s => g.addColorStop(s[0], s[1])); x.fillStyle = g; x.fillRect(0, 0, c.width, c.width);
    return new THREE.CanvasTexture(c);
  }
  scene.background = radTex([[0, '#3d1417'], [.55, '#1a0e0f'], [1, '#0d0b0c']], 512);
  const cam = new THREE.PerspectiveCamera(32, 1, 5, 2000);
  const ctl = new THREE.OrbitControls(cam, cv);
  ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.minDistance = 60; ctl.maxDistance = 420; ctl.enablePan = false;
  scene.add(new THREE.AmbientLight(0xfff1e0, .5));
  const key = new THREE.DirectionalLight(0xffffff, .8);
  key.position.set(120, 260, -80); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0006; key.shadow.normalBias = .4;
  Object.assign(key.shadow.camera, {left: -150, right: 150, top: 150, bottom: -150, near: 20, far: 600});
  scene.add(key); key.target.position.set(20, 40, 0); scene.add(key.target);

  const GT = new THREE.DataTexture(new Uint8Array([105, 105, 105, 180, 180, 180, 235, 235, 235]), 3, 1, THREE.RGBFormat);
  GT.minFilter = GT.magFilter = THREE.NearestFilter; GT.generateMipmaps = false; GT.needsUpdate = true;
  const toon = c => new THREE.MeshToonMaterial({color: c, gradientMap: GT});
  const outline = w => new THREE.ShaderMaterial({uniforms: {c: {value: new THREE.Color(0x2a170c)}, w: {value: w}},
    vertexShader: 'uniform float w;void main(){vec3 p=position+normal*w;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}',
    fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.0);}', side: THREE.BackSide});
  const OL = outline(.45), OLt = outline(.25);
  function mk(geo, m, ol, parent) { const me = new THREE.Mesh(geo, m); me.castShadow = true; me.receiveShadow = true; if (ol) me.add(new THREE.Mesh(geo, ol)); if (parent) parent.add(me); return me; }
  function ellip(sx, sy, sz) {
    const g = new THREE.SphereGeometry(1, 32, 22), p = g.attributes.position, n = g.attributes.normal, v = new V3(), q = new V3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz); q.set(v.x / sx, v.y / sy, v.z / sz).normalize(); n.setXYZ(i, q.x, q.y, q.z); }
    return g;
  }
  const skin = toon(0xe8ae84), shirt = toon(0xc1110e), pants = toon(0x2f2a2c), shoe = toon(0x151213), dark = toon(0x2c2c31), stickM = toon(0xe9c68a), padFace = toon(0x5a5b62);
  const OK = new THREE.Color(0x3ad07a), BAD = new THREE.Color(0xff4d5e), WARN = new THREE.Color(0xffb020);

  /* um membro: tubo entre dois pontos, com articulações redondas */
  function Limb(r0, r1, mat) {
    const g = new THREE.Group(); scene.add(g);
    const geo = new THREE.CylinderGeometry(r1, r0, 1, 22, 1, false); geo.translate(0, .5, 0);
    const tube = mk(geo, mat, OL, g);
    const j0 = mk(new THREE.SphereGeometry(r0, 22, 16), mat, OL, scene), j1 = mk(new THREE.SphereGeometry(r1, 22, 16), mat, OL, scene);
    const up = new V3(0, 1, 0);
    return {mat, set(a, b) { const d = b.clone().sub(a), L = d.length(); g.position.copy(a); g.quaternion.setFromUnitVectors(up, d.normalize()); tube.scale.set(1, L, 1); j0.position.copy(a); j1.position.copy(b); },
      tint(m) { tube.material = m; j0.material = m; j1.material = m; }};
  }
  const hl = {ok: toon(0x3ad07a), bad: toon(0xff4d5e), warn: toon(0xffb020)};

  /* banco */
  const throne = new THREE.Group(); scene.add(throne);
  const seatTop = mk(new THREE.CylinderGeometry(17, 16, 8, 40), dark, OL, throne);
  const post = mk(new THREE.CylinderGeometry(1.8, 1.8, 1, 14), toon(0x6b6b70), OLt, throne);
  for (let i = 0; i < 3; i++) { const lg = new THREE.Group(); lg.rotation.y = i * 2.094 + .5; throne.add(lg); const l = mk(new THREE.CylinderGeometry(1.3, 1.3, 30, 10), toon(0x6b6b70), OLt, lg); l.rotation.z = 1.15; l.position.set(13, 6, 0); }
  /* pad */
  const padG = new THREE.Group(); scene.add(padG);
  mk(new THREE.CylinderGeometry(15, 15.5, 3.4, 48), dark, OL, padG);
  const face = mk(new THREE.CylinderGeometry(13.5, 13.5, .5, 48), padFace, null, padG); face.position.y = 1.8;
  const padPost = mk(new THREE.CylinderGeometry(1.3, 1.3, 1, 12), toon(0x6b6b70), OLt, scene);
  const padLegs = new THREE.Group(); scene.add(padLegs);
  for (let i = 0; i < 3; i++) { const lg = new THREE.Group(); lg.rotation.y = i * 2.094; padLegs.add(lg); const l = mk(new THREE.CylinderGeometry(1, 1, 26, 10), toon(0x6b6b70), OLt, lg); l.rotation.z = 1.2; l.position.set(11, 5, 0); }
  /* chão */
  const spot = new THREE.Mesh(new THREE.CircleGeometry(170, 64), new THREE.MeshBasicMaterial({map: radTex([[0, 'rgba(140,40,45,.5)'], [.6, 'rgba(70,25,28,.2)'], [1, 'rgba(0,0,0,0)']], 256), transparent: true, depthWrite: false}));
  spot.rotation.x = -Math.PI / 2; spot.position.set(20, .05, 0); scene.add(spot);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.ShadowMaterial({opacity: .35})); catcher.rotation.x = -Math.PI / 2; catcher.position.y = .1; catcher.receiveShadow = true; scene.add(catcher);

  /* boneco */
  const pelvis = mk(ellip(12, 9, 16), pants, OL, scene);
  const chest = mk(ellip(12, 17, 19), shirt, OL, scene);
  const belly = Limb(12.5, 13, shirt);
  const neck = Limb(5, 5, skin);
  const head = mk(new THREE.SphereGeometry(10.5, 28, 20), skin, OL, scene);
  const legs = [1, -1].map(s => ({s, thigh: Limb(8.2, 6.4, pants), shin: Limb(6, 4.6, pants), foot: mk(ellip(12, 4.5, 5.5), shoe, OL, scene)}));
  const arms = [1, -1].map(s => ({s, up: Limb(5.2, 4.3, shirt), fore: Limb(4.1, 3.3, skin), hand: mk(ellip(5, 3.6, 4.2), skin, OL, scene),
    stick: (() => { const g = new THREE.Group(); scene.add(g); const geo = new THREE.CylinderGeometry(.5, .85, 40, 14); geo.translate(0, 7, 0); mk(geo, stickM, OLt, g); const bead = mk(ellip(.7, 1.1, .7), toon(0xe2b673), OLt, g); bead.position.y = 27.2; return g; })()}));

  const ik = (a, b, L1, L2, pole) => {
    const d = b.clone().sub(a); let len = d.length(); const dir = d.clone().normalize();
    len = Math.min(len, L1 + L2 - .01); len = Math.max(len, Math.abs(L1 - L2) + .01);
    const x = (L1 * L1 - L2 * L2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
    const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    return {mid: a.clone().add(dir.clone().multiplyScalar(x)).add(p.multiplyScalar(h)), end: a.clone().add(dir.multiplyScalar(len))};
  };

  let M = {};
  function pose(time) {
    const seat = S.seat, padY = S.padH, padX = S.padX;
    throne.position.set(0, 0, 0); seatTop.position.y = seat - 4; post.scale.y = seat - 12; post.position.y = (seat - 12) / 2 + 4;
    padG.position.set(padX, padY - 1.7, 0); padPost.scale.y = padY - 6; padPost.position.set(padX, (padY - 6) / 2, 0); padLegs.position.set(padX, 0, 0);
    const lean = (S.tense ? 2 : 8) * D, P = new V3(2, seat + 9, 0);
    pelvis.position.copy(P);
    const up = new V3(Math.sin(lean), Math.cos(lean), 0);
    const N = P.clone().add(up.clone().multiplyScalar(48));
    const C = P.clone().add(up.clone().multiplyScalar(33)); chest.position.copy(C); chest.rotation.z = -lean;
    belly.set(P.clone().add(up.clone().multiplyScalar(6)), P.clone().add(up.clone().multiplyScalar(22)));
    const H = N.clone().add(up.clone().multiplyScalar(14)); neck.set(N, H.clone().add(up.clone().multiplyScalar(-6))); head.position.copy(H);
    const navel = P.y + 16;
    /* pernas */
    let thighAng = 0;
    legs.forEach(l => {
      const hip = new V3(P.x, P.y - 1, 9 * l.s), ank = new V3(P.x + 44, 9, 13 * l.s);
      const r = ik(hip, ank, 44, 45, new V3(.3, 1, 0));
      l.thigh.set(hip, r.mid); l.shin.set(r.mid, r.end);
      l.foot.position.set(r.end.x + 6, Math.max(4.5, r.end.y - 4.5), r.end.z);
      thighAng = Math.atan2(r.mid.y - hip.y, r.mid.x - hip.x) / D;
    });
    /* braços e baquetas */
    const raise = S.tense ? 6 : 0, beat = 1;
    const met = {};
    arms.forEach((a, i) => {
      const sh = N.clone().add(new V3(-1, -4 + raise, 18 * a.s));
      const grip = new V3(padX - 21, padY + 8, 9 * a.s);
      const pole = S.tense ? new V3(-.1, -.3, 1.2 * a.s) : new V3(-.35, -1, .18 * a.s);
      const r = ik(sh, grip, 29, 27, pole);
      a.up.set(sh, r.mid); a.fore.set(r.mid, r.end);
      const tip = new V3(padX + 1, padY + 1.5, 3.5 * a.s), dir = tip.clone().sub(r.end).normalize();
      const ph = S.play ? ((time / beat + (i === 0 ? 0 : .5)) % 1) : .25;
      const lift = S.play ? (ph < .5 ? 32 * Math.sin(Math.PI * ph * 2) * .5 + 0 : 0) : 22;
      const axis = new V3().crossVectors(dir, new V3(0, 1, 0)).normalize();
      const d2 = dir.clone().applyAxisAngle(axis, Math.max(0, lift) * D);
      a.stick.position.copy(r.end); a.stick.quaternion.setFromUnitVectors(new V3(0, 1, 0), d2);
      a.hand.position.copy(r.end); a.hand.quaternion.setFromUnitVectors(new V3(1, 0, 0), d2);
      const uv = r.mid.clone().sub(sh), fv = r.end.clone().sub(r.mid);
      met.upAng = Math.acos(Math.max(-1, Math.min(1, -uv.y / uv.length()))) / D;
      met.foreAng = Math.atan2(fv.y, Math.hypot(fv.x, fv.z)) / D;
      met.flare = Math.abs(r.mid.z) - Math.abs(sh.z);
      met.elbowFwd = r.mid.x - sh.x;
    });
    M = {thighAng, padRel: padY - navel, ...met};
  }

  /* avaliação de cada vista */
  function judge() {
    const out = [];
    const t = M.thighAng;
    out.seat = t > 2 ? ['bad', 'Banco baixo: os joelhos ficam acima do quadril e travam as pernas.'] : t < -16 ? ['bad', 'Banco alto: os pés perdem apoio e as costas se curvam.'] : ['ok', 'Altura certa: coxas paralelas ao chão ou levemente para baixo.'];
    const pr = M.padRel;
    out.padH = pr > -1 ? ['bad', 'Pad alto: os ombros sobem para alcançar.'] : pr < -18 ? ['bad', 'Pad baixo: você se curva para a frente.'] : ['ok', 'Altura certa: pouco abaixo do umbigo.'];
    out.padX = M.elbowFwd > 6 ? ['bad', 'Pad longe: o braço estica e perde o rebote.'] : M.elbowFwd < -11 ? ['bad', 'Pad perto: os cotovelos vão para trás do corpo.'] : ['ok', 'Distância certa: cotovelos ao lado do corpo.'];
    out.arms = S.tense || M.flare > 10 || M.upAng > 38 ? ['bad', 'Tenso: ombros levantados e cotovelos abertos cansam e travam o golpe.'] : ['ok', 'Braços soltos: ombros baixos e cotovelos caídos ao lado do corpo.'];
    return out;
  }
  function paint(j) {
    const setL = (limbs, st) => limbs.forEach(l => l.tint(st ? hl[st] : l.mat));
    const thighs = legs.map(l => l.thigh), fores = arms.map(a => a.fore), ups = arms.map(a => a.up);
    setL(thighs, null); setL(fores, null); setL(ups, null);
    if (S.mode === 'sentado') setL(thighs, j.seat[0]);
    if (S.mode === 'pad') setL(fores, j.padH[0] === 'bad' || j.padX[0] === 'bad' ? 'bad' : 'ok');
    if (S.mode === 'bracos') setL(ups, j.arms[0]);
  }
  function report(j) {
    const L = [];
    const f = v => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v));
    if (S.mode === 'sentado') L.push([j.seat[0], 'Coxas: ' + f(M.thighAng) + '°', j.seat[1]]);
    if (S.mode === 'pad') { L.push([j.padH[0], 'Pad ' + Math.abs(Math.round(M.padRel)) + ' cm ' + (M.padRel < 0 ? 'abaixo' : 'acima') + ' do umbigo', j.padH[1]]); L.push([j.padX[0], 'Antebraço: ' + f(M.foreAng) + '° com o pad', j.padX[1]]); }
    if (S.mode === 'bracos') L.push([j.arms[0], 'Braço: ' + Math.round(M.upAng) + '° da vertical', j.arms[1]]);
    if (S.mode === 'maos') L.push(['ok', 'Baquetas em V', 'As pontas tocam perto do centro, uma ao lado da outra. Uma mão de cada vez: D, E, D, E.']);
    const box = $('c-fb'); box.innerHTML = '';
    L.forEach(([st, a, b]) => { const d = document.createElement('div'); d.className = 'fb ' + st; const s = document.createElement('b'); s.textContent = a; const p = document.createElement('span'); p.textContent = b; d.append(s, p); box.appendChild(d); });
  }

  const VIEWS = {sentado: {pos: [20, 95, -330], tgt: [20, 62, 0]}, pad: {pos: [210, 150, -200], tgt: [25, 70, 0]}, bracos: {pos: [260, 130, 0], tgt: [15, 90, 0]}, maos: {pos: [150, 190, -95], tgt: [30, 78, 0]}};
  let anim = null;
  function goView(k, instant) {
    const v = VIEWS[k], to = new V3(...v.pos), tt = new V3(...v.tgt);
    if (instant) { cam.position.copy(to); ctl.target.copy(tt); ctl.update(); } else anim = {f: cam.position.clone(), t: to, ff: ctl.target.clone(), tt, u: 0};
  }
  const TXT = {
    sentado: ['Sentado', 'Banco na altura em que as coxas ficam paralelas ao chão ou levemente inclinadas para baixo. Pés inteiros no chão e costas retas, sem endurecer. Mexa na altura e veja a coxa mudar de cor.'],
    pad: ['O pad', 'Pouco abaixo da altura do umbigo e perto o bastante para os cotovelos ficarem ao lado do corpo. O antebraço fica quase paralelo ao pad.'],
    bracos: ['Braços', 'Ombros soltos e cotovelos caídos ao lado do corpo. Compare com a postura tensa: ombro levantado e cotovelo aberto cansam e roubam o rebote.'],
    maos: ['Mãos', 'As baquetas formam um V e tocam perto do centro. O ponto de apoio fica a um terço da ponta de trás; veja a mão de perto no visualizador acima.']
  };
  function setMode(m) {
    S.mode = m;
    document.querySelectorAll('#c-tabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === m)));
    $('c-title').textContent = TXT[m][0]; $('c-text').textContent = TXT[m][1];
    document.querySelectorAll('[data-for]').forEach(e => { e.hidden = !e.dataset.for.split(' ').includes(m); });
    if (m !== 'bracos' && S.tense) { S.tense = false; syncTense(); }
    goView(m);
  }
  function syncTense() { document.querySelectorAll('input[name=c-tense]').forEach(r => { r.checked = (r.value === 'tenso') === S.tense; }); }
  function bindRange(id, key, unit) {
    const r = $(id), o = $(id + 'O');
    const show = () => { o.textContent = S[key] + ' ' + unit; };
    r.value = S[key]; show();
    r.addEventListener('input', () => { S[key] = +r.value; show(); });
    return () => { r.value = S[key]; show(); };
  }
  const resets = [bindRange('c-seat', 'seat', 'cm'), bindRange('c-padH', 'padH', 'cm'), bindRange('c-padX', 'padX', 'cm')];
  $('c-reset').addEventListener('click', () => { Object.assign(S, IDEAL); resets.forEach(f => f()); });
  document.querySelectorAll('input[name=c-tense]').forEach(r => r.addEventListener('change', () => { if (r.checked) S.tense = r.value === 'tenso'; }));
  $('c-play').addEventListener('change', e => { S.play = e.target.checked; });
  $('c-hand').addEventListener('click', () => { $('p-fig').scrollIntoView({behavior: 'smooth', block: 'center'}); });
  document.querySelectorAll('#c-tabs button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.m)));

  new ResizeObserver(() => { const w = fig.clientWidth, h = fig.clientHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }).observe(fig);
  pose(0); setMode('sentado'); goView('sentado', true);
  let last = performance.now(), clock = 0, lastTxt = '';
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (BB.route === 'postura') {
      clock += dt; pose(clock);
      const j = judge(); paint(j);
      const sig = S.mode + JSON.stringify(j) + Math.round(M.thighAng) + Math.round(M.padRel) + Math.round(M.foreAng) + Math.round(M.upAng);
      if (sig !== lastTxt) { lastTxt = sig; report(j); }
      if (anim) { anim.u = Math.min(1, anim.u + dt / .8); const e = 1 - Math.pow(1 - anim.u, 3); cam.position.lerpVectors(anim.f, anim.t, e); ctl.target.lerpVectors(anim.ff, anim.tt, e); if (anim.u >= 1) anim = null; }
      ctl.update(); R.render(scene, cam);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
return {start};
})();
