import { GLOSSARY } from './data/glossary.js';
import { createGame } from './engine/game.js';

const elements = {
  arenaWrap: document.getElementById('gr-arena-wrap'),
  canvas: document.getElementById('glyph-roll-canvas'),
  sideSlot: document.getElementById('gr-side-slot'),
  dockLeft: document.getElementById('gr-dock-left'),
  roundTabs: document.getElementById('gr-round-tabs'),
  headerSub: document.getElementById('gr-header-sub'),
  glossaryCountEl: document.getElementById('glossary-count'),
  btnTilt: document.getElementById('btn-gr-tilt'),
  btnTiltMode: document.getElementById('btn-gr-tilt-mode'),
  btnCalib: document.getElementById('btn-gr-calib'),
  btnPal: document.getElementById('btn-gr-pal'),
  btnSound: document.getElementById('btn-gr-sound'),
  btnReset: document.getElementById('btn-gr-reset'),
  btnFsInner: document.getElementById('btn-gr-fs-inner')
};

const drawerBackdrop = document.getElementById('drawer-backdrop');
const drawerBody = document.getElementById('drawer-body');
const drawerTitle = document.getElementById('drawer-title');
const drawerSubtitle = document.getElementById('drawer-subtitle');
const btnDrawerClose = document.getElementById('btn-drawer-close');

let showAllTerms = false;

const game = createGame(elements, {
  onOpenSummary: (report) => openSummaryDrawer(report)
});

function closeDrawer() {
  drawerBackdrop.hidden = true;
  game.setPaused(false);
}

function openGlossaryDrawer() {
  game.setPaused(true);
  drawerTitle.textContent = 'SLOVNÍK POJMOV (SK / EN)';
  drawerSubtitle.textContent = 'Terminológia podľa typografia.xyz (P. Bálik), M. Tornyaia a S. Čarnokého';

  const discovered = new Set(game.getDiscoveredTerms());
  const allEntries = Object.entries(GLOSSARY);
  const shown = showAllTerms
    ? allEntries
    : allEntries.filter(([id]) => discovered.has(id));

  const cardsHtml = shown.map(([id, term]) => `
    <article class="gloss-card ${discovered.has(id) ? 'is-discovered' : ''}">
      <div class="gloss-head">
        <strong>${term.sk}</strong>
        <span class="gloss-en">${term.en}</span>
      </div>
      <div class="gloss-meta">${term.group}</div>
      <p class="gloss-def">${term.def}</p>
    </article>
  `).join('');

  drawerBody.innerHTML = `
    <div class="drawer-toolbar">
      <div class="segmented-bar">
        <button type="button" class="seg-btn ${!showAllTerms ? 'is-active' : ''}" id="btn-gloss-disc">
          Objavené (${discovered.size})
        </button>
        <button type="button" class="seg-btn ${showAllTerms ? 'is-active' : ''}" id="btn-gloss-all">
          Všetky pojmy (${allEntries.length})
        </button>
      </div>
    </div>
    <div class="gloss-grid">${cardsHtml}</div>
  `;

  drawerBody.querySelector('#btn-gloss-disc')?.addEventListener('click', () => {
    showAllTerms = false;
    openGlossaryDrawer();
  });
  drawerBody.querySelector('#btn-gloss-all')?.addEventListener('click', () => {
    showAllTerms = true;
    openGlossaryDrawer();
  });

  drawerBackdrop.hidden = false;
}

function openSummaryDrawer(report) {
  game.setPaused(true);
  drawerTitle.textContent = 'VÝSLEDKOVÁ KARTA KAMPANE';
  drawerSubtitle.textContent = 'Prehľad pokroku pre spätnú väzbu a hodnotenie na hodine';

  const catLabels = {
    kostra: 'Konštrukčná kostra (preklad / expanzia)',
    kontrast: 'Kontrast ťahov (monolineárny / vlasovky)',
    serif: 'Zakončenie ťahov (serifové štýly)',
    kresba: 'Špecifiká kresby (kurzíva / šírka / dvojpodlažné)'
  };

  const catRows = Object.entries(catLabels).map(([key, label]) => {
    const misses = report.diagStats.wrongByCategory[key] || 0;
    const statusClass = misses === 0 ? 'is-ok' : 'is-warn';
    const statusText = misses === 0 ? 'BEZ CHYBY' : `${misses}× CHYBA`;
    return `
      <div class="summary-row">
        <span>${label}</span>
        <strong class="${statusClass}">${statusText}</strong>
      </div>
    `;
  }).join('');

  const fontsHtml = report.fontsPlayed.map((f) => `
    <div class="summary-font-item">
      <span class="summary-badge">0${f.round}</span>
      <div>
        <strong>${f.glyphs} — ${f.fontName}</strong>
        <div class="summary-sub">${f.authorMeta}</div>
      </div>
    </div>
  `).join('');

  const termsHtml = report.discoveredTerms.map((id) => {
    const t = GLOSSARY[id];
    return t ? `<span class="term-chip">${t.sk} <em>${t.en}</em></span>` : '';
  }).join('');

  drawerBody.innerHTML = `
    <div class="summary-kpi-grid">
      <div class="summary-kpi">
        <span>CELKOVÉ SKÓRE</span>
        <strong>${report.score}</strong>
        <small>Rekord: ${report.bestScore}</small>
      </div>
      <div class="summary-kpi">
        <span>DIAGNOSTIKA NA 1. POKUS</span>
        <strong>${report.diagStats.firstTryWins} / 5</strong>
        <small>Pokusov spolu: ${report.diagStats.totalChecks}</small>
      </div>
      <div class="summary-kpi">
        <span>KVÍZOVÉ OTÁZKY</span>
        <strong>${report.quizStats.right} / ${report.quizStats.total}</strong>
        <small>Anatomické omyly: ${report.anatomyMistakes}</small>
      </div>
    </div>

    <section class="summary-section">
      <h4>DIAGNOSTIKA PODĽA KATEGÓRIÍ</h4>
      <div class="summary-list">${catRows}</div>
    </section>

    <section class="summary-section">
      <h4>PRESKÚMANÉ PÍSMA V TEJTO KAMPANI</h4>
      <div class="summary-fonts">${fontsHtml}</div>
    </section>

    <section class="summary-section">
      <h4>OBJAVENÁ TERMINOLÓGIA (${report.discoveredTerms.length} POJMOV)</h4>
      <div class="term-chip-wrap">${termsHtml}</div>
    </section>

    <div class="summary-footer-actions">
      <button type="button" class="btn btn-primary" id="btn-sum-new">Spustiť novú náhodnú kampaň ↻</button>
      <button type="button" class="btn" id="btn-sum-close">Zavrieť kartu</button>
    </div>
  `;

  drawerBody.querySelector('#btn-sum-new')?.addEventListener('click', () => {
    closeDrawer();
    game.startNewCampaign();
  });
  drawerBody.querySelector('#btn-sum-close')?.addEventListener('click', closeDrawer);
  drawerBackdrop.hidden = false;
}

document.getElementById('btn-glossary')?.addEventListener('click', openGlossaryDrawer);
document.getElementById('btn-new-campaign')?.addEventListener('click', () => game.startNewCampaign());
document.getElementById('btn-fs-top')?.addEventListener('click', () => game.toggleFullscreen());
btnDrawerClose?.addEventListener('click', closeDrawer);
drawerBackdrop?.addEventListener('click', (e) => {
  if (e.target === drawerBackdrop) closeDrawer();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !drawerBackdrop.hidden) {
    e.preventDefault();
    closeDrawer();
  }
});

// Spustenie hry
game.start();

// ==========================================================================
// PWA Service Worker & Android Install Prompt
// ==========================================================================
if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

let deferredPrompt = null;
const installBtn = document.getElementById('btn-install-pwa');

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if (installBtn) installBtn.hidden = false;
});

installBtn?.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.hidden = true;
});

window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  if (installBtn) installBtn.hidden = true;
});
