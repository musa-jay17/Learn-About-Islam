'use client';

import { Text as UiText, LocalizedOption } from "../../components/LanguageProvider";
import AdminWorkspaceNav from '../../components/AdminWorkspaceNav';
import { useAdminAccess } from "../../../lib/useAdminAccess";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase";
import { programs } from "../../../lib/programs";
type Item = {
  id: number;
  program: string;
  course: string;
  type: string;
  title: string;
  fileName: string | null;
  externalUrl: string | null;
  createdAt: string;
};
export default function AdminContent() {
  const [session, setSession] = useState<Session | null>(null),
    [items, setItems] = useState<Item[]>([]),
    [program, setProgram] = useState("Foundation"),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const adminAccess = useAdminAccess(session);
  useEffect(() => {
    supabase.auth.getSession().then(({
      data
    }) => {
      setSession(data.session);
      if (data.session) load(data.session);
    });
  }, []);
  async function load(active = session) {
    if (!active) return;
    const response = await fetch("/api/admin/content", {
      headers: {
        authorization: `Bearer ${active.access_token}`
      }
    });
    const data = await response.json();
    if (response.ok) setItems(data.content);else setError(data.error);
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setBusy(true);
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const response = await fetch("/api/admin/content", {
      method: "POST",
      headers: {
        authorization: `Bearer ${session.access_token}`
      },
      body: new FormData(form)
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) return setError(data.error ?? "Upload failed");
    setMessage(`Published to ${program} students.`);
    form.reset();
    setProgram("Foundation");
    await load();
  }
  if (adminAccess.loading) return <main className="student-loading"><UiText>{"Checking administration access..."}</UiText></main>;
  if (!session || !adminAccess.isAdmin) return <main className="student-gate"><h1><UiText>{"Admin sign-in required"}</UiText></h1><a className="button dark" href="/admin"><UiText>{"Go to admin login"}</UiText></a></main>;
  const courses = programs.find(item => item.title === program)?.courses ?? [];
  return <main className="admin-workspace"><AdminWorkspaceNav active="/admin/content" /><header><a href="/admin"><UiText>{"← Applications"}</UiText></a><div><p className="section-label"><UiText>{"LMS administration"}</UiText></p><h1><UiText>{"Course materials"}</UiText></h1></div><a href="/admin/grades"><UiText>{"Grades →"}</UiText></a></header><div className="workspace-grid">
    <form onSubmit={submit}><h2><UiText>{"Add course material"}</UiText></h2><p className="workspace-help"><UiText>{"Choose the programme first. Only enrolled students in that programme will receive this material."}</UiText></p><div className="form-grid two"><label><UiText>{"Programme"}</UiText><select name="program" value={program} onChange={event => setProgram(event.target.value)}>{programs.map(item => <LocalizedOption key={item.title}>{item.title}</LocalizedOption>)}</select></label><label><UiText>{"Course"}</UiText><select name="course" required>{courses.map(course => <LocalizedOption key={course}>{course}</LocalizedOption>)}</select></label></div><label><UiText>{"Material type"}</UiText><select name="type" required defaultValue="material"><LocalizedOption value="material">Course material</LocalizedOption><LocalizedOption value="note">Lecture note</LocalizedOption><LocalizedOption value="video">Video lesson</LocalizedOption><LocalizedOption value="audio">Audio lesson</LocalizedOption><LocalizedOption value="assignment">Assignment</LocalizedOption><LocalizedOption value="announcement">Announcement</LocalizedOption></select></label><label><UiText>{"Title"}</UiText><input name="title" required placeholder="e.g. Introduction to Tajweed" /></label><label><UiText>{"Description"}</UiText><textarea name="description" rows={4} /></label><label><UiText>{"Upload file"}</UiText><input name="file" type="file" /><small><UiText>{"PDF, document, presentation, image, audio or video. Maximum 50 MB. Use an HTTPS link for larger files."}</UiText></small></label><label><UiText>{"External resource URL"}</UiText><input name="externalUrl" type="url" placeholder="https://" /></label><label><UiText>{"Assignment due date"}</UiText><input name="dueDate" type="datetime-local" /></label>{error && <p className="form-error"><UiText>{error}</UiText></p>}{message && <p className="auth-message"><UiText>{message}</UiText></p>}<button className="button dark" disabled={busy}><UiText>{busy ? "Publishing..." : "Publish to students"}</UiText></button></form>
    <section><div className="published-heading"><div><p className="section-label"><UiText>{"Content library"}</UiText></p><h2><UiText>{"Recently published"}</UiText></h2></div><button onClick={() => load()}><UiText>{"Refresh"}</UiText></button></div><div className="published-list">{items.map(item => <article key={item.id}><span>{item.type}</span><div><b>{item.title}</b><small><UiText>{item.program}</UiText> - <UiText>{item.course}</UiText>{item.fileName ? ` - ${item.fileName}` : item.externalUrl ? " - External link" : ""}</small></div><time>{new Date(item.createdAt).toLocaleDateString()}</time></article>)}{!items.length && <p className="muted"><UiText>{"No materials have been published yet."}</UiText></p>}</div></section>
  </div></main>;
}
