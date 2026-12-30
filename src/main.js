import * as THREE from 'three';

const mount=document.getElementById('game');
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x91aeb1); scene.fog=new THREE.FogExp2(0x91a79d,.0062);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;mount.appendChild(renderer.domElement);
const camera=new THREE.PerspectiveCamera(52,innerWidth/innerHeight,.1,1000);

const hemi=new THREE.HemisphereLight(0xbad8ef,0x27351d,2.4);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffe1a3,3.5);sun.position.set(-90,140,-60);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-120;sun.shadow.camera.right=120;sun.shadow.camera.top=120;sun.shadow.camera.bottom=-120;sun.shadow.camera.far=350;scene.add(sun);

const rng=(s=>{let a=s;return()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296}})(1948);
function noise(x,z){return Math.sin(x*.035)*2.8+Math.sin(z*.029)*2.2+Math.sin((x+z)*.018)*2.5}
const terrain=new THREE.PlaneGeometry(700,700,180,180);terrain.rotateX(-Math.PI/2);const pos=terrain.attributes.position;for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i);let y=noise(x,z);const lake=Math.sqrt(x*x+(z-80)*(z-80));if(lake<78)y*=.15-(lake<45?.18:0);pos.setY(i,y)}terrain.computeVertexNormals();const ground=new THREE.Mesh(terrain,new THREE.MeshStandardMaterial({color:0x557b42,roughness:.92,metalness:0}));ground.receiveShadow=true;scene.add(ground);
function height(x,z){let y=noise(x,z);const lake=Math.sqrt(x*x+(z-80)*(z-80));if(lake<78)y*=.15-(lake<45?.18:0);return y}

// lake
const lakeGeo=new THREE.CircleGeometry(63,64);lakeGeo.rotateX(-Math.PI/2);const lake=new THREE.Mesh(lakeGeo,new THREE.MeshPhysicalMaterial({color:0x39797a,roughness:.18,metalness:.15,transparent:true,opacity:.82,clearcoat:.7}));lake.position.set(0,-.7,80);scene.add(lake);

// roads and shrine
const roadMat=new THREE.MeshStandardMaterial({color:0x81775a,roughness:1});for(let i=-50;i<100;i+=5){const r=new THREE.Mesh(new THREE.CylinderGeometry(3.7,4.5,0.12,8),roadMat);r.position.set(i*.65,height(i*.65,i*.3)-.05,i*.3);r.rotation.y=rng()*6;r.receiveShadow=true;scene.add(r)}
const shrine=new THREE.Group();const stone=new THREE.MeshStandardMaterial({color:0x66685d,roughness:.78});for(let i=0;i<8;i++){const p=new THREE.Mesh(new THREE.BoxGeometry(2.2,5+i%2*2,2),stone);p.position.set(Math.cos(i/8*Math.PI*2)*9,2.5+i%2,i/8*0);p.rotation.y=i/8*Math.PI*2;p.castShadow=true;shrine.add(p)}const ring=new THREE.Mesh(new THREE.TorusGeometry(10,1.1,10,32),stone);ring.rotation.x=Math.PI/2;ring.position.y=5;ring.castShadow=true;shrine.add(ring);shrine.position.set(-85,height(-85,-5),-5);scene.add(shrine);

// detailed pine trees
const trunkMat=new THREE.MeshStandardMaterial({color:0x4b3525,roughness:1});const leafMat=new THREE.MeshStandardMaterial({color:0x31592f,roughness:.9});const trunkGeo=new THREE.CylinderGeometry(.25,.55,3,7);const coneGeo=new THREE.ConeGeometry(2.2,6,9);
for(let i=0;i<380;i++){let x=(rng()-.5)*580,z=(rng()-.5)*580;if(Math.abs(x)<18&&z>35&&z<145)continue;if(x>-105&&x<-65&&z>-25&&z<20)continue;const y=height(x,z);if(y<-2)continue;const s=.7+rng()*1.15,t=new THREE.Group();const trunk=new THREE.Mesh(trunkGeo,trunkMat);trunk.position.y=1.5;trunk.castShadow=true;trunk.receiveShadow=true;t.add(trunk);for(let k=0;k<3;k++){const c=new THREE.Mesh(coneGeo,leafMat);c.position.y=3+k*1.7;c.scale.setScalar((1-k*.16)*s);c.castShadow=true;t.add(c)}t.position.set(x,y,z);t.rotation.y=rng()*6.28;t.scale.setScalar(.85+rng()*.45);scene.add(t)}

// rocks, flowers, grass tufts
const rockMat=new THREE.MeshStandardMaterial({color:0x77796c,roughness:.95});for(let i=0;i<150;i++){const x=(rng()-.5)*520,z=(rng()-.5)*520;const r=new THREE.Mesh(new THREE.DodecahedronGeometry(.4+rng()*1.5,0),rockMat);r.position.set(x,height(x,z),z);r.scale.y=.5+rng()*.6;r.rotation.set(rng(),rng(),rng());r.castShadow=true;r.receiveShadow=true;scene.add(r)}
const grassMat=new THREE.MeshStandardMaterial({color:0x78984b,side:THREE.DoubleSide,roughness:1});for(let i=0;i<1800;i++){const x=(rng()-.5)*460,z=(rng()-.5)*460;if(Math.sqrt(x*x+(z-80)*(z-80))<65)continue;const g=new THREE.Group();for(let j=0;j<3;j++){const blade=new THREE.Mesh(new THREE.PlaneGeometry(.12,1.1),grassMat);blade.position.x=(j-1)*.16;blade.rotation.y=j*.9;blade.rotation.z=(j-1)*.12;g.add(blade)}g.position.set(x,height(x,z),z);g.rotation.y=rng()*6;scene.add(g)}

// village cabins
function cabin(x,z){const g=new THREE.Group();const body=new THREE.Mesh(new THREE.BoxGeometry(11,7,8),new THREE.MeshStandardMaterial({color:0x7a5a3c,roughness:.9}));body.position.y=3.5;body.castShadow=true;body.receiveShadow=true;g.add(body);const roof=new THREE.Mesh(new THREE.ConeGeometry(8.5,5,4),new THREE.MeshStandardMaterial({color:0x3b3027,roughness:.85}));roof.position.y=8.5;roof.rotation.y=Math.PI/4;roof.scale.z=.75;roof.castShadow=true;g.add(roof);const door=new THREE.Mesh(new THREE.BoxGeometry(2.2,4,0.2),new THREE.MeshStandardMaterial({color:0x2d2017}));door.position.set(0,2,4.02);g.add(door);g.position.set(x,height(x,z),z);g.rotation.y=rng()*6;scene.add(g)}cabin(32,-35);cabin(58,-48);cabin(-20,-48);

// character
const player=new THREE.Group();const skin=new THREE.MeshStandardMaterial({color:0xb98a63,roughness:.7});const cloth=new THREE.MeshStandardMaterial({color:0x465d42,roughness:.85});const leather=new THREE.MeshStandardMaterial({color:0x4b3324,roughness:.8});const legs=[];for(const sx of [-.45,.45]){const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.24,1.25,4,8),cloth);leg.position.set(sx,.95,0);leg.castShadow=true;player.add(leg);legs.push(leg)}const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.55,1.25,4,8),cloth);torso.position.y=2.15;torso.castShadow=true;player.add(torso);const head=new THREE.Mesh(new THREE.SphereGeometry(.48,16,12),skin);head.position.y=3.35;head.scale.y=1.12;head.castShadow=true;player.add(head);const cloak=new THREE.Mesh(new THREE.ConeGeometry(.75,2,10,1,true),leather);cloak.position.set(0,1.9,-.38);cloak.rotation.x=.15;cloak.castShadow=true;player.add(cloak);player.position.set(0,height(0,0),20);scene.add(player);

// wildlife
const wolves=[];for(let i=0;i<4;i++){const w=new THREE.Group();const body=new THREE.Mesh(new THREE.CapsuleGeometry(.35,1.4,5,8),new THREE.MeshStandardMaterial({color:0x454b45,roughness:.9}));body.rotation.z=Math.PI/2;body.position.y=.8;body.castShadow=true;w.add(body);const head=new THREE.Mesh(new THREE.ConeGeometry(.38,.9,7),new THREE.MeshStandardMaterial({color:0x4b5049,roughness:.9}));head.position.set(.95,.9,0);head.rotation.z=-Math.PI/2;head.castShadow=true;w.add(head);w.position.set(55+i*5,height(55+i*5,-20),-20+i*4);w.userData.phase=rng()*10;scene.add(w);wolves.push(w)}

// clouds
const cloudMat=new THREE.MeshBasicMaterial({color:0xe9ece1,transparent:true,opacity:.32,depthWrite:false});for(let c=0;c<16;c++){const g=new THREE.Group();for(let j=0;j<5;j++){const m=new THREE.Mesh(new THREE.SphereGeometry(5+rng()*5,12,8),cloudMat);m.position.set(j*5,rng()*2,rng()*3);m.scale.y=.35;g.add(m)}g.position.set((rng()-.5)*500,85+rng()*25,(rng()-.5)*500);scene.add(g)}

const keys={};let yaw=Math.PI, pitch=.18, vel=new THREE.Vector3(), stamina=100, hp=100, started=false, objective=0, timeOfDay=.14;
addEventListener('keydown',e=>keys[e.key.toLowerCase()]=true);addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
let dragging=false,lastX=0,lastY=0;renderer.domElement.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;lastY=e.clientY});addEventListener('pointerup',()=>dragging=false);addEventListener('pointermove',e=>{if(dragging){yaw-= (e.clientX-lastX)*.004;pitch=Math.max(-.05,Math.min(.48,pitch+(e.clientY-lastY)*.002));lastX=e.clientX;lastY=e.clientY}});
const stick=document.getElementById('stick');let stickV={x:0,y:0};stick.addEventListener('pointerdown',e=>{stick.setPointerCapture(e.pointerId)});stick.addEventListener('pointermove',e=>{if(e.buttons){const r=stick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);const l=Math.min(1,Math.hypot(dx,dy)/38);stickV={x:dx/38*l,y:dy/38*l}}});stick.addEventListener('pointerup',()=>stickV={x:0,y:0});
const action=document.getElementById('action');action.addEventListener('pointerdown',()=>keys.e=true);action.addEventListener('pointerup',()=>keys.e=false);const sprint=document.getElementById('sprint');sprint.addEventListener('pointerdown',()=>keys.shift=true);sprint.addEventListener('pointerup',()=>keys.shift=false);
document.getElementById('start').onclick=()=>{document.getElementById('menu').classList.add('hidden');started=true};

let walkTime=0;const clock=new THREE.Clock();function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);timeOfDay+=dt*.0008;if(started){let forward=(keys.w?1:0)-(keys.s?1:0)-stickV.y,left=(keys.a?1:0)-(keys.d?1:0)-stickV.x;const l=Math.hypot(forward,left);if(l>0){forward/=l;left/=l;const running=(keys.shift||forward>0&&Math.abs(stickV.y)>0)&&stamina>3;const speed=running?11:6;if(running)stamina=Math.max(0,stamina-dt*14);else stamina=Math.min(100,stamina+dt*9);const sin=Math.sin(yaw),cos=Math.cos(yaw);player.position.x+=(cos*forward+sin*left)*speed*dt;player.position.z+=(-sin*forward+cos*left)*speed*dt;player.position.x=Math.max(-330,Math.min(330,player.position.x));player.position.z=Math.max(-330,Math.min(330,player.position.z));player.rotation.y=yaw+Math.atan2(left,forward);walkTime+=dt*(running?12:8);legs[0].rotation.x=Math.sin(walkTime)*.45;legs[1].rotation.x=-Math.sin(walkTime)*.45}else{legs[0].rotation.x*=.9;legs[1].rotation.x*=.9}}
player.position.y=height(player.position.x,player.position.z)+.05;
const dist=player.position.distanceTo(shrine.position);document.getElementById('prompt').classList.toggle('show',dist<18);if(dist<18&&keys.e&&objective===0){objective=1;document.getElementById('quest').textContent='Report back to the village';document.getElementById('prompt').textContent='Shrine discovered';keys.e=false}
wolves.forEach((w,i)=>{w.rotation.y+=Math.sin(performance.now*.0004+i)*dt*.15;w.position.x+=Math.cos(performance.now*.0002+i+w.userData.phase)*dt*.5;});
const target=new THREE.Vector3(player.position.x,player.position.y+2.5,player.position.z);const distCam=9;camera.position.x=target.x+Math.sin(yaw)*distCam*Math.cos(pitch);camera.position.z=target.z+Math.cos(yaw)*distCam*Math.cos(pitch);camera.position.y=target.y+distCam*Math.sin(pitch)+2.2;camera.lookAt(target.x,target.y+1.5,target.z);
document.getElementById('sp').style.width=stamina+'%';document.getElementById('hp').style.width=hp+'%';const mins=Math.floor((642+timeOfDay*60)%1440),h=Math.floor(mins/60)%24,m=mins%60;document.getElementById('clock').textContent=String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');renderer.render(scene,camera)}animate();addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
