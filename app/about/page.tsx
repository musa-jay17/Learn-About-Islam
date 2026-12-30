import { Text as UiText, LocalizedOption } from "../components/LanguageProvider";
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
export default function AboutPage() {
  return <main className="about-page">
    <SiteHeader />
    <section className="about-hero"><div><p className="section-label light"><UiText>{"About Learn About Islam"}</UiText></p><h1><UiText>{"Knowledge that strengthens faith, character and community."}</UiText></h1><p><UiText>{"Learn About Islam is an Islamic educational institution serving students in Freetown, Sierra Leone through structured weekend learning."}</UiText></p></div></section>
    <section className="about-purpose"><div className="about-intro"><p className="section-label"><UiText>{"Our purpose"}</UiText></p><h2><UiText>{"Empowering Muslim youths with Islamic knowledge."}</UiText></h2><p><UiText>{"We provide a clear and supportive path for students to deepen their understanding of Islam, learn from trusted teachers and put sound knowledge into practice."}</UiText></p></div><div className="about-values"><article className="motto"><span><UiText>{"Our motto"}</UiText></span><h3><UiText>{"Knowledge Is Our Priority."}</UiText></h3></article><article><span><UiText>{"Our mission"}</UiText></span><p><UiText>{"To make structured Islamic learning accessible to Muslim youths through trusted teaching grounded in the Quran and Sunnah."}</UiText></p></article><article><span><UiText>{"Our vision"}</UiText></span><p><UiText>{"A generation of Muslim youths equipped with sound knowledge, strong character and confidence to worship Allah and serve their communities."}</UiText></p></article></div></section>
    <section className="about-foundation"><p className="section-label light"><UiText>{"What guides us"}</UiText></p><div><h2><UiText>{"Quran and Sunnah at the foundation."}</UiText></h2><p><UiText>{"Our programmes combine progressive study levels, qualified instruction and practical learning resources. Students build knowledge step by step while developing the discipline and character to carry it into daily life."}</UiText></p><a className="button pale" href="/#programs"><UiText>{"Explore programmes"}</UiText></a></div></section>
    <SiteFooter />
  </main>;
}
