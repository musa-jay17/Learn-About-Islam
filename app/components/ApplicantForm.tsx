'use client';

import { Text as UiText, LocalizedOption } from "./LanguageProvider";
import { useState } from 'react';
import FormFields from './FormFields';
import { formSections, programmeQuestions, documentChecklist, declarationText } from '../../lib/application-form.mjs';
export default function ApplicantForm({
  initial = {}
}: {
  initial?: Record<string, any>;
}) {
  const [values, setValues] = useState<Record<string, any>>(initial);
  function change(n: string, v: any) {
    setValues(old => ({
      ...old,
      [n]: v,
      ...(n === 'program' ? Object.fromEntries(Object.values(programmeQuestions).flat().map(f => [f.name, ''])) : {})
    }));
  }
  const extra = (fields: any[]) => <FormFields fields={fields} values={values} onChange={change} />;
  return <><div className="word-form-heading"><img className="application-crest" src="/images/lai-logo-2026.jpg" alt="Learn About Islam Institute logo" width="100" height="110" /><p lang="ar" dir="rtl">مَعْهَدُ تَعَلُّمِ الْإِسْلَامِ</p><h2><UiText>{"LEARN ABOUT ISLAM INSTITUTE (LAI)"}</UiText></h2><p><UiText>{"APPLICATION FOR ADMISSION | 2026/2027 ACADEMIC YEAR"}</UiText></p><p><UiText>{"Knowledge is our Priority"}</UiText></p><div className="application-reference"><span><UiText>{"Application number"}</UiText></span><output dir="ltr">{initial.reference || <UiText>{"Generated automatically after submission"}</UiText>}</output><small><UiText>{"Your unique application number is assigned when you submit successfully. It stays the same if you are asked to amend your application."}</UiText></small></div><p><UiText>{"Complete all applicable sections in BLOCK CAPITALS. Tick the relevant boxes and attach the required documents. Incomplete applications may be returned for clarification. Admission and placement are subject to document verification and any required assessment/interview."}</UiText></p><label><UiText>{"Passport picture"}</UiText><input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required /><small><UiText>{"JPG, PNG or WebP, maximum 5 MB. Upload again when resubmitting an amendment."}</UiText></small></label></div>{formSections.slice(0, 4).map(s => <fieldset key={s.title}><legend><UiText>{s.title}</UiText></legend>{extra(s.fields)}</fieldset>)}<fieldset><legend><UiText>{"Section 4 — Programme-specific information"}</UiText></legend>{values.program ? <><h3><UiText>{values.program}</UiText></h3>{extra((programmeQuestions as Record<string, any[]>)[values.program] || [])}</> : <p><UiText>{"Select your programme above to see its questions."}</UiText></p>}<p><UiText>{"The Institute may conduct an oral reading and Tajweed assessment to determine the appropriate starting level."}</UiText></p></fieldset>{formSections.slice(4).map(s => <fieldset key={s.title}><legend><UiText>{s.title}</UiText></legend><p><UiText>{s.note}</UiText></p>{extra(s.fields)}</fieldset>)}<fieldset><legend><UiText>{"Section 6 — Documents checklist"}</UiText></legend><p><UiText>{"Submit clear photocopies; do not submit irreplaceable originals. Upload supporting documents below, or mark pending/not applicable. The admissions office may ask to inspect originals."}</UiText></p><div className="document-checklist">{documentChecklist.map((d, i) => <label key={d}><span>{i + 1}. <UiText>{d}</UiText></span><select name={'document' + i} value={values['document' + i] || ''} onChange={e => change('document' + i, e.target.value)} required><LocalizedOption value="">Select</LocalizedOption><LocalizedOption>Attached</LocalizedOption><LocalizedOption>Pending</LocalizedOption><LocalizedOption>Not applicable</LocalizedOption></select></label>)}</div><label><UiText>{"Supporting documents"}</UiText><input name="supportingDocuments" type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" /><small><UiText>{"Up to 10 files, 5 MB each. PDF, JPG, PNG or WebP. Previously submitted supporting documents remain attached when you amend your application."}</UiText></small></label><p><UiText>{"For diploma programmes, provide available evidence of prior academic and Islamic/Arabic study. Qur’anic Reading and Tajweed Certificate applicants should be ready for an oral reading/Tajweed placement assessment. Applicants without prior certificates may still apply; LAI will assess and advise on placement. Programme entry requirements are published on the programmes page."}</UiText></p><p><strong><UiText>{"Applicants under 17 are not eligible. The supplied form states that applications by under-17s are not refundable."}</UiText></strong></p></fieldset><fieldset><legend><UiText>{"Section 7 — Applicant’s personal statement"}</UiText></legend><label><UiText>{"In 100–200 words, explain your motivation for joining LAI, your learning goals, and how you intend to contribute positively to the learning environment."}</UiText><textarea dir="auto" name="message" rows={7} maxLength={4000} required defaultValue={initial.message || ''} /></label></fieldset><fieldset><legend><UiText>{"Section 8 — Declaration and consent"}</UiText></legend><p><UiText>{declarationText}</UiText></p><label className="form-check"><input type="checkbox" name="declaration" value="yes" required /><UiText>{"I agree to the declaration above."}</UiText></label><label className="form-check"><input type="checkbox" name="dataConsent" value="yes" required /><UiText>{"I consent to LAI using the information provided for admission, student administration, academic placement, communication and safeguarding purposes, and to keeping it securely with access limited to authorised personnel."}</UiText></label><p><UiText>{"For online submission, type your full name as your signature. A handwritten signature may be requested on the printed form."}</UiText></p>{extra([{
        name: 'applicantSignature',
        label: 'Applicant’s full name / typed signature',
        type: 'text',
        options: [],
        required: true
      }, {
        name: 'signatureDate',
        label: 'Date',
        type: 'date',
        options: [],
        required: true
      }, {
        name: 'guardianConsentName',
        label: 'Parent/guardian name (if applicable)',
        type: 'text',
        options: []
      }, {
        name: 'guardianSignature',
        label: 'Parent/guardian signature / typed name',
        type: 'text',
        options: []
      }, {
        name: 'guardianConsentRelationship',
        label: 'Relationship with applicant',
        type: 'text',
        options: []
      }, {
        name: 'guardianConsentContact',
        label: 'Parent/guardian contact',
        type: 'tel',
        options: []
      }, {
        name: 'guardianSignatureDate',
        label: 'Parent/guardian date',
        type: 'date',
        options: []
      }])}</fieldset></>;
}
