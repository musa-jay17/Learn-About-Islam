"use client";
import {useDashboardPreview} from '../../lib/useDashboardPreview';

import { Text as UiText, LocalizedOption } from "../components/LanguageProvider";
import AdminOverview from "../components/AdminOverview";
import { scopeApplications, countApplications } from "../../lib/admin-display.mjs";
import OfficialForm, { ApplicationAnswers } from "../components/OfficialForm";
import { useAdminAccess } from "../../lib/useAdminAccess";
import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
type Application = {
  isCurrent?: boolean;
  id: number;
  reference: string;
  fullName: string;
  firstName: string;
  otherNames: string;
  surname: string;
  motherName: string;
  fatherName: string;
  nationality: string;
  gender: string;
  maritalStatus: string;
  occupation: string;
  contact: string;
  address: string;
  age: number;
  program: string;
  islamicEducationLevel: string;
  islamicSchoolType: string;
  islamicSchoolName: string;
  englishEducationLevel: string;
  englishSchoolName: string;
  religiousResponses: string;
  message: string;
  status: string;
  amendmentNote: string;
  submittedByEmail: string | null;
  createdAt: string | number;
};
const adminEmail = "musajay17@gmail.com";
export default function AdminPage() {
  const [session, setSession] = useState<Session | null>(null),
    [loading, setLoading] = useState(true),
    [authError, setAuthError] = useState(""),
    [authMessage, setAuthMessage] = useState(""),
    [rows, setRows] = useState<Application[]>([]),
    [dataError, setDataError] = useState(""),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all"),
    [selected, setSelected] = useState<Application | null>(null),
    [amendment, setAmendment] = useState(""),
    [busy, setBusy] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const adminAccess = useAdminAccess(session);
  useDashboardPreview(session,'administration');
  useEffect(() => {
    supabase.auth.getSession().then(({
      data
    }) => {
      setSession(data.session);
      setLoading(false);
    });
    const {
      data
    } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (adminAccess.isAdmin) loadApplications(session);
  }, [session, adminAccess.isAdmin]);
  async function loadApplications(active = session) {
    if (!active) return;
    setDataError("");
    const response = await fetch("/api/applications", {
      headers: {
        authorization: `Bearer ${active.access_token}`
      }
    });
    const data = (await response.json()) as {
      applications?: Application[];
      error?: string;
    };
    if (!response.ok) return setDataError(data.error ?? "Could not load applications.");
    setRows(data.applications ?? []);
  }
  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAuthError("");
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").toLowerCase();
    const {
      error
    } = await supabase.auth.signInWithPassword({
      email,
      password: String(form.get("password") ?? "")
    });
    if (error) setAuthError(error.message);
  }
  async function review(status: "approved" | "amendment_requested" | "rejected") {
    if (!session || !selected) return;
    setBusy(true);
    const response = await fetch(`/api/applications/${selected.id}`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${session.access_token}`
      },
      body: JSON.stringify({
        status,
        amendmentNote: amendment
      })
    });
    const result = (await response.json()) as {
      error?: string;
    };
    setBusy(false);
    if (!response.ok) return setDataError(result.error ?? "Review failed.");
    setSelected(null);
    setAmendment("");
    await loadApplications();
  }
  const scopedRows = useMemo<Application[]>(() => scopeApplications(rows, showArchived), [rows, showArchived]);
  const visible = useMemo(() => scopedRows.filter(r => (filter === "all" || r.status === filter) && `${r.fullName} ${r.reference} ${r.contact} ${r.program}`.toLowerCase().includes(query.toLowerCase())), [scopedRows, filter, query]);
  const counts = countApplications(scopedRows);
  // Security setup is available before MFA enforcement and after a challenge.
  if (loading || adminAccess.loading) return <main className="admin-login"><p><UiText>{"Loading secure administration..."}</UiText></p></main>;
  if (!session || !adminAccess.isAdmin) return <main className="admin-login"><a className="brand" href="/"><span className="brand-mark"><UiText>{"LAI"}</UiText></span><span><UiText>{"Learn About Islam Institute"}</UiText><small><UiText>{"Ma’had Ta’allum al-Islam"}</UiText></small></span></a><form onSubmit={login}><p className="section-label"><UiText>{"Secure access"}</UiText></p><h1><UiText>{"Admin login"}</UiText></h1><p><UiText>{"Sign in with the authorised institute administrator account."}</UiText></p><label><UiText>{"Email"}</UiText><input name="email" type="email" required defaultValue={adminEmail} /></label><label><UiText>{"Password"}</UiText><input name="password" type="password" required /></label>{authError && <p className="form-error"><UiText>{authError}</UiText></p>}{authMessage && <p className="auth-message"><UiText>{authMessage}</UiText></p>}<button className="button dark"><UiText>{"Sign in"}</UiText></button><a className="forgot-link" href="/forgot-password"><UiText>{"Forgot password?"}</UiText></a><a href="/admission"><UiText>{"Student admission"}</UiText></a></form></main>;
  return <main className="admin-dashboard">
    <aside className="admin-sidebar"><a className="brand" href="/"><span className="brand-mark"><UiText>{"LAI"}</UiText></span><span><UiText>{"LAI Admin"}</UiText><small><UiText>{"Operations centre"}</UiText></small></span></a><nav><small><UiText>{"Workspace"}</UiText></small><button className="active"><UiText>{"Applications "}</UiText><span>{counts.new}</span></button><a href="/admin/content"><UiText>{"Course materials"}</UiText></a><a href="/admin/grades"><UiText>{"Grades"}</UiText></a><a href="/admin/submissions"><UiText>{"Assignment submissions"}</UiText></a><a href="/admin/instructors"><UiText>{"Instructors"}</UiText></a><a href="/admin/payment-codes"><UiText>{"Payment codes"}</UiText></a><a href="/admin/security"><UiText>{"Administrator security"}</UiText></a><a href="/admin/backups"><UiText>{"Application backups"}</UiText></a><small><UiText>{"Website"}</UiText></small><a href="/" target="_blank"><UiText>{"View public site"}</UiText></a></nav><div><small><UiText>{"Administrator"}</UiText></small><b>{session.user.email}</b><button onClick={() => supabase.auth.signOut()}><UiText>{"Sign out"}</UiText></button></div></aside>
    <section className="admin-content"><header><div><p className="section-label"><UiText>{"Admissions management"}</UiText></p><h1><UiText>{"Applications"}</UiText></h1><p><UiText>{"Review applicant records, request corrections and make admission decisions."}</UiText></p></div><button className="admin-refresh" onClick={() => loadApplications()}><UiText>{"Refresh data"}</UiText></button></header>
      <AdminOverview token={session.access_token} /><div className="application-scope" role="group" aria-label="Application records"><button className={!showArchived ? "active" : ""} onClick={() => {
          setShowArchived(false);
          setFilter("all");
        }}><UiText>{"Current applications"}</UiText></button><button className={showArchived ? "active" : ""} onClick={() => {
          setShowArchived(true);
          setFilter("all");
        }}><UiText>{"Archive ("}</UiText>{rows.filter(r => r.isCurrent === false).length})</button></div>{showArchived && <p className="archive-notice"><UiText>{"Historical records are preserved for reference. Admission actions are disabled."}</UiText></p>}
      <div className="admin-metrics">{(["all", "new", "approved", "amendment_requested", "rejected"] as const).map(key => <button key={key} className={filter === key ? "active" : ""} onClick={() => setFilter(key)}><strong>{counts[key]}</strong><span>{key.replace("_", " ")}</span></button>)}</div>
      <div className="admin-tools"><label><span><UiText>{"Search applications"}</UiText></span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Name, reference, contact or programme" /></label><span><UiText>{"Showing "}</UiText><b>{visible.length}</b><UiText>{" of "}</UiText>{scopedRows.length}</span></div>{dataError && <p className="form-error">{dataError}</p>}
      <div className="admin-table"><div className="table-head"><span><UiText>{"Applicant"}</UiText></span><span><UiText>{"Programme"}</UiText></span><span><UiText>{"Received"}</UiText></span><span><UiText>{"Status"}</UiText></span><span><UiText>{"Action"}</UiText></span></div>{visible.map(row => <button className="table-row" key={row.id} onClick={() => {
          setSelected(row);
          setAmendment(row.amendmentNote);
        }}><span><b>{row.fullName}</b><small>{row.reference} · {row.contact}</small></span><span><UiText>{row.program}</UiText></span><span>{new Date(row.createdAt).toLocaleDateString()}</span><span className={`status status-${row.status}`}>{row.status.replace("_", " ")}</span><span className="review-label"><UiText>{"Review"}</UiText></span></button>)}{!visible.length && <div className="empty-state"><h2><UiText>{"No matching applications"}</UiText></h2><p><UiText>{"Adjust the search or choose another status."}</UiText></p></div>}</div>
    </section>
    {selected && <div className="admin-overlay" onClick={() => setSelected(null)}><aside className="applicant-drawer" onClick={e => e.stopPropagation()}><header><div><small>{selected.reference}</small><h2>{selected.fullName}</h2><p><UiText>{selected.program}</UiText> · {selected.status.replace("_", " ")}</p></div><button onClick={() => setSelected(null)} aria-label="Close">&#10005;</button></header><div className="drawer-section"><h3><UiText>{"Personal information"}</UiText></h3><dl><dt><UiText>{"Email"}</UiText></dt><dd>{selected.submittedByEmail}</dd><dt><UiText>{"Contact"}</UiText></dt><dd>{selected.contact}</dd><dt><UiText>{"Address"}</UiText></dt><dd>{selected.address}</dd><dt><UiText>{"Age / Gender"}</UiText></dt><dd>{selected.age} / {selected.gender}</dd><dt><UiText>{"Nationality"}</UiText></dt><dd>{selected.nationality}</dd><dt><UiText>{"Parents"}</UiText></dt><dd>{selected.motherName || "-"} / {selected.fatherName || "-"}</dd><dt><UiText>{"Occupation"}</UiText></dt><dd>{selected.occupation || "-"}</dd></dl></div><div className="drawer-section"><h3><UiText>{"Education"}</UiText></h3><p><b><UiText>{"Islamic:"}</UiText></b> {selected.islamicEducationLevel}, {selected.islamicSchoolType}, {selected.islamicSchoolName || "school not stated"}</p><p><b><UiText>{"English:"}</UiText></b> {selected.englishEducationLevel}, {selected.englishSchoolName || "school not stated"}</p>{selected.message && <p><b><UiText>{"Applicant note:"}</UiText></b> {selected.message}</p>}</div><ApplicationAnswers application={selected} /><OfficialForm key={selected.id} applicationId={selected.id} applicationNumber={selected.reference} readOnly={selected.isCurrent === false} token={session.access_token} /><div className="drawer-section">{dataError && <p className="form-error" role="alert">{dataError}</p>}<h3><UiText>{"Admission decision"}</UiText></h3><label><UiText>{"Amendment instructions"}</UiText><textarea value={amendment} onChange={e => setAmendment(e.target.value)} rows={4} placeholder="Explain what the applicant must correct" /></label><div className="drawer-actions"><button className="reject" onClick={() => review("rejected")} disabled={busy || selected.isCurrent === false}><UiText>{"Reject"}</UiText></button><button onClick={() => review("amendment_requested")} disabled={busy || selected.isCurrent === false}><UiText>{"Request amendment"}</UiText></button><button className="approve" onClick={() => review("approved")} disabled={busy || selected.isCurrent === false}><UiText>{"Approve"}</UiText></button></div></div></aside></div>}
  </main>;
}


