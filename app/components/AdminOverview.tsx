'use client';

import { Text as UiText, LocalizedOption } from "./LanguageProvider";
import { useEffect, useState } from 'react';
export default function AdminOverview({
  token
}: {
  token: string;
}) {
  const [data, setData] = useState<any>(null),
    [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    fetch('/api/admin/overview', {
      headers: {
        authorization: 'Bearer ' + token
      }
    }).then(async r => {
      const d = await r.json();
      if (!r.ok) throw Error(d.error || 'Overview unavailable');
      if (active) setData(d);
    }).catch(e => {
      if (active) setError(e.message);
    });
    return () => {
      active = false;
    };
  }, [token]);
  return <section className="admin-overview" aria-label="Learning platform overview"><div className="workspace-readiness"><strong><UiText>{data?.applicationsOpen ? 'Applications open' : 'Applications paused for acceptance testing'}</UiText></strong><p><UiText>{"Complete the owner, instructor and student walkthroughs before reopening admissions."}</UiText><UiText>{data?.content === 0 ? ' No teaching materials have been published yet.' : ''}</UiText></p></div>{error && <p role="alert"><UiText>{error}</UiText></p>}<div className="admin-quick-actions">{[['/admin/instructors', 'Instructors', data?.instructors, 'Manage access and programme assignments'], ['/admin/content', 'Course library', data?.content, 'Publish lessons and assignment briefs'], ['/admin/submissions', 'Student submissions', data?.submissions, 'Review work and private attachments'], ['/admin/grades', 'Grades', null, 'Publish scores and feedback']].map(([href, title, count, description]) => <a key={href} href={href}><span>{title}</span>{count !== null && <b>{count ?? '—'}</b>}<small>{description}</small><i aria-hidden="true">↗</i></a>)}</div>{data && <p className="overview-enrolled">{data.enrolled}<UiText>{" current active enrolments · Access is limited to each student’s approved programme."}</UiText></p>}</section>;
}
