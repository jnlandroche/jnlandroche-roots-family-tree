'use strict';
const STILL=location.hash.includes('still');if(STILL)document.documentElement.classList.add('still');
let M=null,GEO=null,CUR=[];
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const NS='http://www.w3.org/2000/svg';
function el(t,a,p){const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e}
const color=id=>{const l=M.lineById[id];return l?l.color:'#c9a45c'};
const _h=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16));
const _L=h=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};const [r,g,b]=_h(h);return .2126*f(r)+.7152*f(g)+.0722*f(b)};
const _cr=(a,b)=>{const x=_L(a),y=_L(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const _mix=(a,b,t)=>'#'+_h(a).map((v,i)=>Math.round(v+(_h(b)[i]-v)*t).toString(16).padStart(2,'0')).join('');
const _CV={};
/* WCAG AA colour trio per line: c = graphics (>=3:1 on navy), cd = fill behind cream text (>=4.7:1), cl = tint for text on dark cards (>=4.8:1) */
function cvOf(line){if(_CV[line])return _CV[line];const c=color(line);let cd=c,cl=c,tx='#fbf6ea';if(line==='core'){tx='#10161f'}else{for(let t=0;t<=1&&_cr(cd,'#fbf6ea')<4.7;t+=.03)cd=_mix(c,'#0c111b',t)}for(let t=0;t<=1&&_cr(cl,'#222d40')<4.8;t+=.03)cl=_mix(c,'#fbf6ea',t);return _CV[line]={c,cd,cl,tx}}
const colorD=l=>cvOf(l).cd,txOf=l=>cvOf(l).tx;
const cv=l=>{const o=cvOf(l);return '--c:'+o.c+';--cd:'+o.cd+';--cl:'+o.cl+';--tx:'+o.tx};
const photoList=n=>(n.photos||[]).filter(p=>p&&p.src);
const thumb=n=>{const photos=photoList(n);return photos.find(p=>p.portrait)||photos[0]||null};
const portrait=thumb;
const best=thumb;
function initials(n){const w=(n.short||n.name).replace(/\(.*?\)|"[^"]*"/g,' ').replace(/[^A-Za-zÀ-ÿ ]/g,'').split(' ').filter(Boolean);return ((w[0]||'?')[0]+(w.length>1?w[w.length-1][0]:'')).toUpperCase()}
const avStyle=(n,c)=>{const p=thumb(n);return (c?'--c:'+c:cv(n.line))+(p?';background-image:url('+esc(p.src)+')':'')};
const avHTML=(n,tag='i')=>{const p=thumb(n);return '<'+tag+' style="'+avStyle(n)+'">'+(p?'':esc(initials(n)))+'</'+tag+'>'};
const sids=s=>(String(s||'').match(/S\d+/g)||[]);
const LINEC={core:'#c9a45c',Landroche:'#6f86a6',Young:'#6f8f6a',Tanguay:'#8a6d8c',Bottomley:'#a35d55',Sadler:'#9a6b5e',Newell:'#5f8c8a',Schoen:'#b39150'};
async function boot(){M=window.ROOTS_MODEL;if(!M||!M.people)return;
 M.lineById={};(M.lines||[]).forEach(l=>{l.color=LINEC[l.id]||l.color||'#c9a45c';M.lineById[l.id]=l});
 M.P=M.people;Object.values(M.P).forEach(n=>{if(!n.line)n.line='core';n.short=String(n.short||n.name||'');n.name=String(n.name||n.short||'');n.relation=String(n.relation||'');n.years=n.years||'';});
 FOCUS=(M.meta&&M.meta.focus)||Object.keys(M.P)[0];if(!M.P[FOCUS])FOCUS=Object.keys(M.P)[0];
 SEL=FOCUS;OPEN=new Set([FOCUS]);GROW[FOCUS]=1;
 header();buildTree();v4init();revealStart();router();if(!boot.wired){boot.wired=1;addEventListener('hashchange',router);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#lb').classList.contains('open'))closeProfile()})}lbInit();intro()}
/* ---------- header / nav ---------- */
const ICON={"numbers": "<svg viewBox=\"0 0 24 24\" width=\"17\" height=\"17\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 20V10M10 20V4M16 20v-7M22 20H2\"/></svg>","tree": "<svg viewBox=\"0 0 24 24\" width=\"17\" height=\"17\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\"><circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 9V4M9.5 13.5 5 17M14.5 13.5 19 17\"/><circle cx=\"12\" cy=\"3\" r=\"1.6\"/><circle cx=\"4\" cy=\"18\" r=\"1.6\"/><circle cx=\"20\" cy=\"18\" r=\"1.6\"/></svg>", "timeline": "<svg viewBox=\"0 0 24 24\" width=\"17\" height=\"17\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\"><path d=\"M3 6h10M3 12h16M3 18h7\"/></svg>", "places": "<svg viewBox=\"0 0 24 24\" width=\"17\" height=\"17\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\"><path d=\"M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z\"/><circle cx=\"12\" cy=\"9\" r=\"2.5\"/></svg>", "people": "<svg viewBox=\"0 0 24 24\" width=\"17\" height=\"17\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\"><circle cx=\"9\" cy=\"8\" r=\"3.2\"/><path d=\"M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6\"/><circle cx=\"17\" cy=\"9\" r=\"2.4\"/><path d=\"M16 14c3 0 5 2 5 5\"/></svg>", "walls": "<svg viewBox=\"0 0 24 24\" width=\"17\" height=\"17\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M3 10h18M3 15h18M9 4v6M15 10v5M9 15v5\"/></svg>", "ask": "<svg viewBox=\"0 0 24 24\" width=\"17\" height=\"17\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\"><path d=\"M5 16.5 3 21l4.8-1.6A8.5 8.5 0 1 0 5 16.5z\"/></svg>", "more": "<svg viewBox=\"0 0 24 24\" width=\"17\" height=\"17\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\"><circle cx=\"6\" cy=\"12\" r=\"1.4\"/><circle cx=\"12\" cy=\"12\" r=\"1.4\"/><circle cx=\"18\" cy=\"12\" r=\"1.4\"/></svg>"};
const VIEWS=[['tree','Tree'],['timeline','Timeline'],['places','Places'],['people','People'],['walls','Brick walls'],['numbers','Numbers'],['ask','Ask'],['more','More']].map(v=>[v[0],v[1],ICON[v[0]]]);
function header(){const s=M.meta.stats;const pct=M.numbers&&M.numbers.completion&&typeof M.numbers.completion.overall==='number'?M.numbers.completion.overall:null;const bits=[];if(pct!=null)bits.push([pct+'%','complete']);[[s.generations,'generations'],[s.ancestors,'ancestors'],[s.relatives,'siblings'],[s.confirmed,'confirmed facts']].forEach(pair=>bits.push(pair));$('#stats').innerHTML=bits.map(([v,k])=>'<div class="stat"><b>'+v+'</b><span>'+k+'</span></div>').join('');
 const t=VIEWS.map(([id,l,ic])=>'<a href="#/'+id+'" data-v="'+id+'"><span>'+ic+'</span>'+l+'</a>').join('');$('#tabs').innerHTML=t;$('#bottombar').innerHTML=VIEWS.map(([id,l,ic])=>'<a href="#/'+id+'" data-v="'+id+'"><span>'+ic+'</span>'+(id==='walls'?'Walls':l)+'</a>').join('')}
let VIEW='tree';
function router(){const h=location.hash.replace(/^#\/?/,'').replace(/[&?]?still/,'');const parts=h.split(/[?&]/)[0].split('/');let v=parts[0]||'tree';
 if(v==='p'){openProfile(parts[1]);if(!document.querySelector('.view.on'))show('tree');return}
 closeProfile(true);if(!VIEWS.some(x=>x[0]===v))v='tree';show(v)}
function show(v){VIEW=v;document.querySelectorAll('.view').forEach(x=>x.classList.toggle('on',x.id==='v-'+v));document.querySelectorAll('[data-v]').forEach(a=>a.classList.toggle('on',a.dataset.v===v));
 $('#crumbs').style.display=v==='tree'?'flex':'none';
 if(v==='timeline')timeline();if(v==='places')places();if(v==='people')peopleView();if(v==='walls')wallsView();if(v==='numbers')numbersView();if(v==='ask'&&window.rootsFillExtra)window.rootsFillExtra('ask');if(v==='more'&&window.rootsFillExtra)window.rootsFillExtra('more');if(v==='tree')TREE.req()}
function go(id){location.hash='#/p/'+id}
/* ---------- camera ---------- */
function Camera(vp,svg,render,opts){const C={x:0,y:0,z:1,render,anim:0};const W=()=>vp.clientWidth,H=()=>vp.clientHeight;let raf=0,wz=null,wrun=false;
 C.req=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;svg.setAttribute('viewBox',[C.x-W()/2/C.z,C.y-H()/2/C.z,W()/C.z,H()/C.z].join(' '));render(C)})};
 C.zoomAt=(sx,sy,f)=>{const r=vp.getBoundingClientRect();const mx=C.x+(sx-r.left-W()/2)/C.z,my=C.y+(sy-r.top-H()/2)/C.z;const nz=Math.min(Math.max(C.z*f,opts.min),opts.max);C.x=mx-(sx-r.left-W()/2)/nz;C.y=my-(sy-r.top-H()/2)/nz;C.z=nz;C.req()};
 /* v6: one animation slot - stop() cancels fly, wheel-ease and drag inertia */
 C.stop=()=>{cancelAnimationFrame(C.anim);C.anim=0;wz=null;wrun=false};
 C.fly=(x,y,z,ms=900)=>{C.stop();if(STILL){C.x=x;C.y=y;C.z=z;C.req();return}const s={x:C.x,y:C.y,z:C.z},t0=performance.now();const e=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  const step=now=>{const t=Math.min(1,(now-t0)/ms),k=e(t);C.x=s.x+(x-s.x)*k;C.y=s.y+(y-s.y)*k;C.z=Math.exp(Math.log(s.z)+(Math.log(z)-Math.log(s.z))*k);C.req();if(t<1)C.anim=requestAnimationFrame(step)};C.anim=requestAnimationFrame(step)};
 /* zoom to a new scale keeping the point under (sx,sy) fixed, eased */
 C.zoomTo=(sx,sy,nz,ms)=>{nz=Math.min(Math.max(nz,opts.min),opts.max);const r=vp.getBoundingClientRect();const mx=C.x+(sx-r.left-W()/2)/C.z,my=C.y+(sy-r.top-H()/2)/C.z;C.fly(mx-(sx-r.left-W()/2)/nz,my-(sy-r.top-H()/2)/nz,nz,ms||(CALM?1:440))};
 /* smooth wheel / trackpad zoom */
 let wsx=0,wsy=0,wl=0;const wstep=now=>{if(wz==null){wrun=false;return}const dt=Math.min(50,now-wl);wl=now;const k=1-Math.exp(-dt/75);
  if(Math.abs(Math.log(wz/C.z))<.003){C.zoomAt(wsx,wsy,wz/C.z);wz=null;wrun=false;return}C.zoomAt(wsx,wsy,Math.pow(wz/C.z,k));C.anim=requestAnimationFrame(wstep)};
 vp.addEventListener('wheel',e=>{e.preventDefault();const dy=e.deltaY*(e.deltaMode===1?33:1);const f=Math.exp(-dy*.0017*(e.ctrlKey?2.2:1));
  if(CALM){C.stop();C.zoomAt(e.clientX,e.clientY,f);return}
  wz=Math.min(Math.max((wz||C.z)*f,opts.min),opts.max);wsx=e.clientX;wsy=e.clientY;if(!wrun){cancelAnimationFrame(C.anim);wrun=true;wl=performance.now();C.anim=requestAnimationFrame(wstep)}},{passive:false});
 /* drag with inertia, two-finger pinch + pan, double-tap / double-click zoom */
 const pts=new Map();let moved=0,pinch=0,pc=null,vx=0,vy=0,lt=0,lastTap={t:0,x:0,y:0};
 const cen=()=>{const[a,b]=[...pts.values()];return{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
 vp.addEventListener('pointerdown',e=>{C.stop();vp.setPointerCapture(e.pointerId);pts.set(e.pointerId,{x:e.clientX,y:e.clientY});moved=0;vp.classList.add('drag');vx=vy=0;lt=e.timeStamp;if(pts.size===2){const[a,b]=[...pts.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y);pc=cen()}});
 vp.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(pts.size===1){C.x-=dx/C.z;C.y-=dy/C.z;moved+=Math.abs(dx)+Math.abs(dy);const dt=Math.max(1,e.timeStamp-lt);lt=e.timeStamp;vx=vx*.55+dx/dt*.45;vy=vy*.55+dy/dt*.45;C.req()}
  else if(pts.size===2){const[a,b]=[...pts.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);const c=cen();if(pinch)C.zoomAt(c.x,c.y,d/pinch);if(pc){C.x-=(c.x-pc.x)/C.z;C.y-=(c.y-pc.y)/C.z;C.req()}pinch=d;pc=c;moved+=10;vx=vy=0}});
 const coast=()=>{let l=performance.now();const st=now=>{const dt=Math.min(40,now-l);l=now;C.x-=vx*dt/C.z;C.y-=vy*dt/C.z;const f=Math.exp(-dt/300);vx*=f;vy*=f;C.req();if(Math.hypot(vx,vy)>.02)C.anim=requestAnimationFrame(st);else C.anim=0};C.anim=requestAnimationFrame(st)};
 const up=e=>{pts.delete(e.pointerId);if(pts.size<2){pinch=0;pc=null}if(!pts.size)vp.classList.remove('drag');if(pts.size===1){vx=vy=0;lt=e.timeStamp}
  if(!pts.size&&e.type==='pointerup'&&moved>=7&&!CALM&&e.timeStamp-lt<90){const sp=Math.hypot(vx,vy);if(sp>.06){const k=Math.min(1,2.6/sp);vx*=k;vy*=k;coast()}}
  if(moved<7&&e.type==='pointerup'&&opts.tap){const t=document.elementFromPoint(e.clientX,e.clientY);
   const dbl=e.timeStamp-lastTap.t<330&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<34;lastTap={t:dbl?0:e.timeStamp,x:e.clientX,y:e.clientY};
   if(dbl&&!(t&&t.closest&&t.closest('[data-id],[data-pill],[data-pl]'))){C.zoomTo(e.clientX,e.clientY,C.z>=opts.max*.8?C.z/3.2:C.z*2.2);return}
   opts.tap(t)}};
 vp.addEventListener('pointerup',up);vp.addEventListener('pointercancel',up);addEventListener('resize',C.req);return C}
/* ---------- tree (fan) ---------- */
let TREE,SEL=null,OPEN=new Set(),GROW={},LINEFOCUS=null,HOVER=null,RIP=null,FLOWT=0;
let FOCUS=null;
function setHover(id){if(HOVER===id)return;HOVER=id;if(TREE)TREE.req()}
function ripple(id){if(CALM)return;RIP={id,t0:performance.now()};const st=()=>{if(!RIP)return;TREE.req();requestAnimationFrame(st)};requestAnimationFrame(st)}
const isMobile=()=>innerWidth<=860;
function arc(r0,r1,a0,a1){const p=(r,a)=>(r*Math.cos(a*Math.PI/180)).toFixed(1)+','+(r*Math.sin(a*Math.PI/180)).toFixed(1);const L=(a1-a0)>180?1:0;return'M'+p(r1,a0)+'A'+r1+','+r1+' 0 '+L+' 1 '+p(r1,a1)+'L'+p(r0,a1)+'A'+r0+','+r0+' 0 '+L+' 0 '+p(r0,a0)+'Z'}
function nodeR(n){const g=n.gen||0;return [isMobile()?32:40,30,28,25,22,20,18,17,16][Math.min(g,8)]}
function homeView(){const R=M.rings;if(isMobile()){const A=Object.values(M.P).filter(n=>n.kind!=='sibling'&&n.kind!=='child'&&n.x!=null),h=(R[2]-R[1])*.5+20;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;const hw=(R[2]-R[1])*.46;A.forEach(n=>{const pts=[[n.x,n.y]];if(n.a0!=null&&n.gen>=2){for(let k=0;k<=4;k++){const a=(n.a0+(n.a1-n.a0)*k/4)*Math.PI/180,ro=R[n.gen]+hw;pts.push([Math.cos(a)*ro,Math.sin(a)*ro])}}pts.forEach(([x,y])=>{x0=Math.min(x0,x-24);x1=Math.max(x1,x+24);y0=Math.min(y0,y-24);y1=Math.max(y1,y+24)})});return{x:(x0+x1)/2,y:(y0+y1)/2+60/Math.min((innerWidth-12)/(x1-x0),(innerHeight-260)/(y1-y0)),z:Math.min((innerWidth-12)/(x1-x0),(innerHeight-260)/(y1-y0))}}const h=innerHeight-150;return{x:0,y:-10,z:Math.min(innerWidth*0.82/(2*R[5]+120),h/(2*R[5]+60))}}
function buildTree(){const svg=$('#tree'),vp=$('#treevp');
 TREE=Camera(vp,svg,renderTree,{min:.08,max:5,tap:t=>{const g=t&&t.closest&&t.closest('[data-id],[data-pill]');if(!g){return}
  if(g.dataset.pill){toggleSibs(g.dataset.pill);return}selectNode(g.dataset.id,true)}});
 Object.values(M.P).filter(portrait).forEach(n=>{const i=new Image();i.onload=TREE.req;i.src=portrait(n).src});
 const hv=homeView();Object.assign(TREE,hv);
 const chips=$('#linechips');chips.innerHTML=M.lines.filter(l=>l.id!=='core').map(l=>'<button class="chip" data-line="'+l.id+'" style="--c:'+l.color+'"><i></i>'+esc(l.label.split(' · ')[0])+'</button>').join('');
 chips.onclick=e=>{const b=e.target.closest('.chip');if(!b)return;const id=b.dataset.line;LINEFOCUS=LINEFOCUS===id?null:id;chips.querySelectorAll('.chip').forEach(c=>c.classList.toggle('on',c.dataset.line===LINEFOCUS));
  if(LINEFOCUS){const ns=Object.values(M.P).filter(n=>n.line===LINEFOCUS&&n.kind==='ancestor');const xs=ns.map(n=>n.x),ys=ns.map(n=>n.y);const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;const span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))+320;TREE.fly(cx,cy,Math.min(1.4,Math.min(innerWidth,innerHeight-200)/span))}else{const h=homeView();TREE.fly(h.x,h.y,h.z)}TREE.req()};
 document.querySelector('.zoom').onclick=e=>{const b=e.target.closest('button');if(!b)return;const z=b.dataset.z;if(z==='in')TREE.zoomAt(innerWidth/2,innerHeight/2,1.45);if(z==='out')TREE.zoomAt(innerWidth/2,innerHeight/2,1/1.45);if(z==='home'){SEL=FOCUS;LINEFOCUS=null;const h=homeView();TREE.fly(h.x,h.y,h.z);crumbs()}
  if(z==='sibs'){const all=Object.keys(M.P).filter(i=>(M.P[i].siblings||[]).length);const allOpen=all.every(i=>OPEN.has(i));all.forEach(i=>{if(allOpen&&i!==FOCUS)OPEN.delete(i);else OPEN.add(i);GROW[i]=STILL?1:0});b.classList.toggle('on',!allOpen);animateGrow()}TREE.req()};
 $('#legend').innerHTML='<b>How to read it:</b> '+esc((M.P[FOCUS].short||'').split(' (')[0])+' is in the middle. Each ring outward is one generation further back. Tap or hover anyone to light up their line. Open their story with a tap. Tap a <b>+</b> bubble for brothers and sisters. Drag to glide, scroll or pinch to zoom, double-tap to zoom in, press <b>/</b> to search.';
 GROW[FOCUS]=1;crumbs()}
function toggleSibs(id){if(OPEN.has(id)){OPEN.delete(id)}else{OPEN.add(id);GROW[id]=STILL?1:0;animateGrow()}TREE.req()}
function animateGrow(){const t0=performance.now();const step=now=>{let more=false;for(const k of OPEN){if((GROW[k]||0)<1){GROW[k]=Math.min(1,(GROW[k]||0)+(now-t0>0?.07:0));more=true}}TREE.req();if(more)requestAnimationFrame(step)};requestAnimationFrame(step)}
function selectNode(id,fly){const n=M.P[id];if(!n)return;SEL=id;crumbs();ripple(id);TREE.req();
 if(fly){if(n.kind==='sibling'){const z=Math.max(TREE.z,isMobile()?.7:.75);TREE.fly(n.x,n.y+(isMobile()?60:0),z,700)}else focusOn(id)}
 if((n.siblings||[]).length&&!OPEN.has(id)){OPEN.add(id);GROW[id]=STILL?1:0;animateGrow()}
 setTimeout(()=>go(id),STILL?0:380)}
function crumbs(){const n=M.P[SEL]||M.P[FOCUS];const path=(n&&n.path)||[FOCUS];const c=$('#crumbs');
 c.innerHTML='<span class="lab">You are here</span>'+path.map((id,i)=>{const p=M.P[id];if(!p)return'';return(i?'<span class="sep">›</span>':'')+'<button data-id="'+id+'" class="'+(id===SEL?'cur':'')+'" style="'+cv(p.line)+';--c2:'+color(p.line)+'">'+avHTML(p)+esc(p.short.split(' (')[0])+'</button>'}).join('');
 c.onclick=e=>{const b=e.target.closest('button[data-id]');if(b){const p=M.P[b.dataset.id];SEL=p.id;crumbs();ripple(p.id);TREE.fly(p.x,p.y,Math.max(TREE.z,.6));TREE.req()}}}
function minPx(n){const g=n.gen||0;if(isMobile())return g<=1?14:g<=3?9:g<=5?5.5:4;return g<=1?18:g<=4?14:10.5}
function renderTree(C){const svg=$('#tree');const z=C.z,f=v=>(v/z).toFixed(2);svg.innerHTML='';const R=M.rings;
 const defs=el('defs',{},svg);defs.innerHTML='<radialGradient id="kglow"><stop offset="0" stop-color="#eadbb0" stop-opacity=".9"/><stop offset="1" stop-color="#c9a45c" stop-opacity="0"/></radialGradient><filter id="sh" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#000" flood-opacity=".45"/></filter>';
 const P=M.P,anc=Object.values(P).filter(n=>n.kind!=='sibling'&&n.kind!=='child');const FOC=(HOVER&&P[HOVER]&&P[HOVER].kind!=='sibling'&&P[HOVER].kind!=='child')?HOVER:SEL;const hov=FOC!==SEL;const path=new Set((P[FOC]||{}).path||[]);const depth={};{const pa=(P[FOC]||{}).path||[];pa.forEach((id,i)=>{depth[id]=pa.length-1-i})}if(P[FOC]&&P[FOC].kind!=='sibling'){const up=(i,d)=>{path.add(i);if(depth[i]==null||d<depth[i])depth[i]=d;(P[i].parents||[]).forEach(q=>up(q,d+1))};up(FOC,0)}const FL=[];
 const dimOf=n=>(LINEFOCUS&&n.line!==LINEFOCUS&&n.line!=='core')||(YEAR!=null&&!alive(n.id,YEAR));
 el('circle',{cx:0,cy:0,r:R[1]*1.05,fill:'url(#kglow)',opacity:.55},svg);
 const gSeg=el('g',{},svg);
 anc.forEach(n=>{if(n.gen<2||n.a0==null)return;const c=color(n.line);const r=R[n.gen],h=(R[2]-R[1])*.46;const on=path.has(n.id);
  el('path',{class:'seg','data-id':n.id,d:arc(r-h,r+h,n.a0+.25,n.a1-.25),fill:c,'fill-opacity':(dimOf(n)?.04:on?(hov?.5:.36):hov?.07:SEL!==FOCUS&&!LINEFOCUS?.12:.17)*rvG(n.gen),stroke:c,'stroke-opacity':(dimOf(n)?.1:.55)*rvG(n.gen),'stroke-width':f(1.2)},gSeg)});
 for(let g=2;g<R.length;g++){if(isMobile()&&(R[g]-R[g-1])*z<34)continue;const t=el('text',{class:'ringlbl',x:0,y:R[g]+5/z,'font-size':f(isMobile()?10:11)},svg);t.textContent=['','','Parents','Grandparents','Great-grandparents','2× great','3× great','4× great','5× great','6× great'][g]}
 const gE=el('g',{},svg);
 anc.forEach(n=>(n.parents||[]).forEach(pid=>{const p=P[pid];if(!p||p.kind==='sibling'&&false)return;const on=path.has(n.id)&&path.has(pid);const mx=(n.x+p.x)/2,my=(n.y+p.y)/2,k=.12;
  const ed=el('path',{class:'edge',d:'M'+n.x+','+n.y+'Q'+(mx-k*(p.y-n.y))+','+(my+k*(p.x-n.x))+' '+p.x+','+p.y,stroke:on?'#fbf6ea':color(p.line),'stroke-opacity':dimOf(p)?.12:on?.95:hov?.22:.55,'stroke-width':f(on?3.2:2)},gE);if(on)FL.push(ed.getAttribute('d'));const rv=rvG(p.gen-.4);if(rv<1){ed.setAttribute('pathLength','1');ed.setAttribute('stroke-dasharray','1 1');ed.setAttribute('stroke-dashoffset',String(1-rv))}}));
 if(FL.length){const gF=el('g',{class:'flows'},svg);const ph=(CALM?0:FLOWT*.035)/z;FL.forEach(d=>{el('path',{d,fill:'none',stroke:'#f0d58f','stroke-opacity':.2,'stroke-width':f(9),'stroke-linecap':'round'},gF);el('path',{class:'flow',d,fill:'none',stroke:'#f6e6b4','stroke-opacity':.95,'stroke-width':f(3),'stroke-linecap':'round','stroke-dasharray':f(5)+' '+f(30),'stroke-dashoffset':ph.toFixed(2)},gF)})}
 // siblings
 const gS=el('g',{},svg),labels=[];
 for(const aid of OPEN){const a=P[aid];if(!a||!(a.siblings||[]).length)continue;const t=GROW[aid]==null?1:GROW[aid];const e=1-Math.pow(1-t,3);const c=color(a.line);
  a.siblings.forEach((sid,i)=>{const s=P[sid];const x=a.x+(s.x-a.x)*e,y=a.y+(s.y-a.y)*e;const fam=(a.parents||[]).map(i=>P[i]).filter(Boolean);
   let sx=a.x,sy=a.y;if(fam.length===2){sx=(fam[0].x+fam[1].x)/2*.25+a.x*.75;sy=(fam[0].y+fam[1].y)/2*.25+a.y*.75}
   el('path',{d:'M'+sx+','+sy+'Q'+((sx+x)/2)+','+((sy+y)/2-20/z)+' '+x+','+y,fill:'none',stroke:c,'stroke-opacity':.75*e,'stroke-width':f(1.6),'stroke-dasharray':f(4)+' '+f(4)},gS);
   const g=el('g',{class:'sib'+(dimOf(a)?' dim':''),'data-id':sid},gS);const r=Math.max(nodeR(a)*.62,9/z*0+nodeR(a)*.62);
   const pp=portrait(s);el('circle',{cx:x,cy:y,r:r,fill:s.living?'#3b4658':colorD(a.line),stroke:'#fbf6ea','stroke-width':f(1.5),opacity:.95,filter:'url(#sh)'},g);
   if(pp){const id='cs'+sid;el('circle',{cx:x,cy:y,r:r},el('clipPath',{id},defs));el('image',{href:pp.src,x:x-r,y:y-r,width:2*r,height:2*r,'clip-path':'url(#'+id+')',preserveAspectRatio:'xMidYMin slice'},g)}
   else{const m=el('text',{class:'mono',x:x,y:y,'font-size':(r*.8).toFixed(1)},g);m.textContent=initials(s)}
   if(e>.6)labels.push({g,x,y:y+r+12/z,text:s.living?s.short.split(' ')[0]:s.short.replace(/\s*\(.*?\)\s*/,' ').trim(),yr:s.years&&!s.living?s.years:'',size:12.5,prio:a.gen<=1?-55:30,force:a.gen<=1&&!(isMobile()&&z<.45),sib:true,r})})}

 // living children of Jeff's siblings (name + relationship only)
 const gK=el('g',{},svg);const kidsPlaced=[];
 for(const aid of OPEN){const a0=P[aid];if(!a0)continue;[aid].concat(a0.siblings||[]).forEach(aid2=>{const a=P[aid2];(a.children||[]).forEach(cid=>{const k=P[cid];if(!k||k.kind!=='child')return;const t=GROW[aid]==null?1:GROW[aid];const e=1-Math.pow(1-t,3);const x=a.x+(k.x-a.x)*e,y=a.y+(k.y-a.y)*e;const c=color(a.line);el('path',{d:'M'+a.x+','+a.y+'L'+x+','+y,fill:'none',stroke:c,'stroke-opacity':.6*e,'stroke-width':f(1.4),'stroke-dasharray':f(3)+' '+f(3)},gK);const r=nodeR(P[aid])*.62*.66;const g=el('g',{class:'sib','data-id':cid},gK);el('circle',{cx:x,cy:y,r:r,fill:'#3b4658',stroke:'#fbf6ea','stroke-width':f(1.3),opacity:.95,filter:'url(#sh)'},g);const m=el('text',{class:'mono',x:x,y:y,'font-size':(r*.85).toFixed(1)},g);m.textContent=initials(k);if(e>.6)labels.push({g,x,y:y+r+12/z,text:k.short,yr:'',size:12.5,prio:6,force:false,sib:true,r});kidsPlaced.push([x-r,y-r,x+r,y+r])})})}
 // nodes
 const gN=el('g',{},svg);
 anc.forEach(n=>{const c=color(n.line);const r=Math.max(nodeR(n),minPx(n)/z)*(SEL===n.id?1.15:1);const rv=rvG(n.gen);if(rv<=0)return;const g=el('g',{class:'node'+(dimOf(n)?' dim':'')+(hov&&!path.has(n.id)?' fade':'')+(NEW5.has(n.id)?' isnew':''),'data-id':n.id},gN);if(rv<1){const s=Math.max(.01,backOut(rv));g.setAttribute('transform','translate('+n.x+' '+n.y+') scale('+s+') translate('+(-n.x)+' '+(-n.y)+')');g.setAttribute('opacity',Math.min(1,rv*1.6))}if(NEW5.has(n.id)&&!dimOf(n))el('circle',{class:'newglow',cx:n.x,cy:n.y,r:r+5/z,'stroke-width':f(2.5)},g);const disc=el('g',{class:'disc'},g);
  if(n.id===FOCUS||SEL===n.id)el('circle',{class:'pulse',cx:n.x,cy:n.y,r:r,stroke:n.id===FOCUS?'#c9a45c':'#fbf6ea','stroke-width':f(2)},disc);
  const pp=portrait(n);el('circle',{cx:n.x,cy:n.y,r:r,fill:n.id===FOCUS?'#c9a45c':colorD(n.line),filter:'url(#sh)'},disc);
  if(pp){const id='cp'+n.id;el('circle',{cx:n.x,cy:n.y,r:r-2/z*0-2},el('clipPath',{id},defs));el('image',{href:pp.src,x:n.x-r,y:n.y-r,width:2*r,height:2*r,'clip-path':'url(#'+id+')',preserveAspectRatio:'xMidYMin slice'},disc)}
  else{const m=el('text',{class:'mono',x:n.x,y:n.y+1,'font-size':(r*.78).toFixed(1),style:n.id===FOCUS?'fill:#2a1d08':txOf(n.line)==='#10161f'?'fill:#10161f':''},disc);m.textContent=initials(n)}
  el('circle',{cx:n.x,cy:n.y,r:r,fill:'none',stroke:pp?'#c9a45c':'rgba(243,234,216,.85)','stroke-width':pp?3.2:2},disc);
  // sibling pill
  const ns=(n.siblings||[]).length;if(ns){const open=OPEN.has(n.id);const pr=isMobile()?Math.max(nodeR(n)*.32,7/z):Math.max(10,9/z);const px=n.x+r*.78,py=n.y-r*.78;
   const pg=el('g',{class:'pill','data-pill':n.id},g);el('circle',{cx:px,cy:py,r:22/z,fill:'transparent'},pg);el('circle',{cx:px,cy:py,r:pr,fill:open?'#fbf6ea':'#c9a45c',stroke:'#141b28','stroke-width':1.5},pg);const tt=el('text',{x:px,y:py+.5,'font-size':(pr*1.05).toFixed(1)},pg);tt.textContent=open?'−':'+'+ns}
  if(!(isMobile()&&n.gen>1&&SEL!==n.id&&n.a1!=null&&(R[n.gen]*(n.a1-n.a0)*Math.PI/180*z)<64))if(rv>.75)labels.push({g,x:n.x,y:n.y+r+(15)/z,text:n.short.split(' (')[0].replace(' "Chum"','').replace(' "Newie"',''),yr:n.living?'':n.years,size:n.gen<=1?17:n.gen<=3?15:14,prio:SEL===n.id?-100:n.gen<=1?-60:path.has(n.id)?-30:n.gen*3,force:n.gen<=1||SEL===n.id,r,node:n})});
 // v6: branch pulses ripple outward from the selected person along the whole line
 if(RIP&&!hov){const age=performance.now()-RIP.t0;let live=false;const gR=el('g',{class:'rips'},svg);anc.forEach(n=>{const d=depth[n.id];if(d==null||!path.has(n.id))return;const t=(age-d*150)/820;if(t<=0){live=true;return}if(t>=1)return;live=true;const r0=Math.max(nodeR(n),minPx(n)/z);el('circle',{cx:n.x,cy:n.y,r:r0*(1.06+t*1.15),fill:'none',stroke:'#f0d58f','stroke-opacity':((1-t)*.9).toFixed(2),'stroke-width':f(2.6*(1-t)+.6)},gR)});if(!live)RIP=null}
 // labels with declutter
 const placed=[];anc.forEach(n=>{const r=Math.max(nodeR(n),minPx(n)/z);placed.push([n.x-r,n.y-r,n.x+r,n.y+r])});kidsPlaced.forEach(p=>placed.push(p));labels.sort((a,b)=>a.prio-b.prio);
 const gL=el('g',{},svg);const labRects=[];
 for(const L of labels){const w=L.text.length*L.size*.5/z+6/z,h=(L.yr?L.size*2.05:L.size*1.15)/z;const top=L.y-L.size*.85/z;const rect=[L.x-w/2,top,L.x+w/2,top+h];
  const hit=rr=>rr.some(p=>rect[0]<p[2]&&rect[2]>p[0]&&rect[1]<p[3]&&rect[3]>p[1]);if(L.force&&L.node&&hit(placed)){const rr0=L.r||0,ww=rect[2]-rect[0],hh=rect[3]-rect[1],asc=L.size*.85/z,n0=L.node,b0=rect.slice();const cy1=n0.y+L.size*.32/z-(L.yr?L.size*.5/z:0);let ok0=false;for(const o2 of [[n0.x+rr0+5/z+ww/2,cy1],[n0.x-rr0-5/z-ww/2,cy1],[n0.x,n0.y-rr0-6/z-(L.yr?L.size*1.0/z:0)]]){rect[0]=o2[0]-ww/2;rect[2]=o2[0]+ww/2;rect[1]=o2[1]-asc;rect[3]=rect[1]+hh;if(!hit(placed)){L.x=o2[0];L.y=o2[1];ok0=true;break}}if(!ok0){for(let i=0;i<4;i++)rect[i]=b0[i]}}if(!L.force&&hit(placed))continue;if(L.force&&hit(labRects)){const rr0=L.r||0;const dy=(L.yr?L.size*2.05:L.size*1.15)/z+4/z;const base=[rect[1],rect[3],L.y];const tries=[dy,-dy-2*rr0-L.size/z,2*dy,-2*(dy+rr0)];let ok=false;for(const t0 of tries){rect[1]=base[0]+t0;rect[3]=base[1]+t0;L.y=base[2]+t0;if(!hit(labRects)){ok=true;break}}if(!ok){rect[1]=base[0];rect[3]=base[1];L.y=base[2]}}placed.push(rect);labRects.push(rect);if(!L.force&&L.size/z*z<0)continue;
  const t=el('text',{class:L.sib?'sibl':'nl',x:L.x,y:L.y,'font-size':f(L.size),'stroke-width':f(4)},L.g);t.textContent=L.text;if(L.yr){const y=el('tspan',{class:'yr',x:L.x,dy:f(L.size*1.02),'font-size':f(L.size*.74)},t);y.textContent=L.yr}}}
/* ---------- profile ---------- */
function openProfile(id){const n=M.P[id];if(!n)return;if(VIEW==='tree'&&SEL!==id){SEL=id;crumbs();TREE.req()}
 const pr=$('#profile');$('#pscroll').innerHTML=profileHTML(n);$('#pscroll').scrollTop=0;pr.classList.add('open');pr.setAttribute('aria-hidden','false');
 $('#pscroll').onclick=e=>{const b=e.target.closest('[data-go]');if(b){go(b.dataset.go);return}const f=e.target.closest('[data-pi]');if(f){lbOpen(CUR,+f.dataset.pi)}}}
function closeProfile(silent){const pr=$('#profile');if(!pr.classList.contains('open'))return;pr.classList.remove('open');pr.setAttribute('aria-hidden','true');if(!silent&&location.hash.startsWith('#/p/'))history.back()}
$('#pclose').onclick=()=>{$('#profile').classList.remove('open');location.hash='#/'+VIEW};
function mt(id,me){const p=M.P[id];if(!p)return'';return'<button class="mt'+(me?' me':'')+'" data-go="'+id+'" style="'+cv(p.line)+'">'+avHTML(p)+'<span>'+esc(p.short.split(' (')[0])+(p.years&&!p.living?' <small>'+esc(p.years)+'</small>':'')+'</span></button>'}
function factRow(f,label){return'<div class="fact"><span class="badge b-'+(label||f.c)+'">'+(label==='STORY'?'FAMILY STORY':(label||f.c))+'</span><b>'+esc(f.t)+'</b>: '+esc(f.v)+((f.s||f.n)?'<span class="n">'+esc(f.s)+(f.n?(f.s?' · ':'')+esc(f.n):'')+'</span>':'')+'</div>'}
function srcList(ids){ids=[...new Set(ids)].filter(i=>M.sources[i]);if(!ids.length)return'';return'<div class="ph">Sources</div><ol class="srcs">'+ids.map(i=>{const s=M.sources[i];return'<li><b>'+i+'</b> '+(s.url?'<a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.title)+'</a>':esc(s.title))+'</li>'}).join('')+'</ol>'}
function profileHTML(n){const c=color(n.line);CUR=n.living?[]:photoList(n);const b=n.living?null:thumb(n);const bi=b?Math.max(0,CUR.indexOf(b)):0;const line=M.lineById[n.line];
 let h='<div style="--c:'+c+'">';
 if(b){const cover=b.portrait;h+='<div class="hero" data-pi="'+bi+'"><div class="bk" style="background-image:url('+esc(b.src)+')"></div><img loading="lazy" decoding="async" class="'+(cover?'cover':'')+'" src="'+esc(b.src)+'" alt="'+esc(b.caption)+'"><div class="grad"></div>'+(CUR.length>1?'<span class="count">▣ '+CUR.length+' photos</span>':'')+'</div>'}
 else h+='<div class="hero nophoto"><div class="bigmono">'+esc(initials(n))+'</div><div class="grad"></div></div>';
 h+='<div class="ptitle"><span class="ptag">'+esc(n.kind==='sibling'?'Brother or sister':line?line.label:'')+'</span><h1>'+esc(n.name)+'</h1><div class="rel">'+esc(n.relation)+'</div>'+(n.years&&!n.living?'<div class="yrs">'+esc(n.years)+'</div>':'')+'</div>';
 // mini tree
 const parents=(n.parents||[]).filter(i=>M.P[i]);const anchor=n.kind==='sibling'?n.anchor:null;const sibs=n.kind==='sibling'?[anchor].concat(M.P[anchor].siblings.filter(x=>x!==n.id)):(n.siblings||[]);const kids=(n.children||[]).filter(i=>M.P[i]);
 h+='<div class="minitree">'+(parents.length?'<div class="mtlab">Parents</div><div class="mtrow">'+parents.map(i=>mt(i)).join('')+'</div>':'')+'<div class="mtlab">'+(n.kind==='sibling'?'':'This person')+'</div><div class="mtrow">'+mt(n.id,true)+'</div>'+
  (sibs.length?'<div class="mtlab">Brothers &amp; sisters</div><div class="mtrow">'+sibs.map(i=>mt(i)).join('')+'</div>':'')+(kids.length?'<div class="mtlab">'+(n.kind==='sibling'?'Children':'Children')+'</div><div class="mtrow">'+kids.map(i=>mt(i)).join('')+'</div>':'')+'</div>';
 h+='<div class="psec">';
 if(n.living){if(n.livebio){h+='<div class="ph">Today</div><div class="story"><p>'+esc(n.livebio)+'</p></div>'+(n.lfacts||[]).map(f=>factRow(f)).join('')+'<div class="note">Living family: shown only on this private map, from public sources.</div>'+srcList((n.lfacts||[]).flatMap(f=>(f.s||'').match(/S\d+/g)||[]))+'</div></div>';return h}h+='<div class="note">Living family. To keep them private, the map only shows names and how everyone is related.</div></div></div>';return h}
 if(n.kind==='sibling'){h+=(n.c?'<p><span class="badge b-'+esc(n.c)+'">'+esc(n.c)+'</span></p>':'')+'<div class="story"><p>'+esc(n.story)+'</p></div>';if(CUR.length)h+='<div class="ph">Photos</div>'+gal(CUR);h+=srcList(sids(n.s).concat(CUR.map(p=>p.s)))+'</div></div>';return h}
 const d=Object.fromEntries(n.props||[]);const tiles=['Born','Died','Married','Work','Buried','Military'].filter(k=>d[k]);if(tiles.length)h+='<div class="tiles">'+tiles.map(k=>'<div class="tile"><span>'+k+'</span><b>'+esc(d[k])+'</b></div>').join('')+'</div>';
 if((n.fun||[]).length)h+='<div class="ph">Did you know?</div><div class="dyk">'+n.fun.map((f,i)=>'<div class="dykc"><i>'+(i+1)+'</i><p>'+esc(f.v)+'</p>'+(f.c?'<span class="badge b-'+esc(f.c)+'">'+esc(f.c)+'</span>':'<span class="dsrc">from the dates above</span>')+'</div>').join('')+'</div>';
  if(n.bio)h+='<div class="ph">Life story</div><div class="story"><p>'+esc(n.bio).replace(/\n+/g,'</p><p>')+'</p></div>';
 if(n.military)h+='<div class="ph">Military service</div><div class="story"><p>'+esc(n.military)+'</p></div>';
 if(CUR.length)h+='<div class="ph">Photos &amp; clippings</div>'+gal(CUR);
 const evs=M.events.filter(e=>e.person===n.id||(e.with||[]).includes(n.id));if(evs.length)h+='<div class="ph">Their timeline</div><div class="evl">'+evs.map(e=>'<div class="ev"><b>'+e.year+'</b><span>'+esc(e.text)+'</span><small>'+esc((e.when||'').length<90?(e.when||''):'')+(e.c?' · '+e.c.toLowerCase():'')+'</small></div>').join('')+'</div>';
 const rest=Object.entries(d).filter(([k])=>!tiles.includes(k));if(rest.length)h+='<div class="ph">More about them</div>'+rest.map(([k,v])=>'<div class="fact"><b>'+esc(k)+'</b>: '+esc(v)+'</div>').join('');
 if(n.facts&&n.facts.length)h+='<div class="ph">Facts &amp; confidence</div>'+n.facts.map(f=>factRow(f)).join('');
 if(n.stories&&n.stories.length)h+='<div class="ph">Family stories</div><div class="note">Told in the family; not proven by records yet.</div>'+n.stories.map(f=>factRow(f,'STORY')).join('');
 if(n.leads&&n.leads.length)h+='<div class="ph">Leads, not yet proven</div>'+n.leads.map(f=>factRow(f,'LEAD')).join('');
 if(n.superseded&&n.superseded.length)h+='<details><summary>Corrected or superseded ('+n.superseded.length+')</summary>'+n.superseded.map(f=>factRow(f,'SUPERSEDED')).join('')+'</details>';
 h+=srcList([].concat(...(n.facts||[]).concat(n.stories||[],n.leads||[]).map(f=>sids(f.s)),...CUR.map(p=>[p.s])));return h+'</div></div>'}
function photoCredit(p){if(!p)return '';const cap=String(p.caption||'');const bits=[];const add=v=>{const t=String(v||'').trim();if(!t||cap.indexOf(t)!==-1||bits.indexOf(t)!==-1)return;bits.push(t)};add(p.contributor);add(p.credit);let source=p.source||'';if(!source&&p.s&&M.sources&&M.sources[p.s])source=M.sources[p.s].title||M.sources[p.s].citation||'';add(source);add(p.license);return bits.join(' · ')}
function gal(list){return'<div class="gal">'+list.map((p,i)=>{const cred=photoCredit(p);return'<figure data-pi="'+i+'"><img loading="lazy" decoding="async" src="'+esc(p.src)+'" alt="'+esc(p.caption||cred)+'" onerror="this.style.opacity=.2"><figcaption>'+(p.caption?esc(p.caption):'')+(cred?'<span class="gcred">'+esc(cred)+'</span>':'')+'</figcaption></figure>'}).join('')+'</div>'}
/* ---------- timeline ---------- */
let TLF=new Set();
function timeline(){const v=$('#v-timeline');if(v.dataset.built)return;v.dataset.built=1;const P=M.P;
 const anc=Object.values(P).filter(n=>n.kind==='ancestor'&&!n.living);const Y0=1765,Y1=2030;
 const yr=n=>{const b=M.events.find(e=>e.person===n.id&&e.type==='birth'),d=M.events.find(e=>e.person===n.id&&e.type==='death');return[b&&b.year,d&&d.year]};
 const order=M.lines.filter(l=>l.id!=='core').map(l=>l.id);const rows=[];order.forEach(l=>anc.filter(n=>n.line===l).map(n=>[n,yr(n)]).filter(r=>r[1][0]).sort((a,b)=>a[1][0]-b[1][0]).forEach(r=>rows.push(r)));
 anc.filter(n=>n.line==='core').forEach(n=>{const y=yr(n);if(y[0])rows.unshift([n,y])});
 const W=1100,lh=24,top=34,H=top+rows.length*lh+20,x=y=>60+(y-Y0)/(Y1-Y0)*(W-80);
 let s='<svg width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" font-family="Inter">';
 for(let y=1775;y<=2025;y+=25){s+='<line x1="'+x(y)+'" x2="'+x(y)+'" y1="20" y2="'+(H-10)+'" stroke="rgba(243,234,216,.08)"/><text x="'+x(y)+'" y="16" fill="#9c937f" font-size="11" font-weight="700" text-anchor="middle">'+y+'</text>'}
 [[1775,1783,'Revolution'],[1861,1865,'Civil War'],[1917,1918,'WWI'],[1941,1945,'WWII'],[1965,1973,'Vietnam']].forEach(([a,b,t])=>{s+='<rect x="'+x(a)+'" y="22" width="'+(x(b)-x(a))+'" height="'+(H-32)+'" fill="rgba(192,114,106,.08)"/><text x="'+(x(a)+3)+'" y="'+(H-4)+'" fill="#d1a096" font-size="10" font-weight="700">'+t+'</text>'});
 rows.forEach(([n,[b,d]],i)=>{const yy=top+i*lh,c=color(n.line);const xe=d?x(d):Math.min(x(b+40),x(Y1));
  s+='<g class="ls-bar" data-go="'+n.id+'"><rect x="'+x(b)+'" y="'+yy+'" width="'+Math.max(6,xe-x(b))+'" height="16" rx="8" fill="'+c+'" '+(d?'':'fill-opacity=".45" stroke="'+c+'" stroke-dasharray="3 3"')+'/><text x="'+(x(b)-6)+'" y="'+(yy+12)+'" fill="#fbf6ea" font-size="11.5" font-weight="650" text-anchor="end">'+esc(n.short.split(' (')[0])+'</text><text x="'+(x(b)+8)+'" y="'+(yy+12)+'" fill="#10161f" font-size="10" font-weight="800">'+b+(d?'–'+d:' – ?')+'</text></g>'});
 s+='</svg>';
 const wars=[[1775,1783,'Revolution'],[1861,1865,'Civil War'],[1917,1918,'WWI'],[1941,1945,'WWII'],[1965,1973,'Vietnam']];
 const vr=rows.slice().sort((a,b)=>a[1][0]-b[1][0]);let vt='<div class="vtl">',dec=0;vr.forEach(([n,[b,d]])=>{const dd=Math.floor(b/25)*25;if(dd!==dec){dec=dd;vt+='<div class="dec">'+dd+'</div>'}const pc=y=>((y-Y0)/(Y1-Y0)*100).toFixed(1);const e=d||Math.min(b+40,Y1);const w=wars.filter(x=>x[1]>=b+16&&x[0]<=(d||b+60)).map(x=>x[2]);vt+='<button class="vrow" data-go="'+n.id+'" style="'+cv(n.line)+'"><b>'+esc(n.short.split(' (')[0])+'</b><small>'+b+(d?'–'+d+' · lived '+(d-b)+' years':' – ? (death not found)')+'</small>'+(w.length?'<span class="war">lived through '+w.join(', ')+'</span>':'')+'<div class="vbar"><i class="'+(d?'':'open')+'" style="left:'+pc(b)+'%;width:'+(pc(e)-pc(b))+'%"></i></div></button>'});vt+='</div>';
 const types=[['birth','Births'],['marriage','Marriages'],['death','Deaths'],['military','Military'],['immigration','Immigration'],['business','Business & tavern']];
 v.innerHTML='<div class="wrap"><h1 class="vh">250 years of the family</h1><p class="vsub">Every bar is one ancestor\'s life, colored by family line, oldest first on phones. Dashed bars mean the death year isn\'t found yet. Tap anyone to open their story, or scroll down for the family river.</p><div class="lifespans">'+s+'</div>'+vt+
  '<div class="tfilters" id="tff">'+M.lines.filter(l=>l.id!=='core').map(l=>'<button class="chip" data-l="'+l.id+'" style="--c:'+l.color+'"><i></i>'+esc(l.label.split(' · ')[0])+'</button>').join('')+types.map(([t,l])=>'<button class="chip" data-t="'+t+'" style="--c:#fbf6ea"><i></i>'+l+'</button>').join('')+'</div><div class="river" id="river"></div></div>';
 const lsb=v.querySelector('.lifespans');if(lsb)requestAnimationFrame(()=>{lsb.scrollLeft=(lsb.scrollWidth-lsb.clientWidth)*.62});
 v.onclick=e=>{const g=e.target.closest('[data-go]');if(g){go(g.dataset.go);return}const c=e.target.closest('#tff .chip');if(c){const k=c.dataset.l?'l:'+c.dataset.l:'t:'+c.dataset.t;TLF.has(k)?TLF.delete(k):TLF.add(k);c.classList.toggle('on');river()}};river()}
function river(){const ls=[...TLF].filter(k=>k[0]==='l').map(k=>k.slice(2)),ts=[...TLF].filter(k=>k[0]==='t').map(k=>k.slice(2));
 const ev=M.events.filter(e=>(!ls.length||ls.includes(e.line))&&(!ts.length||ts.includes(e.type)));let h='',dec=null,i=0;
 const lab={birth:'born',death:'died',marriage:'married',military:'military',immigration:'immigration',business:'business',office:'office'};
 ev.forEach(e=>{const p=M.P[e.person];if(!p||!e.year)return;const d=Math.floor(e.year/10)*10;if(d!==dec){dec=d;h+='<div class="decade"><span>'+d+'s</span></div>'}
  const pl=e.place&&M.places[e.place]?M.places[e.place].name:'';const title=e.type==='marriage'?esc(p.short.split(' (')[0])+' &amp; '+esc((e.with||[]).map(i=>M.P[i].short.split(' (')[0]).join(', ')):esc(p.short.split(' (')[0]);
  const desc=e.type==='birth'||e.type==='death'?(pl||((e.when||'').length<70?(e.when||''):'')):e.text;
  h+='<div class="ecard '+(i++%2?'R':'L')+'" data-go="'+p.id+'" style="'+cv(p.line)+'"><div class="av" style="'+avStyle(p)+'">'+(portrait(p)?'':esc(initials(p)))+'</div><div><div class="yr">'+e.year+'<span class="etype">'+esc(lab[e.type]||e.type||'')+'</span>'+(e.c?'<span class="badge b-'+e.c+'" style="margin-left:6px">'+esc(e.c)+'</span>':'')+'</div><h4>'+title+'</h4><p>'+esc(desc)+'</p></div></div>'});
 $('#river').innerHTML=h||'<p class="vsub">No events match those filters.</p>'}
/* ---------- places ---------- */
let MAPC,JSEL=null,PSEL=null;
async function places(){if(!GEO){GEO=await (await fetch('data/geo.json')).json()}if(MAPC){MAPC.req();return}
 const vp=$('#mapvp'),svg=$('#map');MAPC=Camera(vp,svg,renderMap,{min:.6,max:120,tap:t=>{const g=t&&t.closest&&t.closest('[data-pl]');if(g)placeCard(g.dataset.pl)}});
 const j=$('#jlist');j.innerHTML='<div class="jhead"><h2>Who came from where</h2><p>Every route here comes straight from the records: births, marriages and deaths in each place. Where a record only names a country, the dot sits on the country.</p><div class="jquick"><button data-q="play" class="jplay"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M8 5v14l11-7z" fill="currentColor"/></svg> Play the journeys</button><button data-q="all">Whole map</button><button data-q="ne">New England</button><button data-q="qc">Québec</button><button data-q="uk">England</button></div></div>'+
  M.journeys.map(J=>'<div class="jcard" data-j="'+J.id+'" style="'+cv(J.line)+'"><h3>'+esc(J.title)+'</h3><div class="route">'+J.stops.map(s=>esc(M.places[s].name.split(',')[0].split(' (')[0])).join(' → ')+'</div><p>'+esc(J.text)+'</p><div class="who">'+J.who.map(i=>{const p=M.P[i];return'<i title="'+esc(p.name)+'" style="'+avStyle(p).replace('--c','--c2')+'">'+(portrait(p)?'':esc(initials(p)))+'</i>'}).join('')+'</div></div>').join('');
 j.onclick=e=>{const q=e.target.closest('[data-q]');if(q&&q.dataset.q==='play'){jplay();return}if(q){JSEL=null;flyBox({all:[-80,4,36,58],ne:[-74.5,-69.5,40.6,45],qc:[-72.5,-69.5,45.4,47.3],uk:[-4,0,52.2,54.5]}[q.dataset.q]);document.querySelectorAll('.jcard').forEach(c=>c.classList.remove('on'));MAPC.req();return}
  const c=e.target.closest('[data-j]');if(c){JSEL=JSEL===c.dataset.j?null:c.dataset.j;document.querySelectorAll('.jcard').forEach(x=>x.classList.toggle('on',x.dataset.j===JSEL));if(JSEL){const J=M.journeys.find(x=>x.id===JSEL);const ps=J.stops.map(s=>M.places[s]);const lo=ps.map(p=>p.lon),la=ps.map(p=>p.lat);flyBox([Math.min(...lo)-1.2,Math.max(...lo)+1.2,Math.min(...la)-1,Math.max(...la)+1])}MAPC.req()}};
 $('#placecard').onclick=e=>{if(e.target.closest('.x')){$('#placecard').classList.remove('on');PSEL=null;MAPC.req();return}const g=e.target.closest('[data-go]');if(g)go(g.dataset.go)};
 const s0=STILL?[-76,-66,39.5,47.5]:[-80,4,36,58];flyBox(s0,0);setTimeout(()=>{if(!STILL)flyBox([-77,-66,39,47.6],1400)},700)}
function proj(lon,lat){const K=GEO.w/(GEO.lon1-GEO.lon0);const m=l=>Math.log(Math.tan(Math.PI/4+l*Math.PI/360));return[(lon-GEO.lon0)*K,(m(GEO.lat1)-m(lat))*K*180/Math.PI]}
function flyBox(b,ms=900){const vp=$('#mapvp');const[a,c]=[proj(b[0],b[3]),proj(b[1],b[2])];const side=isMobile()?0:380;const W=vp.clientWidth-side-40,H=vp.clientHeight*(isMobile()?.5:1)-140;const z=Math.min(W/(c[0]-a[0]),H/(c[1]-a[1]));
 const cx=(a[0]+c[0])/2+side/2/z,cy=(a[1]+c[1])/2+(isMobile()?vp.clientHeight*.18/z:0);if(ms===0){MAPC.x=cx;MAPC.y=cy;MAPC.z=z;MAPC.req()}else MAPC.fly(cx,cy,z,ms)}
function renderMap(C){const svg=$('#map'),z=C.z,f=v=>(v/z).toFixed(3);svg.innerHTML='';
 el('rect',{x:-2000,y:-2000,width:5000,height:5000,fill:'#111824'},svg);
 el('path',{class:'land',d:GEO.land,'stroke-width':f(.8)},svg);el('path',{class:'lake',d:GEO.lakes},svg);el('path',{class:'border',d:GEO.borders,'stroke-width':f(.8)},svg);
 const gJ=el('g',{},svg);M.journeys.forEach(J=>{const on=!JSEL||JSEL===J.id;const c=color(J.line);for(let i=0;i<J.stops.length-1;i++){const a=M.places[J.stops[i]],b=M.places[J.stops[i+1]];if(!a||!b||a.x==null||b.x==null)continue;const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);const k=Math.min(.35,30/(d*z)+.18);const mx=(a.x+b.x)/2-dy*k,my=(a.y+b.y)/2+dx*k;
  const dd='M'+a.x+','+a.y+'Q'+mx+','+my+' '+b.x+','+b.y;el('path',{class:'jarc',d:dd,stroke:c,'stroke-width':f(on?3.2:1.4),'stroke-opacity':(YEAR!=null?.12:on?.95:.18),'stroke-dasharray':f(7)+' '+f(6)},gJ);if(!CALM&&on&&YEAR==null){const dot=el('circle',{r:f(on&&JSEL?5:3.6),fill:'#f3ead8',stroke:c,'stroke-width':f(1.5)},gJ);const am=el('animateMotion',{dur:(2.6+i*.4)+'s',repeatCount:'indefinite',path:dd,begin:(i*.5)+'s'},dot)}}});
 const act=new Set(JSEL?M.journeys.find(x=>x.id===JSEL).stops:[]);const yp=yearPlaces();const gP=el('g',{},svg);const placed=[];
 Object.values(M.places).sort((a,b)=>b.people.length-a.people.length).forEach(p=>{const n=p.people.length+p.events.length;const r=Math.max(5,Math.min(14,4+Math.sqrt(n)*2.2))/z;const on=!JSEL||act.has(p.id);
  const lines=[...new Set(p.people.map(i=>M.P[i].line))];const c=lines.length===1?color(lines[0]):'#c9a45c';
  const yon=!yp||yp.has(p.id);const g=el('g',{class:'pm'+(yp&&yon?' yon':''),'data-pl':p.id,opacity:(on&&yon)?1:yp?.18:.35},gP);if(p.kind==='region')el('circle',{cx:p.x,cy:p.y,r:r*2.2,fill:c,'fill-opacity':.12,stroke:c,'stroke-dasharray':f(3)+' '+f(3),'stroke-width':f(1)},g);
  el('circle',{class:'dot',cx:p.x,cy:p.y,r:r,fill:c,'stroke-width':f(PSEL===p.id?3:1.6)},g);
  const fs=12/z,w=p.name.length*12*.52/z;const lx=p.x+r+4/z,ly=p.y+fs*.35;const rect=[lx,ly-fs,lx+w,ly+2/z];if(placed.some(q=>rect[0]<q[2]&&rect[2]>q[0]&&rect[1]<q[3]&&rect[3]>q[1])&&PSEL!==p.id)return;placed.push(rect);
  const t=el('text',{class:'pml',x:lx,y:ly,'font-size':f(12),'stroke-width':f(3.5)},g);t.textContent=p.name.split(' (')[0]})}
function placeCard(id){const p=M.places[id];PSEL=id;MAPC.req();const ev=p.events.map(i=>M.events.find(e=>e.id===i)).filter(Boolean);
 $('#placecard').innerHTML='<button class="x" aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button><h3>'+esc(p.name)+'</h3><p style="color:var(--mut);font-size:12.5px;margin:0 0 10px">'+(p.kind==='region'?'Records name only the region or country.':'Town')+'</p><div class="mtrow" style="justify-content:flex-start">'+p.people.map(i=>mt(i)).join('')+'</div>'+(ev.length?'<div style="margin-top:12px;font-size:13px;color:var(--ink2)">'+ev.slice(0,6).map(e=>'<div style="margin:4px 0"><b style="color:var(--gold)">'+e.year+'</b> '+esc(M.P[e.person].short.split(' (')[0])+' · '+e.type+'</div>').join('')+'</div>':'');$('#placecard').classList.add('on')}
/* ---------- people & walls ---------- */
function peopleView(){const v=$('#v-people');if(v.dataset.built)return;v.dataset.built=1;
 const card=n=>{const ph=thumb(n);return'<div class="pcard" data-go="'+n.id+'" style="'+cv(n.line)+'">'+(ph?'<div class="ph" style="background-image:url('+esc(ph.src)+')"></div>':'<div class="ph mono">'+esc(initials(n))+'</div>')+'<span class="tag">'+esc(n.relation.replace('paternal ','').replace('maternal ',''))+'</span><div class="meta"><h3>'+esc(n.short.split(' (')[0])+'</h3><p>'+esc(n.living?'':n.years||'')+((n.photos||[]).length&&!n.living?' · '+n.photos.length+' photo'+(n.photos.length>1?'s':''):'')+((n.siblings||[]).length?' · '+n.siblings.length+' siblings':'')+'</p></div></div>'};
 const sm=n=>{const ph=thumb(n);return'<div class="pcard sm" data-go="'+n.id+'" style="'+cv(n.line)+'">'+(ph?'<div class="ph" style="background-image:url('+esc(ph.src)+')"></div>':'<div class="ph mono">'+esc(initials(n))+'</div>')+'<div class="meta"><h3>'+esc(n.short)+'</h3><p>'+esc(n.living?n.relation:(n.years||n.relation))+'</p></div></div>'};
 let h='<div class="wrap"><h1 class="vh">Everyone on the map</h1><p class="vsub">Direct ancestors in big cards, their brothers and sisters underneath. Living family shows names only.</p><input class="search" id="psearch" placeholder="Search a name…">';
 M.lines.forEach(l=>{const ns=Object.values(M.P).filter(n=>n.line===l.id&&n.kind!=='sibling').sort((a,b)=>a.gen-b.gen);const sb=Object.values(M.P).filter(n=>n.line===l.id&&n.kind==='sibling');if(!ns.length)return;
  h+='<div class="lineblock" style="--c:'+l.color+'"><h2><i></i>'+esc(l.label)+'</h2><div class="pgrid">'+ns.map(card).join('')+'</div>'+(sb.length?'<div class="mtlab" style="text-align:left;margin:16px 0 8px">Brothers &amp; sisters ('+sb.length+')</div><div class="pgrid">'+sb.map(sm).join('')+'</div>':'')+'</div>'});
 v.innerHTML=h+'</div>';v.onclick=e=>{const g=e.target.closest('[data-go]');if(g)go(g.dataset.go)};
 $('#psearch').oninput=e=>{const q=e.target.value.toLowerCase();v.querySelectorAll('.pcard').forEach(c=>{const n=M.P[c.dataset.go];c.style.display=!q||n.name.toLowerCase().includes(q)?'':'none'})}}
function wallsView(){const v=$('#v-walls');if(v.dataset.built)return;v.dataset.built=1;const f=(w,c)=>'<div class="wcard '+c+'"><h3>'+esc(w.title)+'</h3><p>'+esc(w.detail)+'</p></div>';
 v.innerHTML='<div class="wrap"><h1 class="vh">What we\'re still digging into</h1><p class="vsub">A brick wall is a spot where the records run out, for now. These are the next mysteries to crack.</p><div class="wgrid">'+(M.walls.open||[]).map(w=>f(w,'open')).join('')+'</div><h1 class="vh" style="font-size:32px;margin-top:36px">Walls that fell</h1><div class="wgrid">'+(M.walls.fell||[]).map(w=>f(w,'fell')).join('')+'</div></div>'}

/* ---------- by the numbers (all values come from model.numbers, built from non-living ancestors only) ---------- */
function numbersView(){const v=$('#v-numbers');const N=M.numbers;if(!N){v.innerHTML='';return}
 if(!v.dataset.built){v.dataset.built=1;v.onclick=e=>{const g=e.target.closest('[data-go]');if(g)go(g.dataset.go)};const T=N.tiles;
  const tile=(n,l,s)=>'<div class="ntile"><b>'+n+'</b><span>'+l+'</span>'+(s?'<small>'+s+'</small>':'')+'</div>';
  v.innerHTML='<div class="wrap nums"><h1 class="vh">By the numbers</h1><p class="vsub">Everything here is counted from the records in this tree, ancestors who have passed on. Nothing is estimated, and gaps are shown as gaps.</p>'+
  '<div class="ntiles">'+(N.completion?tile(N.completion.overall+'%','research complete','100% means every ancestor found, proven and researched'):'')+tile(T.ancestors,'ancestors found','across '+T.generations+' generations')+tile(T.earliest,'earliest birth','the oldest year on record')+tile(T.avgAge,'years lived, on average','across '+T.lifeN+' ancestors with both years known')+tile(T.longest.age,'longest life','<a href="#/p/'+T.longest.id+'">'+esc(T.longest.name)+'</a>')+tile(T.photos,'photos and clippings','from records and family albums')+tile(T.sources,'sources cited','every fact is traced to one')+'</div>'+
  '<div class="ngrid">'+(N.completion?'<section class="ncard wide"><h2>How complete is the research?</h2><p>A score for every generation: how many ancestors are found, how well each one is proven, and how deep the research on their life goes. 100% means finished.</p><div class="nchart" id="n-comp"></div></section>':'')+'<section class="ncard"><h2>How full is the tree?</h2><p>Each generation back doubles the number of ancestors. This is how many are in the tree so far.</p><div class="nchart" id="n-gens"></div></section>'+
  '<section class="ncard"><h2>Where they were born</h2><p>Counted from each ancestor&rsquo;s recorded birthplace.</p><div class="nchart" id="n-born"></div></section>'+
  '<section class="ncard wide"><h2>Did the family live longer over time?</h2><p>Each dot is one ancestor: when they were born, and how many years they lived. Tap a dot to read their story.</p><div class="nchart" id="n-life"></div></section>'+
  '<section class="ncard"><h2>Family lines</h2><p>How many ancestors sit in each branch of the tree.</p><div class="nchart" id="n-lines"></div></section>'+
  '<section class="ncard"><h2>How sure are we?</h2><p>Every fact on a story card carries a label.</p><div class="nchart" id="n-conf"></div></section>'+
  '<section class="ncard wide"><h2>Moving through time</h2><p>Recorded life events with a known place (births, marriages, deaths and more), grouped by where they happened. Each column is a 50-year span, labelled with its first year.</p><div class="nchart" id="n-mig"></div></section></div></div>'}
 const S=(w,h,label,inner)=>'<svg class="nsvg" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'" role="img" aria-label="'+esc(label)+'">'+inner+'</svg>';
 const wOf=id=>Math.max(260,Math.floor($('#'+id).clientWidth||320));
 const ink='#d4c9b2',mut='#a39a86',gold='#c9a45c';
 /* completion */
 {const C=N.completion,ce=$('#n-comp');if(C&&ce){const w=wOf('n-comp'),rh=34,lw=w<420?118:170,rw=58;const bw=w-lw-rw;let s='';const G=C.gens.filter(g=>g.pct!==null);
  G.forEach((g,i)=>{const y=i*rh+6;const fw=Math.max(g.pct>0?4:0,bw*Math.min(g.pct,100)/100);
   s+='<text x="0" y="'+(y+15)+'" class="nl1">'+esc(w<420?g.label.replace('grandparents','grands'):g.label)+'</text><rect x="'+lw+'" y="'+(y+4)+'" width="'+bw+'" height="14" rx="7" class="ntrack"/><rect x="'+lw+'" y="'+(y+4)+'" width="'+fw.toFixed(1)+'" height="14" rx="7" class="nfill" style="animation-delay:'+(i*60)+'ms"/><text x="'+w+'" y="'+(y+16)+'" text-anchor="end" class="nl2">'+g.pct+'%</text>'});
  ce.innerHTML='<p style="margin:.2em 0 .6em"><b style="font-size:2.1em">'+C.overall+'%</b> overall &middot; the ancestors found so far average '+C.quality+'%</p>'+(C.note?'<p class="completion-note">'+esc(C.note)+'</p>':'')+S(w,G.length*rh+10,'Research completion by generation: '+G.map(g=>g.label+' '+g.pct+'%').join(', '),s)+'<p style="opacity:.8;font-size:.86em;margin-top:.6em">How it is scored: '+esc(C.formula)+' Living relatives are not researched or counted.</p>'}}
 /* generations */
 {const w=wOf('n-gens'),rh=34,lw=w<420?118:150,rw=62;const bw=w-lw-rw;let s='';
  N.gens.forEach((g,i)=>{const y=i*rh+6;const fw=Math.max(g.found?4:0,bw*g.found/g.possible);
   s+='<text x="0" y="'+(y+15)+'" class="nl1">'+esc(w<420?g.label.replace('grandparents','grands'):g.label)+'</text><rect x="'+lw+'" y="'+(y+4)+'" width="'+bw+'" height="14" rx="7" class="ntrack"/><rect x="'+lw+'" y="'+(y+4)+'" width="'+fw.toFixed(1)+'" height="14" rx="7" class="nfill" style="animation-delay:'+(i*60)+'ms"/><text x="'+(w)+'" y="'+(y+16)+'" text-anchor="end" class="nl2">'+g.found+' of '+g.possible+'</text>'});
  $('#n-gens').innerHTML=S(w,N.gens.length*rh+10,'Ancestors found per generation: '+N.gens.map(g=>g.label+' '+g.found+' of '+g.possible).join(', '),s)}
 /* born */
 {const w=wOf('n-born'),rh=30,lw=w<420?132:170;const mx=Math.max.apply(null,N.born.map(b=>b.n));const bw=w-lw-34;let s='';
  N.born.forEach((b,i)=>{const y=i*rh+4;const fw=Math.max(4,bw*b.n/mx);s+='<text x="0" y="'+(y+16)+'" class="nl1">'+esc(b.region.replace('Canada (town not found)',w<420?'Canada (unplaced)':'Canada (town not found)'))+'</text><rect x="'+lw+'" y="'+(y+3)+'" width="'+fw.toFixed(1)+'" height="16" rx="5" class="nfill g" style="animation-delay:'+(i*50)+'ms"/><text x="'+(lw+fw+7)+'" y="'+(y+16)+'" class="nl2">'+b.n+'</text>'});
  $('#n-born').innerHTML=S(w,N.born.length*rh+8,'Birthplaces of ancestors: '+N.born.map(b=>b.region+' '+b.n).join(', '),s)+(N.bornUnknown?'<p class="nnote">'+N.bornUnknown+' more ancestors have no birthplace on record yet.</p>':'')}
 /* life scatter */
 {if(!N.life||!N.life.length){$('#n-life').innerHTML='<p class="nnote">Birth and death years are still being gathered.</p>'}else{const w=wOf('n-life'),h=w<480?240:290,L=34,R=18,Tm=16,B=30;const xs=N.life.map(d=>d.b);const x0=Math.floor((Math.min.apply(null,xs)-10)/50)*50,x1=Math.ceil(Math.max.apply(null,xs)/50)*50;const y0=40,y1=100;
  const X=b=>L+(w-L-R)*(b-x0)/(x1-x0),Y=a=>Tm+(h-Tm-B)*(1-(a-y0)/(y1-y0));let s='';
  [40,60,80,100].forEach(a=>{s+='<line x1="'+L+'" x2="'+(w-R)+'" y1="'+Y(a)+'" y2="'+Y(a)+'" class="ngrid-l"/><text x="'+(L-8)+'" y="'+(Y(a)+4)+'" text-anchor="end" class="nl3">'+a+'</text>'});
  for(let b=x0;b<=x1;b+=50)s+='<text x="'+X(b)+'" y="'+(h-8)+'" text-anchor="middle" class="nl3">'+b+'</text>';
  const avg=N.tiles.avgAge;s+='<line x1="'+L+'" x2="'+(w-R)+'" y1="'+Y(avg)+'" y2="'+Y(avg)+'" class="navg"/><text x="'+(w-R)+'" y="'+(Y(avg)-6)+'" text-anchor="end" class="nl3 g">average '+avg+'</text>';
  const mxA=N.life.reduce((a,b)=>b.age>a.age?b:a),mnA=N.life.reduce((a,b)=>b.age<a.age?b:a);
  N.life.forEach((d,i)=>{s+='<g class="ndot" data-go="'+d.id+'" role="button" aria-label="'+esc(d.name)+', '+d.b+' to '+d.d+', '+d.age+' years"><circle cx="'+X(d.b)+'" cy="'+Y(d.age)+'" r="18" fill="transparent"/><circle cx="'+X(d.b)+'" cy="'+Y(d.age)+'" r="6.5" fill="'+color(d.line)+'" stroke="#fbf6ea" stroke-width="1.5"><title>'+esc(d.name)+' ('+d.b+'–'+d.d+'): '+d.age+' years</title></circle></g>'});
  [mxA,mnA].forEach(d=>{const lx=X(d.b),anchor=lx>w*.6?'end':'start';s+='<text x="'+(lx+(anchor==='end'?-11:11))+'" y="'+(Y(d.age)+4)+'" text-anchor="'+anchor+'" class="nl2 s">'+esc(d.name.split(' ')[0])+', '+d.age+'</text>'});
  $('#n-life').innerHTML=S(w,h,'Years lived by birth year for '+N.life.length+' ancestors; average '+avg+' years',s)}}
 /* lines */
 {const w=wOf('n-lines');const tot=Object.values(N.lines).reduce((a,b)=>a+b,0);const rows=M.lines.filter(l=>N.lines[l.id]).map(l=>({id:l.id,label:l.label,n:N.lines[l.id]})).sort((a,b)=>b.n-a.n);let x=0,s='';
  rows.forEach((r,i)=>{const sw=(w-2*(rows.length-1))*r.n/tot;s+='<rect x="'+x.toFixed(1)+'" y="0" width="'+sw.toFixed(1)+'" height="26" rx="4" fill="'+color(r.id)+'" class="nseg" style="animation-delay:'+(i*60)+'ms"/>';x+=sw+2});
  $('#n-lines').innerHTML=S(w,26,'Ancestors by family line: '+rows.map(r=>r.label+' '+r.n).join(', '),s)+'<ul class="nleg">'+rows.map(r=>'<li><i style="background:'+color(r.id)+'"></i><span>'+esc(r.label)+'</span><b>'+r.n+'</b></li>').join('')+'</ul>'}
 /* confidence */
 {const w=wOf('n-conf');const C=N.conf,tot=C.CONFIRMED+C.LIKELY+C.LEAD;if(!tot){$('#n-conf').innerHTML=''}else{const cols={CONFIRMED:'#8db384',LIKELY:'#c9a45c',LEAD:'#c0726a'};const txt={CONFIRMED:'backed by a record, or two independent ones',LIKELY:'one good source, not yet double-checked',LEAD:'a clue to chase, never shown as fact'};let x=0,s='';
  ['CONFIRMED','LIKELY','LEAD'].forEach((k,i)=>{if(!C[k])return;const sw=(w-4)*C[k]/tot;s+='<rect x="'+x.toFixed(1)+'" y="0" width="'+sw.toFixed(1)+'" height="26" rx="4" fill="'+cols[k]+'" class="nseg" style="animation-delay:'+(i*80)+'ms"/>';x+=sw+2});
  $('#n-conf').innerHTML=S(w,26,'Facts by confidence: '+['CONFIRMED','LIKELY','LEAD'].map(k=>k+' '+C[k]).join(', '),s)+'<ul class="nleg">'+['CONFIRMED','LIKELY','LEAD'].map(k=>'<li><i style="background:'+cols[k]+'"></i><span><b class="k">'+k.charAt(0)+k.slice(1).toLowerCase()+'</b> &middot; '+txt[k]+'</span><b>'+C[k]+'</b></li>').join('')+'</ul>'}}
 /* migration */
 {const w=wOf('n-mig'),h=w<480?230:280,L=30,R=6,Tm=22,B=26;const G=['New Hampshire','Mass., R.I. & Conn.','Québec & Canada','England & Ireland','Elsewhere'];const GC={'New Hampshire':'#6f86a6','Mass., R.I. & Conn.':'#a35d55','Québec & Canada':'#8a6d8c','England & Ireland':'#5f8c8a','Elsewhere':'#a59d8c'};
  const mx=Math.max.apply(null,N.migration.map(m=>G.reduce((a,g)=>a+(m.groups[g]||0),0)));const colw=(w-L-R)/N.migration.length,bw=Math.min(54,colw*.62);const Y=n=>Tm+(h-Tm-B)*(1-n/mx);let s='';
  const stp=mx>20?10:5;const tk=[];for(let q=0;q<=mx;q+=stp)tk.push(q);tk.forEach(n=>{s+='<line x1="'+L+'" x2="'+(w-R)+'" y1="'+Y(n)+'" y2="'+Y(n)+'" class="ngrid-l"/><text x="'+(L-7)+'" y="'+(Y(n)+4)+'" text-anchor="end" class="nl3">'+n+'</text>'});
  N.migration.forEach((m,i)=>{const cx=L+colw*i+colw/2;let acc=0;G.forEach(g=>{const n=m.groups[g]||0;if(!n)return;const y1=Y(acc+n),y2=Y(acc);s+='<rect x="'+(cx-bw/2).toFixed(1)+'" y="'+y1.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+Math.max(1,y2-y1-1.5).toFixed(1)+'" rx="2.5" fill="'+GC[g]+'" class="nseg v" style="animation-delay:'+(i*70)+'ms"><title>'+g+': '+n+'</title></rect>';acc+=n});
   s+='<text x="'+cx+'" y="'+(Y(acc)-6)+'" text-anchor="middle" class="nl2">'+acc+'</text><text x="'+cx+'" y="'+(h-8)+'" text-anchor="middle" class="nl3">'+m.start+'</text>'});
  $('#n-mig').innerHTML=S(w,h,'Recorded life events by 50-year span and region',s)+'<ul class="nleg row">'+G.filter(g=>N.migration.some(m=>m.groups[g])).map(g=>'<li><i style="background:'+GC[g]+'"></i><span>'+g+'</span></li>').join('')+'</ul>'}
}
/* ---------- intro ---------- */
function intro(){const seen=localStorage.getItem('lfm3-intro');const want=location.hash.includes('intro');if((seen||STILL)&&!want)return;const i=$('#intro');
 i.innerHTML='<div class="icard"><h2>Welcome</h2><p>'+esc((M.meta&&M.meta.title)||'Your family')+' is drawn as a map: the center person, then each generation further back.</p><ol class="isteps"><li><b>1</b><span>Start in the middle. Each ring outward is one generation back.</span></li><li><b>2</b><span>Tap anyone to open their story, photos and records. Tap a <strong>+</strong> bubble to see their brothers and sisters.</span></li><li><b>3</b><span>Try <strong>Timeline</strong> for when everyone lived and <strong>Places</strong> to see who came from where.</span></li><li><b>4</b><span>Press <strong>Story mode</strong> for a walk back through the family, or <strong>Year</strong> to see who was alive in any year.</span></li></ol><button class="ibtn" id="ibtn">Start exploring</button></div>';
 i.classList.add('on');$('#ibtn').onclick=()=>{i.classList.remove('on');localStorage.setItem('lfm3-intro','1')}}
/* ---------- lightbox ---------- */
const LB={i:0,list:[],z:1,x:0,y:0,pts:new Map(),pd:0,sx:0,sy:0};
function lbApply(){$('#lbimg').style.transform='translate('+LB.x+'px,'+LB.y+'px) scale('+LB.z+')'}
function lbShow(){const p=LB.list[LB.i];if(!p)return;LB.z=1;LB.x=0;LB.y=0;lbApply();const im=$('#lbimg');im.style.height='';im.onload=()=>{const st=$('#lbstage');if(im.naturalHeight<380)im.style.height=Math.min((st.clientHeight-70)*.8,im.naturalHeight*3)+'px'};im.src=p.src;im.alt=p.caption||photoCredit(p);$('#lbcap').textContent=p.caption||'';
 const cred=photoCredit(p);const s=p.s&&M.sources?M.sources[p.s]:null;let srcHtml=cred?esc(cred):'';if(!cred&&(s||p.s))srcHtml='Source '+esc(p.s)+(s?': '+(s.url?'<a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.title)+'</a>':esc(s.title)):'');$('#lbsrc').innerHTML=srcHtml;$('#lbcount').textContent=(LB.i+1)+' / '+LB.list.length;const m=LB.list.length>1;$('#lbprev').classList.toggle('hide',!m);$('#lbnext').classList.toggle('hide',!m)}
function lbOpen(list,i){if(!list||!list.length)return;LB.list=list;LB.i=i;$('#lb').classList.add('open');lbShow()}
function lbClose(){$('#lb').classList.remove('open')}
function lbStep(d){if(LB.list.length<2)return;LB.i=(LB.i+d+LB.list.length)%LB.list.length;lbShow()}
function lbInit(){const st=$('#lbstage');$('#lbclose').onclick=lbClose;$('#lbprev').onclick=()=>lbStep(-1);$('#lbnext').onclick=()=>lbStep(1);
 document.addEventListener('keydown',e=>{if(!$('#lb').classList.contains('open'))return;if(e.key==='Escape')lbClose();else if(e.key==='ArrowLeft')lbStep(-1);else if(e.key==='ArrowRight')lbStep(1)});
 st.addEventListener('wheel',e=>{e.preventDefault();LB.z=Math.min(Math.max(LB.z*Math.exp(-e.deltaY*.0018),1),6);if(LB.z===1){LB.x=0;LB.y=0}lbApply()},{passive:false});
 st.addEventListener('dblclick',()=>{LB.z=LB.z>1?1:2.5;LB.x=0;LB.y=0;lbApply()});
 st.addEventListener('pointerdown',e=>{st.setPointerCapture(e.pointerId);LB.pts.set(e.pointerId,{x:e.clientX,y:e.clientY});LB.sx=e.clientX;LB.sy=e.clientY;if(LB.pts.size===2){const[a,b]=[...LB.pts.values()];LB.pd=Math.hypot(a.x-b.x,a.y-b.y)}});
 st.addEventListener('pointermove',e=>{const p=LB.pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;if(LB.pts.size===2){const[a,b]=[...LB.pts.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(LB.pd)LB.z=Math.min(Math.max(LB.z*d/LB.pd,1),6);LB.pd=d;if(LB.z===1){LB.x=0;LB.y=0}lbApply()}else if(LB.z>1){LB.x+=dx;LB.y+=dy;lbApply()}});
 const end=e=>{const p=LB.pts.get(e.pointerId);LB.pts.delete(e.pointerId);if(LB.pts.size<2)LB.pd=0;if(!p)return;if(!LB.pts.size&&LB.z===1&&e.type==='pointerup'){const dx=e.clientX-LB.sx,dy=e.clientY-LB.sy;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.3)lbStep(dx<0?1:-1);else if(Math.abs(dx)<6&&Math.abs(dy)<6&&e.target.id!=='lbimg')lbClose()}};
 st.addEventListener('pointerup',end);st.addEventListener('pointercancel',end);
 const q=new URLSearchParams(location.hash.split('?')[1]||'');if(q.get('lb')){setTimeout(()=>{const n=M.P[q.get('lb')];if(n)lbOpen(n.photos,+(q.get('i')||0))},200)}
 if(q.get('open')){q.get('open').split(',').forEach(i=>{OPEN.add(i);GROW[i]=1});if(q.get('fly')){const n=M.P[q.get('fly')];TREE.x=n.x;TREE.y=n.y;TREE.z=+(q.get('z')||.9)}TREE.req()}}
/* ================= v4: alive ================= */
const REDUCED=matchMedia('(prefers-reduced-motion: reduce)').matches;const CALM=STILL||REDUCED;
let REVEAL=1,YEAR=null,YRS={},TOUR=null;
const NEW5=new Set();
function v4yrs(){YRS={};(M.events||[]).forEach(e=>{if(!e||!e.person)return;const y=YRS[e.person]||(YRS[e.person]={});if(e.type==='birth'&&e.year&&!y.b)y.b=e.year;if(e.type==='death'&&e.year&&!y.d)y.d=e.year});
 Object.values(M.P).forEach(n=>{if(n.living){const y=YRS[n.id]||(YRS[n.id]={});y.living=1}});}
function alive(id,Y){const y=YRS[id];if(!y)return false;if(y.living&&!y.b)return Y>=1950;if(!y.b)return false;if(Y<y.b)return false;if(y.d)return Y<=y.d;return y.living?true:Y<=y.b+85}
function revealStart(){if(CALM){REVEAL=1;return}REVEAL=0;if(!localStorage.getItem('lfm3-intro')){const w=setInterval(()=>{if(localStorage.getItem('lfm3-intro')){clearInterval(w);revealStart()}},200);return}const t0=performance.now();const st=n=>{REVEAL=Math.min(1,(n-t0)/2800);TREE.req();if(REVEAL<1)requestAnimationFrame(st)};requestAnimationFrame(st)}
function rvG(g){return Math.max(0,Math.min(1,REVEAL*(M.rings.length+1.2)-(g||0)))}
const backOut=t=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)};
/* focus: re-center on a person with parents above, child below */
function focusOn(id,ms){const n=M.P[id];if(!n||n.x==null)return;const ids=[id].concat(n.parents||[]).concat((n.children||[]).filter(c=>M.P[c]&&M.P[c].kind!=='sibling'));
 const pts=ids.map(i=>M.P[i]).filter(p=>p&&p.x!=null);let x0=Math.min(...pts.map(p=>p.x)),x1=Math.max(...pts.map(p=>p.x)),y0=Math.min(...pts.map(p=>p.y)),y1=Math.max(...pts.map(p=>p.y));
 const W=innerWidth,H=innerHeight-(isMobile()?300:220);const z=Math.min(1.6,Math.max(.32,Math.min(W/(x1-x0+260),H/(y1-y0+240))));TREE.fly((x0+x1)/2,(y0+y1)/2+(isMobile()?70/z:0),z,ms||850)}
/* story mode */
function tourList(){const out=[];const seen=new Set();const walk=i=>{if(seen.has(i)||!M.P[i])return;seen.add(i);out.push(i);(M.P[i].parents||[]).forEach(walk)};walk(FOCUS);return out}
function firstLine(n){const f=(n.fun||[]).find(x=>x.c)||(n.fun||[])[0];const b=(n.livebio||n.bio||'').split(/(?<=[.!?])\s+/).slice(0,2).join(' ');return b.length>40?b.slice(0,260)+(b.length>260?'…':''):(f?f.v:b)}
function tourShow(){const T=TOUR;const id=T.list[T.i];const n=M.P[id];SEL=id;crumbs();focusOn(id,1100);TREE.req();
 const pp=portrait(n);const c=color(n.line);
 $('#story').innerHTML='<div class="stc" style="--c:'+c+'"><div class="stph">'+(pp?'<img loading="lazy" decoding="async" src="'+pp.src+'" alt="">':'<b>'+esc(initials(n))+'</b>')+'</div><div class="sttx"><small>'+(T.i+1)+' of '+T.list.length+' · '+esc(n.relation||'')+'</small><h3>'+esc(n.name)+'</h3>'+(n.years&&!n.living?'<div class="sty">'+esc(n.years)+'</div>':'')+'<p>'+esc(firstLine(n))+'</p></div>'+
 '<div class="stbtn"><button data-s="back" aria-label="Back"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><button data-s="play" aria-label="Play or pause">'+(T.play?'<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>':'<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>')+'</button><button data-s="next" aria-label="Next"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button><button data-s="open">Story</button><button data-s="x" aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><i class="stprog" style="width:'+((T.i+1)/T.list.length*100)+'%"></i></div>';
 $('#story').classList.add('on');clearTimeout(T.tm);if(T.play)T.tm=setTimeout(()=>{if(TOUR&&TOUR.i<TOUR.list.length-1){TOUR.i++;tourShow()}else if(TOUR){TOUR.play=false;tourShow()}},7000)}
function tourStart(i){closeProfile&&closeProfile();TOUR={list:tourList(),i:i||0,play:!STILL};tourShow()}
function tourEnd(){if(!TOUR)return;clearTimeout(TOUR.tm);TOUR=null;$('#story').classList.remove('on')}
/* year scrubber */
function yearSet(y){YEAR=y;const ids=Object.keys(M.P).filter(i=>M.P[i].kind!=='sibling'&&alive(i,y));$('#yrlab').innerHTML='<b>'+y+'</b> '+ids.length+' alive';if(TREE)TREE.req();if(MAPC)MAPC.req()}
function yearPlaces(){if(YEAR==null)return null;const act=new Set();Object.keys(M.P).forEach(id=>{if(!alive(id,YEAR))return;const ev=M.events.filter(e=>e.person===id&&e.year&&e.year<=YEAR&&e.place&&e.type!=='death').sort((a,b)=>b.year-a.year)[0];if(ev)act.add(ev.place)});return act}
function v4init(){v4yrs();
 const yb=$('#yearbar'),inp=$('#yr');const ys=Object.values(YRS).map(y=>y.b).filter(Boolean);if(!ys.length)ys.push(1800);inp.min=Math.min(...ys);inp.max=Math.max(2026,...ys);inp.value=Math.min(1900,+inp.max);
 inp.oninput=()=>yearSet(+inp.value);
 $('#yearbtn').onclick=()=>{const on=!yb.classList.contains('on');yb.classList.toggle('on',on);$('#yearbtn').classList.toggle('on',on);if(on){tourEnd();yearSet(+inp.value)}else{YEAR=null;TREE&&TREE.req();MAPC&&MAPC.req()}};
 $('#yrplay').onclick=()=>{if(yb.dataset.run){delete yb.dataset.run;return}yb.dataset.run=1;let y=+inp.min;const st=()=>{if(!yb.dataset.run||!yb.classList.contains('on'))return;y+=2;if(y>2026){delete yb.dataset.run;return}inp.value=y;yearSet(y);setTimeout(st,120)};st()};
 $('#storybtn').onclick=()=>TOUR?tourEnd():tourStart(0);
 $('#story').onclick=e=>{const b=e.target.closest('[data-s]');if(!b||!TOUR)return;const s=b.dataset.s;if(s==='x')return tourEnd();if(s==='open')return go(TOUR.list[TOUR.i]);if(s==='play'){TOUR.play=!TOUR.play}if(s==='next'&&TOUR.i<TOUR.list.length-1)TOUR.i++;if(s==='back'&&TOUR.i>0)TOUR.i--;tourShow()};
 // swipe: story card left/right, profile sheet down, tree edge back
 let sx=0,sy=0;const st=$('#story');st.addEventListener('touchstart',e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});st.addEventListener('touchend',e=>{if(!TOUR)return;const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>50){if(dx<0&&TOUR.i<TOUR.list.length-1)TOUR.i++;else if(dx>0&&TOUR.i>0)TOUR.i--;tourShow()}});
 const pr=$('#profile'),ps=$('#pscroll');let py=0,pd=0;pr.addEventListener('touchstart',e=>{py=e.touches[0].clientY;pd=ps.scrollTop},{passive:true});pr.addEventListener('touchmove',e=>{const d=e.touches[0].clientY-py;if(pd<=0&&ps.scrollTop<=0&&d>0&&isMobile()){pr.style.transform='translateY('+d*.8+'px)'}},{passive:true});pr.addEventListener('touchend',e=>{const d=e.changedTouches[0].clientY-py;pr.style.transform='';if(pd<=0&&ps.scrollTop<=0&&d>110&&isMobile())history.back()});
 let ex=null;document.addEventListener('touchstart',e=>{const t=e.touches[0];ex=t.clientX<24?t.clientX:null},{passive:true});document.addEventListener('touchend',e=>{if(ex!=null&&e.changedTouches[0].clientX-ex>80)history.back();ex=null},{passive:true});
 // parallax + view flag
 ps.addEventListener('scroll',()=>{const h=ps.querySelector('.hero');if(h&&!CALM)h.style.setProperty('--par',Math.min(ps.scrollTop,400)*.35+'px')},{passive:true});
 const vf=()=>{const v=(location.hash.split('?')[0].split('/')[1]||'tree');document.body.dataset.view=v==='p'?document.body.dataset.view||'tree':v;if(v!=='tree')tourEnd()};addEventListener('hashchange',vf);vf();
 if(location.hash.includes('tour'))setTimeout(()=>tourStart(+(new URLSearchParams(location.hash.split('?')[1]||'').get('ti')||0)),300);
 if(location.hash.includes('year='))setTimeout(()=>{const y=+new URLSearchParams(location.hash.split('?')[1]).get('year');yb.classList.add('on');$('#yearbtn').classList.add('on');inp.value=y;yearSet(y)},300);
}

window.rootsBoot=boot;
let JP=null;function jplay(){if(JP){clearTimeout(JP);JP=null;document.querySelector('.jplay').innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M8 5v14l11-7z" fill="currentColor"/></svg> Play the journeys';return}let k=0;document.querySelector('.jplay').innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg> Pause';const step=()=>{const c=document.querySelectorAll('.jcard')[k%M.journeys.length];if(c){c.click();c.scrollIntoView({behavior:CALM?'auto':'smooth',block:'nearest'})}k++;JP=setTimeout(step,4200)};step()}

/* a11y-v6: keyboard access for clickable cards and chart dots */
(function(){const mark=()=>{document.querySelectorAll('[data-go]:not(a):not(button):not([tabindex]),[data-j]:not(button):not([tabindex])').forEach(e=>{e.setAttribute('tabindex','0');e.setAttribute('role','button')})};let t=0;new MutationObserver(()=>{clearTimeout(t);t=setTimeout(mark,60)}).observe(document.body,{childList:true,subtree:true});
 document.addEventListener('keydown',e=>{const t=e.target;if((e.key==='Enter'||e.key===' ')&&t&&t.getAttribute&&t.getAttribute('role')==='button'&&(t.hasAttribute('data-go')||t.hasAttribute('data-j'))){e.preventDefault();t.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}))}});mark()})();
