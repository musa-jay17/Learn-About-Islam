"use client";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
export function useAdminAccess(session: Session | null) {
  const [access, setAccess] = useState({ isAdmin: false, loading: false, token: "" });
  const token = session?.access_token ?? "";
  useEffect(() => {
    let cancelled = false;
    if (!token) { setAccess({ isAdmin: false, loading: false, token: "" }); return; }
    setAccess({ isAdmin: false, loading: true, token });
    fetch("/api/session", { headers: { authorization: `Bearer ${token}` } })
      .then(async response => ({ ok: response.ok, data: await response.json() }))
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (ok && data.isAdministrator === true && data.mfaRequired === true && data.isAdmin !== true) window.location.replace('/admin/security');
        setAccess({ isAdmin: ok && data.isAdmin === true, loading: false, token });
      })
      .catch(() => { if (!cancelled) setAccess({ isAdmin: false, loading: false, token }); });
    return () => { cancelled = true; };
  }, [token]);
  return { isAdmin: access.token === token && access.isAdmin, loading: Boolean(token) && (access.token !== token || access.loading) };
}
