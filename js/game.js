// ============================================================
// game.js — application controller: scenes, modes, rewards, loop
// ============================================================
import * as THREE from '../vendor/three.module.js';
import { $, $$, clamp, choice, formatCoins, levelFromXP } from './config.js';
import { HORSES, RIVALS, TRACKS, TRAINING_TRACK, WEEKLY_TOURNAMENT, LIMITED_RACES } from './data.js';
import * as SV from './save.js';
import { audio } from './audio.js';
import { initInput, input, onPause, clearInputs, isTouchDevice } from './input.js';
import { HorseModel } from './horses3d.js';
import { createRenderer, buildPaddock, applyQuality, TrackPath } from './world3d.js';
import { Race } from './race.js';
import { UI } from './ui.js';

// Keep the horse's appearance in sync with the equipped tack. These are visual
// colors only; stat bonuses are calculated by save.js.
function getTackOptions(profile) {
  const equipped = cat => SV.equipById(profile.equipped[cat])?.id;
  const saddle = equipped('saddle');
  const bridle = equipped('bridle');
  const reins = equipped('reins');
  const armor = equipped('armor');
  const deco = equipped('deco');
  return {
    saddleColor: {
      saddle_basic: 0x4a2e1a, saddle_racing: 0x202838, saddle_leather: 0x6b3d22,
      saddle_pro: 0x263c54, saddle_elite: 0x172334, saddle_legend: 0x8a6512
    }[saddle] || 0x4a2e1a,
    blanket: {
      saddle_basic: 0xc8452f, saddle_racing: 0x3a7bd0, saddle_leather: 0x7a4a2b,
      saddle_pro: 0x2a5a8a, saddle_elite: 0x5a3a8a, saddle_legend: 0xe8b53a
    }[saddle] || 0xc8452f,
    bridleColor: {
      bridle_basic: 0x3a2416, bridle_leather: 0x6b3d22, bridle_precision: 0x202838,
      bridle_pro: 0x3a3a46, bridle_royal: 0xc8b070
    }[bridle] || 0x3a2416,
    reinColor: {
      reins_basic: 0x2a1a10, reins_grip: 0x20242a, reins_pro: 0x3a2416,
      reins_elite: 0x263c54, reins_legend: 0xc8b070
    }[reins] || 0x2a1a10,
    armorColor: {
      armor_wraps: 0xd8c29a, armor_boots: 0x4a5260, armor_guardian: 0x59636f,
      armor_champion: 0xe8b53a
    }[armor] || null,
    armorId: armor || null,
    decoColor: {
      deco_pad: 0xf0d38a, deco_shoes: 0xe8b53a, deco_banner: 0xc8452f,
      deco_crown: 0xf5d271
    }[deco] || null,
    decoId: deco || null
  };
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    SV.load();
    this.profile = SV.getProfile();
    this.quality = this.profile.settings.graphics || 'medium';
    this.units = this.profile.settings.units || 'km';
    this.cameraMode = this.profile.settings.camera || 'near';
    this.isTouch = isTouchDevice();
    this.renderer = createRenderer(canvas);
    applyQuality(this.renderer, new THREE.Scene(), this.quality);

    this.mode = 'menu';
    this.currentScreen = 'screen-main-menu';
    this.returnScreen = 'screen-main-menu';
    this.race = null;
    this.lastRun = null;
    this.lastResult = null;
    this._raceToken = 0;
    this._trackLengths = new Map();
    this._lastFrame = performance.now();
    this._menuTime = 0;

    this._buildMenuScene();
    this.ui = new UI(this);
    this._applyAudioSettings();

    initInput();
    onPause(() => this.handlePauseKey());
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.race && this.mode === 'race' && !this.paused) this.pauseRace();
    });
    // WebAudio must be started by a user gesture.
    const unlockAudio = () => { audio.init(); audio.resume(); };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });

    this.go('screen-main-menu');
    this.resize();
  }

  // ---------------- menu scene ----------------
  _buildMenuScene() {
    const paddock = buildPaddock(this.quality);
    this.menuScene = paddock.scene;
    this.menuEnv = paddock.env;
    this.menuCamera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 500);
    this.menuCamera.position.set(5.4, 3.0, 7.4);
    this.menuCamera.lookAt(0, 1.15, 0);
    this.menuHorse = null;
    this.refreshMenuHorse();
  }

  refreshMenuHorse() {
    if (!this.menuScene) return;
    if (this.menuHorse) {
      this.menuScene.remove(this.menuHorse.root);
      this.menuHorse.dispose();
      this.menuHorse = null;
    }
    const p = SV.getProfile();
    const horse = SV.getHorseVisual(p.selectedHorse) || HORSES[0];
    this.menuHorse = new HorseModel(horse, {
      rider: true,
      silk: 0xc8452f,
      ...getTackOptions(p)
    });
    this.menuHorse.root.position.set(0, 0, 0);
    this.menuHorse.root.rotation.y = 0.35;
    this.menuHorse.root.scale.setScalar(1.35);
    this.menuScene.add(this.menuHorse.root);
    this.menuHorse.update(0, { speed01: 0, airborne: false, turn: 0 });
  }

  // ---------------- navigation ----------------
  go(id) {
    if (!id) return;
    if (this.race && this.mode === 'race') this._disposeRace();
    this.mode = 'menu';
    this.currentScreen = id;
    this.returnScreen = id === 'screen-main-menu' ? 'screen-main-menu' : this.returnScreen;
    input.enabled = false;
    clearInputs();
    audio.setGallop(0);
    $('#topbar').classList.remove('hidden');
    $('#hud').classList.add('hidden');
    $('#touch-controls').classList.add('hidden');
    $('#pause-menu').classList.add('hidden');
    $('#countdown').classList.add('hidden');
    this.ui.showScreen(id);
    this.ui.updateTopbar();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    if (this.menuCamera) { this.menuCamera.aspect = w / h; this.menuCamera.updateProjectionMatrix(); }
    if (this.race) { this.race.camera.aspect = w / h; this.race.camera.updateProjectionMatrix(); }
  }

  // ---------------- race setup ----------------
  trackLength(track) {
    if (!this._trackLengths.has(track.id)) {
      this._trackLengths.set(track.id, new TrackPath(track.points, true, 240).length);
    }
    return this._trackLengths.get(track.id);
  }

  _makeOpponents(track, count, objective = null) {
    count = clamp(Math.round(count), 0, 7);
    if (!count) return [];
    let pool = RIVALS.slice().sort((a, b) => Math.abs(a.skill - track.rivalSkill) - Math.abs(b.skill - track.rivalSkill));
    // Keep a little variety while retaining a track-appropriate skill band.
    const picked = [];
    if (objective?.type === 'beat_rival') {
      const rival = RIVALS.find(r => r.name === objective.rival);
      if (rival) { picked.push(rival); pool = pool.filter(r => r.name !== rival.name); }
    }
    for (const r of pool) {
      if (picked.length >= count) break;
      if (!picked.includes(r)) picked.push(r);
    }
    return picked.slice(0, count).map((r, i) => ({
      name: r.name, color: r.color, skill: r.skill, style: r.style,
      horse: HORSES[(i * 3 + track.difficulty + 1) % HORSES.length]
    }));
  }

  startRace(track, opponentCount) {
    if (!track || SV.level() < track.unlock) return;
    this.returnScreen = 'screen-race-select';
    this.lastRun = { kind: 'race', track, opponentCount: opponentCount || track.opponents };
    this._launchRace({
      trackDef: track,
      mode: 'race',
      laps: track.laps,
      opponents: this._makeOpponents(track, opponentCount || track.opponents),
      objective: null,
      challengeId: null,
      trainingId: null
    });
  }

  startTraining(exercise) {
    if (!exercise || SV.level() < Math.max(1, exercise.diff)) return;
    this.returnScreen = 'screen-training';
    this.lastRun = { kind: 'training', exercise };
    const track = { ...TRAINING_TRACK, laps: exercise.laps || 1 };
    this._launchRace({
      trackDef: track,
      mode: 'training',
      laps: exercise.laps || 1,
      opponents: [],
      objective: exercise.objective,
      challengeId: null,
      trainingId: exercise.id
    });
  }

  startChallenge(challenge) {
    if (!challenge || SV.level() < challenge.unlock) return;
    const track = TRACKS.find(t => t.id === challenge.track);
    if (!track) return;
    this.returnScreen = 'screen-challenge';
    this.lastRun = { kind: 'challenge', challenge };
    const count = track.opponents;
    this._launchRace({
      trackDef: { ...track, laps: challenge.laps || track.laps },
      mode: 'challenge',
      laps: challenge.laps || track.laps,
      opponents: this._makeOpponents(track, count, challenge.objective),
      objective: challenge.objective,
      challengeId: challenge.id,
      trainingId: null
    });
  }

  startWeekly() {
    const event = WEEKLY_TOURNAMENT;
    if (SV.level() < event.unlock) return;
    const track = TRACKS.find(t => t.id === event.track);
    if (!track) return;
    this.returnScreen = 'screen-race-select';
    this.lastRun = { kind: 'weekly', event, track };
    this._launchRace({
      trackDef: { ...track, laps: event.laps }, mode: 'weekly', laps: event.laps,
      opponents: this._makeOpponents(track, event.opponents), objective: { type: 'win' },
      challengeId: null, trainingId: null
    });
  }

  startLimited(event) {
    if (!event || SV.level() < event.unlock) return;
    const track = TRACKS.find(t => t.id === event.track);
    if (!track) return;
    this.returnScreen = 'screen-race-select';
    this.lastRun = { kind: 'limited', event, track };
    this._launchRace({
      trackDef: { ...track, laps: event.laps }, mode: 'limited', laps: event.laps,
      opponents: this._makeOpponents(track, event.opponents), objective: { type: 'top_n', value: 3 },
      challengeId: null, trainingId: null
    });
  }

  _launchRace(opts) {
    if (this.race) this._disposeRace();
    this._raceToken++;
    const token = this._raceToken;
    const p = SV.getProfile();
    const horse = SV.getHorseVisual(p.selectedHorse) || HORSES[0];
    const stats = SV.effectiveStats(horse.id);

    this.mode = 'race';
    this.currentScreen = 'race';
    this.paused = false;
    this.lastResult = null;
    $$('.screen').forEach(s => s.classList.add('hidden'));
    $('#topbar').classList.add('hidden');
    $('#pause-menu').classList.add('hidden');
    $('#settings-modal').classList.add('hidden');
    $('#confirm-modal').classList.add('hidden');
    $('#daily-modal').classList.add('hidden');
    this.ui.resetHUDCache();

    this.race = new Race({
      renderer: this.renderer,
      trackDef: opts.trackDef,
      mode: opts.mode,
      laps: opts.laps,
      playerHorse: horse,
      playerStats: stats,
      tack: getTackOptions(p),
      opponents: opts.opponents,
      objective: opts.objective,
      challengeId: opts.challengeId,
      trainingId: opts.trainingId,
      quality: this.quality,
      cameraMode: this.cameraMode,
      onEvent: (type, data) => this._onRaceEvent(type, data, token),
      onFinish: result => {
        if (token === this._raceToken) this._finishRace(result);
      }
    });
    this.ui.showHUD(opts.trackDef.name, this.race.racers.length, opts.laps);
    input.enabled = true;
    clearInputs();
    audio.init();
    audio.resume();
    audio.neigh();
    this.race.start();
    this._lastFrame = performance.now();
  }

  _onRaceEvent(type, data, token) {
    if (token !== this._raceToken) return;
    const ui = this.ui;
    switch (type) {
      case 'count': ui.showCountdown(data.n); break;
      case 'go':
        ui.showCountdown(0);
        break;
      case 'jump_clean':
        ui.feed(data.streak > 1 ? `Clean jump ×${data.streak}!` : 'Clean jump!', 'good');
        ui.floatText('+ Jump');
        break;
      case 'hit':
        ui.feed('Obstacle hit — speed lost!', 'bad');
        ui.flash();
        break;
      case 'splash': ui.feed('Splash! Slow going through water.', 'bad'); break;
      case 'mud': ui.feed('Muddy hoofing — keep your balance!', 'bad'); break;
      case 'exhausted': ui.feed('Exhausted! Ease off to recover.', 'bad'); break;
      case 'recovered': ui.feed('Stamina recovered!', 'good'); break;
      case 'pos_up': ui.feed(`Position up: ${data.rank}${data.rank === 1 ? ' — leading!' : ''}`, 'good'); break;
      case 'pos_down': ui.feed(`Position: ${data.rank}`, 'bad'); break;
      case 'lap': ui.feed(`Lap ${data.lap} — keep pushing!`, 'gold'); audio.checkpoint(); break;
      case 'checkpoint': ui.feed(`Checkpoint ${data.index + 1}/3 · Lap ${data.lap}`, 'gold'); audio.checkpoint(); break;
      case 'objective_failed': ui.feed(data.reason || 'Objective failed', 'bad'); break;
      case 'finish': ui.toast(data && this.race?.player?.rank === 1 ? 'Victory!' : 'Finish line!'); break;
      default: break;
    }
  }

  _finishRace(result) {
    if (!this.race || this.mode !== 'race') return;
    this.mode = 'results';
    input.enabled = false;
    clearInputs();
    audio.setGallop(0);
    this.ui.hideHUD();
    this.ui.hideCountdown();

    const run = this.lastRun;
    const mode = result.mode;
    let coins = 0, xp = 0;
    let firstTime = false;
    if (mode === 'race') {
      const track = TRACKS.find(t => t.id === result.trackId) || run?.track;
      const pos = clamp(result.position || result.totalRacers, 1, 5);
      const rewards = track?.rewards || { coins: [100, 70, 45], xp: [40, 25, 15] };
      coins = rewards.coins[Math.min(pos - 1, rewards.coins.length - 1)] || 80;
      xp = rewards.xp[Math.min(pos - 1, rewards.xp.length - 1)] || 25;
      // Small performance bonuses keep clean jumping and records rewarding.
      coins += (result.clean ? 35 : 0) + Math.min(80, (result.jumps || 0) * 6);
      xp += (result.clean ? 12 : 0);
    } else if (mode === 'weekly' || mode === 'limited') {
      const event = run?.event;
      if (event && result.objectiveOK) {
        coins = event.reward.coins;
        xp = event.reward.xp;
      } else {
        coins = event ? Math.round(event.reward.coins * 0.2) : 60;
        xp = event ? Math.round(event.reward.xp * 0.2) : 20;
      }
    } else if (mode === 'training') {
      const exercise = run?.exercise;
      firstTime = !!exercise && !SV.trainingCompleted(exercise.id);
      if (result.objectiveOK && exercise) {
        coins = firstTime ? exercise.reward.coins : Math.round(exercise.reward.coins * 0.4);
        xp = firstTime ? exercise.reward.xp : Math.round(exercise.reward.xp * 0.4);
      } else {
        coins = 25; xp = 8;
      }
    } else if (mode === 'challenge') {
      const challenge = run?.challenge;
      firstTime = !!challenge && !SV.challengeDone(challenge.id);
      if (result.objectiveOK && challenge) {
        coins = firstTime ? challenge.reward.coins : Math.round(challenge.reward.coins * 0.25);
        xp = firstTime ? challenge.reward.xp : Math.round(challenge.reward.xp * 0.25);
      } else {
        coins = 40; xp = 12;
      }
    }
    result.coins = coins;
    result.xp = xp;
    // Training is solo practice; championship and challenge races can produce wins.
    result.won = mode !== 'training' && result.position === 1;

    const oldBest = ['race', 'weekly', 'limited'].includes(mode) ? SV.getProfile().stats.bestTimes[result.trackId] : null;
    const unlocks = SV.recordRace(result);
    unlocks.newBest = !!(['race', 'weekly', 'limited'].includes(mode) && result.time > 0 && (!oldBest || result.time < oldBest));
    unlocks.trainingFirst = mode === 'training' && firstTime && result.objectiveOK;
    unlocks.challengeFirst = mode === 'challenge' && firstTime && result.objectiveOK;
    this.lastResult = result;
    this.lastRewards = unlocks;
    this.ui.updateTopbar();
    this.ui.showResults(result, unlocks);
    if (unlocks.achievements?.length) audio.achievement();
  }

  retryLast() {
    const run = this.lastRun;
    if (!run) { this.go('screen-main-menu'); return; }
    if (this.race) this._disposeRace();
    if (run.kind === 'race') this.startRace(run.track, run.opponentCount);
    else if (run.kind === 'training') this.startTraining(run.exercise);
    else if (run.kind === 'challenge') this.startChallenge(run.challenge);
    else if (run.kind === 'weekly') this.startWeekly();
    else if (run.kind === 'limited') this.startLimited(run.event);
  }

  continueAfterResults() {
    const run = this.lastRun;
    if (this.race) this._disposeRace();
    if (run?.kind === 'training') this.go('screen-training');
    else if (run?.kind === 'challenge') this.go('screen-challenge');
    else this.go('screen-race-select');
  }

  _disposeRace() {
    this._raceToken++;
    if (this.race) {
      this.race.quit();
      this.race.dispose();
      this.race = null;
    }
    audio.setGallop(0);
    input.enabled = false;
    clearInputs();
    this.ui?.hideHUD();
    this.ui?.hideCountdown();
  }

  // ---------------- pause ----------------
  pauseRace() {
    if (!this.race || this.mode !== 'race' || this.paused) return;
    this.paused = true;
    this.race.pause();
    input.enabled = false;
    clearInputs();
    audio.setGallop(0);
    $('#pause-info').innerHTML = `${this.race.trackDef.name}<br>Time: ${this.race.time.toFixed(1)}s · Position ${this.race.player.rank}/${this.race.racers.length}`;
    $('#pause-menu').classList.remove('hidden');
  }

  resumeRace() {
    if (!this.race || !this.paused) return;
    this.paused = false;
    this.race.resume();
    input.enabled = true;
    $('#pause-menu').classList.add('hidden');
    this._lastFrame = performance.now();
  }

  restartRace() {
    if (!this.race) return;
    $('#pause-menu').classList.add('hidden');
    this.paused = false;
    this.race.restart();
    this.race.start();
    this.ui.resetHUDCache();
    this.ui.showHUD(this.race.trackDef.name, this.race.racers.length, this.race.laps);
    input.enabled = true;
    this._lastFrame = performance.now();
  }

  quitRace() {
    $('#pause-menu').classList.add('hidden');
    const back = this.returnScreen || 'screen-main-menu';
    this._disposeRace();
    this.mode = 'menu';
    this.go(back);
  }

  handlePauseKey() {
    if (!$('#settings-modal').classList.contains('hidden')) { this.ui.closeSettings(); return; }
    if (!$('#confirm-modal').classList.contains('hidden')) { this.ui.closeConfirm(); return; }
    if (!$('#daily-modal').classList.contains('hidden')) { $('#daily-modal').classList.add('hidden'); return; }
    if (this.race && this.mode === 'race') {
      if (this.paused) this.resumeRace(); else this.pauseRace();
    }
  }

  // ---------------- settings / persistence ----------------
  _applyAudioSettings() {
    const s = SV.getProfile().settings;
    audio.setMusicVol((s.music ?? 50) / 100);
    audio.setSfxVol((s.sfx ?? 80) / 100);
    audio.setMuted(!!s.muted);
    this.units = s.units || 'km';
    this.cameraMode = s.camera || 'near';
    this.quality = s.graphics || 'medium';
  }

  setSetting(key, value) {
    const p = SV.getProfile();
    p.settings[key] = value;
    SV.save();
    if (key === 'music') {
      audio.setMusicVol(value / 100);
      $('#set-music-val').textContent = value;
    } else if (key === 'sfx') {
      audio.setSfxVol(value / 100);
      $('#set-sfx-val').textContent = value;
    } else if (key === 'graphics') {
      this.quality = value;
      applyQuality(this.renderer, this.menuScene, value);
      if (this.race) applyQuality(this.renderer, this.race.scene, value);
      $$('#set-graphics button').forEach(b => b.classList.toggle('active', b.dataset.q === value));
    } else if (key === 'camera') {
      this.cameraMode = value;
      if (this.race) this.race.cameraMode = value;
      $$('#set-camera button').forEach(b => b.classList.toggle('active', b.dataset.c === value));
    } else if (key === 'units') {
      this.units = value;
      $$('#set-units button').forEach(b => b.classList.toggle('active', b.dataset.u === value));
    }
    audio.click();
  }

  toggleMute() {
    audio.init();
    const p = SV.getProfile();
    p.settings.muted = !audio.muted;
    audio.setMuted(p.settings.muted);
    SV.save();
    $('#btn-mute').textContent = audio.muted ? '🔇' : '🔊';
    return audio.muted;
  }

  resetSave() {
    SV.resetProfile();
    this.profile = SV.getProfile();
    this._applyAudioSettings();
    this.refreshMenuHorse();
    this.ui.closeSettings();
    this.go('screen-main-menu');
    this.ui.toast('Progress reset. A fresh start!');
  }

  // ---------------- main loop ----------------
  start() {
    this._lastFrame = performance.now();
    requestAnimationFrame(t => this._loop(t));
  }

  _loop(now) {
    const dt = clamp((now - this._lastFrame) / 1000, 0, 0.2);
    this._lastFrame = now;
    try {
      if (this.race && (this.mode === 'race' || this.mode === 'results')) {
        if (!this.paused) {
          // Fixed substeps keep physics and input timing stable when rendering
          // is slow (notably on mobile GPUs and software WebGL).
          let remaining = dt;
          while (remaining > 0.0001) {
            const step = Math.min(remaining, 1 / 60);
            this.race.update(step);
            remaining -= step;
          }
        }
        if (this.mode === 'race') {
          this.ui.updateHUD(this.race);
          // Also clear a stale countdown if a frame was interrupted or the tab
          // was suspended during the start sequence.
          if (this.race.state === 'racing' && this.race.time > 1) $('#countdown').classList.add('hidden');
        }
        this.renderer.render(this.race.scene, this.race.camera);
      } else {
        this._menuTime += dt;
        if (this.menuHorse) {
          this.menuHorse.root.rotation.y = 0.35 + Math.sin(this._menuTime * 0.35) * 0.12;
          this.menuHorse.update(dt, { speed01: 0, airborne: false, turn: Math.sin(this._menuTime * 0.5) * 0.08 });
        }
        this.renderer.render(this.menuScene, this.menuCamera);
      }
    } catch (err) {
      console.error('Render loop error', err);
    }
    requestAnimationFrame(t => this._loop(t));
  }
}
