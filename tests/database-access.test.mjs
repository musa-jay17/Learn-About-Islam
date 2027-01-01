import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.LAI_PGLITE_MODULE || "@electric-sql/pglite");
const ids = { admin: "00000000-0000-4000-8000-000000000001", student: "00000000-0000-4000-8000-000000000002", other: "00000000-0000-4000-8000-000000000003", instructor: "00000000-0000-4000-8000-000000000004" };
const emails = { admin: "musajay17@gmail.com", student: "student@example.test", other: "other@example.test", instructor: "teacher@example.test" };
async function setup() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema storage;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)$$;
    create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
    create function auth.role() returns text language sql stable as $$select auth.jwt()->>'role'$$;
    grant usage on schema auth,storage,public to anon,authenticated,service_role;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text,owner_id text,metadata jsonb,unique(bucket_id,name));
    alter table storage.objects enable row level security;
    grant all on storage.objects,storage.buckets to authenticated,service_role;
    create function storage.extension(name text) returns text language sql immutable as $$select reverse(split_part(reverse(name),'.',1))$$;
  `);
  for (const role of Object.keys(ids)) await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())", [ids[role], emails[role]]);
  for (const file of ["202612300001_lai_backend.sql", "202612300002_lai_import.sql", "202612300003_lai_history.sql"]) await db.exec(await readFile(new URL("../supabase/migrations/" + file, import.meta.url), "utf8"));
  return db;
}
async function as(db, name, extra = {}) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ role: name === "service_role" ? "service_role" : name === "anon" ? "anon" : "authenticated", sub: ids[name], email: emails[name], ...extra })]);
  await db.exec("set role " + (name === "anon" || name === "service_role" ? name : "authenticated"));
}
async function photo(db, role) {
  await as(db, role);
  const key = `applications/${ids[role]}/portrait.jpg`;
  await db.query("insert into storage.objects(bucket_id,name,owner_id,metadata) values('lai-private',$1,$2,'{\"size\":100,\"mimetype\":\"image/jpeg\"}')", [key, ids[role]]);
  return key;
}
function application(role, photoKey) {
  return { first_name: "Sample", other_names: "", surname: "Student", age: 20, contact: "0000000", program: "Foundation", religious_responses: "{}", photo_key: photoKey, submitted_by_id: ids.other, submitted_by_email: emails.other, status: "approved" };
}

test('2027 approval, assignments, submissions, grading and revocation for every programme',async t=>{
 for(const program of ['Certificate in Qur’anic Reading and Tajweed','Diploma in Islamic Studies','Certificate in Arabic Language','Diploma in Arabic Language and Linguistics'])await t.test(program,async()=>{
 const db=await setup();try{
 for(const file of ['202612300004_lai_admissions_2027.sql','202612300006_lai_portal_audit.sql'])await db.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
 const key=await photo(db,'student'),payload={...application('student',key),program,age:17};
 await assert.rejects(db.query('select * from public.lai_submit_application($1::jsonb)',[JSON.stringify(payload)]),{code:'55000'});
 await as(db,'service_role');await db.query('update public.lai_admission_settings set applications_open=true where id');
 const course=(await db.query('select course from public.lai_courses where program=$1 order by course limit 1',[program])).rows[0].course;
 await as(db,'student');const app=(await db.query('select a.* from public.lai_submit_application($1::jsonb) a',[JSON.stringify(payload)])).rows[0];
 await as(db,'admin');await db.query("insert into public.lai_instructors(email,full_name,programs) values($1,'Assigned Teacher',$2)",[emails.instructor,JSON.stringify([program])]);
 await as(db,'instructor');const task=(await db.query("insert into public.lai_course_content(program,course,type,title,external_url,created_by_email) values($1,$2,'assignment','Practice task','https://example.test/task',$3) returning *",[program,course,emails.instructor])).rows[0];
 await as(db,'student');assert.equal((await db.query('select * from public.lai_course_content where id=$1',[task.id])).rows.length,0);await assert.rejects(db.query('select * from public.lai_enroll()'),{code:'42501'});
 await as(db,'admin');await db.query("select * from public.lai_review_application($1,'approved','')",[app.id]);const enrollment=(await db.query('select * from public.lai_enrollments where application_id=$1',[app.id])).rows[0];
 await as(db,'student');assert.equal((await db.query('select * from public.lai_course_content where id=$1',[task.id])).rows.length,1);
 const file=`submissions/${ids.student}/work.pdf`;await db.query("insert into storage.objects(bucket_id,name,owner_id,metadata) values('lai-private',$1,$2,'{\"size\":100,\"mimetype\":\"application/pdf\"}')",[file,ids.student]);
 const submission=(await db.query('insert into public.lai_assignment_submissions(enrollment_id,content_id,answer,file_key,file_name) values($1,$2,$3,$4,$5) returning *',[enrollment.id,task.id,'My answer',file,'work.pdf'])).rows[0];
 await db.query("update public.lai_assignment_submissions set answer='Updated answer' where id=$1",[submission.id]);
 await as(db,'other');assert.equal((await db.query('select * from public.lai_assignment_submissions')).rows.length,0);assert.equal((await db.query('select * from storage.objects where name=$1',[file])).rows.length,0);await assert.rejects(db.query("insert into public.lai_assignment_submissions(enrollment_id,content_id,answer) values($1,$2,'Forged')",[enrollment.id,task.id]),{code:'42501'});
 await as(db,'instructor');assert.equal((await db.query('select answer from public.lai_assignment_submissions')).rows[0].answer,'Updated answer');assert.equal((await db.query('select * from storage.objects where name=$1',[file])).rows.length,1);await db.query("insert into public.lai_grades(enrollment_id,course,assessment,score,max_score) values($1,$2,'Practice task',8,10)",[enrollment.id,course]);
 await as(db,'student');assert.equal((await db.query('select score from public.lai_grades')).rows[0].score,8);
 await as(db,'admin');await db.query("select * from public.lai_review_application($1,'rejected','')",[app.id]);
 await as(db,'student');assert.equal((await db.query('select * from public.lai_course_content')).rows.length,0);assert.equal((await db.query('select * from public.lai_grades')).rows.length,0);assert.equal((await db.query('select * from public.lai_assignment_submissions')).rows.length,0);await assert.rejects(db.query('select * from public.lai_enroll()'),{code:'42501'});
 }finally{await db.close()}
 });
});

test('official records and supporting documents are isolated from students and unrelated users',async()=>{
 const db=await setup();
 try{
 await db.exec(await readFile(new URL('../supabase/migrations/202612300005_lai_word_form.sql',import.meta.url),'utf8'));
 await as(db,'student');const key=await photo(db,'student');
 const app=(await db.query('select a.* from public.lai_submit_application($1::jsonb) a',[JSON.stringify(application('student',key))])).rows[0];
 await assert.rejects(db.query("insert into public.lai_application_official(application_id,updated_by,details) values($1,$2,'{}')",[app.id,ids.student]),{code:'42501'});
 await as(db,'admin');await db.query("insert into public.lai_application_official(application_id,updated_by,details) values($1,$2,'{\"assessmentRequired\":\"Yes\"}')",[app.id,ids.admin]);
 await db.query("update public.lai_application_official set details='{\"studentId\":\"LAI-TEST\"}' where application_id=$1",[app.id]);
 assert.equal((await db.query('select details from public.lai_application_official')).rows[0].details.studentId,'LAI-TEST');
 await as(db,'student');assert.equal((await db.query('select * from public.lai_application_official')).rows.length,0);
 const document=`application-documents/${ids.student}/certificate.pdf`;
 await db.query("insert into storage.objects(bucket_id,name,owner_id,metadata) values('lai-private',$1,$2,'{\"size\":100,\"mimetype\":\"application/pdf\"}')",[document,ids.student]);
 await assert.rejects(db.query("insert into storage.objects(bucket_id,name,owner_id,metadata) values('lai-private',$1,$2,'{\"size\":100,\"mimetype\":\"application/pdf\"}')",[`application-documents/${ids.other}/forged.pdf`,ids.student]),{code:'42501'});
 await as(db,'other');assert.equal((await db.query('select * from storage.objects where name=$1',[document])).rows.length,0);assert.equal((await db.query('select * from public.lai_application_official')).rows.length,0);
 await as(db,'admin');assert.equal((await db.query('select * from storage.objects where name=$1',[document])).rows.length,1);
 await as(db,'service_role');await db.query('update public.lai_applications set religious_responses=$1 where id=$2',[JSON.stringify({supportingDocuments:[{key:document,name:'certificate.pdf'}]}),app.id]);
 await as(db,'student');await db.query('delete from storage.objects where name=$1',[document]);assert.equal((await db.query('select * from storage.objects where name=$1',[document])).rows.length,1);
 }finally{await db.close()}
});
test("PostgreSQL migration and role isolation", async t => {
  const db = await setup();
  let app, enrollment, content;
  try {
    await t.test("only the confirmed bootstrap administrator has administrator access", async () => {
      await as(db, "admin"); assert.equal((await db.query("select public.lai_is_admin() value")).rows[0].value, true);
      await as(db, "student", { user_metadata: { role: "admin" }, app_metadata: { role: "admin" } });
      assert.equal((await db.query("select public.lai_is_admin() value")).rows[0].value, false);
      await assert.rejects(db.query("insert into public.lai_admins(user_id) values($1)", [ids.student]), { code: "42501" });
    });
    await t.test("submission ignores forged identity and approval fields", async () => {
      const key = await photo(db, "student");
      app = (await db.query("select a.* from public.lai_submit_application($1::jsonb) a", [JSON.stringify(application("student", key))])).rows[0];
      assert.equal(app.submitted_by_id, ids.student); assert.equal(app.status, "new");
      await assert.rejects(db.query("insert into public.lai_enrollments(user_id,email,program,application_id) values($1,$2,'Foundation',$3)", [ids.student, emails.student, app.id]), { code: "42501" });
      await assert.rejects(db.query("select * from public.lai_enroll()"), { code: "42501" });
      await assert.rejects(db.query("select * from public.lai_review_application($1,'approved','')", [app.id]), { code: "42501" });
      await as(db, "other"); assert.equal((await db.query("select * from public.lai_applications")).rows.length, 0);
      await as(db, "anon"); await assert.rejects(db.query("select * from public.lai_applications"), { code: "42501" });
    });
    await t.test("approval creates one active enrollment in the same transaction", async () => {
      await as(db, "admin"); await db.query("select * from public.lai_review_application($1,'approved','')", [app.id]);
      const all = (await db.query("select * from public.lai_enrollments")).rows; assert.equal(all.length, 1); enrollment = all[0];
      await db.query("select * from public.lai_review_application($1,'approved','')", [app.id]);
      assert.equal((await db.query("select * from public.lai_enrollments")).rows.length, 1);
      assert.equal((await db.query("select * from public.lai_review_log")).rows.length, 2);
    });
    await t.test("instructors can publish only in assigned programmes", async () => {
      await as(db, "admin"); await db.query("insert into public.lai_instructors(email,full_name,programs) values($1,'Teacher','[\"Foundation\"]')", [emails.instructor]);
      await as(db, "instructor");
      await assert.rejects(db.query("insert into public.lai_course_content(program,course,type,title,created_by_email) values('Year 1','Quran','announcement','Wrong programme',$1)", [emails.instructor]), { code: "42501" });
      const key = `lms/${ids.instructor}/Foundation/lesson.pdf`;
      await db.query("insert into storage.objects(bucket_id,name,owner_id,metadata) values('lai-private',$1,$2,'{\"size\":100}')", [key, ids.instructor]);
      content = (await db.query("insert into public.lai_course_content(program,course,type,title,created_by_email,file_key) values('Foundation',$1,'material','Lesson',$2,$3) returning *", ["Qiraa'ah", emails.instructor, key])).rows[0];
      await db.query("insert into public.lai_grades(enrollment_id,course,assessment,score,max_score) values($1,$2,'Test',7,10)", [enrollment.id, "Qiraa'ah"]);
      await assert.rejects(db.query("insert into public.lai_grades(enrollment_id,course,assessment,score,max_score) values($1,'Quran','Test',7,10)", [enrollment.id]), { code: "42501" });
    });
    await t.test("students see only permitted records, grades and private files", async () => {
      await as(db, "student");
      assert.equal((await db.query("select * from public.lai_course_content")).rows.length, 1);
      assert.equal((await db.query("select * from public.lai_grades")).rows.length, 1);
      assert.equal((await db.query("select * from storage.objects where name=$1", [content.file_key])).rows.length, 1);
      await db.query("insert into public.lai_progress(enrollment_id,content_id,completed) values($1,$2,true)", [enrollment.id, content.id]);
      await as(db, "other");
      assert.equal((await db.query("select * from public.lai_grades")).rows.length, 0);
      assert.equal((await db.query("select * from public.lai_course_content")).rows.length, 0);
      assert.equal((await db.query("select * from storage.objects")).rows.length, 0);
      await assert.rejects(db.query("insert into public.lai_progress(enrollment_id,content_id,completed) values($1,$2,true)", [enrollment.id, content.id]), { code: "42501" });
    });
    await t.test("revoking admission removes learning access; amendment can be resubmitted", async () => {
      await as(db, "admin"); await db.query("select * from public.lai_review_application($1,'amendment_requested','Correct the contact number')", [app.id]);
      await as(db, "student");
      assert.equal((await db.query("select * from public.lai_course_content")).rows.length, 0);
      assert.equal((await db.query("select * from storage.objects where name=$1", [content.file_key])).rows.length, 0);
      const revised = (await db.query("select a.* from public.lai_submit_application($1::jsonb) a", [JSON.stringify(application("student", `applications/${ids.student}/portrait.jpg`))])).rows[0];
      assert.equal(revised.id, app.id); assert.equal(revised.reference, app.reference); assert.equal(revised.status, "new");
      await assert.rejects(db.query("select * from public.lai_enroll()"), { code: "42501" });
    });
    await t.test("a bad review rolls back status, enrollment and log changes", async () => {
      await as(db, "admin");
      const before = (await db.query("select * from public.lai_applications where id=$1", [app.id])).rows[0];
      await assert.rejects(db.query("select * from public.lai_review_application($1,'amendment_requested','')", [app.id]), { code: "22023" });
      assert.equal((await db.query("select status from public.lai_applications where id=$1", [app.id])).rows[0].status, before.status);
    });
    await t.test("only service-role can import, and populated destinations are refused", async () => {
      const payload = Object.fromEntries(["applications", "instructors", "enrollments", "course_content", "grades", "progress"].map(t => [t, []]));
      await as(db, "admin"); await assert.rejects(db.query("select public.lai_import_legacy($1,$2::jsonb)", ["a".repeat(64), JSON.stringify(payload)]), { code: "42501" });
      await as(db, "service_role");
      await assert.rejects(db.query("select public.lai_import_legacy($1,$2::jsonb)", ["a".repeat(64), JSON.stringify(payload)]), { code: "23505" });
    });
  } finally { await db.close(); }
});

test("empty-destination import is atomic and repeatable", async () => {
  const db = await setup();
  try {
    await as(db, "service_role");
    const empty = { applications: [], instructors: [], enrollments: [], course_content: [], grades: [], progress: [] };
    const invalid = { ...empty, instructors: [{ id: 7, email: "teacher@example.test", full_name: "Teacher", programs: "[]", status: "active", created_at: new Date().toISOString() }], grades: [{ id: 1, enrollment_id: 999, course: "Quran", assessment: "Test", score: 5, max_score: 10, feedback: "", published_at: new Date().toISOString() }] };
    await assert.rejects(db.query("select public.lai_import_legacy($1,$2::jsonb)", ["b".repeat(64), JSON.stringify(invalid)]), { code: "23503" });
    assert.equal((await db.query("select * from public.lai_instructors")).rows.length, 0);
    const first = (await db.query("select public.lai_import_legacy($1,$2::jsonb) result", ["c".repeat(64), JSON.stringify(empty)])).rows[0].result;
    assert.equal(first.imported, true);
    const repeat = (await db.query("select public.lai_import_legacy($1,$2::jsonb) result", ["c".repeat(64), JSON.stringify(empty)])).rows[0].result;
    assert.equal(repeat.skipped, true);
  } finally { await db.close(); }
});

test("legacy import preserves IDs, relations, timestamps and identity sequences", async () => {
  const db = await setup();
  try {
    await as(db, "service_role");
    const now = "2026-12-01T12:00:00.000Z";
    const a = { id: 77, reference: "OLD-77", full_name: "Sample Student", first_name: "Sample", other_names: "", surname: "Student", mother_name: "", father_name: "", nationality: "", gender: "", marital_status: "", occupation: "", contact: "0000000", address: "", age: 20, program: "Foundation", islamic_education_level: "", islamic_school_type: "", islamic_school_name: "", english_education_level: "", english_school_name: "", religious_responses: "{}", photo_key: null, message: "", status: "approved", amendment_note: "", submitted_by_id: ids.student, submitted_by_email: emails.student, created_at: now };
    const payload = {
      applications: [{...a,id:76,reference:"OLD-76",is_current:false,superseded_by:77}, {...a,is_current:true,superseded_by:null}],
      instructors: [{ id: 82, email: emails.instructor, full_name: "Teacher", programs: '["Foundation"]', status: "active", created_at: now }],
      enrollments: [{ id: 78, user_id: ids.student, email: emails.student, program: "Foundation", application_id: 77, status: "active", enrolled_at: now }],
      course_content: [{ id: 79, program: "Foundation", course: "Qiraa'ah", type: "material", title: "Lesson", description: "", file_key: null, file_name: null, content_type: null, external_url: "https://example.test/lesson", due_date: null, created_by_email: emails.instructor, created_at: now }],
      grades: [{ id: 80, enrollment_id: 78, course: "Qiraa'ah", assessment: "Test", score: 7, max_score: 10, feedback: "", published_at: now }],
      progress: [{ id: 81, enrollment_id: 78, content_id: 79, completed: true, completed_at: now }],
    };
    const result = (await db.query("select public.lai_import_legacy($1,$2::jsonb) result", ["d".repeat(64), JSON.stringify(payload)])).rows[0].result;
    assert.equal(result.counts.applications, 2);
    assert.equal((await db.query("select reference from public.lai_applications where id=77")).rows[0].reference, "OLD-77");
    assert.equal((await db.query("select * from public.lai_progress where id=81")).rows[0].completed, true);
    const next = (await db.query("insert into public.lai_instructors(email,full_name) values('next@example.test','Next') returning id")).rows[0].id;
    assert.equal(Number(next), 83);
    await as(db,"admin");
    await assert.rejects(db.query("select * from public.lai_review_application(76,'approved','')"),{code:"22023"});
    await as(db, "student");
    assert.equal((await db.query("select * from public.lai_grades")).rows.length, 1);
  } finally { await db.close(); }
});


test('2027 intake accepts all four programmes, rejects under-17 and legacy choices, and preserves old records',async()=>{
 const db=await setup();
 try{
 await as(db,'service_role');
 await db.query("insert into public.lai_applications(reference,full_name,first_name,surname,contact,age,program,religious_responses) values('HISTORIC','Past Student','Past','Student','0000',16,'Foundation','{}')");
 await db.exec('reset role');
 await db.exec(await readFile(new URL('../supabase/migrations/202612300004_lai_admissions_2027.sql',import.meta.url),'utf8'));
 assert.equal((await db.query("select age,program from public.lai_applications where reference='HISTORIC'")).rows[0].age,16);
 const key=await photo(db,'student');
 const p={...application('student',key),program:'Certificate in Qur’anic Reading and Tajweed',age:16};
 await assert.rejects(db.query('select * from public.lai_submit_application($1::jsonb)',[JSON.stringify(p)]),{code:'22023'});
 await assert.rejects(db.query('select * from public.lai_submit_application($1::jsonb)',[JSON.stringify({...p,age:17,program:'Foundation'})]),{code:'22023'});
 for(const program of ['Certificate in Qur’anic Reading and Tajweed','Diploma in Islamic Studies','Certificate in Arabic Language','Diploma in Arabic Language and Linguistics']){
  const saved=(await db.query('select a.* from public.lai_submit_application($1::jsonb) a',[JSON.stringify({...p,age:17,program})])).rows[0];
  assert.equal(saved.program,program);assert.equal(saved.status,'new');
  await as(db,'admin');await db.query("select * from public.lai_review_application($1,'amendment_requested','Test resubmission')",[saved.id]);await as(db,'student');
 }
 await as(db,'admin');
 assert.ok((await db.query("select * from public.lai_courses where program='Diploma in Arabic Language and Linguistics'")).rows.length>0);
 }finally{await db.close()}
});
