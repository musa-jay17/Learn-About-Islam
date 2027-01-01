'use client';

import { Text as UiText, LocalizedOption } from "./LanguageProvider";
import { useEffect, useState } from 'react';
import { ADMISSIONS_OPEN } from '../../lib/admission-status';
export default function ApplicationAccess({
  token,
  onUnlocked
}: {
  token: string;
  onUnlocked?: () => void;
}) {
  const [unlocked, setUnlocked] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch('/api/application-access', {
      headers: {
        authorization: `Bearer ${token}`
      }
    }).then(async r => {
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setUnlocked(d.unlocked);
      if (d.unlocked) onUnlocked?.();
    }).catch(e => setError(e.message));
  }, [token]);
  async function redeem(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const code = String(new FormData(e.currentTarget).get('code') || '');
    try {
      const r = await fetch('/api/application-access', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          code
        })
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setUnlocked(true);
      onUnlocked?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not redeem code.');
    } finally {
      setBusy(false);
    }
  }
  return <section className="payment-access"><p className="section-label"><UiText>{"Manual payment · Form access"}</UiText></p><h2><UiText>{unlocked ? 'Your application form is unlocked' : 'Pay, receive your code, then unlock your form'}</UiText></h2><p><UiText>{"Form price: NLe 1,000 including books. The admissions office verifies your payment and issues a code for your confirmed account email. The code unlocks one applicant account; it does not approve admission."}</UiText></p>{!unlocked ? <form onSubmit={redeem}><label><UiText>{"Payment access code"}</UiText><input dir="ltr" name="code" required autoComplete="off" maxLength={80} /></label><button className="button dark" disabled={busy}><UiText>{busy ? 'Checking...' : 'Unlock form'}</UiText></button></form> : <><p><UiText>{"Your access stays linked to this account. "}</UiText><UiText>{ADMISSIONS_OPEN ? 'You can complete and submit your application online.' : 'New submissions remain paused until the institute reopens admissions.'}</UiText></p></>}{error && <p role="alert" className="form-error"><UiText>{error}</UiText></p>}</section>;
}
