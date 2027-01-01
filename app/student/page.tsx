"use client";
import {useDashboardPreview} from '../../lib/useDashboardPreview';

import { Text as UiText, LocalizedOption } from "../components/LanguageProvider";
import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import { ADMISSIONS_OPEN } from "../../lib/admission-status";
import StudentAssignments from "../components/StudentAssignments";
import { useEnrollmentEligibility } from "../../lib/useEnrollmentEligibility";
type Application = {
  id: number;
  reference: string;
  program: string;
  status: string;
  amendmentNote: string;
  createdAt: string;
};
type Enrollment = {
  id: number;
  program: string;
  email: string;
  status: string;
  enrolledAt: string;
};
type Content = {
  id: number;
  course: string;
  type: string;
  title: string;
  description: string;
  fileKey: string | null;
  externalUrl: string | null;
  dueDate: string | null;
  createdAt: string;
};
type Grade = {
  id: number;
  course: string;
  assessment: string;
  score: number;
  maxScore: number;
  feedback: string;
};
type Progress = {
  contentId: number;
  completed: boolean;
};
export default function StudentPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [application, setApplication] = useState<Application | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [content, setContent] = useState<Content[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [courses, setCourses] = useState<string[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [tab, setTab] = useState("overview");
  const [error, setError] = useState("");
  const [enrolling, setEnrolling] = useState(false);
  const eligibility = useEnrollmentEligibility(session);
  useDashboardPreview(session,'student');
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
      if (next) load(next);else setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  async function load(activeSession = session) {
    if (!activeSession) return;
    setLoading(true);
    const response = await fetch("/api/student", {
      headers: {
        authorization: `Bearer ${activeSession.access_token}`
      }
    });
    const data = await response.json();
    setLoading(false);
    if (!response.ok) return setError(data.error ?? "Could not load portal.");
    setApplication(data.application);
    setEnrollment(data.enrollment);
    setContent(data.content);
    setGrades(data.grades);
    setProgress(data.progress ?? []);
    setCourses(data.courses ?? []);
    setSubmissions(data.submissions ?? []);
  }
  const completed = new Set(progress.filter(item => item.completed).map(item => item.contentId));
  const trackable = content.filter(item => item.type !== "announcement");
  const percentage = trackable.length ? Math.round(completed.size / trackable.length * 100) : 0;
  const announcements = content.filter(item => item.type === "announcement");
  const assignments = content.filter(item => item.type === "assignment");
  const materials = content.filter(item => !["announcement", "assignment"].includes(item.type));
  const average = grades.length ? Math.round(grades.reduce((total, grade) => total + grade.score / grade.maxScore * 100, 0) / grades.length) : null;
  const groups = useMemo<[string, Content[]][]>(() => courses.map(course => [course, materials.filter(item => item.course === course)]), [courses, materials]);
  async function toggle(id: number) {
    if (!session) return;
    const done = !completed.has(id);
    const response = await fetch("/api/student/progress", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${session.access_token}`
      },
      body: JSON.stringify({
        contentId: id,
        completed: done
      })
    });
    if (!response.ok) {
      const result = await response.json();
      setError(result.error ?? "Progress could not be saved.");
      return;
    }
    setProgress(items => [...items.filter(item => item.contentId !== id), {
      contentId: id,
      completed: done
    }]);
  }
  async function openFile(item: Content) {
    if (item.externalUrl) return window.open(item.externalUrl, "_blank", "noopener");
    if (!session || !item.fileKey) return;
    const response = await fetch(`/api/files/${item.id}`, {
      headers: {
        authorization: `Bearer ${session.access_token}`
      }
    });
    if (!response.ok) return setError("Could not open this file.");
    const {
      url
    } = (await response.json()) as {
      url: string;
    };
    window.open(url, "_blank", "noopener");
  }
  async function enroll() {
    if (!session || !eligibility.canEnroll) return;
    setEnrolling(true);
    setError("");
    try {
      const response = await fetch("/api/student/enrollment", {
        method: "POST",
        headers: {
          authorization: `Bearer ${session.access_token}`
        }
      });
      const data = (await response.json()) as {
        error?: string;
      };
      if (!response.ok) {
        setError(data.error ?? "We could not complete your enrollment. Please contact admissions.");
        return;
      }
      await Promise.all([load(session), eligibility.refresh()]);
    } catch {
      setError("We could not complete your enrollment. Please try again.");
    } finally {
      setEnrolling(false);
    }
  }
  if (loading) return <main className="student-loading"><UiText>{"Loading your learning portal..."}</UiText></main>;
  if (!session) return <main className="student-gate"><h1><UiText>{"Student portal"}</UiText></h1><p><UiText>{"Sign in with your verified student account to continue."}</UiText></p><a className="button dark" href="/admission"><UiText>{"Sign in"}</UiText></a></main>;
  if (!application && !enrollment) return <main className="student-gate"><p className="section-label"><UiText>{"Admission status"}</UiText></p><h1><UiText>{ADMISSIONS_OPEN ? 'No application submitted' : 'Applications are temporarily paused'}</UiText></h1><p><UiText>{ADMISSIONS_OPEN ? 'Complete the admission form before your enrollment can be reviewed.' : 'The institute is completing portal testing. Student learning access requires approved admission and an active enrolment.'}</UiText></p><a className="button dark" href="/admission"><UiText>{ADMISSIONS_OPEN ? 'Apply now' : 'View admissions preview'}</UiText></a><a className="button outline" href="/portal"><UiText>{"Choose another portal"}</UiText></a></main>;
  if (!enrollment && application?.status === "amendment_requested") return <main className="student-gate"><p className="section-label"><UiText>{"Amendment required"}</UiText></p><h1><UiText>{"Your application needs an update"}</UiText></h1><p>{application.amendmentNote || "The admissions team requested changes to your application."}</p><p><strong><UiText>{"Application number:"}</UiText></strong> {application.reference}</p><a className="button dark" href="/admission"><UiText>{"Review application"}</UiText></a></main>;
  if (!enrollment && eligibility.status === "rejected") return <main className="student-gate"><p className="section-label"><UiText>{"Admission status"}</UiText></p><h1><UiText>{"Your application has not been approved."}</UiText></h1><p><UiText>{"Contact the admissions office if you need more information about this decision."}</UiText></p>{application && <p><strong><UiText>{"Application number:"}</UiText></strong> {application.reference}</p>}<button className="button dark" onClick={() => eligibility.refresh()}><UiText>{"Check status"}</UiText></button></main>;
  if (!enrollment && eligibility.status === "approved") return <main className="student-gate"><p className="section-label"><UiText>{"Application approved"}</UiText></p><h1><UiText>{"Complete your enrollment"}</UiText></h1><p><UiText>{"Your place in "}</UiText><strong>{application?.program}</strong><UiText>{" has been approved. Enroll to open your learning platform."}</UiText></p>{error && <p className="form-error"><UiText>{error}</UiText></p>}<button className="button dark" onClick={enroll} disabled={eligibility.loading || enrolling}><UiText>{enrolling ? "Enrolling..." : "Enroll now"}</UiText></button></main>;
  if (!enrollment) return <main className="student-gate"><p className="section-label"><UiText>{"Awaiting admin approval"}</UiText></p><h1><UiText>{"Your application is awaiting approval."}</UiText></h1><p><UiText>{"Your application for "}</UiText><strong>{application?.program}</strong><UiText>{" has been received. Learning platform access will unlock after the administrator approves it."}</UiText></p>{application && <p><strong><UiText>{"Application number:"}</UiText></strong> {application.reference}</p>}<a className="button outline" href="/application-copy"><UiText>{"Print application"}</UiText></a><button className="button dark" onClick={() => Promise.all([load(), eligibility.refresh()])} disabled={eligibility.loading}><UiText>{eligibility.loading ? "Checking..." : "Check status"}</UiText></button></main>;
  return <main className="student-portal">
    <aside className="student-sidebar"><a className="brand" href="/"><span className="brand-mark"><UiText>{"LAI"}</UiText></span><span><UiText>{"Student LMS"}</UiText><small><UiText>{enrollment.program}</UiText></small></span></a><nav>{[["overview", "Overview"], ["materials", "Course materials"], ["assignments", "Assignments"], ["grades", "Grades"]].map(([value, label]) => <button key={value} className={tab === value ? "active" : ""} onClick={() => setTab(value)}><UiText>{label}</UiText></button>)}</nav><div><small>{session.user.email}</small><button onClick={() => supabase.auth.signOut()}><UiText>{"Sign out"}</UiText></button></div></aside>
    <section className="student-content"><header><div><p className="section-label"><UiText>{"Enrolled - "}</UiText><UiText>{enrollment.program}</UiText></p><h1><UiText>{tab === "overview" ? "Overview" : tab === "materials" ? "Course materials" : tab === "assignments" ? "Assignments" : "Grades"}</UiText></h1></div><a className="button outline" href="/application-copy"><UiText>{"Print application"}</UiText></a><div className="student-progress"><strong>{percentage}%</strong><span><UiText>{"course progress"}</UiText></span></div></header>{error && <p className="form-error"><UiText>{error}</UiText></p>}
      {tab === "overview" && <><div className="student-metrics"><article><small><UiText>{"Enrollment status"}</UiText></small><strong><UiText>{"Enrolled"}</UiText></strong></article><article><small><UiText>{"Materials completed"}</UiText></small><strong>{completed.size}/{trackable.length}</strong></article><article><small><UiText>{"Grade average"}</UiText></small><strong><UiText>{average === null ? "-" : `${average}%`}</UiText></strong></article></div><div className="student-columns"><div><h2><UiText>{"Announcements"}</UiText></h2>{announcements.length ? announcements.map(item => <article className="announcement" key={item.id}><small>{new Date(item.createdAt).toLocaleDateString()}</small><h3>{item.title}</h3><p>{item.description}</p></article>) : <p className="muted"><UiText>{"No announcements yet."}</UiText></p>}</div><div><h2><UiText>{"Upcoming assignments"}</UiText></h2>{assignments.length ? assignments.slice(0, 4).map(item => <button className="student-item" key={item.id} onClick={() => openFile(item)}><span><b>{item.title}</b><small><UiText>{item.course}</UiText><UiText>{item.dueDate ? ` - Due ${new Date(item.dueDate).toLocaleDateString()}` : ""}</UiText></small></span><span>&#8594;</span></button>) : <p className="muted"><UiText>{"No assignments yet."}</UiText></p>}</div></div></>}
      {tab === "materials" && <div className="course-groups"><div className="materials-intro"><p className="section-label"><UiText>{"Available to "}</UiText><UiText>{enrollment.program}</UiText></p><h2><UiText>{"Course materials"}</UiText></h2><p><UiText>{"Notes, documents, audio lessons, videos and supporting resources published for your enrolled programme."}</UiText></p></div>{groups.length ? groups.map(([course, items]) => <section key={course}><h2><UiText>{course}</UiText></h2>{!items.length && <p className="muted"><UiText>{"This course is included in your programme. Your instructor has not published materials yet."}</UiText></p>}{items.map(item => <article key={item.id}><span className={`material-type type-${item.type}`}><UiText>{item.type}</UiText></span><div><h3>{item.title}</h3><p>{item.description}</p></div><button onClick={() => openFile(item)} disabled={!item.fileKey && !item.externalUrl}><UiText>{"Open"}</UiText></button><label><input type="checkbox" checked={completed.has(item.id)} onChange={() => toggle(item.id)} /><UiText>{" Complete"}</UiText></label></article>)}</section>) : <p className="muted"><UiText>{"Course materials will appear here after your instructor publishes them."}</UiText></p>}</div>}
      {tab === "assignments" && <StudentAssignments assignments={assignments} submissions={submissions} token={session.access_token} onOpen={openFile} onSaved={() => load(session)} />}
      {tab === "grades" && <div className="grades-table"><div><span><UiText>{"Course"}</UiText></span><span><UiText>{"Assessment"}</UiText></span><span><UiText>{"Score"}</UiText></span><span><UiText>{"Feedback"}</UiText></span></div>{grades.map(grade => <article key={grade.id}><span><UiText>{grade.course}</UiText></span><b>{grade.assessment}</b><strong>{grade.score}/{grade.maxScore} <small>{Math.round(grade.score / grade.maxScore * 100)}%</small></strong><p>{grade.feedback || "-"}</p></article>)}{!grades.length && <p className="muted"><UiText>{"No grades have been published."}</UiText></p>}</div>}
    </section>
  </main>;
}
