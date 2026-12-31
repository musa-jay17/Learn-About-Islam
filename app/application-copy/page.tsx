'use client';

import { Text as UiText, LocalizedOption, useLanguage } from "../components/LanguageProvider";
import {translatedAnswer} from '../../lib/translations.mjs';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formSections, programmeQuestions, documentChecklist, declarationText } from '../../lib/application-form.mjs';
export default function ApplicationCopy() {
  const {language}=useLanguage();
  const [data, setData] = useState<any>(null),
    [error, setError] = useState('');
  useEffect(() => {
    supabase.auth.getSession().then(async ({
      data
    }) => {
      if (!data.session) {
        setError('Sign in with your applicant account to view your completed application.');
        return;
      }
      try {
        const r = await fetch('/api/application-copy', {
            headers: {
              authorization: `Bearer ${data.session.access_token}`
            }
          }),
          result = await r.json();
        if (!r.ok) throw Error(result.error);
        setData(result);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load application.');
      }
    });
  }, []);
  if (!data) return <main className="student-gate"><h1><UiText>{"Completed application"}</UiText></h1><p><UiText>{error || 'Loading your application...'}</UiText></p><a href="/admission"><UiText>{"Applicant sign-in"}</UiText></a></main>;
  const a = data.application,
    v = {
      ...a,
      ...data.answers
    };
  const fields = (list: any[]) => <dl className="print-fields">{list.map(f => <div key={f.name}><dt><UiText>{f.label}</UiText></dt><dd dir="auto">{translatedAnswer(f,v[f.name],language) || '—'}</dd></div>)}</dl>;
  return <main className="completed-application"><div className="print-actions"><a href="/student"><UiText>{"Back to student portal"}</UiText></a><button className="button dark" onClick={() => window.print()}><UiText>{"Print / Save as PDF"}</UiText></button><p><UiText>{"This is your submitted application. Admission decisions and student numbers are separate. Official Use Only records remain in the administrator area."}</UiText></p></div><article><header className="word-form-heading"><img className="application-crest" src="/images/lai-logo-2026.jpg" alt="LAI logo" width="100" height="110" /><h1><UiText>{"LEARN ABOUT ISLAM INSTITUTE (LAI)"}</UiText></h1><p><UiText>{"Ma’had Ta’allum al-Islam · Application for admission"}</UiText></p><p><strong><UiText>{"Application number: "}</UiText><bdi dir="ltr">{a.reference}</bdi></strong></p><p>{a.fullName}<UiText>{" · Submitted "}</UiText>{new Date(a.createdAt).toLocaleDateString()}</p>{data.photoUrl && <img className="applicant-passport" src={data.photoUrl} alt="Applicant passport photograph" width="100" />}</header>{formSections.slice(0, 4).map(s => <section key={s.title}><h2><UiText>{s.title}</UiText></h2>{fields(s.fields)}</section>)}<section><h2><UiText>{"Section 4 — Programme-specific information"}</UiText></h2><h3><UiText>{a.program}</UiText></h3>{fields((programmeQuestions as Record<string, any[]>)[a.program] || [])}</section>{formSections.slice(4).map(s => <section key={s.title}><h2><UiText>{s.title}</UiText></h2>{s.note && <p><UiText>{s.note}</UiText></p>}{fields(s.fields)}</section>)}<section><h2><UiText>{"Section 6 — Documents checklist"}</UiText></h2>{fields(documentChecklist.map((label, i) => ({
          label,
          name: 'document' + i,options:['Attached','Pending','Not applicable']
        })))}<p><UiText>{"Supporting documents: "}</UiText>{(data.answers.supportingDocuments || []).map((d: any) => d.name).join(', ') || <UiText>{'None recorded'}</UiText>}</p></section><section><h2><UiText>{"Section 7 — Applicant’s personal statement"}</UiText></h2><p className="print-long-answer">{a.message || '—'}</p></section><section><h2><UiText>{"Section 8 — Declaration and consent"}</UiText></h2><p><UiText>{declarationText}</UiText></p><p><UiText>{"Declaration accepted: "}</UiText><UiText>{data.answers.declaration ? 'Yes' : 'Not recorded in historical data'}</UiText><UiText>{" · Data consent: "}</UiText><UiText>{data.answers.dataConsent ? 'Yes' : 'Not recorded in historical data'}</UiText></p>{fields([{
          name: 'applicantSignature',
          label: 'Applicant’s typed signature'
        }, {
          name: 'signatureDate',
          label: 'Signature date'
        }, {
          name: 'guardianConsentName',
          label: 'Parent/guardian name'
        }, {
          name: 'guardianSignature',
          label: 'Parent/guardian typed signature'
        }, {
          name: 'guardianConsentRelationship',
          label: 'Relationship'
        }, {
          name: 'guardianConsentContact',
          label: 'Parent/guardian contact'
        }, {
          name: 'guardianSignatureDate',
          label: 'Parent/guardian signature date'
        }])}<p><UiText>{"Applicant’s handwritten signature (if required): ________________________"}</UiText></p></section></article></main>;
}
