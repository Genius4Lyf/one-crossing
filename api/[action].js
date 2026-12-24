import {actions,Oops} from './_lib/service.js';
import {hasDb,q} from './_lib/db.js';
const json=(status,body,headers={})=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store',...headers}});
export async function POST(req){
  const url=new URL(req.url,'http://x'),name=url.pathname.split('/').pop(),act=Object.hasOwn(actions,name)&&actions[name];
  if(!act)return json(404,{error:'Not found.'});if(!hasDb())return json(503,{error:'Accounts are not switched on yet.',off:true});
  // only our own pages may call this
  const from=req.headers.get('origin'),host=req.headers.get('x-forwarded-host')||req.headers.get('host');let ok=false;try{ok=!!from&&new URL(from).host===host}catch{}
  if(!ok||!/^application\/json/.test(req.headers.get('content-type')||''))return json(403,{error:'Not allowed.'});
  const out={},ctx={ip:(req.headers.get('x-real-ip')||req.headers.get('x-forwarded-for')||'').split(',')[0].trim()||'none',token:(/(?:^|;\s*)oc=([\w-]{20,100})/.exec(req.headers.get('cookie')||'')||[])[1],
    setToken(t,age){out['set-cookie']=`oc=${t}; Path=/; HttpOnly; ${/^(localhost|127\.)/.test(host)?'':'Secure; '}SameSite=Lax; Max-Age=${age}`}};
  try{const text=await req.text();if(text.length>4000)return json(413,{error:'Too long.'});let b={};try{b=JSON.parse(text||'{}')}catch{}if(!b||typeof b!=='object')b={};return json(200,await act(b,ctx),out)}
  catch(e){if(e instanceof Oops)return json(e.status,{error:e.message,...e.more});console.error(name,e);return json(500,{error:'Something went wrong on our side. Try again in a moment.'})}
}
/* a quick look at whether the server can reach its database: /api/health */
export async function GET(req){
  if(new URL(req.url,'http://x').pathname.split('/').pop()!=='health')return json(405,{error:'Not allowed.'});if(!hasDb())return json(503,{ok:false,database:'not connected'});
  try{await q('SELECT 1 AS ok');return json(200,{ok:true,database:'connected',site:req.headers.get('x-forwarded-host')||req.headers.get('host')})}catch(e){console.error('health',e);return json(500,{ok:false,database:'not answering'})}
}
