'use client';

import { Text as UiText, LocalizedOption } from "./LanguageProvider";
import { useEffect, useState } from 'react';
import FormFields from './FormFields';
import { officialFields, applicantFields, documentChecklist } from '../../lib/application-form.mjs';
export function ApplicationAnswers({
  application
}: {
  application: any;
}) {
  let values: Record<string, any> = {};
  try {
    values = JSON.parse(application.religiousResponses || '{}');
  } catch {}
  if (values.formVersion !== 2) return <section className="drawer-section application-answers"><h3><UiText>{"Earlier application information"}</UiText></h3><dl>{Object.entries(values).filter(([, v]) => v !== '' && v != null).map(([k, v]) => <div key={k}><dt>{k.replace(/([A-Z])/g, ' $1')}</dt><dd>{Array.isArray(v) ? v.join(', ') : String(v)}</dd></div>)}</dl></section>;
  const labels = Object.fromEntries(applicantFields.map(f => [f.name, f.label]));
  documentChecklist.forEach((d, i) => labels['document' + i] = d);
  Object.assign(labels, {
    applicantSignature: 'Applicant signature / full name',
    signatureDate: 'Signature date',
    guardianConsentName: 'Parent/guardian name',
    guardianSignature: 'Parent/guardian signature',
    guardianSignatureDate: 'Parent/guardian date',
    guardianConsentRelationship: 'Parent/guardian relationship',
    guardianConsentContact: 'Parent/guardian contact',
    dataConsent: 'Data consent',
    declaration: 'Declaration accepted'
  });
  return <section className="drawer-section application-answers"><h3><UiText>{"Uploaded-form application answers"}</UiText></h3><dl>{Object.entries(labels).filter(([k]) => values[k] !== undefined && values[k] !== '').map(([k, label]) => <div key={k}><dt><UiText>{label}</UiText></dt><dd>{Array.isArray(values[k]) ? values[k].join(', ') : String(values[k])}</dd></div>)}</dl></section>;
}
export default function OfficialForm({
  applicationId,
  applicationNumber,
  token,
  readOnly = false
}: {
  applicationId: number;
  applicationNumber: string;
  token: string;
  readOnly?: boolean;
}) {
  const [details, setDetails] = useState<Record<string, any>>({}),
    [documents, setDocuments] = useState<{
      name: string;
      url: string;
    }[]>([]),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    setLoaded(false);
    Promise.all([fetch('/api/applications/' + applicationId + '/official', {
      headers: {
        authorization: 'Bearer ' + token
      }
    }).then(async r => {
      const d = await r.json();
      if (!r.ok) throw Error(d.error || 'Could not load official record');
      return d;
    }), fetch('/api/applications/' + applicationId + '/documents', {
      headers: {
        authorization: 'Bearer ' + token
      }
    }).then(r => r.json())]).then(([o, d]) => {
      if (active) {
        setDetails(o.record?.details || {});
        setDocuments(d.documents || []);
        setLoaded(true);
      }
    }).catch(e => {
      if (active) setMessage(e.message);
    });
    return () => {
      active = false;
    };
  }, [applicationId, token]);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const r = await fetch('/api/applications/' + applicationId + '/official', {
        method: 'PUT',
        headers: {
          authorization: 'Bearer ' + token,
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          details
        })
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error || 'Save failed');
      setMessage('Official record saved.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }
  return <section className="drawer-section"><h3><UiText>{"Private application documents"}</UiText></h3><p><UiText>{"Links expire after 60 seconds. Reopen the application to refresh."}</UiText></p>{documents.map((d, i) => <p key={i}><a href={d.url} target="_blank" rel="noreferrer">{d.name}</a></p>)}<h3><UiText>{"Section 9 — Official use only"}</UiText></h3><p><UiText>{"These fields are restricted to administrators. Save the official record here; use the admission actions below separately to approve access or request amendments."}</UiText></p><form className="official-use-form" onSubmit={save}><fieldset disabled={readOnly}><label><UiText>{"Application number (automatic)"}</UiText><input value={applicationNumber} readOnly /></label>{loaded ? <FormFields fields={officialFields} values={details} onChange={(n, v) => setDetails(old => ({
          ...old,
          [n]: v
        }))} /> : <p><UiText>{"Loading official record…"}</UiText></p>}{message && <p role="status"><UiText>{message}</UiText></p>}<button className="button dark" disabled={readOnly || !loaded || busy}><UiText>{busy ? 'Saving…' : 'Save official record'}</UiText></button></fieldset></form></section>;
}
