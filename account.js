// Sailor accounts, friends and the leaderboard: everything that talks to the server.
const CONTACT='udofiadaniel07@gmail.com', WHO='one-crossing-who';
const $=i=>document.getElementById(i), esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const QUESTIONS=['What was the name of your first school?','What was your childhood nickname?','Which street did you grow up on?','What was the name of your first pet?','What was the first phone you owned?'];
export const net={on:false,who:null,sea:{}}; // who: the signed-in sailor; sea: other people's wrecks by day
let G; // what the game lends us: save(), useSave(), keep(), sheet(), changed(), today()
export async function call(action,body={}){
  let r;try{r=await fetch('api/'+action,{method:'POST',headers:{'content-type':'application/json'},credentials:'same-origin',body:JSON.stringify(body),signal:AbortSignal.timeout?.(15000)})}catch(e){throw new Error('No connection. Check your internet, then try again.')}
  let j=null;try{j=await r.json()}catch(e){}
  if(!r.ok||!j)throw Object.assign(new Error(j?.error||'The server did not answer. Try again in a moment.'),{status:j?r.status:r.ok?404:r.status,data:j||{}});return j}

/* move the game onto this sailor's progress, or back to the guest's when p is null */
function adopt(p){
  const was=net.who?.name;net.who=p;try{p?localStorage.setItem(WHO,p.name):localStorage.removeItem(WHO)}catch(e){}
  if((p?.name||'')!==(was||'')||!G.loaded){G.useSave(p?p.name.toLowerCase():'');G.loaded=1}
  if(p){const s=G.save(),wait=s.pending||[];s.name=p.name;s.sail=p.sail;s.bank=p.bank+wait.reduce((n,w)=>n+(w.score||0),0);
    const mine={...p.days};for(const w of wait)if(s.days[w.key])mine[w.key]=s.days[w.key];s.days=mine;
    s.wrecks=[...s.wrecks.filter(w=>w.k[0]==='p'),...Object.entries(mine).filter(([,d])=>!d.safe).map(([k,d])=>({k,p:d.p,x:d.x??0,c:d.cargo}))].slice(-60);if(Object.keys(mine).length)s.seen=true;G.keep()}
  G.changed()}
/* ask the server who we are; the title screen is already up by now */
export async function boot(game){G=game;let n='';try{n=localStorage.getItem(WHO)||''}catch(e){}
  if(n){net.who={name:n,friends:[],days:{}};net.on=true;G.useSave(n.toLowerCase());G.loaded=1}
  G.ready=(async()=>{try{const r=await call('me');net.on=true;await settle(r.player)}catch(e){if(e.status===404||e.status===503||e.status===405){net.on=false;if(net.who)adopt(null);else G.changed()}else if(net.who)net.on=true;G.changed()}})()}
async function settle(p){adopt(p);if(p&&await flush()){const r=await call('me');adopt(r.player)}}
/* results that could not be sent wait here until they can */
let busy=null;
export function flush(){return busy??=(async()=>{let sent=0;try{while(net.who&&G.save().pending?.length){const s=G.save(),w=s.pending[0];try{const r=await call('finish',w);s.pending.shift();s.bank=r.bank;G.keep();sent++;flush.last={key:w.key,...r}}catch(e){if(e.status>=400&&e.status<500&&e.status!==429&&e.status!==401){s.pending.shift();G.keep();sent++}else break}}}finally{busy=null}return sent})()}
export async function record(run){if(!net.who)return null;const s=G.save();if(run.scored){(s.pending||=[]).push(run);G.keep();flush.last=null;if(busy)await busy;await flush();return flush.last?.key===run.key?flush.last:{waiting:!!s.pending.some(w=>w.key===run.key)}}
  if(run.score)try{const r=await call('finish',run);s.bank=r.bank;G.keep()}catch(e){}return null}
/* returns '' when the run counts, or the reason why it is only practice */
export async function begin(day){try{await call('start',{day});return''}catch(e){if(e.status===409){if(e.data.player)adopt(e.data.player);return'You have sailed today, so this is practice'}if(e.status===401){adopt(null);return'You were signed out, so this is practice'}return e.status===400?'That sea has closed, so this is practice':'No connection, so this is practice'}}
export async function others(day){if(!net.on)return[];try{const r=await Promise.race([call('wrecks',{day:+day}),new Promise((_,n)=>setTimeout(()=>n(new Error('slow')),3000))]);net.sea[day]=r.wrecks}catch(e){}return net.sea[day]||[]}
export const hoist=i=>{if(net.who)call('sail',{sail:i}).catch(()=>{})};

/* ---------- forms ---------- */
const head=(t,s)=>`<header><h2>${t}</h2>${s?`<p>${s}</p>`:''}</header>`, close=()=>{$('sheet').hidden=true};
const field=f=>f.html||`<label>${f.label}<input id="${f.id}" name="${f.id}" type="${f.type||'text'}" autocomplete="${f.ac||'off'}" autocapitalize="off" spellcheck="false" maxlength="${f.max||100}" value="${esc(f.value||'')}" required></label>${f.hint?`<p class="hint">${f.hint}</p>`:''}`;
function form(title,sub,fields,go,send,links={},after=''){
  const pw=fields.some(f=>f.type==='password');
  G.sheet(head(title,sub)+`<div class="in"><form id="f">${fields.map(field).join('')}${pw?'<label class="tick"><input type="checkbox" id="see"> Show password</label>':''}<p class="err" id="err" role="alert" hidden></p><button id="send" type="submit">${go}</button></form>${after}${Object.keys(links).map((k,i)=>`<button id="l${i}" class="txt">${k}</button>`).join('')}</div>`,Object.fromEntries(Object.values(links).map((f,i)=>['l'+i,f])));
  if(pw)$('see').onchange=e=>fields.forEach(f=>{if(f.type==='password')$(f.id).type=e.target.checked?'text':'password'});
  $('f').onsubmit=async e=>{e.preventDefault();const b=$('send'),er=$('err');if(b.disabled)return;b.disabled=true;b.textContent='One moment…';er.hidden=true;
    try{await send(Object.fromEntries(new FormData(e.target)))}catch(x){if($('send')===b){b.disabled=false;b.textContent=go;er.textContent=x.message;er.hidden=false;er.scrollIntoView({block:'nearest'})}if(x.status===401&&net.who&&/sign in/.test(x.message))adopt(null)}}}
const NAME=(v='')=>({id:'name',label:'Sailor name',ac:'username',max:12,value:v}),PASS={id:'password',label:'Password',type:'password',ac:'current-password'},NEW=(l='New password')=>({id:'password',label:l,type:'password',ac:'new-password',hint:'At least 8 characters.'});
const mail=n=>`<p class="hint">Still stuck? Email <a href="mailto:${CONTACT}?subject=${encodeURIComponent('One Crossing password reset'+(n?': '+n:''))}">${CONTACT}</a> with your sailor name. Daniel can send you a reset code.</p>`;
const questionBox=()=>({html:`<label>Your secret question<select id="qs">${QUESTIONS.map(q=>`<option>${q}</option>`).join('')}<option value="">Write my own question</option></select></label><label id="ownl" hidden>Your question<input id="own" maxlength="120" autocomplete="off"></label><label>Your answer<input id="answer" name="answer" maxlength="100" autocomplete="off" autocapitalize="off" required></label><p class="hint">If you forget your password, this answer lets you set a new one. Pick something your friends can't guess.</p>`});
const wireQ=()=>{$('qs').onchange=()=>{$('ownl').hidden=!!$('qs').value;if(!$('qs').value)$('own').focus()}},theQ=()=>$('qs').value||$('own').value;

export function account(how){net.who?profile():how==='new'?signup():signin()}
function signin(name=''){form('Sign in','Welcome back, sailor.',[NAME(name),PASS],'Sign in',async v=>{const r=await call('signin',v);await settle(r.player);done(`Welcome back, ${r.player.name}`)},{'Create a sailor':()=>signup($('name').value),'Forgot password':()=>forgot($('name').value)})}
function signup(name=''){
  const s=G.save(),bank=s.bank;form('Create a sailor','Save your progress and join the leaderboard.',[{...NAME(name),hint:'3 to 12 letters or numbers. Everyone can see this name and your results, so don\'t use your full name.'},NEW('Password'),questionBox()],'Create sailor',async v=>{const r=await call('signup',{...v,question:theQ(),bank});adopt(null);G.clearGuest();adopt(r.player);done(`Welcome aboard, ${r.player.name}`)},{'I already have a sailor':()=>signin()},bank?`<p class="hint">Your ${bank} cargo comes with you.</p>`:'');wireQ()}
function forgot(name=''){form('Forgot password','First, tell us who you are.',[NAME(name)],'Show my question',async v=>{const r=await call('question',v);answer(r)},{'I have a reset code':()=>code($('name').value),'Back to sign in':()=>signin()},mail(name))}
function answer(r){form('Your secret question',esc(r.question),[{html:`<input type="hidden" name="name" value="${esc(r.name)}"><input class="gone" autocomplete="username" value="${esc(r.name)}" tabindex="-1" aria-hidden="true" readonly>`},{id:'answer',label:'Your answer'},NEW()],'Set new password',async v=>{const p=(await call('recover',v)).player;await settle(p);done(`New password saved. Welcome back, ${p.name}`)},{'I have a reset code':()=>code(r.name)},mail(r.name))}
function code(name=''){form('Use a reset code','Enter the code Daniel emailed you. It works once, within 24 hours.',[NAME(name),{id:'code',label:'Reset code',max:14},NEW()],'Set new password',async v=>{const p=(await call('usecode',v)).player;await settle(p);done(`New password saved. Welcome back, ${p.name}`)},{'Back to sign in':()=>signin()},mail(name))}
function done(t){G.sheet(head(esc(t),'Your progress is saved to your sailor.')+`<div class="in"><button id="ok">Back to shore</button><button id="bd" class="alt">Leaderboard</button></div>`,{ok:close,bd:()=>board()})}
function profile(){const w=net.who,s=G.save(),n=Object.keys(s.days).length;
  G.sheet(head(esc(w.name),`${s.bank} cargo brought home, ${n} ${n===1?'day':'days'} sailed.`)+`<div class="in"><button id="fr">Friends</button><button id="pw" class="alt">Change password</button><button id="qn" class="alt">Change secret question</button>${w.admin?'<button id="hd" class="alt">Help desk</button>':''}<button id="out" class="alt">Sign out</button><p class="err" id="err" role="alert" hidden></p><button id="del" class="txt">Delete my sailor</button><button id="x" class="txt">Close</button></div>`,{
   fr:()=>friends(),pw:()=>form('Change password','This signs out your other devices.',[{...PASS,id:'current',label:'Current password'},NEW()],'Change password',async v=>{const r=await call('password',v);adopt(r.player);done('Password changed')},{Back:profile}),
   qn(){form('Change secret question','',[{...PASS,id:'current',label:'Current password'},questionBox()],'Save question',async v=>{await call('setquestion',{...v,question:theQ()});done('Question saved')},{Back:profile});wireQ()},
   async out(b){b.disabled=true;try{await flush();if(G.save().pending?.length)throw new Error("Today's result has not been sent yet. Connect to the internet before you sign out.");await call('signout');adopt(null);close()}catch(e){b.disabled=false;$('err').textContent=e.message;$('err').hidden=false}},
   del:()=>form('Delete your sailor','This removes your name, results and progress for good.',[{...PASS,id:'current'}],'Delete for good',async v=>{const k=net.who.name.toLowerCase();await call('erase',v);adopt(null);G.drop(k);close()},{Back:profile}),hd:()=>desk(),x:close})}
function friends(){const f=net.who.friends||[];form('Friends','See their results and their wrecks.',[{id:'name',label:'Add a friend by sailor name',max:12}],'Add friend',async v=>{adopt((await call('addfriend',v)).player);friends()},{Leaderboard:()=>board(),Close:close},f.length?`<ul class="rows">${f.map((n,i)=>`<li><b>${esc(n)}</b><button class="txt" data-n="${i}" aria-label="Remove ${esc(n)}">Remove</button></li>`).join('')}</ul>`:'<p class="hint">Nobody here yet. Ask your friends for their sailor names.</p>');
  $('card').querySelectorAll('[data-n]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{adopt((await call('dropfriend',{name:f[+b.dataset.n]})).player);friends()}catch(e){b.disabled=false;$('err').textContent=e.message;$('err').hidden=false}})}

/* ---------- today's leaderboard ---------- */
let tab='';
export async function board(day=G.today()){
  const w=net.who;tab=w?(tab||(w.friends?.length?'friends':'all')):'all';const top=head('Leaderboard',esc(G.nameOf(''+day)));
  G.sheet(top+'<div class="in"><p>Reading the harbour book…</p><button id="x" class="txt">Close</button></div>',{x:close});const card=$('card').firstElementChild;
  let r;try{r=await call('board',{day})}catch(e){if($('card').firstElementChild===card)G.sheet(top+`<div class="in"><p>${esc(e.message)}</p><button id="x">Close</button></div>`,{x:close});return}
  if($('card').firstElementChild!==card||$('sheet').hidden)return;draw();
  function draw(){const list=tab==='friends'?r.friends:r.all,out=list.filter(q=>q.p!=null).length;
    G.sheet(top+`<div class="in">${w?`<div class="tabs"><button id="ta" aria-pressed="${tab==='friends'}">Friends</button><button id="tb" aria-pressed="${tab==='all'}">Everyone</button></div>`:''}
    ${r.rank?`<p>You are number ${r.rank} of ${r.of} today.</p>`:''}
    ${out?`<ol class="rows">${list.map((q,i)=>`<li${q.me?' class="me"':''}><i>${q.p==null?'':i+1}</i><b>${esc(q.name)}</b><span>${q.p==null?'Not sailed yet':q.safe?'Harbour '+(+q.n):`Sank at ${+q.p} m`}</span><em>${q.p==null?'':+q.score}</em></li>`).join('')}</ol>`:`<p>${tab==='friends'?'None of your friends have sailed today.':'Nobody has sailed this sea yet. Be the first.'}</p>`}
    ${w?'<button id="af" class="alt">Add a friend</button>':'<button id="su">Create a sailor to join</button>'}<button id="x" class="txt">Close</button></div>`,{ta(){tab='friends';draw()},tb(){tab='all';draw()},af:()=>friends(),su:()=>signup(),x:close})}}

/* ---------- help desk, only for the owner's sailor; the server checks this too ---------- */
async function desk(find='',note=''){
  G.sheet(head('Help desk','Looking…'),{});let r;try{r=await call('find',{name:find})}catch(e){r={total:0,sailors:[]};note=esc(e.message)}
  form('Help desk',`${r.total} ${r.total===1?'sailor':'sailors'} so far.`,[{id:'name',label:'Find a sailor (leave empty for the newest)',max:12,value:find}],'Find',v=>desk(v.name),{Close:close},`${note?`<p class="note">${note}</p>`:''}<ul class="rows">${r.sailors.map((s,i)=>`<li><b>${esc(s.name)}</b><span>${esc(s.joined)}, ${+s.runs} ${+s.runs===1?"run":"runs"}</span><button class="txt" data-c="${i}">Reset code</button><button class="txt" data-d="${i}">Remove</button></li>`).join('')}</ul>`);
  $('name').required=false;const each=(a,f)=>$('card').querySelectorAll(`[data-${a}]`).forEach(b=>b.onclick=()=>f(b,r.sailors[+b.dataset[a]].name)),fail=e=>desk(find,esc(e.message));
  each('c',async(b,n)=>{b.disabled=true;try{const c=await call('makecode',{name:n});desk(find,`Code for ${esc(c.name)}: <strong>${esc(c.code)}</strong><br>It works once, for 24 hours. Before you send it, ask something only the real player would know, such as their last result.`)}catch(e){fail(e)}});
  each('d',async(b,n)=>{if(b.dataset.sure){try{await call('remove',{name:n});desk(find,esc(n)+' was removed.')}catch(e){fail(e)}}else{b.dataset.sure=1;b.textContent='Remove for good?'}})}
