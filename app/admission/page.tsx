"use client";

import { Text as UiText, LocalizedOption } from "../components/LanguageProvider";
import { useEffect, useState, useRef } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import { ADMISSIONS_OPEN } from "../../lib/admission-status";
import ApplicationAccess from '../components/ApplicationAccess';
import ApplicantForm from "../components/ApplicantForm";
import { collectAnswers, validateAnswers } from "../../lib/application-form.mjs";
export default function AdmissionPage() {
  const formRef = useRef<HTMLFormElement>(null);
  const [amendment, setAmendment] = useState<Record<string, unknown> | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"register" | "signin">("register");
  const [authMessage, setAuthMessage] = useState("");
  const [authError, setAuthError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [testAllowed,setTestAllowed]=useState(false);
  const [reference, setReference] = useState("");
  const [formError, setFormError] = useState("");
  useEffect(() => {
    async function restore(next: Session | null) {
      setSession(next);
      if (!next) {
        setUnlocked(false);setTestAllowed(false);
        setAmendment(null);
        setReference("");
        setFormError("");
        setLoading(false);
        return;
      }
      const response = await fetch("/api/student", {
        headers: {
          authorization: `Bearer ${next.access_token}`
        }
      });
      if (response.ok) {
        const record = await response.json();
        if (record.application?.status === "amendment_requested") {
          setAmendment(record.application);
        } else if (record.application || record.enrollment) {
          window.location.replace("/student");
          return;
        }
      }
      const access = await fetch("/api/application-access", {
        headers: {
          authorization: `Bearer ${next.access_token}`
        }
      });
      if (access.ok) {const permission=await access.json();setUnlocked(permission.unlocked===true);setTestAllowed(permission.testAllowed===true);} else {setTestAllowed(false);}
      setLoading(false);
    }
    supabase.auth.getSession().then(({
      data
    }) => restore(data.session));
    const {
      data
    } = supabase.auth.onAuthStateChange((_event, next) => restore(next));
    return () => data.subscription.unsubscribe();
  }, []);
  async function authenticate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");
    setAuthMessage("");
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "");
    const password = String(data.get("password") ?? "");
    if (mode === "register") {
      const fullName = String(data.get("fullName") ?? "");
      const {
        error
      } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName
          },
          emailRedirectTo: `${window.location.origin}/admission`
        }
      });
      if (error) setAuthError(error.message);else setAuthMessage("Check your email and open the confirmation link. Then return here to sign in.");
    } else {
      const {
        error
      } = await supabase.auth.signInWithPassword({
        email,
        password
      });
      if (error) setAuthError(error.message);
    }
  }
  async function submitApplication(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setFormError("");
    const form = new FormData(event.currentTarget);
    const validation = validateAnswers(collectAnswers(form));
    if (validation) {
      setFormError(validation);
      setSubmitting(false);
      return;
    }
    try {
      const response = await fetch("/api/applications", {
        method: "POST",
        headers: {
          authorization: `Bearer ${session.access_token}`
        },
        body: form
      });
      const result = (await response.json()) as {
        reference?: string;
        error?: string;
      };
      if (!response.ok || !result.reference) throw new Error(result.error ?? "Submission failed");
      setReference(result.reference);
      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }
  if (loading) return <main className="admission-page"><div className="auth-shell"><p><UiText>{"Loading your account..."}</UiText></p></div></main>;
  return <main className="admission-page"><header className="dashboard-header"><a className="brand" href="/"><span className="brand-mark"><UiText>{"LAI"}</UiText></span><span><UiText>{"Learn About Islam Institute"}</UiText><small><UiText>{"Ma’had Ta’allum al-Islam"}</UiText></small></span></a>{session && <div><span>{session.user.email}</span><button onClick={() => supabase.auth.signOut()}><UiText>{"Sign out"}</UiText></button></div>}</header>
    {!session ? <section className="auth-layout"><div className="auth-intro"><p className="section-label"><UiText>{"Student account"}</UiText></p><h1><UiText>{"Student account"}</UiText></h1><p><UiText>{"New applications are temporarily paused during portal testing. The planned 2027 closing date is 27 February 2027. Applicants must be 17 or above. Form price: NLe 1,000 including books. "}</UiText><a href="/departments"><UiText>{"View programmes and entry requirements"}</UiText></a>.</p><p><UiText>{"Pay the admissions office and receive a payment access code. Sign in with the email used for your payment to unlock the online application form."}</UiText></p><p><UiText>{"Create an account with an email address you can access. We will send a confirmation link before you can complete the admission form."}</UiText></p><ol><li><span>01</span><UiText>{"Create account"}</UiText></li><li><span>02</span><UiText>{"Confirm email"}</UiText></li><li><span>03</span><UiText>{"Complete application"}</UiText></li></ol></div><form className="auth-card" onSubmit={authenticate}><a href="/forgot-password"><UiText>{"Forgot your password?"}</UiText></a><div className="auth-switch"><button type="button" className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}><UiText>{"Create account"}</UiText></button><button type="button" className={mode === "signin" ? "active" : ""} onClick={() => setMode("signin")}><UiText>{"Sign in"}</UiText></button></div>{mode === "register" && <label><UiText>{"Full name"}</UiText><input name="fullName" required autoComplete="name" /></label>}<label><UiText>{"Email address"}</UiText><input name="email" type="email" required autoComplete="email" /></label><label><UiText>{"Password"}</UiText><input name="password" type="password" minLength={8} required autoComplete={mode === "register" ? "new-password" : "current-password"} /></label>{authError && <p className="form-error"><UiText>{authError}</UiText></p>}{authMessage && <p className="auth-message"><UiText>{authMessage}</UiText></p>}<button className="button dark" type="submit"><UiText>{mode === "register" ? "Create account" : "Sign in"}</UiText></button></form></section> : !ADMISSIONS_OPEN && !testAllowed && !amendment ? <section className="student-gate"><p className="section-label"><UiText>{"Admissions preview"}</UiText></p><h1><UiText>{"New applications are temporarily paused."}</UiText></h1><p><UiText>{"The institute is checking the student and instructor portals before accepting applications. Your account and existing records are preserved."}</UiText></p><ApplicationAccess token={session.access_token} onUnlocked={() => setUnlocked(true)} /><a className="button dark" href="/portal"><UiText>{"Open your portal"}</UiText></a></section> : !unlocked && !amendment ? <ApplicationAccess token={session.access_token} onUnlocked={() => setUnlocked(true)} /> : reference ? <section className="application-success"><span>&#10003;</span><p className="section-label"><UiText>{"Awaiting admin approval"}</UiText></p><h1><UiText>{"Your application is under review."}</UiText></h1><p><UiText>{"Your application number is "}</UiText><strong>{reference}</strong><UiText>{". Keep this number for enquiries. Course access will unlock when the admissions team approves your application."}</UiText></p><a className="button dark" href="/application-copy"><UiText>{"Print completed application"}</UiText></a><a className="button outline" href="/student"><UiText>{"View student portal"}</UiText></a></section> : <section className="standalone-apply"><ApplicationAccess token={session.access_token} /><div className="admission-heading"><p className="section-label"><UiText>{"2027 academic admission"}</UiText></p><h1><UiText>{"Application form"}</UiText></h1><p><UiText>{"Applicants must be 17 or above. Applications close 27 February 2027. Classes begin March 2027 at UMASS School, Model New Road, Freetown. Form price: NLe 1,000 including books."}</UiText></p><p><UiText>{"Signed in as "}</UiText><strong>{session.user.email}</strong><UiText>{". Complete every required field accurately."}</UiText></p></div><form className="admission-form" ref={formRef} onSubmit={submitApplication}>{amendment && <p className="auth-message"><UiText>{"Please update your application: "}</UiText>{String(amendment.amendmentNote ?? "")}<UiText>{". Upload your passport photo again before resubmitting."}</UiText></p>}
      <ApplicantForm key={String(amendment?.id || 'new')} initial={(() => {
          let detail = {};
          try {
            detail = JSON.parse(String(amendment?.religiousResponses || '{}'));
          } catch {}
          return {
            ...amendment,
            ...detail
          };
        })()} />{formError && <p className="form-error"><UiText>{formError}</UiText></p>}<button className="button dark" type="submit" disabled={submitting}><UiText>{submitting ? "Submitting application..." : "Submit application"}</UiText></button>
    </form></section>}
  </main>;
}
