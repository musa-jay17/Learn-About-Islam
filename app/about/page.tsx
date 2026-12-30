import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
export default function AboutPage() {
  return <main className="about-page">
    <SiteHeader/>
    <section className="about-hero"><div><p className="section-label light">About Learn About Islam</p><h1>Knowledge that strengthens faith, character and community.</h1><p>Learn About Islam is an Islamic educational institution serving students in Freetown, Sierra Leone through structured weekend learning.</p></div></section>
    <section className="about-purpose"><div className="about-intro"><p className="section-label">Our purpose</p><h2>Empowering Muslim youths with Islamic knowledge.</h2><p>We provide a clear and supportive path for students to deepen their understanding of Islam, learn from trusted teachers and put sound knowledge into practice.</p></div><div className="about-values"><article className="motto"><span>Our motto</span><h3>Knowledge Is Our Priority.</h3></article><article><span>Our mission</span><p>To make structured Islamic learning accessible to Muslim youths through trusted teaching grounded in the Quran and Sunnah.</p></article><article><span>Our vision</span><p>A generation of Muslim youths equipped with sound knowledge, strong character and confidence to worship Allah and serve their communities.</p></article></div></section>
    <section className="about-foundation"><p className="section-label light">What guides us</p><div><h2>Quran and Sunnah at the foundation.</h2><p>Our programmes combine progressive study levels, qualified instruction and practical learning resources. Students build knowledge step by step while developing the discipline and character to carry it into daily life.</p><a className="button pale" href="/#programs">Explore programmes</a></div></section>
    <SiteFooter/>
  </main>;
}
