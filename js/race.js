// ============================================================
// race.js — race engine: physics, AI, standings, camera, results
// ============================================================
import * as THREE from '../vendor/three.module.js';
import { clamp, lerp, rand } from './config.js';
import { TrackPath, setupSky, buildTrackMesh, buildObstacles, buildCheckpoints, buildEnvironment, applyQuality, DustSystem, RainSystem, ConfettiSystem } from './world3d.js';
import { HorseModel } from './horses3d.js';
import { input, consumeJump, clearInputs } from './input.js';
import { audio } from './audio.js';

const GRAVITY = 22;

export class Race {
  constructor(opts) {
    this.opts = opts;
    this.renderer = opts.renderer;
    this.trackDef = opts.trackDef;
    this.mode = opts.mode || 'race';
    this.laps = opts.laps || this.trackDef.laps || 1;
    this.quality = opts.quality || 'medium';
    this.cameraMode = opts.cameraMode || 'near';
    this.onEvent = opts.onEvent || (() => {});
    this.onFinish = opts.onFinish || (() => {});
    this.playerHorse = opts.playerHorse;
    this.playerStats = opts.playerStats;
    this.objective = opts.objective || null;

    this.state = 'idle';
    this.time = 0;
    this.countdownT = 3;
    this._cdLast = 4;
    this.paused = false;
    this.shake = 0;
    this.fovKick = 0;
    this.finished = false;
    this.resultSent = false;
    this._objFailed = false;
    this._objFailedReason = '';
    this._finishTimer = null;
    this._finishedCount = 0;
    this._speedDist = 0;
    this.objectiveOK = false;
    this._tmp = {};
    this._tmp2 = {};

    this._buildScene();
    this._buildRacers();
    this._setupCamera();
    this._updateRanks(false);
  }

  // ---------------- scene ----------------
  _buildScene() {
    const def = this.trackDef;
    const scene = new THREE.Scene();
    this.scene = scene;
    this.env = setupSky(scene, def.weather || 'clear', this.quality);
    applyQuality(this.renderer, scene, this.quality);
    this.path = new TrackPath(def.points, true, this.quality === 'low' ? 500 : 800);
    this.trackGroup = buildTrackMesh(this.path, def, this.quality);
    scene.add(this.trackGroup);
    const obst = buildObstacles(this.path, def);
    this.obstacles = obst.list;
    this.obstacleGroup = obst.group;
    scene.add(this.obstacleGroup);
    const checkpoints = buildCheckpoints(this.path, def.width);
    this.checkpoints = checkpoints.list;
    this.checkpointGroup = checkpoints.group;
    scene.add(this.checkpointGroup);
    const envG = buildEnvironment(this.path, def, this.quality);
    this.envGroup = envG.group;
    scene.add(this.envGroup);
    this.clouds = envG.clouds || [];
    this.dust = new DustSystem(scene, this.quality === 'low' ? 60 : this.quality === 'medium' ? 120 : 200);
    this.rain = (def.weather === 'rain' && this.quality !== 'low') ? new RainSystem(scene, this.quality === 'medium' ? 300 : 500) : null;
    this.confetti = new ConfettiSystem(scene, this.quality === 'low' ? 80 : 200);
  }

  _makeRacerDefs() {
    const list = [{
      isPlayer: true, name: 'You', horse: this.playerHorse,
      stats: this.playerStats, color: 0xc8452f, skill: 1, style: 'player'
    }];
    for (const o of this.opts.opponents || []) {
      list.push({
        isPlayer: false, name: o.name, horse: o.horse, color: o.color,
        skill: o.skill ?? 0.5, style: o.style || 'balanced',
        stats: o.stats || this._aiStats(o.skill ?? 0.5)
      });
    }
    return list;
  }

  _aiStats(skill) {
    const base = 53 + skill * 40;
    return {
      speed: clamp(base + rand(-4, 4), 40, 96),
      accel: clamp(base + rand(-5, 5), 40, 96),
      stamina: clamp(base + rand(-6, 6), 40, 96),
      jump: clamp(base + rand(-6, 6), 40, 96),
      handling: clamp(base + rand(-6, 6), 40, 96)
    };
  }

  _buildRacers() {
    this.racers = [];
    const defs = this._makeRacerDefs();
    const W = this.trackDef.width;
    const n = defs.length;
    defs.forEach((d, i) => {
      const model = new HorseModel(d.horse, {
        silk: d.isPlayer ? 0xc8452f : d.color,
        blanket: d.isPlayer ? 0x2a5a8a : 0x666666,
        saddleColor: 0x3a2416,
        ...(d.isPlayer ? (this.opts.tack || {}) : {})
      });
      this.scene.add(model.root);
      const row = Math.floor(i / 2);
      const side = i % 2 === 0 ? -1 : 1;
      const startS = n === 1 ? -2 : -5 - row * 3.1;
      const r = {
        def: d, model, isPlayer: !!d.isPlayer,
        s: startS, dist: startS, lane: n === 1 ? 0 : side * W * 0.22 * (1 + row * 0.12),
        speed: 0, y: 0, vy: 0, airborne: false, airTime: 0,
        turnVis: 0, heading: 0, lap: 0, lastLap: 0,
        finished: false, finishTime: 0, place: 0, rank: i + 1,
        jumpCooldown: 0, stumble: 0, wet: 0, muddy: 0,
        maxSpeed: lerp(13, 20.5, d.stats.speed / 100),
        accel: lerp(6, 12, d.stats.accel / 100),
        maxStamina: 70 + d.stats.stamina * 0.6,
        jumpV: lerp(5.5, 8, d.stats.jump / 100),
        steer: lerp(4.5, 9.5, d.stats.handling / 100),
        grip: lerp(0.72, 1.08, d.stats.handling / 100),
        staminaCur: 70 + d.stats.stamina * 0.6,
        exhausted: false, sprinting: false,
        aiTargetSpeed: 0, aiThink: rand(0, 0.2),
        jumps: 0, cleanJumps: 0, jumpStreak: 0, bestStreak: 0,
        hitObstacle: false, sprintTime: 0, maxSpeedReached: 0, clean: true,
        obstacleState: new Map(), inWater: false, inMud: false, checkpointsHit: 0,
        _waterSfx: false, _mudSfx: false
      };
      r.staminaMax = r.maxStamina;
      r.staminaCur = r.staminaMax;
      this.racers.push(r);
      this._placeRacer(r);
    });
    this.player = this.racers[0];
  }

  _setupCamera() {
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 1200);
    this.camTarget = new THREE.Vector3();
    this._camInit = false;
  }

  _placeRacer(r) {
    const sm = this.path.sampleAt(r.s, this._tmp);
    const pos = sm.pos.clone().addScaledVector(sm.nor, r.lane);
    pos.y = r.y;
    r.model.root.position.copy(pos);
    const heading = sm.angle + r.turnVis * 0.5;
    r.model.root.rotation.y = heading;
    r.heading = heading;
    r.worldPos = pos;
    r.tan = sm.tan.clone();
    r.nor = sm.nor.clone();
    return pos;
  }

  // ---------------- lifecycle ----------------
  start() {
    this.state = 'countdown';
    this.countdownT = 3;
    this._cdLast = 4;
    this.time = 0;
    clearInputs();
    audio.init();
    audio.resume();
  }

  pause() { this.paused = true; audio.setGallop(0); }
  resume() { this.paused = false; }
  quit() {
    this.state = 'quit';
    if (this._finishTimer) clearTimeout(this._finishTimer);
    this._finishTimer = null;
  }

  restart() {
    if (this._finishTimer) clearTimeout(this._finishTimer);
    this._finishTimer = null;
    const W = this.trackDef.width;
    this.racers.forEach((r, i) => {
      const row = Math.floor(i / 2);
      const side = i % 2 === 0 ? -1 : 1;
      const n = this.racers.length;
      r.s = n === 1 ? -2 : -5 - row * 3.1;
      r.dist = r.s;
      r.lane = n === 1 ? 0 : side * W * 0.22 * (1 + row * 0.12);
      r.speed = 0; r.staminaCur = r.staminaMax; r.y = 0; r.vy = 0; r.airborne = false;
      r.lap = 0; r.lastLap = 0; r.finished = false; r.finishTime = 0; r.place = 0; r.rank = i + 1;
      r.jumps = 0; r.cleanJumps = 0; r.jumpStreak = 0; r.bestStreak = 0;
      r.hitObstacle = false; r.sprintTime = 0; r.maxSpeedReached = 0; r.clean = true;
      r.exhausted = false; r.stumble = 0; r.wet = 0; r.muddy = 0; r.sprinting = false;
      r.obstacleState = new Map(); r.inWater = false; r.inMud = false; r.checkpointsHit = 0;
      r._waterSfx = false; r._mudSfx = false;
      this._placeRacer(r);
    });
    this.time = 0; this.state = 'countdown'; this.countdownT = 3; this._cdLast = 4;
    this.finished = false; this.resultSent = false; this._objFailed = false;
    this._objFailedReason = ''; this._finishedCount = 0; this._speedDist = 0;
    this.objectiveOK = false; this._camInit = false; this.shake = 0; this.fovKick = 0;
    this.confetti && (this.confetti.active = false);
    this._updateRanks(false);
    clearInputs();
  }

  // ---------------- frame update ----------------
  update(dt) {
    if (this.paused || this.state === 'idle' || this.state === 'quit') return;
    dt = Math.min(dt, 0.05);
    for (const c of this.clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 520) c.position.x = -520;
    }

    if (this.state === 'countdown') {
      this.countdownT -= dt;
      const n = Math.ceil(this.countdownT);
      if (n !== this._cdLast && n >= 0 && n <= 3) {
        this._cdLast = n;
        if (n > 0) { this.onEvent('count', { n }); audio.countBeep(false); }
        else { this.onEvent('go', {}); audio.countBeep(true); }
      }
      if (this.countdownT <= 0) {
        // Keep inputs held during the countdown so the rider can launch smoothly.
        this.state = 'racing';
      }
      this._updateCamera(dt);
      this._updateVisuals(dt);
      this.dust.update(dt);
      this.rain && this.rain.update(dt, this.camera.position);
      this.confetti.update(dt);
      return;
    }

    if (this.state === 'racing') {
      this.time += dt;
      this._updatePlayer(dt);
      this._updateAI(dt);
      this._updateRanks(true);
      this._trackSpeedDistance(dt);
      this._checkTimeLimit();
      audio.setGallop(clamp(this.player.speed / this.player.maxSpeed, 0, 1) * (this.player.speed > 0.5 ? 1 : 0));
    } else if (this.state === 'finished') {
      audio.setGallop(0);
    }

    this._updateCamera(dt);
    this._updateVisuals(dt);
    this.dust.update(dt);
    this.rain && this.rain.update(dt, this.camera.position);
    this.confetti.update(dt);
  }

  // ---------------- player physics ----------------
  _updatePlayer(dt) {
    const p = this.player;
    if (p.finished) return;
    const halfW = this.trackDef.width / 2;
    const active = input.enabled !== false;

    // The horse faces local +Z and TrackPath.nor is its left side. Keep the
    // controls relative to that direction so right steers right in chase view.
    let steerIn = 0;
    if (active && input.left) steerIn += 1;
    if (active && input.right) steerIn -= 1;
    p.turnVis = lerp(p.turnVis, steerIn, 1 - Math.pow(0.001, dt));
    const steerAuthority = p.steer * (0.7 + 0.3 * (1 - clamp(p.speed / p.maxSpeed, 0, 1) * 0.45));
    p.lane += steerIn * steerAuthority * dt * (0.65 + 0.35 * clamp(p.speed / 12, 0, 1));

    // Curves push a fast horse wide; handling and braking keep the line.
    const curv = this._signedCurvature(p.s + p.speed * 1.1);
    const vSafe = Math.sqrt((24 * p.grip) / Math.max(curv.abs, 1e-5));
    if (p.speed > vSafe) {
      const over = (p.speed - vSafe) / Math.max(vSafe, 1);
      p.lane += curv.sign * over * 4.5 * dt * clamp(p.speed / 15, 0, 1.5);
      p.speed -= over * 5.5 * dt * p.speed;
    }

    const wantsSprint = active && input.sprint && input.up && !p.exhausted && p.staminaCur > 0.5;
    p.sprinting = wantsSprint && p.speed > 2;
    let target = p.maxSpeed * (wantsSprint ? 1.16 : 1);
    if (p.exhausted) target *= 0.62;
    if (active && input.up) {
      if (p.speed < target) p.speed += p.accel * (wantsSprint ? 1.25 : 1) * dt * (1 - clamp(p.speed / (target * 1.25), 0, 1) * 0.65);
      else p.speed = Math.max(target, p.speed - 5 * dt);
    } else if (active && input.down) {
      p.speed -= 14 * dt;
    } else {
      p.speed -= 1.8 * dt;
    }
    p.speed = clamp(p.speed, 0, p.maxSpeed * 1.25);

    const maxLane = halfW - 1;
    if (Math.abs(p.lane) > maxLane) {
      const over = Math.abs(p.lane) - maxLane;
      p.lane = clamp(p.lane, -maxLane, maxLane);
      p.speed -= over * 8 * dt;
    }

    const speedRatio = p.speed / p.maxSpeed;
    if (p.sprinting) {
      p.staminaCur -= 8.5 * dt;
      p.sprintTime += dt;
    } else if (speedRatio > 0.85) p.staminaCur -= 0.9 * dt;
    else if (!active || !input.up) p.staminaCur += 12 * dt;
    else if (speedRatio < 0.65) p.staminaCur += 3.5 * dt;
    if (p.inMud) p.staminaCur -= 2 * dt;
    p.staminaCur = clamp(p.staminaCur, 0, p.staminaMax);
    if (p.staminaCur <= 0 && !p.exhausted) { p.exhausted = true; this.onEvent('exhausted', {}); }
    if (p.exhausted && p.staminaCur > p.staminaMax * 0.34) { p.exhausted = false; this.onEvent('recovered', {}); }

    p.jumpCooldown = Math.max(0, p.jumpCooldown - dt);
    const jumpQueued = consumeJump();
    if (jumpQueued && !p.airborne && p.jumpCooldown <= 0) {
      p.vy = p.jumpV;
      p.airborne = true;
      p.airTime = 0;
      p.jumpCooldown = 0.35;
      p.staminaCur = Math.max(0, p.staminaCur - 4);
      this.onEvent('jump', {});
      audio.jump();
    }

    this._integrate(p, dt);
    this._checkObstacles(p, dt, true);
    p.maxSpeedReached = Math.max(p.maxSpeedReached, p.speed);
  }

  _integrate(r, dt) {
    if (r.airborne) {
      r.airTime += dt;
      r.vy -= GRAVITY * dt;
      r.y += r.vy * dt;
      if (r.y <= 0) {
        r.y = 0;
        r.airborne = false;
        const hard = r.vy < -9;
        if (r.isPlayer) {
          audio.land(!hard);
          if (hard) { r.speed *= 0.92; r.stumble = Math.max(r.stumble, 0.35); }
        }
      }
    }
    r.s += r.speed * dt;
    r.dist = r.s;
    const newLap = Math.max(0, Math.floor(r.s / this.path.length));
    if (newLap > r.lastLap) {
      r.lastLap = newLap;
      r.lap = newLap;
      if (r.isPlayer && newLap < this.laps) this.onEvent('lap', { lap: newLap + 1 });
    } else r.lap = newLap;
    // Checkpoints are derived from continuous distance, so they remain correct
    // across lap boundaries and retries.
    const checkpointLap = Math.max(0, Math.floor(r.s / this.path.length));
    const withinLap = r.s - checkpointLap * this.path.length;
    let withinCount = 0;
    for (const cp of this.checkpoints) if (withinLap >= cp.s) withinCount++;
    const checkpointTotal = checkpointLap * this.checkpoints.length + withinCount;
    if (checkpointTotal > r.checkpointsHit) {
      const previous = r.checkpointsHit;
      r.checkpointsHit = checkpointTotal;
      if (r.isPlayer && checkpointTotal > previous) {
        const crossed = checkpointTotal - 1;
        this.onEvent('checkpoint', { index: crossed % this.checkpoints.length, lap: Math.floor(crossed / this.checkpoints.length) + 1 });
      }
    }
    this._placeRacer(r);
    if (!r.finished && r.s >= this.laps * this.path.length) this._finishRacer(r);
  }

  // ---------------- obstacles ----------------
  _checkObstacles(r, dt, isPlayer) {
    const L = this.path.length;
    r.inWater = false;
    r.inMud = false;
    this.obstacles.forEach((o, index) => {
      let state = r.obstacleState.get(index);
      if (!state) { state = { prevDs: null, crossed: false, hit: false, contact: false }; r.obstacleState.set(index, state); }
      let ds = this.path.wrap(r.s - o.s);
      if (ds > L / 2) ds -= L;
      const along = Math.abs(ds);
      const lat = Math.abs(r.lane - o.lane);
      const half = (o.w || 8) / 2;

      if (o.type === 'fence') {
        const inLane = lat < half + 0.25;
        // A low horse hitting the fence loses most of its speed.
        if (inLane && along < 1.15 && !state.hit && r.y <= 0.65) {
          state.hit = true;
          r.hitObstacle = true;
          r.clean = false;
          r.jumpStreak = 0;
          r.speed *= 0.48;
          r.staminaCur = Math.max(0, r.staminaCur - 10);
          r.stumble = 1;
          if (isPlayer) { this.onEvent('hit', { type: 'fence' }); audio.crash(); this.shake = 1; }
        }
        // Detect the actual plane crossing so early/late jumps are judged fairly.
        const crossed = state.prevDs !== null && state.prevDs < 0 && ds >= 0;
        if (crossed && inLane && !state.hit) {
          state.crossed = true;
          if (r.y > 0.65) {
            r.jumps++;
            r.cleanJumps++;
            r.jumpStreak++;
            r.bestStreak = Math.max(r.bestStreak, r.jumpStreak);
            r.speed = Math.min(r.speed + 0.8, r.maxSpeed * 1.2);
            if (isPlayer) { this.onEvent('jump_clean', { streak: r.jumpStreak }); audio.land(true); }
          } else {
            state.hit = true;
            r.hitObstacle = true; r.clean = false; r.jumpStreak = 0;
            r.speed *= 0.48; r.stumble = 1;
            if (isPlayer) { this.onEvent('hit', { type: 'fence' }); audio.crash(); this.shake = 1; }
          }
        }
        if (ds > 4) { state.crossed = false; state.hit = false; }
      } else if (o.type === 'water' || o.type === 'mud') {
        const isWater = o.type === 'water';
        if (along < 3 && lat < half && !r.airborne) {
          if (isWater) r.inWater = true; else r.inMud = true;
          r.speed -= r.speed * (isWater ? 0.5 : 0.35) * dt;
          if (!state.contact) {
            state.contact = true;
            r.hitObstacle = true;
            r.clean = false;
            r.jumpStreak = 0;
            if (isPlayer) {
              this.onEvent(isWater ? 'splash' : 'mud', {});
              if (isWater) audio.splash(); else audio.mud();
            }
          }
        }
        if (ds > 4) state.contact = false;
      }
      state.prevDs = ds;
    });
    if (!r.inWater) r._waterSfx = false;
    if (!r.inMud) r._mudSfx = false;
    r.wet = r.inWater ? 1 : Math.max(0, r.wet - dt);
    r.muddy = r.inMud ? 1 : Math.max(0, r.muddy - dt);
  }

  // ---------------- AI ----------------
  _updateAI(dt) {
    const L = this.path.length;
    const player = this.player;
    const difficultyScale = clamp(0.9 + ((this.trackDef.difficulty || 1) - 1) * 0.025, 0.9, 1.03);
    for (const r of this.racers) {
      if (r.isPlayer) continue;
      if (r.finished) {
        r.speed = Math.max(0, r.speed - 2.5 * dt);
        this._integrate(r, dt);
        continue;
      }
      const skill = r.def.skill;
      const gap = player.s - r.s;
      let target = r.maxSpeed * (0.8 + 0.2 * skill) * difficultyScale;
      if (r.def.style === 'aggressive') target *= 1.025;
      if (r.def.style === 'technical') target *= 0.985;
      if (gap > 38) target *= 1.07;
      else if (gap < -38) target *= 0.94;
      if (r.exhausted) target *= 0.62;
      const lapsLeft = this.laps - r.s / L;
      if (lapsLeft <= 0.5 && r.staminaCur > r.staminaMax * 0.25) target *= 1.04;
      r.aiTargetSpeed = target;

      if (r.speed < target) r.speed += r.accel * dt * (1 - clamp(r.speed / (target * 1.2), 0, 1) * 0.65);
      else r.speed = Math.max(target, r.speed - 5 * dt);

      const lookS = r.s + r.speed * 1.4;
      const curv = this._signedCurvature(lookS);
      let desiredLane = -curv.sign * (this.trackDef.width / 2 - 2.5) * 0.65;
      for (const o of this.obstacles) {
        let ds = this.path.wrap(o.s - r.s);
        if (ds > L / 2) ds -= L;
        if (ds > 0 && ds < r.speed * 2.4 && Math.abs(r.lane - o.lane) < (o.w || 8) / 2 + 1.2) {
          const freeSide = r.lane >= o.lane ? 1 : -1;
          desiredLane = o.lane + freeSide * ((o.w || 8) / 2 + 1.6);
          if (o.type === 'fence' && !r.airborne && r.jumpCooldown <= 0) {
            const jumpDist = r.speed * (r.jumpV / GRAVITY) * 0.68;
            if (ds < jumpDist && ds > 0.8) {
              r.vy = r.jumpV * (0.88 + 0.2 * skill);
              r.airborne = true; r.airTime = 0; r.jumpCooldown = 0.4;
            }
          }
        }
      }
      // Simple horse-to-horse avoidance.
      for (const other of this.racers) {
        if (other === r) continue;
        if (Math.abs(other.s - r.s) < 3.5 && Math.abs(other.lane - r.lane) < 1.7) {
          desiredLane = r.lane + (r.lane >= other.lane ? 1.7 : -1.7);
          r.speed *= 0.998;
        }
      }
      desiredLane = clamp(desiredLane, -(this.trackDef.width / 2 - 1.2), this.trackDef.width / 2 - 1.2);
      const steerRate = lerp(2.8, 6.8, skill) * (r.def.style === 'technical' ? 1.15 : 1);
      r.lane += clamp(desiredLane - r.lane, -steerRate * dt, steerRate * dt);
      r.turnVis = clamp((desiredLane - r.lane) * 0.4, -1, 1);

      r.sprinting = r.staminaCur > r.staminaMax * 0.5 && Math.abs(curv.abs) < 0.004 && r.speed > r.maxSpeed * 0.72;
      if (r.sprinting) { r.speed += 2.2 * dt; r.sprintTime += dt; r.staminaCur -= 6 * dt; }
      else if (r.speed > r.maxSpeed * 0.82) r.staminaCur -= 1.2 * dt;
      else r.staminaCur += 2.5 * dt;
      r.staminaCur = clamp(r.staminaCur, 0, r.staminaMax);
      if (r.staminaCur <= 0) r.exhausted = true;
      if (r.exhausted && r.staminaCur > r.staminaMax * 0.3) r.exhausted = false;

      const vSafe = Math.sqrt((24 * r.grip) / Math.max(curv.abs, 1e-5));
      if (r.speed > vSafe) {
        r.speed -= (r.speed - vSafe) * 0.8 * dt;
        r.lane += curv.sign * 3.5 * dt;
      }
      r.jumpCooldown = Math.max(0, r.jumpCooldown - dt);
      this._integrate(r, dt);
      this._checkObstacles(r, dt, false);
      r.maxSpeedReached = Math.max(r.maxSpeedReached, r.speed);
    }
  }

  // ---------------- rankings ----------------
  _updateRanks(announce = false) {
    const order = this.racers.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.place - b.place;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.s - a.s;
    });
    order.forEach((r, i) => {
      const newRank = r.finished ? r.place : i + 1;
      if (announce && r.isPlayer && newRank !== r.rank && this.state === 'racing') {
        this.onEvent(newRank < r.rank ? 'pos_up' : 'pos_down', { rank: newRank });
        if (newRank < r.rank) audio.positionUp(); else audio.positionDown();
      }
      r.rank = newRank;
    });
    this.standings = order;
  }

  // ---------------- camera ----------------
  _updateCamera(dt) {
    const p = this.player;
    const cam = this.camera;
    const pos = p.worldPos || p.model.root.position;
    const tan = p.tan || new THREE.Vector3(0, 0, 1);
    const nor = p.nor || new THREE.Vector3(1, 0, 0);
    let desired, look;
    if (this.cameraMode === 'far') {
      desired = pos.clone().addScaledVector(tan, -11).add(new THREE.Vector3(0, 5.5, 0));
      look = pos.clone().addScaledVector(tan, 9).add(new THREE.Vector3(0, 1.4, 0));
    } else if (this.cameraMode === 'tv') {
      desired = pos.clone().addScaledVector(nor, 10).add(new THREE.Vector3(0, 2.6, 0)).addScaledVector(tan, 3);
      look = pos.clone().addScaledVector(tan, 6).add(new THREE.Vector3(0, 1.2, 0));
    } else {
      desired = pos.clone().addScaledVector(tan, -6.4).addScaledVector(nor, 1.35).add(new THREE.Vector3(0, 2.9, 0));
      look = pos.clone().addScaledVector(tan, 8).add(new THREE.Vector3(0, 1.35, 0));
    }
    if (!this._camInit) { cam.position.copy(desired); this.camTarget.copy(look); this._camInit = true; }
    cam.position.lerp(desired, 1 - Math.pow(0.0005, dt));
    this.camTarget.lerp(look, 1 - Math.pow(0.0001, dt));
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2.4);
      const s = this.shake * 0.35;
      cam.position.x += rand(-s, s); cam.position.y += rand(-s, s) * 0.6; cam.position.z += rand(-s, s);
    }
    cam.lookAt(this.camTarget);
    const targetFov = 58 + (p.sprinting ? 9 : 0) + clamp(p.speed / p.maxSpeed, 0, 1) * 4;
    this.fovKick = lerp(this.fovKick, targetFov - 58, 1 - Math.pow(0.01, dt));
    cam.fov = 58 + this.fovKick;
    cam.updateProjectionMatrix();
    if (this.env?.sun) {
      this.env.sun.position.set(pos.x + 120, 180, pos.z + 80);
      this.env.sun.target.position.copy(pos);
      this.env.sun.target.updateMatrixWorld();
    }
  }

  // ---------------- visuals ----------------
  _updateVisuals(dt) {
    for (const r of this.racers) {
      const speed01 = clamp(r.speed / r.maxSpeed, 0, 1);
      r.model.stumble = r.stumble;
      r.model.update(dt, { speed01, airborne: r.airborne, turn: r.turnVis });
      if (r.stumble > 0) r.stumble = Math.max(0, r.stumble - dt * 2);
      if (r.speed > 4 && !r.airborne && Math.random() < dt * (4 + r.speed * 0.5)) {
        const back = r.worldPos.clone().addScaledVector(r.tan, -1.2);
        back.y = 0.15;
        const v = r.tan.clone().multiplyScalar(-r.speed * 0.15);
        this.dust.spawn(back, v, 0.4);
        if (r.inMud || r.muddy > 0) {
          const mud = r.worldPos.clone().addScaledVector(r.tan, -0.6);
          mud.y = 0.2;
          this.dust.spawn(mud, v, 0.7);
        }
      }
      if (r.inWater && Math.random() < dt * 20) {
        const w = r.worldPos.clone().addScaledVector(r.tan, -0.8);
        w.y = 0.1;
        this.dust.spawn(w, new THREE.Vector3(rand(-1, 1), rand(1, 3), rand(-1, 1)), 0.8);
      }
    }
  }

  _signedCurvature(s) {
    const a = this.path.sampleAt(s - 8, this._tmp);
    const b = this.path.sampleAt(s + 8, this._tmp2);
    const cross = a.tan.x * b.tan.z - a.tan.z * b.tan.x;
    const dot = a.tan.x * b.tan.x + a.tan.z * b.tan.z;
    const ang = Math.atan2(cross, dot);
    const k = ang / (16 * this.path.ds);
    return { abs: Math.abs(k), sign: Math.sign(k) || 0 };
  }

  getHint() {
    if (this.state !== 'racing') return '';
    const p = this.player;
    const L = this.path.length;
    for (const o of this.obstacles) {
      let ds = this.path.wrap(o.s - p.s);
      if (ds > L / 2) ds -= L;
      if (ds > 4 && ds < 26) {
        if (o.type === 'fence') return 'Fence ahead — press SPACE to jump!';
        if (o.type === 'water') return 'Water ahead — steer around or slow down!';
        if (o.type === 'mud') return 'Mud ahead — it will slow you down!';
      }
    }
    const curv = this._signedCurvature(p.s + p.speed * 1.6);
    if (curv.abs > 0.006) return 'Sharp turn ahead — ease off the throttle!';
    if (p.exhausted) return 'Exhausted! Ease off to recover stamina.';
    if (p.staminaCur < p.staminaMax * 0.25) return 'Stamina low — stop sprinting!';
    if (this.laps - p.s / L <= 0.5 && p.rank > 1) return 'Final stretch — give it everything!';
    return '';
  }

  // ---------------- finishing / objectives ----------------
  _finishRacer(r) {
    if (r.finished) return;
    r.finished = true;
    r.finishTime = this.time;
    r.place = ++this._finishedCount;
    if (r.isPlayer) {
      this.state = 'finished';
      this.finished = true;
      this._evaluateObjective();
      this._updateRanks(false);
      this.onEvent('finish', { time: this.time, position: r.place });
      if (r.place === 1) this.confetti.burst(r.worldPos, 140);
      if (r.place <= 3) audio.fanfare(); else audio.defeat();
      this._scheduleFinish(1300);
    }
  }

  _checkTimeLimit() {
    const o = this.objective;
    if (!o || o.type !== 'time_limit' || this.player.finished || this.state !== 'racing') return;
    if (this.time > o.value) {
      this._objFailed = true;
      this._objFailedReason = 'Out of time!';
      this.onEvent('objective_failed', { reason: this._objFailedReason });
      this.state = 'finished';
      this.finished = true;
      this._evaluateObjective();
      this._scheduleFinish(800);
    }
  }

  _scheduleFinish(delay) {
    if (this._finishTimer) clearTimeout(this._finishTimer);
    this._finishTimer = setTimeout(() => {
      this._finishTimer = null;
      if (!this.resultSent && this.state !== 'quit') {
        this.resultSent = true;
        this.onFinish(this._buildResult());
      }
    }, delay);
  }

  _evaluateObjective() {
    const o = this.objective;
    if (!o) { this.objectiveOK = true; return true; }
    const p = this.player;
    const position = p.place || p.rank;
    let ok = false;
    switch (o.type) {
      case 'finish': ok = p.finished; break;
      case 'reach_speed': ok = p.maxSpeedReached * 3.6 >= o.value; break;
      case 'jump_count': ok = p.jumps >= o.value; break;
      case 'no_hit': ok = p.finished && !p.hitObstacle && !this._objFailed; break;
      case 'sprint_time': ok = p.sprintTime >= o.value; break;
      case 'time_limit': ok = p.finished && this.time <= o.value && !this._objFailed; break;
      case 'combo': ok = p.finished && this.time <= o.time && p.jumps >= o.jumps; break;
      case 'jump_streak': ok = p.bestStreak >= o.value; break;
      case 'clean_jump_streak': ok = p.bestStreak >= o.value && !p.hitObstacle; break;
      case 'speed_distance': ok = this._speedDist >= o.dist && p.maxSpeedReached * 3.6 >= o.speed; break;
      case 'beat_rival': {
        const rival = this.racers.find(r => r.def.name === o.rival);
        ok = !!rival && (rival.finished ? p.finished && p.place < rival.place : p.finished);
        break;
      }
      case 'no_sprint': ok = p.finished && p.sprintTime <= 0.5; break;
      case 'top_n': ok = p.finished && position <= o.value; break;
      case 'win': ok = p.finished && position === 1; break;
      default: ok = true;
    }
    if (this._objFailed) ok = false;
    this.objectiveOK = ok;
    return ok;
  }

  _buildResult() {
    const p = this.player;
    const position = p.place || p.rank || this.racers.length;
    if (this.objective) this._evaluateObjective();
    else this.objectiveOK = true;
    return {
      mode: this.mode, trackId: this.trackDef.id, trackName: this.trackDef.name,
      position, totalRacers: this.racers.length,
      time: p.finished ? p.finishTime : this.time,
      laps: this.laps, jumps: p.jumps, cleanJumps: p.cleanJumps, bestStreak: p.bestStreak,
      hitObstacle: p.hitObstacle, clean: !p.hitObstacle, won: this.mode === 'race' && position === 1,
      sprintTime: p.sprintTime, maxSpeed: p.maxSpeedReached * 3.6,
      objectiveOK: this.objectiveOK,
      objectiveText: this.objective ? this._objectiveText(this.objective) : '',
      objectiveFailedReason: this._objFailedReason || '',
      challengeId: this.opts.challengeId || null, trainingId: this.opts.trainingId || null,
      standings: (this.standings || this.racers).map(r => ({
        name: r.def.name, isPlayer: r.isPlayer, rank: r.place || r.rank,
        time: r.finishTime || this.time, color: r.def.color
      })),
      dist: p.dist, totalDist: this.laps * this.path.length
    };
  }

  _objectiveText(o) {
    switch (o.type) {
      case 'finish': return 'Complete the course.';
      case 'reach_speed': return `Reach ${o.value} km/h.`;
      case 'jump_count': return `Jump over ${o.value} fences.`;
      case 'no_hit': return 'Finish without hitting any obstacle.';
      case 'sprint_time': return `Sprint for ${o.value} seconds.`;
      case 'time_limit': return `Finish under ${o.value} seconds.`;
      case 'combo': return `Finish under ${o.time}s with ${o.jumps} jumps.`;
      case 'jump_streak': return `Jump ${o.value} fences in a row.`;
      case 'clean_jump_streak': return `Land ${o.value} clean jumps in a row.`;
      case 'speed_distance': return `Hold ${o.speed}+ km/h for ${o.dist}m.`;
      case 'beat_rival': return `Finish ahead of ${o.rival}.`;
      case 'no_sprint': return 'Finish without sprinting.';
      case 'top_n': return `Finish in the top ${o.value}.`;
      case 'win': return 'Win the race.';
      default: return '';
    }
  }

  _trackSpeedDistance(dt) {
    if (!this.objective || this.objective.type !== 'speed_distance') return;
    if (this.player.speed * 3.6 >= this.objective.speed) this._speedDist += this.player.speed * dt;
  }

  dispose() {
    this.quit();
    audio.setGallop(0);
    this.scene.traverse(o => {
      if (o.isMesh || o.isPoints) {
        o.geometry?.dispose?.();
        const materials = Array.isArray(o.material) ? o.material : [o.material];
        for (const material of materials) {
          if (!material) continue;
          if (material.map && !material.userData?.shared) material.map.dispose?.();
          if (!material.userData?.shared) material.dispose?.();
        }
      }
    });
    this.dust?.dispose(this.scene);
    this.renderer.renderLists?.dispose?.();
  }
}
