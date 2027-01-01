// ============================================================
// config.js — constants, math helpers, misc utilities
// ============================================================

export const SAVE_KEY = 'horseChampions.save.v2';
export const VERSION = '1.0.0';

export const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a || 1), 0, 1);
export const smoothstep = t => t * t * (3 - 2 * t);
export const deg = d => d * Math.PI / 180;

export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const choice = arr => arr[Math.floor(Math.random() * arr.length)];

// deterministic RNG (mulberry32)
export function seededRNG(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function formatTime(sec) {
  if (!isFinite(sec)) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

export function formatCoins(n) {
  n = Math.floor(n);
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1) + 'k';
  return n.toLocaleString('en-US');
}

export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function dayIndex(d = new Date()) {
  return Math.floor(d.getTime() / 86400000);
}

export const $ = sel => document.querySelector(sel);
export const $$ = sel => Array.from(document.querySelectorAll(sel));

export function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

// Simple event bus
const listeners = new Map();
export const bus = {
  on(ev, fn) {
    if (!listeners.has(ev)) listeners.set(ev, new Set());
    listeners.get(ev).add(fn);
    return () => listeners.get(ev).delete(fn);
  },
  emit(ev, data) {
    const s = listeners.get(ev);
    if (s) s.forEach(fn => { try { fn(data); } catch (e) { console.error(e); } });
  }
};

export const STAT_KEYS = ['speed', 'accel', 'stamina', 'jump', 'handling'];
export const STAT_LABEL = {
  speed: 'Speed', accel: 'Acceleration', stamina: 'Stamina', jump: 'Jumping', handling: 'Handling'
};

export const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];

// XP curve: level n requires cumulative xp
export function xpForLevel(level) {
  return Math.floor(120 * Math.pow(level, 1.55));
}
export function levelFromXP(xp) {
  let lvl = 1, need = xpForLevel(1), acc = 0;
  while (xp >= acc + need && lvl < 60) { acc += need; lvl++; need = xpForLevel(lvl); }
  return { level: lvl, into: xp - acc, need };
}
