import {neon} from '@neondatabase/serverless';
let run=null,ready=null;
/* tests swap in their own Postgres here */
export function useDb(fn){run=fn;ready=null}
export const hasDb=()=>!!(run||process.env.DATABASE_URL||process.env.POSTGRES_URL);
const TABLES=[
`CREATE TABLE IF NOT EXISTS players(id serial PRIMARY KEY,name text NOT NULL,name_key text NOT NULL UNIQUE,pass text NOT NULL,question text NOT NULL,answer text NOT NULL,bank int NOT NULL DEFAULT 0,sail int NOT NULL DEFAULT 0,created timestamptz NOT NULL DEFAULT now())`,
`CREATE TABLE IF NOT EXISTS sessions(token text PRIMARY KEY,player int NOT NULL REFERENCES players(id) ON DELETE CASCADE,expires timestamptz NOT NULL)`,
`CREATE TABLE IF NOT EXISTS codes(player int PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,code text NOT NULL,expires timestamptz NOT NULL)`,
`CREATE TABLE IF NOT EXISTS friends(player int NOT NULL REFERENCES players(id) ON DELETE CASCADE,friend int NOT NULL REFERENCES players(id) ON DELETE CASCADE,PRIMARY KEY(player,friend))`,
`CREATE TABLE IF NOT EXISTS runs(player int NOT NULL REFERENCES players(id) ON DELETE CASCADE,day int NOT NULL,starts int NOT NULL DEFAULT 1,started timestamptz NOT NULL DEFAULT now(),done timestamptz,safe boolean,harbour int,p int,x int,cargo int,score int,PRIMARY KEY(player,day))`,
`CREATE INDEX IF NOT EXISTS runs_board ON runs(day,score DESC,p DESC) WHERE done IS NOT NULL`,
`CREATE TABLE IF NOT EXISTS hits(k text PRIMARY KEY,n int NOT NULL,until timestamptz NOT NULL)`];
const raw=(t,p)=>{if(!run){const sql=neon(process.env.DATABASE_URL||process.env.POSTGRES_URL);run=(t,p)=>sql.query(t,p)}return run(t,p)};
export async function q(text,params=[]){
  ready??=(async()=>{const[r]=await raw(`SELECT to_regclass('public.hits')::text AS t`,[]);if(!r.t)for(const t of TABLES)await raw(t,[])})().catch(e=>{ready=null;throw e});
  await ready;return raw(text,params)}
