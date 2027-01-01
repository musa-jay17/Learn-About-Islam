'use client';

import { Text as UiText, LocalizedOption } from "../../components/LanguageProvider";
import AdminWorkspaceNav from '../../components/AdminWorkspaceNav';
import { useAdminAccess } from "../../../lib/useAdminAccess";
import { useEffect, useState, useRef } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase";
import { programs } from "../../../lib/programs";
type Instructor = {
  id: number;
  email: string;
  fullName: string;
  programs: string;
  status: string;
  createdAt: string;
};
export default function AdminInstructors() {
  const instructorFormRef = useRef<HTMLFormElement>(null);
  function edit(record: Instructor) {
    let assigned: string[] = [];
    try {
      assigned = JSON.parse(record.programs);
    } catch {}
    setSelected(assigned);
    const form = instructorFormRef.current;
    if (form) {
      (form.elements.namedItem("fullName") as HTMLInputElement).value = record.fullName;
      (form.elements.namedItem("email") as HTMLInputElement).value = record.email;
      form.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
    setMessage("Editing " + record.fullName + ". Save instructor to update assignments.");
    setError("");
  }
  const [session, setSession] = useState<Session | null>(null),
    [rows, setRows] = useState<Instructor[]>([]),
    [selected, setSelected] = useState<string[]>([]),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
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
    const response = await fetch("/api/admin/instructors", {
        headers: {
          authorization: `Bearer ${active.access_token}`
        }
      }),
      data = await response.json();
    if (response.ok) setRows(data.instructors);else setError(data.error);
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    const form = event.currentTarget,
      values = new FormData(form),
      response = await fetch("/api/admin/instructors", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          fullName: values.get("fullName"),
          email: values.get("email"),
          programs: selected
        })
      }),
      data = await response.json();
    if (!response.ok) return setError(data.error);
    setMessage("Instructor access saved.");
    setSelected([]);
    form.reset();
    await load();
  }
  async function toggle(record: Instructor) {
    if (!session) return;
    const response = await fetch("/api/admin/instructors", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${session.access_token}`
      },
      body: JSON.stringify({
        id: record.id,
        status: record.status === "active" ? "inactive" : "active"
      })
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Could not change instructor status.");
      return;
    }
    await load();
  }
  async function remove(record: Instructor) {
    if (!session || !window.confirm(`Delete ${record.fullName}? This permanently removes instructor access and programme assignments.`)) return;
    setError("");
    setMessage("");
    const response = await fetch("/api/admin/instructors", {
        method: "DELETE",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          id: record.id
        })
      }),
      data = await response.json();
    if (!response.ok) return setError(data.error ?? "Could not delete instructor.");
    setMessage(`${record.fullName} was deleted.`);
    await load();
  }
  if (adminAccess.loading) return <main className="student-loading"><UiText>{"Checking administration access..."}</UiText></main>;
  if (!session || !adminAccess.isAdmin) return <main className="student-gate"><h1><UiText>{"Admin sign-in required"}</UiText></h1><a className="button dark" href="/admin"><UiText>{"Go to admin login"}</UiText></a></main>;
  return <main className="admin-workspace"><AdminWorkspaceNav active="/admin/instructors" /><header><a href="/admin"><UiText>{"← Applications"}</UiText></a><div><p className="section-label"><UiText>{"People and access"}</UiText></p><h1><UiText>{"Instructors"}</UiText></h1></div><a href="/admin/content"><UiText>{"Materials →"}</UiText></a></header><div className="workspace-grid"><form ref={instructorFormRef} onSubmit={submit}><h2><UiText>{"Authorize instructor"}</UiText></h2><p className="workspace-help"><UiText>{"The instructor must use this exact email when creating or signing into their instructor account."}</UiText></p><label><UiText>{"Full name"}</UiText><input name="fullName" required /></label><label><UiText>{"Email address"}</UiText><input name="email" type="email" required /></label><fieldset className="program-checks"><legend><UiText>{"Assigned programmes"}</UiText></legend>{programs.map(item => <label key={item.title}><input type="checkbox" checked={selected.includes(item.title)} onChange={event => setSelected(values => event.target.checked ? [...values, item.title] : values.filter(value => value !== item.title))} />{item.title}</label>)}</fieldset>{error && <p className="form-error"><UiText>{error}</UiText></p>}{message && <p className="auth-message"><UiText>{message}</UiText></p>}<button className="button dark"><UiText>{"Save instructor"}</UiText></button></form><section><h2><UiText>{"Instructor access"}</UiText></h2><div className="instructor-list">{rows.map(record => {
            let assigned: string[] = [];
            try {
              assigned = JSON.parse(record.programs);
            } catch {}
            return <article key={record.id}><div><b>{record.fullName}</b><small>{record.email}</small><p>{assigned.join(" · ")}</p></div><span className={`status status-${record.status}`}>{record.status}</span><div className="instructor-actions"><button onClick={() => edit(record)}><UiText>{"Edit assignments"}</UiText></button><button onClick={() => toggle(record)}><UiText>{record.status === "active" ? "Suspend" : "Activate"}</UiText></button><button className="danger" onClick={() => remove(record)}><UiText>{"Delete"}</UiText></button></div></article>;
          })}{!rows.length && <p className="muted"><UiText>{"No instructors authorized yet."}</UiText></p>}</div></section></div></main>;
}
