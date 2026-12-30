'use client';

import { Text as UiText, LocalizedOption } from "./LanguageProvider";
import { useState } from 'react';
export default function StudentAssignments({
  assignments,
  submissions,
  token,
  onOpen,
  onSaved
}: {
  assignments: any[];
  submissions: any[];
  token: string;
  onOpen: (item: any) => void;
  onSaved: () => Promise<void>;
}) {
  const [busy, setBusy] = useState<number | null>(null),
    [error, setError] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>, id: number) {
    e.preventDefault();
    setBusy(id);
    setError('');
    try {
      const f = new FormData(e.currentTarget);
      f.set('contentId', String(id));
      const r = await fetch('/api/student/submissions', {
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + token
        },
        body: f
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error || 'Submission failed');
      await onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Submission failed');
    } finally {
      setBusy(null);
    }
  }
  return <div className="assignment-workspace"><h2><UiText>{"Assignments"}</UiText></h2>{error && <p className="form-error" role="alert"><UiText>{error}</UiText></p>}{assignments.map(item => {
      const s = submissions.find(s => s.contentId === item.id);
      return <article className="assignment-task" key={item.id}><p className="section-label"><UiText>{item.course}</UiText></p><h3>{item.title}</h3><p>{item.description}</p><p><UiText>{item.dueDate ? 'Due ' + new Date(item.dueDate).toLocaleString() : 'No due date set'}</UiText></p>{(item.fileKey || item.externalUrl) && <button className="button dark" onClick={() => onOpen(item)}><UiText>{"Open assignment brief"}</UiText></button>}{s && <p className="auth-message"><UiText>{"Submitted "}</UiText>{new Date(s.submittedAt).toLocaleString()}<UiText>{s.fileName ? ' · ' + s.fileName : ''}</UiText></p>}<form onSubmit={e => submit(e, item.id)}><label><UiText>{"Your answer"}</UiText><textarea name="answer" rows={6} maxLength={10000} defaultValue={s?.answer || ''} /></label><label><UiText>{"Attach your work"}</UiText><input name="file" type="file" accept="application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,image/webp" /><small><UiText>{"PDF, Word or image, up to 10 MB. An existing attachment is kept unless you replace it."}</UiText></small></label><button className="button dark" disabled={busy !== null}><UiText>{busy === item.id ? 'Submitting…' : s ? 'Update submission' : 'Submit assignment'}</UiText></button></form></article>;
    })}{!assignments.length && <p><UiText>{"No assignments have been published for your programme yet."}</UiText></p>}</div>;
}
