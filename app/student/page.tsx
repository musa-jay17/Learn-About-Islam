"use client";

import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import { ADMISSIONS_OPEN } from "../../lib/admission-status";
import StudentAssignments from "../components/StudentAssignments";
import { useEnrollmentEligibility } from "../../lib/useEnrollmentEligibility";

type Application = { id:number; reference:string; program:string; status:string; amendmentNote:string; createdAt:string };
type Enrollment = { id:number; program:string; email:string; status:string; enrolledAt:string };
type Content = { id:number; course:string; type:string; title:string; description:string; fileKey:string|null; externalUrl:string|null; dueDate:string|null; createdAt:string };
type Grade = { id:number; course:string; assessment:string; score:number; maxScore:number; feedback:string };
type Progress = { contentId:number; completed:boolean };

export default function StudentPage() {
  const [session,setSession]=useState<Session|null>(null);
  const [loading,setLoading]=useState(true);
  const [application,setApplication]=useState<Application|null>(null);
  const [enrollment,setEnrollment]=useState<Enrollment|null>(null);
  const [content,setContent]=useState<Content[]>([]);
  const [grades,setGrades]=useState<Grade[]>([]);
  const [courses,setCourses]=useState<string[]>([]);
  const [submissions,setSubmissions]=useState<any[]>([]);
  const [progress,setProgress]=useState<Progress[]>([]);
  const [tab,setTab]=useState("overview");
  const [error,setError]=useState("");
  const [enrolling,setEnrolling]=useState(false);
  const eligibility=useEnrollmentEligibility(session);

  useEffect(()=>{
    supabase.auth.getSession().then(({data})=>{ setSession(data.session); if(data.session) load(data.session); else setLoading(false); });
    const {data}=supabase.auth.onAuthStateChange((_event,next)=>{ setSession(next); if(next) load(next); else setLoading(false); });
    return ()=>data.subscription.unsubscribe();
  },[]);

  async function load(activeSession=session) {
    if(!activeSession)return;
    setLoading(true);
    const response=await fetch("/api/student",{headers:{authorization:`Bearer ${activeSession.access_token}`}});
    const data=await response.json();
    setLoading(false);
    if(!response.ok)return setError(data.error??"Could not load portal.");
    setApplication(data.application);
    setEnrollment(data.enrollment);
    setContent(data.content);
    setGrades(data.grades);
    setProgress(data.progress??[]);
    setCourses(data.courses??[]);
    setSubmissions(data.submissions??[]);
  }

  const completed=new Set(progress.filter(item=>item.completed).map(item=>item.contentId));
  const trackable=content.filter(item=>item.type!=="announcement");
  const percentage=trackable.length?Math.round(completed.size/trackable.length*100):0;
  const announcements=content.filter(item=>item.type==="announcement");
  const assignments=content.filter(item=>item.type==="assignment");
  const materials=content.filter(item=>!["announcement","assignment"].includes(item.type));
  const average=grades.length?Math.round(grades.reduce((total,grade)=>total+grade.score/grade.maxScore*100,0)/grades.length):null;
  const groups=useMemo<[string,Content[]][]>(()=>courses.map(course=>[course,materials.filter(item=>item.course===course)]),[courses,materials]);

  async function toggle(id:number) {
    if(!session)return;
    const done=!completed.has(id);
    const response=await fetch("/api/student/progress",{method:"PATCH",headers:{"content-type":"application/json",authorization:`Bearer ${session.access_token}`},body:JSON.stringify({contentId:id,completed:done})});
    if(!response.ok){const result=await response.json();setError(result.error??"Progress could not be saved.");return;}
    setProgress(items=>[...items.filter(item=>item.contentId!==id),{contentId:id,completed:done}]);
  }

  async function openFile(item:Content) {
    if(item.externalUrl)return window.open(item.externalUrl,"_blank","noopener");
    if(!session||!item.fileKey)return;
    const response=await fetch(`/api/files/${item.id}`,{headers:{authorization:`Bearer ${session.access_token}`}});
    if(!response.ok)return setError("Could not open this file.");
    const {url}=await response.json() as {url:string};
    window.open(url,"_blank","noopener");
  }

  async function enroll() {
    if(!session||!eligibility.canEnroll)return;
    setEnrolling(true);setError("");
    try {
      const response=await fetch("/api/student/enrollment",{method:"POST",headers:{authorization:`Bearer ${session.access_token}`}});
      const data=await response.json() as {error?:string};
      if(!response.ok){setError(data.error??"We could not complete your enrollment. Please contact admissions.");return;}
      await Promise.all([load(session),eligibility.refresh()]);
    } catch { setError("We could not complete your enrollment. Please try again."); }
    finally { setEnrolling(false); }
  }

  if(loading)return <main className="student-loading">Loading your learning portal...</main>;
  if(!session)return <main className="student-gate"><h1>Student portal</h1><p>Sign in with your verified student account to continue.</p><a className="button dark" href="/admission">Sign in</a></main>;
  if(!application&&!enrollment)return <main className="student-gate"><p className="section-label">Admission status</p><h1>{ADMISSIONS_OPEN?'No application submitted':'Applications are temporarily paused'}</h1><p>{ADMISSIONS_OPEN?'Complete the admission form before your enrollment can be reviewed.':'The institute is completing portal testing. Student learning access requires approved admission and an active enrolment.'}</p><a className="button dark" href="/admission">{ADMISSIONS_OPEN?'Apply now':'View admissions preview'}</a><a className="button outline" href="/portal">Choose another portal</a></main>;
  if(!enrollment&&application?.status==="amendment_requested")return <main className="student-gate"><p className="section-label">Amendment required</p><h1>Your application needs an update</h1><p>{application.amendmentNote||"The admissions team requested changes to your application."}</p><p><strong>Application number:</strong> {application.reference}</p><a className="button dark" href="/admission">Review application</a></main>;
  if(!enrollment&&eligibility.status==="rejected")return <main className="student-gate"><p className="section-label">Admission status</p><h1>Your application has not been approved.</h1><p>Contact the admissions office if you need more information about this decision.</p>{application&&<p><strong>Application number:</strong> {application.reference}</p>}<button className="button dark" onClick={()=>eligibility.refresh()}>Check status</button></main>;
  if(!enrollment&&eligibility.status==="approved")return <main className="student-gate"><p className="section-label">Application approved</p><h1>Complete your enrollment</h1><p>Your place in <strong>{application?.program}</strong> has been approved. Enroll to open your learning platform.</p>{error&&<p className="form-error">{error}</p>}<button className="button dark" onClick={enroll} disabled={eligibility.loading||enrolling}>{enrolling?"Enrolling...":"Enroll now"}</button></main>;
  if(!enrollment)return <main className="student-gate"><p className="section-label">Awaiting admin approval</p><h1>Your application is awaiting approval.</h1><p>Your application for <strong>{application?.program}</strong> has been received. Learning platform access will unlock after the administrator approves it.</p>{application&&<p><strong>Application number:</strong> {application.reference}</p>}<a className="button outline" href="/application-copy">Print application</a><button className="button dark" onClick={()=>Promise.all([load(),eligibility.refresh()])} disabled={eligibility.loading}>{eligibility.loading?"Checking...":"Check status"}</button></main>;

  return <main className="student-portal">
    <aside className="student-sidebar"><a className="brand" href="/"><span className="brand-mark">LAI</span><span>Student LMS<small>{enrollment.program}</small></span></a><nav>{[["overview","Overview"],["materials","Course materials"],["assignments","Assignments"],["grades","Grades"]].map(([value,label])=><button key={value} className={tab===value?"active":""} onClick={()=>setTab(value)}>{label}</button>)}</nav><div><small>{session.user.email}</small><button onClick={()=>supabase.auth.signOut()}>Sign out</button></div></aside>
    <section className="student-content"><header><div><p className="section-label">Enrolled - {enrollment.program}</p><h1>{tab[0].toUpperCase()+tab.slice(1)}</h1></div><a className="button outline" href="/application-copy">Print application</a><div className="student-progress"><strong>{percentage}%</strong><span>course progress</span></div></header>{error&&<p className="form-error">{error}</p>}
      {tab==="overview"&&<><div className="student-metrics"><article><small>Enrollment status</small><strong>Enrolled</strong></article><article><small>Materials completed</small><strong>{completed.size}/{trackable.length}</strong></article><article><small>Grade average</small><strong>{average===null?"-":`${average}%`}</strong></article></div><div className="student-columns"><div><h2>Announcements</h2>{announcements.length?announcements.map(item=><article className="announcement" key={item.id}><small>{new Date(item.createdAt).toLocaleDateString()}</small><h3>{item.title}</h3><p>{item.description}</p></article>):<p className="muted">No announcements yet.</p>}</div><div><h2>Upcoming assignments</h2>{assignments.length?assignments.slice(0,4).map(item=><button className="student-item" key={item.id} onClick={()=>openFile(item)}><span><b>{item.title}</b><small>{item.course}{item.dueDate?` - Due ${new Date(item.dueDate).toLocaleDateString()}`:""}</small></span><span>&#8594;</span></button>):<p className="muted">No assignments yet.</p>}</div></div></>}
      {tab==="materials"&&<div className="course-groups"><div className="materials-intro"><p className="section-label">Available to {enrollment.program}</p><h2>Course materials</h2><p>Notes, documents, audio lessons, videos and supporting resources published for your enrolled programme.</p></div>{groups.length?groups.map(([course,items])=><section key={course}><h2>{course}</h2>{!items.length&&<p className="muted">This course is included in your programme. Your instructor has not published materials yet.</p>}{items.map(item=><article key={item.id}><span className={`material-type type-${item.type}`}>{item.type}</span><div><h3>{item.title}</h3><p>{item.description}</p></div><button onClick={()=>openFile(item)} disabled={!item.fileKey&&!item.externalUrl}>Open</button><label><input type="checkbox" checked={completed.has(item.id)} onChange={()=>toggle(item.id)}/> Complete</label></article>)}</section>):<p className="muted">Course materials will appear here after your instructor publishes them.</p>}</div>}
      {tab==="assignments"&&<StudentAssignments assignments={assignments} submissions={submissions} token={session.access_token} onOpen={openFile} onSaved={()=>load(session)}/>}
      {tab==="grades"&&<div className="grades-table"><div><span>Course</span><span>Assessment</span><span>Score</span><span>Feedback</span></div>{grades.map(grade=><article key={grade.id}><span>{grade.course}</span><b>{grade.assessment}</b><strong>{grade.score}/{grade.maxScore} <small>{Math.round(grade.score/grade.maxScore*100)}%</small></strong><p>{grade.feedback||"-"}</p></article>)}{!grades.length&&<p className="muted">No grades have been published.</p>}</div>}
    </section>
  </main>;
}
