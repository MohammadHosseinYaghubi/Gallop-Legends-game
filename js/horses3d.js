// ============================================================
// horses3d.js — procedural cartoon-realistic horse model
// with gallop / idle / jump animation
// ============================================================
import * as THREE from '../vendor/three.module.js';
import { clamp, lerp, rand } from './config.js';

const matCache = new Map();
export function mat(color, opts = {}) {
  opts = opts || {};
  const key = color + '|' + (opts.flat ? 1 : 0) + '|' + (opts.emissive || 0);
  if (!matCache.has(key)) {
    const m = new THREE.MeshLambertMaterial({ color });
    if (opts.emissive) { m.emissive = new THREE.Color(opts.emissive); m.emissiveIntensity = 0.5; }
    m.userData.shared = true;
    matCache.set(key, m);
  }
  return matCache.get(key);
}

function box(w, h, d, color, opts) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
  m.castShadow = true;
  return m;
}
function sph(r, color, opts, ws = 10, hs = 8) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat(color, opts));
  m.castShadow = true;
  return m;
}
function cyl(rt, rb, h, color, opts, seg = 8) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, opts));
  m.castShadow = true;
  return m;
}
function cone(r, h, color, opts, seg = 8) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat(color, opts));
  m.castShadow = true;
  return m;
}

function coatTexture(colors) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const hex = '#' + colors.body.toString(16).padStart(6, '0');
  g.fillStyle = hex; g.fillRect(0, 0, 128, 128);
  if (colors.marking === 'spots') {
    g.fillStyle = 'rgba(30,25,22,0.75)';
    for (let i = 0; i < 46; i++) {
      const x = Math.random() * 128, y = Math.random() * 128, r = 2 + Math.random() * 5;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 30; i++) { g.fillRect(Math.random() * 128, Math.random() * 128, 3, 3); }
  } else if (colors.marking === 'pinto') {
    g.fillStyle = 'rgba(245,240,228,0.9)';
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.ellipse(Math.random() * 128, Math.random() * 128, 12 + Math.random() * 18, 8 + Math.random() * 12, Math.random() * 3, 0, 7);
      g.fill();
    }
  } else {
    // subtle shading variation
    g.fillStyle = 'rgba(0,0,0,0.06)';
    for (let i = 0; i < 20; i++) g.fillRect(Math.random() * 128, Math.random() * 128, 20, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class HorseModel {
  constructor(def, opts = {}) {
    this.def = def;
    this.opts = opts;
    this.root = new THREE.Group();
    this.inner = new THREE.Group();          // for lean/bob
    this.root.add(this.inner);
    this.phase = 0;
    this.speed01 = 0;
    this.airborne = false;
    this.airT = 0;
    this.lean = 0;
    this.stumble = 0;
    this._build();
  }

  _build() {
    const d = this.def;
    const b = d.build;
    const c = d.colors;
    const s = b.size;
    const bodyY = 1.02 * s;
    const bulk = b.bulk;
    const legLen = b.legs;

    const coatMat = new THREE.MeshLambertMaterial({ map: coatTexture(c), color: 0xffffff });

    // ---- torso ----
    this.torso = new THREE.Group();
    this.torso.position.y = bodyY;
    this.inner.add(this.torso);

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.46 * bulk * s, 14, 10), coatMat);
    body.scale.set(0.78 * s, 0.82 * s, 1.75 * s);
    body.castShadow = true;
    this.torso.add(body);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.4 * bulk * s, 12, 9), coatMat);
    chest.position.set(0, 0.02, 0.5 * s);
    chest.scale.set(0.85, 0.9, 1.0);
    chest.castShadow = true;
    this.torso.add(chest);

    const rump = new THREE.Mesh(new THREE.SphereGeometry(0.42 * bulk * s, 12, 9), coatMat);
    rump.position.set(0, 0.03, -0.52 * s);
    rump.scale.set(0.9, 0.95, 1.05);
    rump.castShadow = true;
    this.torso.add(rump);

    // belly shading
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.4 * bulk * s, 10, 8), mat(lighten(c.body, 18)));
    belly.position.set(0, -0.12 * s, 0);
    belly.scale.set(0.8, 0.75, 1.5);
    this.torso.add(belly);

    // ---- neck & head ----
    this.neck = new THREE.Group();
    this.neck.position.set(0, 0.24 * s, 0.6 * s);
    this.torso.add(this.neck);

    const neckLen = 0.75 * b.neck * s;
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * s, 0.22 * bulk * s, neckLen, 10), coatMat);
    neckMesh.position.set(0, neckLen / 2, 0);
    neckMesh.castShadow = true;
    this.neck.add(neckMesh);
    this.neck.rotation.x = -0.72; // lean forward/up

    this.head = new THREE.Group();
    this.head.position.set(0, neckLen, 0.02);
    this.neck.add(this.head);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17 * b.head * s, 12, 9), coatMat);
    skull.scale.set(0.85, 0.95, 1.25);
    skull.castShadow = true;
    this.head.add(skull);

    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.085 * s, 0.125 * s, 0.34 * s, 9), mat(c.muzzle));
    muzzle.rotation.x = Math.PI / 2 - 0.25;
    muzzle.position.set(0, -0.05, 0.22 * s);
    muzzle.castShadow = true;
    this.head.add(muzzle);

    const nostrilL = sph(0.025 * s, 0x241a12); nostrilL.position.set(0.05 * s, -0.08, 0.36 * s); this.head.add(nostrilL);
    const nostrilR = sph(0.025 * s, 0x241a12); nostrilR.position.set(-0.05 * s, -0.08, 0.36 * s); this.head.add(nostrilR);

    // eyes
    const eyeL = sph(0.032 * s, 0x1a1210, null, 6, 5); eyeL.position.set(0.115 * s, 0.05, 0.1 * s); this.head.add(eyeL);
    const eyeR = sph(0.032 * s, 0x1a1210, null, 6, 5); eyeR.position.set(-0.115 * s, 0.05, 0.1 * s); this.head.add(eyeR);
    const glintL = sph(0.011 * s, 0xffffff, null, 5, 4); glintL.position.set(0.125 * s, 0.062, 0.125 * s); this.head.add(glintL);
    const glintR = sph(0.011 * s, 0xffffff, null, 5, 4); glintR.position.set(-0.105 * s, 0.062, 0.125 * s); this.head.add(glintR);

    // blaze / star marking
    if (c.marking === 'blaze' || c.marking === 'star') {
      const blaze = box(0.07 * s, 0.2 * s, 0.03 * s, 0xf2ead8);
      blaze.position.set(0, 0.02, 0.19 * s);
      blaze.rotation.x = -0.2;
      this.head.add(blaze);
    }

    // ears
    const earGeo = new THREE.ConeGeometry(0.05 * b.ear * s, 0.16 * b.ear * s, 6);
    const earL = new THREE.Mesh(earGeo, coatMat); earL.position.set(0.08 * s, 0.17 * s, -0.02); earL.rotation.z = -0.18; earL.castShadow = true;
    const earR = new THREE.Mesh(earGeo, coatMat); earR.position.set(-0.08 * s, 0.17 * s, -0.02); earR.rotation.z = 0.18; earR.castShadow = true;
    this.head.add(earL, earR);

    // ---- mane ----
    this.mane = new THREE.Group();
    this.neck.add(this.mane);
    const maneColor = c.mane;
    const maneStyle = b.mane;
    const segments = 7;
    for (let i = 0; i < segments; i++) {
      const t = i / (segments - 1);
      let m;
      if (maneStyle === 'braided') {
        m = sph(0.075 * s * (1 - t * 0.3), maneColor, null, 7, 5);
      } else if (maneStyle === 'mohawk') {
        m = box(0.03 * s, 0.16 * s * (1 - t * 0.4), 0.09 * s, maneColor);
      } else if (maneStyle === 'short') {
        m = box(0.05 * s, 0.11 * s, 0.1 * s * (1 - t * 0.3), maneColor);
      } else {
        m = box(0.05 * s, 0.2 * s * (1 - t * 0.35), 0.11 * s, maneColor);
      }
      m.position.set(0, neckLen * (0.15 + t * 0.85), -0.14 * s * (1 - t * 0.4));
      m.rotation.x = 0.25;
      m.castShadow = true;
      this.mane.add(m);
    }

    // ---- tail ----
    this.tail = new THREE.Group();
    this.tail.position.set(0, 0.28 * s, -0.72 * s);
    this.torso.add(this.tail);
    const tailHigh = b.tail === 'high';
    const tailSegs = 5;
    this.tailMeshes = [];
    for (let i = 0; i < tailSegs; i++) {
      const t = i / (tailSegs - 1);
      const tm = box(0.09 * s * (1 - t * 0.5), 0.2 * s, 0.09 * s * (1 - t * 0.5), c.mane);
      tm.position.set(0, -0.12 * s - t * 0.5 * s, (tailHigh ? 0.12 : -0.18) * s * t - 0.05);
      tm.rotation.x = tailHigh ? -0.5 - t * 0.5 : 0.35 + t * 0.35;
      tm.castShadow = true;
      this.tail.add(tm);
      this.tailMeshes.push(tm);
    }

    // ---- legs ----
    this.legs = [];
    const legDefs = [
      { x: 0.2 * s, z: 0.5 * s, front: true, key: 'LF' },
      { x: -0.2 * s, z: 0.5 * s, front: true, key: 'RF' },
      { x: 0.2 * s, z: -0.5 * s, front: false, key: 'LH' },
      { x: -0.2 * s, z: -0.5 * s, front: false, key: 'RH' }
    ];
    for (const ld of legDefs) {
      const hip = new THREE.Group();
      hip.position.set(ld.x, bodyY - 0.16 * s, ld.z);
      this.inner.add(hip);
      const upperLen = 0.42 * legLen * s;
      const lowerLen = 0.42 * legLen * s;
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * s, 0.06 * s, upperLen, 8), coatMat);
      upper.position.y = -upperLen / 2;
      upper.castShadow = true;
      hip.add(upper);
      const knee = new THREE.Group();
      knee.position.y = -upperLen;
      hip.add(knee);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.045 * s, lowerLen, 8), coatMat);
      lower.position.y = -lowerLen / 2;
      lower.castShadow = true;
      knee.add(lower);
      if (this.opts.armorColor) {
        const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.054 * s, 0.049 * s, lowerLen * 0.42, 8), mat(this.opts.armorColor));
        wrap.position.y = -lowerLen * 0.66;
        wrap.castShadow = true;
        knee.add(wrap);
      }
      // sock marking
      if (c.sock && c.marking !== 'none') {
        const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.052 * s, 0.052 * s, lowerLen * 0.4, 8), mat(c.sock));
        sock.position.y = -lowerLen * 0.8;
        knee.add(sock);
      }
      const hoofColor = this.opts.decoId === 'deco_shoes' && this.opts.decoColor ? this.opts.decoColor : c.hoof;
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.062 * s, 0.075 * s, 0.1 * s, 8), mat(hoofColor));
      hoof.position.y = -lowerLen - 0.04;
      hoof.castShadow = true;
      knee.add(hoof);
      this.legs.push({ hip, knee, front: ld.front, key: ld.key, upperLen, lowerLen });
    }

    // ---- saddle / tack ----
    const tack = new THREE.Group();
    this.torso.add(tack);
    const blanketColor = this.opts.blanket ?? 0xc8452f;
    const blanket = box(0.62 * s, 0.06 * s, 0.72 * s, blanketColor);
    blanket.position.set(0, 0.36 * s, -0.02 * s);
    tack.add(blanket);
    const saddle = box(0.4 * s, 0.12 * s, 0.46 * s, this.opts.saddleColor ?? 0x4a2e1a);
    saddle.position.set(0, 0.42 * s, -0.02 * s);
    tack.add(saddle);
    if (this.opts.decoId === 'deco_pad' && this.opts.decoColor) {
      const trim = box(0.66 * s, 0.025 * s, 0.76 * s, this.opts.decoColor);
      trim.position.set(0, 0.325 * s, -0.02 * s);
      tack.add(trim);
    }
    if (this.opts.decoId === 'deco_banner' && this.opts.decoColor) {
      const banner = box(0.34 * s, 0.42 * s, 0.035 * s, this.opts.decoColor);
      banner.position.set(0, 0.64 * s, -0.58 * s);
      tack.add(banner);
    }
    const saddleFront = cyl(0.06 * s, 0.06 * s, 0.16 * s, this.opts.saddleColor ?? 0x4a2e1a);
    saddleFront.rotation.x = Math.PI / 2 - 0.4;
    saddleFront.position.set(0, 0.48 * s, 0.2 * s);
    tack.add(saddleFront);
    // stirrups
    for (const sx of [1, -1]) {
      const st = box(0.03 * s, 0.2 * s, 0.05 * s, 0x9a9a9a);
      st.position.set(sx * 0.3 * s, 0.28 * s, 0);
      tack.add(st);
    }
    // bridle straps
    const strapMat = mat(this.opts.bridleColor ?? 0x3a2416);
    const headStrap = new THREE.Mesh(new THREE.TorusGeometry(0.15 * s, 0.018 * s, 5, 10), strapMat);
    headStrap.rotation.y = Math.PI / 2;
    headStrap.position.set(0, 0.03, 0.12 * s);
    this.head.add(headStrap);

    // ---- rider ----
    if (this.opts.rider !== false) {
      const rider = new THREE.Group();
      const silk = this.opts.silk ?? 0xc8452f;
      rider.position.set(0, 0.5 * s, -0.02 * s);
      this.torso.add(rider);
      this.rider = rider;
      const torsoR = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * s, 0.14 * s, 0.42 * s, 9), mat(silk));
      torsoR.position.y = 0.21 * s; torsoR.rotation.x = 0.5; torsoR.castShadow = true;
      rider.add(torsoR);
      const hips = sph(0.13 * s, 0xf0ead8, null, 8, 6);
      hips.position.set(0, 0.0, 0.06 * s);
      rider.add(hips);
      const headR = sph(0.1 * s, 0xe8b88a, null, 9, 7);
      headR.position.set(0, 0.5 * s, 0.16 * s);
      rider.add(headR);
      const helmet = sph(0.105 * s, silk, null, 9, 6);
      helmet.position.set(0, 0.53 * s, 0.15 * s);
      helmet.scale.set(1, 0.85, 1.05);
      rider.add(helmet);
      // arms
      for (const sx of [1, -1]) {
        const arm = cyl(0.035 * s, 0.03 * s, 0.34 * s, silk);
        arm.position.set(sx * 0.16 * s, 0.26 * s, 0.22 * s);
        arm.rotation.x = -1.1; arm.rotation.z = sx * 0.25;
        rider.add(arm);
        const leg = cyl(0.045 * s, 0.035 * s, 0.4 * s, 0x2a2a35);
        leg.position.set(sx * 0.18 * s, -0.1 * s, 0.1 * s);
        leg.rotation.x = -0.9; leg.rotation.z = sx * 0.2;
        rider.add(leg);
      }
      // reins
      const reinMat = mat(this.opts.reinColor ?? 0x2a1a10);
      for (const sx of [1, -1]) {
        const rein = cyl(0.012 * s, 0.012 * s, 0.8 * s, this.opts.reinColor ?? 0x2a1a10);
        rein.position.set(sx * 0.08 * s, 0.3 * s, 0.5 * s);
        rein.rotation.x = -1.2;
        rider.add(rein);
      }
      if (this.opts.decoId === 'deco_crown' && this.opts.decoColor) {
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.085 * s, 0.105 * s, 0.09 * s, 8), mat(this.opts.decoColor));
        crown.position.set(0, 0.64 * s, 0.15 * s);
        crown.castShadow = true;
        rider.add(crown);
      }
    }

    this.bodyY = bodyY;
    this.size = s;
    this.castShadowAll();
  }

  castShadowAll() { this.root.traverse(o => { if (o.isMesh) o.castShadow = true; }); }

  setVisible(v) { this.root.visible = v; }

  // animate
  update(dt, opts = {}) {
    const speed01 = opts.speed01 ?? this.speed01;
    const airborne = opts.airborne ?? this.airborne;
    const turn = opts.turn ?? 0;
    this.stumble = Math.max(0, this.stumble - dt * 2.2);
    const st = this.stumble;

    if (airborne) {
      this.airT = Math.min(1, this.airT + dt * 3);
    } else {
      this.airT = Math.max(0, this.airT - dt * 4);
    }
    const air = this.airT;

    // stride frequency scales with speed
    const stride = lerp(1.1, 3.4, clamp(speed01, 0, 1));
    this.phase = (this.phase + dt * stride) % 1;
    const p = this.phase * Math.PI * 2;

    // body bob & pitch
    const bob = airborne ? 0 : Math.sin(p * 2) * 0.045 * (0.3 + speed01);
    this.inner.position.y = bob + air * 0.12;
    this.inner.rotation.x = (Math.sin(p * 2 + 0.7) * 0.035 * speed01) - air * 0.22;
    this.inner.rotation.z = -turn * 0.22 + Math.sin(p) * 0.02 * speed01;
    if (st > 0) {
      this.inner.rotation.z += Math.sin(st * 28) * 0.1 * st;
      this.inner.position.x = Math.sin(st * 40) * 0.05 * st;
    } else {
      this.inner.position.x = 0;
    }

    // legs
    const offs = { LF: 0.62, RF: 0.5, LH: 0.12, RH: 0.0 };
    for (const leg of this.legs) {
      let swing, knee;
      if (air > 0.02) {
        // tuck in air
        swing = lerp(Math.sin((p + offs[leg.key] * Math.PI * 2)) * 0.7, leg.front ? 0.55 : -0.45, air);
        knee = lerp(Math.max(0, Math.cos((p + offs[leg.key] * Math.PI * 2))) * 0.9, leg.front ? 1.1 : 0.9, air);
      } else {
        swing = Math.sin(p + offs[leg.key] * Math.PI * 2) * lerp(0.12, 0.85, speed01);
        knee = Math.max(0, Math.cos(p + offs[leg.key] * Math.PI * 2 + 0.6)) * lerp(0.15, 1.1, speed01);
      }
      leg.hip.rotation.x = swing;
      leg.knee.rotation.x = knee;
    }

    // neck & head
    const neckBob = airborne ? 0.25 : Math.sin(p * 2 + 1.2) * 0.06 * speed01;
    this.neck.rotation.x = -0.72 + neckBob - air * 0.2;
    this.head.rotation.x = 0.35 + Math.sin(p * 2 + 2) * 0.05 * speed01 + air * 0.3;

    // mane & tail sway
    this.mane.rotation.z = Math.sin(p * 2) * 0.05 * (0.3 + speed01);
    this.mane.rotation.x = Math.sin(p * 2 + 0.5) * 0.04;
    this.tail.rotation.x = Math.sin(p * 2 + 0.8) * 0.12 * (0.2 + speed01) - air * 0.4;
    this.tail.rotation.z = Math.sin(p) * 0.1 + turn * 0.3;
    for (let i = 0; i < this.tailMeshes.length; i++) {
      this.tailMeshes[i].rotation.z = Math.sin(p * 2 + i * 0.6) * 0.12 * speed01;
    }

    // rider
    if (this.rider) {
      this.rider.position.y = 0.5 * this.size + (airborne ? 0 : Math.abs(Math.sin(p * 2)) * 0.05 * speed01) + air * 0.06;
      this.rider.rotation.x = -0.15 - speed01 * 0.25 - air * 0.2;
    }

    // ear flicks
    this.phase += 0;
  }

  dispose() {
    this.root.traverse(o => {
      if (o.isMesh) {
        o.geometry?.dispose?.();
        if (o.material?.map) o.material.map.dispose?.();
        if (o.material && !isSharedMat(o.material)) o.material.dispose?.();
      }
    });
  }
}

function lighten(color, amt) {
  const c = new THREE.Color(color);
  c.r = clamp(c.r + amt / 255, 0, 1);
  c.g = clamp(c.g + amt / 255, 0, 1);
  c.b = clamp(c.b + amt / 255, 0, 1);
  return c.getHex();
}

const sharedMats = new Set();
function isSharedMat(m) {
  // materials created via mat() are cached/shared — don't dispose
  if (!sharedMats.size) {
    // lazily mark: we instead track via a flag
  }
  return m.userData?.shared === true;
}

export function markShared(m) { m.userData.shared = true; sharedMats.add(m); }
