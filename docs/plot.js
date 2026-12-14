"use strict";

// Store pan offsets in units of the plot width and height. Zoom changes the
// distance between points, leaving bubble areas and type sizes comparable.
function createPlot(chart) {
  const zoomIn = document.getElementById("zoomIn");
  const zoomOut = document.getElementById("zoomOut");
  const reset = document.getElementById("resetView");
  const level = document.getElementById("zoomLevel");
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const maxZoom = 16;
  let zoom = 1, left = 0, top = 0;
  let points = [], maxShare, width, height;

  function setData(ceiling, resetView) {
    maxShare = ceiling;
    points = Array.from(chart.querySelectorAll(".point"), el => ({
      el, name:el.querySelector(".pointName"),
      u:Number(el.dataset.score),
      v:1 - Math.sqrt(Number(el.dataset.share) / maxShare)
    }));
    if (resetView) {
      zoom = 1;
      left = top = 0;
    }
    measure();
  }

  function measure() {
    width = chart.clientWidth;
    height = chart.clientHeight;
    // Measure once per resize or data change, outside the gesture handlers.
    for (const p of points) p.el.hidden = false;
    for (const p of points) {
      p.radius = p.el.getBoundingClientRect().width / 2;
      p.w = p.name.offsetWidth;
      p.h = p.name.offsetHeight;
    }
    render();
  }

  function tickStep(target) {
    const unit = 10 ** Math.floor(Math.log10(target));
    return unit * [1,2,5,10].find(n => n * unit >= target);
  }

  function drawGrid() {
    const ticks = [];
    const stepX = tickStep(1 / (zoom * clamp(width / 48,4,10)));
    const first = Math.ceil(left / zoom / stepX - 1e-8);
    for (let i=first; i*stepX <= (left+1)/zoom + 1e-8; i++) {
      const n = i * stepX;
      ticks.push('<div class="gridX" style="left:'+100*(n*zoom-left)+'%"><span>'+Number(n.toFixed(4))+'</span></div>');
    }
    // Invert the square root axis to pick ticks in actual percentage units.
    const low = maxShare * 100 * (1-(top+1)/zoom)**2;
    const high = maxShare * 100 * (1-top/zoom)**2;
    const stepY = tickStep((high-low) / 7);
    const shares = [];
    for (let i=Math.ceil(low/stepY-1e-8); i*stepY <= high+1e-8; i++) {
      if (!i) shares.push(0, stepY/5, stepY/2);
      else shares.push(i * stepY);
    }
    let last = Infinity;
    for (const n of shares) {
      const y = (1-Math.sqrt(n/(100*maxShare)))*zoom-top;
      if (last-y*height < 27) continue;
      ticks.push('<div class="gridY" style="top:'+100*y+'%"><span>'+Number(n.toFixed(3))+'%</span></div>');
      last = y * height;
    }
    document.getElementById("grid").innerHTML = ticks.join("");
  }

  function render() {
    zoomOut.disabled = reset.disabled = zoom === 1;
    zoomIn.disabled = !points.length || zoom === maxZoom;
    level.textContent = Number(zoom.toFixed(2))+"×";
    chart.classList.toggle("zoomed", zoom > 1);
    if (!points.length || !width || !height) {
      chart.classList.remove("outside");
      return;
    }
    drawGrid();
    const visible = [];
    for (const p of points) {
      p.x = (p.u * zoom - left) * width;
      p.y = (p.v * zoom - top) * height;
      const outside = p.x < 0 || p.x > width || p.y < 0 || p.y > height;
      if (outside && p.el === document.activeElement) chart.focus({preventScroll:true});
      p.el.hidden = outside;
      if (outside) continue;
      p.el.style.left = p.x+"px";
      p.el.style.top = p.y+"px";
      p.el.style.setProperty("--tip-offset",clamp(0,103-p.x,width-p.x-103)+"px");
      visible.push(p);
    }
    chart.classList.toggle("outside", !visible.length);
    placeLabels(visible);
  }

  function placeLabels(visible) {
    // Reserve space for all bubbles first. As the view opens up, give more
    // names a turn, trying alternate positions before leaving one to hover.
    const boxes = visible.map(({x,y,radius:r}) => [x-r,y-r,x+r,y+r]);
    let remaining = Math.ceil(Math.max(8,width/62)*zoom**1.5);
    for (const {name,x,y,radius,w,h} of visible) {
      name.style.visibility = "hidden";
      name.style.left = (x > width/2 ? -w : 0)+"px";
      if (!remaining) continue;
      const gap = radius + 5;
      const offsets = [[-w/2,-gap-h],[gap,-h/2],[-w-gap,-h/2],[-w/2,gap]];
      if (zoom > 1) {
        const d = gap / Math.SQRT2;
        offsets.push([d,-d-h],[-d-w,-d-h],[d,d],[-d-w,d]);
      }
      for (const [dx,dy] of offsets) {
        const l=x+dx, t=y+dy, r=l+w, b=t+h;
        if (l < -3 || t < -12 || r > width+4 || b > height+6) continue;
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

  // Map the old pointer location to the new one, including a moving pinch
  // midpoint. Constrain the resulting window to the original axes.
  function move(scale, from, to = from) {
    if (!points.length) return;
    const next = clamp(zoom * scale,1,maxZoom);
    left = clamp((left+from.x)*next/zoom-to.x,0,next-1);
    top = clamp((top+from.y)*next/zoom-to.y,0,next-1);
    zoom = next;
    render();
  }
  const center = {x:0.5,y:0.5};
  function step(factor) {
    const focused = points.find(p => p.el === document.activeElement);
    if (focused) return move(factor, {x:focused.x/width, y:focused.y/height});
    // Start near the median keyword. If a button zoom would leave the
    // plot empty, keep the closest visible keyword in view.
    if (zoom === 1 && factor > 1 && points.length) {
      const median = key => points.map(p => p[key]).sort((a,b) => a-b)[Math.floor(points.length/2)];
      return move(factor,{x:median("u"),y:median("v")},center);
    }
    if (factor > 1 && zoom < maxZoom) {
      const distance = p => Math.max(Math.abs(p.x/width-0.5), Math.abs(p.y/height-0.5));
      const closest = points.filter(p => !p.el.hidden).sort((a,b) => distance(a)-distance(b))[0];
      if (closest && distance(closest) * factor > 0.5) {
        return move(factor,{x:closest.x/width,y:closest.y/height});
      }
    }
    move(factor,center);
  }
  zoomIn.onclick = () => step(1.5);
  zoomOut.onclick = () => step(1/1.5);
  reset.onclick = () => move(0,center);
  chart.onkeydown = event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    switch (event.key) {
      case "+": case "=": step(1.5); break;
      case "-": step(1/1.5); break;
      case "0": case "Home": reset.onclick(); break;
      case "ArrowRight": move(1,{x:0.12,y:0},{x:0,y:0}); break;
      case "ArrowLeft": move(1,{x:-0.12,y:0},{x:0,y:0}); break;
      case "ArrowDown": move(1,{x:0,y:0.12},{x:0,y:0}); break;
      case "ArrowUp": move(1,{x:0,y:-0.12},{x:0,y:0}); break;
      default: return;
    }
    event.preventDefault();
  };

  function position(event) {
    const bounds = chart.getBoundingClientRect();
    return {x:(event.clientX-bounds.left)/width, y:(event.clientY-bounds.top)/height};
  }
  chart.addEventListener("wheel", event => {
    if (!points.length || (!event.ctrlKey && zoom === 1 && event.deltaY >= 0)) return;
    event.preventDefault();
    const pixels = event.deltaY * (event.deltaMode ? 16 : 1);
    move(Math.exp(clamp(-pixels * (event.ctrlKey ? 0.01 : 0.003),-0.6,0.6)),position(event));
  }, {passive:false});

  const pointers = new Map();
  let dragged = false;
  // Stop native fling handling from swallowing the next tap after a pan.
  // A single finger can still scroll the page when the entire plot is visible.
  chart.addEventListener("touchmove", e => {
    if (e.cancelable && (e.touches.length > 1 || zoom > 1)) e.preventDefault();
  }, {passive:false});
  function gesture() {
    const [a,b] = pointers.values();
    if (!b) return {...a,distance:0};
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,
      distance:Math.hypot((b.x-a.x)*width,(b.y-a.y)*height)};
  }
  chart.onpointerdown = e => {
    if (!points.length || e.button !== 0 || pointers.size >= 2) return;
    if (!pointers.size) dragged = false;
    pointers.set(e.pointerId, position(e));
    if (pointers.size === 2) dragged = true;
    e.target.setPointerCapture(e.pointerId);
  };
  chart.onpointermove = e => {
    if (!pointers.has(e.pointerId)) return;
    const before = gesture(), here = position(e);
    if (!dragged && Math.hypot((here.x-before.x)*width,(here.y-before.y)*height) < 4) return;
    dragged = true;
    chart.classList.add("dragging");
    pointers.set(e.pointerId,here);
    const after = gesture();
    move(before.distance ? after.distance/before.distance : 1,before,after);
  };
  chart.onlostpointercapture = chart.onpointercancel = chart.onpointerup = e => {
    pointers.delete(e.pointerId);
    if (!pointers.size) chart.classList.remove("dragging");
  };
  chart.addEventListener("click", e => {
    if (dragged && e.detail) e.stopPropagation();
  },true);
  new ResizeObserver(measure).observe(chart);
  document.fonts.ready.then(measure);
  return {setData};
}
