import { GLOSSARY } from './data/glossary.js';
import { createGame } from './engine/game.js';
import {
  isFirebaseConfigured,
  submitCampaignResult,
  fetchLeaderboard
} from './engine/firebase.js';

const NICK_STORAGE_KEY = 'glyph_roll_player_nick_v1';
const CLASS_STORAGE_KEY = 'glyph_roll_player_class_v1';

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
let selectedClassFilter = 'ALL';
let lastSubmittedSignature = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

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
        <strong>${escapeHtml(term.sk)}</strong>
        <span class="gloss-en">${escapeHtml(term.en)}</span>
      </div>
      <div class="gloss-meta">${escapeHtml(term.group)}</div>
      <p class="gloss-def">${escapeHtml(term.def)}</p>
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

async function openLeaderboardDrawer(highlightId = null) {
  game.setPaused(true);
  drawerTitle.textContent = 'TRIEDNY REBRÍČEK · GLYPH // ROLL';
  drawerSubtitle.textContent = isFirebaseConfigured()
    ? 'Živé výsledky triedy cez Firebase Cloud Firestore'
    : 'Lokálny režim (vlož firebaseConfig v engine/firebase.js pre zdieľanie cez triedu)';

  drawerBody.innerHTML = '<div class="lb-loading">Načítavam výsledky…</div>';
  drawerBackdrop.hidden = false;

  let res;
  try {
    res = await fetchLeaderboard(80);
  } catch (err) {
    drawerBody.innerHTML = `<div class="gr-corner-alert">Chyba pri čítaní z Firebase: ${escapeHtml(err.message || err)}</div>`;
    return;
  }

  const allEntries = res.entries || [];
  const classGroups = Array.from(new Set(allEntries.map((e) => (e.classGroup || 'ŠUP-KE').toUpperCase()))).sort();
  if (selectedClassFilter !== 'ALL' && !classGroups.includes(selectedClassFilter)) {
    selectedClassFilter = 'ALL';
  }

  const filtered = selectedClassFilter === 'ALL'
    ? allEntries
    : allEntries.filter((e) => (e.classGroup || 'ŠUP-KE').toUpperCase() === selectedClassFilter);

  // Agregovaná diagnostika chýb triedy (učiteľský prehľad)
  const catTotals = { kostra: 0, kontrast: 0, serif: 0, kresba: 0 };
  filtered.forEach((e) => {
    if (!e.wrongByCategory) return;
    catTotals.kostra += Number(e.wrongByCategory.kostra) || 0;
    catTotals.kontrast += Number(e.wrongByCategory.kontrast) || 0;
    catTotals.serif += Number(e.wrongByCategory.serif) || 0;
    catTotals.kresba += Number(e.wrongByCategory.kresba) || 0;
  });

  const filterBtns = [
    `<button type="button" class="seg-btn ${selectedClassFilter === 'ALL' ? 'is-active' : ''}" data-cls="ALL">Všetky (${allEntries.length})</button>`,
    ...classGroups.map((cg) => `<button type="button" class="seg-btn ${selectedClassFilter === cg ? 'is-active' : ''}" data-cls="${escapeHtml(cg)}">${escapeHtml(cg)}</button>`)
  ].join('');

  const rowsHtml = filtered.length === 0
    ? '<div class="lb-empty">Zatiaľ nie sú odoslané žiadne výsledky. Dokonči 5 kôl (alebo otvor Výsledkovú kartu) a odošli svoje skóre!</div>'
    : `
      <div class="lb-table-wrap">
        <table class="lb-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Prezývka</th>
              <th>Skupina</th>
              <th>Skóre</th>
              <th>1. pokus</th>
              <th>Kvíz</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map((item, idx) => {
              const isMe = highlightId && item.id === highlightId;
              return `
                <tr class="${isMe ? 'is-highlight' : ''}">
                  <td><strong>${idx + 1}.</strong></td>
                  <td>${escapeHtml(item.nickname)}</td>
                  <td><span class="lb-class-tag">${escapeHtml(item.classGroup || 'ŠUP-KE')}</span></td>
                  <td><strong>${Number(item.score) || 0}</strong></td>
                  <td>${Number(item.firstTryWins) || 0}/5</td>
                  <td>${Number(item.quizRight) || 0}/${Number(item.quizTotal) || 0}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

  drawerBody.innerHTML = `
    <div class="drawer-toolbar" style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
      <div class="segmented-bar">${filterBtns}</div>
      <button type="button" class="btn" id="btn-lb-submit-current">Odoslať aktuálne skóre</button>
    </div>

    ${rowsHtml}

    <section class="summary-section" style="margin-top:18px;">
      <h4>ŠTATISTIKA CHÝB SKUPINY (KDE SA ŽIACI NAJČASTEJŠIE MÝLIA)</h4>
      <div class="summary-kpi-grid" style="grid-template-columns: repeat(4, 1fr);">
        <div class="summary-kpi"><span>KOSTRA</span><strong>${catTotals.kostra}×</strong><small>preklad / expanzia</small></div>
        <div class="summary-kpi"><span>KONTRAST</span><strong>${catTotals.kontrast}×</strong><small>mono / vlasovky</small></div>
        <div class="summary-kpi"><span>SERIFY</span><strong>${catTotals.serif}×</strong><small>štýly zakončenia</small></div>
        <div class="summary-kpi"><span>KRESBA</span><strong>${catTotals.kresba}×</strong><small>kurzíva / šírka</small></div>
      </div>
    </section>
  `;

  drawerBody.querySelectorAll('[data-cls]').forEach((b) => {
    b.addEventListener('click', () => {
      selectedClassFilter = b.dataset.cls;
      openLeaderboardDrawer(highlightId);
    });
  });

  drawerBody.querySelector('#btn-lb-submit-current')?.addEventListener('click', () => {
    openSummaryDrawer(game.getSummaryReport());
  });
}

function openSummaryDrawer(report) {
  game.setPaused(true);
  drawerTitle.textContent = 'VÝSLEDKOVÁ KARTA KAMPANE';
  drawerSubtitle.textContent = 'Odošli výsledok do triedneho rebríčka alebo si pozri rozbor chýb';

  const savedNick = localStorage.getItem(NICK_STORAGE_KEY) || '';
  const savedClass = localStorage.getItem(CLASS_STORAGE_KEY) || 'ŠUP-KE';
  const signature = `${report.score}:${report.diagStats.totalChecks}:${report.quizStats.total}`;
  const alreadySent = lastSubmittedSignature === signature;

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
        <strong>${escapeHtml(f.glyphs)} — ${escapeHtml(f.fontName)}</strong>
        <div class="summary-sub">${escapeHtml(f.authorMeta)}</div>
      </div>
    </div>
  `).join('');

  const termsHtml = report.discoveredTerms.map((id) => {
    const t = GLOSSARY[id];
    return t ? `<span class="term-chip">${escapeHtml(t.sk)} <em>${escapeHtml(t.en)}</em></span>` : '';
  }).join('');

  drawerBody.innerHTML = `
    <form class="lb-submit-box" id="form-lb-submit">
      <div class="lb-submit-fields">
        <label class="lb-field">
          <span>PREZÝVKA / MENO</span>
          <input type="text" id="inp-lb-nick" maxlength="28" required placeholder="napr. Karamelový Vrstevník" value="${escapeHtml(savedNick)}">
        </label>
        <label class="lb-field lb-field-sm">
          <span>TRIEDA / SKUPINA</span>
          <input type="text" id="inp-lb-class" maxlength="16" required placeholder="3.GD" value="${escapeHtml(savedClass)}">
        </label>
      </div>
      <div class="lb-submit-actions">
        <button type="submit" class="btn btn-primary" id="btn-lb-send" ${alreadySent ? 'disabled' : ''}>
          ${alreadySent ? '✓ Odoslané do rebríčka' : 'Odoslať do rebríčka'}
        </button>
        <button type="button" class="btn" id="btn-lb-open-from-sum">Zobraziť rebríček</button>
      </div>
      <div class="lb-submit-status" id="lb-submit-status"></div>
    </form>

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

  drawerBody.querySelector('#form-lb-submit')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nickInp = drawerBody.querySelector('#inp-lb-nick');
    const classInp = drawerBody.querySelector('#inp-lb-class');
    const sendBtn = drawerBody.querySelector('#btn-lb-send');
    const statusEl = drawerBody.querySelector('#lb-submit-status');

    const nickname = nickInp?.value.trim() || 'Anonymný typograf';
    const classGroup = (classInp?.value.trim() || 'ŠUP-KE').toUpperCase();
    localStorage.setItem(NICK_STORAGE_KEY, nickname);
    localStorage.setItem(CLASS_STORAGE_KEY, classGroup);

    if (sendBtn) {
      sendBtn.disabled = true;
      sendBtn.textContent = 'Odosielam…';
    }
    try {
      const saved = await submitCampaignResult({ nickname, classGroup, report });
      lastSubmittedSignature = signature;
      await openLeaderboardDrawer(saved.id);
    } catch (err) {
      if (sendBtn) {
        sendBtn.disabled = false;
        sendBtn.textContent = 'Odoslať do rebríčka';
      }
      if (statusEl) statusEl.textContent = `Chyba odoslania: ${err.message || err}`;
    }
  });

  drawerBody.querySelector('#btn-lb-open-from-sum')?.addEventListener('click', () => openLeaderboardDrawer());
  drawerBody.querySelector('#btn-sum-new')?.addEventListener('click', () => {
    closeDrawer();
    game.startNewCampaign();
  });
  drawerBody.querySelector('#btn-sum-close')?.addEventListener('click', closeDrawer);
  drawerBackdrop.hidden = false;
}

document.getElementById('btn-glossary')?.addEventListener('click', openGlossaryDrawer);
document.getElementById('btn-leaderboard')?.addEventListener('click', () => openLeaderboardDrawer());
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
