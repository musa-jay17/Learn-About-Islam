import { Text as UiText, LocalizedOption } from "../components/LanguageProvider";
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
const portals = [{
  number: "01",
  title: "Student portal",
  description: "Track your application, complete enrollment, open course materials, submit learning progress and view grades.",
  href: "/student",
  action: "Open student portal"
}, {
  number: "02",
  title: "Instructor portal",
  description: "Manage assigned programmes, view enrolled students, publish learning resources and enter results.",
  href: "/instructor",
  action: "Open instructor portal"
}, {
  number: "03",
  title: "Administration",
  description: "Review admissions, manage instructors, publish course content and oversee academic records.",
  href: "/admin",
  action: "Open administration"
}];
export default function PortalPage() {
  return <main className="portal-page">
    <SiteHeader />
    <section className="portal-hero"><div><p className="section-label"><UiText>{"Secure access"}</UiText></p><h1><UiText>{"Your LAI workspace starts here."}</UiText></h1><p><UiText>{"Choose the portal that matches your role. Access is protected by your verified account and the permissions assigned by the institute."}</UiText></p></div><aside><span><UiText>{"Student"}</UiText></span><span><UiText>{"Instructor"}</UiText></span><span><UiText>{"Administration"}</UiText></span></aside></section>
    <section className="portal-options"><div className="portal-option-grid">{portals.map(portal => <a href={portal.href} key={portal.title} className="portal-option"><span>{portal.number}</span><div><h2><UiText>{portal.title}</UiText></h2><p><UiText>{portal.description}</UiText></p></div><b><UiText>{portal.action}</UiText><i aria-hidden="true">+</i></b></a>)}</div><div className="portal-help"><p><strong><UiText>{"New student?"}</UiText></strong><UiText>{" New applications are paused while the institute completes testing. Existing users can sign in above."}</UiText></p><a className="button dark" href="/admission"><UiText>{"Admissions preview"}</UiText></a></div></section>
    <section className="portal-options"><p><a className="text-link" href="/review"><UiText>{"Read-only dashboard previews"}</UiText></a></p></section>
    <SiteFooter />
  </main>;
}
