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
// Approximate text and bubble measurements for pan, zoom and label tests.
const chart=$("chart");
const events={};
let points;
chart.classList={toggle(){},add(){},remove(){}};
chart.clientWidth=1000;
chart.clientHeight=400;
chart.getBoundingClientRect=()=>({left:0,top:0});
chart.addEventListener=(name,fn)=>{events[name]=fn;};
chart.querySelectorAll=selector=>{
  assert.equal(selector,".point");
  const attrs=/data-words="([^"]+)" data-score="([^"]+)" data-share="([^"]+)" style="[^"]*--diameter:([^"]+)"/g;
  points=Array.from(chart.innerHTML.matchAll(attrs),([,words,score,share,diameter])=>{
    assert.ok(Math.abs(diameter**2-share)<1e-10);
    const name={offsetWidth:85,offsetHeight:16,style:{}};
    return {dataset:{words,score,share},name,style:{setProperty(){}},
      querySelector:()=>name,getBoundingClientRect:()=>({width:diameter*68})};
  });
  return points;
};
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
const clickRow=word=>handlers.click({target:{closest:()=>({dataset:{word},parent:$("body")})}});
$("body").contains=target=>target.parent===$("body");
const toggle=(id,checked)=>{$(id).checked=checked;$(id).onchange();};
const graphWords=()=>Array.from($("chart").innerHTML.matchAll(/data-words="([^"]+)"/g),m=>m[1].split("|")).flat().sort();
const tableWords=()=>Array.from($("body").innerHTML.matchAll(/<tr data-word="([^"]+)"/g),m=>m[1]).sort();

assert.equal($("neutral").checked,false);
assert.equal($("cutoffLabel").textContent,"More than 10 items");
assert.equal($("sample").textContent,"1,053 items · 8 pools");
assert.equal($("graphMinimum").checked,true);
assert.equal($("selected").textContent,"42/52");
assert.equal(tableWords().length,52);
assert.equal(graphWords().length,42);
assert.ok(graphWords().includes("Core")); // Eleven items
assert.ok(!graphWords().includes("Ray"));
assert.match($("chart").innerHTML,/Damage, 0.009 index, 35.8% · 377 of 1,053 items/);
assert.match($("chart").innerHTML,/Rage, 1.000 index, 6.3% · 66 of 1,053 items/);
assert.doesNotMatch($("head").innerHTML,/Neutral/);
const originalGraph=$("chart").innerHTML;
const originalTable=$("body").innerHTML;
assert.match(html,/data-table="item" aria-pressed="true">Items/);
assert.match(html,/data-table="skill" aria-pressed="false">Skills/);
click({table:"skill"});
assert.equal($("shown").textContent,"44 of 44 keywords · 325 skills · 8 pools");
assert.equal($("minimumLabel").textContent,"At least 4 skills");
assert.match($("head").innerHTML,/data-sort="cards">Skills/);
assert.equal($("chart").innerHTML,originalGraph);
assert.equal($("cutoffLabel").textContent,"More than 10 items");
clickRow("Merchant"); // This keyword isn't present in the item graph.
assert.match($("detailContent").innerHTML,/1 of 325 skills/);
assert.doesNotMatch($("detailContent").innerHTML,/id="visibility"/);
assert.match($("cardList").innerHTML,/Skill ·/);
$("close").onclick();
toggle("minimum",true);
assert.equal(tableWords().length,34);
toggle("minimum",false);
click({table:"item"});
assert.equal($("body").innerHTML,originalTable);
assert.match(html,/data-graph="item" aria-pressed="true">Items/);
assert.match(html,/data-graph="skill" aria-pressed="false">Skills/);
click({graph:"skill"});
assert.equal($("shown").textContent,"52 of 52 keywords · 1,053 items · 8 pools");
assert.equal($("body").innerHTML,originalTable);
assert.equal($("selected").textContent,"34/44");
assert.equal($("sample").textContent,"325 skills · 8 pools");
assert.equal($("yTitle").textContent,"Share of skills");
assert.equal($("cutoffLabel").textContent,"More than 3 skills");
assert.ok(graphWords().includes("Heated")); // Four skills
assert.ok(!graphWords().includes("Lifesteal")); // Three skills
assert.match($("chart").innerHTML,/Weapon, 0.015 index, 18.8% · 61 of 325 skills/);
click({words:"Tempo"});
assert.match($("detailContent").innerHTML,/17 of 325 skills/);
assert.doesNotMatch($("cardList").innerHTML,/Item ·/);
$("close").onclick();
clickRow("Tempo");
assert.match($("detailContent").innerHTML,/46 of 1,053 items/);
$("close").onclick();
click({graph:"item"});
assert.equal($("chart").innerHTML,originalGraph);
const labels=()=>points.filter(p=>!p.hidden && p.name.style.visibility==="visible").length;
const initialLabels=labels();
const initialGrid=$("grid").innerHTML;
$("zoomIn").onclick();
assert.equal($("zoomLevel").textContent,"1.5×");
assert.ok(labels()>initialLabels);
assert.notEqual($("grid").innerHTML,initialGrid);
const anchor=points.find(p=>p.dataset.words==="Flying");
const originalX=parseFloat(anchor.style.left);
const pointer={button:0,pointerId:1,clientX:400,clientY:200,target:{setPointerCapture(){}}};
chart.onpointerdown(pointer);
chart.onpointermove({...pointer,clientX:300});
chart.onpointerup(pointer);
assert.ok(Math.abs(parseFloat(anchor.style.left)-originalX+100)<1e-6);
let suppressed=false;
events.click({detail:1,stopPropagation(){suppressed=true;}});
assert.ok(suppressed);
const clientX=parseFloat(anchor.style.left), clientY=parseFloat(anchor.style.top);
events.wheel({clientX,clientY,deltaY:-150,preventDefault(){}});
assert.ok(Math.abs(parseFloat(anchor.style.left)-clientX)<1e-6);
assert.ok(Math.abs(parseFloat(anchor.style.top)-clientY)<1e-6);
chart.onkeydown({key:"0",preventDefault(){}});
assert.equal($("zoomLevel").textContent,"1×");
assert.equal($("grid").innerHTML,initialGrid);
assert.equal(labels(),initialLabels);
assert.equal($("body").innerHTML,originalTable);

toggle("neutral",true);
assert.equal($("selected").textContent,"43/53");
assert.ok(!graphWords().includes("Ray")); // Exactly ten with neutrals
click({graph:"skill"});
assert.ok(!graphWords().includes("Ray"));
$("reset").onclick();
click({word:"Ray"});
assert.match($("detailContent").innerHTML,/Show on graph/);
$("visibility").onclick();
assert.equal($("selected").textContent,"43/52");
assert.equal($("graphMinimum").checked,false);
assert.ok(graphWords().includes("Ray"));
$("reset").onclick();
toggle("graphMinimum",false);
assert.deepEqual(graphWords(),tableWords());
const overlapping=$("chart").innerHTML.match(/data-words="([^"]*\|[^"]*)"/)[1];
click({words:overlapping});
assert.match($("detailContent").innerHTML,/Absorb Freeze/);
click({word:"AbsorbFreeze"});
assert.equal($("detailTitle").textContent,"Absorb Freeze");
$("close").onclick();
toggle("graphMinimum",true);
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
const neutralTable=$("body").innerHTML;
click({graph:"skill"});
assert.equal($("sample").textContent,"504 skills · 9 pools");
assert.equal($("body").innerHTML,neutralTable);
assert.match($("chart").innerHTML,/Weapon, 0.035 index, 21.6% · 109 of 504 skills/);
click({words:"Tempo"});
assert.match($("cardList").innerHTML,/Debut Album/);
$("close").onclick();
click({table:"skill"});
assert.match($("shown").textContent,/504 skills/);
assert.equal(graphWords().length,44);
clickRow("Tempo");
assert.match($("detailContent").innerHTML,/18 of 504 skills/);
assert.match($("cardList").innerHTML,/Debut Album/);
$("close").onclick();
click({table:"item"});
$("search").value="Rage";
$("search").oninput();
assert.match($("shown").textContent,/^1 of /);
assert.equal(graphWords().length,44);
click({sort:"8"});
toggle("neutral",false);
assert.match($("body").innerHTML,/1\.000/);
assert.equal($("sample").textContent,"325 skills · 8 pools");
for(const skills of [true,false]) {
  click({graph:skills ? "skill" : "item"});
  for(const scope of ["skill","item"]){
    click({table:scope});
    click({sort:"index"});
    assert.deepEqual(tableWords(),["Rage"]);
    assert.doesNotMatch($("body").innerHTML,/NaN|undefined|Infinity/);
    assert.match($("body").innerHTML,scope==="skill" ? />24<\/td>/ : />66<\/td>/);
  }
}
$("search").value="no such keyword";
$("search").oninput();
assert.equal($("empty").hidden,false);
toggle("neutral",true);
click({graph:"skill"});
click({table:"skill"});
$("hideAll").onclick();
$("reset").onclick();
assert.equal($("empty").hidden,true);
assert.equal($("neutral").checked,false);
assert.equal($("cutoffLabel").textContent,"More than 10 items");
assert.equal($("minimumLabel").textContent,"At least 10 items");
assert.equal($("graphMinimum").checked,true);
assert.equal($("chart").innerHTML,originalGraph);
assert.equal($("body").innerHTML,originalTable);
toggle("minimum",true);
assert.doesNotMatch($("body").innerHTML,/AbsorbFreeze/);
assert.equal($("chart").innerHTML,originalGraph);
console.log("Verified bubble sizes, pan, zoom, labels, keyword selection, item and skill tables, filters, sorting, details and reset.");
