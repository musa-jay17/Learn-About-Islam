"use client";
import { useEffect, useState, useRef } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import { ADMISSIONS_OPEN } from "../../lib/admission-status";
import ApplicationAccess from '../components/ApplicationAccess';
import ApplicantForm from "../components/ApplicantForm";
import { collectAnswers, validateAnswers } from "../../lib/application-form.mjs";


export default function AdmissionPage() {
  const formRef=useRef<HTMLFormElement>(null);
  const [amendment,setAmendment]=useState<Record<string,unknown>|null>(null);
  const [session,setSession]=useState<Session|null>(null);
  const [loading,setLoading]=useState(true);
  const [mode,setMode]=useState<"register"|"signin">("register");
  const [authMessage,setAuthMessage]=useState("");
  const [authError,setAuthError]=useState("");
  const [submitting,setSubmitting]=useState(false);
  const [unlocked,setUnlocked]=useState(false);
  const [reference,setReference]=useState("");
  const [formError,setFormError]=useState("");

  useEffect(()=>{
    async function restore(next:Session|null){
      setSession(next);
      if(!next){setUnlocked(false);setAmendment(null);setReference("");setFormError("");setLoading(false);return;}
      const response=await fetch("/api/student",{headers:{authorization:`Bearer ${next.access_token}`}});
      if(response.ok){const record=await response.json();if(record.application?.status==="amendment_requested"){setAmendment(record.application);}else if(record.application||record.enrollment){window.location.replace("/student");return;}}
      const access=await fetch("/api/application-access",{headers:{authorization:`Bearer ${next.access_token}`}});if(access.ok)setUnlocked((await access.json()).unlocked===true);
      setLoading(false);
    }
    supabase.auth.getSession().then(({data})=>restore(data.session));
    const {data}=supabase.auth.onAuthStateChange((_event,next)=>restore(next));
    return()=>data.subscription.unsubscribe();
  },[]);


  async function authenticate(event:React.FormEvent<HTMLFormElement>){event.preventDefault();setAuthError("");setAuthMessage("");const data=new FormData(event.currentTarget);const email=String(data.get("email")??"");const password=String(data.get("password")??"");
    if(mode==="register"){const fullName=String(data.get("fullName")??"");const {error}=await supabase.auth.signUp({email,password,options:{data:{full_name:fullName},emailRedirectTo:`${window.location.origin}/admission`}});if(error)setAuthError(error.message);else setAuthMessage("Check your email and open the confirmation link. Then return here to sign in.");}
    else{const {error}=await supabase.auth.signInWithPassword({email,password});if(error)setAuthError(error.message);}
  }
  async function submitApplication(event:React.FormEvent<HTMLFormElement>){event.preventDefault();if(!session)return;setSubmitting(true);setFormError("");const form=new FormData(event.currentTarget);const validation=validateAnswers(collectAnswers(form));if(validation){setFormError(validation);setSubmitting(false);return;}try{const response=await fetch("/api/applications",{method:"POST",headers:{authorization:`Bearer ${session.access_token}`},body:form});const result=await response.json() as {reference?:string;error?:string};if(!response.ok||!result.reference)throw new Error(result.error??"Submission failed");setReference(result.reference);window.scrollTo({top:0,behavior:"smooth"});}catch(error){setFormError(error instanceof Error?error.message:"Submission failed.")}finally{setSubmitting(false)}}

  if(loading)return <main className="admission-page"><div className="auth-shell"><p>Loading your account...</p></div></main>;
  return <main className="admission-page"><header className="dashboard-header"><a className="brand" href="/"><span className="brand-mark">LAI</span><span>Learn About Islam Institute<small>Ma’had Ta’allum al-Islam</small></span></a>{session&&<div><span>{session.user.email}</span><button onClick={()=>supabase.auth.signOut()}>Sign out</button></div>}</header>
    {!session?<section className="auth-layout"><div className="auth-intro"><p className="section-label">Student account</p><h1>Student account</h1><p>New applications are temporarily paused during portal testing. The planned 2027 closing date is 27 February 2027. Applicants must be 17 or above. Form price: NLe 1,000 including books. <a href="/departments">View programmes and entry requirements</a>.</p><p>Pay the admissions office and receive a payment access code. Sign in with the email used for your payment to unlock the online or downloadable form.</p><p>Create an account with an email address you can access. We will send a confirmation link before you can complete the admission form.</p><ol><li><span>01</span>Create account</li><li><span>02</span>Confirm email</li><li><span>03</span>Complete application</li></ol></div><form className="auth-card" onSubmit={authenticate}><a href="/forgot-password">Forgot your password?</a><div className="auth-switch"><button type="button" className={mode==="register"?"active":""} onClick={()=>setMode("register")}>Create account</button><button type="button" className={mode==="signin"?"active":""} onClick={()=>setMode("signin")}>Sign in</button></div>{mode==="register"&&<label>Full name<input name="fullName" required autoComplete="name"/></label>}<label>Email address<input name="email" type="email" required autoComplete="email"/></label><label>Password<input name="password" type="password" minLength={8} required autoComplete={mode==="register"?"new-password":"current-password"}/></label>{authError&&<p className="form-error">{authError}</p>}{authMessage&&<p className="auth-message">{authMessage}</p>}<button className="button dark" type="submit">{mode==="register"?"Create account":"Sign in"}</button></form></section>:
    !ADMISSIONS_OPEN&&!amendment?<section className="student-gate"><p className="section-label">Admissions preview</p><h1>New applications are temporarily paused.</h1><p>The institute is checking the student and instructor portals before accepting applications. Your account and existing records are preserved.</p><ApplicationAccess token={session.access_token} onUnlocked={()=>setUnlocked(true)}/><a className="button dark" href="/portal">Open your portal</a></section>:
    !unlocked&&!amendment?<ApplicationAccess token={session.access_token} onUnlocked={()=>setUnlocked(true)}/>:
    reference?<section className="application-success"><span>&#10003;</span><p className="section-label">Awaiting admin approval</p><h1>Your application is under review.</h1><p>Your application number is <strong>{reference}</strong>. Keep this number for enquiries. Course access will unlock when the admissions team approves your application.</p><a className="button dark" href="/application-copy">Print completed application</a><a className="button outline" href="/student">View student portal</a></section>:
    <section className="standalone-apply"><ApplicationAccess token={session.access_token}/><div className="admission-heading"><p className="section-label">2027 academic admission</p><h1>Application form</h1><p>Applicants must be 17 or above. Applications close 27 February 2027. Classes begin March 2027 at UMASS School, Model New Road, Freetown. Form price: NLe 1,000 including books.</p><p>Signed in as <strong>{session.user.email}</strong>. Complete every required field accurately.</p></div><form className="admission-form" ref={formRef} onSubmit={submitApplication}>{amendment&&<p className="auth-message">Please update your application: {String(amendment.amendmentNote??"")}. Upload your passport photo again before resubmitting.</p>}
      <ApplicantForm key={String(amendment?.id||'new')} initial={(()=>{let detail={};try{detail=JSON.parse(String(amendment?.religiousResponses||'{}'))}catch{}return {...amendment,...detail}})()}/>{formError&&<p className="form-error">{formError}</p>}<button className="button dark" type="submit" disabled={submitting}>{submitting?"Submitting application...":"Submit application"}</button>
    </form></section>}
  </main>;
}
