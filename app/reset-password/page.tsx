"use client";

import { Text as UiText, LocalizedOption } from "../components/LanguageProvider";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
export default function ResetPasswordPage() {
  const [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [success, setSuccess] = useState(false),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({
      data
    }) => setReady(Boolean(data.session)));
    const {
      data
    } = supabase.auth.onAuthStateChange(event => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  async function verifyCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const token = String(form.get("token") ?? "").trim();
    const {
      error
    } = await supabase.auth.verifyOtp({
      email,
      token,
      type: "recovery"
    });
    setBusy(false);
    if (error) setError(error.message);else {
      setReady(true);
      setMessage("Code verified. Set your new password below.");
    }
  }
  async function update(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    if (password !== confirm) {
      setBusy(false);
      return setError("Passwords do not match.");
    }
    const {
      error
    } = await supabase.auth.updateUser({
      password
    });
    setBusy(false);
    if (error) setError(error.message);else {
      setSuccess(true);
      await supabase.auth.signOut();
    }
  }
  return <main className="admin-login"><a className="brand" href="/"><span className="brand-mark"><UiText>{"LAI"}</UiText></span><span><UiText>{"Learn About Islam Institute"}</UiText><small><UiText>{"Ma’had Ta’allum al-Islam"}</UiText></small></span></a>{success ? <div className="reset-success"><span>&#10003;</span><h1><UiText>{"Password updated"}</UiText></h1><p><UiText>{"Your new password is ready to use."}</UiText></p><a className="button dark" href="/portal"><UiText>{"Return to portal"}</UiText></a></div> : ready ? <form onSubmit={update}><p className="section-label"><UiText>{"Final step"}</UiText></p><h1><UiText>{"Set new password"}</UiText></h1>{message && <p className="auth-message"><UiText>{message}</UiText></p>}<p><UiText>{"Choose a strong password with at least eight characters."}</UiText></p><label><UiText>{"New password"}</UiText><input name="password" type="password" minLength={8} required autoComplete="new-password" /></label><label><UiText>{"Confirm password"}</UiText><input name="confirm" type="password" minLength={8} required autoComplete="new-password" /></label>{error && <p className="form-error"><UiText>{error}</UiText></p>}<button className="button dark" disabled={busy}><UiText>{busy ? "Updating..." : "Update password"}</UiText></button></form> : <form onSubmit={verifyCode}><p className="section-label"><UiText>{"Recovery code"}</UiText></p><h1><UiText>{"Verify your account"}</UiText></h1><p><UiText>{"Enter the recovery code from the latest Supabase email. This avoids problems caused by email services opening reset links automatically."}</UiText></p><label><UiText>{"Account email"}</UiText><input name="email" type="email" required /></label><label><UiText>{"Recovery code"}</UiText><input name="token" inputMode="numeric" autoComplete="one-time-code" required placeholder="Enter the code from your email" /></label>{error && <p className="form-error"><UiText>{error}</UiText></p>}<button className="button dark" disabled={busy}><UiText>{busy ? "Verifying..." : "Verify code"}</UiText></button><a href="/forgot-password"><UiText>{"Request a new code"}</UiText></a></form>}</main>;
}
