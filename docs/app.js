"use strict";
const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString("en-US");
const score = n => (Math.round(n * 1000) / 1000).toFixed(3);
const percent = n => Number((100*n).toFixed(n < 0.01 ? 2 : 1)) + "%";
const escapeHtml = text => String(text).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const label = word => word.replace(/([a-z])([A-Z])/g, "$1 $2");
const date = new Date(SNAPSHOT.date + "T12:00Z").toLocaleDateString("en-US", {month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
const items = SNAPSHOT.cards.filter(([path]) => path.includes("items/")).length;
const skills = SNAPSHOT.cards.length - items;
const state = {mode:"count", sort:"index", desc:true};
let model, tableModel;
const hiddenWords = new Set();
const allWords = new Set(SNAPSHOT.cards.flatMap(([,,,tags,related]) => [...tags,...related]));
const unitTitle = source => ({item:"Items", skill:"Skills", all:"Cards"})[source.scope];
const unit = source => unitTitle(source).toLowerCase();
const matches = (word, query) => word.toLowerCase().includes(query.trim().toLowerCase().replace(/\s/g,""));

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
function icon(i) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" style="color:'+colors[i]+'"><path d="'+symbols[i]+'"/></svg>';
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
function updateTable() {
  $("skillFilter").hidden = model.scope === "item";
  if ($("skillFilter").hidden) $("skillsOnly").checked = false;
  tableModel = $("skillsOnly").checked ? analyze(SNAPSHOT,"skill",$("neutral").checked) : model;
  $("minimumLabel").textContent = "At least 10 "+unit(tableModel);
  drawTable();
}
function drawTable() {
  const model = tableModel;
  const query = $("search").value;
  const rows=model.rows.filter(r=>matches(r.word, query) &&
    (!$("minimum").checked || r.cards.length>=10));
  const key = state.sort;
  const property = r => key==="index" ? r.score : key==="cards" ? r.cards.length :
    r.counts[Number(key)] / (state.mode==="count"?1:r.total);
  rows.sort((a,b)=>{
    const cmp=key==="name"?a.word.localeCompare(b.word):property(a)-property(b);
    return (state.desc ? -cmp : cmp) || b.cards.length-a.cards.length || a.word.localeCompare(b.word);
  });
  $("shown").textContent = rows.length+" of "+model.rows.length+" keywords · "+fmt(model.cards.length)+
    " "+unit(model)+" · "+model.pools.length+" pools";
  $("empty").hidden=!!rows.length;
  function header(k,name){
    const active=key===k;
    const order=active ? (state.desc?"descending":"ascending") : "none";
    return '<th scope="col" aria-sort="'+order+'"><button data-sort="'+k+'">'+name+
      (active ? (state.desc?" ↓":" ↑") : "")+'</button></th>';
  }
  $("head").innerHTML='<tr>'+header("name","Keyword")+header("index","Index")+header("cards",unitTitle(model))+
    model.pools.map((p,i)=>header(String(i),icon(i)+p.name)).join("")+'</tr>';
  $("body").innerHTML=rows.map(r=>{
    const cells=r.counts.map((n,i)=>{
      const fraction=n/r.total;
      const heat=Math.sqrt(fraction);
      const title=model.pools[i].name+" · "+n+" / "+r.total+" ("+percent(fraction)+")";
      return '<td title="'+title+'"><span class="heat" style="--heat:'+heat+';color:'+
        (heat>=0.60?"white":n?"#241f3a":"#9e9aa6")+'">'+(n?(state.mode==="count"?n:percent(fraction)):"·")+'</span></td>';
    }).join("");
    const word=escapeHtml(r.word);
    const value=state.mode==="count" ? fmt(r.cards.length) : percent(r.share);
    return '<tr data-word="'+word+'"><th scope="row"><button data-word="'+word+'">'+label(word)+
      ' <span aria-hidden="true">›</span></button></th><td><b>'+score(r.score)+'</b><div class="meter"><i style="width:'+
      (100*r.score)+'%"></i></div></td><td title="'+shareText(r,model)+'">'+value+'</td>'+cells+'</tr>';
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
function showWord(word, source = model) {
  const r=source.words.get(word);
  const combined=source.scope==="all";
  const counts=source.pools.map((p,i)=>{
    const n=r.counts[i];
    const itemCount=combined ? r.cards.filter(c=>c.ids.includes(i)&&c.kind==="item").length : 0;
    return '<button class="poolRow" data-pool="'+i+'" aria-pressed="false" '+(!n?"disabled":"")+'>'+
      '<span>'+icon(i)+p.name+'</span>'+
      (combined ? '<span>'+itemCount+'</span><span>'+(n-itemCount)+'</span>' : "")+'<b>'+n+
      '</b><span>'+percent(n/r.total)+'</span></button>';
  }).join("");
  const headings = combined ? "<span>Items</span><span>Skills</span><span>Total</span>" :
    "<span>"+unitTitle(source)+"</span>";
  showDetails(label(word),score(r.score)+" index",
    '<div class="summary"><b>'+shareText(r,source)+'</b><button class="textbtn" id="visibility">'+
    (hiddenWords.has(word) ? "Show on graph" : "Hide from graph")+'</button></div>'+poolBar(r)+
    '<div class="pools '+(combined ? "combined" : "")+'"><div class="poolRow labels"><span>Pool</span>'+
    headings+'<span>Share</span></div>'+counts+'</div>'+
    '<div class="listHead"><h3 id="listTitle"></h3><button class="textbtn" id="clearPool">All pools</button></div>'+
    '<div id="cardList"></div>');
  $("visibility").onclick = () => {
    dialog.close();
    const fromGraph = chart.contains(document.activeElement);
    setVisible(word,hiddenWords.has(word));
    drawChoices();
    if (fromGraph) filter.querySelector("summary").focus({preventScroll:true});
  };
  function list(id) {
    const cards=r.cards.filter(c=>id===null||c.ids.includes(id)).sort((a,b)=>a.name.localeCompare(b.name));
    $("listTitle").textContent=(id===null?"All "+unit(source):source.pools[id].name)+" ("+cards.length+")";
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

// Square root spacing separates low shares. The scale uses the whole sample
// so hiding keywords never changes the position of the remaining points.
const chart = $("chart");
function shareText(row, source = model) {
  return percent(row.share)+" · "+row.cards.length+" of "+fmt(source.cards.length)+" "+unit(source);
}

function drawGraph() {
  const groups = new Map();
  const visible = model.rows.filter(r => !hiddenWords.has(r.word));
  for (const r of visible.sort((a,b) => b.share - a.share || b.score - a.score)) {
    const key = r.cards.length + "/" + r.score;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  $("selected").textContent = visible.length + "/" + model.rows.length;
  $("sample").textContent = fmt(model.cards.length)+" "+unit(model)+" · "+model.pools.length+" pools";
  $("yTitle").textContent = "Share of "+unit(model);
  if (!visible.length) {
    chart.innerHTML = '<div class="noPoints">No keywords selected. <button class="textbtn" id="restore">Show all</button></div>';
    $("restore").onclick = () => selectWords(allWords);
    return;
  }
  const maxShare = Math.ceil(10 * Math.max(...model.rows.map(r => r.share))) * 10;
  const yPosition = pct => 100 * (1 - Math.sqrt(pct / maxShare));
  const shares = [0,2,5];
  for (let i=10; i<=maxShare; i+=10) shares.push(i);
  const ticks = Array.from({length:11}, (_,i) =>
    '<div class="gridX" style="left:'+10*i+'%"><span>'+i/10+'</span></div>'
  ).join("") + shares.map(n =>
    '<div class="gridY" style="top:'+yPosition(n)+'%"><span>'+n+'%</span></div>'
  ).join("");
  const points = Array.from(groups.values(), rows => {
    const first = rows[0];
    const names = rows.map(r => escapeHtml(label(r.word))).join(", ");
    const index = score(first.score)+" index";
    const size = rows.length > 1 ? 22 : 11 + 13 * Math.sqrt(first.share);
    const style = 'left:'+100*first.score+'%;top:'+yPosition(100*first.share)+'%;--size:'+size+
      'px;--level:'+100*first.score+'%';
    return '<button class="point" data-words="'+rows.map(r => escapeHtml(r.word)).join("|")+'" style="'+style+
      '" aria-label="'+names+', '+index+', '+shareText(first)+'">'+
      '<span class="dot">'+(rows.length > 1 ? rows.length : "")+'</span>'+
      (rows.length === 1 ? '<span class="pointName">'+names+' <small>'+percent(first.share)+'</small></span>' : "")+
      '<span class="tip"><b>'+names+'</b><span>'+index+'</span><span>'+shareText(first)+'</span></span></button>';
  });
  chart.innerHTML = ticks + points.join("");
  placeLabels();
}

// Place labels in descending order of share. Leave a name to the tooltip when
// there is no room, but keep every point at its actual data coordinates.
function placeLabels() {
  const width = chart.clientWidth, height = chart.clientHeight;
  const points = Array.from(chart.querySelectorAll(".point"), el => {
    const name = el.querySelector(".pointName");
    return {el, name, x:el.offsetLeft, y:el.offsetTop, radius:el.offsetWidth/2, w:name?.offsetWidth, h:name?.offsetHeight};
  });
  const boxes = points.map(({x,y,radius:r}) => [x-r, y-r, x+r, y+r]);
  let remaining = Math.max(12, Math.round(width / 49));
  for (const {el,name,x,y,radius,w,h} of points) {
    el.style.setProperty("--tip-offset", Math.max(103-x, Math.min(0,width-x-103))+"px");
    if (!name) continue;
    name.style.visibility = "hidden";
    name.style.left = (x > width/2 ? -w : 0)+"px";
    if (!remaining) continue;
    const gap = radius + 4;
    for (const [dx,dy] of [[-w/2,-gap-h],[-w/2,gap],[gap,-h/2],[-w-gap,-h/2]]) {
      const l=x+dx, t=y+dy, r=l+w, b=t+h;
      if (l < -3 || t < -18 || r > width+5 || b > height+8) continue;
      if (boxes.some(box => l < box[2]+3 && r > box[0]-3 && t < box[3]+3 && b > box[1]-3)) continue;
      boxes.push([l-4,t-2,r+4,b+2]);
      name.style.left = radius+dx+"px";
      name.style.top = radius+dy+"px";
      name.style.visibility = "visible";
      remaining--;
      break;
    }
  }
}
new ResizeObserver(placeLabels).observe(chart);
document.fonts.ready.then(placeLabels);

function openPoint(point, event) {
  const words = point.dataset.words.split("|");
  // A nearby point can cover another mark, especially on small screens.
  // Labels and keyboard activation already identify the intended point.
  if (event.detail && !event.target.closest(".pointName")) {
    const radius = event.pointerType === "touch" ? 20 : point.offsetWidth / 2 + 2;
    for (const other of chart.querySelectorAll(".point")) {
      if (other !== point && Math.hypot(point.offsetLeft-other.offsetLeft,point.offsetTop-other.offsetTop)<radius) {
        words.push(...other.dataset.words.split("|"));
      }
    }
  }
  if (words.length === 1) return showWord(words[0]);
  showDetails("Select a keyword", "Nearby points", words.map(word => {
    const r = model.words.get(word);
    return '<button class="pick" data-word="'+escapeHtml(word)+'"><b>'+escapeHtml(label(word))+
      ' ›</b><span>'+score(r.score)+' index · '+percent(r.share)+' of '+unit(model)+'</span></button>';
  }).join(""));
}

function drawChoices() {
  const rows = model.rows.filter(r => matches(r.word, $("filterSearch").value))
    .sort((a,b) => a.word.localeCompare(b.word));
  $("choices").innerHTML = rows.map(({word}) => {
    const name = escapeHtml(label(word));
    return '<div class="choice"><label class="check"><input type="checkbox" value="'+escapeHtml(word)+'" '+
      (hiddenWords.has(word) ? "" : "checked")+'>'+name+'</label>'+
      '<button class="textbtn" data-only="'+escapeHtml(word)+'" aria-label="Show only '+name+'">Only</button></div>';
  }).join("") || '<p>No keywords found</p>';
}
function selectWords(words) {
  hiddenWords.clear();
  for (const word of allWords) if (!words.has(word)) hiddenWords.add(word);
  drawChoices();
  drawGraph();
}
function setVisible(word, show) {
  if (show) hiddenWords.delete(word);
  else hiddenWords.add(word);
  drawGraph();
}
$("choices").onchange = ({target}) => setVisible(target.value,target.checked);
$("showAll").onclick = () => selectWords(allWords);
$("hideAll").onclick = () => selectWords(new Set());
$("filterSearch").oninput = drawChoices;
const filter = $("filter");
filter.ontoggle = () => {
  if (!filter.open) {
    $("filterSearch").value = "";
    drawChoices();
  }
};
filter.onkeydown = event => {
  if (event.key === "Escape") {
    filter.open = false;
    filter.querySelector("summary").focus();
  }
};
document.addEventListener("click", event => {
  if (!filter.contains(event.target)) filter.open = false;
  const target=event.target.closest("[data-word], [data-words], [data-only], [data-mode], [data-sort]");
  if (!target) return;
  const {word,words,only,mode,sort}=target.dataset;
  if (words) openPoint(target,event);
  if (word) showWord(word, $("body").contains(target) ? tableModel : model);
  if (only) {
    selectWords(new Set([only]));
    filter.open = false;
    filter.querySelector("summary").focus();
  }
  if (mode) {state.mode=mode;buttonGroup("mode",mode);drawTable();}
  if (sort) {
    state.desc=state.sort===sort?!state.desc:sort!=="name";
    state.sort=sort;
    drawTable();
    $("head").querySelector('[data-sort="'+sort+'"]').focus({preventScroll:true});
  }
});

function update() {
  model = analyze(SNAPSHOT,$("skills").checked ? "all" : "item",$("neutral").checked);
  if (+state.sort>=model.pools.length) state.sort="index";
  buttonGroup("mode",state.mode);
  drawGraph();
  drawChoices();
  updateTable();
}
$("skillsOnly").onchange=updateTable;
$("neutral").onchange=update;
$("skills").onchange=update;
$("minimum").onchange=drawTable;
$("search").oninput=drawTable;
$("reset").onclick=()=>{
  $("minimum").checked=false;
  $("search").value="";
  $("neutral").checked=false;
  $("skills").checked=false;
  hiddenWords.clear();
  Object.assign(state,{mode:"count",sort:"index",desc:true});
  update();
};
$("close").onclick=()=>dialog.close();
dialog.addEventListener("click",e=>{if(e.target===dialog) dialog.close();});
$("coverage").innerHTML = date+' snapshot · '+fmt(items)+' of '+fmt(SNAPSHOT.listed.item)+' listed <a href="https://bazaarhub.gg/items">items</a> and '+
  fmt(skills)+' of '+fmt(SNAPSHOT.listed.skill)+' <a href="https://bazaarhub.gg/skills">skills</a>. Merchant packages are excluded. Some records predate the latest patch.';
function revealMethod() {
  if (location.hash === "#method") $("method").open = true;
}
$("methodLink").onclick = () => { $("method").open = true; };
window.addEventListener("hashchange",revealMethod);
revealMethod();
update();
