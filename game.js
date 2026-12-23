import * as G3 from './world.js';
import {$,clamp,lerp,smooth,PI,calm,touch,rngOf,WL,U,renderer,scene,cam,setLook,setWake,burst,moveSpray,rain,boat,man,rig,tiller,main,jib,bend,lampG,lampLook,sailC,rock,oldShip,smallWreck,buoy,item,island,whale,world,film,render,pace,setO,dome,WK} from './world.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const HOME='https://claude.ai/artifact/1r8SPJycpiqrSMmQ142pqe'; // public address used in shared links
/* ---------- saved on this device ---------- */
const KEY='one-crossing-1';
let save={bank:0,days:{},wrecks:[],friends:[],name:'',sail:0,mute:false,seen:false};
try{Object.assign(save,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(save))}catch(e){}};


/* ---------- the seas ---------- u: where the sun sits in the photo; lo/hi: grade near the horizon and overhead */
const SEAS=[
{name:'Golden swell',line:'Long evening rollers, straight into the sun.',sw:['#4b6d96','#e9a25f','#1c4a4c','#0a2229'],sky:'gold',u:.6072,el:7.8,az:15,lo:[1.4,.86,.52],hi:[.86,.84,1.08],ex:.62,sat:1.2,con:1.2,sun:[7,3.3,1.25],li:1.1,deep:[.004,.014,.018],scat:[.018,.062,.046],fog:.0015,amp:1,rough:.85,big:.96,film:1.25,lamp:.25,gust:1},
{name:'Night storm',line:'Rain, thunder and very steep water.',sw:['#0d1722','#33475a','#12262f','#060d12'],sky:'storm',u:.4685,el:34,az:-24,lo:[.52,.7,.92],hi:[.34,.48,.70],ex:.115,sat:.8,con:1.75,sun:[.05,.075,.11],li:1.4,deep:[.004,.013,.018],scat:[.02,.075,.08],fog:.0042,amp:1.42,rough:1.35,big:1.08,film:3.9,lamp:1.5,rain:1,bolt:1,gust:1.35},
{name:'Fog bank',line:'You will hear the rocks before you see them.',sw:['#8d9aa3','#c9c6bf','#41565a','#1f2f33'],sky:'fog',u:.5989,el:9,az:20,lo:[1.02,.98,.94],hi:[.9,.97,1.05],ex:.72,sat:.75,con:.95,sun:[1.1,.92,.72],li:1,deep:[.010,.026,.030],scat:[.035,.09,.09],fog:.0098,amp:.85,rough:.6,big:.9,film:1.1,lamp:.9,rocks:1.5,gust:.8},
{name:'Ice field',line:'Quiet water, hard white edges.',sw:['#2f5f9c','#d5e3ea','#2a6f7e','#0a2a38'],sky:'ice',u:.6379,el:12.7,az:-25,lo:[1.02,1,1],hi:[.82,.95,1.12],ex:.55,sat:1,con:1.15,sun:[6.5,5.6,4.6],li:1.05,deep:[.003,.016,.026],scat:[.012,.066,.078],fog:.0019,amp:.66,rough:.62,big:.9,film:1.05,lamp:.12,ice:1,rocks:1.6,gust:.9},
{name:'Moonlit run',line:'A clear night and a bright road of light.',sw:['#0a1226','#2b4263','#10243a','#040a14'],sky:'moon',u:.5989,el:17.1,az:11,lo:[.55,.72,1.05],hi:[.40,.56,1.0],ex:.055,sat:.9,con:1.55,sun:[.26,.33,.46],li:1.5,deep:[.003,.010,.019],scat:[.012,.05,.07],fog:.0021,amp:1.1,rough:.9,big:1,film:2.1,lamp:1.35,gust:1},
{name:'Whale water',line:'Blue trade wind. Something large is feeding here.',sw:['#2a63ad','#bcd6ea','#1f7f94','#08344a'],sky:'blue',u:.595,el:47.9,az:34,lo:[1,1,1],hi:[.86,.97,1.12],ex:.6,sat:1.12,con:1.1,sun:[2.7,2.5,2.2],li:2.2,deep:[.002,.015,.034],scat:[.007,.062,.082],fog:.0015,amp:1.15,rough:1.05,big:1,film:1.0,lamp:0,whale:1,gust:1.1}];
const LEGS=[400,820,1280], PAY=[1,2,3], WORD=['','','double','triple'];
const EPOCH=new Date(2026,11,23);
const today=()=>{const d=new Date;return Math.max(1,Math.round((new Date(d.getFullYear(),d.getMonth(),d.getDate())-EPOCH)/864e5)+1)};
const seaOf=k=>k[0]==='p'?(+k.slice(1))%6:(+k-1)%6;
const nameOf=k=>k[0]==='p'?SEAS[seaOf(k)].name:'Crossing '+k+', '+SEAS[seaOf(k)].name;
const SAILS=[['Tan bark','#8a4a34',0],['Harbour white','#ded7c4',300],['Signal yellow','#c98d12',900],['Deep teal','#17595c',1800],['Black flag','#1d1f24',3200],['Magenta','#96124c',5000]];
const paintSail=()=>sailC.value.set(SAILS[save.sail][1]);

/* ---------- the same waves, worked out here so the boat rides what you see ---------- */
const Wv=WL.map(([L,a,A])=>{const k=2*PI/L;return{dx:Math.sin(a),dz:Math.cos(a),k,A,w:Math.sqrt(9.8*k)}});
let ampNow=1;const rogues=[];
function ridge(r,x,z){const q=r.dx*x+r.dz*z-r.s,l=(-r.dz*x+r.dx*z-r.lc)/r.L,w=q>0?r.w*.62:r.w*1.4;return r.a*Math.exp(-q*q/(w*w)-l*l)}
function disp(x,z,t,o){let X=0,Y=0,Z=0;for(const w of Wv){const p=w.k*(w.dx*x+w.dz*z)-w.w*t,c=Math.cos(p),A=w.A*ampNow;X+=.7*A*w.dx*c;Z+=.7*A*w.dz*c;Y+=A*Math.sin(p)}for(const r of rogues){const h=ridge(r,x,z);Y+=h;X+=r.dx*h*.3;Z+=r.dz*h*.3}o.x=X;o.y=Y;o.z=Z;return o}
const _d={x:0,y:0,z:0};
function heightAt(x,z,t){let a=x,b=z;for(let i=0;i<4;i++){disp(a,b,t,_d);a=x-_d.x;b=z-_d.z}disp(a,b,t,_d);_d.rx=a;_d.rz=b;return _d.y}

/* ---------- a course ---------- */
let course={rocks:[],items:[],waves:[],wrecks:[],isles:[],gusts:[],buoys:[]};
function layout(key){ // same key, same sea, everywhere
  const S=SEAS[seaOf(key)],n=key[0]==='p'?900+ +key.slice(1):+key,r=rngOf(n*7919+13),C={rocks:[],items:[],waves:[],wrecks:[],isles:[],gusts:[],buoys:[]};let px=0;
  for(let i=0;i<2;i++)C.wrecks.push({ship:1,p:250+i*430+r()*230,x:(r()<.5?-1:1)*(16+r()*14)-6,rot:r()*6});
  LEGS.forEach((end,l)=>{const a=l?LEGS[l-1]:0;
    C.isles.push({p:end-4,x:88,n:l+1});C.buoys.push({p:end-14,x:34},{p:end-14,x:-14});for(let p=a+90;p<end-60;p+=130)C.buoys.push({p,x:42},{p:p+65,x:-66});
    for(let p=a+(l?55:70);p<end-30;p+=40+r()*10){const nx=clamp(px+(r()-.5)*56,-38,30);for(let i=0;i<4;i++){const t=i/4;C.items.push({x:lerp(px,nx,t*t*(3-2*t)),p:p+i*8,v:10})}px=nx;
      if(r()<.32+.14*l){const s=r()<.5?-1:1;C.items.push({x:clamp(px+s*(15+r()*9),-52,33),p:p+30,v:30})}}
    C.items=C.items.filter(q=>!C.wrecks.some(w=>Math.hypot(w.p-q.p,w.x-q.x)<7));
    const k=Math.round((3+l*2)*(S.rocks||1));for(let i=0,g=0;i<k&&g<200;g++){const R=2+r()*(2.2+l*.6)*(S.ice?1.35:1),p=a+80+r()*(end-a-135),x=-58+r()*98;if(C.items.some(q=>Math.abs(q.p-p)<R+7&&Math.abs(q.x-x)<R+6)||C.rocks.some(q=>Math.hypot(q.p-p,q.x-x)<R+q.r+10)||C.wrecks.some(q=>Math.hypot(q.p-p,q.x-x)<R+14))continue;C.rocks.push({x,p,r:R,s:r()*20});i++}
    const m=[4,5,6][l],gap=(end-a-85)/m;for(let i=0;i<m;i++){const s=r()<.5?-1:1,p=a+(l?18:26)+i*gap+r()*gap*.3,w={p,a:s*(.2+r()*(.5+.3*l)),A:([2.7,3.9,4.9][l]+r()*[.6,.8,1.1][l])*S.big,whale:S.whale&&i%2==1};C.waves.push(w);
      if(l&&r()<.3+.2*l&&!w.whale)C.waves.push({p:p+20+r()*6,a:-s*(.15+r()*.45),A:w.A*(.82+r()*.3),second:1}); // a second wave right behind, from the other side
      if((l||i>1)&&r()<.45+.18*l)C.gusts.push({p:p+gap*(.5+r()*.18),s:([.5,.8,.96][l]+r()*.12)*(S.gust||1)})}});
  C.waves.sort((a,b)=>a.p-b.p);return C}
let S0=SEAS[0];
function setSea(key){S0=SEAS[seaOf(key)];ampNow=S0.amp;U.uRough.value=S0.rough;rain.material.uniforms.uRa.value=S0.rain||0;lampLook(S0.lamp);paintSail();return setLook(S0)}
function build(key){
  world.traverse(o=>{if(o.isMesh&&o.geometry.userData.own)o.geometry.dispose()});world.clear();course=layout(key);const S=SEAS[seaOf(key)];
  const ships=['The Marigold','Second Chance','Patience','The Heron','Good Intent','Little Wren','Providence'],r=rngOf(seaOf(key)*31+5);
  for(const w of course.wrecks)w.name=ships.splice(r()*ships.length|0,1)[0];
  for(const w of save.wrecks.filter(w=>w.k===key).slice(-3))course.wrecks.push({name:'You, '+w.c+' lost',p:w.p,x:w.x,mine:1});
  for(const w of save.friends.filter(w=>w.k===key))course.wrecks.push({name:w.n,p:w.p,x:w.x,friend:1});
  for(const q of course.rocks){q.o=rock(q.r,q.s,S.ice);q.o.position.set(q.x,S.ice?q.r*.05:0,-q.p);world.add(q.o)}
  for(const q of course.items){q.o=item(q.v);q.got=false;q.r=Math.random()*6;world.add(q.o)}
  for(const q of course.wrecks){q.o=q.ship?oldShip(q.name):smallWreck(q.name,q.friend);q.got=false;q.r=q.rot??q.p*1.3;world.add(q.o);if(q.ship)course.rocks.push({x:q.x,p:q.p,r:3,ship:1})}
  for(const q of course.isles){q.o=island(q.n*3.7+seaOf(key),q.n);q.o.position.set(q.x,0,-q.p);world.add(q.o)}
  for(const q of course.buoys){q.o=buoy();q.r=Math.random()*6;world.add(q.o)}
  for(const g of course.gusts)g.done=false}

/* ---------- sound, all made here ---------- */
let AC,au={};
function audio(){if(AC||save.mute)return;try{AC=new(window.AudioContext||window.webkitAudioContext)}catch(e){return}
  const b=AC.createBuffer(1,AC.sampleRate*3,AC.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=(l+.03*(Math.random()*2-1))/1.03;d[i]=l*3.2}
  au.nb=b;au.out=AC.createGain();au.out.gain.value=.8;au.out.connect(AC.destination);
  const mk=(type,f,q,g)=>{const s=AC.createBufferSource();s.buffer=b;s.loop=true;const F=AC.createBiquadFilter();F.type=type;F.frequency.value=f;F.Q.value=q;const v=AC.createGain();v.gain.value=g;s.connect(F).connect(v).connect(au.out);s.start(0,Math.random()*2);return{F,v}};
  au.sea=mk('lowpass',420,.4,.5);au.wind=mk('bandpass',700,1.6,.12);au.rush=mk('highpass',900,.3,0);if(AC.createStereoPanner){au.rush.pan=AC.createStereoPanner();au.rush.v.disconnect();au.rush.v.connect(au.rush.pan).connect(au.out)}}
function tone(f,d=.25,v=.12,type='sine',when=0){if(!AC||save.mute)return;const t=AC.currentTime+when,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(au.out);o.start(t);o.stop(t+d+.05)}
function boom2(f,d,v){if(!AC||save.mute)return;const t=AC.currentTime,s=AC.createBufferSource(),F=AC.createBiquadFilter(),g=AC.createGain();s.buffer=au.nb;F.type='lowpass';F.frequency.setValueAtTime(f,t);F.frequency.exponentialRampToValueAtTime(60,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(F).connect(g).connect(au.out);s.start(t,Math.random());s.stop(t+d)}
const bell=()=>{for(const[f,v]of[[523,.14],[1318,.07],[1975,.04]])tone(f,2.4,v)};
$('mute').onclick=()=>{save.mute=!save.mute;keep();if(!save.mute){audio();AC&&AC.resume();if(au.out)au.out.gain.value=.8}else if(au.out)au.out.gain.value=0;muteT()};
const muteT=()=>$('mute').textContent=save.mute?'Sound off':'Sound on';muteT();


/* ---------- state ---------- */
const B={x:0,z:0,y:0,vy:0,h:0,sp:5,ph:0,pv:0,pit:0,rud:0,sail:0};
let mode='title',key=''+today(),scored=false,T=0,runT=0,water=0,cargo=0,leg=0,squall=-150,shake=0,sinkT=0,nextWave=0,hintT=0,flash=0,boltT=3,camY=0,glance=0,paused=false,taught={},dark=0,sinkInfo=null,gust=null,gustF=0,wet=0,assist=true,last=0,bail=0;
const inp={l:0,r:0,sail:0,drag:0,ptr:null,x0:0};let trail=[],wh=null;
const say=(t,s=2.6)=>{const h=$('hint');h.textContent=t;h.classList.add('on');hintT=s};
const prog=()=>-B.z, load=()=>Math.min(1,cargo/450);
const LG=boat.children.filter(o=>!o.visible);

function reset(){Object.assign(B,{x:0,z:0,y:0,vy:0,h:0,sp:5,ph:0,pv:0,pit:0,rud:0,sail:0});rogues.length=0;trail=[];runT=water=cargo=leg=nextWave=dark=gustF=glance=wet=bail=0;squall=-150;taught={};wh=gust=null;whale.visible=false;U.uGust.value.w=0;LG.forEach(c=>c.visible=false);inp.l=inp.r=inp.sail=inp.drag=0;inp.ptr=null;$('sail').classList.remove('on')}
async function start(k,count){key=k;scored=count;assist=!save.seen;audio();AC&&AC.resume();document.activeElement?.blur();$('fade').classList.add('on');await new Promise(r=>setTimeout(r,window.HOLD?0:320));
  await setSea(k);build(k);reset();mode='sail';camY=0;$('title').hidden=true;$('sheet').hidden=true;$('hud').hidden=false;$('mute').hidden=false;$('cargo').textContent=0;last=0;$('fade').classList.remove('on');
  $('marks').innerHTML=LEGS.map((l,i)=>`<b id="h${i}" style="left:${l/LEGS[2]*100}%">${i+1}</b>`).join('')+course.wrecks.map(w=>w.friend||w.mine?`<s style="left:${clamp(w.p/LEGS[2]*100,0,99)}%"></s>`:'').join('');
  bell();const f=course.wrecks.filter(w=>w.friend);say(f.length?f[0].name+' went down out here':SEAS[seaOf(k)].name,3)}
function spawnRogue(w,dist=150){const r={a:0,A:w.A,w:9.5+w.A*.62,L:80,c:13,age:0,hit:false},f=w.a;r.dx=-Math.sin(f);r.dz=Math.cos(f);r.s=r.dx*B.x+r.dz*B.z-dist;r.lc=-r.dz*B.x+r.dx*B.z;if(rogues.length>2)rogues.shift();rogues.push(r);return r}
function breach(side){wh={t:0,x:B.x+Math.sin(B.h)*56+side*22,z:B.z-Math.cos(B.h)*56,s:side};whale.visible=true;say('Whale!',1.8)}

/* one fixed step of the game */
function step(dt){
  T+=dt;
  for(const r of rogues){r.age+=dt;r.s+=r.c*dt;r.a=r.A*smooth(0,3,r.age);const l=-r.dz*B.x+r.dx*B.z;r.lc+=(l-r.lc)*dt*.8;const q=r.dx*B.x+r.dz*B.z-r.s;r.q=q;if(q<-30)r.a*=smooth(-120,-30,q);
    // wind tears spray off the top
    if(q<120&&q>-40&&r.a>2.2&&Math.random()<dt*r.a*(touch?7:13)){const o=(Math.random()-.5)*64,x=B.x-r.dx*q-r.dz*o,z=B.z-r.dz*q+r.dx*o,h=heightAt(x,z,T);burst(x,h+.1,z,2,2.6,1.2,2.6,r.dx*9,r.dz*9)}}
  for(let i=rogues.length;i--;)if(rogues[i].q<-118)rogues.splice(i,1);
  const play=mode==='sail',sink=mode==='sink'||mode==='done';
  let steer=0,want=.35;
  if(play){runT+=dt;steer=clamp(inp.r-inp.l+inp.drag,-1,1);want=inp.sail?1:0}else if(mode==='title'){steer=clamp(-B.h*2-Math.sin(B.x*.02),-1,1)*.4;want=.75}
  B.rud+=(steer-B.rud)*Math.min(1,dt*9);B.sail+=(want-B.sail)*Math.min(1,dt*(want>B.sail?2.6:4.2));
  const fx=Math.sin(B.h),fz=-Math.cos(B.h),rx=-fz,rz=fx,e=1.7,W=load();
  const hF=heightAt(B.x+fx*e,B.z+fz*e,T),hA=heightAt(B.x-fx*e,B.z-fz*e,T),hR=heightAt(B.x+rx*e,B.z+rz*e,T),hL=heightAt(B.x-rx*e,B.z-rz*e,T),h=heightAt(B.x,B.z,T)-W*.10-water*.16;
  let big=0;for(const r of rogues)big+=(ridge(r,B.x+rx*e,B.z+rz*e)-ridge(r,B.x-rx*e,B.z-rz*e))/(2*e);
  const sF=(hF-hA)/(2*e),sR=(hR-hL)/(2*e)-big;
  // gust: a dark patch that runs down on you; full sail inside it lays the boat over
  if(gust){gust.t+=dt;const k=gust.t/gust.eta;gust.x=lerp(gust.x0,B.x,Math.min(1,k));gust.z=lerp(gust.z0,B.z-8,Math.min(1,k));if(k>1)gust.z=B.z-8+(gust.t-gust.eta)*2;U.uGust.value.set(gust.x,gust.z,30,smooth(0,1,gust.t)*(1-smooth(gust.eta+3.2,gust.eta+4.6,gust.t)));gustF=gust.s*smooth(gust.eta-.5,gust.eta+.6,gust.t)*(1-smooth(gust.eta+2.9,gust.eta+4,gust.t));if(gust.t>gust.eta+4.6)gust=null}else{gustF=0;U.uGust.value.w=0}
  if(!sink){
    const tgt=lerp(5.4,12,B.sail)*(1-water*.25)*(1-W*.07)+gustF*B.sail*2;B.sp+=(tgt-B.sp)*dt*(tgt<B.sp?1.5:1)-sF*5*dt;B.sp=clamp(B.sp,1.5,16);
    B.h+=(B.rud*lerp(1.2,.74,B.sail)*(1-W*.2)+gustF*B.sail*.22)*dt;if(play)B.h=clamp(B.h,-1.75,1.75);
    B.x+=(fx*B.sp)*dt;B.z+=(fz*B.sp)*dt;for(const r of rogues){const p=ridge(r,B.x,B.z);B.x+=r.dx*p*.35*dt;B.z+=r.dz*p*.35*dt}
    if(play){const o=Math.abs(B.x+12)-50;if(o>0){B.x-=Math.sign(B.x+12)*Math.min(12,o*1.3)*dt;if(!taught.edge){taught.edge=1;say('The current is pulling you back')}}}
    const aim=Math.atan(sR)*.85+big*2.95+B.rud*B.sail*.16-.07*B.sail-gustF*B.sail*B.sail*1.02;B.pv+=((aim-B.ph)*15-B.pv*3.1)*dt;B.ph+=B.pv*dt}
  B.pit+=(Math.atan(sF)*.95-B.pit)*Math.min(1,dt*7);
  const over=B.y-h;if(sink){sinkT+=dt;B.y=h-sinkT*sinkT*.42;B.ph+=(Math.sign(B.ph||1)*2.9-B.ph)*dt*1.6;B.pit-=dt*.22;B.sp*=1-dt}
  else{B.vy+=(over>0?-15:-over*70-B.vy*7)*dt;if(over<-.9)B.y=h-.9;const was=B.vy;B.y+=B.vy*dt;if(over<.05&&was<-3.2&&play){const n=Math.min(60,-was*9);for(const s of[-1,1])burst(B.x+fx*2.4+rx*s*.8,B.y+.2,B.z+fz*2.4+rz*s*.8,n*.5,4.6,.9,1.5,rx*s*3+fx*3,rz*s*3+fz*3);shake=Math.max(shake,.2);wet=Math.max(wet,.5);boom2(500,.5,.35);B.vy*=.3}}
  if(!sink&&Math.random()<dt*(5+B.sp*2.4)&&sF>.03){const s=Math.random()<.5?-1:1;burst(B.x+fx*3+rx*s*.4,h+.35,B.z+fz*3+rz*s*.4,2,2+B.sp*.17,.4,.75,rx*s*2.4+fx*B.sp*.4,rz*s*2.4+fz*B.sp*.4)}
  heightAt(B.x-fx*2.6,B.z-fz*2.6,T);if(!trail.length||Math.hypot(trail[0].x-_d.rx,trail[0].z-_d.rz)>.9){trail.unshift({x:_d.rx,z:_d.rz,rx,rz,t:T,s:B.sp});if(trail.length>WK-1)trail.pop()}
  if(play)rules(dt,h);
  if(wh){wh.t+=dt;const t=wh.t/3.1;if(t>1.25){wh=null;whale.visible=false}else{const y=-9.5+Math.sin(clamp(t,0,1)*PI)*17.5;whale.position.set(wh.x-wh.s*t*13,y,wh.z+t*2);whale.rotation.set(0,wh.s*PI/2,0);whale.rotateX(lerp(1.15,-1.0,t));whale.rotateZ(t*1.9);
    if(t>.2&&t<.8&&Math.random()<.5)burst(wh.x-wh.s*t*13,y+1,wh.z+t*2,2,1.5,2.4,1.6);
    if(!wh.a&&t>.17){wh.a=1;burst(wh.x-wh.s*2,.8,wh.z,110,10,3.5,3);boom2(900,1,.5)}if(!wh.b&&t>.86){wh.b=1;burst(wh.x-wh.s*12,.8,wh.z+2,240,14,6,4.4);boom2(700,1.8,.9);shake=Math.max(shake,.3)}}}
}
function rules(dt,h){
  const p=prog(),W=load();
  while(nextWave<course.waves.length&&course.waves[nextWave].p<p){const w=course.waves[nextWave++];if(w.whale){breach(Math.sign(w.a));spawnRogue(w,128)}else spawnRogue(w)}
  for(const g of course.gusts)if(!g.done&&g.p<p){g.done=true;gust={t:0,eta:4.4,s:g.s,x0:B.x-46,z0:B.z-40,x:0,z:0};tone(1250,1.6,.03,'sine');if(!taught.gust){taught.gust=1;say('Dark water, a gust is coming. Ease the sail',3)}}
  if(gust&&gustF>.35&&B.sail>.6&&!gust.w){gust.w=1;say('Ease the sail!',1.4)}
  // the big wave coming next
  let n=null;for(const r of rogues)if(r.q>-2&&(!n||r.q<n.q))n=r;
  const ar=$('arrow');let gl=0;if(n&&n.q<125&&n.age>.7){let a=Math.atan2(-n.dx,n.dz)-B.h;a=Math.atan2(Math.sin(a),Math.cos(a));gl=clamp(a*.55,-.5,.5)*smooth(118,85,n.q);const ok=Math.abs(a)<.5,show=leg===0||assist;ar.style.opacity=show?1:0;ar.style.transform=`rotate(${a-glance}rad)`;ar.classList.toggle('ok',ok);
    if(!taught.wave){taught.wave=1;say(show?'Big wave. Steer until the arrow points up':'Big wave. Turn your bow into it',3)}
    if(leg>0&&!assist&&!taught.read){taught.read=1;say('No arrow from here. Read the water',3.4)}
    if(!taught.ease&&ok&&n.q<48&&n.q>26&&B.sail>.6&&n.A>2.6){taught.ease=1;say('Let the sail go before it hits',2.2)}
    if(!n.hit&&n.q<3){n.hit=true;const fast=clamp((B.sp-8)/4,0,1),gulp=fast*clamp((n.A-2.4)/3,0,1)*.42*(1+.35*W);water+=gulp;boom2(420,1.2,.4+n.A*.06);const bx=-n.dx,bz=-n.dz;burst(B.x+bx*2.6,h+.6,B.z+bz*2.6,26+n.A*7,4+n.A*.55+fast*2,2.2,2.1,n.dx*5,n.dz*5);wet=1;shake=Math.max(shake,.12+n.A*.03+gulp*.5);B.sp*=ok?lerp(.92,.7,fast):.6;if(gulp>.1){B.pit+=.22;say('Too fast. The bow went under',1.8)}}}
  else ar.style.opacity=0;
  glance+=(gl-glance)*Math.min(1,dt*1.6);
  const roll=Math.abs(B.ph);if(roll>.6)water+=(roll-.6)*1.25*(1+.4*W)*dt;
  bail=!inp.sail&&water>.02?1:0;if(bail)water-=dt*.036; // hands are free to bail only when the sail is loose
  const sp=[6.6,7.0,7.35][leg];squall+=sp*dt;if(squall<p-165)squall=p-165;const gap=p-squall;dark+=(smooth(75,0,gap)-dark)*dt*2;U.uDark.value=dark;if(gap<70&&!taught.sq){taught.sq=1;say('The squall is catching you. More sail!',3)}if(gap<8)water+=dt*.13;
  for(const q of course.items)if(!q.got&&Math.abs(q.p-p)<4&&Math.hypot(q.x-B.x,q.p-p)<3.1){q.got=true;q.o.visible=false;cargo+=q.v;const k=cargo/10%5|0;tone([523,587,659,784,880][k],.3,.10,'triangle');boom2(900,.12,.25);burst(q.x,h+.4,-q.p,10,3,.6,.8);LG.forEach((c,i)=>c.visible=cargo>=[10,50,100,180,270,370][i]);pop()}
  for(const q of course.wrecks)if(!q.got&&Math.hypot(q.x-B.x,q.p-p)<(q.ship?12:9.5)){q.got=true;cargo+=40;pop();tone(392,.5,.12,'triangle');tone(587,.6,.1,'triangle',.12);say(q.mine?'You salvaged 40 from your own wreck':'Salvaged 40 from '+q.name,2.4)}
  for(const q of course.rocks){const d=Math.hypot(q.x-B.x,q.p-p),m=q.r+1.25;if(d<m){const nx=(B.x-q.x)/d,nz=(B.z+q.p)/d;B.x=q.x+nx*(m+.4);B.z=-q.p+nz*(m+.4);if(!q.t||T-q.t>.7){q.t=T;water+=.32;B.sp*=.3;B.pv+=nx*2;shake=.6;boom2(300,.7,.9);tone(90,.3,.3,'square');burst(B.x,h+.5,B.z,50,5.5,1.6,1.8);wet=1;say(q.ship?'You hit the wreck':S0.ice?'You hit the ice':'You hit a rock',1.6)}}}
  water=clamp(water,0,1);
  if(roll>1.22||water>=1){lose(roll>1.22?(gustF>.35?'A gust laid you flat':'A wave rolled you over'):'The boat filled with water');return}
  if(p>=LEGS[leg])harbour();
  if(assist){if(runT>1.2&&!taught.a){taught.a=1;say(touch?'Drag anywhere to steer. Hold the button for sail.':'Steer with ← and →. Hold Space for more sail.',4)}if(runT>7&&!taught.b){taught.b=1;say('Pick up crates. Stay ahead of the squall.',3)}if(water>.25&&!taught.c&&hintT<=0){taught.c=1;say('Let the sail go to bail out water',3)}}
}
let popT=0;function pop(){popT=.3;$('cargo').textContent=cargo}
function lose(why){mode='sink';sinkT=0;const p=Math.round(prog());sinkInfo={p,x:Math.round(B.x),why};burst(B.x,B.y+.6,B.z,150,7,3,2.6);boom2(260,2,1);shake=.6;wet=1;$('arrow').style.opacity=0;say(why,3);setTimeout(()=>{if(mode==='sink')finish(false)},3000)}
function harbour(){mode='harbour';bell();save.seen=true;keep();$('h'+leg).classList.add('done');$('arrow').style.opacity=0;$('hint').classList.remove('on');
  if(leg===2)return finish(true);const n=leg+1,next=n===1?'Bigger waves, some in pairs, and no arrow to help you.':'The worst water of the day.';
  sheet(`<header><h2>Harbour ${n}</h2><p>The keeper bails out your boat and asks if you're staying.</p></header><div class="in"><div class="big">${cargo*PAY[leg]}<small>${n>1?`${cargo} cargo, paid ${WORD[n]}`:'if you stop here'}</small></div><p>Harbour ${n+1} pays ${WORD[n+1]}. ${next} If you sink on the way, all of it goes down with you.</p><button id="on">Sail on for Harbour ${n+1}</button><button id="stop" class="alt">Stop here and keep ${cargo*PAY[leg]}</button></div>`,{on(){leg=n;water=0;squall=Math.min(squall,prog()-125);$('sheet').hidden=true;mode='sail';last=0;say('Harbour '+(n+1)+' is '+(LEGS[n]-LEGS[n-1])+' m away')},stop(){finish(true)}})}

/* ---------- results and sharing ---------- */
function until(){const d=new Date,m=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1)-d,h=m/36e5|0,q=Math.ceil(m/6e4)%60;return h?`${h} h ${q} min`:`${q} min`}
function finish(safe){
  mode='done';const n=leg+1,score=safe?cargo*PAY[leg]:0,p=safe?LEGS[leg]:sinkInfo.p,left=Math.max(1,LEGS[leg]-p);
  if(safe){save.bank+=score}else{save.wrecks.push({k:key,p,x:sinkInfo.x,c:cargo});save.wrecks=save.wrecks.slice(-60)}
  if(scored)save.days[key]={safe,score,n,p,cargo,left};save.seen=true;keep();
  const X=clamp(Math.round((sinkInfo?.x||0)+200),0,400);
  const slug=()=>{const w=(save.name||'friend').toLowerCase().replace(/[^a-z0-9]+/g,'').slice(0,12)||'friend';return safe?`home-${key}-${n}-${score}-${w}`:`wreck-${key}-${p}-${X}-${cargo}-${w}`};
  const text=()=>`One Crossing${key[0]==='p'?'':' '+key} (${SEAS[seaOf(key)].name})\n${safe?`Safe in Harbour ${n} with ${score}. Beat that.`:`Sank ${left} m from Harbour ${n} and lost ${cargo} cargo. My wreck is out there.`}\n${home()}#${slug()}`;
  const next=SAILS.find(s=>s[2]>save.bank);
  sheet(`<header><h2>${safe?`Safe in Harbour ${n}`:`Lost ${left} m from Harbour&nbsp;${n}`}</h2><p>${esc(nameOf(key))}${scored?'':', practice'}</p></header><div class="in">
  <div class="big">${safe?score:cargo}<small>${safe?(n>1?`${cargo} cargo, paid ${WORD[n]}`:'cargo brought home'):'cargo went down with you. '+esc(sinkInfo.why)+'.'}</small></div>
  ${safe&&next?`<p>${next[2]-save.bank} more to earn the ${next[0].toLowerCase()} sail.</p>`:''}
  <label>${safe?'Name on your challenge':'Name on your wreck'}<input id="nm" maxlength="12" autocomplete="off" placeholder="Your name" value="${esc(save.name)}"></label>
  <button id="share">${safe?'Copy a challenge for friends':'Copy a link to your wreck'}</button><div id="msg" hidden></div>
  <button id="again" class="alt">${scored?'Practise this sea again':'Try again'}</button><button id="shore" class="txt">Back to shore</button>
  ${scored?`<p>The next sea opens in ${until()}.</p>`:''}</div>`,{
   async share(b){save.name=$('nm').value.trim().slice(0,12);keep();const t=text(),m=$('msg');try{await navigator.clipboard.writeText(t);b.textContent='Copied. Paste it to a friend'}catch(e){b.textContent='Select and copy this'}m.hidden=false;m.textContent=t},
   again(){start(key,false)},shore(){shore()}})}
const home=()=>/claude|localhost|127\.0/.test(location.hostname)&&HOME[0]==='h'?HOME:location.href.split('#')[0];
let sheetAt=0;
function sheet(html,acts){const c=$('card');c.innerHTML=html;c.scrollTop=0;$('sheet').hidden=false;sheetAt=performance.now();inp.l=inp.r=inp.sail=inp.drag=0;inp.ptr=null;$('sail').classList.remove('on');
  for(const k in acts){const b=$(k);if(b)b.onclick=()=>{if(performance.now()-sheetAt>450)acts[k](b)}}}
async function shore(){$('fade').classList.add('on');$('sheet').hidden=true;$('hud').hidden=true;$('mute').hidden=true;key=''+today();friendKey();await setSea(key);build(key);reset();mode='title';sinkInfo=null;sinkT=0;$('title').hidden=false;titleText();$('fade').classList.remove('on')}
let fr=null;
function readLink(){const h=location.hash.slice(1).toLowerCase();let m=/^wreck-(p?\d{1,5})-(\d{1,4})-(\d{1,3})-(\d{1,5})-([a-z0-9]{1,12})$/.exec(h);
  const nm=s=>s[0].toUpperCase()+s.slice(1);
  if(m){const w={k:m[1],p:clamp(+m[2],20,LEGS[2]-6),x:clamp(+m[3]-200,-60,36),c:+m[4],n:nm(m[5])};if(w.k[0]!=='p'&&(+w.k<1||+w.k>today()+1))return;if(!save.friends.some(f=>f.k===w.k&&f.n===w.n&&f.p===w.p)){save.friends.push(w);save.friends=save.friends.slice(-40);keep()}fr={k:w.k,t:`${w.n} sank at ${w.p} m with ${w.c} cargo. The wreck is in this sea.`};return}
  m=/^home-(p?\d{1,5})-([123])-(\d{1,5})-([a-z0-9]{1,12})$/.exec(h);if(m&&(m[1][0]==='p'||+m[1]>=1&&+m[1]<=today()+1))fr={k:m[1],t:`${nm(m[4])} reached Harbour ${m[2]} with ${m[3]}. Your turn.`}}
function friendKey(){if(fr)key=fr.k}
function titleText(){const t=''+today(),d=save.days[t],S=SEAS[seaOf(key)],g=$('go');$('friend').hidden=!fr;if(fr)$('friend').textContent=fr.t;
  $('dayline').textContent=key===t?`Today is crossing ${t}: ${S.name}. ${S.line}`:`${nameOf(key)}. ${S.line}`;g.disabled=false;
  const live=key===t&&!d;g.textContent=live?"Sail today's sea":key===t?'Practise this sea again':'Sail this sea';g.onclick=()=>start(key,live);
  $('blurb').textContent=d&&key===t?`${d.safe?`You reached Harbour ${d.n} today with ${d.score}.`:`You sank ${d.left} m from Harbour ${d.n} today.`} The next sea opens in ${until()}.`:'Carry your cargo from harbour to harbour. Turn your bow into the big waves, because one from the side will roll you over. Ease the sail before it hits.'+(live?' Your first run today is the one that counts.':'');
  $('prac').hidden=$('locker').hidden=false}
$('prac').onclick=()=>{sheet(`<header><h2>Practice seas</h2><p>Sail these as often as you like.</p></header><div class="in"><div class="list">${SEAS.map((s,i)=>`<button id="s${i}"><i style="background:linear-gradient(${s.sw[0]},${s.sw[1]} 58%,${s.sw[2]} 60%,${s.sw[3]})"></i>${s.name}<span>${s.line}</span></button>`).join('')}</div><button id="x" class="txt">Close</button></div>`,{...Object.fromEntries(SEAS.map((s,i)=>['s'+i,()=>start('p'+i,false)])),x(){$('sheet').hidden=true}})};
$('locker').onclick=function lock(){sheet(`<header><h2>Sails</h2><p>${save.bank} cargo brought home so far.</p></header><div class="in"><div class="list">${SAILS.map((s,i)=>`<button id="s${i}" aria-pressed="${save.sail===i}" ${save.bank<s[2]?'disabled':''}><i style="background:${s[1]}"></i>${s[0]}<span>${save.sail===i?'On your boat':save.bank<s[2]?`Bring home ${s[2]}`:'Ready to hoist'}</span></button>`).join('')}</div><button id="x" class="txt">Close</button></div>`,{...Object.fromEntries(SAILS.map((s,i)=>['s'+i,()=>{save.sail=i;keep();paintSail();lock()}])),x(){$('sheet').hidden=true}})};

/* ---------- controls ---------- */
const playing=()=>mode==='sail'&&!paused;
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;const k=e.key;if(mode==='sail'||mode==='sink'){if(k==='ArrowLeft'||k==='a'||k==='A')inp.l=1;else if(k==='ArrowRight'||k==='d'||k==='D')inp.r=1;else if(k===' '||k==='ArrowUp'||k==='w'||k==='W'){inp.sail=1;$('sail').classList.add('on')}else if(k==='Escape'&&mode==='sail')pause();else return;e.preventDefault()}
  else if(k===' '&&e.repeat)e.preventDefault()});
addEventListener('keyup',e=>{const k=e.key;if(k==='ArrowLeft'||k==='a'||k==='A')inp.l=0;if(k==='ArrowRight'||k==='d'||k==='D')inp.r=0;if(k===' '||k==='ArrowUp'||k==='w'||k==='W'){inp.sail=0;$('sail').classList.remove('on')}});
const cv=$('c');
cv.addEventListener('pointerdown',e=>{if(mode!=='sail'||inp.ptr!==null)return;inp.ptr=e.pointerId;inp.x0=e.clientX;try{cv.setPointerCapture(e.pointerId)}catch(_){}});
cv.addEventListener('pointermove',e=>{if(e.pointerId!==inp.ptr)return;const R=Math.min(90,innerWidth*.16);let d=e.clientX-inp.x0;if(Math.abs(d)>R){inp.x0+=d-Math.sign(d)*R;d=Math.sign(d)*R}inp.drag=d/R});
const up=e=>{if(e.pointerId===inp.ptr){inp.ptr=null;inp.drag=0}};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
const sb=$('sail'),sOn=e=>{e.preventDefault();inp.sail=1;sb.classList.add('on');try{sb.setPointerCapture(e.pointerId)}catch(_){}},sOff=()=>{inp.sail=0;sb.classList.remove('on')};
sb.addEventListener('pointerdown',sOn);sb.addEventListener('pointerup',sOff);sb.addEventListener('pointercancel',sOff);addEventListener('contextmenu',e=>{if(mode==='sail')e.preventDefault()});
function pause(){if(mode!=='sail'||paused)return;paused=true;sheet(`<header><h2>Hove to</h2><p>The sea waits for you.</p></header><div class="in"><button id="res">Carry on</button></div>`,{res(){paused=false;$('sheet').hidden=true;last=0}})}
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();AC&&AC.suspend()}else if(AC&&!save.mute)AC.resume()});
addEventListener('hashchange',()=>{fr=null;readLink();if(mode==='title')shore()});


/* ---------- drawing ---------- */
const V=G3.THREE.Vector3,look=new V;let near=[],cy=0,hx=0,hy=0;
function present(dt,sim=dt){
  boat.position.set(B.x,B.y,B.z);boat.rotation.set(B.pit,-B.h,B.ph);
  const s=B.sail,g=gustF;bend(main,lerp(.10,.60,s)+g*s*.25,lerp(.11,.012,s)+g*.04,T,-.25*(1-s));bend(jib,lerp(.08,.42,s)+g*s*.15,lerp(.09,.01,s)+g*.03,T+1);rig.rotation.y=lerp(.30,.66,s)+Math.sin(T*1.7)*.02*(1-s);jib.rotation.y=lerp(.04,.1,s);
  man.rotation.set(-B.pit*.5+(bail?Math.sin(T*7)*.10:0),B.rud*.12,-B.ph*.62);man.position.x=-.06-clamp(B.ph,-.6,.6)*.35;tiller.rotation.y=B.rud*.35;lampG.rotation.set(-B.pit,0,-B.ph+Math.sin(T*2.3)*.05);
  // camera: carried by someone in a boat just behind you
  const P=cam.aspect<1;let dist=P?12.2:9.8,hgt=P?4.7:3.45,yaw=B.h*.88+glance,ahead=9;
  if(mode==='title'){yaw=-.86+Math.sin(T*.05)*.10;dist=P?13:9.6;hgt=1.55;ahead=0}
  if(mode==='sink'||mode==='done'){if(sinkInfo&&sinkT){hgt+=Math.min(3,sinkT*.7);dist+=Math.min(3,sinkT*.6)}ahead=0}
  camY+=(Math.atan2(Math.sin(yaw-camY),Math.cos(yaw-camY)))*Math.min(1,dt*(mode==='title'?9:2.8));
  const sx=Math.sin(camY),sz=-Math.cos(camY),ty=mode==='sink'||mode==='done'?heightAt(B.x,B.z,T):B.y;cy=lerp(cy,ty,Math.min(1,dt*3.4));if(!isFinite(cy))cy=0;
  const X=B.x-sx*dist,Z=B.z-sz*dist,wy=heightAt(X,Z,T),Y=Math.max(cy+hgt,wy+(mode==='title'?.75:1.25));
  shake=Math.max(0,shake-dt*.9);const k=calm?0:shake,hh=calm?0:.05+S0.amp*.03;hx=Math.sin(T*1.13)*.6+Math.sin(T*2.37+1)*.3+Math.sin(T*4.9)*.1;hy=Math.sin(T*1.41+2)*.6+Math.sin(T*2.9)*.3+Math.sin(T*5.7)*.1;
  cam.position.set(X+hx*hh+(Math.random()-.5)*k,Y+hy*hh+(Math.random()-.5)*k,Z+(Math.random()-.5)*k);
  look.set(B.x+sx*ahead,cy+(mode==='title'?(P?-.9:2.3):P?1.6:2.1),B.z+sz*ahead);if(mode==='title'&&cam.aspect>1.15){look.x+=Math.cos(camY)*-2.7;look.z+=Math.sin(camY)*-2.7}
  cam.lookAt(look);if(!calm)cam.rotateZ(mode==='title'?hx*.008:-B.ph*.10+hx*.010*S0.amp);
  dome.position.copy(cam.position);setO(cam.position.x+sx*27,cam.position.z+sz*27);
  for(let i=0;i<3;i++){const r=rogues[i];if(r){U.uR.value[i].set(r.dx,r.dz,r.s,r.a);U.uRb.value[i].set(r.w,r.lc,r.L)}else U.uR.value[i].w=0}
  const p=prog(),vis=S0.fog>.008?240:480,night=S0.lamp>.8;near=[];
  for(const q of course.items){const on=!q.got&&q.p>p-22&&q.p<p+vis*.7;q.o.visible=on;if(on){const y=heightAt(q.x,-q.p,T);q.o.position.set(q.x,y,-q.p);q.o.rotation.set(Math.sin(T*1.3+q.r)*.2,q.r+T*.1,Math.cos(T*1.1+q.r)*.2);const h=q.o.userData.halo;h.visible=night||S0.fog>.008||q.p-p>28;h.material.opacity=night?.5:.26}}
  for(const q of course.wrecks){const on=q.p>p-34&&q.p<p+vis;q.o.visible=on;if(on){const y=heightAt(q.x,-q.p,T);q.o.position.set(q.x,q.ship?y*.25:y*.7,-q.p);q.o.rotation.set(Math.sin(T*.5+q.r)*(q.ship?.02:.08),q.r,Math.cos(T*.43+q.r)*(q.ship?.025:.1));q.o.userData.tag.visible=q.p-p<110&&q.p-p>-8;if(q.ship)near.push([Math.abs(q.p-p-20),q.x,-q.p,3.4])}}
  for(const q of course.buoys){const on=q.p>p-30&&q.p<p+vis*.8;q.o.visible=on;if(on){const y=heightAt(q.x,-q.p,T);q.o.position.set(q.x,y-.15,-q.p);q.o.rotation.set(Math.sin(T*.9+q.r)*.17,q.r,Math.cos(T*.8+q.r)*.17);q.o.userData.light.visible=(T*.5+q.r)%1<.35}}
  for(const q of course.rocks){if(q.ship)continue;q.o.visible=q.p>p-40&&q.p<p+vis;if(q.o.visible){if(S0.ice)q.o.position.y=q.r*.05+heightAt(q.x,-q.p,T)*.35;near.push([Math.abs(q.p-p-20),q.x,-q.p,q.r*1.0])}}
  for(const q of course.isles){q.o.visible=q.p>p-90&&q.p<p+vis*1.6;if(q.o.visible){near.push([Math.abs(q.p-p)*.6,q.x,-q.p,40]);q.o.userData.beam.rotation.y=T*.7;q.o.userData.tag.visible=q.p-p<260&&q.p-p>-20}}
  near.push([Math.max(0,sinkT-1)*99+(mode==='title'||mode==='sail'?1:0),B.x-Math.sin(B.h)*.2,B.z,.35]);
  near.sort((a,b)=>a[0]-b[0]);for(let i=0;i<8;i++){const q=near[i];q?U.uRock.value[i].set(q[1],q[2],q[3]):U.uRock.value[i].set(0,9999,1)}
  lampG.getWorldPosition(U.uLamp.value);U.uLamp.value.y-=.2;G3.uDry.value=mode==='sink'||mode==='done'&&sinkT?0:1;setWake(trail,T,mode!=='sink'&&mode!=='done');moveSpray(dt);
  if(S0.bolt){boltT-=dt;if(boltT<0){boltT=6+Math.random()*8;if(!calm)flash=1;setTimeout(()=>boom2(200,3.4,.7),600+Math.random()*1400)}}flash=Math.max(0,flash-dt*1.4);U.uFlash.value=S0.bolt?flash*flash*(.75+.25*Math.sin(flash*24))*.16:0;
  rain.material.uniforms.uRa.value=Math.max(S0.rain||0,dark*.9);wet=Math.max(wet-dt*.16,S0.rain?.2:0,dark*.45);film.uniforms.wet.value=mode==='title'?(S0.rain?.12:0):wet;
  if(mode!=='title'){$('me').style.left=clamp(p/LEGS[2],0,1)*100+'%';$('squall').style.width=clamp(squall/LEGS[2],0,1)*100+'%';$('wat').style.width=water*100+'%';$('bilge').classList.toggle('bad',water>.6);const bt=bail?'Bailing out':'Water in the boat';if($('bl').textContent!==bt)$('bl').textContent=bt;popT=Math.max(0,popT-dt);$('cargo').style.transform=popT?`scale(${1+popT*.6})`:'';if(hintT>0){hintT-=dt;if(hintT<=0)$('hint').classList.remove('on')}}
  if(AC&&au.sea){const t=AC.currentTime;au.sea.v.gain.setTargetAtTime(.35+ampNow*.2+Math.abs(B.vy)*.02,t,.3);au.wind.v.gain.setTargetAtTime(.06+B.sail*.13+dark*.2+gustF*.4+(gust?.06:0),t,.25);au.wind.F.frequency.setTargetAtTime(480+B.sail*380+gustF*700+Math.sin(T*.7)*120,t,.3);let q=0,pn=0;for(const r of rogues)if(r.q>-10&&r.q<100){const v=(1-r.q/100)*.42;if(v>q){q=v;pn=Math.sin(Math.atan2(-r.dx,r.dz)-camY)}}au.rush.v.gain.setTargetAtTime(q,t,.2);if(au.rush.pan)au.rush.pan.pan.setTargetAtTime(clamp(pn*1.6,-1,1),t,.2)}
  render(T,sim)}

/* ---------- loop ---------- */
let acc=0,slow=0,frames=0;
function loop(now){requestAnimationFrame(loop);if(!window.HOLD_READY)return;const raw=last?(now-last)/1000:1/60;last=now;const dt=Math.min(raw,.1),run=!paused&&mode!=='harbour';
  if(run){acc+=dt;let n=0;while(acc>=1/60&&n<6){step(1/60);acc-=1/60;n++}if(n===6)acc=0}
  present(run?dt:1e-4,run?dt:0);
  if(raw<.25){slow+=raw;if(++frames===50){pace(slow/50);frames=slow=0}}}
setInterval(()=>{if(mode==='title'&&!fr&&$('sheet').hidden&&key!==''+today())shore()},2e4);
readLink();friendKey();await setSea(key);build(key);
window.oneCrossing={G3,renderer,get course(){return course},step,present,start,B,inp,layout,LEGS,rogues,get s(){return{mode,water,cargo,leg,squall,why:sinkInfo?.why,p:prog(),runT,gust:gustF,hasGust:!!gust&&gust.t>gust.eta-1.9}},go(){$('on')?.click()},scene};
present(1/60);titleText();window.HOLD_READY=1;$('fade').classList.remove('on');
if(!window.HOLD)requestAnimationFrame(loop);
