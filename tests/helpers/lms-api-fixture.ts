// Isolated adapter only: real route handlers and migrations; no production connection.
import{PGlite}from'@electric-sql/pglite';import{readFile,readdir}from'node:fs/promises';import path from'node:path';
export const db=new PGlite(),files=new Map<string,{bytes:Uint8Array;type:string}>();
export const users=Object.fromEntries(['admin','student','other','instructor','reviewer','outsider'].map((name,i)=>[name,{id:`00000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`,email:name==='admin'?'musajay17@gmail.com':name+'@example.test',email_confirmed_at:'2027-01-01T00:00:00Z'}]));
let queue:Promise<any>=Promise.resolve(),failSubmission=false;
export function failNextSubmission(){failSubmission=true}
export function serial<T>(job:()=>Promise<T>):Promise<T>{const next=queue.then(job,job);queue=next.then(()=>{},()=>{});return next}
export async function rootJob<T>(job:()=>Promise<T>){return serial(async()=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claims','{}',false)");return job()})}
export async function initialize(){
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create schema storage;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)$$;
 create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
 create function auth.role() returns text language sql stable as $$select auth.jwt()->>'role'$$;
 grant usage on schema auth,storage,public to anon,authenticated,service_role;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text,owner_id text,metadata jsonb,unique(bucket_id,name));
 alter table storage.objects enable row level security;grant all on storage.objects,storage.buckets to authenticated,service_role;
 create function storage.extension(name text) returns text language sql immutable as $$select reverse(split_part(reverse(name),'.',1))$$;`);
 for(const u of Object.values(users))await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,$3)',[u.id,u.email,u.email_confirmed_at]);
 const dir=path.resolve('supabase/migrations');for(const name of(await readdir(dir)).filter(n=>n.endsWith('.sql')).sort())await db.exec(await readFile(path.join(dir,name),'utf8'));
 await db.query('insert into lai_private.dashboard_reviewers(user_id,live_records) values($1,true)',[users.reviewer.id]);
}
function identify(request:Request){return users[request.headers.get('authorization')?.replace('Bearer fixture-','')||'']}
async function run(request:Request,job:()=>Promise<any>){return serial(async()=>{const u=identify(request);await db.exec('reset role');await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({role:u?'authenticated':'anon',sub:u?.id,email:u?.email,aal:request.headers.get('x-fixture-aal')||'aal1'})]);await db.exec('set role '+(u?'authenticated':'anon'));try{return{data:await job(),error:null}}catch(e:any){return{data:null,error:{code:e.code,message:e.message}}}finally{await db.exec('reset role')}})}
const ident=(s:string)=>{if(!/^[a-z_][a-z_0-9]*$/.test(s))throw Error('Invalid fixture SQL identifier');return '"'+s+'"'};
class Query{
 request:Request;table:string;columns='*';action='select';record:any;filters:any[]=[];orders:string[]=[];maximum='';returning=false;conflict='';
 constructor(request:Request,table:string){this.request=request;this.table=table}
 select(columns='*'){this.columns=columns;if(this.action!=='select')this.returning=true;return this}
 insert(record:any){this.action='insert';this.record=record;return this}
 upsert(record:any,options:any={}){this.action='upsert';this.record=record;this.conflict=options.onConflict||'';return this}
 update(record:any){this.action='update';this.record=record;return this}
 eq(name:string,value:any){this.filters.push([name,'=',value]);return this}
 in(name:string,value:any[]){this.filters.push([name,'in',value]);return this}
 is(name:string,value:any){this.filters.push([name,'is',value]);return this}
 limit(n:number){this.maximum=' limit '+Number(n);return this}
 order(name:string,options:any={}){this.orders.push(ident(name)+(options.ascending===false?' desc':' asc'));return this}
 then(resolve:any,reject:any){return run(this.request,async()=>{
  const params:any[]=[],param=(v:any)=>{params.push(v);return '$'+params.length},columns=this.columns==='*'?'*':this.columns.split(',').map(ident).join(',');
  const where=()=>this.filters.length?' where '+this.filters.map(([n,op,v])=>op==='is'?ident(n)+' is null':op==='in'?ident(n)+'=any('+param(v)+')':ident(n)+'='+param(v)).join(' and '):'';
  let sql='';const target='public.'+ident(this.table);
  if(this.action==='select')sql='select '+columns+' from '+target+where()+(this.orders.length?' order by '+this.orders.join(','):'')+this.maximum;
  else if(this.action==='insert'||this.action==='upsert'){
   if(this.table==='lai_assignment_submissions'&&failSubmission){failSubmission=false;throw Object.assign(Error('Injected save failure'),{code:'23514'})}
   const keys=Object.keys(this.record);sql='insert into '+target+'('+keys.map(ident).join(',')+') values('+keys.map(k=>param(this.record[k])).join(',')+')';
   if(this.action==='upsert')sql+=' on conflict('+this.conflict.split(',').map(ident).join(',')+') do update set '+keys.map(k=>ident(k)+'=excluded.'+ident(k)).join(',');
  }else{const keys=Object.keys(this.record);sql='update '+target+' set '+keys.map(k=>ident(k)+'='+param(this.record[k])).join(',')+where()}
  if(this.returning)sql+=' returning '+columns;return(await db.query(sql,params)).rows;
 }).then(resolve,reject)}
}
export function testBackend(request:Request){return{auth:{getUser:async()=>({data:{user:identify(request)||null},error:null})},from:(table:string)=>new Query(request,table),rpc:async(name:string,args:any={})=>run(request,async()=>{
 if(['lai_admin_mfa_status','lai_export_application_backup','lai_is_admin','lai_is_read_only_reviewer','lai_is_dashboard_reviewer','lai_admission_test_access','lai_has_application_access'].includes(name))return(await db.query<{v:any}>('select public.'+ident(name)+'() v')).rows[0].v;
 if(name==='lai_review_application')return(await db.query('select * from public.lai_review_application($1,$2,$3)',[args.p_id,args.p_status,args.p_note])).rows;
 throw Error('Unsupported fixture RPC '+name);
}),storage:{from:()=>({
 upload:async(key:string,file:File)=>{const bytes=new Uint8Array(await file.arrayBuffer()),u=identify(request);return run(request,async()=>{
  // Exercise Storage preflight metadata, then its completed metadata, under real policies.
  await db.exec('begin');try{await db.query("insert into storage.objects(bucket_id,name,owner_id,metadata) values('lai-private',$1,$2,$3)",[key,u.id,JSON.stringify({contentLength:bytes.length,mimetype:file.type})])}finally{await db.exec('rollback')}
  await db.query("insert into storage.objects(bucket_id,name,owner_id,metadata) values('lai-private',$1,$2,$3)",[key,u.id,JSON.stringify({size:bytes.length,mimetype:file.type})]);files.set(key,{bytes,type:file.type});return{path:key};
 })},
 remove:async(keys:string[])=>run(request,async()=>{const removed=await db.query<{name:string}>('delete from storage.objects where name=any($1) returning name',[keys]);for(const r of removed.rows)files.delete(r.name);return[]}),
 createSignedUrls:async(keys:string[])=>run(request,async()=>{const r=await db.query<{name:string}>("select name from storage.objects where bucket_id='lai-private' and name=any($1)",[keys]);if(r.rows.length!==keys.length)throw Error('Private fixture file access denied');return r.rows.map(r=>({path:r.name,signedUrl:'https://fixture.invalid/file?key='+encodeURIComponent(r.name)}))}),
 createSignedUrl:async(key:string)=>run(request,async()=>{const r=await db.query("select name from storage.objects where bucket_id='lai-private' and name=$1",[key]);if(!r.rows.length)throw Error('Private fixture file access denied');return{signedUrl:'https://fixture.invalid/file?key='+encodeURIComponent(key)}})
})}}}
