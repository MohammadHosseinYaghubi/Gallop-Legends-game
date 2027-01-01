// ============================================================
// save.js — persistent player profile, economy, progression
// ============================================================
import { SAVE_KEY, clamp, STAT_KEYS, levelFromXP, todayKey, dayIndex, seededRNG, hashStr } from './config.js';
import { HORSES, EQUIPMENT, ACHIEVEMENTS, DAILY_MISSION_TEMPLATES, DAILY_REWARDS, LB_RIVALS, TRACKS, HORSE_SKINS } from './data.js';

export const UPGRADE_MAX = 5;
export const UPGRADE_GAIN = 4;
export const UPGRADE_COST = lvl => 150 + lvl * 220;

export function defaultProfile() {
  return {
    coins: 500,
    xp: 0,
    selectedHorse: 'mustang',
    ownedHorses: ['mustang'],
    ownedSkins: [],
    selectedSkins: {},
    upgrades: {},
    ownedEquip: ['saddle_basic', 'bridle_basic', 'reins_basic', 'armor_none'],
    equipped: { saddle: 'saddle_basic', bridle: 'bridle_basic', reins: 'reins_basic', armor: 'armor_none', deco: null },
    stats: {
      races: 0, wins: 0, losses: 0, jumps: 0, cleanRaces: 0, top3: 0,
      totalCoinsEarned: 0, maxSpeed: 0, bestJumpStreak: 0,
      bestTimes: {}, trackWins: {}, trainingDone: 0, trainingLog: [],
      challengesDone: [], sprintDistance: 0
    },
    achievements: [],
    settings: { music: 50, sfx: 80, graphics: 'medium', camera: 'near', units: 'km', muted: false },
    daily: { streak: 0, lastClaim: -1, claimed: [] },
    missions: { date: '', list: [] },
    lb: {},
    createdAt: Date.now()
  };
}

let profile = defaultProfile();

export function getProfile() { return profile; }
export function level() { return levelFromXP(profile.xp).level; }

function normalizeProfile(data) {
  const d = defaultProfile();
  const p = Object.assign(d, data || {});
  p.stats = Object.assign(defaultProfile().stats, data?.stats || {});
  p.settings = Object.assign(defaultProfile().settings, data?.settings || {});
  p.daily = Object.assign(defaultProfile().daily, data?.daily || {});
  p.equipped = Object.assign(defaultProfile().equipped, data?.equipped || {});
  p.ownedHorses = Array.isArray(p.ownedHorses) ? p.ownedHorses.filter(id => HORSES.some(h => h.id === id)) : ['mustang'];
  p.ownedEquip = Array.isArray(p.ownedEquip) ? p.ownedEquip.filter(id => EQUIPMENT.some(e => e.id === id)) : [];
  p.ownedSkins = Array.isArray(p.ownedSkins) ? p.ownedSkins.filter(id => HORSE_SKINS.some(s => s.id === id)) : [];
  p.selectedSkins = p.selectedSkins && typeof p.selectedSkins === 'object' ? p.selectedSkins : {};
  for (const [horseId, skinId] of Object.entries(p.selectedSkins)) {
    const skin = HORSE_SKINS.find(s => s.id === skinId && s.horseId === horseId);
    if (!skin || (!p.ownedSkins.includes(skinId) && skin.price > 0)) delete p.selectedSkins[horseId];
  }
  p.achievements = Array.isArray(p.achievements) ? p.achievements : [];
  p.upgrades = p.upgrades && typeof p.upgrades === 'object' ? p.upgrades : {};
  p.lb = p.lb && typeof p.lb === 'object' ? p.lb : {};
  p.stats.bestTimes = p.stats.bestTimes && typeof p.stats.bestTimes === 'object' ? p.stats.bestTimes : {};
  p.stats.trackWins = p.stats.trackWins && typeof p.stats.trackWins === 'object' ? p.stats.trackWins : {};
  p.stats.challengesDone = Array.isArray(p.stats.challengesDone) ? p.stats.challengesDone : [];
  p.stats.trainingLog = Array.isArray(p.stats.trainingLog) ? p.stats.trainingLog : [];
  p.daily.claimed = Array.isArray(p.daily.claimed) ? p.daily.claimed : [];
  const d2 = defaultProfile();
  d2.ownedEquip.forEach(id => { if (!p.ownedEquip.includes(id)) p.ownedEquip.push(id); });
  d2.ownedHorses.forEach(id => { if (!p.ownedHorses.includes(id)) p.ownedHorses.push(id); });
  if (!p.ownedHorses.includes(p.selectedHorse)) p.selectedHorse = p.ownedHorses[0];
  for (const [cat, id] of Object.entries(p.equipped)) {
    const item = EQUIPMENT.find(e => e.id === id && e.cat === cat);
    if (id && (!item || !p.ownedEquip.includes(id))) p.equipped[cat] = cat === 'armor' ? 'armor_none' : null;
  }
  // Rehydrate mission definitions if an older save only stored ids.
  if (p.missions && Array.isArray(p.missions.list)) {
    p.missions.list = p.missions.list.map(m => {
      const def = DAILY_MISSION_TEMPLATES.find(t => t.id === (m.def?.id || m.id));
      return def ? { ...m, id: def.id, def } : null;
    }).filter(Boolean);
  } else p.missions = { date: '', list: [] };
  return p;
}

export function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    profile = raw ? normalizeProfile(JSON.parse(raw)) : defaultProfile();
  } catch (e) {
    console.warn('Save load failed, using defaults', e);
    profile = defaultProfile();
  }
  ensureDailyMissions();
  save();
  return profile;
}

export function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(profile)); }
  catch (e) { console.warn('save failed', e); }
}

export function resetProfile() {
  profile = defaultProfile();
  ensureDailyMissions();
  save();
}

// ---------------- economy ----------------
export function addCoins(n) {
  profile.coins = Math.max(0, Math.round(profile.coins + n));
  if (n > 0) profile.stats.totalCoinsEarned += Math.round(n);
  save();
}

export function addXP(n) {
  const before = level();
  profile.xp += Math.max(0, Math.round(n));
  const after = level();
  save();
  const ups = [];
  for (let l = before + 1; l <= after; l++) ups.push(l);
  return ups;
}

export function horseById(id) { return HORSES.find(h => h.id === id); }
export function equipById(id) { return EQUIPMENT.find(e => e.id === id); }
export function skinById(id) { return HORSE_SKINS.find(s => s.id === id); }
export function skinsForHorse(horseId) { return HORSE_SKINS.filter(s => s.horseId === horseId); }

export function getHorseVisual(horseId) {
  const horse = horseById(horseId) || HORSES[0];
  const skin = skinById(profile.selectedSkins[horse.id]);
  if (!skin) return horse;
  return { ...horse, colors: { ...horse.colors, ...skin.colors }, skinId: skin.id, skinName: skin.name };
}

export function selectSkin(horseId, skinId) {
  const skin = skinId ? skinById(skinId) : null;
  if (skinId && (!skin || skin.horseId !== horseId || !profile.ownedSkins.includes(skinId))) return false;
  if (!profile.ownedHorses.includes(horseId)) return false;
  if (skin) profile.selectedSkins[horseId] = skinId;
  else delete profile.selectedSkins[horseId];
  save();
  return true;
}

export function buySkin(id) {
  const skin = skinById(id);
  if (!skin || profile.ownedSkins.includes(id) || !profile.ownedHorses.includes(skin.horseId)) return false;
  if (profile.coins < skin.price || level() < skin.unlock) return false;
  profile.coins -= skin.price;
  profile.ownedSkins.push(id);
  profile.selectedSkins[skin.horseId] = id;
  save();
  return true;
}

export function upgradeLevels(horseId) {
  if (!profile.upgrades[horseId]) profile.upgrades[horseId] = { speed: 0, accel: 0, stamina: 0, jump: 0, handling: 0 };
  const up = profile.upgrades[horseId];
  for (const k of STAT_KEYS) if (typeof up[k] !== 'number') up[k] = 0;
  return up;
}

export function equipBonuses() {
  const total = { speed: 0, accel: 0, stamina: 0, jump: 0, handling: 0 };
  for (const cat of Object.keys(profile.equipped)) {
    const item = equipById(profile.equipped[cat]);
    if (!item) continue;
    for (const k of STAT_KEYS) total[k] += item.bonuses[k] || 0;
  }
  return total;
}

export function effectiveStats(horseId) {
  const h = horseById(horseId) || HORSES[0];
  const up = upgradeLevels(horseId);
  const eq = equipBonuses();
  const out = {};
  for (const k of STAT_KEYS) out[k] = clamp(h.stats[k] + (up[k] || 0) * UPGRADE_GAIN + eq[k], 5, 99);
  return out;
}

export function canAfford(cost) { return profile.coins >= cost; }

export function buyHorse(id) {
  const h = horseById(id);
  if (!h || profile.ownedHorses.includes(id) || profile.coins < h.price || level() < h.unlock) return false;
  profile.coins -= h.price;
  profile.ownedHorses.push(id);
  profile.selectedHorse = id;
  save();
  evaluateAchievements();
  save();
  return true;
}

export function selectHorse(id) {
  if (!profile.ownedHorses.includes(id)) return false;
  profile.selectedHorse = id;
  save();
  return true;
}

export function buyUpgrade(horseId, stat) {
  if (!profile.ownedHorses.includes(horseId) || !STAT_KEYS.includes(stat)) return false;
  const up = upgradeLevels(horseId);
  const lvl = up[stat] || 0;
  if (lvl >= UPGRADE_MAX) return false;
  const cost = UPGRADE_COST(lvl);
  if (profile.coins < cost) return false;
  profile.coins -= cost;
  up[stat] = lvl + 1;
  save();
  return true;
}

export function buyEquip(id) {
  const item = equipById(id);
  if (!item || profile.ownedEquip.includes(id) || profile.coins < item.price || level() < item.unlock) return false;
  profile.coins -= item.price;
  profile.ownedEquip.push(id);
  save();
  evaluateAchievements();
  save();
  return true;
}

export function equipItem(id) {
  const item = equipById(id);
  if (!item || !profile.ownedEquip.includes(id)) return false;
  profile.equipped[item.cat] = id;
  save();
  return true;
}

export function isLockedHorse(h) { return level() < h.unlock; }
export function isLockedTrack(t) { return level() < t.unlock; }
export function isLockedEquip(e) { return level() < e.unlock; }
export function isLockedChallenge(c) { return level() < c.unlock; }
export function isLockedTraining(t) { return level() < Math.max(1, t.diff); }

// ---------------- race recording ----------------
export function recordRace(result) {
  const s = profile.stats;
  const startingLevel = level();
  const unlocks = { achievements: [], levelUps: [], missionsCompleted: [], coins: 0, xp: 0, achievementCoins: 0, achievementXP: 0 };
  const isTraining = result.mode === 'training';
  const isRaceLike = ['race', 'challenge', 'weekly', 'limited'].includes(result.mode);

  if (isRaceLike) {
    s.races++;
    if (result.won) s.wins++; else s.losses++;
    if (result.position <= 3) s.top3++;
    if (result.clean) s.cleanRaces++;
  }
  s.jumps += result.jumps || 0;
  s.bestJumpStreak = Math.max(s.bestJumpStreak || 0, result.bestStreak || 0);
  s.maxSpeed = Math.max(s.maxSpeed || 0, result.maxSpeed || 0);
  s.sprintDistance = (s.sprintDistance || 0) + (result.sprintTime || 0) * 12;

  if (isRaceLike && result.time > 0) {
    const best = s.bestTimes[result.trackId];
    if (!best || result.time < best) s.bestTimes[result.trackId] = result.time;
    if (result.won) s.trackWins[result.trackId] = (s.trackWins[result.trackId] || 0) + 1;
  }
  if (isTraining && result.objectiveOK) {
    s.trainingDone++;
    markTrainingDone(result.trainingId);
  }
  if (result.mode === 'challenge' && result.objectiveOK && result.challengeId) {
    if (!s.challengesDone.includes(result.challengeId)) s.challengesDone.push(result.challengeId);
  }

  const coins = Math.max(0, Math.round(result.coins || 0));
  const xp = Math.max(0, Math.round(result.xp || 0));
  addCoins(coins);
  addXP(xp);
  unlocks.coins = coins;
  unlocks.xp = xp;
  unlocks.missionsCompleted = progressMissions(result);

  const beforeAchievements = profile.achievements.length;
  const beforeAchievementCoins = profile.coins;
  const beforeAchievementXP = profile.xp;
  unlocks.achievements = evaluateAchievements();
  unlocks.achievementCoins = profile.coins - beforeAchievementCoins;
  unlocks.achievementXP = profile.xp - beforeAchievementXP;
  // Include level-ups caused by achievement XP as well as race XP.
  const finalLevel = level();
  for (let l = startingLevel + 1; l <= finalLevel; l++) if (!unlocks.levelUps.includes(l)) unlocks.levelUps.push(l);
  unlocks.achievementCount = profile.achievements.length - beforeAchievements;

  updateLeaderboardScore(result);
  save();
  return unlocks;
}

function updateLeaderboardScore(result) {
  const s = profile.stats;
  const winRate = s.races ? s.wins / s.races : 0;
  const times = Object.values(s.bestTimes).filter(t => t > 0);
  const bestTimeBonus = times.length ? Math.max(0, 10000 - Math.min(...times) * 80) : 0;
  const score = Math.round(
    s.wins * 400 + s.races * 60 + s.jumps * 2 + s.cleanRaces * 50 +
    level() * 120 + bestTimeBonus + winRate * 1500 + (result.won ? 100 : 0)
  );
  profile.lb.player = score;
}

export function computeLeaderboard() {
  const rng = seededRNG(hashStr('lb' + Math.floor(Date.now() / 86400000)));
  const rows = LB_RIVALS.map(r => ({
    name: r.name, me: false,
    score: Math.round(3000 + r.skill * 9000 + rng() * 2500 + (profile.lb[r.name] || 0)),
    skill: r.skill
  }));
  rows.push({ name: 'You', me: true, score: profile.lb.player || 0, skill: 0.5 });
  rows.sort((a, b) => b.score - a.score);
  return rows;
}

// ---------------- achievements ----------------
export function evaluateAchievements() {
  const s = profile.stats;
  const newly = [];
  const has = id => profile.achievements.includes(id);
  const grant = id => {
    if (has(id)) return;
    const a = ACHIEVEMENTS.find(x => x.id === id);
    if (!a) return;
    profile.achievements.push(id);
    profile.coins += a.coins || 0;
    profile.xp += a.xp || 0;
    newly.push(a);
  };

  if (s.races >= 1) grant('first_race');
  if (s.wins >= 1) grant('first_win');
  if (s.wins >= 5) grant('win_5');
  if (s.wins >= 25) grant('win_25');
  if (s.races >= 10) grant('race_10');
  if (s.races >= 50) grant('race_50');
  if (profile.coins >= 1000) grant('coins_1000');
  if (profile.coins >= 10000) grant('coins_10000');
  if (profile.coins >= 50000) grant('coins_50000');
  if (s.jumps >= 25) grant('jump_25');
  if (s.jumps >= 100) grant('jump_100');
  if (s.maxSpeed >= 60) grant('speed_60');
  if (s.maxSpeed >= 80) grant('speed_80');
  if (level() >= 5) grant('level_5');
  if (level() >= 10) grant('level_10');
  if (level() >= 20) grant('level_20');
  if (s.cleanRaces >= 1) grant('clean_race');
  if ((s.bestJumpStreak || 0) >= 5 || (s.jumps >= 5 && s.cleanRaces >= 1)) grant('perfect_5');
  if (profile.daily.streak >= 3) grant('daily_3');
  if (profile.daily.streak >= 7) grant('daily_7');
  if (profile.ownedHorses.length >= 4) grant('collector');
  const breeds = new Set(profile.ownedHorses.map(id => horseById(id)?.breed).filter(Boolean));
  if (breeds.size >= 6) grant('completionist');
  if (TRACKS.every(t => (s.trackWins[t.id] || 0) >= 1)) grant('alltracks');

  if (newly.length) save();
  return newly;
}

// ---------------- daily missions ----------------
export function ensureDailyMissions() {
  const today = todayKey();
  if (profile.missions.date === today && profile.missions.list.length) return;
  const rng = seededRNG(hashStr('missions' + today));
  const pool = DAILY_MISSION_TEMPLATES.slice();
  const list = [];
  for (let i = 0; i < 3 && pool.length; i++) {
    const idx = Math.floor(rng() * pool.length);
    const t = pool.splice(idx, 1)[0];
    list.push({ id: t.id, progress: 0, done: false, claimed: false, def: t });
  }
  profile.missions = { date: today, list };
  save();
}

function progressMissions(result) {
  ensureDailyMissions();
  const completed = [];
  const inc = (type, n) => {
    if (!n) return;
    for (const m of profile.missions.list) {
      if (m.done || m.claimed || m.def.type !== type) continue;
      m.progress = Math.min(m.def.count, m.progress + n);
      if (m.progress >= m.def.count) { m.done = true; completed.push(m); }
    }
  };
  const isTraining = result.mode === 'training';
  if (!isTraining) inc('races', 1);
  if (result.won) inc('wins', 1);
  if (isTraining && result.objectiveOK) inc('training', 1);
  inc('jumps', result.jumps || 0);
  if (!isTraining && result.position <= 3) inc('top3', 1);
  if (!isTraining && result.clean) inc('clean', 1);
  inc('coins', result.coins || 0);
  if ((result.maxSpeed || 0) >= 60) inc('speed60', 1);
  if (result.mode === 'challenge' && result.objectiveOK) inc('challenge', 1);
  if (completed.length) save();
  return completed;
}

export function claimMission(idx) {
  const m = profile.missions.list[idx];
  if (!m || !m.done || m.claimed) return null;
  m.claimed = true;
  profile.coins += m.def.coins;
  profile.xp += m.def.xp;
  evaluateAchievements();
  save();
  return m.def;
}

// ---------------- daily reward ----------------
export function dailyStatus() {
  const today = dayIndex();
  const last = profile.daily.lastClaim;
  let streak = profile.daily.streak || 0;
  let available = false;
  if (last !== today) {
    streak = last === today - 1 ? streak : 0;
    available = true;
  }
  const nextDay = (streak % 7) + 1;
  return { available, streak, nextDay, today };
}

export function claimDaily() {
  const st = dailyStatus();
  if (!st.available) return null;
  const startingLevel = level();
  const reward = DAILY_REWARDS[st.nextDay - 1];
  profile.daily.streak = st.streak + 1;
  profile.daily.lastClaim = st.today;
  if (!profile.daily.claimed.includes(todayKey())) profile.daily.claimed.push(todayKey());
  profile.coins += reward.coins;
  profile.xp += reward.xp;
  const newly = evaluateAchievements();
  const levelUps = [];
  for (let l = startingLevel + 1; l <= level(); l++) levelUps.push(l);
  save();
  return { reward, streak: profile.daily.streak, day: st.nextDay, achievements: newly, levelUps };
}

// ---------------- misc ----------------
export function winRate() { const s = profile.stats; return s.races ? s.wins / s.races : 0; }
export function trainingCompleted(id) { return profile.stats.trainingLog.includes(id); }
export function markTrainingDone(id) {
  if (!id) return;
  if (!profile.stats.trainingLog.includes(id)) profile.stats.trainingLog.push(id);
}
export function challengeDone(id) { return profile.stats.challengesDone.includes(id); }
