"use client";

import { Text as UiText, LocalizedOption } from "../components/LanguageProvider";
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import { useState } from "react";
import { academicStaff, administrativeStaff, initials, type StaffMember } from "../../lib/administration";
function StaffVisual({
  member
}: {
  member: StaffMember;
}) {
  return member.image ? <img src={member.image} alt={member.name} /> : <span aria-hidden="true">{initials(member.name)}</span>;
}
export default function AdministrationPage() {
  const [view, setView] = useState<"academic" | "administrative">("academic");
  const [selected, setSelected] = useState<StaffMember | null>(null);
  const people = view === "academic" ? academicStaff : administrativeStaff;
  return <main className="administration-page">
    <SiteHeader />
    <section className="administration-hero"><div className="administration-hero-inner"><div className="hero-kicker"><p className="section-label"><UiText>{"Administration"}</UiText></p><span><UiText>{"Academic leadership"}</UiText><br /><UiText>{"Institutional support"}</UiText></span></div><div><h1><UiText>{"People committed to knowledge and service."}</UiText></h1><p><UiText>{"Meet the academic and administrative teams guiding teaching, student welfare and the daily work of Learn About Islam Institute."}</UiText></p><a className="button pale" href="/portal"><UiText>{"Staff dashboard sign-in"}</UiText></a></div></div></section>
    <section className="administration-directory"><div className="directory-shell"><div className="administration-tabs" role="tablist" aria-label="Administration groups"><button role="tab" aria-selected={view === "academic"} className={view === "academic" ? "active" : ""} onClick={() => setView("academic")}><span>01</span><UiText>{"Academic team"}</UiText></button><button role="tab" aria-selected={view === "administrative"} className={view === "administrative" ? "active" : ""} onClick={() => setView("administrative")}><span>02</span><UiText>{"Administrative team"}</UiText></button></div><div className="directory-heading"><div><p className="section-label"><UiText>{view === "academic" ? "Teaching and academic leadership" : "Operations and student support"}</UiText></p><h2><UiText>{view === "academic" ? "Academic team" : "Administrative team"}</UiText></h2></div><p><UiText>{view === "academic" ? "Lecturers and academic leaders responsible for instruction, curriculum and the student learning experience." : "The people supporting welfare, finance, estates, public relations and the institute's day-to-day administration."}</UiText></p></div><div className="staff-directory">{people.map((member, index) => <button key={`${member.name}-${member.role}-${index}`} className="staff-card" onClick={() => view === "academic" && setSelected(member)} disabled={view !== "academic"}><div className="staff-avatar"><StaffVisual member={member} /></div><div className="staff-card-copy"><span className="staff-number">{String(index + 1).padStart(2, "0")}</span><h3>{member.name}</h3><b>{member.role}</b>{member.area && <p>{member.area}</p>}{view === "academic" && <span className="profile-action"><UiText>{"Open profile "}</UiText><span aria-hidden="true">+</span></span>}</div></button>)}</div></div></section>
    {selected && <div className="profile-overlay" role="presentation" onClick={() => setSelected(null)}><section className="staff-profile" role="dialog" aria-modal="true" aria-labelledby="staff-profile-name" onClick={event => event.stopPropagation()}><button className="profile-close" onClick={() => setSelected(null)} aria-label="Close profile">×</button><div className="staff-profile-visual"><StaffVisual member={selected} /></div><p className="section-label"><UiText>{"Academic staff profile"}</UiText></p><h2 id="staff-profile-name">{selected.name}</h2><b>{selected.role}</b>{selected.area && <p className="profile-area">{selected.area}</p>}<dl><div><dt><UiText>{"Biography"}</UiText></dt><dd aria-label="Biography to be added"></dd></div><div><dt><UiText>{"Qualifications"}</UiText></dt><dd aria-label="Qualifications to be added"></dd></div></dl></section></div>}
    <SiteFooter />
  </main>;
}
