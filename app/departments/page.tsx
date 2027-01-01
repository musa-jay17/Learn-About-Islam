import { Text as UiText, LocalizedOption } from "../components/LanguageProvider";
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import Admissions2027 from '../components/Admissions2027';
export default function DepartmentsPage() {
  return <main className="academics-page"><SiteHeader /><section className="departments-introduction"><p className="section-label"><UiText>{"Academic departments"}</UiText></p><h1><UiText>{"Departments and programmes"}</UiText></h1><p><UiText>{"Explore the institute’s two departments and the certificate and diploma programmes offered for the 2027 academic year."}</UiText></p><div className="department-overview"><article><span className="section-label"><UiText>{"Department 01"}</UiText></span><h2><UiText>{"Qur’anic Studies and Islamic Sciences"}</UiText></h2><p><UiText>{"Certificate in Qur’anic Reading and Tajweed · Diploma in Islamic Studies"}</UiText></p></article><article><span className="section-label"><UiText>{"Department 02"}</UiText></span><h2><UiText>{"Arabic Language and Linguistics"}</UiText></h2><p><UiText>{"Certificate in Arabic Language · Diploma in Arabic Language and Linguistics"}</UiText></p></article></div></section><Admissions2027 /><SiteFooter /></main>;
}
