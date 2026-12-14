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
    id, value:"", checked:id==="neutral", dataset:{}, textContent:"",
    set innerHTML(value) {
      this.html=value;
      for(const [,id] of value.matchAll(/\bid="([\w-]+)"/g)) nodes.set(id,makeNode(id));
    },
    get innerHTML(){return this.html || "";},
    setAttribute(){}, addEventListener(){}, focus(){}, querySelectorAll(){return [];},
    querySelector(){return makeNode("sort");},
    showModal(){this.open=true;}, close(){this.open=false;}
  };
}
for(const [,id] of html.matchAll(/\bid="([\w-]+)"/g))nodes.set(id,makeNode(id));
const $=id=>{assert.ok(nodes.has(id),id);return nodes.get(id);};
const document={
  getElementById:$,querySelectorAll(){return [];},
  addEventListener(name,fn){handlers[name]=fn;}
};
const context=vm.createContext({document});
for(const [,src] of html.matchAll(/<script src="([^"]+)"/g))vm.runInContext(read(src),context);
const click=dataset=>handlers.click({target:{closest:()=>({dataset})}});
assert.match($("featured").innerHTML,/Tempo/);
assert.match($("body").innerHTML,/Weapon/);
assert.equal($("chart").innerHTML.match(/data-hero=/g).length,8);
click({word:"Tempo"});
assert.equal($("details").open,true);
assert.match($("cardList").innerHTML,/Debut Album/);
$("close").onclick();
assert.equal($("details").open,false);
click({hero:"6"});
assert.equal($("detailTitle").textContent,"Karnok");
assert.match($("detailContent").innerHTML,/Rage/);
$("close").onclick();
$("search").value="Rage";
$("search").oninput();
assert.match($("shown").textContent,/^1 of /);
click({sort:"8"});
$("neutral").checked=false;
$("neutral").onchange();
assert.match($("body").innerHTML,/1\.000/);
for(const scope of ["item","skill","all"]) {
  click({scope});
  for(const mode of ["share","count"]){
    click({mode});
    click({sort:"index"});
    assert.doesNotMatch($("body").innerHTML,/NaN|undefined|Infinity/);
  }
}
$("search").value="no such keyword";
$("search").oninput();
assert.equal($("empty").hidden,false);
$("reset").onclick();
assert.equal($("empty").hidden,true);
assert.equal($("neutral").checked,true);
$("minimum").checked=true;
$("minimum").onchange();
assert.doesNotMatch($("body").innerHTML,/AbsorbFreeze/);
console.log("Verified rendering logic, search, filters, sorting, details and reset.");
