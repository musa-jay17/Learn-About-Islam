"use client";

import { Text as UiText, LocalizedOption } from "../components/LanguageProvider";
import { useState } from "react";
import { supabase } from "../../lib/supabase";
export default function ForgotPassword() {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    try {
      const {
        error
      } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`
      });
      if (error) setError(error.message);else setMessage("If an account exists for this email, recovery instructions will arrive shortly. Use the newest email.");
    } catch {
      setError("Recovery is temporarily unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return <main className="admin-login"><form onSubmit={submit}><p className="section-label"><UiText>{"Account recovery"}</UiText></p><h1><UiText>{"Reset your password"}</UiText></h1><p><UiText>{"Students, instructors and administrators can recover their accounts here."}</UiText></p><label><UiText>{"Account email"}</UiText><input name="email" type="email" required autoComplete="email" /></label>{error && <p className="form-error"><UiText>{error}</UiText></p>}{message && <p className="auth-message"><UiText>{message}</UiText></p>}<button className="button dark" disabled={busy}><UiText>{busy ? "Sending..." : "Send recovery instructions"}</UiText></button><a href="/reset-password"><UiText>{"Enter a recovery code"}</UiText></a><a href="/portal"><UiText>{"Back to portal"}</UiText></a></form></main>;
}
