/**
 * Firebase Cloud Firestore vrstva pre triedny rebríček a štatistiku chýb.
 *
 * NÁVOD NA ZAPOJENIE VLASTNÉHO FIREBASE PROJEKTU (1 minúta):
 * 1. V Firebase Console (console.firebase.google.com) otvor svoj projekt (alebo vytvor nový)
 *    a zapni Firestore Database (v režime test / s pravidlom pre kolekciu `glyph_roll_results`).
 * 2. V Project Settings → Your apps (Web) skopíruj objekt `firebaseConfig` a vlož ho nižšie.
 * 3. Kým ostane `apiKey: 'PASTE_YOUR_API_KEY'`, hra automaticky beží v lokálnom režime (localStorage),
 *    takže nič nespadne a všetko si vieš hneď otestovať.
 */

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyC6IWmKniFcA5FSoQgvnU1cZnTUJ3JgG3A",
  authDomain: "intotype-b770e.firebaseapp.com",
  projectId: "intotype-b770e",
  storageBucket: "intotype-b770e.firebasestorage.app",
  messagingSenderId: "48136635907",
  appId: "1:48136635907:web:b3ed11a7737d0846663036",
};

const COLLECTION_NAME = 'glyph_roll_results';
const LOCAL_BOARD_KEY = 'glyph_roll_local_leaderboard_v1';

let dbInstance = null;
let firestoreApi = null;
let initPromise = null;

export function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
    !FIREBASE_CONFIG.apiKey.startsWith('PASTE_') &&
    FIREBASE_CONFIG.projectId &&
    !FIREBASE_CONFIG.projectId.startsWith('PASTE_')
  );
}

async function ensureFirestore() {
  if (!isFirebaseConfigured()) return null;
  if (dbInstance && firestoreApi) return { db: dbInstance, api: firestoreApi };
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const appMod = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js');
      const fsMod = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js');
      const app = appMod.getApps().length ? appMod.getApps()[0] : appMod.initializeApp(FIREBASE_CONFIG);
      dbInstance = fsMod.getFirestore(app);
      firestoreApi = fsMod;
      return { db: dbInstance, api: firestoreApi };
    } catch (err) {
      console.warn('[GLYPH // ROLL] Firebase sa nepodarilo načítať, prepínam na lokálnu pamäť:', err);
      return null;
    }
  })();

  return initPromise;
}

function readLocalEntries() {
  try {
    const raw = localStorage.getItem(LOCAL_BOARD_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalEntries(entries) {
  try {
    localStorage.setItem(LOCAL_BOARD_KEY, JSON.stringify(entries.slice(0, 100)));
  } catch {
    // Ignoruj pri plnom úložisku
  }
}

/**
 * Odošle výsledok 5-kolovej kampane žiaka do Firestore (alebo do localStorage, ak Firebase ešte nie je vyplnený).
 */
export async function submitCampaignResult({ nickname, classGroup, report }) {
  const cleanNick = String(nickname || '').trim().slice(0, 28) || 'Anonymný typograf';
  const cleanClass = String(classGroup || '').trim().toUpperCase().slice(0, 16) || 'ŠUP-KE';

  const payload = {
    nickname: cleanNick,
    classGroup: cleanClass,
    score: Number(report.score) || 0,
    firstTryWins: Number(report.diagStats?.firstTryWins) || 0,
    totalChecks: Number(report.diagStats?.totalChecks) || 0,
    quizRight: Number(report.quizStats?.right) || 0,
    quizTotal: Number(report.quizStats?.total) || 0,
    anatomyMistakes: Number(report.anatomyMistakes) || 0,
    discoveredCount: Array.isArray(report.discoveredTerms) ? report.discoveredTerms.length : 0,
    wrongByCategory: {
      kostra: Number(report.diagStats?.wrongByCategory?.kostra) || 0,
      kontrast: Number(report.diagStats?.wrongByCategory?.kontrast) || 0,
      serif: Number(report.diagStats?.wrongByCategory?.serif) || 0,
      kresba: Number(report.diagStats?.wrongByCategory?.kresba) || 0
    },
    fontsPlayed: Array.isArray(report.fontsPlayed)
      ? report.fontsPlayed.map((f) => `${f.glyphs} (${f.fontName})`)
      : [],
    createdAtMs: Date.now()
  };

  const fs = await ensureFirestore();
  if (fs) {
    const { db, api } = fs;
    const docRef = await api.addDoc(api.collection(db, COLLECTION_NAME), {
      ...payload,
      createdAt: api.serverTimestamp()
    });
    return { mode: 'firebase', id: docRef.id, entry: payload };
  }

  const localList = readLocalEntries();
  const localEntry = { id: `local-${Date.now()}`, ...payload };
  localList.push(localEntry);
  localList.sort((a, b) => b.score - a.score || a.createdAtMs - b.createdAtMs);
  writeLocalEntries(localList);
  return { mode: 'local', id: localEntry.id, entry: localEntry };
}

/**
 * Načíta top výsledky z Firestore (zoradené podľa skóre zostupne).
 */
export async function fetchLeaderboard(maxRows = 60) {
  const fs = await ensureFirestore();
  if (fs) {
    const { db, api } = fs;
    const q = api.query(
      api.collection(db, COLLECTION_NAME),
      api.orderBy('score', 'desc'),
      api.limit(maxRows)
    );
    const snap = await api.getDocs(q);
    const entries = [];
    snap.forEach((doc) => {
      entries.push({ id: doc.id, ...doc.data() });
    });
    return { mode: 'firebase', entries };
  }

  const entries = readLocalEntries().sort((a, b) => b.score - a.score || a.createdAtMs - b.createdAtMs);
  return { mode: 'local', entries };
}
