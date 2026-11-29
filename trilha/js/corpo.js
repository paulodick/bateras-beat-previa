/* Passo 1: corpo em 3D — banco, pad, braços e mãos, com ajustes e retorno de certo ou errado */
window.BBCorpo = (function () {
const $ = id => document.getElementById(id);
const S = {seat: 52, padH: 69, padX: 56, mode: 'sentado', tense: false, play: true};
const IDEAL = {seat: 52, padH: 69, padX: 56};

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
  const cam = new THREE.PerspectiveCamera(30, 1, 5, 2000);
  const ctl = new THREE.OrbitControls(cam, cv);
  ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.minDistance = 50; ctl.maxDistance = 460; ctl.enablePan = false;
  scene.add(new THREE.AmbientLight(0xfff1e0, .5));
  const key = new THREE.DirectionalLight(0xffffff, .82);
  key.position.set(140, 280, -110); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0005; key.shadow.normalBias = .5;
  Object.assign(key.shadow.camera, {left: -160, right: 160, top: 160, bottom: -160, near: 20, far: 700});
  scene.add(key); key.target.position.set(20, 40, 0); scene.add(key.target);

  /* estilo desenhado: 3 tons e contorno de tinta, como a mão */
  const GT = new THREE.DataTexture(new Uint8Array([105, 105, 105, 180, 180, 180, 235, 235, 235]), 3, 1, THREE.RGBFormat);
  GT.minFilter = GT.magFilter = THREE.NearestFilter; GT.generateMipmaps = false; GT.needsUpdate = true;
  const toon = c => new THREE.MeshToonMaterial({color: c, gradientMap: GT});
  const outline = w => new THREE.ShaderMaterial({uniforms: {c: {value: new THREE.Color(0x2a170c)}, w: {value: w}},
    vertexShader: 'uniform float w;void main(){vec3 p=position+normal*w;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}',
    fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.0);}', side: THREE.BackSide});
  const OL = outline(.38), OLm = outline(.22), OLh = outline(.13);
  function mk(geo, m, ol, parent) { const me = new THREE.Mesh(geo, m); me.castShadow = true; me.receiveShadow = true; if (ol) me.add(new THREE.Mesh(geo, ol)); if (parent) parent.add(me); return me; }
  function ellip(sx, sy, sz, seg) {
    const g = new THREE.SphereGeometry(1, seg || 32, Math.round((seg || 32) * .7)), p = g.attributes.position, n = g.attributes.normal, v = new V3(), q = new V3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz); q.set(v.x / sx, v.y / sy, v.z / sz).normalize(); n.setXYZ(i, q.x, q.y, q.z); }
    return g;
  }
  const smooth = (pts, t) => { for (let i = 0; i < pts.length - 1; i++) { const [a, va] = pts[i], [b, vb] = pts[i + 1]; if (t <= b) { const u = (t - a) / (b - a), k = (1 - Math.cos(Math.PI * u)) / 2; return va + (vb - va) * k; } } return pts[pts.length - 1][1]; };

  const skin = toon(0xe8ae84), nailM = toon(0xfbe0cf), shirt = toon(0xc1110e), shirtDk = toon(0x8f0d0b), pants = toon(0x2c2f3a), shoeUp = toon(0x1c1a1c), sole = toon(0xefe9e2),
    hair = toon(0x2a1b14), dark = toon(0x262529), cushion = toon(0x1b1a1d), chrome = toon(0xa9aab0), rubber = toon(0x111012), stickM = toon(0xe9c68a), beadM = toon(0xe2b673),
    padFace = toon(0x5a5b62), headRed = toon(0xd00018), white = toon(0xf5f1ee);
  const hl = {ok: toon(0x3ad07a), bad: toon(0xff4d5e)};

  /* tubo entre dois pontos (eixo y), com articulações */
  function Limb(r0, r1, mat, ol, joints) {
    const g = new THREE.Group(); scene.add(g);
    const geo = new THREE.CylinderGeometry(r1, r0, 1, 26, 1, false); geo.translate(0, .5, 0);
    const oge = new THREE.CylinderGeometry(r1, r0, 1, 26, 1, true); oge.translate(0, .5, 0);
    const tube = mk(geo, mat, null, g); tube.add(new THREE.Mesh(oge, ol || OL));
    const js = joints === false ? [] : [mk(new THREE.SphereGeometry(r0, 24, 16), mat, ol || OL, scene), mk(new THREE.SphereGeometry(r1, 24, 16), mat, ol || OL, scene)];
    const up = new V3(0, 1, 0);
    return {mat, set(a, b) { const d = b.clone().sub(a), L = Math.max(.01, d.length()); g.position.copy(a); g.quaternion.setFromUnitVectors(up, d.normalize()); tube.scale.set(1, L, 1); if (js.length) { js[0].position.copy(a); js[1].position.copy(b); } },
      tint(m) { tube.material = m; js.forEach(j => { j.material = m; }); }};
  }
  function tubeX(len, r0, r1) { const g = new THREE.CylinderGeometry(r1, r0, len, 24, 1, true); g.rotateZ(-Math.PI / 2); g.translate(len / 2, 0, 0); return g; }
  function seg(len, r0, r1, m) {
    const g = new THREE.Group(); mk(tubeX(len, r0, r1), m, OLh, g); mk(new THREE.SphereGeometry(r0, 20, 14), m, OLh, g);
    const e = new THREE.Group(); e.position.x = len; g.add(e); g.userData.end = e; return g;
  }

  /* ---------- mão com baqueta (a mesma da primeira cena) ---------- */
  const F = new V3(10.3, -3.9, -3.8), SD = new V3(.5, 0, -.866);
  function palmGeo() {
    const g = new THREE.SphereGeometry(1, 48, 32), p = g.attributes.position, n = g.attributes.normal, v = new V3(), q = new V3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const wx = Math.sign(v.x) * Math.pow(Math.abs(v.x), .6), wz = Math.sign(v.z) * Math.pow(Math.abs(v.z), .65), hw = 4.35 * (.78 + .22 * (wx + 1) / 2);
      p.setXYZ(i, 4.9 + 5.3 * wx, 1.5 * v.y + (v.y > 0 ? .3 * (1 - wz * wz) : 0), hw * wz);
      q.set(v.x / 5.3, v.y / 1.5, v.z / hw).normalize(); n.setXYZ(i, q.x, q.y, q.z);
    }
    return g;
  }
  function buildHand() {
    const hand = new THREE.Group();
    mk(palmGeo(), skin, OLh, hand);
    mk(ellip(3.2, 1.7, 1.9, 24), skin, OLh, hand).position.set(3.2, -.9, -2.9);
    mk(new THREE.SphereGeometry(2.62, 24, 16), skin, OLh, hand);
    const crossX = z => F.x + (z - F.z) * SD.x / SD.z;
    [[-2.6, 9.4, .98, 2.1, 2.6], [-.85, 9.8, 1.0, 1.85, 2.9], [.95, 9.7, .95, 1.85, 2.7], [2.65, 9.0, .82, 1.8, 2.2]].forEach(([z, bx, r, ax, l2]) => {
      const B = new V3(bx, -.2, z), C = new V3(crossX(z), F.y, z), A = new V3(C.x + ax, C.y - .15, z), v = A.clone().sub(B), l3 = l2 * .8, a1 = Math.atan2(v.y, v.x);
      const base = new THREE.Group(); base.position.copy(B); hand.add(base);
      const s1 = seg(v.length(), r, r * .93, skin), s2 = seg(l2, r * .93, r * .86, skin), s3 = seg(l3, r * .86, r * .78, skin);
      base.add(s1); s1.userData.end.add(s2); s2.userData.end.add(s3);
      mk(new THREE.SphereGeometry(r * .78, 18, 12), skin, OLh, s3.userData.end);
      mk(ellip(l3 * .38, r * .22, r * .58, 16), nailM, null, s3).position.set(l3 * .78, r * .66, 0);
      s1.rotation.z = a1; s2.rotation.z = -115 * D - a1; s3.rotation.z = -70 * D;
    });
    const TB = new V3(2.8, -.8, -3.2), TT = new V3(10, -2.2, -4.45), tx = TT.clone().sub(TB), tl = tx.length(); tx.normalize();
    const tup = new V3(0, 1, -.55).normalize(), ty = tup.clone().addScaledVector(tx, -tup.dot(tx)).normalize(), tz = new V3().crossVectors(tx, ty);
    const tb = new THREE.Group(); tb.position.copy(TB); tb.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(tx, ty, tz)); hand.add(tb);
    const t1 = seg(tl * .56, 1.32, 1.18, skin), t2 = seg(tl * .44, 1.18, 1.02, skin);
    tb.add(t1); t1.userData.end.add(t2); t2.rotation.z = -6 * D;
    mk(new THREE.SphereGeometry(1.02, 18, 12), skin, OLh, t2.userData.end);
    mk(ellip(tl * .17, .26, .72, 16), nailM, null, t2).position.set(tl * .34, .86, 0);
    return hand;
  }
  const m4 = new THREE.Matrix4();
  function basis(d) { const x = d.clone().normalize(), upv = new V3(0, 1, 0), y = upv.sub(x.clone().multiplyScalar(upv.dot(x))).normalize(), z = new V3().crossVectors(x, y); return new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(x, y, z)); }
  function HandStick(side) {
    const g = new THREE.Group(), inner = new THREE.Group(); scene.add(g); g.add(inner);
    if (side < 0) inner.scale.z = -1;
    const hand = buildHand(); hand.rotation.set(45 * D, -60 * D, 0);
    hand.position.copy(F.clone().applyEuler(hand.rotation)).negate(); inner.add(hand);
    mk(tubeX(40, .8, .44), stickM, OLh, inner).position.x = -13;
    mk(ellip(.35, .8, .8, 16), stickM, OLh, inner).position.x = -13;
    mk(tubeX(1.8, .84, .83), dark, OLh, inner).position.x = -10;
    mk(ellip(.95, .62, .62, 16), beadM, OLh, inner).position.x = 27.2;
    const wl = hand.position.clone(); if (side < 0) wl.z = -wl.z;
    const band = mk(new THREE.CylinderGeometry(3.3, 3.3, 2.8, 26, 1, true), dark, OLh, scene);
    const line = mk(new THREE.CylinderGeometry(3.36, 3.36, .55, 26, 1, true), headRed, null, scene);
    return {
      wristFor(d, Fp) { return Fp.clone().add(wl.clone().applyQuaternion(basis(d))); },
      place(d, W, foreDir) {
        const q = basis(d); g.quaternion.copy(q); g.position.copy(W).sub(wl.clone().applyQuaternion(q));
        const fd = foreDir.clone().normalize(), up = new V3(0, 1, 0);
        [band, line].forEach(b => { b.quaternion.setFromUnitVectors(up, fd); b.position.copy(W).addScaledVector(fd, -3.4); });
      }
    };
  }

  /* ---------- banco ---------- */
  const throne = new THREE.Group(); scene.add(throne);
  const seatG = new THREE.Group(); throne.add(seatG);
  mk(new THREE.CylinderGeometry(17, 16.4, 6.5, 48), cushion, OL, seatG).position.y = -3.6;
  mk(ellip(17, 3, 17, 40), cushion, OL, seatG).position.y = -.4;
  const pip = mk(new THREE.TorusGeometry(16.9, .7, 10, 64), dark, null, seatG); pip.rotation.x = Math.PI / 2; pip.position.y = -.9;
  mk(new THREE.CylinderGeometry(9, 10, 2.2, 32), chrome, OLm, seatG).position.y = -8;
  const post = mk(new THREE.CylinderGeometry(1.9, 1.9, 1, 16), chrome, OLm, throne);
  const clamp = mk(new THREE.CylinderGeometry(2.8, 2.8, 4.5, 20), dark, OLm, throne);
  const kn = mk(new THREE.CylinderGeometry(.6, .6, 3, 10), chrome, null, clamp); kn.rotation.x = Math.PI / 2; kn.position.z = 3.6;
  mk(ellip(1.7, 1.7, 1.2, 16), dark, OLm, clamp).position.z = 5.4;
  mk(new THREE.CylinderGeometry(2.6, 2.6, 5, 20), chrome, OLm, throne).position.y = 24;
  function tripod(rig, hubY, r, braceY) {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + .5, out = new V3(Math.cos(a) * r, .8, Math.sin(a) * r), hub = new V3(0, hubY, 0);
      const leg = Limb(1.25, 1.25, chrome, OLm, false); rig.legs.push([leg, hub, out]);
      const foot = mk(ellip(2.2, 1.4, 2.2, 14), rubber, OLm, scene); rig.feet.push([foot, out.clone().setY(1.2)]);
      const mid = hub.clone().lerp(out, .55), b0 = new V3(0, braceY, 0);
      rig.legs.push([Limb(.8, .8, chrome, OLm, false), b0, mid]);
    }
  }
  const throneRig = {legs: [], feet: [], at: new V3(0, 0, 0)}; tripod(throneRig, 24, 30, 12);
  /* suporte e pad */
  const padG = new THREE.Group(); scene.add(padG);
  mk(new THREE.CylinderGeometry(15, 15.5, 3.4, 56), dark, OL, padG);
  mk(new THREE.CylinderGeometry(13.6, 13.6, .5, 56), padFace, null, padG).position.y = 1.8;
  const rim = mk(new THREE.TorusGeometry(14.6, .55, 10, 64), toon(0x3b3b40), null, padG); rim.rotation.x = Math.PI / 2; rim.position.y = 1.7;
  const basket = [0, 1, 2].map(i => [Limb(.7, .7, chrome, OLm, false), i * 2.094 + .2]);
  const padPost = mk(new THREE.CylinderGeometry(1.4, 1.4, 1, 14), chrome, OLm, scene);
  const tilt = mk(ellip(2.4, 2.4, 2.4, 16), dark, OLm, scene);
  const padRig = {legs: [], feet: [], at: new V3()}; tripod(padRig, 20, 24, 9);
  /* chão: tapete com borda vermelha */
  const rug = mk(new THREE.CircleGeometry(100, 72), toon(0x231417), null, scene); rug.rotation.x = -Math.PI / 2; rug.position.set(18, .15, 0); rug.castShadow = false;
  const rugB = mk(new THREE.RingGeometry(92, 100, 72), toon(0x7a1418), null, scene); rugB.rotation.x = -Math.PI / 2; rugB.position.set(18, .2, 0); rugB.castShadow = false;
  const spot = new THREE.Mesh(new THREE.CircleGeometry(190, 64), new THREE.MeshBasicMaterial({map: radTex([[0, 'rgba(140,40,45,.45)'], [.6, 'rgba(70,25,28,.18)'], [1, 'rgba(0,0,0,0)']], 256), transparent: true, depthWrite: false}));
  spot.rotation.x = -Math.PI / 2; spot.position.set(20, .05, 0); scene.add(spot);

  /* ---------- corpo ---------- */
  function torsoGeo() {
    const g = new THREE.CylinderGeometry(1, 1, 1, 56, 30, false), p = g.attributes.position, v = new V3();
    const W = [[0, 14.2], [.22, 12.8], [.5, 15.8], [.7, 17.8], [.86, 19.2], [.94, 16], [1, 6.5]];
    const Dp = [[0, 9.6], [.22, 8.8], [.5, 10.6], [.7, 11.4], [.86, 9.6], [.94, 7.8], [1, 5.2]];
    const Cx = [[0, 0], [.6, 1.6], [.86, .2], [1, -.5]];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const t = v.y + .5, rr = Math.hypot(v.x, v.z);
      p.setXYZ(i, v.x * smooth(Dp, t) + smooth(Cx, t) * Math.min(1, rr), t * 50, v.z * smooth(W, t));
    }
    g.computeVertexNormals(); return g;
  }
  const torso = mk(torsoGeo(), shirt, OL, scene);
  const collar = mk(new THREE.TorusGeometry(1, .16, 10, 40), shirtDk, null, torso); collar.rotation.x = Math.PI / 2; collar.scale.set(5.6, 7.2, 5.6); collar.position.set(-.3, 49.4, 0);
  const hem = mk(new THREE.TorusGeometry(1, .07, 8, 48), shirtDk, null, torso); hem.rotation.x = Math.PI / 2; hem.scale.set(9.9, 14.5, 14.5); hem.position.y = 2;
  (function logo() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 220; const x = c.getContext('2d');
    x.fillStyle = '#f5f1ee'; x.font = '700 120px "Bebas Neue", "Arial Narrow", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const tw = x.measureText('BATERAS BEAT').width; if (tw > 980) x.font = Math.floor(120 * 980 / tw) + 'px "Bebas Neue", "Arial Narrow", Impact, sans-serif';
    x.fillText('BATERAS BEAT', 512, 116);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(15, 3.2), new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false}));
    m.position.set(14.4, 34, 0); m.rotation.y = Math.PI / 2; m.scale.setScalar(.86); torso.add(m);
  })();
  const pelvis = mk(ellip(11.5, 9.5, 15.2, 36), pants, OL, scene);
  const belt = mk(new THREE.TorusGeometry(1, .09, 8, 48), dark, null, scene); belt.scale.set(10.4, 14.6, 14.6);
  const neck = Limb(5, 4.6, skin);
  const headG = new THREE.Group(); scene.add(headG);
  mk(ellip(9.6, 11, 9.2, 40), skin, OL, headG);
  mk(ellip(6.8, 5.2, 7.4, 28), skin, OL, headG).position.set(2.6, -5.4, 0);
  mk(ellip(1.6, 2.4, 1.3, 16), skin, OLm, headG).position.set(9.6, -1.2, 0);
  [1, -1].forEach(s => { mk(ellip(1.6, 2.8, 1.2, 16), skin, OLm, headG).position.set(-.6, -.6, 9.2 * s); });
  const hairMesh = mk(new THREE.SphereGeometry(10.1, 40, 20, 0, Math.PI * 2, 0, Math.PI * .46), hair, OL, headG); hairMesh.scale.set(1.04, 1.12, 1.0); hairMesh.rotation.z = .35; hairMesh.position.set(-1, .8, 0);
  const hband = mk(new THREE.TorusGeometry(10.6, .9, 10, 40, Math.PI), headRed, OLm, headG); hband.rotation.y = Math.PI / 2; hband.position.set(-1, 1, 0);
  [1, -1].forEach(s => { const cup = mk(new THREE.CylinderGeometry(3.6, 3.6, 2.6, 28), dark, OLm, headG); cup.rotation.x = Math.PI / 2; cup.position.set(-1, -.8, 10.6 * s); mk(new THREE.CylinderGeometry(2.6, 2.6, .4, 24), headRed, null, cup).position.y = 1.4 * s; });

  const legs = [1, -1].map(s => {
    const shoe = new THREE.Group(); scene.add(shoe);
    mk(ellip(13.2, 1.6, 5.4, 32), sole, OLm, shoe).position.set(5, -6.4, 0);
    mk(ellip(11.6, 4.4, 4.9, 32), shoeUp, OLm, shoe).position.set(4.2, -3.8, 0);
    mk(ellip(4.6, 2.6, 4.7, 24), shoeUp, OLm, shoe).position.set(12.2, -4.8, 0);
    for (let i = 0; i < 3; i++) mk(new THREE.BoxGeometry(.5, .4, 4.2), white, null, shoe).position.set(5 + i * 2.2, -.2 - i * .4, 0);
    return {s, thigh: Limb(8.6, 6.6, pants), shin: Limb(6.3, 4.7, pants), cuff: Limb(5.3, 5.1, pants, OLm, false), sock: Limb(3.6, 3.6, white, OLm, false), shoe};
  });
  const arms = [1, -1].map(s => ({s, delt: mk(new THREE.SphereGeometry(6.6, 26, 18), shirt, OL, scene), sleeve: Limb(6.4, 5.8, shirt, OL, false),
    up: Limb(5, 4.3, skin), fore: Limb(4.2, 2.95, skin), hs: HandStick(s)}));

  const ik = (a, b, L1, L2, pole) => {
    const d = b.clone().sub(a); let len = d.length(); const dir = d.clone().normalize();
    len = Math.min(len, L1 + L2 - .01); len = Math.max(len, Math.abs(L1 - L2) + .01);
    const x = (L1 * L1 - L2 * L2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
    const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    return {mid: a.clone().add(dir.clone().multiplyScalar(x)).add(p.multiplyScalar(h)), end: a.clone().add(dir.multiplyScalar(len))};
  };
  const placeRig = rig => { rig.legs.forEach(([l, a, b]) => l.set(a.clone().add(rig.at), b.clone().add(rig.at))); rig.feet.forEach(([f, p]) => f.position.copy(p).add(rig.at)); };

  let M = {};
  function pose(time) {
    const seat = S.seat, padY = S.padH, padX = S.padX;
    seatG.position.y = seat; post.scale.y = seat - 26; post.position.y = 26 + (seat - 26) / 2 - 8; clamp.position.y = 26 + (seat - 26) * .55;
    placeRig(throneRig);
    padRig.at.set(padX, 0, 0); placeRig(padRig);
    padG.position.set(padX, padY - 1.7, 0);
    padPost.scale.y = padY - 14; padPost.position.set(padX, (padY - 14) / 2 + 4, 0); tilt.position.set(padX, padY - 10, 0);
    basket.forEach(([l, a]) => l.set(new V3(padX, padY - 10, 0), new V3(padX + Math.cos(a) * 11, padY - 3.2, Math.sin(a) * 11)));
    const lean = (S.tense ? 2 : 8) * D, P = new V3(2, seat + 9, 0);
    pelvis.position.copy(P); belt.position.copy(P).add(new V3(0, 6.5, 0)); belt.rotation.set(Math.PI / 2, 0, 0);
    torso.position.copy(P).add(new V3(0, 3, 0)); torso.rotation.set(0, 0, -lean); torso.updateMatrixWorld(true);
    const up = new V3(Math.sin(lean), Math.cos(lean), 0);
    const N = torso.localToWorld(new V3(-.3, 50, 0)), Hc = N.clone().add(up.clone().multiplyScalar(15));
    neck.set(N.clone().addScaledVector(up, -3), Hc.clone().addScaledVector(up, -7));
    headG.position.copy(Hc); headG.rotation.set(0, 0, -lean * .5 + (S.mode === 'maos' ? -.25 : -.12));
    const navel = P.y + 16;
    let thighAng = 0;
    legs.forEach(l => {
      const hip = new V3(P.x, P.y - 1, 8.6 * l.s), ank = new V3(P.x + 44, 9.5, 13 * l.s);
      const r = ik(hip, ank, 44, 45, new V3(.3, 1, 0));
      l.thigh.set(hip, r.mid); l.shin.set(r.mid, r.end);
      const sd = r.end.clone().sub(r.mid).normalize();
      l.cuff.set(r.end.clone().addScaledVector(sd, -5), r.end.clone().addScaledVector(sd, -1.5));
      l.sock.set(r.end.clone().addScaledVector(sd, -2), r.end.clone().addScaledVector(sd, 1.5));
      l.shoe.position.copy(r.end).setY(Math.max(7, r.end.y));
      thighAng = Math.atan2(r.mid.y - hip.y, r.mid.x - hip.x) / D;
    });
    const raise = S.tense ? 6 : 0, met = {};
    arms.forEach((a, i) => {
      const sh = torso.localToWorld(new V3(-1, 44.5, 17.8 * a.s)).add(new V3(0, raise, 0));
      a.delt.position.copy(sh).add(new V3(0, 1.2, 0));
      const T = new V3(padX + 1, padY + 1.5, 3.5 * a.s), d0 = new V3(1, -.25, -.32 * a.s).normalize();
      const Fp = T.clone().addScaledVector(d0, -27.2), W = a.hs.wristFor(d0, Fp);
      const pole = S.tense ? new V3(-.1, -.3, 1.2 * a.s) : new V3(-.35, -1, .18 * a.s);
      const r = ik(sh, W, 29, 26, pole);
      a.up.set(sh, r.mid); a.fore.set(r.mid, r.end);
      a.sleeve.set(sh.clone().add(new V3(0, 1, 0)), sh.clone().lerp(r.mid, .42));
      const ph = (time + (i === 0 ? 0 : .5)) % 1, lift = S.play ? (ph < .5 ? 26 * Math.sin(Math.PI * ph * 2) : 0) : 18;
      const axis = new V3().crossVectors(d0, new V3(0, 1, 0)).normalize();
      a.hs.place(d0.clone().applyAxisAngle(axis, Math.max(0, lift) * D), r.end, r.end.clone().sub(r.mid));
      if (i === 0) {
        const uv = r.mid.clone().sub(sh), fv = r.end.clone().sub(r.mid);
        met.upAng = Math.acos(Math.max(-1, Math.min(1, -uv.y / uv.length()))) / D;
        met.foreAng = Math.atan2(fv.y, Math.hypot(fv.x, fv.z)) / D;
        met.flare = Math.abs(r.mid.z) - Math.abs(sh.z);
        met.elbowFwd = r.mid.x - sh.x;
      }
    });
    M = {thighAng, padRel: padY - navel, ...met};
  }

  /* ---------- avaliação ---------- */
  function judge() {
    const out = {}, t = M.thighAng, pr = M.padRel;
    out.seat = t > 2 ? ['bad', 'Banco baixo: os joelhos ficam acima do quadril e travam as pernas.'] : t < -16 ? ['bad', 'Banco alto: os pés perdem apoio e as costas se curvam.'] : ['ok', 'Altura certa: coxas paralelas ao chão ou levemente para baixo.'];
    out.padH = pr > -1 ? ['bad', 'Pad alto: os ombros sobem para alcançar.'] : pr < -18 ? ['bad', 'Pad baixo: você se curva para a frente.'] : ['ok', 'Altura certa: pouco abaixo do umbigo.'];
    out.padX = M.elbowFwd > 4 ? ['bad', 'Pad longe: o braço estica e perde o rebote.'] : M.elbowFwd < -11 ? ['bad', 'Pad perto: os cotovelos vão para trás do corpo.'] : ['ok', 'Distância certa: cotovelos ao lado do corpo.'];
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
    const L = [], f = v => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v));
    if (S.mode === 'sentado') L.push([j.seat[0], 'Coxas: ' + f(M.thighAng) + '°', j.seat[1]]);
    if (S.mode === 'pad') { L.push([j.padH[0], 'Pad ' + Math.abs(Math.round(M.padRel)) + ' cm ' + (M.padRel < 0 ? 'abaixo' : 'acima') + ' do umbigo', j.padH[1]]); L.push([j.padX[0], 'Antebraço: ' + f(M.foreAng) + '° com o pad', j.padX[1]]); }
    if (S.mode === 'bracos') L.push([j.arms[0], 'Braço: ' + Math.round(M.upAng) + '° da vertical', j.arms[1]]);
    if (S.mode === 'maos') L.push(['ok', 'Baquetas em V', 'Pegada americana: ponto de apoio entre o polegar e o indicador, dedos de trás enrolados sem apertar. Uma mão de cada vez: D, E, D, E.']);
    const box = $('c-fb'); box.innerHTML = '';
    L.forEach(([st, a, b]) => { const d = document.createElement('div'); d.className = 'fb ' + st; const s = document.createElement('b'); s.textContent = a; const p = document.createElement('span'); p.textContent = b; d.append(s, p); box.appendChild(d); });
  }

  const VIEWS = {sentado: {pos: [25, 100, -340], tgt: [20, 64, 0]}, pad: {pos: [215, 155, -205], tgt: [25, 72, 0]}, bracos: {pos: [270, 135, 0], tgt: [15, 92, 0]}, maos: {pos: [118, 150, -82], tgt: [28, 80, 0]}};
  let anim = null;
  function goView(k, instant) {
    const v = VIEWS[k], to = new V3(...v.pos), tt = new V3(...v.tgt);
    if (instant) { cam.position.copy(to); ctl.target.copy(tt); ctl.update(); } else anim = {f: cam.position.clone(), t: to, ff: ctl.target.clone(), tt, u: 0};
  }
  const TXT = {
    sentado: ['Sentado', 'Banco na altura em que as coxas ficam paralelas ao chão ou levemente inclinadas para baixo. Pés inteiros no chão e costas retas, sem endurecer. Mexa na altura e veja a coxa mudar de cor.'],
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
    const r = $(id), o = $(id + 'O'), show = () => { o.textContent = S[k] + ' ' + unit; };
    r.value = S[k]; show(); r.addEventListener('input', () => { S[k] = +r.value; show(); });
    return () => { r.value = S[k]; show(); };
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
