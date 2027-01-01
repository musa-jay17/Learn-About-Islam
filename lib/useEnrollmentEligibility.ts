"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

export type EnrollmentEligibilityStatus = "none" | "new" | "pending" | "amendment_requested" | "approved" | "rejected" | "enrolled";

export function useEnrollmentEligibility(session: Session | null) {
  const [status, setStatus] = useState<EnrollmentEligibilityStatus>("none");
  const [loading, setLoading] = useState(Boolean(session));
  const refresh = useCallback(async () => {
    if (!session) { setStatus("none"); setLoading(false); return; }
    setLoading(true);
    try {
      const response = await fetch("/api/student/eligibility", { headers:{ authorization:`Bearer ${session.access_token}` } });
      const data = await response.json() as { status?:EnrollmentEligibilityStatus };
      setStatus(response.ok ? data.status ?? "none" : "none");
    } finally { setLoading(false); }
  }, [session]);
  useEffect(() => { void refresh(); }, [refresh]);
  return { canEnroll:status === "approved", status, loading, refresh };
}
