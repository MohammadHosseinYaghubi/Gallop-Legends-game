// ============================================================
// main.js — boot Horse Champions
// ============================================================
import { $ } from './config.js';
import { TIPS } from './data.js';
import { Game } from './game.js';

function boot() {
  const loading = $('#loading');
  const fill = $('#load-fill');
  const tip = $('#load-tip');
  if (tip && TIPS?.length) tip.textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
  if (fill) fill.style.width = '35%';

  try {
    const canvas = $('#game-canvas');
    const game = new Game(canvas);
    window.__horseGame = game; // useful for debugging and automated smoke tests
    if (fill) fill.style.width = '100%';
    game.start();
    setTimeout(() => {
      loading?.classList.add('off');
      setTimeout(() => loading?.classList.add('hidden'), 650);
    }, 350);
  } catch (err) {
    console.error('Unable to start Horse Champions', err);
    if (loading) {
      loading.innerHTML = `<div class="load-inner"><div class="load-horse">🐎</div>
        <div class="load-title">Unable to start</div>
        <div class="load-tip">WebGL is required. Please enable hardware acceleration or try a modern browser.</div>
        <div class="load-tip" style="max-width:420px;opacity:.6">${String(err.message || err)}</div></div>`;
    }
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
else boot();
