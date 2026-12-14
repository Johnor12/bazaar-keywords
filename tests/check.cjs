"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const {analyze, concentration} = require("../docs/analysis.js");
const read = file => fs.readFileSync(__dirname + "/../docs/" + file, "utf8");
const snapshot = vm.runInNewContext(read("data/snapshot.js")+"\nSNAPSHOT");

assert.equal(concentration([1,1,1]), 0);
assert.equal(concentration([0,11,0]), 1);
assert.equal(concentration([0,0]), null);
assert.equal(concentration([0,1,1]), 0.25);
assert.equal(concentration([0,2,2]), 0.25);

const fixture = {pools: snapshot.pools, cards: [
  ["items/test","Test",[1],["Tool"],["Tool"]],
  ["skills/other","Other",[1,2],[],["Tool"]],
  ["skills/common","Common",[8],[],["Shared"]]
]};
const defaults=analyze(fixture);
assert.equal(defaults.scope,"item");
assert.equal(defaults.pools.length,8);
assert.equal(defaults.cards.length,1);
assert.equal(defaults.words.get("Tool").share,1);
const example=analyze(fixture,"all",true);
assert.equal(example.words.get("Tool").share,2/3);
assert.equal(analyze(fixture,"all",false).words.get("Tool").share,1);
assert.equal(example.words.get("Tool").total,3);
assert.equal(example.words.get("Tool").cards.length,2);
assert.equal(example.words.get("Tool").counts[1],2);
assert.equal(analyze(fixture,"all",false).words.has("Shared"),false);
assert.equal(analyze(fixture,"item").words.get("Tool").score,1);

// The SQL views and browser use independent implementations.
const csv = read("data/keywords.csv").trim().split("\n").slice(1).map(l=>l.split(","));
let checked=0;
for (const scope of ["item","skill","all"]) {
  for (const neutral of [true,false]) {
    const {rows,heroes,cards} = analyze(snapshot,scope,neutral);
    const eligible=snapshot.cards.filter(([path,,pools]) =>
      (scope==="all" || path.includes(scope+"s/")) && (neutral || !pools.includes(8)));
    assert.equal(cards.length,eligible.length);
    for (const row of rows) {
      const ref=csv.find(([word,s,n])=>word===row.word && scope===s && +n===Number(neutral));
      assert.ok(ref,row.word+" is missing in SQL export");
      const [,,,value,total,...counts]=ref;
      assert.equal(row.total,+total);
      const distinct=eligible.filter(([,,,tags,related]) =>
        tags.includes(row.word) || related.includes(row.word)).length;
      assert.equal(row.share,distinct/eligible.length);
      assert.ok(Math.abs(row.score - value)<1e-9);
      assert.equal(row.counts.join(","),counts.filter(s=>s!=="").join(","));
      assert.ok(row.score>=0&&row.score<=1);
      checked++;
    }
    assert.ok(heroes.every(h=>h.score>=0 && h.score<=1));
  }
}
assert.equal(checked,csv.length);
console.log("Verified the browser against "+checked+" SQL distributions.");
