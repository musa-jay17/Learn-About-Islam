'use client';

import { Text as UiText, LocalizedOption } from "../../components/LanguageProvider";
import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../../lib/supabase';
import AdminWorkspaceNav from '../../components/AdminWorkspaceNav';
export default function PaymentCodes() {
  const [session, setSession] = useState<Session | null>(null),
    [records, setRecords] = useState<any[]>([]),
    [code, setCode] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({
      data
    }) => {
      setSession(data.session);
      if (data.session) load(data.session);
    });
  }, []);
  async function load(s = session) {
    if (!s) return;
    const r = await fetch('/api/admin/payment-codes', {
        headers: {
          authorization: `Bearer ${s.access_token}`
        }
      }),
      d = await r.json();
    if (!r.ok) setError(d.error);else setRecords(d.records);
  }
  async function issue(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!session) return;
    setBusy(true);
    setError('');
    setCode('');
    const form = e.currentTarget,
      f = new FormData(form);
    try {
      const r = await fetch('/api/admin/payment-codes', {
          method: 'POST',
          headers: {
            authorization: `Bearer ${session.access_token}`,
            'content-type': 'application/json'
          },
          body: JSON.stringify({
            email: f.get('email'),
            reference: f.get('reference'),
            paymentConfirmed: f.get('confirmed') === 'yes'
          })
        }),
        d = await r.json();
      if (!r.ok) throw Error(d.error);
      setCode(d.code);
      form.reset();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not issue code.');
    } finally {
      setBusy(false);
    }
  }
  async function revoke(id: string) {
    if (!session || !window.confirm('Revoke this code and its future form access? Existing submitted records stay preserved.')) return;
    const r = await fetch('/api/admin/payment-codes', {
      method: 'PATCH',
      headers: {
        authorization: `Bearer ${session.access_token}`,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        id
      })
    });
    if (!r.ok) setError((await r.json()).error);else await load();
  }
  if (!session) return <main className="student-gate"><h1><UiText>{"Admin sign-in required"}</UiText></h1><a href="/admin"><UiText>{"Go to admin login"}</UiText></a></main>;
  return <main className="admin-content"><AdminWorkspaceNav active="/admin/payment-codes" /><h1><UiText>{"Payment access codes"}</UiText></h1><p><UiText>{"Manual verification only. Issue a code after receiving NLe 1,000 including books. This records a confirmed payment; it does not charge the applicant or reopen admissions."}</UiText></p>{error && <p className="form-error" role="alert"><UiText>{error}</UiText></p>}<form className="instructor-form" onSubmit={issue}><label><UiText>{"Applicant’s account email"}</UiText><input name="email" type="email" required /></label><label><UiText>{"Receipt / payment reference"}</UiText><input name="reference" minLength={3} maxLength={180} required /></label><label><input name="confirmed" type="checkbox" value="yes" required /><UiText>{" I have verified receipt of NLe 1,000."}</UiText></label><button className="button dark" disabled={busy}><UiText>{busy ? 'Issuing...' : 'Issue access code'}</UiText></button></form>{code && <div className="workspace-readiness"><strong><UiText>{"Copy this code now. It is shown once."}</UiText></strong><p><code>{code}</code></p><p><UiText>{"Give it privately to the paying applicant. It is tied to the email you entered."}</UiText></p></div>}<h2><UiText>{"Issued codes"}</UiText></h2>{!records.length && <p><UiText>{"No codes issued."}</UiText></p>}{records.map(r => <article key={r.id} className="payment-record"><strong>{r.applicantEmail}</strong><p>{r.paymentReference}<UiText>{" · NLe "}</UiText>{r.amount} · <UiText>{r.revokedAt ? 'Revoked' : r.redeemedAt ? 'Redeemed' : 'Unused'}</UiText></p>{!r.revokedAt && <button onClick={() => revoke(r.id)}><UiText>{"Revoke code"}</UiText></button>}</article>)}</main>;
}
