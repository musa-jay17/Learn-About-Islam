'use client';

import { Text as UiText, LocalizedOption } from "../../components/LanguageProvider";
import AdminWorkspaceNav from '../../components/AdminWorkspaceNav';
import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../../lib/supabase';
import { useAdminAccess } from '../../../lib/useAdminAccess';
import SubmissionReview from '../../components/SubmissionReview';
export default function AdminSubmissions() {
  const [session, setSession] = useState<Session | null>(null),
    [items, setItems] = useState<any[]>([]),
    [error, setError] = useState('');
  const access = useAdminAccess(session);
  useEffect(() => {
    supabase.auth.getSession().then(({
      data
    }) => setSession(data.session));
  }, []);
  useEffect(() => {
    if (!access.isAdmin || !session) return;
    fetch('/api/admin/submissions', {
      headers: {
        authorization: 'Bearer ' + session.access_token
      }
    }).then(async r => {
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setItems(d.submissions);
    }).catch(e => setError(e.message));
  }, [session, access.isAdmin]);
  if (access.loading) return <main className="student-loading"><UiText>{"Checking administrator access…"}</UiText></main>;
  if (!session || !access.isAdmin) return <main className="student-gate"><h1><UiText>{"Admin sign-in required"}</UiText></h1><a className="button dark" href="/admin"><UiText>{"Go to admin login"}</UiText></a></main>;
  return <main className="admin-workspace"><AdminWorkspaceNav active="/admin/submissions" /><header><a href="/admin"><UiText>{"Applications"}</UiText></a><h1><UiText>{"Assignment submissions"}</UiText></h1><a href="/admin/grades"><UiText>{"Grades"}</UiText></a></header>{error && <p className="form-error"><UiText>{error}</UiText></p>}<SubmissionReview submissions={items} token={session.access_token} /></main>;
}
