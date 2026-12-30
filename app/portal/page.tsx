import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
const portals = [
  {
    number: "01",
    title: "Student portal",
    description: "Track your application, complete enrollment, open course materials, submit learning progress and view grades.",
    href: "/student",
    action: "Open student portal",
  },
  {
    number: "02",
    title: "Instructor portal",
    description: "Manage assigned programmes, view enrolled students, publish learning resources and enter results.",
    href: "/instructor",
    action: "Open instructor portal",
  },
  {
    number: "03",
    title: "Administration",
    description: "Review admissions, manage instructors, publish course content and oversee academic records.",
    href: "/admin",
    action: "Open administration",
  },
];

export default function PortalPage() {
  return <main className="portal-page">
    <SiteHeader/>
    <section className="portal-hero"><div><p className="section-label">Secure access</p><h1>Your LAI workspace starts here.</h1><p>Choose the portal that matches your role. Access is protected by your verified account and the permissions assigned by the institute.</p></div><aside><span>Student</span><span>Instructor</span><span>Administration</span></aside></section>
    <section className="portal-options"><div className="portal-option-grid">{portals.map(portal=><a href={portal.href} key={portal.title} className="portal-option"><span>{portal.number}</span><div><h2>{portal.title}</h2><p>{portal.description}</p></div><b>{portal.action}<i aria-hidden="true">+</i></b></a>)}</div><div className="portal-help"><p><strong>New student?</strong> New applications are paused while the institute completes testing. Existing users can sign in above.</p><a className="button dark" href="/admission">Admissions preview</a></div></section>
    <SiteFooter/>
  </main>;
}
