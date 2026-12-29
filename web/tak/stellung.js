// Macht aus einer Stellung die Körper für die Szene
(() => {
const H = .17, R = .335, ort = i => [i % 5 - 2, 2 - (i / 5 | 0)];
// Lage eines Steins: Feld, Unterkante, Art
const pose = (p, i, y, s) => { const [x, z] = ort(i), f = p & 1, a = p >> 1, j = (s * 7919 % 1 - .5);
  return a === 1 ? {x, y: y + R, z, dreh: .62 + j * .12, kipp: Math.PI / 2} : a === 2 ? {x, y, z, dreh: j * .3 + (f ? 0 : .5), kipp: 0} : {x: x + j * .035, y: y + H / 2, z: z + (s * 104729 % 1 - .5) * .035, dreh: j * .22, kipp: 0} };
const teil = (p, q, s, glow = 0) => ({k: (p & 1 ? 'dunkel' : 'hell') + (p >> 1 === 2 ? 'C' : ''), m: null, q, mat: p & 1, seed: s, glow});
window.STELLUNG = {pose, ort, teil, aus: (S, b) => { let n = 0; const o = []; for (const k in b) { const i = TAK.feld(k); b[k].forEach((p, h) => { const s = (++n * .6180339) % 1, t = teil(p, pose(p, i, h * H, s), s); t.m = S.lage([t.q.x, t.q.y, t.q.z], t.q.dreh, t.q.kipp); o.push(t) }) } return o }};
})();
