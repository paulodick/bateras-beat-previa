/* Passo 1: postura e pegada em 3D (three.js carregado só quando o passo abre) */
(function () {
function load(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
function start() {

const $ = id => document.getElementById(id);
const fig = $('p-fig'), cv = $('p-c');
const PH = [
  {n:'Preparo', a:0, b:.18, go:.09, tip:'Baqueta no alto e punho estendido. Segure no ponto de apoio, a cerca de um terço da ponta de trás. Os dedos de trás ficam soltos, só encostados.'},
  {n:'Descida', a:.18, b:.44, go:.32, tip:'O punho leva a baqueta para baixo sem apertar. O antebraço acompanha de leve; a força vem do peso, não do aperto.'},
  {n:'Impacto', a:.44, b:.52, go:.47, tip:'A ponta toca o pad e não fica presa. A mão continua relaxada para a baqueta poder voltar.'},
  {n:'Rebote', a:.52, b:1, go:.68, tip:'A baqueta gira no ponto de apoio e sobe sozinha: é a mola. Os dedos de trás só acompanham e devolvem a baqueta ao alto.'}
];
const GRIPS = {
  alema:{roll:0, txt:'Alemã: palma virada para baixo. Mais punho, mais peso e volume.'},
  americana:{roll:45, txt:'Americana: palma a cerca de 45°. Meio-termo entre a força do punho e o controle dos dedos.'},
  francesa:{roll:82, txt:'Francesa: polegar para cima. Mais dedos, ideal para velocidade e toques leves.'}
};

if (!window.THREE || !THREE.OrbitControls) {
  fig.insertAdjacentHTML('beforeend', '<p class="err">Não foi possível carregar a cena 3D neste navegador.</p>');
} else {
  const D = Math.PI / 180, V3 = THREE.Vector3;
  const R = new THREE.WebGLRenderer({canvas: cv, antialias: true});
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  function radTex(stops, size) {
    const c = document.createElement('canvas'); c.width = c.height = size || 128;
    const h = c.width / 2, x = c.getContext('2d'), g = x.createRadialGradient(h, h, 0, h, h, h);
    stops.forEach(s => g.addColorStop(s[0], s[1])); x.fillStyle = g; x.fillRect(0, 0, c.width, c.width);
    const t = new THREE.CanvasTexture(c); return t;
  }
  scene.background = radTex([[0, '#3d1417'], [.55, '#1a0e0f'], [1, '#0d0b0c']], 512);
  const cam = new THREE.PerspectiveCamera(34, 1, 1, 1000);
  const ctl = new THREE.OrbitControls(cam, cv);
  ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.minDistance = 28; ctl.maxDistance = 200; ctl.enablePan = false;
  BB.orbit3d(fig, cv, cam, ctl);

  scene.add(new THREE.AmbientLight(0xfff1e0, .5));
  const key = new THREE.DirectionalLight(0xffffff, .8);
  key.position.set(30, 110, 40); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -.0006; key.shadow.normalBias = .25;
  Object.assign(key.shadow.camera, {left:-60, right:60, top:60, bottom:-60, near:10, far:300});
  scene.add(key); scene.add(key.target);

  /* estilo desenhado: sombreamento em 3 tons + contorno de tinta */
  const GT = new THREE.DataTexture(new Uint8Array([105, 105, 105, 180, 180, 180, 235, 235, 235]), 3, 1, THREE.RGBFormat);
  GT.minFilter = GT.magFilter = THREE.NearestFilter; GT.generateMipmaps = false; GT.needsUpdate = true;
  const toon = (c, o) => new THREE.MeshToonMaterial(Object.assign({color: c, gradientMap: GT}, o || {}));
  const INK = 0x2a170c;
  function outline(c, w) {
    return new THREE.ShaderMaterial({
      uniforms: {c: {value: new THREE.Color(c)}, w: {value: w}},
      vertexShader: 'uniform float w;void main(){vec3 p=position+normal*w;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}',
      fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.0);}',
      side: THREE.BackSide
    });
  }
  const olSkin = outline(INK, .14), olBack = outline(INK, .14), olThin = outline(INK, .1);
  function mk(geo, m, ol, parent) {
    const me = new THREE.Mesh(geo, m); me.castShadow = true; me.receiveShadow = true;
    if (ol) me.add(new THREE.Mesh(geo, ol));
    if (parent) parent.add(me);
    return me;
  }
  function ellip(sx, sy, sz, seg) {
    const g = new THREE.SphereGeometry(1, seg || 32, Math.round((seg || 32) * .7));
    const p = g.attributes.position, n = g.attributes.normal, v = new V3(), q = new V3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
      q.set(v.x / sx, v.y / sy, v.z / sz).normalize(); n.setXYZ(i, q.x, q.y, q.z);
    }
    return g;
  }
  function palmGeo() {
    const g = new THREE.SphereGeometry(1, 56, 36), p = g.attributes.position, n = g.attributes.normal, v = new V3(), q = new V3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const wx = Math.sign(v.x) * Math.pow(Math.abs(v.x), .6), wz = Math.sign(v.z) * Math.pow(Math.abs(v.z), .65);
      const hw = 4.35 * (.78 + .22 * (wx + 1) / 2);
      p.setXYZ(i, 4.9 + 5.3 * wx, 1.5 * v.y + (v.y > 0 ? .3 * (1 - wz * wz) : 0), hw * wz);
      q.set(v.x / 5.3, v.y / 1.5, v.z / hw).normalize(); n.setXYZ(i, q.x, q.y, q.z);
    }
    return g;
  }
  function tube(len, r0, r1) {
    const g = new THREE.CylinderGeometry(r1, r0, len, 28, 1, true);
    g.rotateZ(-Math.PI / 2); g.translate(len / 2, 0, 0); return g;
  }

  const skinC = new THREE.Color(0xe8ae84), tealC = new THREE.Color(0x22c3a6), inkC = new THREE.Color(INK), tealInk = new THREE.Color(0x0b6b5c);
  const skin = toon(0xe8ae84), backM = toon(0xe8ae84), nailM = toon(0xfbe0cf);
  const stickM = toon(0xe9c68a), beadM = toon(0xe2b673), charM = toon(0x2c2c31), sleeveM = toon(0x3a3134), orangeM = toon(0xff8a3d), rightM = toon(0x3b82f6);

  function seg(len, r0, r1, m, ol) {
    const g = new THREE.Group();
    mk(tube(len, r0, r1), m, ol, g);
    mk(new THREE.SphereGeometry(r0, 28, 18), m, ol, g);
    const e = new THREE.Group(); e.position.x = len; g.add(e); g.userData.end = e;
    return g;
  }

  /* mão direita, em coordenadas da mão: x = dedos, y = dorso, z = lado do mindinho */
  const hand = new THREE.Group();
  mk(palmGeo(), skin, olSkin, hand);
  const thenar = mk(ellip(3.2, 1.7, 1.9), skin, olSkin, hand); thenar.position.set(3.2, -.9, -2.9);
  mk(new THREE.SphereGeometry(2.62, 28, 18), skin, olSkin, hand);
  const F = new V3(10.3, -3.9, -3.8), SD = new V3(.5, 0, -.866);
  const crossX = z => F.x + (z - F.z) * SD.x / SD.z;
  const fingers = [];
  [[-2.6, 9.4, .98, false, 2.1, 2.6], [-.85, 9.8, 1.0, true, 1.85, 2.9], [.95, 9.7, .95, true, 1.85, 2.7], [2.65, 9.0, .82, true, 1.8, 2.2]]
  .forEach(([z, bx, r, back, ax, l2]) => {
    const m = back ? backM : skin, ol = back ? olBack : olSkin;
    const B = new V3(bx, -.2, z), C = new V3(crossX(z), F.y, z), A = new V3(C.x + ax, C.y - .15, z);
    const v = A.clone().sub(B), l3 = l2 * .8;
    const base = new THREE.Group(); base.position.copy(B); hand.add(base);
    const s1 = seg(v.length(), r, r * .93, m, ol), s2 = seg(l2, r * .93, r * .86, m, ol), s3 = seg(l3, r * .86, r * .78, m, ol);
    base.add(s1); s1.userData.end.add(s2); s2.userData.end.add(s3);
    mk(new THREE.SphereGeometry(r * .78, 24, 16), m, ol, s3.userData.end);
    const nail = mk(ellip(l3 * .38, r * .22, r * .58, 20), nailM, null, s3); nail.position.set(l3 * .78, r * .66, 0);
    fingers.push({s1, s2, s3, a1: Math.atan2(v.y, v.x), back});
  });
  /* polegar apoiado na lateral da baqueta */
  const TB = new V3(2.8, -.8, -3.2), TT = new V3(10, -2.2, -4.45);
  const tx = TT.clone().sub(TB), tl = tx.length(); tx.normalize();
  const tup = new V3(0, 1, -.55).normalize(); const ty = tup.clone().addScaledVector(tx, -tup.dot(tx)).normalize();
  const tz = new V3().crossVectors(tx, ty);
  const tb = new THREE.Group(); tb.position.copy(TB); tb.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(tx, ty, tz)); hand.add(tb);
  const t1 = seg(tl * .56, 1.32, 1.18, skin, olSkin), t2 = seg(tl * .44, 1.18, 1.02, skin, olSkin);
  tb.add(t1); t1.userData.end.add(t2); t2.rotation.z = -6 * D;
  mk(new THREE.SphereGeometry(1.02, 24, 16), skin, olSkin, t2.userData.end);
  const tn = mk(ellip(tl * .17, .26, .72, 20), nailM, null, t2); tn.position.set(tl * .34, .86, 0);

  /* baqueta: gira no ponto de apoio (mola) */
  const stickG = new THREE.Group(), spring = new THREE.Group(); stickG.add(spring);
  const st = mk(tube(40, .8, .44), stickM, olThin, spring); st.position.x = -13;
  const butt = mk(ellip(.35, .8, .8, 24), stickM, olThin, spring); butt.position.x = -13;
  const stripe = mk(tube(1.8, .84, .83), charM, olThin, spring); stripe.position.x = -10;
  const bead = mk(ellip(.95, .62, .62, 24), beadM, olThin, spring); bead.position.x = 27.2;
  const tipPt = new THREE.Object3D(); tipPt.position.x = 27.2; spring.add(tipPt);
  const fulcrum = new THREE.Group(); stickG.add(fulcrum);
  const fRing = mk(new THREE.TorusGeometry(1.55, .22, 12, 48), orangeM, olThin, fulcrum); fRing.rotation.y = Math.PI / 2;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({map: radTex([[0, 'rgba(255,190,140,1)'], [.35, 'rgba(255,138,61,.55)'], [1, 'rgba(255,138,61,0)']]), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending}));
  glow.scale.set(7, 7, 1); glow.renderOrder = 10; fulcrum.add(glow);

  /* braço: cotovelo -> punho -> mão + baqueta */
  const elbowG = new THREE.Group(), pitchG = new THREE.Group(), foreHold = new THREE.Group(), armDir = new THREE.Group();
  scene.add(elbowG); elbowG.add(foreHold); elbowG.add(armDir); elbowG.add(pitchG); pitchG.add(hand); pitchG.add(stickG);
  mk(tube(1, 3.6, 2.6), skin, outline(INK, .14), foreHold);
  const sleeve = mk(new THREE.CylinderGeometry(4.9, 5.1, 10, 32), sleeveM, olSkin, armDir); sleeve.rotation.z = -Math.PI / 2; sleeve.position.x = -3;
  const band = new THREE.Group(); armDir.add(band);
  mk(tube(2.6, 2.95, 2.85), charM, olThin, band);
  const bandLine = mk(tube(.5, 2.98, 2.95), rightM, null, band); bandLine.position.x = 1;

  /* pad e chão */
  const padG = new THREE.Group(); scene.add(padG);
  mk(new THREE.CylinderGeometry(11, 11.4, 2.6, 64), charM, olSkin, padG).receiveShadow = false;
  const face = mk(new THREE.CylinderGeometry(9.9, 9.9, .4, 64), toon(0x5a5b62), null, padG); face.position.y = 1.35;
  const rod = mk(new THREE.CylinderGeometry(.9, .9, 44, 16), charM, olThin, padG); rod.position.y = -23;
  for (let i = 0; i < 3; i++) {
    const leg = new THREE.Group(); leg.position.y = -40; leg.rotation.y = i * 2.094 + .5; padG.add(leg);
    const l = mk(new THREE.CylinderGeometry(.6, .6, 14, 12), charM, olThin, leg); l.rotation.z = 1.05; l.position.set(6, -3.4, 0);
  }
  const floorG = new THREE.Group(); scene.add(floorG);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(75, 64), new THREE.MeshBasicMaterial({map: radTex([[0, 'rgba(140,40,45,.5)'], [.6, 'rgba(70,25,28,.22)'], [1, 'rgba(0,0,0,0)']], 256), transparent: true, depthWrite: false}));
  spot.rotation.x = -Math.PI / 2; floorG.add(spot);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.ShadowMaterial({opacity: .35}));
  catcher.rotation.x = -Math.PI / 2; catcher.position.y = .05; catcher.receiveShadow = true; floorG.add(catcher);

  /* rastro da ponta: pontos que se apagam */
  const N = 90, tPos = new Float32Array(N * 3), tCol = new Float32Array(N * 3), pts = [];
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
  const trail = new THREE.Points(tGeo, new THREE.PointsMaterial({size: 1.7, map: radTex([[0, 'rgba(255,255,255,1)'], [.45, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']]), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  trail.frustumCulled = false; scene.add(trail);
  const trC = new THREE.Color(0xf2b632), tmpC = new THREE.Color();

  const FW = new V3(0, 24, 0);
  let T0 = new V3();
  function layout(rollDeg) {
    hand.rotation.set(rollDeg * D, -60 * D, 0);
    const Fr = F.clone().applyEuler(hand.rotation);
    stickG.position.copy(Fr);
    const W = FW.clone().sub(Fr);
    const v = new V3(-1, 0, 0).applyEuler(hand.rotation);
    const back = new V3((v.x - 1) / 2, v.y / 2 + .42, v.z / 2).normalize();
    const E = W.clone().addScaledVector(back, 27);
    elbowG.position.copy(E);
    const wl = W.clone().sub(E), dir = wl.clone().normalize();
    pitchG.position.copy(wl);
    const qd = new THREE.Quaternion().setFromUnitVectors(new V3(1, 0, 0), dir);
    foreHold.quaternion.copy(qd); foreHold.scale.set(wl.length(), 1, 1);
    armDir.quaternion.copy(qd);
    band.position.set(wl.length() - 3.6, 0, 0);
  }

  const WU = 36, WI = -4;
  function pose(t) {
    let w, s = 0, c = 0;
    if (t < .18) w = WU;
    else if (t < .47) { const u = (t - .18) / .29; w = WU + (WI - WU) * u * u; s = 2.5 * Math.sin(Math.PI * u); }
    else if (t < .53) w = WI;
    else { const u = Math.min(1, (t - .53) / .37); w = WI + (WU - WI) * (1 - Math.pow(1 - u, 3)); }
    if (t >= .47 && t < .9) { const u = (t - .47) / .43; s = 13 * Math.sin(Math.PI * u) * (1 - .35 * u); }
    if (t >= .5 && t < .85) c = 14 * Math.sin(Math.PI * (t - .5) / .35);
    return {w, s, c, e: .12 * (w - 16)};
  }
  let showBack = true;
  function setPose(t) {
    const p = pose(t);
    elbowG.rotation.z = p.e * D; pitchG.rotation.z = p.w * D; spring.rotation.z = p.s * D;
    fingers.forEach(f => {
      const x = f.back ? p.c : 0, a2 = (-115 - x) * D, a3 = (-185 - x * 1.3) * D;
      f.s1.rotation.z = f.a1; f.s2.rotation.z = a2 - f.a1; f.s3.rotation.z = a3 - a2;
    });
    const k = showBack ? p.c / 14 : 0;
    backM.color.copy(skinC).lerp(tealC, .75 * k);
    olBack.uniforms.c.value.copy(inkC).lerp(tealInk, k);
    return p;
  }
  function placePad() {
    setPose(.47); scene.updateMatrixWorld(true);
    const tp = tipPt.getWorldPosition(new V3());
    const top = tp.y - .62;
    padG.position.set(tp.x + 2, top - 1.6, tp.z);
    floorG.position.set(tp.x, top - 50, tp.z);
    T0 = FW.clone().lerp(padG.position, .42);
    key.target.position.copy(T0);
  }
  function clearTrail() { pts.length = 0; tGeo.setDrawRange(0, 0); }
  function pushTrail() {
    pts.push(tipPt.getWorldPosition(new V3()));
    if (pts.length > N) pts.shift();
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      tPos[i * 3] = pts[i].x; tPos[i * 3 + 1] = pts[i].y; tPos[i * 3 + 2] = pts[i].z;
      tmpC.setRGB(0, 0, 0).lerp(trC, Math.pow((i + 1) / n, 1.6));
      tCol[i * 3] = tmpC.r; tCol[i * 3 + 1] = tmpC.g; tCol[i * 3 + 2] = tmpC.b;
    }
    tGeo.attributes.position.needsUpdate = true; tGeo.attributes.color.needsUpdate = true;
    tGeo.setDrawRange(0, n);
  }

  const views = {aluno:[-34, 58, 14], lado:[2, 5, -72], cima:[.5, 80, .5], frente:[68, 30, 8]};
  let camAnim = null, view = 'aluno';
  function goView(k, instant) {
    view = k;
    document.querySelectorAll('#p-cams button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === k)));
    const to = T0.clone().add(new V3(...views[k]));
    if (instant) { cam.position.copy(to); ctl.target.copy(T0); ctl.update(); }
    else camAnim = {from: cam.position.clone(), to, ft: ctl.target.clone(), tt: T0.clone(), u: 0};
  }

  let grip = 'americana';
  function applyGrip(g) {
    grip = g; layout(GRIPS[g].roll); placePad(); clearTrail();
    $('p-grip').textContent = GRIPS[g].txt;
  }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t = .09, playing = !reduce, speed = .5, last = performance.now(), clock = 0, curPh = -1, angTxt = '';
  const PERIOD = 1.4;
  const playBtn = $('p-play');
  function setPlaying(p) { playing = p; playBtn.textContent = p ? 'Pausar' : 'Tocar'; }
  setPlaying(playing);
  playBtn.addEventListener('click', () => setPlaying(!playing));
  const spdTxt = () => { const t = speed.toLocaleString('pt-BR', {maximumFractionDigits: 2}); $('p-spdO').textContent = t + '×'; $('p-spd').setAttribute('aria-valuetext', t + ' vezes a velocidade normal'); };
  spdTxt();
  $('p-spd').addEventListener('input', e => { speed = +e.target.value; spdTxt(); });
  document.querySelectorAll('input[name=grip]').forEach(r => r.addEventListener('change', () => { if (r.checked) { applyGrip(r.value); goView(view); } }));
  $('p-tFul').addEventListener('change', e => { fulcrum.visible = e.target.checked; });
  $('p-tBack').addEventListener('change', e => { showBack = e.target.checked; });
  $('p-tTrail').addEventListener('change', e => { trail.visible = e.target.checked; });
  document.querySelectorAll('#p-cams button').forEach(b => b.addEventListener('click', () => goView(b.dataset.v)));
  document.querySelectorAll('#p-tl button').forEach(b => b.addEventListener('click', () => {
    t = PH[+b.dataset.i].go; setPlaying(false); clearTrail();
  }));

  const ro = new ResizeObserver(() => {
    const w = fig.clientWidth, h = fig.clientHeight;
    R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  });
  ro.observe(fig);

  applyGrip('americana');
  goView('aluno', true);

  function frame(now) {
    if (BB.route !== 'postura') { last = now; requestAnimationFrame(frame); return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now; clock += dt;
    if (playing) t = (t + dt * speed / PERIOD) % 1;
    const p = setPose(t);
    scene.updateMatrixWorld(true);
    if (playing) pushTrail();
    glow.scale.setScalar(6.5 + .9 * Math.sin(clock * 5));
    if (camAnim) {
      camAnim.u = Math.min(1, camAnim.u + dt / .7);
      const e = 1 - Math.pow(1 - camAnim.u, 3);
      cam.position.lerpVectors(camAnim.from, camAnim.to, e);
      ctl.target.lerpVectors(camAnim.ft, camAnim.tt, e);
      if (camAnim.u >= 1) camAnim = null;
    }
    ctl.update();
    R.render(scene, cam);
    const i = PH.findIndex(q => t >= q.a && t < q.b);
    if (i !== curPh && i >= 0) {
      curPh = i;
      $('p-phase').textContent = PH[i].n; $('p-tipT').textContent = PH[i].n; $('p-tipX').textContent = PH[i].tip;
      document.querySelectorAll('#p-tl button').forEach((b, j) => b.classList.toggle('on', j === i));
    }
    const a = 'Punho ' + (p.w >= 0 ? '+' : '−') + Math.abs(Math.round(p.w)) + '°';
    if (a !== angTxt) { angTxt = a; $('p-angle').textContent = a; }
    { const bs = document.querySelectorAll('#p-tl button'), k = PH.findIndex(q => t >= q.a && t < q.b), q = PH[Math.max(0, k)], b = bs[Math.max(0, k)];
      if (b) $('p-mark').style.left = (b.offsetLeft + b.offsetWidth * (t - q.a) / (q.b - q.a)) + 'px'; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

}
BB.init('postura', async () => {
  try {
    await load('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js');
    await load('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js');
    await load('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js');
  } catch (e) {}
  start();
  try { BBCorpo.start(); } catch (e) { console.error(e); }
  const list = document.querySelectorAll('#p-check input');
  /* navegação livre: o botão fica sempre ativo; sem a lista marcada, só um aviso discreto */
  /* a postura é concluída ao marcar as 4 caixas; depois de concluída, a lista já aparece marcada */
  const all = () => [...list].every(i => i.checked);
  if (BB.S.done.postura) list.forEach(i => { i.checked = true; });
  const goal = () => BB.goalLine('postura', {done: !!BB.S.done.postura, doneTxt: 'Postura concluída!', rule: 'Marque as ' + list.length + ' caixas da lista "Confira antes de seguir" para concluir a postura.',
    count: [...list].filter(i => i.checked).length + ' de ' + list.length + ' marcadas'});
  const sync = () => {
    document.getElementById('p-warn').hidden = all();
    if (all() && !BB.S.done.postura) { BB.S.done.postura = true; BB.save(); BB.doneMsg(document.getElementById('p-check').parentNode, 'postura', 'Postura concluída!'); }
    goal();
  };
  list.forEach(i => i.addEventListener('change', sync)); sync();
  document.getElementById('p-done').addEventListener('click', () => { location.hash = 'aula'; });
});
})();
