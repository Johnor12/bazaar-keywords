"use strict";

// Keep the denominator fixed even for pools without a single matching card.
function concentration(counts) {
  const total = counts.reduce((s, n) => s + n, 0);
  if (!total || counts.length < 2) return null;
  const squares = counts.reduce((s, n) => s + n * n, 0);
  return (counts.length * squares - total ** 2) / ((counts.length - 1) * total ** 2);
}

function analyze(snapshot, scope = "item", neutral = false) {
  const pools = snapshot.pools.filter(p => neutral || p.release);
  const words = new Map();
  const sizes = pools.map(() => 0);
  const cards = [];
  for (const [path, name, poolIds, tags, related] of snapshot.cards) {
    const kind = path.includes("items/") ? "item" : "skill";
    if (scope !== "all" && scope !== kind) continue;
    const ids = poolIds.filter(i => i < pools.length);
    if (!ids.length) continue;
    const card = {path, name, ids, kind, tags, related};
    cards.push(card);
    for (const id of ids) sizes[id]++;
    for (const word of new Set([...tags, ...related])) {
      if (!words.has(word)) {
        words.set(word, {word, counts: pools.map(() => 0), cards: []});
      }
      const entry = words.get(word);
      entry.cards.push(card);
      for (const id of ids) entry.counts[id]++;
    }
  }
  const rows = [...words.values()];
  for (const entry of rows) {
    entry.total = entry.counts.reduce((sum,n) => sum + n, 0);
    entry.score = concentration(entry.counts);
    // A shared skill may contribute several pool appearances, but only one card.
    entry.share = entry.cards.length / cards.length;
    entry.leader = entry.counts.indexOf(Math.max(...entry.counts));
  }
  const heroes = pools.filter(p => p.release).map((pool, id) => {
    const contributions = rows.map(r => r.score * r.counts[id]);
    const n = rows.reduce((sum, r) => sum + r.counts[id], 0);
    const strongest = contributions.indexOf(Math.max(...contributions));
    return {...pool, id, n, size: sizes[id], driver: rows[strongest]?.word,
      score: n ? contributions.reduce((a,b) => a + b, 0) / n : null};
  });
  return {scope, cards, pools, rows, words, sizes, heroes};
}

if (typeof module !== "undefined") module.exports = {analyze, concentration};
