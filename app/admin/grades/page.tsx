'use client';

import { Text as UiText, LocalizedOption } from "../../components/LanguageProvider";
import AdminWorkspaceNav from '../../components/AdminWorkspaceNav';
import { useAdminAccess } from "../../../lib/useAdminAccess";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase";
export default function AdminGrades() {
  const [session, setSession] = useState<Session | null>(null),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const adminAccess = useAdminAccess(session);
  useEffect(() => {
    supabase.auth.getSession().then(({
      data
    }) => setSession(data.session));
  }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!session) return;
    setBusy(true);
    setError("");
    setMessage("");
    const form = e.currentTarget;
    const f = new FormData(form),
      body = Object.fromEntries(f.entries()),
      r = await fetch("/api/admin/grades", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          ...body,
          score: Number(body.score),
          maxScore: Number(body.maxScore)
        })
      }),
      d = await r.json();
    setBusy(false);
    if (!r.ok) return setError(d.error ?? "Could not publish grade");
    setMessage("Grade published to the student portal.");
    form.reset();
  }
  if (adminAccess.loading) return <main className="student-loading"><UiText>{"Checking administration access..."}</UiText></main>;
  if (!session || !adminAccess.isAdmin) return <main className="student-gate"><h1><UiText>{"Admin sign-in required"}</UiText></h1><a className="button dark" href="/admin"><UiText>{"Go to admin login"}</UiText></a></main>;
  return <main className="admin-workspace"><AdminWorkspaceNav active="/admin/grades" /><header><a href="/admin"><UiText>{"← Applications"}</UiText></a><div><p className="section-label"><UiText>{"LMS administration"}</UiText></p><h1><UiText>{"Publish grades"}</UiText></h1></div><a href="/admin/content"><UiText>{"Content →"}</UiText></a></header><div className="grade-publisher"><form onSubmit={submit}><h2><UiText>{"Student result"}</UiText></h2><label><UiText>{"Student account email"}</UiText><input name="email" type="email" required placeholder="student@example.com" /></label><label><UiText>{"Course"}</UiText><input name="course" required /></label><label><UiText>{"Assessment"}</UiText><input name="assessment" required placeholder="Mid-semester test" /></label><div className="form-grid two"><label><UiText>{"Score"}</UiText><input name="score" type="number" min="0" required /></label><label><UiText>{"Maximum score"}</UiText><input name="maxScore" type="number" min="1" required /></label></div><label><UiText>{"Feedback"}</UiText><textarea name="feedback" rows={4} /></label>{error && <p className="form-error"><UiText>{error}</UiText></p>}{message && <p className="auth-message"><UiText>{message}</UiText></p>}<button className="button dark" disabled={busy}><UiText>{busy ? "Publishing..." : "Publish grade"}</UiText></button></form><aside><p className="section-label"><UiText>{"How it works"}</UiText></p><h2><UiText>{"Grades appear instantly."}</UiText></h2><p><UiText>{"Use the same email address the student registered with. The student must already have an approved enrollment."}</UiText></p><p><UiText>{"Each published result appears in the student’s Grades view and contributes to the displayed average."}</UiText></p></aside></div></main>;
}
