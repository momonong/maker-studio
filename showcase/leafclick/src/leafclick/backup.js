// LeafClick — orthographic SVG fallback. Dimensions and camera are in millimetres.
const ids = new WeakMap();
let serial = 0;
const n = v => +v.toFixed(3);
const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
function blend(a, b, t) {
  return '#' + [1,3,5].map(i => {
    const c = parseInt(a.slice(i, i+2), 16);
    return Math.round(c + (parseInt(b.slice(i, i+2), 16) - c) * t).toString(16).padStart(2,'0');
  }).join('');
}
const light = (a,t) => blend(a,'#fffefb',t);
const dark = (a,t) => blend(a,'#07121a',t);
const tone = (a,t) => t > 0 ? light(a,t) : dark(a,-t);
const colors = (a,stops) => stops.map(([x,t])=>[x,tone(a,t)]);

export function drawBackup(svg, state, view='angle', press=null) {
  if (!ids.has(svg)) ids.set(svg, 'leafsvg' + ++serial + '-');
  const prefix = ids.get(svg);
  const top = view === 'top', side = view === 'side', low = state.height === 'low';
  const clear = state.finish === 'clear', frosted = state.finish === 'frost';
  const body = hex(state.body,'#8fc7ad'), porcelain = '#f5f2e8';
  const stem = ({brown:'#b27b58',red:'#e86661',blue:'#68a6dc',silent:'#eb9cae'})[state.switch] || '#b27b58';
  const az = (top ? 0 : side ? 11 : 19)*Math.PI/180;
  const el = (top ? 90 : side ? 6.5 : 42)*Math.PI/180;
  const c = Math.cos(az), s = Math.sin(az), b = Math.sin(el), h = Math.cos(el);
  const project = (x,y,z) => [c*x-s*y, (s*x+c*y)*b-z*h];
  const point = (...p) => project(...p).map(n).join(',');
  const defs = [], parts = [];
  const add = el => parts.push(el);
  const url = id => 'url(#'+ prefix + id +')';
  function gradient(stops, attrs='', kind='linearGradient') {
    const key = 'g'+defs.length;
    defs.push('<'+kind+' id="'+prefix+key+'" '+attrs+'>'+stops.map(([x,col,a=1]) =>
      '<stop offset="'+n(x)+'" stop-color="'+col+'" stop-opacity="'+a+'"/>').join('')+'</'+kind+'>');
    return url(key);
  }
  const horizontal = (stops,x0,x1) => gradient(stops,'gradientUnits="userSpaceOnUse" x1="'+n(x0)+'" x2="'+n(x1)+'" y1="0" y2="0"');
  const diag = stops => gradient(stops,'x1="0" y1="0" x2=".87" y2="1"');
  const vertical = stops => gradient(stops,'x1="0" y1="0" x2="0" y2="1"');
  function group(attrs) { add('<g '+attrs+'>'); }
  function end() { add('</g>'); }
  function plane(x,y,z,face='top') {
    const uv = face==='top' ? [c,s*b,-s,c*b] : face==='front' ? [c,s*b,0,h] : [s,-c*b,0,h];
    group('transform="matrix('+uv.concat(project(x,y,z)).map(n).join(' ')+')"');
  }
  function rect(x,y,w,l,r,fill,op=1,stroke='none',sw=0) {
    add(`<rect x="${n(x-w/2)}" y="${n(y-l/2)}" width="${w}" height="${l}" rx="${r}" fill="${fill}" opacity="${op}" stroke="${stroke}" stroke-width="${sw}"/>`);
  }
  function path(d,fill,opacity=1,stroke='none',sw=0) {
    add(`<path d="${d}" fill="${fill}" opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`);
  }
  function blur(r) {
    const id = 'f'+String(r).replace('.','_');
    if (!defs.some(v=>v.startsWith('<filter id="'+prefix+id+'"'))) {
      defs.push(`<filter id="${prefix+id}" x="-70%" y="-120%" width="240%" height="340%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${r}"/></filter>`);
    }
    return url(id);
  }
  // Front silhouette of a horizontal rounded rectangle, between its two tangencies.
  function edge(x,y,z,w,d,r) {
    const out = [], X=w/2-r, Y=d/2-r;
    function arc(cx,cy,a0,a1) {
      const count = Math.max(1,Math.ceil((a0-a1)*8));
      for(let i=0;i<=count;i++) {
        const a = a0+(a1-a0)*i/count;
        out.push(point(x+cx+r*Math.cos(a),y+cy+r*Math.sin(a),z));
      }
    }
    arc(-X,Y,Math.PI-az,Math.PI/2);
    arc(X,Y,Math.PI/2,0);
    arc(X,-Y,0,-az);
    return out;
  }
  function wall(x,y,lower,upper,fill,op=1) {
    if (top) return;
    const d = 'M'+edge(x,y,...lower).concat(edge(x,y,...upper).reverse()).join('L')+'Z';
    path(d,fill,op);
  }
  // A tapered cap also exposes part of the back edge. The projected convex
  // hull of consecutive rings includes that edge at shallow camera angles.
  function loft(x,y,lower,upper,fill) {
    if (top) return;
    const cloud = [];
    for (const [z,w,d,r] of [lower,upper]) {
      for(const dx of [-1,1]) for (const dy of [-1,1]) {
        for(let j=0;j<=12;j++) {
          const a = j*Math.PI/24;
          cloud.push(project(x+dx*(w/2-r+r*Math.cos(a)),y+dy*(d/2-r+r*Math.sin(a)),z));
        }
      }
    }
    cloud.sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
    function arc(points) {
      const line = [];
      for (const p of points) {
        while (line.length>1) {
          const [u,v] = line[line.length-2], [j,k] = line[line.length-1];
          if ((j-u)*(p[1]-v) > (k-v)*(p[0]-u)) break;
          line.pop();
        }
        line.push(p);
      }
      return line.slice(1);
    }
    const points = arc(cloud).concat(arc(cloud.reverse()));
    path('M'+points.map(p=>p.map(n).join(',')).join('L')+'Z',fill);
  }
  function block(x,y,z0,z1,w,d,r,fill,op=1) {
    wall(x,y,[z0,w,d,r],[z1,w,d,r],fill,op);
  }
  function deck(x,y,z,w,d,r,fill,op=1,line='none',sw=0) {
    plane(x,y,z);rect(0,0,w,d,r,fill,op,line,sw);end();
  }
  function shadow(x,y,z,w,d,r,softness,op,col='#17221e') {
    group('filter="'+blur(softness)+'"');
    deck(x,y,z,w,d,r,col,op);end();
  }

  const bottom = ((29-6.8)*s+(17-6.8)*c+6.8)*b;
  const upper = Math.max(bottom+14*h, ((18-3)*s+(8-3)*c+3)*b+(low?22:27)*h);
  const half = 22.2*c+10.2*s+6.8;
  svg.setAttribute('viewBox',[-half-6,-upper-4,2*half+12,upper+bottom+10].map(n).join(' '));
  svg.setAttribute('preserveAspectRatio','xMidYMid meet');

  // A deterministic, fine molded-plastic grain. No external texture is used.
  const grain = url('grain');
  let seed = 31337;
  const random = () => (seed=seed*16807%2147483647)/2147483647;
  defs.push('<pattern id="'+prefix+'grain" patternUnits="userSpaceOnUse" width="3.2" height="3.2">'+
    ['#111','#fff'].map(color=>{
      let dots = '';
      for(let j=0;j<75;j++) dots += 'M'+n(random()*3.2)+','+n(random()*3.2)+'l.045 .025';
      return '<path fill="none" stroke="'+color+'" stroke-width=".078" stroke-linecap="round" d="'+dots+'"/>';
    }).join('')+'</pattern>');

  const rim = diag(colors(body,[[0,.9],[.25,.27],[.48,-.18],[.61,.8],[.84,.14],[1,-.35]]));
  const depth = diag(colors(body,[[0,-.15],[.36,-.38],[.8,-.5],[1,-.66]]));
  const shine = gradient([[0,'#fff',.24],[.07,'#fff',.02],[.45,'#fff',.05],[.67,'#fff',.28],[.79,'#fff',0],[1,'#fff',.05]],'x1="0" x2="1" y1="0" y2=".35"');
  const metal = gradient([[0,'#514e45'],[.13,'#e1dcd0'],[.26,'#fffcf1'],[.42,'#b2b0a4'],[.7,'#73756e'],[.91,'#e9e3ce'],[1,'#6a6c63']]);
  const glass = horizontal(colors(body,[[0,-.38],[.009,.62],[.022,.12],[.04,.76],[.056,.01],[.12,-.16],[.29,.02],[.49,-.07],[.73,-.28],[.78,-.21],[.805,.55],[.825,-.06],[.846,-.5],[.87,-.16],[.93,-.39],[.97,-.27],[.99,.28],[1,-.52]]),-half,half);
  const satin = horizontal(colors(body,[[0,.12],[.05,.27],[.135,-.065],[.59,-.2],[.79,-.22],[.818,-.1],[.846,-.35],[.91,-.32],[1,-.42]]),-half,half);

  shadow(2.7,1,0,58,34,7,2.15,.145);
  shadow(.6,.8,0,57.1,33.6,6.8,1.05,.22);
  shadow(.3,.25,0,54.6,32,6.4,.46,.26);
  // Bottom rail, recessed circuit board and four polished spacers.
  deck(0,0,.15,56.8,32.8,6.2,depth);
  wall(0,0,[.15,56.8,32.8,6.2],[.8,58,34,6.8],clear ? glass : satin);
  block(0,0,.8,1.9,58,34,6.8,clear ? glass : satin);
  deck(0,0,1.9,58,34,6.8,rim);
  if (!top && (clear || frosted)) {
    const pcb = blend(dark(body,.6),'#132f2b',.24);
    block(0,0,1.8,12.3,58,34,6.8,dark(body,.29),.56);
    block(0,0,2,11.8,54.4,30.4,5.3,depth);
    block(0,0,3.05,10.85,52.8,30.6,4.4,pcb);
    plane(0,15.38,7,'front');
    rect(0,-2.99,42,.18,0,light(body,.3),.45);
    rect(0,2.9,42,.25,0,light(body,.6),.23);
    for(const x of [-16,-13.25,12.4,15.5]) {
      rect(x,.3,2.35,2.4,.28,dark(body,.85));
      for(const y of [-1,1.6]) rect(x,y,1.8,.5,.07,metal);
    }
    for(const x of [-10,-8.8,-7.6,7.5,8.75,10,18.7]) {
      rect(x,-1.6,.56,1,.06,'#e7c385',.9);
      rect(x,.2,.54,1.15,.06,metal,.9);
      rect(x,1.5,.16,1.52,0,light(body,.4),.55);
    }
    end();
    plane(27.25,0,7,'right');
    rect(0,0,19,7.4,.7,dark(pcb,.58));
    for (const x of [-8.4,-7,6.4,8]) rect(x,.35,.73,3,.14,metal,.86);
    end();
    for(const x of [-22.1,22.1]) for(const y of [-11.3,11.3]) {
      block(x,y,1.9,12.3,3.45,3.45,1.72,metal);
      if(y>0) for(let i=0;i<4;i++) {
        block(x,y,3.68+i*.56,3.82+i*.56,3.6,3.6,1.8,dark(body,.67),.48);
        block(x,y,3.82+i*.56,3.94+i*.56,3.6,3.6,1.8,'#fff',.77);
      }
      for(const z of [2.1,10.8]) block(x,y,z,z+1.1,4.5,4.5,2.25,metal);
    }
  }
  // A colored shell overlays the components. The solid option omits them entirely.
  if (!top) {
    block(0,0,1.85,12.1,58,34,6.8,clear ? glass : satin,clear ? .36 : frosted ? .88 : 1);
    if(clear) {
      const gleam = horizontal([[0,'#fff',0],[.028,'#fff',.48],[.034,'#fff',.18],[.041,'#fff',.05],[.089,'#fff',0],[.16,'#fff',.12],[.195,'#fff',0],[.66,'#fff',0],[.802,'#fff',.06],[.81,'#fff',.48],[.826,'#fff',0],[.91,'#fff',0],[.96,'#fff',.16],[.99,'#fff',0]],-half,half);
      block(0,0,1.4,12.65,58,34,6.8,gleam);
      block(0,0,2.1,11.85,58,34,6.8,shine,.37);
      block(0,0,2.15,2.4,58,34,6.8,'#fff',.45);
      block(0,0,10.8,11.83,58,34,6.8,dark(body,.61),.26);
      block(0,0,2.5,4.2,58,34,6.8,glass,.24);
    }
    block(0,0,11.88,12.15,58,34,6.8,dark(body,.62),.8);
    block(0,0,12.15,13.12,58,34,6.8,clear ? glass : satin);
    loft(0,0,[13.12,58,34,6.8],[14,56.7,32.7,6.15],rim);
    // USB-C on the right, slide switch on the front.
    plane(29,0,7,'right');
    rect(0,0,11.05,5.1,2.47,dark(body,.72),1,light(body,.6),.16);
    rect(0,0,9.83,4.03,2,vertical([[0,'#656764'],[.32,'#fffdee'],[.7,'#c9bda8'],[1,'#fffffc']]));
    rect(0,0,9.14,3.32,1.64,'#0c0e13');
    rect(0,.03,6.65,.78,.36,'#555450');
    rect(0,.26,6.1,.18,.06,'#c9bba4');
    end();
    plane(0,17,7,'front');
    rect(0,0,10.6,5.5,2.02,dark(body,.5),1,light(body,.5),.13);
    rect(0,0,9.7,4.75,1.72,dark(body,.83),1,dark(body,.62),.12);
    rect(1.48,-.04,6.7,3.93,1.28,dark(body,.4));
    end();
    plane(1.48,17.72,7.22,'front');
    rect(0,0,6.38,3.48,1,vertical(colors(body,[[0,.51],[.13,.25],[.8,-.17],[1,-.38]])),1,dark(body,.35),.1);
    for(const x of [-.89,0,.89]) rect(x,0,.6,2.78,.26,gradient(colors(body,[[0,.48],[.38,.18],[1,-.41]])));
    end();
  }

  const insert = clear ? light(body,.23) : frosted ? light(body,.14) : body;
  deck(0,0,14,56.7,32.7,6.15,clear ? glass : rim,1,light(body,.63),.12);
  deck(0,0,14,55.75,31.75,5.68,depth,1,rim,.18);
  deck(0,0,14,54.8,30.8,5.2,diag(colors(insert,[[0,.23],[.44,.055],[1,-.17]])),1,light(insert,.58),.18);
  deck(0,0,14,54.7,30.7,5.2,shine,.42);
  deck(0,0,14,54.7,30.7,5.2,grain,.06);
  // Recesses, switch housings and soft occlusion under each cap.
  const housing = gradient([[0,'#393a38'],[.04,'#d7d0bf'],[.115,'#797766'],[.18,'#4b4b42'],[.48,'#5f5a51'],[.65,'#d8d0c2'],[.72,'#403f3d'],[.8,'#a6a397'],[.97,'#4f4942'],[1,'#a09b8c']]);
  const seat = low ? 17.1 : 19.42;
  const keyState = [
    {name:'left', x:-10, color:hex(state.left,porcelain)},
    {name:'right',x: 10, color:hex(state.right,porcelain)}
  ];
  for (const key of keyState) {
    const x = key.x;
    key.depressed = press===key.name;
    key.z = seat - (key.depressed ? (low ? 1.95 : 3.42) : 0);
    shadow(x+.7,.8,14.1,19.2,19.2,2.6,1,.31);
    deck(x,0,14.1,18.55,18.55,2.1,dark(body,.46),1,light(insert,.45),.16);
    deck(x,.34,14.1,17.92,17.65,1.85,dark(body,.85));
    shadow(x+.6,.3,14.24,17.9,17.9,2.05,.58,.45);
    block(x,0,14.3,key.z,15.9,15.9,1.35,housing);
    if (!top) {
      const rise = key.z-14.22;
      plane(x,7.96,key.z,'front');
      rect(0,rise*.5,13.55,rise,.32,dark(stem,.24),.67);
      rect(0,rise*.58,5.3,rise*.84,.2,gradient(colors(stem,[[0,-.4],[.17,.04],[.58,.11],[1,-.29]])),.93);
      for(const u of [-6.56,-4.55,4.55,6.56]) {
        rect(u,.5*rise,.96,rise,.11,metal,.74);
        rect(u-.38,.5*rise,.11,rise*.93,.03,'#fff',.58);
      }
      rect(0,rise*.7,14.4,.26,.1,'#fffae8',.55);
      rect(0,rise*.88,11,.26,.1,'#161515',.55);
      rect(0,.21*rise,14.3,.42*rise,.04,'#1f1918',.42);
      end();
      block(x,0,14.35,key.z,15.95,15.95,1.35,shine,.95);
      block(x,0,14.3,14.6,16,16,1.35,housing);
    }
  }

  function keycap({name,x,z,color,depressed}) {
    const keyHeight = low ? 3.75 : 7.3;
    const fillet = low ? 1.04 : 1.37;
    const width = low ? 16.05 : 15.15;
    const radius = low ? 2.64 : 2.91;
    const t = z+keyHeight;
    const e = (9.2-2.6)*(c+s)+2.6;
    const keyGradient = stops => horizontal(colors(color,stops),x*c-e,x*c+e);
    const shade = keyGradient([[0,-.06],[.032,.26],[.084,.14],[.16,-.08],[.28,-.16],[.59,-.2],[.69,-.23],[.758,-.31],[.825,-.25],[.936,-.16],[1,-.34]]);
    const floor = keyGradient([[0,-.35],[.08,-.24],[.61,-.41],[.87,-.55],[1,-.43]]);
    const lid = diag(colors(color,[[0,.37],[.18,.2],[.57,.04],[.86,-.045],[1,-.11]]));
    const bevel = diag(colors(color,[[0,.81],[.22,.48],[.63,.15],[.88,-.16],[1,-.27]]));
    const sideHighlight = gradient([[0,'#fff',.16],[.3,'#fff',.03],[.55,'#fff',0],[.89,'#06121a',.04],[1,'#06121a',.16]],'x2="0" y2="1"');
    group('data-key="'+name+'" style="cursor:pointer"');
    if (!top) {
      deck(x,0,z,18.05,18.05,2.48,floor);
      const bottom = [z,18.04,18.04,2.49];
      const base = [z+.48,18.44,18.44,2.75];
      const edgeWidth = width+2*fillet*.82;
      const shoulder = [t-fillet,edgeWidth,edgeWidth,radius+fillet*.6];
      loft(x,0,bottom,base,floor);
      loft(x,0,base,shoulder,shade);
      wall(x,0,base,shoulder,sideHighlight);
      // Successive rounded bevels keep the light continuous around the corners.
      let last = shoulder;
      for (let i=1;i<=9;i++) {
        const a=i*Math.PI/18;
        const r = Math.cos(a);
        const w = width+2*fillet*.82*r;
        const edgeTip = [t-fillet*(1-Math.sin(a)),w,w,radius+fillet*.6*r];
        const l = Math.sin(a)**2;
        const paint = keyGradient([[0,.5],[.08,.3+.22*l],[.2,-.1+.45*l],[.5,-.19+.33*l],[.69,-.23+.23*l],[.76,-.31+.25*l],[.84,-.25+.18*l],[1,-.26+.21*l]]);
        loft(x,0,last,edgeTip,paint);
        last = edgeTip;
      }
    } else {
      deck(x,0,z,18.45,18.45,2.75,floor);
      deck(x,0,z,18.3,18.3,2.7,diag(colors(color,[[0,.54],[.55,-.06],[1,-.25]])));
      deck(x,0,t-.1,width+1.35,width+1.35,radius+.8,bevel);
    }
    plane(x,0,t);
    rect(0,0,width,width,radius,lid,1,bevel,.12);
    const dish = gradient([[0,dark(color,.21),.24],[.69,dark(color,.13),.1],[1,light(color,.45),.11]],'cx=".39" cy=".35" r=".59"','radialGradient');
    rect(0,0,width-.13,width-.13,radius-.08,dish);
    rect(0,0,width-.13,width-.13,radius-.08,grain,.087);
    rect(0,0,width-.2,width-.2,radius-.12,'none',.7,diag([[0,'#fff',.87],[.48,'#fff',.07],[.84,'#fff',0],[1,'#fff',.4]]),.106);
    // A shallow deboss with an illuminated lower lip.
    const sign = x<0 ? -1 : 1;
    const arrow = (dx,dy) => 'M'+n(dx-1.06*sign)+','+n(dy-2.14)+'L'+n(dx+1.06*sign)+','+n(dy)+'L'+n(dx-1.06*sign)+','+n(dy+2.14);
    path(arrow(.04,.15),'none',.75,light(color,.85),.52);
    path(arrow(0,-.055),'none',.95,dark(color,.47),.48);
    path(arrow(0,.033),'none',.95,blend(dark(color,.25),light(color,.2),.29),.31);
    if (depressed) rect(0,0,width,width,radius,dark(color,.5),.065);
    end();end();
  }
  for(const key of keyState) keycap(key);
  svg.innerHTML = '<defs>'+defs.join('')+'</defs>'+parts.join('');
}
