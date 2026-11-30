/* Passo 1: corpo em 3D — baterista realista (modelo com esqueleto) no banco e no pad, com ajustes e retorno de certo ou errado */
window.BBCorpo = (function () {
const $ = id => document.getElementById(id);
/* com "reduzir movimento" ligado no aparelho, o boneco começa parado */
const S = {seat: 52, padH: 69, padX: 58, mode: 'sentado', tense: false, play: !window.matchMedia('(prefers-reduced-motion: reduce)').matches};
const IDEAL = {seat: 52, padH: 69, padX: 58};

function start() {
  const fig = $('c-fig'), cv = $('c-cv');
  if (!window.THREE || !THREE.OrbitControls || !THREE.GLTFLoader) { fig.insertAdjacentHTML('beforeend', '<p class="err">Não foi possível carregar a cena 3D.</p>'); return; }
  const V3 = THREE.Vector3, Q = THREE.Quaternion, D = Math.PI / 180;
  const R = new THREE.WebGLRenderer({canvas: cv, antialias: true});
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  function radTex(stops, size) {
    const c = document.createElement('canvas'); c.width = c.height = size || 128;
    const h = c.width / 2, x = c.getContext('2d'), g = x.createRadialGradient(h, h, 0, h, h, h);
    stops.forEach(s => g.addColorStop(s[0], s[1])); x.fillStyle = g; x.fillRect(0, 0, c.width, c.width);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  scene.background = radTex([[0, '#3d1417'], [.55, '#1a0e0f'], [1, '#0d0b0c']], 512);
  const cam = new THREE.PerspectiveCamera(30, 1, 5, 2000);
  const ctl = new THREE.OrbitControls(cam, cv);
  ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.minDistance = 40; ctl.maxDistance = 460; ctl.enablePan = false;
  BB.orbit3d(fig, cv, cam, ctl);
  scene.add(new THREE.HemisphereLight(0xfff3e6, 0x2a1416, .75));
  const key = new THREE.DirectionalLight(0xfff6ee, 1.5);
  key.position.set(160, 300, -140); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .4;
  Object.assign(key.shadow.camera, {left: -160, right: 160, top: 160, bottom: -160, near: 20, far: 800});
  scene.add(key); key.target.position.set(20, 50, 0); scene.add(key.target);
  const rim = new THREE.DirectionalLight(0xff3a4a, .55); rim.position.set(-220, 160, 180); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xcfe0ff, .45); fill.position.set(220, 120, 160); scene.add(fill);

  const std = (c, r, m) => new THREE.MeshStandardMaterial({color: new THREE.Color(c).convertSRGBToLinear(), roughness: r === undefined ? .6 : r, metalness: m || 0});
  function mk(geo, m, parent) { const me = new THREE.Mesh(geo, m); me.castShadow = true; me.receiveShadow = true; (parent || scene).add(me); return me; }
  function ellip(sx, sy, sz, seg) { const g = new THREE.SphereGeometry(1, seg || 24, Math.round((seg || 24) * .7)); g.scale(sx, sy, sz); return g; }
  function Rod(r, mat) {
    const geo = new THREE.CylinderGeometry(r, r, 1, 16); geo.translate(0, .5, 0);
    const me = mk(geo, mat), up = new V3(0, 1, 0);
    return {set(a, b) { const d = b.clone().sub(a); me.position.copy(a); me.quaternion.setFromUnitVectors(up, d.clone().normalize()); me.scale.set(1, Math.max(.01, d.length()), 1); }};
  }
  const cushion = std(0x1b1a1d, .8), chrome = std(0xc9cbd2, .25, .9), dark = std(0x26252a, .5, .2), rubber = std(0x111012, .9),
    padFace = std(0x55565c, .95), wood = std(0xd9b27a, .55), beadM = std(0xd3a465, .5);

  /* ---------- banco ---------- */
  const throne = new THREE.Group(); scene.add(throne);
  const seatG = new THREE.Group(); throne.add(seatG);
  mk(new THREE.CylinderGeometry(17, 16.4, 6.5, 48), cushion, seatG).position.y = -3.6;
  mk(ellip(17, 3, 17, 40), cushion, seatG).position.y = -.4;
  const pip = mk(new THREE.TorusGeometry(16.9, .6, 10, 64), dark, seatG); pip.rotation.x = Math.PI / 2; pip.position.y = -.9;
  mk(new THREE.CylinderGeometry(9, 10, 2.2, 32), chrome, seatG).position.y = -8;
  const post = mk(new THREE.CylinderGeometry(1.9, 1.9, 1, 16), chrome, throne);
  const clamp = mk(new THREE.CylinderGeometry(2.8, 2.8, 4.5, 20), dark, throne);
  mk(new THREE.CylinderGeometry(2.6, 2.6, 5, 20), chrome, throne).position.y = 24;
  function tripod(rig, hubY, r, braceY) {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + .5, out = new V3(Math.cos(a) * r, .8, Math.sin(a) * r), hub = new V3(0, hubY, 0);
      rig.legs.push([Rod(1.2, chrome), hub, out]);
      rig.feet.push([mk(ellip(2.2, 1.4, 2.2, 14), rubber), out.clone().setY(1.2)]);
      rig.legs.push([Rod(.75, chrome), new V3(0, braceY, 0), hub.clone().lerp(out, .55)]);
    }
  }
  const throneRig = {legs: [], feet: [], at: new V3(0, 0, 0)}; tripod(throneRig, 24, 30, 12);
  /* suporte e pad */
  const padG = new THREE.Group(); scene.add(padG);
  mk(new THREE.CylinderGeometry(15, 15.5, 3.4, 56), dark, padG);
  mk(new THREE.CylinderGeometry(13.6, 13.6, .5, 56), padFace, padG).position.y = 1.8;
  const prim = mk(new THREE.TorusGeometry(14.6, .55, 10, 64), std(0x3b3b40, .5), padG); prim.rotation.x = Math.PI / 2; prim.position.y = 1.7;
  const basket = [0, 1, 2].map(i => [Rod(.7, chrome), i * 2.094 + .2]);
  const padPost = mk(new THREE.CylinderGeometry(1.4, 1.4, 1, 14), chrome);
  const tilt = mk(ellip(2.4, 2.4, 2.4, 16), dark);
  const padRig = {legs: [], feet: [], at: new V3()}; tripod(padRig, 20, 24, 9);
  /* chão */
  const rug = mk(new THREE.CircleGeometry(100, 72), std(0x231417, .95)); rug.rotation.x = -Math.PI / 2; rug.position.set(18, .15, 0); rug.castShadow = false;
  const rugB = mk(new THREE.RingGeometry(92, 100, 72), std(0x7a1418, .9)); rugB.rotation.x = -Math.PI / 2; rugB.position.set(18, .2, 0); rugB.castShadow = false;
  const placeRig = rig => { rig.legs.forEach(([l, a, b]) => l.set(a.clone().add(rig.at), b.clone().add(rig.at))); rig.feet.forEach(([f, p]) => f.position.copy(p).add(rig.at)); };

  /* baquetas (40,6 cm; origem no ponto de apoio, a 13,5 cm da ponta de trás) */
  function Stick() {
    const g = new THREE.Group(); scene.add(g);
    const body = new THREE.CylinderGeometry(.44, .72, 36, 20); body.rotateZ(-Math.PI / 2); body.translate(18 - 13.5, 0, 0);
    mk(body, wood, g);
    const taper = new THREE.CylinderGeometry(.22, .44, 4, 16); taper.rotateZ(-Math.PI / 2); taper.translate(36 - 13.5 + 2, 0, 0); mk(taper, wood, g);
    mk(ellip(.75, .5, .5, 14), beadM, g).position.x = 27.1;
    mk(ellip(.35, .72, .72, 12), wood, g).position.x = -13.5;
    return g;
  }
  const sticks = [Stick(), Stick()];

  /* faixa de avaliação (verde/vermelho) desenhada por cima do corpo */
  function Guide() {
    const mat = new THREE.MeshBasicMaterial({color: 0x3ad07a, transparent: true, opacity: .85, depthTest: false});
    const geo = new THREE.CylinderGeometry(.7, .7, 1, 12); geo.translate(0, .5, 0);
    const me = new THREE.Mesh(geo, mat); me.renderOrder = 20; scene.add(me);
    const ends = [0, 1].map(() => { const s = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 12), mat); s.renderOrder = 21; scene.add(s); return s; });
    const up = new V3(0, 1, 0);
    return {mat, set(a, b) { const d = b.clone().sub(a); me.position.copy(a); me.quaternion.setFromUnitVectors(up, d.clone().normalize()); me.scale.set(1, d.length(), 1); ends[0].position.copy(a); ends[1].position.copy(b); },
      show(v) { me.visible = ends[0].visible = ends[1].visible = v; }};
  }
  const guide = Guide();

  /* ---------- baterista ---------- */
  const rootG = new THREE.Group(); rootG.rotation.y = Math.PI / 2; rootG.scale.setScalar(100); scene.add(rootG);
  let B = null, ready = false;
  const status = document.createElement('p'); status.className = 'err'; status.textContent = 'Carregando o baterista…'; fig.appendChild(status);

  function bone(root, name) { let f = null; root.traverse(n => { if (!f && n.isBone && n.name.replace(/^mixamorig\d*:?/, '') === name) f = n; }); return f; }
  const wp = o => o.getWorldPosition(new V3()), wq = o => o.getWorldQuaternion(new Q());
  /* gira o osso (em espaço de mundo) para que a direção até o filho aponte para o alvo */
  function aim(b, child, target) {
    b.updateMatrixWorld(true);
    const p = wp(b), cur = wp(child).sub(p).normalize(), want = target.clone().sub(p).normalize();
    const nq = new Q().setFromUnitVectors(cur, want).multiply(wq(b));
    b.quaternion.copy(wq(b.parent).invert().multiply(nq)); b.updateMatrixWorld(true);
  }
  function rotWorld(b, axis, ang) {
    const nq = new Q().setFromAxisAngle(axis, ang).multiply(wq(b));
    b.quaternion.copy(wq(b.parent).invert().multiply(nq)); b.updateMatrixWorld(true);
  }
  function setWorldQ(b, q) { b.quaternion.copy(wq(b.parent).invert().multiply(q)); b.updateMatrixWorld(true); }
  const ik = (a, b, L1, L2, pole) => {
    const d = b.clone().sub(a); let len = d.length(); const dir = d.clone().normalize();
    len = Math.min(len, L1 + L2 - .01); len = Math.max(len, Math.abs(L1 - L2) + .01);
    const x = (L1 * L1 - L2 * L2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
    const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    return {mid: a.clone().add(dir.clone().multiplyScalar(x)).add(p.multiplyScalar(h)), end: a.clone().add(dir.multiplyScalar(len))};
  };
  const basisQ = (x, y) => { const X = x.clone().normalize(), Y = y.clone().sub(X.clone().multiplyScalar(y.dot(X))).normalize(), Z = new V3().crossVectors(X, Y); return new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); };

  /* o modelo fica em models/ (site) ou como arquivo do artefato (claude.ai) */
  const SRC = ['models/baterista.glb', '/_blob/ce9fb962ae60ccd40191f7cc514cc841'];
  const loadModel = (i, onLoad, onErr) => new THREE.GLTFLoader().load(SRC[i], onLoad, undefined, () => (i + 1 < SRC.length ? loadModel(i + 1, onLoad, onErr) : onErr()));
  loadModel(0, g => {
    const m = g.scene; rootG.add(m);
    m.traverse(o => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        if (o.material) o.material.metalness = 0;
        if (/Eyelash/i.test(o.name)) o.visible = false; }
    });
    B = {}; ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'].forEach(n => { B[n] = bone(m, n); });
    B.side = {};
    [['R', 'Right'], ['L', 'Left']].forEach(([k, s]) => {
      const o = {clav: bone(m, s + 'Shoulder'), arm: bone(m, s + 'Arm'), fore: bone(m, s + 'ForeArm'), hand: bone(m, s + 'Hand'),
        up: bone(m, s + 'UpLeg'), leg: bone(m, s + 'Leg'), foot: bone(m, s + 'Foot'), toe: bone(m, s + 'ToeBase'), fingers: {}};
      ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].forEach(f => { o.fingers[f] = [1, 2, 3, 4].map(i => bone(m, s + 'Hand' + f + i)); });
      B.side[k] = o;
    });
    m.updateMatrixWorld(true);
    /* medidas e referências na pose de repouso */
    B.rest = new Map(); m.traverse(o => { if (o.isBone) B.rest.set(o, o.quaternion.clone()); });
    const L = (a, b) => wp(a).distanceTo(wp(b)), palmW = new V3(0, -1, 0);
    Object.values(B.side).forEach(o => {
      o.L1 = L(o.arm, o.fore); o.L2 = L(o.fore, o.hand); o.T1 = L(o.up, o.leg); o.T2 = L(o.leg, o.foot);
      const hq = wq(o.hand).invert(), hp = wp(o.hand);
      o.fL = wp(o.fingers.Middle[0]).sub(hp).normalize().applyQuaternion(hq);
      o.nL = palmW.clone().applyQuaternion(hq);
      o.grip = wp(o.fingers.Index[1]).add(wp(o.fingers.Thumb[2])).multiplyScalar(.5).add(palmW.clone().multiplyScalar(1.4)).sub(hp).applyQuaternion(hq);
      o.curl = {};
      Object.entries(o.fingers).forEach(([f, bs]) => bs.slice(0, 3).forEach((b, i) => {
        const iq = wq(b).invert(), dL = wp(bs[i + 1]).sub(wp(b)).normalize().applyQuaternion(iq), nL = palmW.clone().applyQuaternion(iq);
        const toward = f === 'Thumb' ? wp(o.fingers.Index[0]).sub(wp(b)).normalize().applyQuaternion(iq).add(nL).normalize() : nL;
        o.curl[f + i] = new V3().crossVectors(dL, toward).normalize();
      }));
    });
    status.remove(); ready = true;
  }, () => { status.textContent = 'Não foi possível carregar o baterista.'; });

  /* pegada americana: curvatura de cada falange (graus) */
  const GRIP = {Thumb: [10, 20, 16], Index: [55, 66, 36], Middle: [74, 86, 46], Ring: [78, 88, 48], Pinky: [80, 88, 48]};

  let M = {};
  function pose(time) {
    const seat = S.seat, padY = S.padH, padX = S.padX;
    seatG.position.y = seat; post.scale.y = seat - 26; post.position.y = 26 + (seat - 26) / 2 - 8; clamp.position.y = 26 + (seat - 26) * .55;
    placeRig(throneRig);
    padRig.at.set(padX, 0, 0); placeRig(padRig);
    padG.position.set(padX, padY - 1.7, 0);
    padPost.scale.y = padY - 14; padPost.position.set(padX, (padY - 14) / 2 + 4, 0); tilt.position.set(padX, padY - 10, 0);
    basket.forEach(([l, a]) => l.set(new V3(padX, padY - 10, 0), new V3(padX + Math.cos(a) * 11, padY - 3.2, Math.sin(a) * 11)));
    if (!ready) return;
    B.rest.forEach((q, b) => b.quaternion.copy(q));
    /* quadril sentado no banco */
    const P = new V3(1, seat + 8.5, 0);
    rootG.position.set(0, 0, 0); rootG.updateMatrixWorld(true);
    const h0 = wp(B.Hips); rootG.position.set(P.x - h0.x, P.y - h0.y, -h0.z); rootG.updateMatrixWorld(true);
    /* tronco: leve inclinação à frente; tenso = mais ereto */
    const lean = (S.tense ? 3 : 9) * D, zAx = new V3(0, 0, 1);
    rotWorld(B.Spine, zAx, -lean * .45); rotWorld(B.Spine1, zAx, -lean * .35); rotWorld(B.Spine2, zAx, -lean * .2);
    rotWorld(B.Neck, zAx, -6 * D); rotWorld(B.Head, zAx, -(S.mode === 'maos' ? 16 : 11) * D);
    /* pernas */
    let thighAng = 0;
    ['R', 'L'].forEach(k => {
      const o = B.side[k], hip = wp(o.up), ank = new V3(P.x + 41, 10.5, hip.z * 1.45);
      const r = ik(hip, ank, o.T1, o.T2, new V3(1, .6, 0));
      aim(o.up, o.leg, r.mid); aim(o.leg, o.foot, r.end);
      aim(o.foot, o.toe, wp(o.foot).add(new V3(13, -8.5, Math.sign(hip.z) * 1.5)));
      if (k === 'R') thighAng = Math.atan2(r.mid.y - hip.y, r.mid.x - hip.x) / D;
    });
    /* braços, mãos e baquetas */
    const met = {};
    ['R', 'L'].forEach((k, i) => {
      const o = B.side[k], zs = Math.sign(wp(o.arm).z) || 1;
      if (S.tense) rotWorld(o.clav, new V3(1, 0, 0), zs * -12 * D);
      const sh = wp(o.arm);
      const T = new V3(padX + 1.5, padY + 1.6, 3.2 * zs), d0 = new V3(1, -.27, -.36 * zs).normalize();
      const pole = S.tense ? new V3(-.15, -.35, 1.2 * zs) : new V3(-.5, -1, .15 * zs);
      let W = T.clone().addScaledVector(d0, -27.5), r = ik(sh, W, o.L1, o.L2, pole), hq = null;
      for (let it = 0; it < 3; it++) {
        const fd = r.end.clone().sub(r.mid).normalize();
        const side = new V3().crossVectors(fd, new V3(0, 1, 0)).normalize();
        const handF = fd.clone().applyAxisAngle(side, -6 * D);
        const palm = new V3(0, -Math.cos(40 * D), -Math.sin(40 * D) * zs);
        hq = basisQ(handF, palm).multiply(basisQ(o.fL, o.nL).invert());
        W = T.clone().addScaledVector(d0, -27.5).sub(o.grip.clone().applyQuaternion(hq));
        r = ik(sh, W, o.L1, o.L2, pole);
      }
      aim(o.arm, o.fore, r.mid); aim(o.fore, o.hand, r.end);
      setWorldQ(o.hand, hq);
      Object.entries(GRIP).forEach(([f, angs]) => o.fingers[f].slice(0, 3).forEach((b, j) => { b.quaternion.multiply(new Q().setFromAxisAngle(o.curl[f + j], angs[j] * D)); }));
      o.hand.updateMatrixWorld(true);
      const gp = o.grip.clone().applyQuaternion(wq(o.hand)).add(wp(o.hand)), sd = T.clone().sub(gp).normalize();
      const st = sticks[i]; st.position.copy(gp); st.quaternion.setFromUnitVectors(new V3(1, 0, 0), sd);
      /* batida: o punho levanta a mão e a baqueta juntos */
      const ph = (time + (i === 0 ? 0 : .5)) % 1, lift = Math.max(0, S.play ? (ph < .5 ? 24 * Math.sin(Math.PI * ph * 2) : 0) : 16) * D;
      const hinge = new V3().crossVectors(sd, new V3(0, 1, 0)).normalize(), wpos = wp(o.hand), rq = new Q().setFromAxisAngle(hinge, lift);
      rotWorld(o.hand, hinge, lift);
      st.position.sub(wpos).applyQuaternion(rq).add(wpos); st.quaternion.premultiply(rq);
      if (i === 0) {
        const uv = r.mid.clone().sub(sh), fv = r.end.clone().sub(r.mid);
        met.upAng = Math.acos(Math.max(-1, Math.min(1, -uv.y / uv.length()))) / D;
        met.foreAng = Math.atan2(fv.y, Math.hypot(fv.x, fv.z)) / D;
        met.flare = Math.abs(r.mid.z) - Math.abs(sh.z);
        met.elbowFwd = r.mid.x - sh.x;
      }
      if (k === 'L') { met.gSh = sh; met.gEl = r.mid.clone(); met.gWr = r.end.clone(); }
    });
    const o = B.side.L;
    M = {thighAng, padRel: padY - (P.y + 16), hip: wp(o.up), knee: wp(o.leg), ...met};
  }

  /* ---------- avaliação ---------- */
  function judge() {
    const out = {}, t = M.thighAng, pr = M.padRel;
    out.seat = t > 2 ? ['bad', 'Banco baixo: os joelhos ficam acima do quadril e travam as pernas.'] : t < -16 ? ['bad', 'Banco alto: os pés perdem apoio e as costas se curvam.'] : ['ok', 'Altura certa: coxas paralelas ao chão ou levemente para baixo.'];
    out.padH = pr > -1 ? ['bad', 'Pad alto: os ombros sobem para alcançar.'] : pr < -18 ? ['bad', 'Pad baixo: você se curva para a frente.'] : ['ok', 'Altura certa: pouco abaixo do umbigo.'];
    out.padX = M.elbowFwd > 9 ? ['bad', 'Pad longe: o braço estica e perde o rebote.'] : M.elbowFwd < -8 ? ['bad', 'Pad perto: os cotovelos vão para trás do corpo.'] : ['ok', 'Distância certa: cotovelos ao lado do corpo.'];
    out.arms = S.tense || M.flare > 10 || M.upAng > 56 ? ['bad', 'Tenso: ombros levantados e cotovelos abertos cansam e travam o golpe.'] : ['ok', 'Braços soltos: ombros baixos e cotovelos caídos ao lado do corpo.'];
    return out;
  }
  const COL = {ok: 0x3ad07a, bad: 0xff4d5e};
  function paint(j) {
    guide.show(false);
    const col = st => guide.mat.color.setHex(COL[st]).convertSRGBToLinear();
    if (S.mode === 'sentado') { guide.set(M.hip.clone().add(new V3(0, 6, 0)), M.knee.clone().add(new V3(0, 6, 0))); col(j.seat[0]); guide.show(true); }
    if (S.mode === 'pad') { guide.set(M.gEl.clone().add(new V3(0, 3, 0)), M.gWr.clone().add(new V3(0, 3, 0))); col(j.padH[0] === 'bad' || j.padX[0] === 'bad' ? 'bad' : 'ok'); guide.show(true); }
    if (S.mode === 'bracos') { guide.set(M.gSh, M.gEl); col(j.arms[0]); guide.show(true); }
  }
  function report(j) {
    const L = [], f = v => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v));
    if (S.mode === 'sentado') L.push([j.seat[0], 'Coxas: ' + f(M.thighAng) + '°', j.seat[1]]);
    if (S.mode === 'pad') { L.push([j.padH[0], 'Pad ' + Math.abs(Math.round(M.padRel)) + ' cm ' + (M.padRel < 0 ? 'abaixo' : 'acima') + ' do umbigo', j.padH[1]]); L.push([j.padX[0], 'Antebraço: ' + f(M.foreAng) + '° com o pad', j.padX[1]]); }
    if (S.mode === 'bracos') L.push([j.arms[0], 'Braço: ' + Math.round(M.upAng) + '° da vertical', j.arms[1]]);
    if (S.mode === 'maos') L.push(['ok', 'Baquetas em V', 'Pegada americana: ponto de apoio entre o polegar e o indicador, dedos de trás enrolados sem apertar. Uma mão de cada vez: D, E, D, E.']);
    const box = $('c-fb'); box.innerHTML = '';
    L.forEach(([st, a, b]) => { const d = document.createElement('div'); d.className = 'fb ' + st; const s = document.createElement('b'); s.textContent = a; const p = document.createElement('span'); p.textContent = b; d.append(s, p); box.appendChild(d); });
  }

  const VIEWS = {sentado: {pos: [25, 100, -340], tgt: [20, 72, 0]}, pad: {pos: [215, 160, -205], tgt: [30, 80, 0]}, bracos: {pos: [270, 140, 0], tgt: [15, 100, 0]}, maos: {pos: [110, 150, -78], tgt: [34, 80, 0]}};
  let anim = null;
  function goView(k, instant) {
    const v = VIEWS[k], to = new V3(...v.pos), tt = new V3(...v.tgt);
    if (instant) { cam.position.copy(to); ctl.target.copy(tt); ctl.update(); } else anim = {f: cam.position.clone(), t: to, ff: ctl.target.clone(), tt, u: 0};
  }
  const TXT = {
    sentado: ['Sentado', 'Banco na altura em que as coxas ficam paralelas ao chão ou levemente inclinadas para baixo. Pés inteiros no chão e costas retas, sem endurecer. Mexa na altura e veja a faixa da coxa mudar de cor.'],
    pad: ['O pad', 'Pouco abaixo da altura do umbigo e perto o bastante para os cotovelos ficarem ao lado do corpo. O antebraço fica quase paralelo ao pad.'],
    bracos: ['Braços', 'Ombros soltos e cotovelos caídos ao lado do corpo. Compare com a postura tensa: ombro levantado e cotovelo aberto cansam e roubam o rebote.'],
    maos: ['Mãos', 'As baquetas formam um V e tocam perto do centro do pad. O ponto de apoio fica a um terço da ponta de trás; veja a mão de perto no visualizador acima.']
  };
  function setMode(m) {
    S.mode = m;
    document.querySelectorAll('#c-tabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === m)));
    $('c-title').textContent = TXT[m][0]; $('c-text').textContent = TXT[m][1];
    document.querySelectorAll('[data-for]').forEach(e => { e.hidden = !e.dataset.for.split(' ').includes(m); });
    if (m !== 'bracos' && S.tense) { S.tense = false; document.querySelectorAll('input[name=c-tense]').forEach(r => { r.checked = r.value === 'solto'; }); }
    goView(m);
  }
  function bindRange(id, k, unit) {
    const r = $(id), o = $(id + 'O'), show = () => { o.textContent = S[k] + ' ' + unit; r.setAttribute('aria-valuetext', S[k] + ' centímetros'); };
    r.value = S[k]; show(); r.addEventListener('input', () => { S[k] = +r.value; show(); });
    return () => { r.value = S[k]; show(); };
  }
  const resets = [bindRange('c-seat', 'seat', 'cm'), bindRange('c-padH', 'padH', 'cm'), bindRange('c-padX', 'padX', 'cm')];
  $('c-reset').addEventListener('click', () => { Object.assign(S, IDEAL); resets.forEach(f => f()); });
  document.querySelectorAll('input[name=c-tense]').forEach(r => r.addEventListener('change', () => { if (r.checked) S.tense = r.value === 'tenso'; }));
  $('c-play').checked = S.play;
  $('c-play').addEventListener('change', e => { S.play = e.target.checked; });
  $('c-hand').addEventListener('click', () => { $('p-fig').scrollIntoView({behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center'}); });
  document.querySelectorAll('#c-tabs button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.m)));

  new ResizeObserver(() => { const w = fig.clientWidth, h = fig.clientHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }).observe(fig);
  pose(0); setMode('sentado'); goView('sentado', true);
  if (window.__bbDebug) window.__bbDebug(cam, ctl);
  let last = performance.now(), clock = 0, lastTxt = '';
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (BB.route === 'postura') {
      clock += dt; pose(clock);
      if (ready) {
        const j = judge(); paint(j);
        const sig = S.mode + JSON.stringify(j) + Math.round(M.thighAng) + Math.round(M.padRel) + Math.round(M.foreAng) + Math.round(M.upAng);
        if (sig !== lastTxt) { lastTxt = sig; report(j); }
      }
      if (anim) { anim.u = Math.min(1, anim.u + dt / .8); const e = 1 - Math.pow(1 - anim.u, 3); cam.position.lerpVectors(anim.f, anim.t, e); ctl.target.lerpVectors(anim.ff, anim.tt, e); if (anim.u >= 1) anim = null; }
      ctl.update(); R.render(scene, cam);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
return {start};
})();
