import { Text as UiText, LocalizedOption } from "./LanguageProvider";
import { ADMISSIONS_OPEN } from '../../lib/admission-status';
export default function AdminWorkspaceNav({
  active
}: {
  active: string;
}) {
  return <div className="admin-workspace-navigation"><a className="workspace-home" href="/admin"><UiText>{"LAI administration"}</UiText></a><nav aria-label="Administration workspace">{[['/admin', 'Applications'], ['/admin/instructors', 'Instructors'], ['/admin/payment-codes', 'Payment codes'], ['/admin/content', 'Course materials'], ['/admin/submissions', 'Submissions'], ['/admin/grades', 'Grades'], ['/admin/security', 'Administrator security'], ['/admin/backups', 'Application backups']].map(([href, label]) => <a key={href} href={href} aria-current={active === href ? 'page' : undefined}><UiText>{label}</UiText></a>)}</nav><p className="workspace-status"><UiText>{ADMISSIONS_OPEN ? 'Applications open' : 'Applications paused · Acceptance testing'}</UiText></p></div>;
}

