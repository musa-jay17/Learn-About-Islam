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
    <header className="nav-wrap"><a className="brand" href="/"><span className="brand-mark">LAI</span><span>Learn About Islam<small>Institute & Learning Portal</small></span></a><nav className="nav-links"><a href="/about">About us</a><a href="/departments">Departments</a><a href="/administration">Administration</a><a className="portal-link" href="/admission">Apply</a></nav></header>
    <section className="portal-hero"><div><p className="section-label">Secure access</p><h1>Your LAI workspace starts here.</h1><p>Choose the portal that matches your role. Access is protected by your verified account and the permissions assigned by the institute.</p></div><aside><span>Student</span><span>Instructor</span><span>Administration</span></aside></section>
    <section className="portal-options"><div className="portal-option-grid">{portals.map(portal=><a href={portal.href} key={portal.title} className="portal-option"><span>{portal.number}</span><div><h2>{portal.title}</h2><p>{portal.description}</p></div><b>{portal.action}<i aria-hidden="true">+</i></b></a>)}</div><div className="portal-help"><p><strong>New student?</strong> Create and verify your account before submitting an application.</p><a className="button dark" href="/admission">Start an application</a></div></section>
    <footer><a className="brand footer-brand" href="/"><span className="brand-mark">LAI</span><span>Learn About Islam<small>Knowledge is our priority</small></span></a><p>Structured Islamic learning for students in Sierra Leone.</p><span>&copy; {new Date().getFullYear()} Learn About Islam</span></footer>
  </main>;
}
