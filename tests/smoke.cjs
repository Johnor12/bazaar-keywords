"use strict";
// A minimal document for exercising the UI handlers offline. No layout engine.
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const read = name => fs.readFileSync(__dirname+"/../docs/"+name, "utf8");
const html=read("index.html");
const nodes = new Map();
const handlers = {};
function makeNode(id) {
  return {
    id, value:"", checked:false, dataset:{}, textContent:"",
    set innerHTML(value) {
      this.html=value;
      for(const [,id] of value.matchAll(/\bid="([\w-]+)"/g)) nodes.set(id,makeNode(id));
    },
    get innerHTML(){return this.html || "";},
    setAttribute(){}, contains(){return false;}, addEventListener(){}, focus(){}, querySelectorAll(){return [];},
    querySelector(){return makeNode("sort");},
    showModal(){this.open=true;}, close(){this.open=false;}
  };
}
for(const [,id] of html.matchAll(/\bid="([\w-]+)"/g))nodes.set(id,makeNode(id));
for(const [tag,id] of html.matchAll(/<input [^>]*id="([\w-]+)"[^>]*>/g))nodes.get(id).checked=/\bchecked\b/.test(tag);
const $=id=>{assert.ok(nodes.has(id),id);return nodes.get(id);};
const document={
  getElementById:$,querySelectorAll(){return [];},
  addEventListener(name,fn){handlers[name]=fn;}
};
document.fonts={ready:Promise.resolve()};
const context=vm.createContext({
  document, location:{hash:""}, window:{addEventListener(){}},
  ResizeObserver:class {observe(){}}
});
for(const [,src] of html.matchAll(/<script src="([^"]+)"/g))vm.runInContext(read(src.split("?")[0]),context);
const click=dataset=>handlers.click({target:{closest:()=>({dataset})}});
const toggle=(id,checked)=>{$(id).checked=checked;$(id).onchange();};
const graphWords=()=>Array.from($("chart").innerHTML.matchAll(/data-words="([^"]+)"/g),m=>m[1].split("|")).flat().sort();
const tableWords=()=>Array.from($("body").innerHTML.matchAll(/<tr data-word="([^"]+)"/g),m=>m[1]).sort();

assert.equal($("neutral").checked,false);
assert.equal($("skills").checked,false);
assert.equal($("sample").textContent,"1,053 items · 8 pools");
assert.equal($("selected").textContent,"52/52");
assert.deepEqual(graphWords(),tableWords());
assert.match($("chart").innerHTML,/Damage, 0.009 index, 35.8% · 377 of 1,053 items/);
assert.match($("chart").innerHTML,/Rage, 1.000 index, 6.3% · 66 of 1,053 items/);
assert.doesNotMatch($("head").innerHTML,/Neutral/);
const originalGraph=$("chart").innerHTML;
const originalTable=$("body").innerHTML;
const overlapping=originalGraph.match(/data-words="([^"]*\|[^"]*)"/)[1];
click({words:overlapping});
assert.match($("detailContent").innerHTML,/Absorb Freeze/);
click({word:"AbsorbFreeze"});
assert.equal($("detailTitle").textContent,"Absorb Freeze");
$("close").onclick();
click({words:"Tempo"});
assert.equal($("details").open,true);
assert.doesNotMatch($("cardList").innerHTML,/Debut Album/);
assert.match($("detailContent").innerHTML,/4.4% · 46 of 1,053 items/);
$("visibility").onclick();
assert.equal($("details").open,false);
assert.ok(!graphWords().includes("Tempo"));
assert.equal($("body").innerHTML,originalTable);
$("choices").onchange({target:{value:"Tempo",checked:true}});
assert.equal($("chart").innerHTML,originalGraph);
$("filterSearch").value="Spawn Music";
$("filterSearch").oninput();
assert.match($("choices").innerHTML,/SpawnMusicNote/);
assert.doesNotMatch($("choices").innerHTML,/Tempo/);
click({only:"Rage"});
assert.deepEqual(graphWords(),["Rage"]);
assert.match($("chart").innerHTML,/6.3% · 66 of 1,053 items/);
assert.equal($("body").innerHTML,originalTable);
toggle("neutral",true);
assert.deepEqual(graphWords(),["Rage"]);
assert.equal($("sample").textContent,"1,237 items · 9 pools");
$("hideAll").onclick();
assert.match($("chart").innerHTML,/Show all/);
$("restore").onclick();
assert.deepEqual(graphWords(),tableWords());
toggle("skills",true);
assert.equal($("sample").textContent,"1,741 cards · 9 pools");
assert.deepEqual(graphWords(),tableWords());
assert.match($("chart").innerHTML,/Weapon, 0.012 index, 27% · 470 of 1,741 cards/);
click({words:"Tempo"});
assert.match($("cardList").innerHTML,/Debut Album/);
$("close").onclick();
toggle("skillsOnly",true);
assert.match($("shown").textContent,/504 skills/);
assert.equal(graphWords().length,54);
toggle("skillsOnly",false);
$("search").value="Rage";
$("search").oninput();
assert.match($("shown").textContent,/^1 of /);
assert.equal(graphWords().length,54);
click({sort:"8"});
toggle("neutral",false);
assert.match($("body").innerHTML,/1\.000/);
assert.equal($("sample").textContent,"1,378 cards · 8 pools");
for(const skills of [true,false]) {
  toggle("skills",skills);
  for(const mode of ["share","count"]){
    click({mode});
    click({sort:"index"});
    assert.doesNotMatch($("body").innerHTML,/NaN|undefined|Infinity/);
    if(!skills && mode==="share") assert.match($("body").innerHTML,/>6.3%<\/td>/);
  }
}
$("search").value="no such keyword";
$("search").oninput();
assert.equal($("empty").hidden,false);
toggle("neutral",true);
toggle("skills",true);
toggle("skillsOnly",true);
$("hideAll").onclick();
$("reset").onclick();
assert.equal($("empty").hidden,true);
assert.equal($("neutral").checked,false);
assert.equal($("skills").checked,false);
assert.equal($("skillsOnly").checked,false);
assert.equal($("chart").innerHTML,originalGraph);
assert.equal($("body").innerHTML,originalTable);
toggle("minimum",true);
assert.doesNotMatch($("body").innerHTML,/AbsorbFreeze/);
assert.equal($("chart").innerHTML,originalGraph);
console.log("Verified graph, shares, keyword selection, table, filters, sorting, details and reset.");
