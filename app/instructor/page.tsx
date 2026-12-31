"use client";
import {useDashboardPreview} from '../../lib/useDashboardPreview';

import { Text as UiText, LocalizedOption } from "../components/LanguageProvider";
import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import SubmissionReview from "../components/SubmissionReview";
import { programs as catalog } from "../../lib/programs";
type Student = {
  id: number;
  email: string;
  program: string;
  enrolledAt: string;
};
type Item = {
  id: number;
  program: string;
  course: string;
  type: string;
  title: string;
  createdAt: string;
};
type Instructor = {
  fullName: string;
  email: string;
};
export default function InstructorPage() {
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [session, setSession] = useState<Session | null>(null),
    [loading, setLoading] = useState(true),
    [authorized, setAuthorized] = useState<boolean | null>(null),
    [profile, setProfile] = useState<Instructor | null>(null),
    [assigned, setAssigned] = useState<string[]>([]),
    [students, setStudents] = useState<Student[]>([]),
    [items, setItems] = useState<Item[]>([]),
    [tab, setTab] = useState("overview"),
    [program, setProgram] = useState(""),
    [studentEmail, setStudentEmail] = useState(""),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  useDashboardPreview(session,'instructor');
  useEffect(() => {
    supabase.auth.getSession().then(({
      data
    }) => {
      setSession(data.session);
      if (data.session) load(data.session);else setLoading(false);
    });
    const {
      data
    } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (next) load(next);else {
        setLoading(false);
        setAuthorized(null);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);
  async function load(active = session) {
    if (!active) return;
    setLoading(true);
    const response = await fetch("/api/instructor", {
        headers: {
          authorization: `Bearer ${active.access_token}`
        }
      }),
      data = await response.json();
    setLoading(false);
    if (!response.ok) {
      setAuthorized(false);
      return setError(data.error ?? "Instructor access could not be verified.");
    }
    setAuthorized(true);
    setProfile(data.instructor);
    setAssigned(data.programs);
    setProgram(value => value || data.programs[0] || "");
    setStudents(data.students);
    setItems(data.content);
    setSubmissions(data.submissions ?? []);
  }
  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget),
      email = String(form.get("email") ?? ""),
      password = String(form.get("password") ?? "");
    const {
      error
    } = await supabase.auth.signInWithPassword({
      email,
      password
    });
    if (error) setError(error.message);
  }
  async function register(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget),
      email = String(form.get("email") ?? ""),
      password = String(form.get("password") ?? ""),
      fullName = String(form.get("fullName") ?? "");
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
    if (error) setError(error.message);else setMessage("Check your email to confirm the account, then return here to sign in.");
  }
  async function publish(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setError("");
    const form = event.currentTarget,
      response = await fetch("/api/instructor/content", {
        method: "POST",
        headers: {
          authorization: `Bearer ${session.access_token}`
        },
        body: new FormData(form)
      }),
      data = await response.json();
    if (!response.ok) return setError(data.error);
    setMessage("Published to enrolled students.");
    form.reset();
    await load();
  }
  async function grade(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setError("");
    const form = event.currentTarget,
      values = Object.fromEntries(new FormData(form).entries()),
      response = await fetch("/api/instructor/grades", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          ...values,
          score: Number(values.score),
          maxScore: Number(values.maxScore)
        })
      }),
      data = await response.json();
    if (!response.ok) return setError(data.error);
    setMessage("Grade published to the student portal.");
    form.reset();
    setStudentEmail("");
    await load();
  }
  const courses = catalog.find(item => item.title === program)?.courses ?? [];
  const selectedStudent = students.find(item => item.email === studentEmail);
  const gradeCourses = catalog.find(item => item.title === selectedStudent?.program)?.courses ?? [];
  const byProgram = useMemo(() => assigned.map(name => ({
    name,
    count: students.filter(student => student.program === name).length
  })), [assigned, students]);
  if (loading) return <main className="student-loading"><UiText>{"Loading instructor workspace..."}</UiText></main>;
  if (!session) return <main className="instructor-auth"><a className="brand" href="/"><span className="brand-mark"><UiText>{"LAI"}</UiText></span><span><UiText>{"Learn About Islam Institute"}</UiText><small><UiText>{"Ma’had Ta’allum al-Islam"}</UiText></small></span></a><div><form onSubmit={login}><p className="section-label"><UiText>{"Returning instructor"}</UiText></p><h1><UiText>{"Sign in"}</UiText></h1><a href="/forgot-password"><UiText>{"Forgot your password?"}</UiText></a><label><UiText>{"Email"}</UiText><input name="email" type="email" required /></label><label><UiText>{"Password"}</UiText><input name="password" type="password" required /></label><button className="button dark"><UiText>{"Sign in"}</UiText></button></form><form onSubmit={register}><p className="section-label"><UiText>{"First-time access"}</UiText></p><h2><UiText>{"Create account"}</UiText></h2><label><UiText>{"Full name"}</UiText><input name="fullName" required /></label><label><UiText>{"Authorized email"}</UiText><input name="email" type="email" required /></label><label><UiText>{"Password"}</UiText><input name="password" type="password" minLength={8} required /></label><button className="button outline"><UiText>{"Create instructor account"}</UiText></button></form></div>{error && <p className="form-error"><UiText>{error}</UiText></p>}{message && <p className="auth-message"><UiText>{message}</UiText></p>}</main>;
  if (authorized === false) return <main className="student-gate"><p className="section-label"><UiText>{"Access pending"}</UiText></p><h1><UiText>{"Instructor authorization required"}</UiText></h1><p><UiText>{"Ask the administrator to authorize "}</UiText><strong>{session.user.email}</strong><UiText>{" and assign your programmes."}</UiText></p><button className="button dark" onClick={() => supabase.auth.signOut()}><UiText>{"Sign out"}</UiText></button></main>;
  return <main className="instructor-dashboard"><aside className="instructor-sidebar"><a className="brand" href="/"><span className="brand-mark"><UiText>{"LAI"}</UiText></span><span><UiText>{"Instructor"}</UiText><small>{profile?.fullName}</small></span></a><nav>{[["overview", "Overview"], ["students", "Students"], ["materials", "Publish materials"], ["submissions", "Submissions"], ["grades", "Enter grades"]].map(([value, label]) => <button className={tab === value ? "active" : ""} key={value} onClick={() => {
          setTab(value);
          setMessage("");
          setError("");
        }}><UiText>{label}</UiText></button>)}</nav><div><small>{session.user.email}</small><button onClick={() => supabase.auth.signOut()}><UiText>{"Sign out"}</UiText></button></div></aside><section className="instructor-content"><header><div><p className="section-label"><UiText>{"Instructor workspace"}</UiText></p><h1><UiText>{tab === "overview" ? "Teaching overview" : tab === "students" ? "Enrolled students" : tab === "materials" ? "Course materials" : tab === "submissions" ? "Student submissions" : "Student grades"}</UiText></h1></div><span>{assigned.join(" · ")}</span></header>{error && <p className="form-error"><UiText>{error}</UiText></p>}{message && <p className="auth-message"><UiText>{message}</UiText></p>}
    {tab === "overview" && <><div className="instructor-metrics"><article><small><UiText>{"Assigned programmes"}</UiText></small><strong>{assigned.length}</strong></article><article><small><UiText>{"Active students"}</UiText></small><strong>{students.length}</strong></article><article><small><UiText>{"Published items"}</UiText></small><strong>{items.length}</strong></article></div><div className="programme-roster">{byProgram.map(item => <article key={item.name}><span>{item.name}</span><strong>{item.count}</strong><small><UiText>{"students"}</UiText></small></article>)}</div></>}
    {tab === "students" && <div className="instructor-table"><div><span><UiText>{"Student email"}</UiText></span><span><UiText>{"Programme"}</UiText></span><span><UiText>{"Enrolled"}</UiText></span></div>{students.map(student => <article key={student.id}><b>{student.email}</b><span><UiText>{student.program}</UiText></span><span>{new Date(student.enrolledAt).toLocaleDateString()}</span></article>)}{!students.length && <p className="muted"><UiText>{"No enrolled students in your assigned programmes."}</UiText></p>}</div>}
    {tab === "materials" && <form className="instructor-form" onSubmit={publish}><h2><UiText>{"Publish to a programme"}</UiText></h2><div className="form-grid two"><label><UiText>{"Programme"}</UiText><select name="program" value={program} onChange={event => setProgram(event.target.value)}>{assigned.map(item => <LocalizedOption key={item}>{item}</LocalizedOption>)}</select></label><label><UiText>{"Course"}</UiText><select name="course" required>{courses.map(item => <LocalizedOption key={item}>{item}</LocalizedOption>)}</select></label></div><label><UiText>{"Type"}</UiText><select name="type" defaultValue="material"><LocalizedOption value="material">Course material</LocalizedOption><LocalizedOption value="note">Lecture note</LocalizedOption><LocalizedOption value="assignment">Assignment</LocalizedOption><LocalizedOption value="announcement">Announcement</LocalizedOption><LocalizedOption value="video">Video lesson</LocalizedOption><LocalizedOption value="audio">Audio lesson</LocalizedOption></select></label><label><UiText>{"Title"}</UiText><input name="title" required /></label><label><UiText>{"Description"}</UiText><textarea name="description" rows={4} /></label><label><UiText>{"Upload file"}</UiText><input name="file" type="file" /><small><UiText>{"Maximum 50 MB."}</UiText></small></label><label><UiText>{"External resource URL"}</UiText><input name="externalUrl" type="url" placeholder="https://" /></label><label><UiText>{"Due date"}</UiText><input name="dueDate" type="datetime-local" /></label><button className="button dark"><UiText>{"Publish to students"}</UiText></button></form>}
    {tab === "submissions" && <SubmissionReview submissions={submissions} token={session.access_token} />}
    {tab === "grades" && <form className="instructor-form" onSubmit={grade}><h2><UiText>{"Publish a result"}</UiText></h2><label><UiText>{"Student"}</UiText><select name="email" required value={studentEmail} onChange={event => setStudentEmail(event.target.value)}><LocalizedOption value="">Select student</LocalizedOption>{students.map(item => <LocalizedOption key={item.id} value={item.email}>{item.email} - {item.program}</LocalizedOption>)}</select></label><label><UiText>{"Course"}</UiText><select name="course" required><LocalizedOption value="">Select course</LocalizedOption>{gradeCourses.map(item => <LocalizedOption key={item}>{item}</LocalizedOption>)}</select></label><label><UiText>{"Assessment"}</UiText><input name="assessment" required placeholder="Quiz, assignment or examination" /></label><div className="form-grid two"><label><UiText>{"Score"}</UiText><input name="score" type="number" min="0" required /></label><label><UiText>{"Maximum score"}</UiText><input name="maxScore" type="number" min="1" required /></label></div><label><UiText>{"Feedback"}</UiText><textarea name="feedback" rows={4} /></label><button className="button dark"><UiText>{"Publish grade"}</UiText></button></form>}
  </section></main>;
}
