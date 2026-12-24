// Everything the server does. Each action takes (body, ctx) and returns a plain object, or throws Oops.
import {scrypt,randomBytes,timingSafeEqual,createHash,randomInt} from 'node:crypto';
import {q} from './db.js';
import {LEGS,PAY,SAILS,mostCargo} from '../../course.js';
export class Oops extends Error{constructor(status,msg,more){super(msg);this.status=status;this.more=more}}
const bad=(m,s=400,more)=>{throw new Oops(s,m,more)};
const sha=s=>createHash('sha256').update(s).digest('hex');
const derive=(s,salt)=>new Promise((ok,no)=>scrypt(s,salt,32,{N:16384,r:8,p:1},(e,k)=>e?no(e):ok(k)));
async function lock(s){const salt=randomBytes(16);return salt.toString('hex')+':'+(await derive(s,salt)).toString('hex')}
async function opens(s,stored){const[a,b]=(stored||'00:00').split(':'),k=await derive(s,Buffer.from(a,'hex')),w=Buffer.from(b,'hex');return w.length===k.length&&timingSafeEqual(w,k)}
const DUMMY=lock(randomBytes(9).toString('hex'));

/* ---------- checking what people type ---------- */
const str=v=>typeof v==='string'?v:'';
const keyOf=v=>str(v).trim().toLowerCase();
const RUDE=/fuck|shit|cunt|nigg|faggot|rapist|porn|hitler|nazi/,TAKEN=/^(admin|administrator|moderator|onecrossing|support|system|you|friend)$/;
function goodName(v){const n=str(v).trim();if(!/^[A-Za-z0-9]{3,12}$/.test(n))bad('Use 3 to 12 letters or numbers for your sailor name, with no spaces.');if(RUDE.test(n.toLowerCase())||TAKEN.test(n.toLowerCase()))bad('Please choose a different sailor name.');return n}
function goodPass(v,name){const p=str(v);if(p.length<8)bad('Use at least 8 characters for your password.');if(p.length>100)bad('That password is too long.');if(p.toLowerCase()===name.toLowerCase()||/^(12345678\d*|password\d*|qwertyui\w*|(.)\2+)$/i.test(p))bad('That password is too easy to guess.');return p}
const tidy=v=>str(v).normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
function goodQA(b){const s=str(b.question).trim().slice(0,120),a=tidy(b.answer);if(s.length<8)bad('Write a longer question.');if(a.length<3)bad('Your answer needs at least 3 letters or numbers.');if(tidy(s).includes(a))bad('The question gives the answer away. Change one of them.');return[s,a.slice(0,200)]}

/* ---------- slowing down guessing ---------- */
async function hit(k,max,mins,msg){const[r]=await q(`INSERT INTO hits(k,n,until) VALUES($1,1,now()+$2*interval '1 minute') ON CONFLICT(k) DO UPDATE SET n=CASE WHEN hits.until<now() THEN 1 ELSE hits.n+1 END,until=CASE WHEN hits.until<now() THEN now()+$2*interval '1 minute' ELSE hits.until END RETURNING n`,[k,mins]);
  if(Math.random()<.01)await q('DELETE FROM hits WHERE until<now()');if(r.n>max)bad(msg||'Too many tries. Wait a while, then try again.',429)}
const ipKey=c=>sha('ip'+c.ip).slice(0,24);

/* ---------- who is asking ---------- */
const DAYS=90;
async function open(player,ctx){const t=randomBytes(32).toString('base64url');await q(`INSERT INTO sessions(token,player,expires) VALUES($1,$2,now()+$3*interval '1 day')`,[sha(t),player,DAYS]);ctx.setToken(t,DAYS*86400);await q('DELETE FROM sessions WHERE player=$1 AND expires<now()',[player])}
async function whoami(ctx){if(!ctx.token)return null;const[p]=await q('SELECT p.* FROM sessions s JOIN players p ON p.id=s.player WHERE s.token=$1 AND s.expires>now()',[sha(ctx.token)]);return p||null}
const need=async ctx=>await whoami(ctx)||bad('Please sign in again.',401);
const isAdmin=p=>!!process.env.ADMIN_NAME&&p.name_key===process.env.ADMIN_NAME.trim().toLowerCase();
const admin=async ctx=>{const p=await need(ctx);if(!isAdmin(p))bad('Not allowed.',403);return p};
const byName=async n=>(await q('SELECT * FROM players WHERE name_key=$1',[keyOf(n)]))[0];
const left=(p,n)=>Math.max(1,LEGS[n-1]-p);
async function profile(p){
  const runs=await q('SELECT day,safe,harbour,p,x,cargo,score FROM runs WHERE player=$1 AND done IS NOT NULL ORDER BY day DESC LIMIT 60',[p.id]),fr=await q('SELECT p.name FROM friends f JOIN players p ON p.id=f.friend WHERE f.player=$1 ORDER BY p.name_key',[p.id]);
  return{name:p.name,bank:p.bank,sail:p.sail,admin:isAdmin(p)||undefined,friends:fr.map(f=>f.name),days:Object.fromEntries(runs.map(r=>[r.day,{safe:r.safe,score:r.score,n:r.harbour,p:r.p,x:r.x,cargo:r.cargo,left:left(r.p,r.harbour)}]))}}
const fresh=async id=>({player:await profile((await q('SELECT * FROM players WHERE id=$1',[id]))[0])});
const dayNow=()=>Math.floor((Date.now()-Date.UTC(2026,11,23))/864e5)+1;
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b?v:bad('That result does not look right.');

export const actions={
  async me(b,ctx){const p=await whoami(ctx);return{player:p?await profile(p):null}},

  async signup(b,ctx){
    const name=goodName(b.name),pass=goodPass(b.password,name),[qn,an]=goodQA(b);await hit('up'+ipKey(ctx),30,60);
    if(await byName(name))bad('Another sailor has that name. Try a different one.',409);
    const bank=Math.min(5000,Math.max(0,Math.floor(Number(b.bank)||0))),r=await q('INSERT INTO players(name,name_key,pass,question,answer,bank) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(name_key) DO NOTHING RETURNING id',[name,name.toLowerCase(),await lock(pass),qn,await lock(an),bank]);
    if(!r.length)bad('Another sailor has that name. Try a different one.',409);await open(r[0].id,ctx);return fresh(r[0].id)},

  async signin(b,ctx){
    const k=keyOf(b.name).slice(0,40);await hit('in'+ipKey(ctx),80,15);await hit('in'+k+ipKey(ctx),10,15,'Too many tries. Wait 15 minutes, or use "Forgot password".');await hit('in'+k,60,60);
    const p=await byName(k),ok=await opens(str(b.password).slice(0,200),p?p.pass:await DUMMY);if(!p||!ok)bad('That name and password do not match.',401);
    await q('DELETE FROM hits WHERE k=$1',['in'+k+ipKey(ctx)]);await open(p.id,ctx);return fresh(p.id)},

  async signout(b,ctx){if(ctx.token)await q('DELETE FROM sessions WHERE token=$1',[sha(ctx.token)]);ctx.setToken('',0);return{player:null}},

  /* forgotten password: their own question, or a one-time code from the owner */
  async question(b,ctx){await hit('qn'+ipKey(ctx),40,60);const p=await byName(b.name);if(!p)bad('There is no sailor with that name. Check the spelling.',404);return{name:p.name,question:p.question}},
  async recover(b,ctx){
    const p=await byName(b.name);if(!p)bad('There is no sailor with that name.',404);const pass=goodPass(b.password,p.name);
    await hit('an'+p.id,5,60,'Too many wrong answers. Wait an hour, or email us for a reset code.');await hit('ad'+p.id,15,1440,'Too many wrong answers today. Email us for a reset code.');
    if(!await opens(tidy(b.answer),p.answer))bad('That is not the answer you saved.',401);return reset(p,pass,ctx)},
  async usecode(b,ctx){
    const p=await byName(b.name);if(!p)bad('There is no sailor with that name.',404);const pass=goodPass(b.password,p.name);await hit('co'+p.id,8,60);
    const c=str(b.code).toUpperCase().replace(/[^A-Z0-9]/g,''),r=await q('DELETE FROM codes WHERE player=$1 AND code=$2 AND expires>now() RETURNING player',[p.id,sha(c)]);if(!r.length)bad('That code is wrong or has expired.',401);return reset(p,pass,ctx)},

  async password(b,ctx){const p=await need(ctx);await hit('pw'+p.id,10,60);if(!await opens(str(b.current),p.pass))bad('Your current password is not right.',401);const pass=goodPass(b.password,p.name);return reset(p,pass,ctx)},
  async setquestion(b,ctx){const p=await need(ctx);await hit('pw'+p.id,10,60);if(!await opens(str(b.current),p.pass))bad('Your current password is not right.',401);const[s,a]=goodQA(b);await q('UPDATE players SET question=$2,answer=$3 WHERE id=$1',[p.id,s,await lock(a)]);return{ok:true}},
  async erase(b,ctx){const p=await need(ctx);await hit('pw'+p.id,10,60);if(!await opens(str(b.current),p.pass))bad('Your password is not right.',401);await q('DELETE FROM players WHERE id=$1',[p.id]);ctx.setToken('',0);return{player:null}},

  async sail(b,ctx){const p=await need(ctx),i=int(b.sail,0,SAILS.length-1);if(p.bank<SAILS[i][2])bad('You have not earned that sail yet.');await q('UPDATE players SET sail=$2 WHERE id=$1',[p.id,i]);return{ok:true}},

  /* the run that counts. A closed page or lost signal may restart it twice; a finished run never restarts */
  async start(b,ctx){
    const p=await need(ctx),d=int(b.day,1,99999);if(Math.abs(d-dayNow())>1)bad('That sea is not open today.');
    const r=await q('INSERT INTO runs(player,day) VALUES($1,$2) ON CONFLICT(player,day) DO UPDATE SET starts=runs.starts+1,started=now() WHERE runs.done IS NULL AND runs.starts<3 RETURNING starts',[p.id,d]);
    if(!r.length)bad('You have already used your run for today.',409,await fresh(p.id));return{ok:true}},
  async finish(b,ctx){
    const p=await need(ctx),key=str(b.key);if(!/^(p[0-5]|[1-9]\d{0,4})$/.test(key))bad('That sea does not exist.');
    const safe=b.safe===true,n=int(b.n,1,3),at=safe?LEGS[n-1]:int(b.p,1,LEGS[n-1]),x=safe?0:int(b.x,-90,90),cargo=int(b.cargo,0,5000);
    if(!safe&&at<(LEGS[n-2]||0)-5||cargo%10||cargo>mostCargo(key,at))bad('That result does not look right.');const score=safe?cargo*PAY[n-1]:0;
    if(b.scored!==true){await hit('pr'+p.id,60,60);const[r]=await q('UPDATE players SET bank=LEAST(bank+$2,1000000) WHERE id=$1 RETURNING bank',[p.id,score]);return{bank:r.bank}}
    // no boat covers the distance faster than this, so results sent too soon are refused
    const r=await q(`WITH r AS (UPDATE runs SET done=now(),safe=$3,harbour=$4,p=$5,x=$6,cargo=$7,score=$8 WHERE player=$1 AND day=$2 AND done IS NULL AND started<now()-$9*interval '1 second' RETURNING score) UPDATE players SET bank=LEAST(bank+(SELECT score FROM r),1000000) WHERE id=$1 AND EXISTS(SELECT 1 FROM r) RETURNING bank`,[p.id,+key||0,safe,n,at,x,cargo,score,at/14.5]);
    if(!r.length)bad('That run was already recorded, or was never started.',409,await fresh(p.id));return{bank:r[0].bank,...await place(p.id,+key)}},

  async board(b,ctx){
    const p=await whoami(ctx),d=int(b.day,1,99999),row=r=>({name:r.name,safe:r.safe,n:r.harbour,p:r.p,score:r.score,me:p&&r.id===p.id||undefined}),cols='p.id,p.name,r.safe,r.harbour,r.p,r.score',by='ORDER BY r.score DESC,r.p DESC,r.done';
    const all=await q(`SELECT ${cols} FROM runs r JOIN players p ON p.id=r.player WHERE r.day=$1 AND r.done IS NOT NULL ${by} LIMIT 25`,[d]);if(!p)return{all:all.map(row)};
    const fr=await q(`SELECT ${cols} FROM players p LEFT JOIN runs r ON r.player=p.id AND r.day=$2 AND r.done IS NOT NULL WHERE p.id=$1 OR p.id IN(SELECT friend FROM friends WHERE player=$1) ORDER BY r.score DESC NULLS LAST,r.p DESC,r.done LIMIT 60`,[p.id,d]);
    return{all:all.map(row),friends:fr.map(row),...await place(p.id,d)}},

  /* real wrecks for today's sea: friends first, then anyone */
  async wrecks(b,ctx){
    const p=await whoami(ctx),d=int(b.day,1,99999),id=p?p.id:0;
    const r=await q(`SELECT p.name,r.p,r.x,r.cargo,EXISTS(SELECT 1 FROM friends f WHERE f.player=$2 AND f.friend=p.id) AS friend FROM runs r JOIN players p ON p.id=r.player WHERE r.day=$1 AND r.done IS NOT NULL AND NOT r.safe AND r.p>40 AND p.id<>$2 ORDER BY friend DESC,random() LIMIT 8`,[d,id]);return{wrecks:r}},

  async addfriend(b,ctx){const p=await need(ctx);await hit('af'+p.id,60,60);const f=await byName(b.name);if(!f)bad('There is no sailor with that name. Check the spelling.',404);if(f.id===p.id)bad('That is you.');const[c]=await q('SELECT count(*)::int AS n FROM friends WHERE player=$1',[p.id]);if(c.n>=50)bad('You can follow up to 50 friends.');await q('INSERT INTO friends(player,friend) VALUES($1,$2) ON CONFLICT DO NOTHING',[p.id,f.id]);return fresh(p.id)},
  async dropfriend(b,ctx){const p=await need(ctx);await q('DELETE FROM friends WHERE player=$1 AND friend=(SELECT id FROM players WHERE name_key=$2)',[p.id,keyOf(b.name)]);return fresh(p.id)},

  /* the owner's help desk */
  async find(b,ctx){await admin(ctx);const k=keyOf(b.name).replace(/[^a-z0-9]/g,'');const[c]=await q('SELECT count(*)::int AS n FROM players');return{total:c.n,sailors:await q(`SELECT name,bank,to_char(created,'DD Mon YYYY') AS joined,(SELECT count(*)::int FROM runs WHERE player=players.id AND done IS NOT NULL) AS runs FROM players WHERE name_key LIKE $1 ORDER BY created DESC LIMIT 20`,[k+'%'])}},
  async makecode(b,ctx){await admin(ctx);const p=await byName(b.name);if(!p)bad('There is no sailor with that name.',404);const A='ABCDEFGHJKMNPQRSTVWXYZ23456789',c=Array.from({length:10},()=>A[randomInt(A.length)]).join('');await q(`INSERT INTO codes(player,code,expires) VALUES($1,$2,now()+interval '24 hours') ON CONFLICT(player) DO UPDATE SET code=EXCLUDED.code,expires=EXCLUDED.expires`,[p.id,sha(c)]);await q('DELETE FROM hits WHERE k=$1',['co'+p.id]);return{name:p.name,code:c.slice(0,5)+'-'+c.slice(5)}},
  async remove(b,ctx){const a=await admin(ctx),p=await byName(b.name);if(!p)bad('There is no sailor with that name.',404);if(p.id===a.id)bad('You cannot remove yourself here.');await q('DELETE FROM players WHERE id=$1',[p.id]);return{ok:true}}
};
async function reset(p,pass,ctx){await q('UPDATE players SET pass=$2 WHERE id=$1',[p.id,await lock(pass)]);await q('DELETE FROM sessions WHERE player=$1',[p.id]);await q('DELETE FROM codes WHERE player=$1',[p.id]);await open(p.id,ctx);return fresh(p.id)}
async function place(id,day){const[r]=await q('SELECT (SELECT count(*)::int FROM runs WHERE day=$2 AND done IS NOT NULL) AS of,(SELECT count(*)::int FROM runs a,runs m WHERE m.player=$1 AND m.day=$2 AND m.done IS NOT NULL AND a.day=$2 AND a.done IS NOT NULL AND (a.score>m.score OR a.score=m.score AND (a.p>m.p OR a.p=m.p AND a.done<m.done))) +1 AS rank,EXISTS(SELECT 1 FROM runs WHERE player=$1 AND day=$2 AND done IS NOT NULL) AS sailed',[id,day]);return r.sailed?{rank:r.rank,of:r.of}:{of:r.of}}
