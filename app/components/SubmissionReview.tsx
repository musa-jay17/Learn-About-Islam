'use client';

import { Text as UiText, LocalizedOption } from "./LanguageProvider";
import { useState } from 'react';
export default function SubmissionReview({
  submissions,
  token
}: {
  submissions: any[];
  token: string;
}) {
  const [error, setError] = useState('');
  async function open(id: number) {
    setError('');
    const r = await fetch('/api/submissions/' + id + '/file', {
        headers: {
          authorization: 'Bearer ' + token
        }
      }),
      d = await r.json();
    if (!r.ok) return setError(d.error || 'Could not open attachment');
    window.open(d.url, '_blank', 'noopener');
  }
  return <section className="submission-review"><h2><UiText>{"Student submissions"}</UiText></h2>{error && <p className="form-error"><UiText>{error}</UiText></p>}{submissions.map(s => <article key={s.id}><p className="section-label">{s.email}</p><h3>{s.assignment || 'Assignment'}</h3><small><UiText>{"Submitted "}</UiText>{new Date(s.submittedAt).toLocaleString()}</small><p className="submission-answer">{s.answer || 'File attachment submitted.'}</p>{s.fileKey && <button className="button dark" onClick={() => open(s.id)}><UiText>{"Open "}</UiText>{s.fileName || 'attachment'}</button>}</article>)}{!submissions.length && <p><UiText>{"No student work has been submitted yet."}</UiText></p>}<p><UiText>{"Publish the assessment result from Grades after reviewing the student’s work."}</UiText></p></section>;
}
