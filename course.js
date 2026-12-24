// The seas and daily courses. The game and the server both read this file, so they always agree on what is out there.
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
export const rngOf=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
/* ---------- the seas ---------- u: where the sun sits in the photo; lo/hi: grade near the horizon and overhead */
export const SEAS=[
{name:'Golden swell',line:'Long evening rollers, straight into the sun.',sw:['#4b6d96','#e9a25f','#1c4a4c','#0a2229'],sky:'gold',u:.6072,el:7.8,az:15,lo:[1.4,.86,.52],hi:[.86,.84,1.08],ex:.62,sat:1.2,con:1.2,sun:[7,3.3,1.25],li:1.1,deep:[.004,.014,.018],scat:[.018,.062,.046],fog:.0015,amp:1,rough:.85,big:.96,film:1.25,lamp:.25,gust:1},
{name:'Night storm',line:'Rain, thunder and very steep water.',sw:['#0d1722','#33475a','#12262f','#060d12'],sky:'storm',u:.4685,el:34,az:-24,lo:[.52,.7,.92],hi:[.34,.48,.70],ex:.115,sat:.8,con:1.75,sun:[.05,.075,.11],li:1.4,deep:[.004,.013,.018],scat:[.02,.075,.08],fog:.0042,amp:1.42,rough:1.35,big:1.08,film:3.9,lamp:1.5,rain:1,bolt:1,gust:1.35},
{name:'Fog bank',line:'You will hear the rocks before you see them.',sw:['#8d9aa3','#c9c6bf','#41565a','#1f2f33'],sky:'fog',u:.5989,el:9,az:20,lo:[1.02,.98,.94],hi:[.9,.97,1.05],ex:.72,sat:.75,con:.95,sun:[1.1,.92,.72],li:1,deep:[.010,.026,.030],scat:[.035,.09,.09],fog:.0098,amp:.85,rough:.6,big:.9,film:1.1,lamp:.9,rocks:1.5,gust:.8},
{name:'Ice field',line:'Quiet water, hard white edges.',sw:['#2f5f9c','#d5e3ea','#2a6f7e','#0a2a38'],sky:'ice',u:.6379,el:12.7,az:-25,lo:[1.02,1,1],hi:[.82,.95,1.12],ex:.55,sat:1,con:1.15,sun:[6.5,5.6,4.6],li:1.05,deep:[.003,.016,.026],scat:[.012,.066,.078],fog:.0019,amp:.66,rough:.62,big:.9,film:1.05,lamp:.12,ice:1,rocks:1.6,gust:.9},
{name:'Moonlit run',line:'A clear night and a bright road of light.',sw:['#0a1226','#2b4263','#10243a','#040a14'],sky:'moon',u:.5989,el:17.1,az:11,lo:[.55,.72,1.05],hi:[.40,.56,1.0],ex:.055,sat:.9,con:1.55,sun:[.26,.33,.46],li:1.5,deep:[.003,.010,.019],scat:[.012,.05,.07],fog:.0021,amp:1.1,rough:.9,big:1,film:2.1,lamp:1.35,gust:1},
{name:'Whale water',line:'Blue trade wind. Something large is feeding here.',sw:['#2a63ad','#bcd6ea','#1f7f94','#08344a'],sky:'blue',u:.595,el:47.9,az:34,lo:[1,1,1],hi:[.86,.97,1.12],ex:.6,sat:1.12,con:1.1,sun:[2.7,2.5,2.2],li:2.2,deep:[.002,.015,.034],scat:[.007,.062,.082],fog:.0015,amp:1.15,rough:1.05,big:1,film:1.0,lamp:0,whale:1,gust:1.1}];
export const LEGS=[400,820,1280], PAY=[1,2,3], WORD=['','','double','triple'];
export const EPOCH=new Date(2026,11,23);
export const today=()=>{const d=new Date;return Math.max(1,Math.round((new Date(d.getFullYear(),d.getMonth(),d.getDate())-EPOCH)/864e5)+1)};
export const seaOf=k=>k[0]==='p'?(+k.slice(1))%6:(+k-1)%6;
export const nameOf=k=>k[0]==='p'?SEAS[seaOf(k)].name:'Crossing '+k+', '+SEAS[seaOf(k)].name;
export const SAILS=[['Tan bark','#8a4a34',0],['Harbour white','#ded7c4',300],['Signal yellow','#c98d12',900],['Deep teal','#17595c',1800],['Black flag','#1d1f24',3200],['Magenta','#96124c',5000]];
export function layout(key){ // same key, same sea, everywhere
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

/* the most cargo anyone could be carrying after p metres; the extra covers other sailors' wrecks */
export const mostCargo=(key,p)=>{const c=layout(key);return c.items.reduce((n,q)=>n+(q.p<=p+5?q.v:0),0)+c.wrecks.reduce((n,q)=>n+(q.p<=p+14?40:0),0)+150};
