"use strict";
const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString("en-US");
const score = n => (Math.round(n * 1000) / 1000).toFixed(3);
const percent = n => (100*n).toFixed(1).replace(/\.0$/, "") + "%";
const escapeHtml = text => String(text).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const label = word => word.replace(/([a-z])([A-Z])/g, "$1 $2");
const date = new Date(SNAPSHOT.date + "T12:00Z").toLocaleDateString("en-US", {month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
const items = SNAPSHOT.cards.filter(([path]) => path.includes("items/")).length;
const skills = SNAPSHOT.cards.length - items;
const state = {scope:"all", neutral:true, mode:"count", sort:"index", desc:true};
let model;

const colors = ["#236f86","#a15d26","#5d638f","#39775c","#366daf","#b34a73","#b74733","#7551ac","#736e78"];
const symbols = [
  "M12 8v13m-6-9h12M3 15l2 4 7 3 7-3 2-4M12 2a3 3 0 1 0 0 6 3 3 0 1 0 0-6",
  "m3 6 5 5 4-8 4 8 5-5-3 11H6L3 6Zm3 14h12",
  "M4 8h16v11H4zM12 8V4m-2 0h4M8 12v2m8-2v2M1 11v5m22-5v5",
  "M9 3h6m-5 1v6L4 19q-1 2 2 2h12q3 0 2-2l-6-9V4M8 14h8",
  "M12 21C2 14 2 4 2 4q9 0 13 5l-3 12Zm0 0Q22 14 22 4q-5 0-9 3M5 10h5m-2 5h3",
  "M6 16c-6-1-4-10 1-9 1-6 9-6 10 0 6-1 7 8 1 9v5H6v-5Zm0 0h12m-8 0-1-5m5 5 1-5",
  "m3 5 3 7 6-9 6 9 3-7-2 11-7 6-7-6ZM8 14l2 1m6-1-2 1",
  "M9 17V5l11-2v12M9 9l11-2M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0m11-2a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0",
  "M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5m-9 5v10"
];
function icon(i, path=symbols[i]) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" style="color:'+colors[i]+'"><path d="'+path+'"/></svg>';
}
function buttonGroup(attr,value) {
  for (const button of document.querySelectorAll("[data-"+attr+"]")) {
    button.setAttribute("aria-pressed",String(button.dataset[attr]===value));
  }
}
function poolBar(row) {
  return '<span class="stack" aria-hidden="true">' + row.counts.map((n,i) =>
    n ? '<span title="'+model.pools[i].name+' · '+n+'" style="flex:'+n+';background:'+colors[i]+'"></span>' : "").join("") + '</span>';
}
function drawFeatures() {
  $("featured").innerHTML = ["Tempo","Rage","Weapon"].map((word,i)=>{
    const r = model.words.get(word);
    if (!r) return "";
    const head = i===2 ? icon(0,"M4 20 19 5m-6 0 7-2-2 7M4 12l8 8M3 17l4 4") : icon(r.leader);
    const copy = i===2 ? "Appears in "+r.counts.filter(Boolean).length+" of "+model.pools.length+" pools" :
      model.pools[r.leader].name+" · "+r.counts[r.leader]+" of "+r.total+" appearances";
    return '<button class="feature" data-word="'+word+'"><span class="featTitle">'+head+word+
      '<span class="arrow">↗</span></span><b>'+score(r.score)+'</b>'+poolBar(r)+
      '<span class="featNote">'+copy+'</span></button>';
  }).join("");
}
function drawHeroes() {
  const heroes = model.heroes;
  const mean = group => group.reduce((s,h)=>s+h.score,0)/group.length;
  const recent = mean(heroes.slice(-3)), first = mean(heroes.slice(0,3));
  const high = heroes.reduce((a,b)=>a.score>b.score?a:b);
  const scale = Math.ceil(high.score*20)/20;
  const group = {all:"items and skills",item:"items",skill:"skills"}[state.scope];
  $("takeaway").innerHTML = 'Across '+group+', the newest three heroes average <b>'+score(recent)+
    '</b>, compared with <b>'+score(first)+'</b> for the original three. '+high.name+
    (high.name==="The Dragons"?" rank":" ranks")+' highest, with '+label(high.driver)+' contributing the most to the score.';
  $("chart").innerHTML = heroes.map((h,i)=>
    '<button class="hero" data-hero="'+i+'" style="--ink:'+colors[i]+';--bar:'+
    100*h.score/scale+'%"><span class="plot"><span class="bar"><b>'+score(h.score)+'</b></span></span>'+
    '<span class="who">'+icon(i)+h.name+'</span><small>'+h.release+'</small></button>'
  ).join("");
}
function drawTable() {
  const query = $("search").value.trim().toLowerCase().replace(/\s/g,"");
  const rows=model.rows.filter(r=>r.word.toLowerCase().includes(query) &&
    (!$("minimum").checked || r.cards.length>=10));
  const key = state.sort;
  const property = r => key==="index" ? r.score : key==="cards" ? r.cards.length :
    r.counts[Number(key)] / (state.mode==="count"?1:r.total);
  rows.sort((a,b)=>{
    const cmp=key==="name"?a.word.localeCompare(b.word):property(a)-property(b);
    return (state.desc ? -cmp : cmp) || b.cards.length-a.cards.length || a.word.localeCompare(b.word);
  });
  $("shown").textContent = rows.length+" of "+model.rows.length+" keywords · "+fmt(model.cards.length)+
    " "+({all:"cards",item:"items",skill:"skills"})[state.scope]+" · "+model.pools.length+" pools";
  $("empty").hidden=!!rows.length;
  function header(k,name){
    const active=key===k;
    const order=active ? (state.desc?"descending":"ascending") : "none";
    return '<th scope="col" aria-sort="'+order+'"><button data-sort="'+k+'">'+name+
      (active ? (state.desc?" ↓":" ↑") : "")+'</button></th>';
  }
  $("head").innerHTML='<tr>'+header("name","Keyword")+header("index","Index")+header("cards","Cards")+
    model.pools.map((p,i)=>header(String(i),icon(i)+p.name)).join("")+'</tr>';
  $("body").innerHTML=rows.map(r=>{
    const cells=r.counts.map((n,i)=>{
      const fraction=n/r.total;
      const heat=Math.sqrt(fraction);
      const title=model.pools[i].name+" · "+n+" / "+r.total+" ("+percent(fraction)+")";
      return '<td title="'+title+'"><span class="heat" style="--heat:'+heat+';color:'+
        (heat>=0.60?"white":n?"#241f3a":"#9e9aa6")+'">'+(n?(state.mode==="count"?n:percent(fraction)):"·")+'</span></td>';
    }).join("");
    return '<tr data-word="'+r.word+'"><th scope="row"><button data-word="'+r.word+'">'+label(r.word)+
      ' <span aria-hidden="true">›</span></button></th><td><b>'+score(r.score)+'</b><div class="meter"><i style="width:'+
      (100*r.score)+'%"></i></div></td><td>'+fmt(r.cards.length)+'</td>'+cells+'</tr>';
  }).join("");
}

const dialog=$("details");
function showDetails(title, type, html) {
  $("detailTitle").textContent=title;
  $("detailLabel").textContent=type;
  $("detailContent").innerHTML=html;
  if (!dialog.open) dialog.showModal();
  // A closed dialog ignores scrollTop and reopens at its previous offset, so reset once it is shown.
  $("detailContent").scrollTop=0;
  $("close").focus({preventScroll:true});
}
function showHero(id) {
  const h=model.heroes[id];
  const sorted=model.rows.filter(r=>r.counts[id]).sort((a,b)=>b.score*b.counts[id]-a.score*a.counts[id]);
  showDetails(h.name,"Hero · "+h.release,
    '<p><b>'+score(h.score)+'</b> average over '+h.n+' keyword appearances on '+h.size+
    ' cards. A keyword’s contribution is its index multiplied by its count here, divided by '+h.n+'.</p>'+
    '<div class="drivers"><div><span>Keyword</span><span>Cards</span><span>Index</span><span>Contribution</span></div>'+
    sorted.map(r=>'<button data-word="'+r.word+'"><b>'+label(r.word)+' ›</b><span>'+r.counts[id]+
      '</span><span>'+score(r.score)+'</span><span>'+(r.score*r.counts[id]/h.n).toFixed(4)+'</span></button>').join("")+'</div>');
}
function showWord(word) {
  const r=model.words.get(word);
  const counts=model.pools.map((p,i)=>{
    const n=r.counts[i];
    const itemCount=r.cards.filter(c=>c.ids.includes(i)&&c.kind==="item").length;
    return '<button class="poolRow" data-pool="'+i+'" aria-pressed="false" '+(!n?"disabled":"")+'>'+
      '<span>'+icon(i)+p.name+'</span><span>'+itemCount+'</span><span>'+(n-itemCount)+'</span><b>'+n+
      '</b><span>'+percent(n/r.total)+'</span></button>';
  }).join("");
  showDetails(label(word),"Keyword · "+score(r.score)+" index",
    '<p>'+r.cards.length+' distinct '+(r.cards.length===1?"card":"cards")+' · '+r.total+
    ' pool '+(r.total===1?"appearance":"appearances")+'</p>'+poolBar(r)+
    '<div class="poolRow labels"><span>Pool</span><span>Items</span><span>Skills</span><span>Total</span><span>Share</span></div>'+
    counts+'<div class="listHead"><h3 id="listTitle"></h3><button class="textbtn" id="clearPool">All pools</button></div>'+
    '<div id="cardList"></div>');
  function list(id) {
    const cards=r.cards.filter(c=>id===null||c.ids.includes(id)).sort((a,b)=>a.name.localeCompare(b.name));
    $("listTitle").textContent=(id===null?"All cards":model.pools[id].name)+" ("+cards.length+")";
    $("clearPool").hidden=id===null;
    for(const el of dialog.querySelectorAll("[data-pool]")) el.setAttribute("aria-pressed",String(+el.dataset.pool===id));
    $("cardList").innerHTML=cards.map(c=>{
      const reason=[c.tags.includes(word)?"Tag":"",c.related.includes(word)?"Related":""].filter(Boolean).join(" + ");
      return '<a target="_blank" rel="noopener noreferrer" href="'+SNAPSHOT.source+c.path+'"><span><b>'+
        escapeHtml(c.name)+' ↗</b><small>'+c.ids.map(i=>model.pools[i].name).join(", ")+'</small></span><span>'+
        (c.kind==="item"?"Item":"Skill")+' · '+reason+'</span></a>';
    }).join("");
  }
  list(null);
  $("clearPool").onclick=()=>list(null);
  for(const el of dialog.querySelectorAll("[data-pool]")) el.onclick=()=>list(+el.dataset.pool);
}
function update() {
  model=analyze(SNAPSHOT,state.scope,state.neutral);
  if (+state.sort>=model.pools.length) state.sort="index";
  buttonGroup("scope",state.scope);
  buttonGroup("mode",state.mode);
  drawFeatures();
  drawHeroes();
  drawTable();
}
document.addEventListener("click",event=>{
  const target=event.target.closest("[data-word], [data-scope], [data-mode], [data-sort], [data-hero]");
  if(!target)return;
  const {word,scope,mode,sort,hero}=target.dataset;
  if (word) showWord(word);
  if (hero!==undefined) showHero(+hero);
  if (scope) {state.scope=scope;update();}
  if (mode) {state.mode=mode;buttonGroup("mode",mode);drawTable();}
  if (sort) {
    state.desc=state.sort===sort?!state.desc:sort!=="name";
    state.sort=sort;
    drawTable();
    $("head").querySelector('[data-sort="'+sort+'"]').focus({preventScroll:true});
  }
});
$("neutral").onchange=()=>{state.neutral=$("neutral").checked;update();};
$("minimum").onchange=drawTable;
$("search").oninput=drawTable;
$("reset").onclick=()=>{
  $("minimum").checked=false;
  $("search").value="";
  $("neutral").checked=true;
  Object.assign(state,{scope:"all",neutral:true,mode:"count",sort:"index",desc:true});
  update();
};
$("close").onclick=()=>dialog.close();
dialog.addEventListener("click",e=>{if(e.target===dialog) dialog.close();});
$("snapshot").innerHTML = '<span>'+fmt(items)+' items</span><span>'+fmt(skills)+
  ' skills</span><span>8 heroes + neutral</span><a href="#method">'+date+' snapshot ↘</a>';
$("coverage").innerHTML = 'Collected '+date+' from public, search-indexed BazaarHub pages. This sample covers '+
  fmt(items)+' of '+fmt(SNAPSHOT.listed.item)+' listed <a href="https://bazaarhub.gg/items">items</a> and '+
  fmt(skills)+' of '+fmt(SNAPSHOT.listed.skill)+' <a href="https://bazaarhub.gg/skills">skills</a>. Merchant packages are excluded. Some records predate the latest patch. Missing cards and later updates can change the scores, especially for rare keywords.';
state.neutral=$("neutral").checked;
update();
