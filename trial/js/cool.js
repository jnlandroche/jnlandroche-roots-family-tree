'use strict';
/* Landroche Family Map - v6 "cool": living background, lineage light-up, mini-map, search, gentle depth.
   Everything here is cosmetic and degrades quietly: reduced motion = still frame, hidden tab = paused. */
(function(){
const REDUCED=matchMedia('(prefers-reduced-motion: reduce)').matches,STILLQ=location.hash.includes('still'),CALMQ=REDUCED||STILLQ;
const q=s=>document.querySelector(s),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const coarse=matchMedia('(pointer:coarse)').matches,LOW=coarse||innerWidth<=860;
function mul(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const view=()=>document.body.dataset.view||'tree';
let ptr={x:innerWidth*.5,y:innerHeight*.45,t:-1e9,on:false},tilt={x:0,y:0,has:false};
addEventListener('pointermove',e=>{ptr.x=e.clientX;ptr.y=e.clientY;ptr.t=performance.now();ptr.on=true;ptr.mouse=e.pointerType==='mouse'},{passive:true});
addEventListener('pointerdown',e=>{ptr.x=e.clientX;ptr.y=e.clientY;ptr.t=performance.now();ptr.on=true},{passive:true});
if(!CALMQ&&typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission!=='function'){addEventListener('deviceorientation',e=>{if(e.gamma==null)return;tilt.x=clamp(e.gamma/28,-1,1);tilt.y=clamp(((e.beta||0)-50)/28,-1,1);tilt.has=true},{passive:true})}
function ready(f){const t=setInterval(()=>{if(typeof M!=='undefined'&&M&&M.P&&typeof TREE!=='undefined'&&TREE&&TREE.req&&q('#v-tree')&&q('.zoom')){clearInterval(t);f()}},60)}

/* ---------- 1. background: contour tile, rings, dust, light ---------- */
let cv,ctx,W=0,H=0,dpr=1,tilePat=null,tileHi=null,tileT=640,lc=null,lctx=null,sprite=null,motes=[];
function sizeBg(){dpr=Math.min(devicePixelRatio||1,LOW?1.5:2);W=innerWidth;H=innerHeight;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);cv.style.width=W+'px';cv.style.height=H+'px';
 if(lc){lc.width=Math.ceil(W/2);lc.height=Math.ceil(H/2)}}
function makeSprite(){const c=document.createElement('canvas');c.width=c.height=48;const g=c.getContext('2d');const gr=g.createRadialGradient(24,24,0,24,24,24);gr.addColorStop(0,'rgba(240,213,143,1)');gr.addColorStop(.25,'rgba(224,190,115,.55)');gr.addColorStop(1,'rgba(201,164,92,0)');g.fillStyle=gr;g.fillRect(0,0,48,48);return c}
function makeTiles(){const T=tileT,S=dpr>1.25?2:1,N=112,rnd=mul(1887),lat={};[3,6,12].forEach(L=>{const a=new Float32Array(L*L);for(let i=0;i<L*L;i++)a[i]=rnd();lat[L]=a});
 const sm=t=>t*t*(3-2*t),sample=(L,x,y)=>{x*=L;y*=L;const xi=Math.floor(x),yi=Math.floor(y),fx=sm(x-xi),fy=sm(y-yi),g=(i,j)=>lat[L][(((j%L)+L)%L)*L+(((i%L)+L)%L)];return(g(xi,yi)*(1-fx)+g(xi+1,yi)*fx)*(1-fy)+(g(xi,yi+1)*(1-fx)+g(xi+1,yi+1)*fx)*fy};
 const f=new Float32Array((N+1)*(N+1));for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const u=(i%N)/N,v=(j%N)/N;f[j*(N+1)+i]=.55*sample(3,u,v)+.3*sample(6,u,v)+.15*sample(12,u,v)}
 const cell=T/N,mk=(minor,major,lw)=>{const c=document.createElement('canvas');c.width=c.height=T*S;const g=c.getContext('2d');g.scale(S,S);g.lineWidth=lw;
  for(let li=0;li<11;li++){const lv=.3+li*.04,isMajor=li%3===0;g.strokeStyle=isMajor?major:minor;g.beginPath();
   for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=f[j*(N+1)+i],b=f[j*(N+1)+i+1],c2=f[(j+1)*(N+1)+i+1],d=f[(j+1)*(N+1)+i];const x=i*cell,y=j*cell,pts=[];
    const cr=(v0,v1,x0,y0,x1,y1)=>{if((v0<lv)!==(v1<lv)){const t=(lv-v0)/(v1-v0);pts.push([x0+(x1-x0)*t,y0+(y1-y0)*t])}else pts.push(null)};
    cr(a,b,x,y,x+cell,y);cr(b,c2,x+cell,y,x+cell,y+cell);cr(d,c2,x,y+cell,x+cell,y+cell);cr(a,d,x,y,x,y+cell);
    const k=pts.filter(Boolean);if(k.length===2){g.moveTo(k[0][0],k[0][1]);g.lineTo(k[1][0],k[1][1])}else if(k.length===4){g.moveTo(pts[0][0],pts[0][1]);g.lineTo(pts[3][0],pts[3][1]);g.moveTo(pts[1][0],pts[1][1]);g.lineTo(pts[2][0],pts[2][1])}}
   g.stroke()}return c};
 const base=mk('rgba(201,164,92,.055)','rgba(201,164,92,.10)',.8),hi=mk('rgba(235,205,140,.20)','rgba(240,215,150,.42)',1);
 tilePat=ctx.createPattern(base,'repeat');tilePat.setTransform&&tilePat.setTransform(new DOMMatrix().scale(1/S));
 if(lctx){tileHi=lctx.createPattern(hi,'repeat');tileHi.setTransform&&tileHi.setTransform(new DOMMatrix().scale(1/S))}}
function seedMotes(){const r=mul(42),n=LOW?34:68;motes=[];for(let i=0;i<n;i++){const d=.2+r()*.8;motes.push({x:r(),y:r(),d,r:(.8+r()*1.7)*(.5+d*.7),ph:r()*6.28,sp:.5+r(),bk:r()<.12,a:.25+r()*.5})}}
function bgInit(){const host=q('.bg');cv=document.createElement('canvas');cv.id='bgfx';cv.setAttribute('aria-hidden','true');host.appendChild(cv);ctx=cv.getContext('2d');
 const v=document.createElement('div');v.className='bgvig';host.appendChild(v);
 if(!LOW){lc=document.createElement('canvas');lctx=lc.getContext('2d')}
 sprite=makeSprite();seedMotes();sizeBg();setTimeout(()=>{makeTiles();draw(performance.now(),0)},30);
 let rt=0;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{sizeBg();if(!lc&&false)0;makeTiles();draw(performance.now(),0)},150)})}
const wrap=(v,m)=>((v%m)+m)%m;
let camX=0,camY=0,lx=innerWidth*.5,ly=innerHeight*.4,rotAt=0;
function draw(now,dt){if(!ctx)return;const R=M.rings,C=TREE,tv=view()==='tree';
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
 // camera parallax (gentle: the world slides under the paper)
 const tx=tv?-C.x*C.z:camX,ty=tv?-C.y*C.z:camY;camX+=(tx-camX)*(dt?.2:1);camY+=(ty-camY)*(dt?.2:1);
 const px=(ptr.x/W-.5)*(ptr.on?1:0)+tilt.x*.5,py=(ptr.y/H-.5)*(ptr.on?1:0)+tilt.y*.5;
 // 1 contour paper
 if(tilePat){ctx.save();const ox=wrap(camX*.18-px*22,tileT),oy=wrap(camY*.18-py*22,tileT);ctx.translate(ox,oy);ctx.fillStyle=tilePat;ctx.fillRect(-tileT,-tileT,W+tileT*2,H+tileT*2);ctx.restore()}
 // 2 light that follows the pointer (or tilt, or drifts slowly)
 const idle=clamp((now-ptr.t-3000)/3500,0,1),t=now/1000;let tx2=ptr.x,ty2=ptr.y;
 if(tilt.has){tx2=W*(.5+tilt.x*.38);ty2=H*(.5+tilt.y*.3)}else if(!ptr.on||idle>0){const dx=W*(.5+.2*Math.sin(t/9)),dy=H*(.45+.14*Math.cos(t/7));tx2=tx2+(dx-tx2)*(ptr.on?idle:1);ty2=ty2+(dy-ty2)*(ptr.on?idle:1)}
 lx+=(tx2-lx)*(dt?.09:1);ly+=(ty2-ly)*(dt?.09:1);
 const lr=LOW?230:330;
 if(lctx&&tileHi){lctx.setTransform(1,0,0,1,0,0);lctx.clearRect(0,0,lc.width,lc.height);lctx.save();lctx.scale(.5,.5);lctx.translate(wrap(camX*.18-px*22,tileT),wrap(camY*.18-py*22,tileT));lctx.fillStyle=tileHi;lctx.fillRect(-tileT,-tileT,W+tileT*2,H+tileT*2);lctx.restore();
  lctx.globalCompositeOperation='destination-in';const g=lctx.createRadialGradient(lx/2,ly/2,0,lx/2,ly/2,lr*.62);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(1,'rgba(0,0,0,0)');lctx.fillStyle=g;lctx.fillRect(0,0,lc.width,lc.height);lctx.globalCompositeOperation='source-over';
  ctx.globalAlpha=.9;ctx.drawImage(lc,0,0,W,H);ctx.globalAlpha=1}
 ctx.globalCompositeOperation='lighter';{const g=ctx.createRadialGradient(lx,ly,0,lx,ly,lr);g.addColorStop(0,'rgba(214,176,98,.085)');g.addColorStop(.5,'rgba(190,150,80,.035)');g.addColorStop(1,'rgba(190,150,80,0)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)}ctx.globalCompositeOperation='source-over';
 // 3 astrolabe rings that live under the fan and move with it
 if(tv&&R&&C.z){const vr=q('#treevp').getBoundingClientRect(),cx=vr.left+vr.width/2-C.x*C.z,cy=vr.top+vr.height/2-C.y*C.z,z=C.z,last=R[R.length-1],rr=(last+(last-R[R.length-2])*.9)*z;
  if(cx>-rr*2&&cx<W+rr*2){const gl=ctx.createRadialGradient(cx,cy,0,cx,cy,R[2]*z*1.6);const br=.5+.5*Math.sin(t/3.2);gl.addColorStop(0,'rgba(214,176,98,'+(.10+.04*br).toFixed(3)+')');gl.addColorStop(1,'rgba(214,176,98,0)');ctx.fillStyle=gl;ctx.fillRect(0,0,W,H);
   ctx.lineWidth=1;ctx.strokeStyle='rgba(214,176,98,.085)';ctx.beginPath();for(let g=1;g<R.length;g++){const r=R[g]*z;if(r<10||r>6000)continue;ctx.moveTo(cx+r,cy);ctx.arc(cx,cy,r,0,6.2832)}ctx.stroke();
   if(rr<6000){ctx.strokeStyle='rgba(214,176,98,.16)';ctx.beginPath();ctx.arc(cx,cy,rr,0,6.2832);ctx.stroke();
    const rot=CALMQ?0:now*1e-5;ctx.strokeStyle='rgba(214,176,98,.2)';ctx.beginPath();const sc=clamp(z,.55,1.3);
    for(let i=0;i<180;i++){const a=i*Math.PI/90+rot,len=(i%15===0?13:i%5===0?7.5:3.6)*sc,c=Math.cos(a),s=Math.sin(a);ctx.moveTo(cx+c*rr,cy+s*rr);ctx.lineTo(cx+c*(rr+len),cy+s*(rr+len))}ctx.stroke();
    ctx.fillStyle='rgba(224,190,115,.5)';for(let i=0;i<4;i++){const a=i*Math.PI/2+rot*1.0,c=Math.cos(a),s=Math.sin(a),x=cx+c*(rr+22*sc),y=cy+s*(rr+22*sc);ctx.beginPath();ctx.moveTo(x+c*6*sc,y+s*6*sc);ctx.lineTo(x-s*3.5*sc,y+c*3.5*sc);ctx.lineTo(x-c*6*sc,y-s*6*sc);ctx.lineTo(x+s*3.5*sc,y-c*3.5*sc);ctx.fill()}
    ctx.strokeStyle='rgba(214,176,98,.05)';ctx.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4+rot*.5;ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}ctx.stroke()}}}
 // 4 gold dust in three depths
 const mw=W+80,mh=H+80;for(const m of motes){const dd=m.d;let x=m.x*mw+Math.sin(t*.25*m.sp+m.ph)*16*dd-camX*dd*.32-px*dd*26,y=m.y*mh-(CALMQ?0:t*5*dd)+Math.cos(t*.2*m.sp+m.ph)*10*dd-camY*dd*.32-py*dd*26;x=wrap(x+40,mw)-40;y=wrap(y+40,mh)-40;
  const tw=CALMQ?.8:.62+.38*Math.sin(t*.9*m.sp+m.ph),s=m.bk?m.r*9:m.r*4.6;ctx.globalAlpha=(m.bk?.1:m.a)*tw*(.6+.4*dd);ctx.drawImage(sprite,x-s/2,y-s/2,s,s)}
 ctx.globalAlpha=1}

/* ---------- 2. tilt, flow, hover, minimap bookkeeping (one shared loop) ---------- */
let tsvg,tcx=null,tcy=null,tvx=0,tvy=0,rx=0,ry=0,mmSig='',mm=null;
function frame(now,dt){draw(now,dt);const C=TREE;
 // flow: dashes travel along the lit line toward Kennedy
 if(!CALMQ){FLOWT=now;if(view()==='tree'){const fl=tsvg.querySelectorAll('.flow');if(fl.length){const o=(now*.035/C.z).toFixed(2);for(let i=0;i<fl.length;i++)fl[i].setAttribute('stroke-dashoffset',o)}}}
 // depth: the fan leans slightly into a drag, and eases back
 if(tcx!=null&&dt>0){tvx+=((C.x-tcx)*C.z/dt-tvx)*.25;tvy+=((C.y-tcy)*C.z/dt-tvy)*.25}tcx=C.x;tcy=C.y;
 if(!CALMQ&&tsvg){let trx=0,try_=0;if(view()==='tree'){try_=clamp(tvx*1.7,-3.2,3.2);trx=clamp(-tvy*1.7,-3.2,3.2);
   if(ptr.mouse&&!coarse){const act=clamp(1-(now-ptr.t-250)/900,0,1);trx+=-(ptr.y/H-.5)*2.4*act;try_+=(ptr.x/W-.5)*2.4*act}}
  rx+=(trx-rx)*.14;ry+=(try_-ry)*.14;
  if(Math.abs(rx)<.03&&Math.abs(ry)<.03&&Math.abs(trx)<.03&&Math.abs(try_)<.03){if(tsvg.style.transform)tsvg.style.transform=''}else tsvg.style.transform='perspective(1500px) rotateX('+rx.toFixed(2)+'deg) rotateY('+ry.toFixed(2)+'deg)'}
 document.body.classList.toggle('pf-open',q('#profile').getAttribute('aria-hidden')==='false'||q('#profile').classList.contains('on')||q('#profile').classList.contains('open'));
 if(mm)mm.draw()}

/* ---------- 3. mini-map ---------- */
function mmInit(){const box=document.createElement('div');box.className='mini';box.innerHTML='<canvas aria-hidden="true"></canvas><button class="minx" aria-label="Hide mini-map" aria-expanded="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/></svg></button><span class="minl">You are here</span>';
 q('#v-tree').appendChild(box);const c=box.querySelector('canvas'),g=c.getContext('2d'),btn=box.querySelector('button');
 if(localStorage.getItem('lfm6-mini')==='0'){box.classList.add('min');btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-label','Show mini-map')}
 btn.onclick=()=>{const m=box.classList.toggle('min');btn.setAttribute('aria-expanded',m?'false':'true');btn.setAttribute('aria-label',m?'Show mini-map':'Hide mini-map');localStorage.setItem('lfm6-mini',m?'0':'1')};
 let S=0,sc=1,Rmax=1;const vp=q('#treevp');
 const dot=n=>n.kind!=='sibling'&&n.kind!=='child'&&n.x!=null;
 function size(){const d=Math.min(devicePixelRatio||1,2);S=box.clientWidth||150;c.width=c.height=Math.round(S*d);c.style.width=c.style.height=S+'px';g.setTransform(d,0,0,d,0,0);const R=M.rings;Rmax=R[R.length-1]+(R[R.length-1]-R[R.length-2])*.7;sc=(S/2-5)/Rmax;mmSig=''}
 addEventListener('resize',size);
 mm={draw(){if(view()!=='tree'||box.classList.contains('min'))return;if(!S)size();const C=TREE,sig=[C.x|0,C.y|0,(C.z*100)|0,SEL,OPEN.size,innerWidth,innerHeight].join();if(sig===mmSig)return;mmSig=sig;
  const R=M.rings;g.clearRect(0,0,S,S);g.save();g.translate(S/2,S/2);g.beginPath();g.arc(0,0,S/2-1,0,6.2832);g.fillStyle='rgba(12,17,27,.78)';g.fill();g.save();g.clip();
  g.strokeStyle='rgba(214,176,98,.2)';for(let i=1;i<R.length;i++){g.beginPath();g.arc(0,0,R[i]*sc,0,6.2832);g.stroke()}
  const P=M.P,sel=P[SEL],path=new Set(sel?sel.path||[]:[]);
  const up=i=>{path.add(i);((P[i]||{}).parents||[]).forEach(up)};if(sel&&sel.kind!=='sibling')up(SEL);
  g.lineWidth=1.4;g.strokeStyle='rgba(246,230,180,.85)';g.beginPath();Object.values(P).forEach(n=>{if(!dot(n)||!path.has(n.id))return;(n.parents||[]).forEach(pid=>{const p=P[pid];if(p&&path.has(pid)){g.moveTo(n.x*sc,n.y*sc);g.lineTo(p.x*sc,p.y*sc)}})});g.stroke();
  Object.values(P).forEach(n=>{if(!dot(n))return;const on=path.has(n.id);g.beginPath();g.arc(n.x*sc,n.y*sc,n.id===FOCUS?3.6:on?2.5:1.7,0,6.2832);g.fillStyle=n.id===FOCUS?'#d9bd7c':on?'#f6e6b4':color(n.line);g.globalAlpha=on||n.id===FOCUS?1:.75;g.fill()});g.globalAlpha=1;
  if(sel&&sel.x!=null){g.beginPath();g.arc(sel.x*sc,sel.y*sc,5.2,0,6.2832);g.strokeStyle='#fbf6ea';g.lineWidth=1.6;g.stroke()}
  // what you are looking at
  const vw=vp.clientWidth/C.z*sc,vh=vp.clientHeight/C.z*sc,vx=(C.x)*sc-vw/2,vy=(C.y)*sc-vh/2;g.beginPath();g.rect(vx,vy,vw,vh);g.fillStyle='rgba(214,176,98,.10)';g.fill();g.strokeStyle='#d9bd7c';g.lineWidth=1.6;g.stroke();g.restore();g.beginPath();g.arc(0,0,S/2-1,0,6.2832);g.strokeStyle='rgba(243,234,216,.28)';g.lineWidth=1;g.stroke();g.restore()}};
 const go=e=>{const r=c.getBoundingClientRect();TREE.stop();TREE.x=(e.clientX-r.left-S/2)/sc;TREE.y=(e.clientY-r.top-S/2)/sc;TREE.req()};
 c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);c.dataset.d=1;go(e);e.stopPropagation()});c.addEventListener('pointermove',e=>{if(c.dataset.d)go(e)});const end=()=>{delete c.dataset.d};c.addEventListener('pointerup',end);c.addEventListener('pointercancel',end);
 setTimeout(size,200)}

/* ---------- 4. hover light-up, tooltip, keyboard ---------- */
function hoverInit(){const vp=q('#treevp'),tip=document.createElement('div');tip.className='tip';tip.setAttribute('aria-hidden','true');document.body.appendChild(tip);
 let hid=null;vp.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||vp.classList.contains('drag')){return}const g=e.target.closest&&e.target.closest('[data-id]');const id=g?g.dataset.id:null;
  if(id!==hid){hid=id;const n=id&&M.P[id];setHover(n&&n.kind!=='sibling'&&n.kind!=='child'?id:null);
   if(n){tip.innerHTML='<b>'+esc(n.short?n.short.replace(/\s*\(.*?\)\s*/,' ').trim():n.name)+'</b><span>'+esc(n.relation||'')+(n.years&&!n.living?' · '+esc(n.years):'')+'</span>';tip.classList.add('on')}else tip.classList.remove('on')}
  if(id){tip.style.transform='translate('+Math.min(e.clientX+16,innerWidth-250)+'px,'+(e.clientY+18)+'px)'}});
 vp.addEventListener('pointerleave',()=>{hid=null;setHover(null);tip.classList.remove('on')});vp.addEventListener('pointerdown',()=>tip.classList.remove('on'));
 vp.tabIndex=0;vp.setAttribute('role','group');vp.setAttribute('aria-label','Family map. Arrow keys move, plus and minus zoom, zero returns to the center, slash searches.');
 vp.addEventListener('keydown',e=>{if(e.target!==vp||e.altKey||e.ctrlKey||e.metaKey)return;const C=TREE,st=90/C.z;let h=true;
  if(e.key==='ArrowLeft')C.x-=st;else if(e.key==='ArrowRight')C.x+=st;else if(e.key==='ArrowUp')C.y-=st;else if(e.key==='ArrowDown')C.y+=st;else if(e.key==='+'||e.key==='=')C.zoomTo(innerWidth/2,innerHeight/2,C.z*1.45,260);else if(e.key==='-'||e.key==='_')C.zoomTo(innerWidth/2,innerHeight/2,C.z/1.45,260);else if(e.key==='0'){SEL=FOCUS;crumbs();const hv=homeView();C.fly(hv.x,hv.y,hv.z)}else h=false;
  if(h){e.preventDefault();if(e.key.startsWith('Arrow')){C.stop()}C.req()}})}

/* ---------- 5. search ---------- */
function searchInit(){const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const btn=document.createElement('button');btn.id='fsbtn';btn.setAttribute('aria-label','Search for a person');btn.title='Search (press /)';btn.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>';q('.zoom').prepend(btn);
 const pan=document.createElement('div');pan.className='fsearch';pan.hidden=true;pan.innerHTML='<div class="fsbox" role="dialog" aria-modal="true" aria-label="Find a person"><div class="fsrow"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg><input id="fsq" type="search" role="combobox" aria-expanded="true" aria-controls="fslist" aria-autocomplete="list" aria-label="Search people" placeholder="Find a person or a year…" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"><button class="fsx" aria-label="Close search">Esc</button></div><ul id="fslist" role="listbox" aria-label="People"></ul><p class="fshint" id="fshint"></p></div>';document.body.appendChild(pan);
 const inp=pan.querySelector('#fsq'),list=pan.querySelector('#fslist'),hint=pan.querySelector('#fshint');
 const people=()=>Object.values(M.P).filter(n=>n.name&&n.x!=null).map(n=>({n,h:norm([n.name,n.short,n.relation,(n.living?'':n.years),(M.lineById[n.line]||{}).label].join(' '))}));
 let idx=null,cur=[],act=0;
 function results(qs){idx=idx||people();const t=norm(qs).split(/\s+/).filter(Boolean);if(!t.length){return idx.filter(o=>o.n.kind==='ancestor'&&(o.n.gen||0)<=3).sort((a,b)=>(a.n.gen||0)-(b.n.gen||0)).slice(0,9)}
  return idx.filter(o=>t.every(w=>o.h.includes(w))).map(o=>{const nm=norm(o.n.name);const sc=(nm.startsWith(t[0])?0:nm.includes(' '+t[0])?1:3)+(o.n.kind==='ancestor'?0:1)+(o.n.gen||0)*.05;return{...o,sc}}).sort((a,b)=>a.sc-b.sc).slice(0,24)}
 function paint(){cur=results(inp.value);act=Math.min(act,Math.max(cur.length-1,0));
  list.innerHTML=cur.map((o,i)=>{const n=o.n;return'<li role="option" id="fso'+i+'" data-i="'+i+'" aria-selected="'+(i===act)+'" class="'+(i===act?'on':'')+'"><span class="fsav">'+avHTML(n)+'</span><span class="fst"><b>'+esc(n.name)+'</b><small>'+esc(n.relation||'')+(n.years&&!n.living?' · '+esc(n.years):'')+'</small></span></li>'}).join('')||'<li class="none" role="presentation">No one by that name yet. Try a surname or a year.</li>';
  hint.textContent=inp.value?cur.length+(cur.length===1?' person':' people')+' found. Up and down to choose, Enter to jump.':'The direct line is listed first. Type a name, surname, town or year.';
  inp.setAttribute('aria-activedescendant',cur.length?'fso'+act:'')}
 let back=null;function open(){back=document.activeElement;pan.hidden=false;document.body.classList.add('fs-open');inp.value='';act=0;paint();setTimeout(()=>inp.focus(),30)}
 function close(){pan.hidden=true;document.body.classList.remove('fs-open');if(back&&back.focus&&back!==document.body)back.focus()}
 btn.onclick=open;pan.querySelector('.fsx').onclick=close;pan.addEventListener('pointerdown',e=>{if(e.target===pan)close()});
 inp.addEventListener('input',()=>{act=0;paint()});
 pan.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close()}else if(e.key==='ArrowDown'){e.preventDefault();act=Math.min(cur.length-1,act+1);paint();list.children[act]&&list.children[act].scrollIntoView({block:'nearest'})}else if(e.key==='ArrowUp'){e.preventDefault();act=Math.max(0,act-1);paint();list.children[act]&&list.children[act].scrollIntoView({block:'nearest'})}else if(e.key==='Enter'&&cur[act]){e.preventDefault();jump(cur[act].n.id)}
  else if(e.key==='Tab'){const f=[inp,pan.querySelector('.fsx')];const i=f.indexOf(document.activeElement);e.preventDefault();f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus()}});
 list.addEventListener('click',e=>{const li=e.target.closest('li[data-i]');if(li)jump(cur[+li.dataset.i].n.id)});
 document.addEventListener('keydown',e=>{const t=e.target,typing=t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.isContentEditable);if(((e.key==='/'&&!typing)||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'))&&!q('#lb.open')){if(!pan.hidden)return;e.preventDefault();if(view()!=='tree')location.hash='#/tree';open()}});
 // jump card
 const card=document.createElement('div');card.className='jcardx';card.setAttribute('role','status');document.body.appendChild(card);let ct=0;
 function openFor(id,d){if(d>4)return;const P=M.P;const o=Object.values(P).find(p=>(p.siblings||[]).includes(id));if(o){OPEN.add(o.id);GROW[o.id]=CALMQ?1:0;return}const k=Object.values(P).find(p=>(p.children||[]).includes(id)&&p.id!==id);if(k){openFor(k.id,d+1);OPEN.add(k.id)}}
 function jump(id){const n=M.P[id];if(!n)return;close();if(location.hash.indexOf('/p/')>=0||view()!=='tree'){location.hash='#/tree'}
  const sib=n.kind==='sibling'||n.kind==='child';if(sib){openFor(id,0);animateGrow()}
  SEL=id;LINEFOCUS=null;q('#linechips').querySelectorAll('.chip').forEach(c=>c.classList.remove('on'));crumbs();ripple(id);TREE.req();
  setTimeout(()=>{if(sib)TREE.fly(n.x,n.y+(isMobile()?60:0),Math.max(TREE.z,isMobile()?.8:.85),900);else focusOn(id,950)},60);
  card.innerHTML='<div class="jcx"><b>'+esc(n.short?n.short.replace(/\s*\(.*?\)\s*/,' ').trim():n.name)+'</b><small>'+esc(n.relation||'')+(n.years&&!n.living?' · '+esc(n.years):'')+'</small></div><button class="jcb">Open story</button><button class="jcc" aria-label="Dismiss"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  card.classList.add('on');document.body.classList.add('jc-on');clearTimeout(ct);ct=setTimeout(()=>{card.classList.remove('on');document.body.classList.remove('jc-on')},12000);
  card.querySelector('.jcb').onclick=()=>{card.classList.remove('on');document.body.classList.remove('jc-on');go(id)};card.querySelector('.jcc').onclick=()=>{card.classList.remove('on');document.body.classList.remove('jc-on')};setTimeout(()=>card.querySelector('.jcb').focus({preventScroll:true}),400)}
 window.LFM_jump=jump}

/* ---------- boot ---------- */
ready(()=>{tsvg=q('#tree');bgInit();mmInit();hoverInit();searchInit();
 let last=0,raf=0;const gap=LOW?33:16;
 if(CALMQ){let sg='';setInterval(()=>{if(document.hidden)return;const C=TREE,s=[C.x|0,C.y|0,(C.z*100)|0,view(),innerWidth].join();if(s!==sg){sg=s;frame(performance.now(),0)}},140);frame(performance.now(),0)}
 else{const lp=now=>{raf=requestAnimationFrame(lp);if(now-last<gap-1)return;const dt=Math.min(64,now-last);last=now;frame(now,dt)};
  const go=()=>{if(!raf&&!document.hidden){last=0;raf=requestAnimationFrame(lp)}},stop=()=>{cancelAnimationFrame(raf);raf=0};document.addEventListener('visibilitychange',()=>document.hidden?stop():go());go()}
 document.documentElement.classList.add('cool')});
})();
