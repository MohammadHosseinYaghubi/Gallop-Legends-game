// ============================================================
// world3d.js — renderer, environment, track construction,
// particles, weather
// ============================================================
import * as THREE from '../vendor/three.module.js';
import { clamp, lerp, rand, randInt, seededRNG, choice } from './config.js';

// ------------------------------------------------------------
// Renderer
// ------------------------------------------------------------
export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, powerPreference: 'high-performance', alpha: false
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  return renderer;
}

export function applyQuality(renderer, scene, quality) {
  const dpr = window.devicePixelRatio || 1;
  if (quality === 'low') {
    renderer.setPixelRatio(Math.min(dpr, 1));
    renderer.shadowMap.enabled = false;
    scene.fog && (scene.fog.near = 60, scene.fog.far = 220);
  } else if (quality === 'medium') {
    renderer.setPixelRatio(Math.min(dpr, 1.5));
    renderer.shadowMap.enabled = true;
    if (scene.fog) { scene.fog.near = 120; scene.fog.far = 420; }
  } else {
    renderer.setPixelRatio(Math.min(dpr, 2));
    renderer.shadowMap.enabled = true;
    if (scene.fog) { scene.fog.near = 180; scene.fog.far = 620; }
  }
  scene.traverse(o => { if (o.isMesh && o.material) o.material.needsUpdate = true; });
}

// ------------------------------------------------------------
// Track path — arc-length sampled closed spline
// ------------------------------------------------------------
export class TrackPath {
  constructor(points, closed = true, samples = 800) {
    const pts = points.map(p => new THREE.Vector3(p[0], 0, p[1]));
    this.curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal', 0.5);
    this.length = this.curve.getLength();
    this.N = samples;
    this.samples = this.curve.getSpacedPoints(this.N);
    this.ds = this.length / this.N;
    this._p = new THREE.Vector3();
    this._t = new THREE.Vector3();
    this._n = new THREE.Vector3();
  }

  wrap(s) {
    const L = this.length;
    return ((s % L) + L) % L;
  }

  idx(s) { return this.wrap(s) / this.ds; }

  sampleAt(s, out = {}) {
    const f = this.idx(s);
    const i = Math.floor(f) % this.N;
    const t = f - Math.floor(f);
    const a = this.samples[i];
    const b = this.samples[(i + 1) % this.N];
    const pos = out.pos || new THREE.Vector3();
    pos.copy(a).lerp(b, t);
    const prev = this.samples[(i - 1 + this.N) % this.N];
    const next = this.samples[(i + 2) % this.N];
    const tan = out.tan || new THREE.Vector3();
    tan.copy(next).sub(prev).setY(0).normalize();
    const nor = out.nor || new THREE.Vector3();
    nor.set(tan.z, 0, -tan.x);
    out.pos = pos; out.tan = tan; out.nor = nor;
    out.angle = Math.atan2(tan.x, tan.z);
    return out;
  }

  // curvature: radians of heading change per meter (approx)
  curvatureAt(s, window = 12) {
    const a = this.sampleAt(s - window, {});
    const b = this.sampleAt(s + window, {});
    const cross = a.tan.x * b.tan.z - a.tan.z * b.tan.x;
    const dot = a.tan.x * b.tan.x + a.tan.z * b.tan.z;
    const ang = Math.atan2(cross, dot);
    return Math.abs(ang) / (window * 2 * this.ds);
  }

  // point at distance s and lateral offset n
  pointAt(s, n, out = new THREE.Vector3()) {
    const sm = this.sampleAt(s, this._tmp || (this._tmp = {}));
    out.copy(sm.pos).addScaledVector(sm.nor, n);
    out.y = 0;
    return out;
  }

  directionAt(s, out = new THREE.Vector3()) { return this.sampleAt(s, {}).tan.copy(out); }
}

// ------------------------------------------------------------
// Sky + lighting
// ------------------------------------------------------------
const WEATHER = {
  clear: { sky: 0x87c5ec, fog: [0xaad4f0, 180, 620], sun: 0xfff2d8, sunI: 2.6, hemiI: 1.0, amb: 0.35, clouds: 8 },
  sunset: { sky: 0xf0a05a, fog: [0xf0b070, 140, 520], sun: 0xffb060, sunI: 2.2, hemiI: 0.85, amb: 0.3, clouds: 10 },
  cloudy: { sky: 0x9fb2c2, fog: [0xa8b6c2, 110, 420], sun: 0xd8e2ec, sunI: 1.4, hemiI: 0.95, amb: 0.45, clouds: 14 },
  rain: { sky: 0x6e7d8c, fog: [0x78889a, 80, 320], sun: 0xa8b8c8, sunI: 0.9, hemiI: 0.8, amb: 0.5, clouds: 18 }
};

export function setupSky(scene, weather, quality = 'medium') {
  const w = WEATHER[weather] || WEATHER.clear;
  scene.background = new THREE.Color(w.sky);
  scene.fog = new THREE.Fog(w.fog[0], w.fog[1], w.fog[2]);

  const hemi = new THREE.HemisphereLight(w.sky, 0x4a5a3a, w.hemiI);
  scene.add(hemi);
  const amb = new THREE.AmbientLight(0xffffff, w.amb);
  scene.add(amb);

  const sun = new THREE.DirectionalLight(w.sun, w.sunI);
  sun.position.set(120, 180, 80);
  sun.castShadow = true;
  const shadowSize = quality === 'high' ? 2048 : 1024;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  const ext = quality === 'low' ? 90 : 130;
  sun.shadow.camera.left = -ext; sun.shadow.camera.right = ext;
  sun.shadow.camera.top = ext; sun.shadow.camera.bottom = -ext;
  sun.shadow.camera.near = 20; sun.shadow.camera.far = 500;
  sun.shadow.bias = -0.0012;
  scene.add(sun);
  scene.add(sun.target);
  return { sun, hemi, amb, weatherDef: w };
}

// ------------------------------------------------------------
// Canvas textures
// ------------------------------------------------------------
function canvasTex(size, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function grassTexture(base = '#5f8f3f', fleck = '#4a7a30') {
  return canvasTex(256, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = Math.random() < 0.5 ? fleck : base;
      g.globalAlpha = rand(0.25, 0.7);
      g.fillRect(Math.random() * s, Math.random() * s, rand(1, 3), rand(1, 4));
    }
    g.globalAlpha = 1;
  }, 40);
}

export function trackTexture() {
  return canvasTex(256, (g, s) => {
    const grad = g.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, '#8a6a42'); grad.addColorStop(0.5, '#9c7c50'); grad.addColorStop(1, '#8a6a42');
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = Math.random() < 0.5 ? '#7a5c38' : '#ab8a5c';
      g.globalAlpha = rand(0.2, 0.55);
      g.fillRect(Math.random() * s, Math.random() * s, rand(1, 3), rand(1, 3));
    }
    g.globalAlpha = 1;
    // edge lines
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fillRect(0, 0, 6, s); g.fillRect(s - 6, 0, 6, s);
  }, 1);
}

function radialTex(inner = 'rgba(255,255,255,0.9)', outer = 'rgba(255,255,255,0)') {
  return canvasTex(64, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    gr.addColorStop(0, inner); gr.addColorStop(1, outer);
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  });
}
export const softParticleTex = () => radialTex();

// ------------------------------------------------------------
// Track meshes
// ------------------------------------------------------------
export function buildTrackMesh(path, def, quality) {
  const group = new THREE.Group();
  const W = def.width;
  const N = path.N;
  const positions = [], uvs = [], indices = [];
  const tmp = {};
  for (let i = 0; i <= N; i++) {
    const s = i * path.ds;
    path.sampleAt(s, tmp);
    const l = tmp.pos.clone().addScaledVector(tmp.nor, -W / 2);
    const r = tmp.pos.clone().addScaledVector(tmp.nor, W / 2);
    positions.push(l.x, 0.03, l.z, r.x, 0.03, r.z);
    uvs.push(0, i * path.ds / 12, 1, i * path.ds / 12);
    if (i < N) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const tex = trackTexture();
  const mat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  group.add(mesh);

  // rails
  const postGeo = new THREE.BoxGeometry(0.18, 1.1, 0.18);
  const railGeo = new THREE.BoxGeometry(0.1, 0.12, 1);
  const postMat = new THREE.MeshLambertMaterial({ color: 0xf0ead8 });
  const railMat = new THREE.MeshLambertMaterial({ color: 0xe8e0cc });
  const step = Math.max(4, Math.round(N / 110));
  const postCount = Math.ceil(N / step) * 2;
  const posts = new THREE.InstancedMesh(postGeo, postMat, postCount);
  const rails = new THREE.InstancedMesh(railGeo, railMat, postCount);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  let pi = 0;
  for (let i = 0; i < N; i += step) {
    const s = i * path.ds;
    path.sampleAt(s, tmp);
    for (const side of [-1, 1]) {
      const p = tmp.pos.clone().addScaledVector(tmp.nor, side * (W / 2 + 0.4));
      pos.set(p.x, 0.55, p.z);
      q.setFromEuler(new THREE.Euler(0, tmp.angle, 0));
      m4.compose(pos, q, sc.set(1, 1, 1));
      posts.setMatrixAt(pi, m4);
      // rail to next post
      const s2 = s + step * path.ds;
      path.sampleAt(s2, tmp);
      const p2 = tmp.pos.clone().addScaledVector(tmp.nor, side * (W / 2 + 0.4));
      const mid = p.clone().add(p2).multiplyScalar(0.5);
      const len = p.distanceTo(p2);
      const ang = Math.atan2(p2.x - p.x, p2.z - p.z);
      pos.set(mid.x, 1.02, mid.z);
      q.setFromEuler(new THREE.Euler(0, ang, 0));
      m4.compose(pos, q, sc.set(1, 1, len));
      rails.setMatrixAt(pi, m4);
      pi++;
    }
  }
  posts.count = pi; rails.count = pi;
  posts.instanceMatrix.needsUpdate = true;
  rails.instanceMatrix.needsUpdate = true;
  posts.castShadow = rails.castShadow = quality !== 'low';
  group.add(posts, rails);

  // start / finish arch
  const startG = new THREE.Group();
  path.sampleAt(0, tmp);
  const sp = tmp.pos;
  const ang0 = tmp.angle;
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), new THREE.MeshLambertMaterial({ color: 0xc8452f }));
    const p = sp.clone().addScaledVector(tmp.nor, side * (W / 2 + 1));
    post.position.set(p.x, 3.5, p.z);
    post.castShadow = true;
    startG.add(post);
  }
  const banner = new THREE.Mesh(new THREE.BoxGeometry(W + 3, 1.4, 0.3), new THREE.MeshLambertMaterial({ color: 0xe8b53a }));
  banner.position.set(sp.x, 6.6, sp.z);
  banner.rotation.y = ang0;
  banner.castShadow = true;
  startG.add(banner);
  // checkered strip on the ground
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.6), new THREE.MeshLambertMaterial({ map: checkerTex() }));
  strip.rotation.x = -Math.PI / 2;
  strip.rotation.z = -ang0;
  strip.position.set(sp.x, 0.055, sp.z);
  startG.add(strip);
  group.add(startG);

  // distance marker every 10%
  for (let i = 1; i < 10; i++) {
    const s = path.length * i / 10;
    path.sampleAt(s, tmp);
    const p = tmp.pos.clone().addScaledVector(tmp.nor, W / 2 + 1.2);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 0.15), new THREE.MeshLambertMaterial({ color: 0xf6eeda }));
    board.position.set(p.x, 0.9, p.z);
    board.rotation.y = tmp.angle;
    group.add(board);
  }

  return group;
}

function checkerTex() {
  return canvasTex(64, (g, s) => {
    const n = 8, c = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = (x + y) % 2 ? '#111' : '#fff';
      g.fillRect(x * c, y * c, c, c);
    }
  });
}

// ------------------------------------------------------------
// Checkpoint gates
// ------------------------------------------------------------
export function buildCheckpoints(path, width = 14) {
  const group = new THREE.Group();
  const list = [];
  const tmp = {};
  [0.25, 0.5, 0.75].forEach((fraction, index) => {
    const s = path.length * fraction;
    path.sampleAt(s, tmp);
    const gate = new THREE.Group();
    gate.position.copy(tmp.pos);
    gate.rotation.y = tmp.angle;
    const postMat = new THREE.MeshLambertMaterial({ color: index === 1 ? 0xe8b53a : 0x3a7bd0 });
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.4, 0.24), postMat);
      post.position.set(side * (width / 2 + 0.5), 1.7, 0);
      post.castShadow = true;
      gate.add(post);
    }
    const banner = new THREE.Mesh(new THREE.BoxGeometry(width + 1, 0.65, 0.18), postMat);
    banner.position.set(0, 3.25, 0);
    banner.castShadow = true;
    gate.add(banner);
    group.add(gate);
    list.push({ s, index, group: gate });
  });
  return { group, list };
}

// ------------------------------------------------------------
// Obstacles
// ------------------------------------------------------------
export function buildObstacles(path, def) {
  const group = new THREE.Group();
  const list = [];
  const tmp = {};
  for (const o of def.obstacles) {
    const s = o.at * path.length;
    path.sampleAt(s, tmp);
    const g = new THREE.Group();
    const center = tmp.pos.clone().addScaledVector(tmp.nor, o.lane || 0);
    g.position.set(center.x, 0, center.z);
    g.rotation.y = tmp.angle;
    const w = o.w || 8;

    if (o.type === 'fence') {
      // With rotation.y = tmp.angle, local +Z follows the track tangent and
      // local +X follows its normal. Span fences on X so they cross the track,
      // just like the checkpoint gates, instead of running parallel to it.
      const postMat = new THREE.MeshLambertMaterial({ color: 0xf0ead8 });
      const plankMat = new THREE.MeshLambertMaterial({ color: 0xc8452f });
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.15, 0.22), postMat);
        post.position.set(side * w / 2, 0.57, 0);
        post.castShadow = true;
        g.add(post);
      }
      for (let i = 0; i < 3; i++) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.16, 0.14), i === 1 ? plankMat : postMat);
        plank.position.set(0, 0.35 + i * 0.28, 0);
        plank.castShadow = true;
        g.add(plank);
      }
      // flag
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.4), new THREE.MeshLambertMaterial({ color: 0xe8b53a, side: THREE.DoubleSide }));
      flag.position.set(0, 1.5, 0);
      g.add(flag);
    } else if (o.type === 'water') {
      const geo = new THREE.CircleGeometry(w / 2, 20);
      const mat = new THREE.MeshLambertMaterial({ color: 0x3a7bd0, transparent: true, opacity: 0.82 });
      const puddle = new THREE.Mesh(geo, mat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.y = 0.06;
      puddle.scale.set(1, 1.5, 1);
      g.add(puddle);
      const shine = new THREE.Mesh(new THREE.CircleGeometry(w / 4, 14), new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.5 }));
      shine.rotation.x = -Math.PI / 2;
      shine.position.set(-w / 6, 0.075, 0);
      g.add(shine);
    } else if (o.type === 'mud') {
      const geo = new THREE.CircleGeometry(w / 2, 18);
      const mat = new THREE.MeshLambertMaterial({ color: 0x5a4028 });
      const patch = new THREE.Mesh(geo, mat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.y = 0.055;
      patch.scale.set(1, 1.6, 1);
      patch.receiveShadow = true;
      g.add(patch);
      for (let i = 0; i < 7; i++) {
        const lump = new THREE.Mesh(new THREE.SphereGeometry(rand(0.15, 0.4), 6, 5), new THREE.MeshLambertMaterial({ color: 0x4a3420 }));
        lump.position.set(rand(-w / 3, w / 3), 0.08, rand(-w / 3, w / 3));
        lump.scale.y = 0.4;
        g.add(lump);
      }
    }
    group.add(g);
    list.push({ ...o, s, lane: o.lane || 0, w, group: g, passed: false });
  }
  return { group, list };
}

// ------------------------------------------------------------
// Environment
// ------------------------------------------------------------
export function buildEnvironment(path, def, quality) {
  const g = new THREE.Group();
  const sc = def.scenery || {};
  const rng = seededRNG(def.id.charCodeAt(0) * 7919 + def.id.length * 104729);
  const W = def.width;
  const tmp = {};

  // ground plane
  const groundMat = new THREE.MeshLambertMaterial({ map: grassTexture('#' + def.ground.toString(16).padStart(6, '0')) });
  groundMat.map.repeat.set(60, 60);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  g.add(ground);

  const half = W / 2 + 2.5;

  // trees
  const treeCount = quality === 'low' ? Math.floor((sc.trees || 0) * 0.5) : (quality === 'medium' ? Math.floor((sc.trees || 0) * 0.8) : (sc.trees || 0));
  if (treeCount) {
    const trunkGeo = new THREE.CylinderGeometry(0.25, 0.4, 2.4, 6);
    const leafGeo = new THREE.ConeGeometry(2.2, 5.5, 7);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b4a2c });
    const leafMat = new THREE.MeshLambertMaterial({ color: def.env === 'forest' ? 0x2f5c2a : 0x3f7a34 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, treeCount);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
    for (let i = 0; i < treeCount; i++) {
      const s = rng() * path.length;
      path.sampleAt(s, tmp);
      const side = rng() < 0.5 ? -1 : 1;
      const dist = half + 6 + rng() * (def.env === 'forest' ? 40 : 70);
      const p = tmp.pos.clone().addScaledVector(tmp.nor, side * dist);
      const scale = 0.7 + rng() * 1.3;
      pos.set(p.x, 1.2 * scale, p.z);
      q.setFromEuler(new THREE.Euler(0, rng() * 6.28, 0));
      m4.compose(pos, q, scl.set(scale, scale, scale));
      trunks.setMatrixAt(i, m4);
      pos.y = (2.4 + 2.7) * scale;
      m4.compose(pos, q, scl);
      leaves.setMatrixAt(i, m4);
    }
    trunks.instanceMatrix.needsUpdate = leaves.instanceMatrix.needsUpdate = true;
    trunks.castShadow = leaves.castShadow = quality !== 'low';
    g.add(trunks, leaves);
  }

  // mountains
  if (sc.mountains) {
    const count = quality === 'low' ? Math.floor(sc.mountains / 2) : sc.mountains;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + rng() * 0.3;
      const dist = 260 + rng() * 160;
      const h = 60 + rng() * 90;
      const m = new THREE.Mesh(new THREE.ConeGeometry(h * 0.9, h, 6), new THREE.MeshLambertMaterial({ color: 0x6a7280, flatShading: true }));
      m.position.set(Math.cos(ang) * dist, h / 2 - 2, Math.sin(ang) * dist);
      m.rotation.y = rng() * 3;
      g.add(m);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(h * 0.34, h * 0.34, 6), new THREE.MeshLambertMaterial({ color: 0xf0f4f8, flatShading: true }));
      cap.position.set(m.position.x, h * 0.82, m.position.z);
      g.add(cap);
    }
  }

  // rocks
  if (sc.rocks) {
    const count = quality === 'low' ? Math.floor(sc.rocks / 2) : sc.rocks;
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x8a8a80, flatShading: true });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, count);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const s = rng() * path.length;
      path.sampleAt(s, tmp);
      const side = rng() < 0.5 ? -1 : 1;
      const dist = half + 3 + rng() * 25;
      const p = tmp.pos.clone().addScaledVector(tmp.nor, side * dist);
      const scale = 0.4 + rng() * 1.4;
      pos.set(p.x, scale * 0.5, p.z);
      q.setFromEuler(new THREE.Euler(rng() * 3, rng() * 3, rng() * 3));
      m4.compose(pos, q, scl.set(scale, scale * 0.8, scale));
      rocks.setMatrixAt(i, m4);
    }
    rocks.instanceMatrix.needsUpdate = true;
    rocks.castShadow = quality !== 'low';
    g.add(rocks);
  }

  // barns / farm buildings
  if (sc.barns) {
    for (let i = 0; i < sc.barns; i++) {
      const s = (i + 0.5) / sc.barns * path.length + rng() * 60;
      path.sampleAt(s, tmp);
      const side = rng() < 0.5 ? -1 : 1;
      const dist = half + 22 + rng() * 30;
      const p = tmp.pos.clone().addScaledVector(tmp.nor, side * dist);
      const barn = makeBarn(rng);
      barn.position.set(p.x, 0, p.z);
      barn.rotation.y = rng() * 6.28;
      g.add(barn);
    }
  }

  // flowers
  if (sc.flowers && quality !== 'low') {
    const count = Math.floor(sc.flowers * (quality === 'medium' ? 0.6 : 1));
    const geo = new THREE.SphereGeometry(0.12, 5, 4);
    const colors = [0xe86a9a, 0xf5d271, 0xffffff, 0xc8452f, 0x8a5fc0];
    const mats = colors.map(c => new THREE.MeshLambertMaterial({ color: c }));
    for (let i = 0; i < count; i++) {
      const s = rng() * path.length;
      path.sampleAt(s, tmp);
      const side = rng() < 0.5 ? -1 : 1;
      const dist = half + 2 + rng() * 14;
      const p = tmp.pos.clone().addScaledVector(tmp.nor, side * dist);
      const f = new THREE.Mesh(geo, choice(mats));
      f.position.set(p.x, 0.12, p.z);
      g.add(f);
    }
  }

  // clouds
  const cloudList = [];
  const cloudCount = quality === 'low' ? 4 : 10;
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  for (let i = 0; i < cloudCount; i++) {
    const cloud = new THREE.Group();
    const n = 3 + Math.floor(rng() * 3);
    for (let j = 0; j < n; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(rand(8, 18), 8, 6), cloudMat);
      puff.position.set(rand(-18, 18), rand(-3, 3), rand(-8, 8));
      puff.scale.y = 0.55;
      cloud.add(puff);
    }
    cloud.position.set(rand(-500, 500), rand(120, 200), rand(-500, 500));
    cloud.userData.speed = rand(0.5, 1.6);
    g.add(cloud);
    cloudList.push(cloud);
  }

  // arena: grandstands + crowd
  if (sc.arena) {
    const standMat = new THREE.MeshLambertMaterial({ color: 0xd8d0c0 });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0xc8452f });
    for (const side of [-1, 1]) {
      for (let tier = 0; tier < 4; tier++) {
        const step = 4;
        const stand = new THREE.Mesh(new THREE.BoxGeometry(120, 1.6, step), standMat);
        path.sampleAt(path.length * 0.25, tmp);
        const base = tmp.pos.clone().addScaledVector(tmp.nor, side * (half + 14 + tier * step));
        stand.position.set(base.x, 1 + tier * 1.6, base.z);
        stand.rotation.y = tmp.angle + Math.PI / 2;
        g.add(stand);
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(130, 0.6, 22), roofMat);
      const rp = tmp.pos.clone().addScaledVector(tmp.nor, side * (half + 20));
      roof.position.set(rp.x, 9, rp.z);
      roof.rotation.y = tmp.angle + Math.PI / 2;
      g.add(roof);
    }
    // crowd: instanced small capsules
    if (quality !== 'low') {
      const crowdCount = Math.min(sc.crowd || 400, quality === 'medium' ? 500 : 900);
      const crowdGeo = new THREE.CapsuleGeometry(0.22, 0.5, 3, 6);
      const crowdMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(1, 1, 1);
      const col = new THREE.Color();
      for (let i = 0; i < crowdCount; i++) {
        const side = i % 2 ? 1 : -1;
        const tier = Math.floor(rng() * 4);
        const along = (rng() - 0.5) * 115;
        path.sampleAt(path.length * 0.25, tmp);
        const base = tmp.pos.clone().addScaledVector(tmp.nor, side * (half + 14 + tier * 4));
        const alongV = new THREE.Vector3(Math.cos(tmp.angle), 0, -Math.sin(tmp.angle));
        base.addScaledVector(alongV, along);
        pos.set(base.x, 2.6 + tier * 1.6 + rng() * 0.3, base.z);
        q.setFromEuler(new THREE.Euler(0, rng() * 6.28, 0));
        m4.compose(pos, q, scl);
        crowd.setMatrixAt(i, m4);
        col.setHSL(rng(), 0.6, 0.55);
        crowd.setColorAt(i, col);
      }
      crowd.instanceMatrix.needsUpdate = true;
      if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
      g.add(crowd);
    }
  }

  return { group: g, clouds: cloudList };
}

function makeBarn(rng) {
  const barn = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0xa8382a });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x6b4a2c });
  const body = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 7), bodyMat);
  body.position.y = 2.5;
  body.castShadow = true;
  barn.add(body);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 9.4, 3, 1), roofMat);
  roof.rotation.z = Math.PI / 2;
  roof.rotation.y = Math.PI / 2;
  roof.position.y = 6.2;
  roof.scale.set(1, 1, 0.7);
  roof.castShadow = true;
  barn.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.2, 0.2), new THREE.MeshLambertMaterial({ color: 0x4a2e1a }));
  door.position.set(0, 1.6, 3.55);
  barn.add(door);
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 9, 10), new THREE.MeshLambertMaterial({ color: 0xb8b8b0 }));
  silo.position.set(7, 4.5, 0);
  silo.castShadow = true;
  barn.add(silo);
  const siloTop = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.6, 10), roofMat);
  siloTop.position.set(7, 9.6, 0);
  barn.add(siloTop);
  return barn;
}

// ------------------------------------------------------------
// Particles — dust, rain, confetti
// ------------------------------------------------------------
export class DustSystem {
  constructor(scene, count = 120) {
    this.count = count;
    this.tex = softParticleTex();
    this.mat = new THREE.PointsMaterial({
      size: 1.5, map: this.tex, transparent: true, opacity: 0.55,
      depthWrite: false, color: 0xcbb489, sizeAttenuation: true
    });
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.head = 0;
    for (let i = 0; i < count; i++) { this.pos[i * 3 + 1] = -100; }
    scene.add(this.points);
  }
  spawn(p, v, spread = 0.6) {
    const i = this.head; this.head = (this.head + 1) % this.count;
    this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    this.vel[i * 3] = v.x + rand(-spread, spread);
    this.vel[i * 3 + 1] = rand(0.5, 1.8);
    this.vel[i * 3 + 2] = v.z + rand(-spread, spread);
    this.life[i] = rand(0.5, 1.0);
  }
  update(dt) {
    for (let i = 0; i < this.count; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.vel[i * 3 + 1] += 0.8 * dt;
      if (this.life[i] <= 0) this.pos[i * 3 + 1] = -100;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
  dispose(scene) { scene.remove(this.points); this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); }
}

export class RainSystem {
  constructor(scene, count = 400) {
    this.count = count;
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.pos[i * 3] = rand(-80, 80);
      this.pos[i * 3 + 1] = rand(0, 60);
      this.pos[i * 3 + 2] = rand(-80, 80);
      this.vel[i] = rand(28, 44);
    }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mat = new THREE.PointsMaterial({ color: 0xbcd4e8, size: 0.28, transparent: true, opacity: 0.7, sizeAttenuation: true });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.center = new THREE.Vector3();
  }
  update(dt, center) {
    this.center.copy(center);
    for (let i = 0; i < this.count; i++) {
      this.pos[i * 3 + 1] -= this.vel[i] * dt;
      if (this.pos[i * 3 + 1] < 0) {
        this.pos[i * 3] = center.x + rand(-70, 70);
        this.pos[i * 3 + 1] = rand(40, 60);
        this.pos[i * 3 + 2] = center.z + rand(-70, 70);
      }
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

export class ConfettiSystem {
  constructor(scene, count = 200) {
    this.count = count;
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(count * 3);
    this.col = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.rot = new Float32Array(count);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      this.pos[i * 3 + 1] = -100;
      c.setHSL(Math.random(), 0.85, 0.6);
      this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
    }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.mat = new THREE.PointsMaterial({ size: 0.35, vertexColors: true, transparent: true, opacity: 0.95, sizeAttenuation: true });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.active = false;
  }
  burst(center, n = 120) {
    let spawned = 0;
    for (let i = 0; i < this.count && spawned < n; i++) {
      if (this.pos[i * 3 + 1] > -50) continue;
      this.pos[i * 3] = center.x + rand(-2, 2);
      this.pos[i * 3 + 1] = center.y + rand(2, 5);
      this.pos[i * 3 + 2] = center.z + rand(-2, 2);
      this.vel[i * 3] = rand(-4, 4);
      this.vel[i * 3 + 1] = rand(4, 11);
      this.vel[i * 3 + 2] = rand(-4, 4);
      this.rot[i] = rand(2, 7);
      spawned++;
    }
    this.active = true;
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.count; i++) {
      if (this.pos[i * 3 + 1] < -50) continue;
      any = true;
      this.vel[i * 3 + 1] -= 9 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt + Math.sin(this.rot[i] + i) * dt * 1.4;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < 0) this.pos[i * 3 + 1] = -100;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.active = any;
  }
}

// ------------------------------------------------------------
// Menu paddock scene
// ------------------------------------------------------------
export function buildPaddock(quality) {
  const scene = new THREE.Scene();
  const env = setupSky(scene, 'clear', quality);
  const groundMat = new THREE.MeshLambertMaterial({ map: grassTexture('#5f8f3f') });
  groundMat.map.repeat.set(24, 24);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 40), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // fence ring
  const fenceMat = new THREE.MeshLambertMaterial({ color: 0xf0ead8 });
  const postGeo = new THREE.BoxGeometry(0.16, 1.1, 0.16);
  const posts = new THREE.InstancedMesh(postGeo, fenceMat, 40);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    m4.makeTranslation(Math.cos(a) * 18, 0.55, Math.sin(a) * 18);
    posts.setMatrixAt(i, m4);
  }
  posts.instanceMatrix.needsUpdate = true;
  scene.add(posts);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(18, 0.07, 6, 60), fenceMat);
  rail.rotation.x = Math.PI / 2;
  rail.position.y = 1.0;
  scene.add(rail);

  // hay bales
  for (let i = 0; i < 5; i++) {
    const a = rand(0, 6.28), d = rand(10, 15);
    const hay = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.4, 10), new THREE.MeshLambertMaterial({ color: 0xd8b860 }));
    hay.rotation.z = Math.PI / 2;
    hay.position.set(Math.cos(a) * d, 0.9, Math.sin(a) * d);
    hay.castShadow = true;
    scene.add(hay);
  }
  // trees
  for (let i = 0; i < 8; i++) {
    const a = rand(0, 6.28), d = rand(28, 50);
    const t = new THREE.Mesh(new THREE.ConeGeometry(rand(2, 3.4), rand(6, 10), 7), new THREE.MeshLambertMaterial({ color: 0x3f7a34 }));
    t.position.set(Math.cos(a) * d, 4, Math.sin(a) * d);
    scene.add(t);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 3, 6), new THREE.MeshLambertMaterial({ color: 0x6b4a2c }));
    trunk.position.set(t.position.x, 1.5, t.position.z);
    scene.add(trunk);
  }
  return { scene, env };
}
