import test from 'node:test';import assert from 'node:assert/strict';import{readFile,readdir}from'node:fs/promises';import{PGlite}from'@electric-sql/pglite';
test('administrator MFA activates only after a verified administrator challenge and gates database access',async()=>{
 const db=new PGlite();const admin='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
 try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create schema lai_private;
 create table auth.users(id uuid primary key,email_confirmed_at timestamptz);insert into auth.users values('${admin}',now()),('${other}',now());
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)$$;
 create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
 create function public.lai_verified() returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null)$$;
 create table public.lai_admins(user_id uuid primary key);insert into public.lai_admins values('${admin}');alter table public.lai_admins enable row level security;
 create function public.lai_is_admin() returns boolean language sql stable security definer set search_path='' as $$select public.lai_verified() and exists(select 1 from public.lai_admins where user_id=auth.uid())$$;
 revoke all on function public.lai_is_admin() from public,anon;grant execute on function public.lai_is_admin() to authenticated;
 grant usage on schema auth to authenticated,anon;
 create table public.protected_data(id int);insert into protected_data values(1);alter table protected_data enable row level security;grant select on protected_data to authenticated;create policy admin_read on protected_data for select to authenticated using(public.lai_is_admin());`);
 const dir=new URL('../supabase/migrations/',import.meta.url);const name=(await readdir(dir)).find(n=>n.endsWith('_administrator_mfa_gate.sql'));
 const sql=await readFile(process.env.LAI_MFA_MIGRATION||new URL(name,dir),'utf8');await db.exec(sql);
 async function as(id,aal,extra={}){await db.exec('reset role');await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:id,role:'authenticated',aal,...extra})]);await db.exec('set role authenticated')}
 await as(admin,'aal1');assert.equal((await db.query('select public.lai_is_admin() allowed')).rows[0].allowed,true);await assert.rejects(db.exec('select public.lai_enable_admin_mfa()'),{code:'42501'});
 await assert.rejects(db.exec('select * from lai_private.security_settings'));await assert.rejects(db.exec('update lai_private.security_settings set admin_mfa_required=false'));
 await as(other,'aal2');assert.equal((await db.query('select public.lai_is_admin() allowed')).rows[0].allowed,false);await assert.rejects(db.exec('select public.lai_enable_admin_mfa()'),{code:'42501'});
 await as(admin,'aal2');assert.equal((await db.query('select public.lai_enable_admin_mfa() enabled')).rows[0].enabled,true);assert.equal((await db.query('select count(*)::int n from protected_data')).rows[0].n,1);
 await as(admin,'aal1',{user_metadata:{aal:'aal2',isAdmin:true}});assert.equal((await db.query('select public.lai_is_admin() allowed')).rows[0].allowed,false);assert.equal((await db.query('select count(*)::int n from protected_data')).rows[0].n,0);
 const state=(await db.query('select public.lai_admin_mfa_status() s')).rows[0].s;assert.equal(state.isAdministrator,true);assert.equal(state.mfaRequired,true);assert.equal(state.isAdmin,false);
 await as(admin,undefined);assert.equal((await db.query('select public.lai_is_admin() allowed')).rows[0].allowed,false);
 await as(admin,'aal2');assert.equal((await db.query('select public.lai_is_admin() allowed')).rows[0].allowed,true);
 await db.exec('reset role;delete from lai_private.security_settings');await as(admin,'aal1');assert.equal((await db.query('select public.lai_is_admin() allowed')).rows[0].allowed,false);
 await db.exec('reset role;set role anon');await assert.rejects(db.exec('select public.lai_admin_mfa_status()'),{code:'42501'});await assert.rejects(db.exec('select public.lai_enable_admin_mfa()'),{code:'42501'});
 }finally{await db.close()}
});
