import test from'node:test';import assert from'node:assert/strict';import{readFile,mkdir}from'node:fs/promises';import path from'node:path';import{pathToFileURL}from'node:url';import{build}from'esbuild';
test('actual teaching APIs preserve approval, file replacement, grade and privacy rules across all four programmes',async t=>{
 const root=process.cwd(),fixture=path.join(root,'tests/helpers/lms-api-fixture.ts'),out=path.join(root,'.wrangler/lms-api-check-'+process.pid+'.mjs');await mkdir(path.dirname(out),{recursive:true});
 await build({entryPoints:[path.join(root,'tests/helpers/lms-api-entry.ts')],outfile:out,bundle:true,platform:'node',format:'esm',packages:'external',plugins:[{name:'isolated-database-only',setup(b){b.onLoad({filter:/[\\/]lib[\\/]backend\.ts$/},async a=>{let s=await readFile(a.path,'utf8');const start=s.indexOf('export function backend('),end=s.indexOf('export type Row');s=s.slice(0,start)+'export function backend(request:Request){return testBackend(request)}\n'+s.slice(end);return{contents:'import{testBackend}from '+JSON.stringify(fixture.replaceAll('\\','/'))+';\n'+s,loader:'ts',resolveDir:path.dirname(a.path)}})}}]});
 const m=await import(pathToFileURL(out).href);await m.initialize();
 const request=(actor,method='GET',body)=>new Request('https://fixture.invalid/api',{method,headers:{...(actor?{authorization:'Bearer fixture-'+actor}:{}),...(body&&!(body instanceof FormData)?{'content-type':'application/json'}:{})},...(body?{body:body instanceof FormData?body:JSON.stringify(body)}:{})});
 async function call(handler,actor,method='GET',body,context){const r=await handler(request(actor,method,body),context);const data=await r.json();return{r,data}}
 const form=(fields,file)=>{const f=new FormData();for(const[k,v]of Object.entries(fields))f.set(k,String(v));if(file)f.set('file',file);return f};
 const pdf=(name,size=128)=>{const bytes=new Uint8Array(size);bytes.set(new TextEncoder().encode('%PDF-1.4\n% synthetic transport fixture\n'));return new File([bytes],name,{type:'application/pdf'})};
 const context=id=>({params:Promise.resolve({id:String(id)})});
 try{
 const programmes=m.programs.filter(p=>/^(Certificate|Diploma) in /.test(p.title));assert.equal(programmes.length,4);
 const portraitKey='applications/'+m.users.student.id+'/portrait.png';assert.equal((await m.testBackend(request('student')).storage.from('lai-private').upload(portraitKey,new File(['synthetic portrait'],'portrait.png',{type:'image/png'}))).error,null);
 for(let index=0;index<programmes.length;index++)await t.test(programmes[index].title,async()=>{
  const program=programmes[index],course=program.courses[0],foreign=programmes[(index+1)%programmes.length];
  const app=await m.rootJob(async()=>{
   await m.db.exec('update lai_applications set is_current=false;update lai_enrollments set is_current=false');
   for(const[actor,assigned]of [['instructor',program.title],['outsider',foreign.title]])await m.db.query("insert into lai_instructors(email,full_name,programs) values($1,$2,$3) on conflict(email) do update set programs=excluded.programs",[m.users[actor].email,'Synthetic '+actor,JSON.stringify([assigned])]);
   return(await m.db.query("insert into lai_applications(reference,full_name,first_name,surname,contact,age,program,submitted_by_id,submitted_by_email,photo_key,religious_responses) values($1,'SYNTHETIC STUDENT','SYNTHETIC','STUDENT','TEST',25,$2,$3,$4,$5,'{}') returning id",['API-CHECK-'+index,program.title,m.users.student.id,m.users.student.email,portraitKey])).rows[0];
  });
  assert.equal((await call(m.student.GET,'student')).data.enrollment,null);
  assert.equal((await call(m.submit.POST,'student','POST',form({contentId:1,answer:'Pending attempt'}))).r.status,403);
  const note=await call(m.publish.POST,'instructor','POST',form({program:program.title,course,type:'note',title:'Synthetic lesson'},pdf('lesson.pdf')));assert.equal(note.r.status,201,JSON.stringify(note.data));
  const assignment=await call(m.publish.POST,'instructor','POST',form({program:program.title,course,type:'assignment',title:'Synthetic assignment',description:'Synthetic brief'},pdf('brief.pdf')));assert.equal(assignment.r.status,201,JSON.stringify(assignment.data));
  assert.equal((await call(m.lessonFile.GET,'student','GET',undefined,context(note.data.item.id))).r.status,404);
  const foreignAssignment=await call(m.publish.POST,'outsider','POST',form({program:foreign.title,course:foreign.courses[0],type:'assignment',title:'Foreign programme assignment',externalUrl:'https://example.test/brief'}));assert.equal(foreignAssignment.r.status,201);
  const decision=await call(m.review.PATCH,'admin','PATCH',{status:'approved'},context(app.id));assert.equal(decision.r.status,200,JSON.stringify(decision.data));
  let portal=(await call(m.student.GET,'student')).data;assert.equal(portal.enrollment.program,program.title);assert.deepEqual([...portal.courses].sort(),[...program.courses].sort());assert.ok(portal.content.some(c=>c.id===note.data.item.id));assert.ok(!portal.content.some(c=>c.id===foreignAssignment.data.item.id));
  assert.equal((await call(m.lessonFile.GET,'student','GET',undefined,context(note.data.item.id))).r.status,200);
  assert.equal((await call(m.lessonFile.GET,'other','GET',undefined,context(note.data.item.id))).r.status,404);
  assert.equal((await call(m.submit.POST,'student','POST',form({contentId:foreignAssignment.data.item.id,answer:'Foreign attempt'}))).r.status,403);
  assert.equal((await call(m.submit.POST,'student','POST',form({contentId:note.data.item.id,answer:'Not an assignment'}))).r.status,403);
  const taskId=assignment.data.item.id;
  assert.equal((await call(m.submit.POST,'student','POST',form({contentId:taskId,answer:''}))).r.status,400);
  assert.equal((await call(m.submit.POST,'student','POST',form({contentId:taskId,answer:'x'.repeat(10001)}))).r.status,400);
  assert.equal((await call(m.submit.POST,'student','POST',form({contentId:taskId},new File(['<html>'],'work.html',{type:'text/html'})))).r.status,400);
  assert.equal((await call(m.submit.POST,'student','POST',form({contentId:taskId},pdf('oversize.pdf',10*1024*1024+1)))).r.status,400);
  const work=pdf('work.pdf',1536*1024),posted=await call(m.submit.POST,'student','POST',form({contentId:taskId,answer:'English answer / إجابة عربية'},work));assert.equal(posted.r.status,201,JSON.stringify(posted.data));
  const saved=posted.data.submission,key=saved.fileKey;assert.equal(m.files.get(key).bytes.length,work.size);assert.deepEqual(m.files.get(key).bytes,new Uint8Array(await work.arrayBuffer()));
  const roster=await call(m.instructor.GET,'instructor');assert.equal(roster.r.status,200);assert.ok(roster.data.students.some(s=>s.id===portal.enrollment.id));assert.equal(roster.data.submissions.find(s=>s.id===saved.id).answer,'English answer / إجابة عربية');
  assert.equal((await call(m.file.GET,'instructor','GET',undefined,context(saved.id))).r.status,200);
  assert.equal((await call(m.file.GET,'other','GET',undefined,context(saved.id))).r.status,404);
  assert.equal((await call(m.file.GET,'outsider','GET',undefined,context(saved.id))).r.status,404);
  const kept=await call(m.submit.POST,'student','POST',form({contentId:taskId,answer:'Revised answer'}));assert.equal(kept.r.status,201);assert.equal(kept.data.submission.fileKey,key);
  const fileCount=m.files.size;m.failNextSubmission();const failed=await call(m.submit.POST,'student','POST',form({contentId:taskId,answer:'Failed replacement'},pdf('failed.pdf')));assert.equal(failed.r.status,400);assert.equal(m.files.size,fileCount);assert.ok(m.files.has(key));
  const replacement=await call(m.submit.POST,'student','POST',form({contentId:taskId,answer:'Final answer'},pdf('replacement.pdf')));assert.equal(replacement.r.status,201);assert.notEqual(replacement.data.submission.fileKey,key);assert.equal(m.files.has(key),false);assert.equal(m.files.size,fileCount);
  if(index===0){const boundary=await call(m.submit.POST,'student','POST',form({contentId:taskId,answer:'Final answer'},pdf('واجب.pdf',10*1024*1024)));assert.equal(boundary.r.status,201);assert.equal(boundary.data.submission.fileName,'واجب.pdf');assert.equal(m.files.get(boundary.data.submission.fileKey).bytes.length,10*1024*1024);assert.equal(m.files.size,fileCount)}
  assert.equal((await call(m.progress.PATCH,'student','PATCH',{contentId:note.data.item.id,completed:true})).r.status,200);
  const grade={email:m.users.student.email,course,assessment:'Synthetic assignment',score:8,maxScore:10,feedback:'Synthetic feedback / ملاحظات'};
  assert.equal((await call(m.grade.POST,'outsider','POST',grade)).r.status,404);
  assert.equal((await call(m.grade.POST,'instructor','POST',{...grade,score:11})).r.status,400);
  if(index===0){
   for(const invalid of [null,'',false,[],{},1.5,-1])assert.equal((await call(m.grade.POST,'instructor','POST',{...grade,score:invalid})).r.status,400,'Invalid score must not become a mark');
   for(const invalid of [null,'',false,[],{},0,1.5,2147483648])assert.equal((await call(m.grade.POST,'instructor','POST',{...grade,maxScore:invalid})).r.status,400);
   for(const invalid of [[],{...grade,email:[]},{...grade,assessment:{}},{...grade,feedback:[]}])assert.equal((await call(m.grade.POST,'instructor','POST',invalid)).r.status,400);
   const zero=await call(m.grade.POST,'instructor','POST',{...grade,assessment:'Synthetic zero mark',score:0});assert.equal(zero.r.status,201);assert.equal(zero.data.grade.score,0);
  }
  assert.equal((await call(m.grade.POST,'instructor','POST',grade)).r.status,201);
  portal=(await call(m.student.GET,'student')).data;assert.ok(portal.progress.some(p=>p.contentId===note.data.item.id&&p.completed));assert.equal(portal.grades.at(-1).score,8);assert.equal(portal.grades.at(-1).feedback,grade.feedback);assert.equal(portal.submissions.find(s=>s.id===saved.id).answer,'Final answer');
  assert.equal((await call(m.student.GET,'other')).data.grades.length,0);
  assert.equal((await call(m.submit.POST,'reviewer','POST',form({contentId:taskId,answer:'Forbidden'}))).r.status,403);
  assert.equal((await call(m.grade.POST,'reviewer','POST',grade)).r.status,403);
  assert.equal((await call(m.publish.POST,'reviewer','POST',form({program:program.title,course,type:'announcement',title:'Forbidden'}))).r.status,403);
  // Soft archives remove teaching access and normal review work without deleting evidence.
  assert.ok((await call(m.adminSubmissions.GET,'admin')).data.submissions.some(s=>s.id===saved.id));
  const archiveFileCount=m.files.size;
  await m.rootJob(()=>m.db.query('update lai_course_content set archived_at=now() where id=any($1)',[[note.data.item.id,taskId]]));
  assert.ok(!(await call(m.student.GET,'student')).data.content.some(c=>c.id===taskId||c.id===note.data.item.id));
  assert.ok(!(await call(m.instructor.GET,'instructor')).data.content.some(c=>c.id===taskId||c.id===note.data.item.id));
  assert.equal((await call(m.lessonFile.GET,'student','GET',undefined,context(note.data.item.id))).r.status,404);
  assert.equal((await call(m.lessonFile.GET,'admin','GET',undefined,context(note.data.item.id))).r.status,404);
  assert.equal((await call(m.progress.PATCH,'student','PATCH',{contentId:note.data.item.id,completed:true})).r.status,403);
  assert.equal((await call(m.submit.POST,'student','POST',form({contentId:taskId,answer:'Archived task'}))).r.status,403);
  await m.rootJob(async()=>{await m.db.query('update lai_applications set is_current=false where id=$1',[app.id]);await m.db.query("update lai_enrollments set is_current=false,status='inactive' where id=$1",[portal.enrollment.id]);});
  assert.ok(!(await call(m.adminSubmissions.GET,'admin')).data.submissions.some(s=>s.id===saved.id));
  assert.equal((await call(m.overview.GET,'admin')).data.submissions,0);
  assert.equal((await call(m.student.GET,'student')).data.enrollment,null);
  assert.equal(m.files.size,archiveFileCount);
  const retained=await m.rootJob(()=>m.db.query('select (select count(*)::int from lai_assignment_submissions where id=$1) submissions,(select count(*)::int from lai_grades where enrollment_id=$2) grades',[saved.id,portal.enrollment.id]));
  assert.equal(retained.rows[0].submissions,1);assert.ok(retained.rows[0].grades>=1);
  // Restore only isolated fixtures so the existing revocation checks can continue.
  await m.rootJob(async()=>{await m.db.query('update lai_course_content set archived_at=null where id=any($1)',[[note.data.item.id,taskId]]);await m.db.query('update lai_applications set is_current=true where id=$1',[app.id]);await m.db.query("update lai_enrollments set is_current=true,status='active' where id=$1",[portal.enrollment.id]);});
  assert.equal((await call(m.review.PATCH,'admin','PATCH',{status:'rejected'},context(app.id))).r.status,200);
  portal=(await call(m.student.GET,'student')).data;assert.equal(portal.enrollment,null);assert.equal(portal.content.length,0);assert.equal(portal.grades.length,0);
  assert.equal((await call(m.file.GET,'student','GET',undefined,context(saved.id))).r.status,404);
  assert.equal((await call(m.submit.POST,'student','POST',form({contentId:taskId,answer:'Revoked'}))).r.status,403);
  assert.equal((await m.rootJob(()=>m.db.query('select applications_open from lai_admission_settings'))).rows[0].applications_open,false);
 });
 }finally{await m.db.close()}
});
