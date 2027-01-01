// ============================================================
// ui.js — screens, HUD, modals, results
// ============================================================
import { $, $$, el, clamp, formatTime, formatCoins, STAT_LABEL, levelFromXP } from './config.js';
import { HORSES, EQUIPMENT, EQUIP_CATS, TRACKS, TRAINING_TRACK, TRAINING, CHALLENGES, ACHIEVEMENTS, DAILY_REWARDS, RIVALS, WEEKLY_TOURNAMENT, LIMITED_RACES } from './data.js';
import * as SV from './save.js';
import { audio } from './audio.js';

const STAT_SHORT = { speed: 'SPD', accel: 'ACC', stamina: 'STA', jump: 'JMP', handling: 'HDL' };

export class UI {
  constructor(game) {
    this.game = game;
    this.current = 'screen-main-menu';
    this.selectedTrack = null;
    this.shopTab = 'saddle';
    this.stableSel = null;
    this.raceOppCount = null;
    this._bind();
  }

  // ---------------- navigation ----------------
  _bind() {
    document.addEventListener('click', e => {
      const go = e.target.closest('[data-go]');
      if (go) { audio.init(); audio.click(); this.game.go(go.dataset.go); return; }
    });
    const mute = $('#btn-mute');
    mute && mute.addEventListener('click', () => {
      audio.init();
      const m = this.game.toggleMute();
      mute.textContent = m ? '🔇' : '🔊';
    });
    const set = $('#btn-settings');
    set && set.addEventListener('click', () => { audio.click(); this.openSettings(); });
    $('#btn-close-settings') && $('#btn-close-settings').addEventListener('click', () => { audio.click(); this.closeSettings(); });
    $('#btn-reset-save') && $('#btn-reset-save').addEventListener('click', () => {
      audio.click();
      this.confirm('Reset all progress?', 'This will erase your horses, coins, records and achievements. This cannot be undone.', () => {
        this.game.resetSave();
      });
    });
    // settings controls
    $('#set-music')?.addEventListener('input', e => this.game.setSetting('music', +e.target.value));
    $('#set-sfx')?.addEventListener('input', e => this.game.setSetting('sfx', +e.target.value));
    $('#set-graphics')?.addEventListener('click', e => {
      const b = e.target.closest('button'); if (b) this.game.setSetting('graphics', b.dataset.q);
    });
    $('#set-camera')?.addEventListener('click', e => {
      const b = e.target.closest('button'); if (b) this.game.setSetting('camera', b.dataset.c);
    });
    $('#set-units')?.addEventListener('click', e => {
      const b = e.target.closest('button'); if (b) this.game.setSetting('units', b.dataset.u);
    });
    // pause
    $('#btn-pause')?.addEventListener('click', () => this.game.pauseRace());
    $('#btn-resume')?.addEventListener('click', () => { audio.click(); this.game.resumeRace(); });
    $('#btn-restart-race')?.addEventListener('click', () => { audio.click(); this.game.restartRace(); });
    $('#btn-quit-race')?.addEventListener('click', () => { audio.click(); this.game.quitRace(); });
    // daily
    $('#btn-daily')?.addEventListener('click', () => { audio.init(); audio.click(); this.openDaily(); });
    $('#btn-claim-daily')?.addEventListener('click', () => this.claimDaily());
    $('#btn-close-daily')?.addEventListener('click', () => { audio.click(); $('#daily-modal').classList.add('hidden'); });
    // confirm
    $('#confirm-yes')?.addEventListener('click', () => { audio.click(); this._confirmCb && this._confirmCb(); this.closeConfirm(); });
    $('#confirm-no')?.addEventListener('click', () => { audio.click(); this.closeConfirm(); });
    // hud pause button
  }

  go(id) { this.game.go(id); }

  showScreen(id) {
    $$('.screen').forEach(s => s.classList.add('hidden'));
    const target = $('#' + id);
    if (target) { target.classList.remove('hidden'); }
    this.current = id;
    $('#topbar').classList.remove('hidden');
    if (id === 'screen-main-menu') this.renderMainMenu();
    if (id === 'screen-stable') this.renderStable();
    if (id === 'screen-horse-select') this.renderHorseSelect();
    if (id === 'screen-shop') this.renderShop();
    if (id === 'screen-training') this.renderTraining();
    if (id === 'screen-race-select') this.renderRaceSelect();
    if (id === 'screen-challenge') this.renderChallenges();
    if (id === 'screen-profile') this.renderProfile();
    if (id === 'screen-achievements') this.renderAchievements();
    if (id === 'screen-leaderboard') this.renderLeaderboard();
    this.updateTopbar();
    const scr = target;
    if (scr) { scr.scrollTop = 0; }
  }

  updateTopbar() {
    const p = SV.getProfile();
    const lv = levelFromXP(p.xp);
    $('#tb-level .tb-level-badge').textContent = lv.level;
    $('#tb-xp-fill').style.width = (lv.into / lv.need * 100).toFixed(1) + '%';
    $('#tb-coins').textContent = formatCoins(p.coins);
    $$('.coins-val').forEach(e => e.textContent = formatCoins(p.coins));
    const mute = $('#btn-mute');
    if (mute) mute.textContent = audio.muted ? '🔇' : '🔊';
    // daily badge
    const ds = SV.dailyStatus();
    $('#daily-badge').classList.toggle('hidden', !ds.available);
  }

  // ---------------- main menu ----------------
  renderMainMenu() {
    const p = SV.getProfile();
    const h = HORSES.find(x => x.id === p.selectedHorse) || HORSES[0];
    const lv = levelFromXP(p.xp);
    $('#menu-horse-tag').innerHTML = `Riding <b>${h.name}</b> · ${h.breed} · Level ${lv.level}`;
    this.updateTopbar();
  }

  // ---------------- stable ----------------
  renderStable() {
    const p = SV.getProfile();
    const lv = levelFromXP(p.xp).level;
    const list = $('#stable-list');
    list.innerHTML = '';
    for (const h of HORSES) {
      const owned = p.ownedHorses.includes(h.id);
      const locked = lv < h.unlock;
      const selected = p.selectedHorse === h.id;
      const item = el('div', 'stable-item' + (selected ? ' selected' : '') + (owned ? '' : ' locked'));
      const c = SV.getHorseVisual(h.id).colors;
      item.innerHTML = `
        <div class="si-swatch" style="--sw1:#${c.body.toString(16).padStart(6, '0')};--sw2:#${c.mane.toString(16).padStart(6, '0')}"></div>
        <div><div class="si-name">${h.name}</div><div class="si-breed">${h.breed}</div></div>
        <div class="si-price">${owned ? '<span class="si-owned">OWNED</span>' : (locked ? '🔒 Lv ' + h.unlock : '🪙 ' + formatCoins(h.price))}</div>`;
      item.addEventListener('click', () => { audio.click(); this.stableSel = h.id; this.renderStable(); });
      list.appendChild(item);
    }

    const detail = $('#stable-detail');
    const h = HORSES.find(x => x.id === this.stableSel) || HORSES.find(x => x.id === p.selectedHorse) || HORSES[0];
    this.stableSel = h.id;
    const owned = p.ownedHorses.includes(h.id);
    const locked = lv < h.unlock;
    const selected = p.selectedHorse === h.id;
    const eff = SV.effectiveStats(h.id);
    const up = SV.upgradeLevels(h.id);
    const eq = SV.equipBonuses();
    const c = SV.getHorseVisual(h.id).colors;
    const statsHtml = ['speed', 'accel', 'stamina', 'jump', 'handling'].map(k => {
      const base = h.stats[k];
      const bonus = eff[k] - base;
      return `<div class="stat-row"><span class="sr-name">${STAT_LABEL[k]}</span>
        <div class="sr-bar"><div class="sr-fill" style="width:${eff[k]}%"></div></div>
        <span class="sr-val">${eff[k]}</span></div>`;
    }).join('');
    const upgradesHtml = ['speed', 'accel', 'stamina', 'jump', 'handling'].map(k => {
      const lvl = up[k] || 0;
      const pips = Array.from({ length: SV.UPGRADE_MAX }, (_, i) => `<div class="ur-pip${i < lvl ? ' on' : ''}"></div>`).join('');
      const cost = SV.UPGRADE_COST(lvl);
      const maxed = lvl >= SV.UPGRADE_MAX;
      return `<div class="upgrade-row"><span class="ur-name">${STAT_LABEL[k]}</span>
        <div class="ur-pips">${pips}</div>
        <button class="btn" data-upgrade="${k}" ${(!owned || maxed || p.coins < cost) ? 'disabled' : ''}>${maxed ? 'MAX' : '🪙' + cost}</button></div>`;
    }).join('');
    detail.innerHTML = `
      <div class="sd-head">
        <div class="sd-swatch" style="--sw1:#${c.body.toString(16).padStart(6, '0')};--sw2:#${c.mane.toString(16).padStart(6, '0')}"></div>
        <div><div class="sd-name">${h.name}</div><div class="sd-breed">${h.breed} · <span class="rarity ${h.rarity}">${h.rarity}</span></div></div>
      </div>
      <div class="sd-desc">${h.desc}</div>
      <div class="stat-bars">${statsHtml}</div>
      ${eq && Object.values(eq).some(v => v > 0) ? `<div class="card-tags"><span class="tag gold">Equipment bonus: ${Object.entries(eq).filter(([k,v])=>v>0).map(([k,v])=>`+${v} ${STAT_SHORT[k]}`).join(', ')}</span></div>` : ''}
      <div class="section-title">Train &amp; Upgrade</div>
      <div class="upgrades">${upgradesHtml}</div>
      <div class="sd-actions"></div>`;
    const actions = detail.querySelector('.sd-actions');
    if (selected) {
      actions.appendChild(this._btn('Selected ✓', 'btn primary', null, true));
    } else if (owned) {
      actions.appendChild(this._btn('Select Horse', 'btn primary', () => {
        SV.selectHorse(h.id); audio.achievement(); this.game.refreshMenuHorse(); this.renderStable();
      }));
    } else if (locked) {
      actions.appendChild(this._btn(`🔒 Unlocks at level ${h.unlock}`, 'btn', null, true));
    } else {
      const b = this._btn(`Buy for 🪙 ${formatCoins(h.price)}`, 'btn primary', () => {
        if (SV.buyHorse(h.id)) {
          audio.fanfare(); this.game.refreshMenuHorse();
          this.coinBurst();
          this.toast(`🐴 ${h.name} joined your stable!`);
          this.renderStable();
        } else {
          this.toast('Not enough coins!');
        }
      });
      if (p.coins < h.price) b.disabled = true;
      actions.appendChild(b);
    }
    actions.appendChild(this._btn('Horse Selection', 'btn ghost', () => this.game.go('screen-horse-select')));
    // upgrade buttons
    detail.querySelectorAll('[data-upgrade]').forEach(btn => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.upgrade;
        if (SV.buyUpgrade(h.id, k)) {
          audio.coin(); this.coinBurst();
          this.toast(`${STAT_LABEL[k]} upgraded to level ${(SV.upgradeLevels(h.id)[k])}!`);
          this.renderStable();
        }
      });
    });
    this.updateTopbar();
  }

  renderHorseSelect() {
    const p = SV.getProfile();
    const lv = levelFromXP(p.xp).level;
    const grid = $('#horse-select-grid');
    if (!grid) return;
    grid.innerHTML = '';
    HORSES.forEach((h, i) => {
      const owned = p.ownedHorses.includes(h.id);
      const locked = lv < h.unlock;
      const selected = p.selectedHorse === h.id;
      const card = el('div', 'card horse-choice' + (selected ? ' selected' : '') + (locked ? ' locked' : ''));
      card.style.animationDelay = (i * 0.035) + 's';
      const c = SV.getHorseVisual(h.id).colors;
      card.innerHTML = `
        <div class="card-top"><div class="card-emoji horse-coat" style="--coat:#${c.body.toString(16).padStart(6, '0')};--mane:#${c.mane.toString(16).padStart(6, '0')}">🐴</div>
          <div><div class="card-title">${h.name}</div><div class="card-sub">${h.breed} · <span class="rarity ${h.rarity}">${h.rarity}</span></div></div></div>
        <div class="card-desc">${h.desc}</div>
        <div class="card-tags"><span class="tag">SPD ${h.stats.speed}</span><span class="tag">ACC ${h.stats.accel}</span><span class="tag">STA ${h.stats.stamina}</span><span class="tag">JMP ${h.stats.jump}</span><span class="tag">HDL ${h.stats.handling}</span></div>
        <div class="card-actions"></div>
        ${locked ? `<div class="lock-overlay"><div class="lo-ico">🔒</div><div>Unlocks at level ${h.unlock}</div></div>` : ''}`;
      const actions = card.querySelector('.card-actions');
      if (selected) actions.appendChild(this._btn('Selected ✓', 'btn primary', null, true));
      else if (owned) actions.appendChild(this._btn('Select Horse', 'btn primary', () => {
        SV.selectHorse(h.id);
        this.game.refreshMenuHorse();
        this.renderHorseSelect();
        this.updateTopbar();
        this.toast(`${h.name} is ready to ride!`);
      }));
      else actions.appendChild(this._btn(locked ? `🔒 Level ${h.unlock}` : 'Stable & Buy', 'btn', () => {
        this.stableSel = h.id;
        this.game.go('screen-stable');
      }, locked));
      const skinRow = el('div', 'skin-row');
      const skinOptions = [{ id: null, name: 'Original', price: 0, unlock: 1 }, ...SV.skinsForHorse(h.id)];
      for (const skin of skinOptions) {
        const skinOwned = !skin.id || p.ownedSkins.includes(skin.id);
        const skinLocked = lv < skin.unlock;
        const active = skin.id ? p.selectedSkins[h.id] === skin.id : !p.selectedSkins[h.id];
        const b = el('button', 'skin-btn' + (active ? ' active' : ''),
          `${skin.name}${!skinOwned && skin.id ? ` · 🪙${skin.price}` : ''}${skinLocked ? ' 🔒' : ''}`);
        b.disabled = skinLocked || !owned || (!skinOwned && p.coins < skin.price);
        b.addEventListener('click', () => {
          audio.init(); audio.click();
          let ok = false;
          if (skin.id && !skinOwned) ok = SV.buySkin(skin.id);
          else ok = SV.selectSkin(h.id, skin.id);
          if (ok) {
            this.game.refreshMenuHorse();
            this.renderHorseSelect();
            this.updateTopbar();
            this.toast(skin.id ? `${skin.name} equipped on ${h.name}!` : `${h.name}'s original coat equipped.`);
          } else this.toast('Earn more coins or unlock this skin first.');
        });
        skinRow.appendChild(b);
      }
      card.appendChild(skinRow);
      grid.appendChild(card);
    });
    this.updateTopbar();
  }

  _btn(label, cls, onClick, disabled = false) {
    const b = el('button', cls, label);
    if (disabled) b.disabled = true;
    else if (onClick) b.addEventListener('click', () => { audio.init(); audio.resume(); audio.click(); onClick(); });
    return b;
  }

  // ---------------- shop ----------------
  renderShop() {
    const p = SV.getProfile();
    const lv = levelFromXP(p.xp).level;
    const tabs = $('#shop-tabs');
    tabs.innerHTML = '';
    for (const c of EQUIP_CATS) {
      const t = el('button', 'shop-tab' + (this.shopTab === c.id ? ' active' : ''), `${c.ico} ${c.name}`);
      t.addEventListener('click', () => { audio.click(); this.shopTab = c.id; this.renderShop(); });
      tabs.appendChild(t);
    }
    const grid = $('#shop-grid');
    grid.innerHTML = '';
    for (const item of EQUIPMENT.filter(e => e.cat === this.shopTab)) {
      const owned = p.ownedEquip.includes(item.id);
      const equipped = p.equipped[item.cat] === item.id;
      const locked = lv < item.unlock;
      const bonus = Object.entries(item.bonuses).filter(([k, v]) => v).map(([k, v]) => `+${v} ${STAT_SHORT[k]}`).join(' · ');
      const card = el('div', 'card shop-item' + (equipped ? ' selected' : '') + (owned ? '' : ' locked'));
      card.innerHTML = `
        ${equipped ? '<div class="owned-tag">EQUIPPED</div>' : ''}
        <div class="card-top">
          <div class="card-emoji">${this._equipIcon(item.cat)}</div>
          <div><div class="card-title">${item.name}</div><div class="card-sub"><span class="rarity ${item.rarity}">${item.rarity}</span></div></div>
        </div>
        <div class="card-desc">${item.desc}</div>
        <div class="equip-stats">${bonus ? `<div class="equip-stat"><span>Bonuses</span><b>${bonus}</b></div>` : '<div class="equip-stat"><span>Bonuses</span><b>None</b></div>'}</div>
        <div class="card-actions"></div>`;
      const actions = card.querySelector('.card-actions');
      if (equipped) {
        actions.appendChild(this._btn('Equipped ✓', 'btn primary', null, true));
      } else if (owned) {
        actions.appendChild(this._btn('Equip', 'btn primary', () => { SV.equipItem(item.id); audio.achievement(); this.renderShop(); this.game.refreshMenuHorse(); }));
      } else if (locked) {
        actions.appendChild(this._btn(`🔒 Level ${item.unlock}`, 'btn', null, true));
      } else {
        const b = this._btn(`Buy 🪙 ${formatCoins(item.price)}`, 'btn', () => {
          if (SV.buyEquip(item.id)) { audio.coin(); this.coinBurst(); this.toast(`${item.name} purchased!`); this.renderShop(); }
          else this.toast('Not enough coins!');
        });
        if (p.coins < item.price) b.disabled = true;
        actions.appendChild(b);
      }
      grid.appendChild(card);
    }
    this.updateTopbar();
  }

  _equipIcon(cat) {
    return { saddle: '🪑', bridle: '🐴', reins: '🧵', armor: '🛡', deco: '👑' }[cat] || '🎽';
  }

  // ---------------- training ----------------
  renderTraining() {
    const p = SV.getProfile();
    const lv = levelFromXP(p.xp).level;
    const list = $('#training-list');
    list.innerHTML = '';
    TRAINING.forEach((t, i) => {
      const locked = lv < Math.max(1, t.diff);
      const done = p.stats.trainingLog && p.stats.trainingLog.includes(t.id);
      const card = el('div', 'card' + (locked ? ' locked' : ''));
      card.style.animationDelay = (i * 0.05) + 's';
      card.innerHTML = `
        <div class="card-top"><div class="card-emoji">${this._trainingIcon(t.objective.type)}</div>
          <div><div class="card-title">${t.name}</div><div class="card-sub">Difficulty ${'★'.repeat(t.diff)}</div></div></div>
        <div class="card-desc">${t.desc}</div>
        <div class="card-tags"><span class="tag gold">🪙 ${t.reward.coins}</span><span class="tag blue">+${t.reward.xp} XP</span>${done ? '<span class="tag green">COMPLETED</span>' : ''}</div>
        <div class="card-actions"></div>
        ${locked ? `<div class="lock-overlay"><div class="lo-ico">🔒</div><div>Unlocks at level ${Math.max(1, t.diff)}</div></div>` : ''}`;
      const actions = card.querySelector('.card-actions');
      const b = this._btn('Start Training', 'btn primary', () => this.game.startTraining(t));
      if (locked) b.disabled = true;
      actions.appendChild(b);
      list.appendChild(card);
    });
  }

  _trainingIcon(type) {
    return { reach_speed: '💨', jump_count: '🚧', no_hit: '✨', finish: '🏁', sprint_time: '⚡', time_limit: '⏱', combo: '🏆' }[type] || '🧗';
  }

  // ---------------- race select ----------------
  renderRaceSelect() {
    const p = SV.getProfile();
    const lv = levelFromXP(p.xp).level;
    if (!this.selectedTrack || !TRACKS.find(t => t.id === this.selectedTrack)) this.selectedTrack = TRACKS[0].id;
    if (this.raceOppCount == null) this.raceOppCount = TRACKS[0].opponents;
    const list = $('#race-list');
    list.innerHTML = '';
    TRACKS.forEach((t, i) => {
      const locked = lv < t.unlock;
      const wins = p.stats.trackWins[t.id] || 0;
      const best = p.stats.bestTimes[t.id];
      const card = el('div', 'card' + (locked ? ' locked' : '') + (this.selectedTrack === t.id ? ' selected' : ''));
      card.style.animationDelay = (i * 0.05) + 's';
      card.innerHTML = `
        <div class="card-top"><div class="card-emoji">${this._envIcon(t.env)}</div>
          <div><div class="card-title">${t.name}</div><div class="card-sub">${t.laps} lap${t.laps > 1 ? 's' : ''} · ${t.opponents + 1} riders · ${'★'.repeat(t.difficulty)}</div></div></div>
        <div class="card-desc">${t.desc}</div>
        <div class="card-tags">
          <span class="tag gold">🥇 🪙${t.rewards.coins[0]}</span>
          <span class="tag blue">+${t.rewards.xp[0]} XP</span>
          ${wins ? `<span class="tag green">Wins: ${wins}</span>` : ''}
          ${best ? `<span class="tag">Best: ${formatTime(best)}</span>` : ''}
        </div>
        ${locked ? `<div class="lock-overlay"><div class="lo-ico">🔒</div><div>Unlocks at level ${t.unlock}</div></div>` : ''}`;
      if (!locked) {
        card.addEventListener('click', () => {
          audio.click();
          this.selectedTrack = t.id;
          this.raceOppCount = Math.min(this.raceOppCount || t.opponents, t.opponents);
          this.renderRaceSelect();
        });
      }
      list.appendChild(card);
    });

    // Retention events are real races, not decorative menu cards.
    const weeklyLocked = lv < WEEKLY_TOURNAMENT.unlock;
    const weeklyCard = el('div', 'card special-card' + (weeklyLocked ? ' locked' : ''));
    weeklyCard.innerHTML = `
      <div class="card-top"><div class="card-emoji">👑</div><div><div class="card-title">${WEEKLY_TOURNAMENT.name}</div>
      <div class="card-sub">Weekly tournament · 7 rivals</div></div></div>
      <div class="card-desc">${WEEKLY_TOURNAMENT.desc}</div>
      <div class="card-tags"><span class="tag gold">🪙 ${WEEKLY_TOURNAMENT.reward.coins}</span><span class="tag blue">+${WEEKLY_TOURNAMENT.reward.xp} XP</span><span class="tag red">WEEKLY</span></div>
      <div class="card-actions"></div>${weeklyLocked ? `<div class="lock-overlay"><div class="lo-ico">🔒</div><div>Unlocks at level ${WEEKLY_TOURNAMENT.unlock}</div></div>` : ''}`;
    weeklyCard.querySelector('.card-actions').appendChild(this._btn('Enter Tournament', 'btn primary', () => this.game.startWeekly(), weeklyLocked));
    list.appendChild(weeklyCard);

    const limited = LIMITED_RACES[Math.floor(Date.now() / 604800000) % LIMITED_RACES.length];
    const limitedLocked = lv < limited.unlock;
    const limitedCard = el('div', 'card special-card' + (limitedLocked ? ' locked' : ''));
    limitedCard.innerHTML = `
      <div class="card-top"><div class="card-emoji">⏳</div><div><div class="card-title">${limited.name}</div>
      <div class="card-sub">Limited-time race · rotates weekly</div></div></div>
      <div class="card-desc">${limited.desc}</div>
      <div class="card-tags"><span class="tag gold">🪙 ${limited.reward.coins}</span><span class="tag blue">+${limited.reward.xp} XP</span><span class="tag red">LIMITED</span></div>
      <div class="card-actions"></div>${limitedLocked ? `<div class="lock-overlay"><div class="lo-ico">🔒</div><div>Unlocks at level ${limited.unlock}</div></div>` : ''}`;
    limitedCard.querySelector('.card-actions').appendChild(this._btn('Enter Limited Race', 'btn primary', () => this.game.startLimited(limited), limitedLocked));
    list.appendChild(limitedCard);
    this._renderRacePreview();
  }

  _renderRacePreview() {
    const t = TRACKS.find(x => x.id === this.selectedTrack);
    const p = SV.getProfile();
    const lv = levelFromXP(p.xp).level;
    const locked = lv < t.unlock;
    const preview = $('#race-preview');
    const best = p.stats.bestTimes[t.id];
    const wins = p.stats.trackWins[t.id] || 0;
    const counts = [3, 4, 5, 6, 7].filter(c => c <= t.opponents);
    preview.innerHTML = `
      <h3>${t.name}</h3>
      <div class="rp-row"><span>Environment</span><b>${t.env}</b></div>
      <div class="rp-row"><span>Laps</span><b>${t.laps}</b></div>
      <div class="rp-row"><span>Track length</span><b>${Math.round(this.game.trackLength(t))} m</b></div>
      <div class="rp-row"><span>Difficulty</span><b>${'★'.repeat(t.difficulty)}</b></div>
      <div class="rp-row"><span>Your wins</span><b>${wins}</b></div>
      <div class="rp-row"><span>Best time</span><b>${best ? formatTime(best) : '—'}</b></div>
      <div class="rp-desc">${t.desc}</div>
      <div class="rp-row"><span>Opponents</span><b>
        <div class="seg" id="opp-seg">${counts.map(c => `<button data-c="${c}" class="${(this.raceOppCount || t.opponents) === c ? 'active' : ''}">${c}</button>`).join('')}</div>
      </b></div>
      <div class="rp-rewards">
        <span>🥇 1st: <b>🪙 ${t.rewards.coins[0]}</b> · <b>${t.rewards.xp[0]} XP</b></span>
        <span>🥈 2nd: <b>🪙 ${t.rewards.coins[1]}</b> · <b>${t.rewards.xp[1]} XP</b></span>
        <span>🥉 3rd: <b>🪙 ${t.rewards.coins[2]}</b> · <b>${t.rewards.xp[2]} XP</b></span>
      </div>
      <button class="btn primary big" id="btn-start-race" ${locked ? 'disabled' : ''}>${locked ? '🔒 Locked' : '🏇 Start Race'}</button>`;
    preview.querySelectorAll('#opp-seg button').forEach(b => {
      b.addEventListener('click', () => { audio.click(); this.raceOppCount = +b.dataset.c; this._renderRacePreview(); });
    });
    const start = preview.querySelector('#btn-start-race');
    start && start.addEventListener('click', () => { audio.click(); this.game.startRace(t, this.raceOppCount || t.opponents); });
  }

  _envIcon(env) {
    return { farm: '🌾', forest: '🌲', mountain: '⛰', arena: '🏟' }[env] || '🏇';
  }

  // ---------------- challenges ----------------
  renderChallenges() {
    const p = SV.getProfile();
    const lv = levelFromXP(p.xp).level;
    const list = $('#challenge-list');
    list.innerHTML = '';
    CHALLENGES.forEach((c, i) => {
      const locked = lv < c.unlock;
      const done = p.stats.challengesDone.includes(c.id);
      const t = TRACKS.find(x => x.id === c.track);
      const card = el('div', 'card' + (locked ? ' locked' : ''));
      card.style.animationDelay = (i * 0.04) + 's';
      card.innerHTML = `
        <div class="card-top"><div class="card-emoji">🎯</div>
          <div><div class="card-title">${c.name}</div><div class="card-sub">${t ? t.name : ''} · ${c.laps} laps</div></div></div>
        <div class="card-desc">${c.desc}</div>
        <div class="card-tags"><span class="tag gold">🪙 ${c.reward.coins}</span><span class="tag blue">+${c.reward.xp} XP</span>${done ? '<span class="tag green">COMPLETED</span>' : ''}</div>
        <div class="card-actions"></div>
        ${locked ? `<div class="lock-overlay"><div class="lo-ico">🔒</div><div>Unlocks at level ${c.unlock}</div></div>` : ''}`;
      const actions = card.querySelector('.card-actions');
      const b = this._btn(done ? 'Retry Challenge' : 'Start Challenge', 'btn primary', () => this.game.startChallenge(c));
      if (locked) b.disabled = true;
      actions.appendChild(b);
      list.appendChild(card);
    });
  }

  // ---------------- profile ----------------
  renderProfile() {
    const p = SV.getProfile();
    const lv = levelFromXP(p.xp);
    const s = p.stats;
    const wr = Math.round(SV.winRate() * 100);
    const cards = [
      ['👤', lv.level, 'Level'], ['🪙', formatCoins(p.coins), 'Coins'],
      ['🏇', s.races, 'Races'], ['🏆', s.wins, 'Wins'],
      ['📈', wr + '%', 'Win Rate'], ['⏱', s.bestTimes && Object.keys(s.bestTimes).length ? formatTime(Math.min(...Object.values(s.bestTimes))) : '—', 'Best Lap'],
      ['🚧', s.jumps, 'Fences Jumped'], ['✨', s.cleanRaces, 'Clean Races'],
      ['⚡', Math.round(s.maxSpeed) + ' km/h', 'Top Speed'], ['🎯', s.challengesDone.length, 'Challenges'],
      ['🧗', s.trainingDone, 'Training'], ['🔥', p.daily.streak, 'Day Streak'],
      ['🏅', p.achievements.length, 'Trophies']
    ];
    let html = `<div class="profile-grid">${cards.map(([i, v, l]) => `<div class="profile-card"><div class="pc-ico">${i}</div><div class="pc-val">${v}</div><div class="pc-label">${l}</div></div>`).join('')}</div>`;
    html += `<div class="section-title">Personal Best Times</div>`;
    const rows = TRACKS.map(t => {
      const best = s.bestTimes[t.id];
      return `<tr><td>${this._envIcon(t.env)} ${t.name}</td><td>${best ? formatTime(best) : '—'}</td><td>${s.trackWins[t.id] || 0}</td></tr>`;
    }).join('');
    html += `<table class="profile-table"><thead><tr><th>Track</th><th>Best Time</th><th>Wins</th></tr></thead><tbody>${rows}</tbody></table>`;
    html += `<div class="section-title">Daily Missions</div><div id="profile-missions"></div>`;
    $('#profile-body').innerHTML = html;
    this._renderMissions($('#profile-missions'));
  }

  _renderMissions(container) {
    if (!container) return;
    SV.ensureDailyMissions();
    const list = SV.getProfile().missions.list;
    container.innerHTML = '<div class="card-grid">' + list.map((m, i) => {
      const pct = Math.round(m.progress / m.def.count * 100);
      return `<div class="card ${m.done ? 'selected' : ''}" style="padding:12px">
        <div class="card-top"><div class="card-emoji">${m.def.ico}</div>
          <div><div class="card-title" style="font-size:16px">${m.def.name}</div>
          <div class="card-sub">${m.progress}/${m.def.count}</div></div></div>
        <div class="card-desc">${m.def.desc}</div>
        <div class="ach-prog"><div style="width:${pct}%"></div></div>
        <div class="card-actions"><span class="tag gold">🪙${m.def.coins}</span><span class="tag blue">+${m.def.xp}XP</span>
        ${m.claimed ? '<span class="tag green">CLAIMED</span>' : m.done ? `<button class="btn primary" data-claim="${i}">Claim</button>` : ''}</div>
      </div>`;
    }).join('') + '</div>';
    container.querySelectorAll('[data-claim]').forEach(b => {
      b.addEventListener('click', () => {
        const def = SV.claimMission(+b.dataset.claim);
        if (def) { audio.coin(); this.coinBurst(); this.toast(`Mission reward: 🪙${def.coins}`); this.renderProfile(); this.updateTopbar(); }
      });
    });
  }

  // ---------------- achievements ----------------
  renderAchievements() {
    const p = SV.getProfile();
    const list = $('#achievements-list');
    list.innerHTML = '';
    ACHIEVEMENTS.forEach((a, i) => {
      const done = p.achievements.includes(a.id);
      const card = el('div', 'card ach-card' + (done ? ' done' : ''));
      card.style.animationDelay = (i * 0.03) + 's';
      card.innerHTML = `
        <div class="card-emoji">${a.ico}</div>
        <div style="flex:1"><div class="card-title">${a.name}</div><div class="card-sub">${a.desc}</div>
        <div class="card-tags" style="margin-top:6px"><span class="tag gold">🪙 ${a.coins}</span>${a.xp ? `<span class="tag blue">+${a.xp} XP</span>` : ''}</div></div>
        ${done ? '<div class="tag green" style="align-self:start">DONE</div>' : ''}`;
      list.appendChild(card);
    });
  }

  // ---------------- leaderboard ----------------
  renderLeaderboard() {
    const rows = SV.computeLeaderboard();
    const body = $('#leaderboard-body');
    body.innerHTML = rows.map((r, i) => `
      <div class="lb-row ${r.me ? 'me' : ''}">
        <div class="lb-rank r${i + 1}">${i + 1}</div>
        <div class="lb-name">${r.name}${r.me ? ' (You)' : ''}<small>Skill ${Math.round(r.skill * 100)}%</small></div>
        <div class="lb-score">${formatCoins(r.score)}</div>
      </div>`).join('');
  }

  // ---------------- HUD ----------------
  showHUD(trackName, totalRacers, laps) {
    $('#screen-race')?.classList.remove('hidden');
    $('#hud').classList.remove('hidden');
    $('#hud-track-name').textContent = trackName;
    $('#hud-pos-total').textContent = '/' + totalRacers;
    $('#hud-lap').textContent = `Lap 1/${laps}`;
    $('#hud-standings').innerHTML = '';
    $('#hud-feed').innerHTML = '';
    $('#hud-hint').textContent = '';
    if (this.game.isTouch) $('#touch-controls').classList.remove('hidden');
  }

  hideHUD() {
    $('#screen-race')?.classList.add('hidden');
    $('#hud').classList.add('hidden');
    $('#touch-controls').classList.add('hidden');
  }

  updateHUD(race) {
    const p = race.player;
    const L = race.path.length;
    const total = race.laps * L;
    const dist = clamp(p.s, 0, total);
    const prog = dist / total;
    $('#hud-pos').textContent = p.rank;
    $('#hud-progress-fill').style.width = (prog * 100).toFixed(1) + '%';
    const lap = Math.min(race.laps, Math.floor(dist / L) + 1);
    $('#hud-lap').textContent = `Lap ${lap}/${race.laps}`;
    $('#hud-timer').textContent = formatTime(race.time);
    const units = this.game.units;
    const kmh = p.speed * 3.6;
    const disp = units === 'mph' ? kmh * 0.621371 : kmh;
    $('#hud-speed-val').textContent = Math.round(disp) + (units === 'mph' ? ' mph' : ' km/h');
    $('#hud-speed-fill').style.width = clamp(p.speed / (p.maxSpeed * 1.25) * 100, 0, 100) + '%';
    const stFill = $('#hud-stamina-fill');
    stFill.style.width = clamp(p.staminaCur / p.staminaMax * 100, 0, 100) + '%';
    stFill.parentElement.classList.toggle('low', p.staminaCur < p.staminaMax * 0.25 || p.exhausted);
    // standings
    const standingsKey = race.standings.map(r => `${r.def.name}:${r.rank}`).join('|');
    if (this._standingsKey !== standingsKey) {
      this._standingsKey = standingsKey;
      const html = race.standings.map(r => `
        <div class="hs-row ${r.isPlayer ? 'me' : ''}">
          <span class="hs-pos">${r.rank}</span>
          <span class="hs-dot" style="background:#${(r.def.color || 0xc8452f).toString(16).padStart(6, '0')}"></span>
          <span class="hs-name">${r.def.name}</span>
        </div>`).join('');
      $('#hud-standings').innerHTML = html;
    }
    // progress markers
    const mk = $('#hud-progress-markers');
    if (!this._markersCache) {
      this._markersCache = race.racers.length;
      mk.innerHTML = race.racers.map((r, i) => `<div class="hp-marker" data-m="${i}"${r.isPlayer ? ' me' : ''}></div>`).join('');
    }
    mk.querySelectorAll('.hp-marker').forEach(m => {
      const r = race.racers[m.dataset.m];
      const d = clamp(r.s, 0, total);
      m.style.left = (d / total * 100).toFixed(1) + '%';
      m.style.opacity = r.finished ? 0.3 : 1;
    });
    // hint
    const hint = race.getHint();
    const hintEl = $('#hud-hint');
    if (hint !== this._lastHint) {
      this._lastHint = hint;
      hintEl.textContent = hint;
      hintEl.style.display = hint ? '' : 'none';
    }
  }

  resetHUDCache() { this._standingsKey = null; this._markersCache = null; this._lastHint = null; }

  feed(text, cls = '') {
    const feed = $('#hud-feed');
    if (!feed) return;
    const item = el('div', 'feed-item ' + cls, text);
    feed.appendChild(item);
    setTimeout(() => { item.style.opacity = '0'; item.style.transition = 'opacity .4s'; }, 2200);
    setTimeout(() => item.remove(), 2700);
    while (feed.children.length > 4) feed.firstChild.remove();
  }

  // ---------------- countdown / toast ----------------
  showCountdown(n) {
    const cd = $('#countdown');
    cd.classList.remove('hidden');
    const num = $('#countdown-num');
    num.textContent = n > 0 ? n : 'GO!';
    num.style.animation = 'none';
    void num.offsetWidth;
    num.style.animation = '';
    $('#countdown-label').textContent = n > 0 ? 'Get ready' : '';
    if (n <= 0) setTimeout(() => cd.classList.add('hidden'), 900);
  }

  hideCountdown() { $('#countdown').classList.add('hidden'); }

  toast(text, ms = 2200) {
    const t = $('#big-toast');
    t.textContent = text;
    t.classList.remove('hidden');
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
  }

  coinBurst(x, y) {
    const layer = $('#coin-layer');
    const rect = layer.getBoundingClientRect();
    const cx = x !== undefined ? x : rect.width / 2;
    const cy = y !== undefined ? y : rect.height / 2;
    for (let i = 0; i < 8; i++) {
      const c = el('div', 'fly-coin', '🪙');
      c.style.left = (cx + (Math.random() - 0.5) * 120) + 'px';
      c.style.top = (cy + (Math.random() - 0.5) * 40) + 'px';
      c.style.animationDelay = (i * 0.05) + 's';
      layer.appendChild(c);
      setTimeout(() => c.remove(), 1200);
    }
  }

  floatText(text, cls = '') {
    const layer = $('#coin-layer');
    const t = el('div', 'float-text ' + cls, text);
    t.style.left = '50%'; t.style.top = '42%';
    layer.appendChild(t);
    setTimeout(() => t.remove(), 1300);
  }

  flash() {
    const f = $('#flash');
    f.classList.add('on');
    setTimeout(() => f.classList.remove('on'), 60);
  }

  // ---------------- results ----------------
  showResults(result, rewards) {
    const card = $('#results-card');
    const posText = ['1st', '2nd', '3rd'][result.position - 1] || result.position + 'th';
    const won = result.position === 1;
    const isTraining = result.mode === 'training';
    const isChallenge = result.mode === 'challenge';
    const isEvent = result.mode === 'weekly' || result.mode === 'limited';
    const title = isTraining ? (result.objectiveOK ? 'Training Complete' : 'Training Session') : isChallenge ? (result.objectiveOK ? 'Challenge Complete!' : 'Challenge Failed') : isEvent ? (result.objectiveOK ? (result.mode === 'weekly' ? 'Crown Cup Won!' : 'Limited Race Complete!') : 'Event Failed') : (won ? 'Victory!' : 'Race Finished');
    const units = this.game.units;
    const kmh = result.maxSpeed;
    const dispSpeed = units === 'mph' ? kmh * 0.621371 : kmh;
    const speedUnit = units === 'mph' ? 'mph' : 'km/h';

    let objectiveHtml = '';
    if ((isTraining || isChallenge || isEvent) && result.objectiveText) {
      objectiveHtml = `<div class="res-objective ${result.objectiveOK ? 'ok' : 'fail'}">
        <b>Objective:</b> ${result.objectiveText}<br><b>${result.objectiveOK ? '✓ Completed' : '✗ ' + (result.objectiveFailedReason || 'Failed')}</b></div>`;
    }

    let unlocksHtml = '';
    if (rewards) {
      const lines = [];
      if (rewards.newBest) lines.push(`🏁 <b>New personal best!</b>`);
      for (const a of rewards.achievements || []) lines.push(`${a.ico} Achievement unlocked: <b>${a.name}</b> (+🪙${a.coins})`);
      for (const m of rewards.missionsCompleted || []) lines.push(`🎯 Daily mission complete: <b>${m.def.name}</b>`);
      for (const l of rewards.levelUps || []) lines.push(`🌟 Level up! You are now level <b>${l}</b>`);
      if (rewards.trainingFirst) lines.push(`🎓 First time completing this exercise — full reward!`);
      if (lines.length) unlocksHtml = `<div class="res-unlocks">${lines.map(l => `<div class="unlock-line">${l}</div>`).join('')}</div>`;
    }

    const standingsHtml = result.standings ? `<div class="res-rows" style="margin-top:10px">${result.standings.map((s, i) =>
      `<div class="res-row"><span>${i + 1}. ${s.isPlayer ? 'You' : s.name}</span><b>${formatTime(s.time)}</b></div>`).join('')}</div>` : '';

    card.innerHTML = `
      <div class="res-position">${posText}</div>
      <div class="res-title ${won || (isTraining && result.objectiveOK) || (isChallenge && result.objectiveOK) ? 'win' : 'lose'}">${title}</div>
      ${objectiveHtml}
      <div class="res-rows">
        <div class="res-row"><span>Race Time</span><b>${formatTime(result.time)}</b></div>
        ${result.laps ? `<div class="res-row"><span>Laps</span><b>${result.laps}</b></div>` : ''}
        <div class="res-row"><span>Fences Jumped</span><b>${result.jumps}</b></div>
        <div class="res-row"><span>Best Jump Streak</span><b>${result.bestStreak}</b></div>
        <div class="res-row"><span>Top Speed</span><b>${Math.round(dispSpeed)} ${speedUnit}</b></div>
        <div class="res-row"><span>Obstacles Hit</span><b>${result.hitObstacle ? 'Yes' : 'None'}</b></div>
      </div>
      <div class="res-rewards">
        <div class="reward-chip coins">🪙 +${formatCoins(rewards.coins || 0)}</div>
        <div class="reward-chip xp">⭐ +${formatCoins(rewards.xp || 0)} XP</div>
        ${result.objectiveOK && (isChallenge || isEvent) ? `<div class="reward-chip trophy">${isEvent ? '👑' : '🎯'} Event Reward</div>` : ''}
      </div>
      ${unlocksHtml}
      ${standingsHtml}
      <div class="res-buttons">
        <button class="btn primary" id="btn-res-retry">↻ Retry</button>
        <button class="btn" id="btn-res-continue">Continue</button>
      </div>`;
    this.showScreen('screen-results');
    $('#btn-res-retry').addEventListener('click', () => { audio.click(); this.game.retryLast(); });
    $('#btn-res-continue').addEventListener('click', () => { audio.click(); this.game.continueAfterResults(); });
    if (won || (isChallenge && result.objectiveOK)) audio.fanfare();
    else if (isChallenge && !result.objectiveOK) audio.defeat();
  }

  // ---------------- settings ----------------
  openSettings() {
    const s = SV.getProfile().settings;
    $('#settings-modal').classList.remove('hidden');
    $('#set-music').value = s.music; $('#set-music-val').textContent = s.music;
    $('#set-sfx').value = s.sfx; $('#set-sfx-val').textContent = s.sfx;
    $$('#set-graphics button').forEach(b => b.classList.toggle('active', b.dataset.q === s.graphics));
    $$('#set-camera button').forEach(b => b.classList.toggle('active', b.dataset.c === s.camera));
    $$('#set-units button').forEach(b => b.classList.toggle('active', b.dataset.u === s.units));
  }
  closeSettings() { $('#settings-modal').classList.add('hidden'); }

  confirm(title, text, cb) {
    $('#confirm-title').textContent = title;
    $('#confirm-text').textContent = text;
    this._confirmCb = cb;
    $('#confirm-modal').classList.remove('hidden');
  }
  closeConfirm() { $('#confirm-modal').classList.add('hidden'); this._confirmCb = null; }

  // ---------------- daily ----------------
  openDaily() {
    const ds = SV.dailyStatus();
    $('#daily-modal').classList.remove('hidden');
    $('#daily-streak').textContent = ds.available
      ? `Day ${ds.nextDay} of 7 — claim your reward!`
      : `You've claimed today's reward. Come back tomorrow! (Streak: ${ds.streak})`;
    const grid = $('#daily-grid');
    grid.innerHTML = '';
    DAILY_REWARDS.forEach((r, i) => {
      const dayNum = i + 1;
        const claimed = !ds.available && dayNum <= ds.streak && ds.streak > 0 && dayNum <= (ds.streak % 7 || 7);
      const isCurrent = ds.available && dayNum === ds.nextDay;
      const d = el('div', 'daily-day' + (isCurrent ? ' current' : '') + (claimed ? ' claimed' : ''));
      d.innerHTML = `<div class="dd-day">Day ${dayNum}</div><div class="dd-ico">${r.ico}</div><div class="dd-reward">🪙${r.coins}</div>`;
      grid.appendChild(d);
    });
    const btn = $('#btn-claim-daily');
    btn.disabled = !ds.available;
    btn.textContent = ds.available ? `Claim Day ${ds.nextDay}` : 'Claimed ✓';
  }

  claimDaily() {
    const res = SV.claimDaily();
    if (!res) return;
    audio.fanfare();
    this.coinBurst();
    this.toast(`🎁 Day ${res.day}: +🪙${res.reward.coins} +${res.reward.xp}XP`);
    this.openDaily();
    this.updateTopbar();
  }
}
