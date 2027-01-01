// This verifier only creates an in-memory PGlite database. No remote URL is accepted.
import{PGlite}from'@electric-sql/pglite';import{unzipSync,strFromU8}from'fflate';import{createHash}from'node:crypto';
const digest=b=>createHash('sha256').update(b).digest('hex');
const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b))):x);
const identifier=s=>{if(!/^[a-z_][a-z0-9_]*$/.test(s))throw Error('Invalid backup identifier');return '"'+s+'"'};
const relation=name=>{const[s,t,...rest]=name.split('.');if(rest.length||!(s==='public'&&t.startsWith('lai_')||s==='lai_private'&&['admission_test_accounts','dashboard_reviewers','security_settings'].includes(t)))throw Error('Unexpected backup table');return identifier(s)+'.'+identifier(t)};
export async function restoreApplicationArchive(bytes){
 if(bytes.length>96*1024*1024)throw Error('Archive exceeds verification size limit');let expanded=0;
 const entries=unzipSync(bytes,{filter:file=>{expanded+=file.originalSize;if(expanded>96*1024*1024||file.name.includes('\\')||file.name.split('/').some(p=>p==='..'||p===''))throw Error('Unsafe archive');return true}});
 const manifest=JSON.parse(strFromU8(entries['manifest.json']||new Uint8Array())),snapshotBytes=entries['snapshot.json'];
 if(manifest.kind!=='lai-application-backup'||manifest.version!==1||manifest.authRecoveryIncluded!==false||!snapshotBytes||digest(snapshotBytes)!==manifest.snapshotSha256)throw Error('Snapshot integrity check failed');
 const snapshot=JSON.parse(strFromU8(snapshotBytes));if(snapshot.kind!==manifest.kind||snapshot.version!==1||snapshot.authRecoveryIncluded!==false)throw Error('Unsupported snapshot');
 if(Object.keys(snapshot.authIdentities?.[0]||{}).some(k=>!['id','email','email_confirmed_at','is_anonymous'].includes(k)))throw Error('Unexpected authentication fields');
 for(const f of manifest.files){const b=entries[f.path];if(!b||b.length!==f.size||digest(b)!==f.sha256)throw Error('Private file integrity check failed');}
 for(const m of manifest.schema){if(!/^migrations\/\d+_[a-z0-9_]+\.sql$/.test(m.path)||!entries[m.path]||digest(entries[m.path])!==m.sha256)throw Error('Schema integrity check failed');}
 const db=new PGlite();
 try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create schema storage;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)$$;
 create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
 create function auth.role() returns text language sql stable as $$select auth.jwt()->>'role'$$;
 grant usage on schema auth,storage,public to anon,authenticated,service_role;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
 create table storage.objects(id uuid primary key,bucket_id text references storage.buckets(id),name text,owner_id text,metadata jsonb,unique(bucket_id,name));
 alter table storage.objects enable row level security;grant all on storage.objects,storage.buckets to authenticated,service_role;
 create function storage.extension(name text) returns text language sql immutable as $$select reverse(split_part(reverse(name),'.',1))$$;`);
 for(const u of snapshot.authIdentities){if(Object.keys(u).some(k=>!['id','email','email_confirmed_at','is_anonymous'].includes(k)))throw Error('Unexpected authentication fields');await db.query('insert into auth.users values($1,$2,$3,$4)',[u.id,u.email,u.email_confirmed_at,u.is_anonymous]);}
 for(const m of [...manifest.schema].sort((a,b)=>a.path.localeCompare(b.path)))await db.exec(strFromU8(entries[m.path]));
 const tables=Object.keys(snapshot.tables);for(const name of tables)relation(name);
 await db.exec('truncate '+tables.map(relation).join(',')+' cascade');
 await db.exec('set session_replication_role=replica');
 for(const[name,records]of Object.entries(snapshot.tables))for(const row of records){const keys=Object.keys(row);await db.query('insert into '+relation(name)+'('+keys.map(identifier).join(',')+') overriding system value values('+keys.map((_k,i)=>'$'+(i+1)).join(',')+')',keys.map(k=>row[k]!==null&&typeof row[k]==='object'?JSON.stringify(row[k]):row[k]));}
 await db.exec('set session_replication_role=origin');
 // Recreate every foreign key in the isolated database so PostgreSQL checks
 // existing rows, including relationships bypassed during ordered-independent import.
 const foreignKeys=(await db.query(`select n.nspname||'.'||c.relname as relation,k.conname,pg_get_constraintdef(k.oid) as definition from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace where k.contype='f' and (n.nspname='public' and left(c.relname,4)='lai_' or n.nspname='lai_private' and c.relname in('admission_test_accounts','dashboard_reviewers','security_settings'))`)).rows;
 for(const k of foreignKeys)await db.exec('alter table '+relation(k.relation)+' drop constraint '+identifier(k.conname)+';alter table '+relation(k.relation)+' add constraint '+identifier(k.conname)+' '+k.definition.replace(/ NOT VALID$/,''));
 for(const o of snapshot.storage)await db.query('insert into storage.objects values($1,$2,$3,$4,$5)',[o.id,o.bucket_id,o.name,o.owner_id,JSON.stringify(o.metadata)]);
 for(const s of snapshot.sequences){if(s.schemaname!=='public'||!/^lai_[a-z0-9_]+$/.test(s.sequencename))throw Error('Unexpected sequence');await db.query('select setval($1::regclass,$2,$3)',['public.'+s.sequencename,s.last_value??s.start_value,s.last_value!==null]);}
 let rows=0;for(const[name,records]of Object.entries(snapshot.tables)){const actual=(await db.query('select to_jsonb(t) row from '+relation(name)+' t')).rows.map(r=>canonical(r.row)).sort();const expected=records.map(canonical).sort();if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('Restored rows differ: '+name);rows+=records.length;}
 const broken=(await db.query(`select (select count(*) from lai_enrollments e left join lai_applications a on a.id=e.application_id where a.id is null)+(select count(*) from lai_grades g left join lai_enrollments e on e.id=g.enrollment_id where e.id is null)+(select count(*) from lai_assignment_submissions s left join lai_course_content c on c.id=s.content_id left join lai_enrollments e on e.id=s.enrollment_id where c.id is null or e.id is null) n`)).rows[0].n;if(Number(broken))throw Error('Restored relationship check failed');
 const admin=snapshot.tables['public.lai_admins'][0];let mfaGateVerified=false;
 if(admin){await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:admin.user_id,role:'authenticated',aal:'aal1'})]);await db.exec('set role authenticated');const a=(await db.query('select public.lai_is_admin() allowed')).rows[0].allowed;await db.exec('reset role');await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:admin.user_id,role:'authenticated',aal:'aal2'})]);await db.exec('set role authenticated');const b=(await db.query('select public.lai_is_admin() allowed')).rows[0].allowed;await db.exec('reset role');const enforced=snapshot.tables['lai_private.security_settings'][0]?.admin_mfa_required;mfaGateVerified=b===true&&a===!enforced;if(!mfaGateVerified)throw Error('Restored MFA permission gate differs');}
 return{tables:tables.length,rows,files:manifest.files.length,fileBytes:manifest.files.reduce((n,f)=>n+f.size,0),migrations:manifest.schema.length,authIdentityCount:snapshot.authIdentities.length,authRecoveryIncluded:false,foreignKeysVerified:foreignKeys.length,relationshipsVerified:true,mfaGateVerified,restoredTo:'in-memory PGlite only'};
 }finally{await db.close()}
}
