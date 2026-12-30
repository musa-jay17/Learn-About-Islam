"use client";
import { useState } from "react";
import { supabase } from "../../lib/supabase";
export default function ForgotPassword() {
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setError("");
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
      if (error) setError(error.message);
      else setMessage("If an account exists for this email, recovery instructions will arrive shortly. Use the newest email.");
    } catch { setError("Recovery is temporarily unavailable. Please try again."); }
    finally { setBusy(false); }
  }
  return <main className="admin-login"><form onSubmit={submit}><p className="section-label">Account recovery</p><h1>Reset your password</h1><p>Students, instructors and administrators can recover their accounts here.</p><label>Account email<input name="email" type="email" required autoComplete="email" /></label>{error && <p className="form-error">{error}</p>}{message && <p className="auth-message">{message}</p>}<button className="button dark" disabled={busy}>{busy ? "Sending..." : "Send recovery instructions"}</button><a href="/reset-password">Enter a recovery code</a><a href="/portal">Back to portal</a></form></main>;
}
