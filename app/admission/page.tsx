"use client";
import { useEffect, useState, useRef } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import { programs } from "../../lib/programs";

export default function AdmissionPage() {
  const formRef=useRef<HTMLFormElement>(null);
  const [amendment,setAmendment]=useState<Record<string,unknown>|null>(null);
  const [session,setSession]=useState<Session|null>(null);
  const [loading,setLoading]=useState(true);
  const [mode,setMode]=useState<"register"|"signin">("register");
  const [authMessage,setAuthMessage]=useState("");
  const [authError,setAuthError]=useState("");
  const [submitting,setSubmitting]=useState(false);
  const [reference,setReference]=useState("");
  const [formError,setFormError]=useState("");

  useEffect(()=>{
    async function restore(next:Session|null){
      setSession(next);
      if(!next){setAmendment(null);setReference("");setFormError("");setLoading(false);return;}
      const response=await fetch("/api/student",{headers:{authorization:`Bearer ${next.access_token}`}});
      if(response.ok){const record=await response.json();if(record.application?.status==="amendment_requested"){setAmendment(record.application);}else if(record.application||record.enrollment){window.location.replace("/student");return;}}
      setLoading(false);
    }
    supabase.auth.getSession().then(({data})=>restore(data.session));
    const {data}=supabase.auth.onAuthStateChange((_event,next)=>restore(next));
    return()=>data.subscription.unsubscribe();
  },[]);

  useEffect(()=>{
    if(!amendment||!formRef.current)return;
    let responses:Record<string,unknown>={};try{responses=JSON.parse(String(amendment.religiousResponses??"{}"));}catch{}
    for(const [key,value] of Object.entries({...amendment,...responses})){
      const field=formRef.current.elements.namedItem(key);
      if((field instanceof HTMLInputElement&&field.type!=="file"&&field.type!=="checkbox")||field instanceof HTMLSelectElement||field instanceof HTMLTextAreaElement)field.value=String(value??"");
    }
  },[amendment,loading]);
  async function authenticate(event:React.FormEvent<HTMLFormElement>){event.preventDefault();setAuthError("");setAuthMessage("");const data=new FormData(event.currentTarget);const email=String(data.get("email")??"");const password=String(data.get("password")??"");
    if(mode==="register"){const fullName=String(data.get("fullName")??"");const {error}=await supabase.auth.signUp({email,password,options:{data:{full_name:fullName},emailRedirectTo:`${window.location.origin}/admission`}});if(error)setAuthError(error.message);else setAuthMessage("Check your email and open the confirmation link. Then return here to sign in.");}
    else{const {error}=await supabase.auth.signInWithPassword({email,password});if(error)setAuthError(error.message);}
  }
  async function submitApplication(event:React.FormEvent<HTMLFormElement>){event.preventDefault();if(!session)return;setSubmitting(true);setFormError("");const form=new FormData(event.currentTarget);try{const response=await fetch("/api/applications",{method:"POST",headers:{authorization:`Bearer ${session.access_token}`},body:form});const result=await response.json() as {reference?:string;error?:string};if(!response.ok||!result.reference)throw new Error(result.error??"Submission failed");setReference(result.reference);window.scrollTo({top:0,behavior:"smooth"});}catch(error){setFormError(error instanceof Error?error.message:"Submission failed.")}finally{setSubmitting(false)}}

  if(loading)return <main className="admission-page"><div className="auth-shell"><p>Loading your account...</p></div></main>;
  return <main className="admission-page"><header className="dashboard-header"><a className="brand" href="/"><span className="brand-mark">LAI</span><span>Learn About Islam<small>Online admission</small></span></a>{session&&<div><span>{session.user.email}</span><button onClick={()=>supabase.auth.signOut()}>Sign out</button></div>}</header>
    {!session?<section className="auth-layout"><div className="auth-intro"><p className="section-label">Student account</p><h1>Begin your application</h1><p>Create an account with an email address you can access. We will send a confirmation link before you can complete the admission form.</p><ol><li><span>01</span>Create account</li><li><span>02</span>Confirm email</li><li><span>03</span>Complete application</li></ol></div><form className="auth-card" onSubmit={authenticate}><a href="/forgot-password">Forgot your password?</a><div className="auth-switch"><button type="button" className={mode==="register"?"active":""} onClick={()=>setMode("register")}>Create account</button><button type="button" className={mode==="signin"?"active":""} onClick={()=>setMode("signin")}>Sign in</button></div>{mode==="register"&&<label>Full name<input name="fullName" required autoComplete="name"/></label>}<label>Email address<input name="email" type="email" required autoComplete="email"/></label><label>Password<input name="password" type="password" minLength={8} required autoComplete={mode==="register"?"new-password":"current-password"}/></label>{authError&&<p className="form-error">{authError}</p>}{authMessage&&<p className="auth-message">{authMessage}</p>}<button className="button dark" type="submit">{mode==="register"?"Create account":"Sign in"}</button></form></section>:
    reference?<section className="application-success"><span>&#10003;</span><p className="section-label">Awaiting admin approval</p><h1>Your application is under review.</h1><p>Your reference is <strong>{reference}</strong>. Course access will unlock when the admissions team approves your application.</p><a className="button dark" href="/student">View student portal</a></section>:
    <section className="standalone-apply"><div className="admission-heading"><p className="section-label">2026 academic admission</p><h1>Application form</h1><p>Signed in as <strong>{session.user.email}</strong>. Complete every required field accurately.</p></div><form className="admission-form" ref={formRef} onSubmit={submitApplication}>{amendment&&<p className="auth-message">Please update your application: {String(amendment.amendmentNote??"")}. Upload your passport photo again before resubmitting.</p>}
      <fieldset><legend>Personal information</legend><div className="form-grid three"><label>First name<input name="firstName" required/></label><label>Other name(s)<input name="otherNames"/></label><label>Surname<input name="surname" required/></label></div><div className="form-grid two"><label>Mother's name<input name="motherName"/></label><label>Father's name<input name="fatherName"/></label></div><div className="form-grid three"><label>Nationality<input name="nationality" required/></label><label>Gender<select name="gender" required defaultValue=""><option value="" disabled>Select</option><option>Male</option><option>Female</option></select></label><label>Marital status<select name="maritalStatus" required defaultValue=""><option value="" disabled>Select</option><option>Single</option><option>Married</option><option>Other</option></select></label></div><div className="form-grid two"><label>Occupation<input name="occupation"/></label><label>Age<input name="age" type="number" min="10" max="100" required/></label></div><label>Contact number(s)<input name="contact" required placeholder="+232"/></label><label>Contact address<input name="address" required/></label><label>Passport photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required/><small>JPG, PNG or WebP. Maximum 5 MB.</small></label></fieldset>
      <fieldset><legend>Programme</legend><label>Entry level<select name="program" defaultValue="" required><option value="" disabled>Select a level</option>{programs.map(c=><option key={c.title}>{c.title}</option>)}</select></label></fieldset>
      <fieldset><legend>Educational information</legend><div className="form-grid two"><div><label>Level of Islamic education<select name="islamicEducationLevel" required defaultValue=""><option value="" disabled>Select</option><option>Weak</option><option>Average</option><option>Better</option><option>Very strong</option></select></label><label>Islamic school type<select name="islamicSchoolType" required defaultValue=""><option value="" disabled>Select</option><option>Institution</option><option>Masjid school</option><option>Karanteh</option><option>Self</option></select></label><label>Islamic school attended<input name="islamicSchoolName"/></label></div><div><label>Level of English education<select name="englishEducationLevel" required defaultValue=""><option value="" disabled>Select</option><option>University/College</option><option>Secondary</option><option>Primary</option><option>None</option></select></label><label>College or school attended<input name="englishSchoolName"/></label></div></div></fieldset>
      <fieldset><legend>Religious enquiry</legend><div className="form-grid two"><div><h4>For male applicants</h4>{[["beard","Do you lengthen your beard?"],["trousers","Do you wear trousers above the ankle?"],["hairstyle","Does your hairstyle conform to Islam?"]].map(([name,label])=><label key={name}>{label}<select name={name}><option value="">Not applicable</option><option>Yes</option><option>No</option></select></label>)}</div><div><h4>For female applicants</h4>{[["hijab","Are you a Hijabi?"],["niqab","Are you a Niqabi?"],["wig","Do you wear an artificial-hair wig?"]].map(([name,label])=><label key={name}>{label}<select name={name}><option value="">Not applicable</option><option>Yes</option><option>No</option></select></label>)}</div></div><div className="form-grid two"><label>Do you observe five daily prayers?<select name="dailyPrayers" required defaultValue=""><option value="" disabled>Select</option><option>Yes</option><option>No</option></select></label><label>Do you observe Sunnah fasting?<select name="sunnahFasting" required defaultValue=""><option value="" disabled>Select</option><option>Yes</option><option>No</option></select></label></div></fieldset>
      <fieldset><legend>Declaration</legend><label>Additional note<textarea name="message" rows={3}/></label><label className="declaration"><input name="declaration" type="checkbox" value="yes" required/> I confirm that this information is correct and I will abide by the rules and regulations of Learn About Islam Institution.</label></fieldset>{formError&&<p className="form-error">{formError}</p>}<button className="button dark" type="submit" disabled={submitting}>{submitting?"Submitting application...":"Submit application"}</button>
    </form></section>}
  </main>;
}
