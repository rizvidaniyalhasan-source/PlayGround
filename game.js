(() => {
'use strict';
const canvas=document.querySelector('#world'),ctx=canvas.getContext('2d'),mini=document.querySelector('#minimap'),mctx=mini.getContext('2d');
const W=2400,H=1800,roadXs=[360,910,1460,2010],roadYs=[300,820,1340],shops=[
 {name:'MARTY’S MARKET',type:'FOOD & SUPPLIES',x:278,y:460,w:112,h:82,color:'#b98152',id:'food'},
 {name:'IRON SIGHTS',type:'FIREARMS · LICENSED',x:1060,y:350,w:118,h:88,color:'#667d80',id:'guns'},
 {name:'NEEDLE & THREAD',type:'CLOTHING CO.',x:1510,y:925,w:122,h:88,color:'#ac6c65',id:'clothes'},
 {name:'AXLE & SONS',type:'AUTO REPAIR',x:1830,y:1100,w:138,h:95,color:'#9c835e',id:'mechanic'},
 {name:'THE LAST STOP',type:'JOB BOARD · CASH WORK',x:565,y:1160,w:122,h:83,color:'#9d9b62',id:'jobs'},
 {name:'LUCKY STAR PAWN',type:'FENCE · NO QUESTIONS',x:1250,y:1530,w:126,h:84,color:'#776a92',id:'pawn'}
];
let dpr=1,viewW=innerWidth,viewH=innerHeight,cam={x:0,y:0},last=performance.now(),time=0,paused=false,soundOn=false,modalOpen=false,toastTimer=0;
const state={cash:2450,health:100,stamina:100,wanted:0,bounty:0,slot:0,weapon:'Fists',car:null,paint:'',mission:null,jobCount:0,level:4,ammo:{pistol:18,shotgun:8,smg:35},crimeCooldown:0,peeCooldown:0,session:2,heat:0};
const player={x:450,y:385,vx:0,vy:0,dir:0,r:11,speed:168,walk:0,health:100,stamina:100,dead:false};
const p2={x:480,y:402,vx:0,vy:0,dir:Math.PI,r:10,health:100,active:true,color:'#7fc0c2'};
const keys={},pointer={x:0,y:0,down:false};
let buildings=[],people=[],cars=[],bullets=[],particles=[],paintMarks=[],traffic=[],seed=99281;
function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}const pick=a=>a[Math.floor(rand()*a.length)],clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function resize(){dpr=Math.min(devicePixelRatio||1,2);viewW=innerWidth;viewH=innerHeight;canvas.width=Math.round(viewW*dpr);canvas.height=Math.round(viewH*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}addEventListener('resize',resize);resize();
// City blocks, painted like a hand-built miniature: concrete roofs, air units, skylights and warm windows.
function roadZone(x,y){return roadXs.some(v=>Math.abs(x-v)<76)||roadYs.some(v=>Math.abs(y-v)<76)}
function addBuilding(x,y,w,h,kind='block',label=''){
 let palette=kind==='shop'?['#777466','#887a66','#686c67','#88756a']:['#656b65','#757970','#72716a','#626a69','#807c70','#66645f'];
 buildings.push({x,y,w,h,kind,label,base:pick(palette),roof:pick(['#787a70','#858273','#6b736d','#777a75','#8a8171']),seed:rand()*9999,levels:1+Math.floor(rand()*5)});
}
function buildCity(){
 // Cross-town asphalt and city blocks
 for(let by=0;by<roadYs.length+1;by++)for(let bx=0;bx<roadXs.length+1;bx++){
  let x1=bx===0?35:roadXs[bx-1]+78,x2=bx===roadXs.length?W-35:roadXs[bx]-78;
  let y1=by===0?35:roadYs[by-1]+78,y2=by===roadYs.length?H-35:roadYs[by]-78;
  const pw=x2-x1,ph=y2-y1;
  // riverfront park occupies one entire irregular block
  if(bx===2&&by===1){buildings.push({x:x1+12,y:y1+12,w:pw-24,h:ph-24,kind:'park',base:'#526c55'});continue}
  const n=3+Math.floor(rand()*3),cols=n,rows=2+Math.floor(rand()*2),gap=13,cw=(pw-gap*(cols+1))/cols,ch=(ph-gap*(rows+1))/rows;
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   let bw=cw*(.72+rand()*.25),bh=ch*(.72+rand()*.25),bx0=x1+gap+c*(cw+gap)+(cw-bw)/2+(rand()-.5)*5,by0=y1+gap+r*(ch+gap)+(ch-bh)/2+(rand()-.5)*5;
   addBuilding(bx0,by0,bw,bh,'block');
  }
 }
 // Replace available frontages with readable bespoke businesses
 for(const s of shops){buildings=buildings.filter(b=>b.kind==='park'||dist({x:b.x+b.w/2,y:b.y+b.h/2},s)>Math.max(s.w,s.h)*.68);addBuilding(s.x,s.y,s.w,s.h,'shop',s.name)}
 // parked traffic
 for(let i=0;i<38;i++){let horizontal=rand()<.5,road=horizontal?pick(roadYs):pick(roadXs),side=rand()<.5?-1:1,along=rand()*(horizontal?W:H);let x=horizontal?along:road+side*58,y=horizontal?road+side*58:along;if(!roadZone(x,y))continue;cars.push(makeCar(x,y,rand()<.5?'h':'v',true))}
 // moving traffic lanes
 for(let i=0;i<22;i++){let horizontal=rand()<.5,road=horizontal?pick(roadYs):pick(roadXs),lane=(rand()<.5?-1:1)*20,forward=rand()<.5?1:-1,x=horizontal?rand()*W:road+lane,y=horizontal?road+lane:rand()*H;cars.push({...makeCar(x,y,horizontal?'h':'v',false),forward,road,lane,speed:35+rand()*28})}
 for(let i=0;i<84;i++)people.push(makePed());
 for(const x of roadXs)for(const y of roadYs)traffic.push({x,y,phase:rand()*10});
}
const carColors=['#b84e43','#c7a05e','#466d7b','#d0cec0','#596f57','#5c5869','#b96f45','#383d3d','#a5a18e'];
function makeCar(x,y,axis,parked=false){return{x,y,axis,angle:axis==='h'?0:Math.PI/2,color:pick(carColors),w:parked?37:41,h:parked?19:21,speed:parked?0:50,vx:0,vy:0,parked,health:100,turn:0,light:rand()}}
function makePed(){let x=rand()*W,y=rand()*H;while(roadZone(x,y)){x=rand()*W;y=rand()*H}return{x,y,tx:x,ty:y,r:5+rand()*1.5,speed:14+rand()*12,skin:pick(['#c78f69','#e0b995','#875f4b','#a9795c']),coat:pick(['#536c65','#b48455','#627787','#834f49','#d3c9af','#6d6278']),hair:pick(['#302921','#55402c','#282b2b','#8e7052']),panic:0,alive:true,walk:rand()*8}}
buildCity();
function toast(message){const el=document.querySelector('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2100)}
function formatMoney(n){return '$'+Math.floor(n).toLocaleString('en-US')}
function setWanted(n,crime='CRIME REPORTED'){state.wanted=clamp(Math.max(state.wanted,n),0,5);state.bounty+=Math.max(75,Math.round(n*140+rand()*120));state.crimeCooldown=28;state.heat=1;toast(`${crime} · BOUNTY ${formatMoney(state.bounty)}`);updateHud()}
function addCash(n){state.cash+=n;updateHud()}
function updateHud(){document.querySelector('#cash').textContent=state.cash.toLocaleString('en-US');document.querySelector('#health-label').textContent=`${Math.ceil(player.health)} / 100`;document.querySelector('#health-fill').style.width=`${player.health}%`;document.querySelector('#stamina-label').textContent=`${Math.ceil(state.stamina)}%`;document.querySelector('#stamina-fill').style.width=`${state.stamina}%`;document.querySelector('#bounty').textContent=formatMoney(state.bounty);document.querySelector('#wanted-text').textContent=state.wanted?`LEVEL ${state.wanted} · ACTIVE`:'CLEAN RECORD';document.querySelector('#stars').textContent=Array.from({length:5},(_,i)=>i<state.wanted?'★':'☆').join(' ');document.querySelector('#stars').style.color=state.wanted?'#efaa69':'#728077'}
function screen(x,y){return{x:x-cam.x+viewW/2,y:y-cam.y+viewH/2}}
function nearBuilding(x,y){let closest=null,best=Infinity;for(const b of buildings){if(!b.label)continue;let d=Math.hypot(x-(b.x+b.w/2),y-(b.y+b.h/2));if(d<Math.max(b.w,b.h)*.7+38&&d<best){closest=b;best=d}}return closest}
function blocked(x,y,r=10){if(x<18||y<18||x>W-18||y>H-18)return true;for(const b of buildings){if(b.kind==='park')continue;if(x+r>b.x-3&&x-r<b.x+b.w+3&&y+r>b.y-3&&y-r<b.y+b.h+3)return true}return false}
function moveEntity(e,dx,dy,r){let nx=e.x+dx;if(!blocked(nx,e.y,r))e.x=nx;let ny=e.y+dy;if(!blocked(e.x,ny,r))e.y=ny}
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function drawRoads(){
 rect(0,0,W,H,'#454a46');
 // concrete city blocks and interspersed asphalt roads
 for(let x=0;x<W;x+=84)for(let y=0;y<H;y+=84)if(!roadZone(x+42,y+42)){
  rect(x,y,83,83,((x/84+y/84)%2)?'#4f5a4e':'#52604f');
 }
 for(const x of roadXs){rect(x-78,0,156,H,'#353b3b');rect(x-83,0,5,H,'#77796f');rect(x+78,0,5,H,'#77796f');
  for(let y=0;y<H;y+=54){rect(x-2,y,4,25,'#9d9b83');rect(x-70,y+4,2,10,'#a4a493');rect(x+67,y+4,2,10,'#a4a493')}
 }
 for(const y of roadYs){rect(0,y-78,W,156,'#353b3b');rect(0,y-83,W,5,'#77796f');rect(0,y+78,W,5,'#77796f');
  for(let x=0;x<W;x+=54){rect(x,y-2,25,4,'#9d9b83');rect(x+4,y-70,10,2,'#a4a493');rect(x+4,y+67,10,2,'#a4a493')}
 }
 // intersection boxes, zebra crossings, lamp glow, traffic signals
 for(const rx of roadXs)for(const ry of roadYs){rect(rx-75,ry-75,150,150,'#363c3c');
  for(let i=-3;i<=3;i++){rect(rx-69+i*16,ry-63,9,23,'#d4d0b2');rect(rx-69+i*16,ry+40,9,23,'#d4d0b2');rect(rx-63,ry-69+i*16,23,9,'#d4d0b2');rect(rx+40,ry-69+i*16,23,9,'#d4d0b2')}
  const sig=traffic.find(t=>t.x===rx&&t.y===ry);if(sig){let red=Math.floor(time/7+sig.phase)%2===0;for(const [sx,sy] of [[rx-82,ry-82],[rx+82,ry+82]]){ctx.fillStyle='#181c1a';ctx.fillRect(sx-4,sy-5,8,13);ctx.fillStyle=red?'#e56a56':'#739454';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=9;ctx.beginPath();ctx.arc(sx,sy-1,2.4,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0}}
 }
 // sidewalk seams, drains, manholes and curbside lamps
 for(const x of roadXs)for(let y=100;y<H;y+=125){rect(x-91,y,14,1,'#929086');rect(x+78,y+37,13,1,'#929086');if(y%250<126){ctx.fillStyle='#4d5350';ctx.beginPath();ctx.arc(x-98,y+45,6,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#727770';ctx.stroke()}}
 for(const y of roadYs)for(let x=100;x<W;x+=137){rect(x,y-92,1,14,'#929086');rect(x+44,y+78,1,13,'#929086')}
 // park landscaping
 const park=buildings.find(b=>b.kind==='park');if(park){rect(park.x-12,park.y-12,park.w+24,park.h+24,'#666b5c');rect(park.x,park.y,park.w,park.h,'#526f56');rect(park.x+10,park.y+park.h*.43,park.w-20,17,'#9b9780');rect(park.x+park.w*.48,park.y+10,15,park.h-20,'#9b9780');rect(park.x+park.w*.48,park.y+park.h*.43,15,17,'#a69d81');for(let i=0;i<38;i++){let tx=park.x+randPark(i)*park.w,ty=park.y+randPark(i+99)*park.h;ctx.fillStyle='#3f6049';ctx.beginPath();ctx.arc(tx,ty,8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#71845c';ctx.beginPath();ctx.arc(tx-2,ty-3,5,0,Math.PI*2);ctx.fill()}}
}
function randPark(n){return((Math.sin(n*127.1+13.7)*43758.5)%1+1)%1}
function drawBuilding(b){if(b.kind==='park')return;let x=b.x,y=b.y,w=b.w,h=b.h;
 ctx.fillStyle='#161b19';ctx.fillRect(x+5,y+8,w,h);ctx.fillStyle='#888579';ctx.fillRect(x-5,y-5,w+10,h+10);ctx.fillStyle=b.base;ctx.fillRect(x,y,w,h);
 ctx.fillStyle=b.roof;ctx.fillRect(x+4,y+4,w-8,h-8);
 // soft grained rooftop speckle and perimeter parapet
 for(let i=0;i<Math.floor(w*h/430);i++){let px=x+6+randBuilding(b.seed+i)*Math.max(1,w-12),py=y+6+randBuilding(b.seed+i+77)*Math.max(1,h-12);ctx.fillStyle=i%2?'#ffffff0c':'#17201a12';ctx.fillRect(px,py,2,2)}
 ctx.strokeStyle='#a9a696';ctx.lineWidth=2;ctx.strokeRect(x+2,y+2,w-4,h-4);
 if(b.kind==='shop'){
  rect(x+5,y+h-24,w-10,18,'#4a4b43');rect(x+9,y+h-21,w-18,2,b.base);for(let wx=x+12;wx<x+w-10;wx+=16){rect(wx,y+h-18,8,12,'#8bafa0');rect(wx+1,y+h-17,2,10,'#d5c49a')}
  rect(x+w*.5-33,y+4,66,14,'#222724');ctx.fillStyle='#d9c18b';ctx.font='bold 8px monospace';ctx.textAlign='center';ctx.fillText(b.label,x+w/2,y+14,64);
  rect(x+8,y+7,7,3,'#d88b61');rect(x+w-15,y+7,7,3,'#d88b61');
 } else {
  // utility sheds, skylights, vents, rooftop A/C and water towers
  const n=Math.max(1,Math.floor(w/37));for(let i=0;i<n;i++){let ax=x+10+randBuilding(b.seed+i*4)*(w-31),ay=y+18+randBuilding(b.seed+i*7+3)*(h-34);rect(ax,ay,14,11,'#626962');rect(ax+2,ay+2,10,7,'#909288');rect(ax+5,ay+3,4,1,'#c5bda3');if(i%2===0){rect(ax+16,ay+2,5,8,'#4e5752');rect(ax+17,ay+3,3,1,'#c2bcaa')}}
  if(b.levels>3){ctx.fillStyle='#7b837b';ctx.beginPath();ctx.arc(x+w*.73,y+h*.33,11,0,Math.PI*2);ctx.fill();ctx.fillStyle='#555f5a';ctx.beginPath();ctx.arc(x+w*.73,y+h*.33,8,0,Math.PI*2);ctx.fill();rect(x+w*.73-1,y+h*.33,2,20,'#656c63')}
  // rooftop windows create a warm, high detail texture
  for(let wx=x+8;wx<x+w-5;wx+=15){rect(wx,y+2,5,2,'#d5bd88');rect(wx,y+h-4,5,2,'#d5bd88')}
 }
 // cast long dusk shadows, dimensional roof edges
 rect(x+w-3,y+5,3,h-5,'#222a27');rect(x+5,y+h-3,w-5,3,'#242b28');
}
function randBuilding(n){return((Math.sin(n*12.9898+78.233)*43758.5453)%1+1)%1}
function drawCar(c){ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.angle);ctx.shadowColor='#0008';ctx.shadowBlur=8;ctx.shadowOffsetY=5;ctx.fillStyle='#171b1a';ctx.beginPath();ctx.roundRect(-c.w/2,-c.h/2,c.w,c.h,4);ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;ctx.fillStyle=c.color;ctx.beginPath();ctx.roundRect(-c.w/2,-c.h/2+2,c.w,c.h-4,4);ctx.fill();ctx.fillStyle='#22292a';ctx.beginPath();ctx.roundRect(-c.w*.18,-c.h*.38,c.w*.38,c.h*.76,3);ctx.fill();ctx.fillStyle='#607776';ctx.fillRect(-c.w*.13,-c.h*.32,c.w*.12,c.h*.64);ctx.fillStyle='#a4b6ad';ctx.fillRect(c.w*.04,-c.h*.32,c.w*.10,c.h*.64);ctx.fillStyle='#e6d5a1';ctx.fillRect(c.w/2-3,-c.h*.35,2,4);ctx.fillRect(c.w/2-3,c.h*.15,2,4);if(!c.parked){ctx.fillStyle='#e5d9af';ctx.shadowColor='#ffe7b0';ctx.shadowBlur=10;ctx.fillRect(c.w/2-1,-c.h*.42,8,3);ctx.fillRect(c.w/2-1,c.h*.28,8,3);ctx.shadowBlur=0}ctx.fillStyle='#2b3030';for(let wx of [-c.w*.28,c.w*.25]){ctx.fillRect(wx,-c.h*.53,7,3);ctx.fillRect(wx,c.h*.4,7,3)}ctx.restore()}
function drawPed(p){if(!p.alive)return;ctx.save();ctx.translate(p.x,p.y);ctx.fillStyle='#0006';ctx.beginPath();ctx.ellipse(1,4,6,3,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=p.coat;ctx.beginPath();ctx.ellipse(0,1,4.6,6,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=p.skin;ctx.beginPath();ctx.arc(0,-5,3.4,0,Math.PI*2);ctx.fill();ctx.fillStyle=p.hair;ctx.beginPath();ctx.arc(0,-6,3.4,Math.PI,Math.PI*2);ctx.fill();ctx.restore()}
function drawPlayer(p,color='#d2a66d',isTwo=false){if(p.health<=0)return;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.dir);ctx.fillStyle='#0008';ctx.beginPath();ctx.ellipse(0,4,10,6,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=isTwo?color:'#293a3b';ctx.beginPath();ctx.ellipse(0,0,7,10,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=isTwo?color:'#c8986e';ctx.beginPath();ctx.arc(0,-7,5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#24211d';ctx.beginPath();ctx.arc(0,-8,5,Math.PI,Math.PI*2);ctx.fill();ctx.fillStyle='#e8ddc0';ctx.fillRect(1,-2,9,2);if(state.slot===2&&!isTwo){ctx.fillStyle='#e65b46';ctx.fillRect(8,-2,4,4)}ctx.restore()}
function drawWorld(){let bg=ctx.createLinearGradient(0,0,viewW,viewH);bg.addColorStop(0,'#64716b');bg.addColorStop(1,'#384642');ctx.fillStyle=bg;ctx.fillRect(0,0,viewW,viewH);ctx.save();ctx.translate(viewW/2-cam.x,viewH/2-cam.y);
 drawRoads();for(const b of buildings)drawBuilding(b);
 // reflective puddles and pavement details
 for(let i=0;i<30;i++){let x=(i*331+81)%W,y=(i*197+47)%H;if(roadZone(x,y)){ctx.fillStyle='#82948c22';ctx.beginPath();ctx.ellipse(x,y,13,3,.2,0,Math.PI*2);ctx.fill()}}
 // painted graffiti, user-authored words persist on the city walls
 for(const p of paintMarks){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.font=`900 ${p.size}px sans-serif`;ctx.textAlign='center';ctx.shadowColor=p.color;ctx.shadowBlur=5;ctx.fillStyle=p.color;ctx.fillText(p.text,0,0);ctx.restore()}
 for(const c of cars)drawCar(c);for(const p of people)drawPed(p);drawPlayer(player);drawPlayer(p2,p2.color,true);
 // police units dynamically pursue a wanted player
 for(const c of cars.filter(c=>c.police)){drawCar(c);ctx.fillStyle='#80b9ce';ctx.shadowColor='#ee7670';ctx.shadowBlur=12;ctx.fillRect(c.x-3,c.y-10,6,3);ctx.shadowBlur=0}
 for(const b of bullets){ctx.fillStyle=b.color;ctx.shadowColor=b.color;ctx.shadowBlur=8;ctx.beginPath();ctx.arc(b.x,b.y,3,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0}
 for(const p of particles){ctx.fillStyle=p.color;ctx.globalAlpha=clamp(p.life,0,1);ctx.fillRect(p.x,p.y,3,3);ctx.globalAlpha=1}
 // luminous storefront halos and street lamps
 for(const s of shops){let q=s;ctx.fillStyle=s.color+'26';ctx.beginPath();ctx.ellipse(q.x+q.w/2,q.y+q.h/2,q.w*.85,q.h*.65,0,0,Math.PI*2);ctx.fill()}
 for(const x of roadXs)for(let y=90;y<H;y+=170){ctx.fillStyle='#f1d18b';ctx.shadowColor='#f1d18b';ctx.shadowBlur=18;ctx.beginPath();ctx.arc(x-99,y,2.5,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#8f9485';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-99,y);ctx.lineTo(x-99,y-12);ctx.stroke()}
 ctx.restore();drawMinimap();updateLocation();drawVignetteTint();
}
function drawVignetteTint(){let g=ctx.createRadialGradient(viewW/2,viewH/2,viewH*.1,viewW/2,viewH/2,viewW*.68);g.addColorStop(0,'#0d121000');g.addColorStop(1,'#0b0f1270');ctx.fillStyle=g;ctx.fillRect(0,0,viewW,viewH);let night=ctx.createLinearGradient(0,0,0,viewH);night.addColorStop(0,'#171f2b24');night.addColorStop(1,'#07101522');ctx.fillStyle=night;ctx.fillRect(0,0,viewW,viewH)}
function drawMinimap(){mctx.fillStyle='#3b5147';mctx.fillRect(0,0,mini.width,mini.height);mctx.fillStyle='#343a39';for(const x of roadXs)mctx.fillRect((x/W)*mini.width-6,0,12,mini.height);for(const y of roadYs)mctx.fillRect(0,(y/H)*mini.height-6,mini.width,12);for(const b of buildings)if(b.kind==='park'){mctx.fillStyle='#668251';mctx.fillRect(b.x/W*mini.width,b.y/H*mini.height,b.w/W*mini.width,b.h/H*mini.height)}for(const s of shops){mctx.fillStyle='#c7b58c';mctx.fillRect(s.x/W*mini.width,s.y/H*mini.height,4,4)}for(const c of cars.filter(c=>!c.parked)){mctx.fillStyle=c.police?'#e56a62':'#d1b478';mctx.fillRect(c.x/W*mini.width,c.y/H*mini.height,2,2)}mctx.fillStyle='#b6ec8b';mctx.shadowColor='#b6ec8b';mctx.shadowBlur=8;mctx.beginPath();mctx.arc(player.x/W*mini.width,player.y/H*mini.height,3.5,0,Math.PI*2);mctx.fill();mctx.shadowBlur=0;document.querySelector('#coords').textContent=`X ${String(Math.floor(player.x/100)).padStart(3,'0')} · Y ${String(Math.floor(player.y/100)).padStart(3,'0')}`}
function updateLocation(){let shop=nearBuilding(player.x,player.y),tag=document.querySelector('#location-tag'),hint=document.querySelector('#interaction-hint');if(shop){tag.classList.add('visible');document.querySelector('#location-title').textContent=shop.label;let data=shops.find(s=>s.name===shop.label);document.querySelector('#location-sub').textContent=data?.type||'CITY BUSINESS';hint.classList.add('visible')}else{tag.classList.remove('visible');hint.classList.remove('visible')}}
function update(dt){if(paused||modalOpen)return;time+=dt;player.dir=Math.atan2(pointer.y-viewH/2,pointer.x-viewW/2);if(!pointer.x&&!pointer.y)player.dir=player.dir||0;
 let dx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),dy=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0),moving=dx||dy,sprinting=keys.ShiftLeft||keys.ShiftRight;
 if(moving){let len=Math.hypot(dx,dy);dx/=len;dy/=len;let sp=player.speed*(sprinting&&state.stamina>1?1.65:1);moveEntity(player,dx*sp*dt,dy*sp*dt,player.r);if(sprinting)state.stamina=Math.max(0,state.stamina-29*dt);else state.stamina=Math.min(100,state.stamina+17*dt);player.walk+=dt*12}else state.stamina=Math.min(100,state.stamina+23*dt);
 if(state.car){let c=state.car;let throttle=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0),steer=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);c.speed=clamp(c.speed+throttle*115*dt,-55,145);c.angle+=steer*dt*(.8+Math.abs(c.speed)/85)*Math.sign(c.speed||1);c.vx=Math.cos(c.angle)*c.speed;c.vy=Math.sin(c.angle)*c.speed;let ox=c.x,oy=c.y;moveEntity(c,c.vx*dt,c.vy*dt,12);if(c.x===ox&&c.y===oy&&Math.abs(c.speed)>15){c.speed*=-.34;c.health-=9;particles.push({x:c.x,y:c.y,life:.8,color:'#d9a774'});toast('CRUNCH · VEHICLE DAMAGE')}player.x=c.x-Math.cos(c.angle)*4;player.y=c.y-Math.sin(c.angle)*4}
 for(const p of people){if(!p.alive)continue;p.panic=Math.max(0,p.panic-dt);if(p.panic>0){let a=Math.atan2(p.y-player.y,p.x-player.x);p.tx=p.x+Math.cos(a)*80;p.ty=p.y+Math.sin(a)*80}if(Math.hypot(p.x-p.tx,p.y-p.ty)<8||rand()<.005){p.tx=clamp(p.x+(rand()-.5)*115,30,W-30);p.ty=clamp(p.y+(rand()-.5)*115,30,H-30);if(roadZone(p.tx,p.ty)){p.tx=p.x;p.ty=p.y}}let a=Math.atan2(p.ty-p.y,p.tx-p.x);if(!blocked(p.x+Math.cos(a)*p.speed*dt,p.y+Math.sin(a)*p.speed*dt,4)){p.x+=Math.cos(a)*p.speed*dt;p.y+=Math.sin(a)*p.speed*dt}p.walk+=dt*5}
 for(const c of cars){if(c.parked||c===state.car||c.police)continue;c.x+=(c.axis==='h'?c.forward*c.speed*dt:0);c.y+=(c.axis==='v'?c.forward*c.speed*dt:0);if(c.axis==='h'&&(c.x<-50||c.x>W+50))c.x=c.x<0?W+40:-40;if(c.axis==='v'&&(c.y<-50||c.y>H+50))c.y=c.y<0?H+40:-40;for(const p of people)if(p.alive&&Math.hypot(p.x-c.x,p.y-c.y)<18)p.panic=3}
 updateCops(dt);updateBullets(dt);updateMission(dt);state.crimeCooldown=Math.max(0,state.crimeCooldown-dt);state.peeCooldown=Math.max(0,state.peeCooldown-dt);if(!state.crimeCooldown&&state.wanted){state.wanted=Math.max(0,state.wanted-dt*.035);if(state.wanted<.1){state.wanted=0;state.bounty=0;updateHud()}}if(!state.heat&&state.wanted===0&&player.health<100)player.health=Math.min(100,player.health+dt*2);if(player.health<=0){player.health=0;player.dead=true}cam.x+=(player.x-cam.x)*Math.min(1,dt*4);cam.y+=(player.y-cam.y)*Math.min(1,dt*4);cam.x=clamp(cam.x,viewW/2,W-viewW/2);cam.y=clamp(cam.y,viewH/2,H-viewH/2);updateHud()}
function updateCops(dt){let cops=cars.filter(c=>c.police);if(state.wanted>0&&cops.length<Math.min(state.wanted,3)){let a=rand()*Math.PI*2,x=clamp(player.x+Math.cos(a)*500,50,W-50),y=clamp(player.y+Math.sin(a)*420,50,H-50);let c=makeCar(x,y,'h',false);c.police=true;c.speed=0;c.vx=0;c.vy=0;c.w=43;c.h=22;cars.push(c)}for(const c of cops){if(!state.wanted){c.police=false;continue}let a=Math.atan2(player.y-c.y,player.x-c.x),speed=48+state.wanted*17;c.angle=a;c.x+=Math.cos(a)*speed*dt;c.y+=Math.sin(a)*speed*dt;if(Math.hypot(player.x-c.x,player.y-c.y)<20){player.health=Math.max(0,player.health-12*dt);state.heat=1;if(Math.random()<.025)toast('POLICE ARE CLOSING IN');if(player.health<=0)arrest()}}}
function arrest(){if(player.dead)return;player.dead=true;state.cash=Math.max(0,state.cash-Math.min(state.cash,Math.round(state.bounty*.25)));player.health=100;player.x=450;player.y=385;state.car=null;state.wanted=0;state.bounty=0;state.heat=0;state.mission=null;setTimeout(()=>{player.dead=false;toast('BOOKED & RELEASED · FINE PAID')},1100);updateHud()}
function fireWeapon(from=player,second=false){if(second){if(Math.hypot(player.x-from.x,player.y-from.y)<260){player.health-=18;particles.push({x:player.x,y:player.y,life:.6,color:'#ce715e'});if(player.health<=0){let prize=state.bounty;addCash(prize);toast(`BOUNTY CLAIMED · +${formatMoney(prize)}`);state.bounty=0;state.wanted=0;player.health=100;player.x=455;player.y=390;updateHud()}}return}
 let slot=state.slot;if(slot===0){let target=people.find(p=>p.alive&&Math.hypot(p.x-player.x,p.y-player.y)<31);if(target){target.alive=false;setWanted(1,'ASSAULT · WITNESS CALLED')}return}
 if(slot===2){const text=prompt('What do you want to write? (up to 24 characters)','NEON CITY');if(text&&text.trim()){let cleaned=text.trim().slice(0,24);paintMarks.push({x:player.x+Math.cos(player.dir)*24,y:player.y+Math.sin(player.dir)*24,text:cleaned,color:pick(['#e55c4e','#ebbb59','#6de0aa','#dc83ce','#8ac7e0']),size:16+rand()*5,angle:(rand()-.5)*.2});setWanted(1,'VANDALISM · WITNESS CALLED');toast(`“${cleaned.toUpperCase()}” · TAGGED`)}return}
 if(slot===3){toast('A small flame dances in the night.');particles.push({x:player.x+Math.cos(player.dir)*14,y:player.y+Math.sin(player.dir)*14,life:.7,color:'#ffb45b'});return}if(slot===4){toast('You take a quiet smoke.');return}
 if(slot===1){if(state.ammo.pistol<=0){toast('OUT OF AMMO · VISIT IRON SIGHTS');return}state.ammo.pistol--;let vx=Math.cos(player.dir),vy=Math.sin(player.dir);bullets.push({x:player.x+vx*13,y:player.y+vy*13,vx:vx*510,vy:vy*510,life:.75,color:'#ffda8a',owner:'p1'});setWanted(2,'GUNFIRE · POLICE ALERT');return}
 if(slot===5){if(state.ammo.shotgun<=0){toast('EMPTY · VISIT IRON SIGHTS');return}state.ammo.shotgun--;for(let i=-2;i<=2;i++){let a=player.dir+i*.09;bullets.push({x:player.x,y:player.y,vx:Math.cos(a)*390,vy:Math.sin(a)*390,life:.45,color:'#ffb46d',owner:'p1'})}setWanted(3,'SHOTGUN FIRE · POLICE ALERT');return}
  if(slot===6){if(state.ammo.smg<=0){toast('OUT OF AMMO · VISIT IRON SIGHTS');return}let burst=Math.min(3,state.ammo.smg);state.ammo.smg-=burst;for(let i=0;i<burst;i++){let a=player.dir+(i-(burst-1)/2)*.035;bullets.push({x:player.x+Math.cos(a)*13,y:player.y+Math.sin(a)*13,vx:Math.cos(a)*560,vy:Math.sin(a)*560,life:.8,color:'#ffd67c',owner:'p1'})}setWanted(2,'SMG FIRE · POLICE ALERT');return}}
function updateBullets(dt){for(let i=bullets.length-1;i>=0;i--){let b=bullets[i];b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;if(b.owner==='p1'){let hit=people.find(p=>p.alive&&Math.hypot(p.x-b.x,p.y-b.y)<9);if(hit){hit.alive=false;setWanted(3,'HOMICIDE · MAXIMUM RESPONSE');b.life=0;for(let j=0;j<8;j++)particles.push({x:b.x+(rand()-.5)*10,y:b.y+(rand()-.5)*10,life:.7,color:'#bf7864'})}}if(blocked(b.x,b.y,1))b.life=0;if(b.life<=0)bullets.splice(i,1)}for(let i=particles.length-1;i>=0;i--){particles[i].life-=dt*1.2;if(particles[i].life<=0)particles.splice(i,1)}}
function updateMission(dt){if(!state.mission)return;let m=state.mission;if(m.type==='delivery'){m.timer-=dt;if(m.timer<=0){state.mission=null;addCash(m.reward);state.jobCount++;toast(`SHIFT COMPLETE · +${formatMoney(m.reward)}`);document.querySelector('#objective-title').textContent='NICE WORK';document.querySelector('#objective-copy').textContent='Honest money, no questions asked.'}}else if(m.type==='robbery'&&dist(player,m)<44){state.mission=null;setWanted(2,'STORE ROBBERY · ALARM TRIGGERED');addCash(m.reward);toast(`TAKE THE CASH · +${formatMoney(m.reward)}`)}}
function enterCar(){if(state.car){state.car.parked=false;state.car.speed=0;player.x=state.car.x-26;player.y=state.car.y;state.car=null;toast('You step out.')}else{let c=cars.filter(c=>c.parked&&!c.police).sort((a,b)=>dist(a,player)-dist(b,player))[0];if(c&&dist(c,player)<48){state.car=c;c.parked=false;c.speed=0;toast('VEHICLE ACQUIRED · DRIVE SAFE');setWanted(1,'GRAND THEFT AUTO');}else toast('No parked car close enough.')}}
const weapons=['Fists','Pistol','Spray paint','Lighter','Cigarettes','Shotgun','SMG'];function selectSlot(n){if(n<0||n>6)return;state.slot=n;document.querySelectorAll('.slot').forEach((el,i)=>el.classList.toggle('selected',i===n));toast(`${weapons[n].toUpperCase()} EQUIPPED`)}
function usePee(){if(state.peeCooldown>0){toast('Give it a moment…');return}state.peeCooldown=9;toast('You take a discreet break.');for(let i=0;i<8;i++)particles.push({x:player.x+Math.cos(player.dir)*11+(rand()-.5)*4,y:player.y+Math.sin(player.dir)*11+(rand()-.5)*4,life:.7,color:'#d9ca78'})}
function interact(){let b=nearBuilding(player.x,player.y);if(!b){toast('Nothing to interact with nearby.');return}let shop=shops.find(s=>s.name===b.label);if(shop)openShop(shop)}
function showModal(title,kicker,body,footer='ESC TO CLOSE'){modalOpen=true;const root=document.querySelector('#modal-root');root.innerHTML=`<div class="modal-backdrop"><section class="modal"><header class="modal-head"><div><small>${kicker}</small><h2>${title}</h2></div><button data-action="close">×</button></header>${body}<div class="modal-footer">${footer}</div></section></div>`;root.querySelector('.modal-backdrop').addEventListener('mousedown',e=>{if(e.target.classList.contains('modal-backdrop'))closeModal()})}
function closeModal(){modalOpen=false;document.querySelector('#modal-root').innerHTML=''}
function openArmory(){showModal('PERSONAL ARMORY','JAX MERCER · POCKET INVENTORY',`<p class="modal-copy">A pocket-sized collection of essentials. Select an item to equip it, or close the locker and get back to the borough.</p><div class="item-list">${[['✳','Fists','Always on hand · close range'],['▰','Service pistol',`Ammo ${state.ammo.pistol} · slot 2`],['╱','Spray paint','Custom tags · type anything · slot 3'],['⌁','Lighter','A little spark · slot 4'],['◉','Cigarettes','Take the edge off · slot 5'],['▰','Pump shotgun',`Ammo ${state.ammo.shotgun} · slot 6`],['▥','Street SMG',`Ammo ${state.ammo.smg} · slot 7`]].map((a,i)=>`<div class="item-row"><span class="item-icon">${a[0]}</span><div class="item-details"><strong>${a[1]}</strong><small>${a[2]}</small></div><button class="action-button" data-slot-action="${i}">EQUIP</button></div>`).join('')}</div>`,`EQUIP WITH 1–7 · SPRAY, LIGHTER, CIGARETTES & SMG INCLUDED · ESC CLOSE`)}
function openShop(shop){
 if(shop.id==='jobs'){showModal('WORK THE BLOCK','HONEST MONEY · NO QUESTIONS ASKED',`<p class="modal-copy">The city pays for people who show up. Take a shift, deliver food, or make a quick run across town.</p><div class="mission-list"><div class="mission"><div><strong>Corner-store shift</strong><p>Keep the market tidy · about 25 seconds</p></div><button class="action-button" data-mission="shift">$320</button></div><div class="mission"><div><strong>Rush delivery</strong><p>Beat the clock · no heat, better pay</p></div><button class="action-button" data-mission="delivery">$520</button></div><div class="mission"><div><strong>Night courier</strong><p>High stakes · fast payout</p></div><button class="action-button" data-mission="courier">$760</button></div></div>`,'THE JOB BOARD IS ALWAYS OPEN')}
 else if(shop.id==='guns'){let items=[['Compact pistol','Reliable sidearm · 18 rounds','$450','pistol'],['Pump shotgun','Close-range · 8 shells','$760','shotgun'],['Street SMG','Fast fire · 35 rounds','$1,100','smg'],['Ammo top-up','Pistol +12 · shotgun +6','$180','ammo']];showModal('IRON SIGHTS','LICENSED FIREARMS · CASH ONLY',`<p class="modal-copy">Owner says you didn’t get these here. Choose carefully and keep your head down.</p><div class="store-grid">${items.map(a=>`<div class="store-item"><strong>${a[0]}</strong><p>${a[1]}</p><button class="action-button" data-buy="${a[3]}">${a[2]} · BUY</button></div>`).join('')}</div>`,'AMMUNITION: PISTOL '+state.ammo.pistol+' · SHOTGUN '+state.ammo.shotgun)}
 else if(shop.id==='food'){showModal('MARTY’S MARKET','LATE NIGHTS · GOOD PEOPLE',`<p class="modal-copy">Warm lights, cold drinks, and a cashier who has seen everything.</p><div class="store-grid"><div class="store-item"><strong>Street food</strong><p>Restore 35 health</p><button class="action-button" data-buy="food">$18 · BUY</button></div><div class="store-item"><strong>Energy soda</strong><p>Refill your stamina</p><button class="action-button" data-buy="soda">$8 · BUY</button></div><div class="store-item"><strong>Quick-cash robbery</strong><p>Take the register · alarm brings heat</p><button class="action-button" data-crime="robbery">TAKE THE RISK</button></div><div class="store-item"><strong>Owner’s trust</strong><p>Work a shift, earn clean cash</p><button class="action-button" data-mission="shift">ASK FOR WORK</button></div></div>`,'EAT SOMETHING · OR MAKE A BAD DECISION')}
 else if(shop.id==='clothes'){showModal('NEEDLE & THREAD','FRESH THREADS · NEW ATTITUDE',`<p class="modal-copy">Change your look for the long night. Fresh outfits also give a small vitality boost.</p><div class="store-grid"><div class="store-item"><strong>City wanderer</strong><p>Olive work jacket</p><button class="action-button" data-buy="outfit1">$120 · WEAR</button></div><div class="store-item"><strong>After-hours</strong><p>Midnight blue bomber</p><button class="action-button" data-buy="outfit2">$180 · WEAR</button></div></div>`,'LOOK SHARP. WALK TALL.')}
 else if(shop.id==='mechanic'){showModal('AXLE & SONS','TUNE-UPS · BODYWORK · QUICK FIXES',`<p class="modal-copy">Keep the wheels turning. Crash physics are real—fix your ride before it gives up.</p><div class="store-grid"><div class="store-item"><strong>Full service</strong><p>Repair vehicle damage and tune handling</p><button class="action-button" data-buy="repair">$160 · FIX IT</button></div><div class="store-item"><strong>Performance tune</strong><p>Better acceleration for your current car</p><button class="action-button" data-buy="tune">$240 · TUNE</button></div></div>`,'NO APPOINTMENT NEEDED')}
 else showModal('LUCKY STAR PAWN','FENCE · NO QUESTIONS',`<p class="modal-copy">A quiet corner for a loud city. Buy a clean getaway, or start something you can’t take back.</p><div class="store-grid"><div class="store-item"><strong>Rob the pawn counter</strong><p>Big payout · immediate level 3 wanted</p><button class="action-button" data-crime="robbery">START ROBBERY</button></div><div class="store-item"><strong>Pay off the heat</strong><p>Clear wanted level and bounty</p><button class="action-button" data-buy="bribe">$${Math.max(250,state.bounty)} · PAY</button></div></div>`,'THE CITY NEVER FORGETS')
}
document.querySelector('#modal-root').addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;if(b.dataset.action==='close'){closeModal();return}if(b.dataset.slotAction!==undefined){selectSlot(+b.dataset.slotAction);closeModal();return}if(b.dataset.mission){let kind=b.dataset.mission,home=shops.find(s=>s.id==='jobs');if(state.mission){toast('Finish your current job first.');return}let dest=pick(shops.filter(s=>s.id!=='jobs'));state.mission={type:'delivery',timer:kind==='shift'?21:kind==='delivery'?32:43,reward:kind==='shift'?320:kind==='delivery'?520:760};document.querySelector('#objective-title').textContent=kind==='shift'?'MARKET SHIFT':kind==='delivery'?'RUSH DELIVERY':'NIGHT COURIER';document.querySelector('#objective-copy').textContent=`Complete your shift · ${Math.ceil(state.mission.timer)}s`;toast('SHIFT STARTED · KEEP MOVING');closeModal();return}if(b.dataset.crime){let dest=shops.find(s=>s.id==='food');state.mission={type:'robbery',x:dest.x+dest.w/2,y:dest.y+dest.h/2,reward:560};document.querySelector('#objective-title').textContent='REGISTER JOB';document.querySelector('#objective-copy').textContent='Get close to the market counter to take the cash.';toast('JOB SET · MARTY’S MARKET · YOU KNOW WHAT TO DO');closeModal();return}if(b.dataset.buy){buy(b.dataset.buy)}});
function buy(item){const prices={pistol:450,shotgun:760,smg:1100,ammo:180,food:18,soda:8,outfit1:120,outfit2:180,repair:160,tune:240,bribe:Math.max(250,state.bounty)};let price=prices[item]||0;if(state.cash<price){toast('NOT ENOUGH CASH · FIND SOME WORK');return}state.cash-=price;if(item==='pistol'){state.ammo.pistol+=18;toast('SERVICE PISTOL · +18 ROUNDS')}if(item==='shotgun'){state.ammo.shotgun+=8;toast('PUMP SHOTGUN · +8 SHELLS')}if(item==='smg'){state.ammo.smg+=35;toast('STREET SMG · +35 ROUNDS');state.slot=6;document.querySelectorAll('.slot').forEach((el,i)=>el.classList.toggle('selected',i===6))}if(item==='ammo'){state.ammo.pistol+=12;state.ammo.shotgun+=6;toast('AMMO RESTOCKED')}if(item==='food'){player.health=Math.min(100,player.health+35);toast('THAT HIT THE SPOT · +35 VITALS')}if(item==='soda'){state.stamina=100;toast('ENERGY SODA · STAMINA FULL')}if(item==='outfit1'||item==='outfit2'){player.health=Math.min(100,player.health+10);toast('FRESH FIT · +10 VITALS')}if(item==='repair'){if(state.car)state.car.health=100;player.health=Math.min(100,player.health+20);toast('ALL FIXED UP')}if(item==='tune'){if(state.car)state.car.tuned=true;toast('ENGINE TUNED · DRIVE IT LIKE YOU STOLE IT')}if(item==='bribe'){state.wanted=0;state.bounty=0;toast('HEAT PAID OFF · KEEP IT QUIET')}updateHud();openCurrentModal()}
function openCurrentModal(){let name=document.querySelector('.modal h2')?.textContent;if(name==='IRON SIGHTS')openShop(shops.find(s=>s.id==='guns'));else if(name==='MARTY’S MARKET')openShop(shops.find(s=>s.id==='food'));else if(name==='NEEDLE & THREAD')openShop(shops.find(s=>s.id==='clothes'));else if(name==='AXLE & SONS')openShop(shops.find(s=>s.id==='mechanic'));else if(name==='LUCKY STAR PAWN')openShop(shops.find(s=>s.id==='pawn'))}
// Input, responsive controls and the animation loop.
function pointerPosition(e){const r=canvas.getBoundingClientRect();pointer.x=e.clientX-r.left;pointer.y=e.clientY-r.top}
canvas.addEventListener('pointermove',pointerPosition);
canvas.addEventListener('pointerdown',e=>{pointerPosition(e);if(e.button===0&&!modalOpen){pointer.down=true;fireWeapon()}});
addEventListener('pointerup',()=>pointer.down=false);
addEventListener('keydown',e=>{
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
 if(e.repeat)return;keys[e.code]=true;
 if(e.code==='Escape'){if(modalOpen)closeModal();else paused=!paused;return}
 if(modalOpen)return;
 if(e.code==='Tab'){e.preventDefault();openArmory();return}
 if(e.code==='KeyE')interact();
 if(e.code==='KeyF')enterCar();
 if(e.code==='KeyP')usePee();
 if(e.code==='KeyM')document.querySelector('.minimap-frame').classList.toggle('map-expanded');
 if(e.code==='Space')fireWeapon();
 if(/^Digit[1-7]$/.test(e.code))selectSlot(Number(e.code.slice(-1))-1);
});
addEventListener('keyup',e=>{keys[e.code]=false});
document.querySelector('#armory-button').addEventListener('click',openArmory);
document.querySelector('#map-button').addEventListener('click',()=>document.querySelector('.minimap-frame').classList.toggle('map-expanded'));
document.querySelector('#pause-button').addEventListener('click',()=>{paused=!paused;toast(paused?'PAUSED · PRESS ESC TO RESUME':'BACK IN THE BOROUGH')});
document.querySelector('#sound-button').addEventListener('click',e=>{soundOn=!soundOn;e.currentTarget.classList.toggle('active',soundOn);toast(soundOn?'AMBIENCE ON':'AMBIENCE OFF')});
document.querySelector('#wallet-button').addEventListener('click',()=>toast(`CASH ON HAND · ${formatMoney(state.cash)}`));
document.querySelector('#objective-close').addEventListener('click',()=>document.querySelector('#objective').classList.toggle('collapsed'));
document.querySelectorAll('.slot').forEach(el=>el.addEventListener('click',()=>selectSlot(Number(el.dataset.slot))));
const touchKeys={up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD'};
document.querySelectorAll('[data-touch]').forEach(el=>{
 const action=el.dataset.touch;
 const on=e=>{e.preventDefault();if(action==='action'){fireWeapon();return}keys[touchKeys[action]]=true};
 const off=e=>{e.preventDefault();if(touchKeys[action])keys[touchKeys[action]]=false};
 el.addEventListener('pointerdown',on);el.addEventListener('pointerup',off);el.addEventListener('pointercancel',off);el.addEventListener('pointerleave',off);
});
function frame(now){const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;update(dt);drawWorld();requestAnimationFrame(frame)}
updateHud();requestAnimationFrame(frame);
})();

