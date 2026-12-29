// Verbindung zum eigenen Server (server.php) statt zu Claude.
// Bietet netz.js dieselbe Schnittstelle: room (wer ist da) und db (gespeicherter Partiestand).
(() => {
const URL_ = 'server.php', AB = 'abcdefghjkmnpqrstuvwxyz23456789', schl = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), b => AB[b % AB.length]).join('');
async function ruf(o) {
  const st = new AbortController(), t = setTimeout(() => st.abort(), 8000);
  try { const r = await fetch(URL_, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(o), cache: 'no-store', signal: st.signal}); const j = await r.json(); if (!r.ok || j.fehler) throw {code: j.fehler || 'http'}; return j }
  catch (e) { throw e?.code && typeof e.code === 'string' ? e : {code: 'unavailable'} } finally { clearTimeout(t) }
}
const offen = new Map();
async function verbinde(c) {
  const k = schl(); let ich = {}, leute = [], lebt = true, eilig = false, wach = () => {}, doc = null, v = -1, an = true, patzer = 0, warten = [];
  const LP = new Set(), LC = new Set(), LD = new Set();
  const snap = () => ({exists: !!doc, data: () => doc, metadata: {fromCache: false, hasPendingWrites: false}});
  const nimm = j => {
    leute = [{peer: j.ich, sameTab: true, kind: 'viewer', presence: ich}, ...j.leute.map(x => ({peer: x.peer, sameTab: false, kind: 'viewer', presence: x.p && typeof x.p === 'object' ? x.p : {}}))];
    if (j.v !== v) { v = j.v; doc = j.doc; LD.forEach(f => f(snap())) }
    LP.forEach(f => f());
  };
  const netz = x => { if (x !== an) { an = x; LC.forEach(f => f(x)) } };
  nimm(await ruf({c, k, p: ich}));
  (async () => {
    while (lebt) {
      if (!eilig) await new Promise(r => { const t = setTimeout(r, document.hidden ? 4000 : 900); wach = () => { clearTimeout(t); r() } });
      if (!lebt) break; eilig = false;
      const w = warten; warten = [];
      try { const j = await ruf({c, k, p: ich, ...(w.length ? {doc: w[w.length - 1].d} : {})}); w.forEach(x => x.ok()); if (!lebt) break; patzer = 0; netz(true); nimm(j) }
      catch (e) { w.forEach(x => x.nein(e)); if (++patzer > 2) netz(false); await new Promise(r => setTimeout(r, Math.min(8000, 700 * patzer))) }
    }
    warten.forEach(x => x.nein({code: 'unavailable'}));
  })();
  const los = () => { eilig = true; wach() }, dazu = (M, f) => { M.add(f); return () => M.delete(f) };
  addEventListener('visibilitychange', los); addEventListener('online', los);
  return {
    set: d => new Promise((ok, nein) => { const {g, a, b, f, m} = d; warten.push({d: {g, a, b, f, m}, ok, nein}); los() }),
    onSnapshot: f => { const weg = dazu(LD, f); queueMicrotask(() => f(snap())); return weg },
    raum: {
      peers: () => leute, connected: () => an, emit: async () => {}, on: () => () => {},
      presence: async p => { ich = {...ich, ...p}; for (const i in ich) if (ich[i] === null) delete ich[i]; if (leute[0]) leute = [{...leute[0], presence: ich}, ...leute.slice(1)]; los() },
      onPeers: f => { const weg = dazu(LP, f); queueMicrotask(f); return weg },
      onConnection: f => { const weg = dazu(LC, f); queueMicrotask(() => f(an)); return weg },
      leave: async () => { lebt = false; offen.delete(c); removeEventListener('visibilitychange', los); removeEventListener('online', los); wach(); await ruf({c, k, weg: 1}).catch(() => {}) }
    }
  };
}
const room = {join: async n => { const c = n.replace('tak-', '').toUpperCase(), v = await verbinde(c); offen.set(c, v); return v.raum }};
const db = {doc: p => { const [art, c] = p.split('/'), v = art === 'partien' && offen.get(c); return v || {set: async () => {}, onSnapshot: () => () => {}} }};
let da; const erreichbar = () => da ||= fetch(URL_, {cache: 'no-store'}).then(r => r.json()).then(j => j.ok === true).catch(() => false);
window.claude = {use: async n => await erreichbar() ? {room, db, user: {can: async () => true}}[n] || null : null};
})();
