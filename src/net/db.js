/**
 * Door to the shared database, adapted from 「ラストライト作戦」 (fps/public/js/db.js): Firebase Realtime Database of the 盤遊び project with anonymous sign-in.
 * With ?db=local a stand-in connects only the tabs of one browser, so two players can be tried without touching Firebase.
 */
const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';

/** @param {object} config firebaseConfig @returns {Promise<object>} the same methods as createLocalDB */
export async function createFirebaseDB(config) {
  const [A, U, D] = await Promise.all(['firebase-app.js', 'firebase-auth.js', 'firebase-database.js'].map((f) => import(SDK + f)));
  const app = A.initializeApp(config, 'open-world'), auth = U.getAuth(app), db = D.getDatabase(app); if (auth.authStateReady) await auth.authStateReady(); if (!auth.currentUser) await U.signInAnonymously(auth);
  let offset = 0; D.onValue(D.ref(db, '.info/serverTimeOffset'), (s) => { offset = s.val() || 0; }); const ref = (p) => D.ref(db, p);
  // the sign-in is shared by all tabs of a browser, so each tab adds a few letters to count as its own player
  return {
    kind: 'firebase', uid: `${auth.currentUser.uid}_${Math.random().toString(36).slice(2, 6)}`, serverNow: () => Date.now() + offset,
    get: async (p) => (await D.get(ref(p))).val(), set: (p, v) => D.set(ref(p), v), remove: (p) => D.remove(ref(p)),
    /** Calls back with the value now and after every change; returns a function that stops it. */
    onValue: (p, cb) => D.onValue(ref(p), (s) => cb(s.val()), (e) => console.warn('onValue', e.code ?? e.message)),
    onConnected: (cb) => D.onValue(ref('.info/connected'), (s) => cb(!!s.val())),
    onDisconnectRemove: (p) => D.onDisconnect(ref(p)).remove(), cancelOnDisconnect: (p) => D.onDisconnect(ref(p)).cancel(),
  };
}

/** Stand-in database shared by the tabs of one browser. */
export function createLocalDB() {
  const KEY = 'ow_localdb', uid = 'local-' + Math.random().toString(36).slice(2, 10), ch = new BroadcastChannel(KEY), listeners = new Set(), bye = new Set(); let tree = {}; try { tree = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { tree = {}; }
  const read = (p) => p.split('/').reduce((n, k) => (n && typeof n === 'object' ? n[k] : undefined), tree), copy = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  const write = (p, v) => { const ks = p.split('/'), last = ks.pop(); let n = tree; for (const k of ks) { if (typeof n[k] !== 'object' || n[k] === null) n[k] = {}; n = n[k]; } if (v === null || v === undefined) delete n[last]; else n[last] = v; };
  const fire = () => { for (const l of listeners) { const v = read(l.p), j = JSON.stringify(v ?? null); if (j !== l.last) { l.last = j; l.cb(copy(v)); } } };
  const apply = (p, v, mine) => { write(p, v); if (mine) { ch.postMessage({ p, v }); try { localStorage.setItem(KEY, JSON.stringify(tree)); } catch { /* storage full */ } } queueMicrotask(fire); };
  ch.onmessage = (e) => apply(e.data.p, e.data.v, false); addEventListener('pagehide', () => { for (const p of bye) apply(p, null, true); });
  return {
    kind: 'local', uid, serverNow: () => Date.now(), get: async (p) => copy(read(p)), set: async (p, v) => apply(p, copy(v), true), remove: async (p) => apply(p, null, true),
    onValue: (p, cb) => { const l = { p, cb, last: undefined }; listeners.add(l); queueMicrotask(fire); return () => listeners.delete(l); }, onConnected: (cb) => { queueMicrotask(() => cb(true)); return () => {}; },
    onDisconnectRemove: async (p) => { bye.add(p); }, cancelOnDisconnect: async (p) => { bye.delete(p); },
  };
}
