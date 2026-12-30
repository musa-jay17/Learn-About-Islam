'use client';

import { Text as UiText, LocalizedOption, useLanguage } from "./LanguageProvider";
import { ADMISSIONS_OPEN } from "../../lib/admission-status";
import { useState } from 'react';
export default function SiteHeader() {
  const {t}=useLanguage();
  const [open, setOpen] = useState(false);
  return <header className="nav-wrap site-header"><a className="brand" href="/" aria-label="Learn About Islam Institute home"><span className="brand-mark" aria-hidden="true"><UiText>{"LAI"}</UiText></span><span><UiText>{"Learn About Islam Institute"}</UiText><small><UiText>{"Ma’had Ta’allum al-Islam"}</UiText></small></span></a><button className="menu-button" aria-label={t(open ? 'Close navigation' : 'Open navigation')} aria-expanded={open} aria-controls="site-navigation" onClick={() => setOpen(!open)}><span /><span /><span /></button><nav id="site-navigation" aria-label="Main navigation" className={open ? 'nav-links open' : 'nav-links'}><a href="/about" onClick={() => setOpen(false)}><UiText>{"About"}</UiText></a><a href="/departments" onClick={() => setOpen(false)}><UiText>{"Departments"}</UiText></a><a href="/administration" onClick={() => setOpen(false)}><UiText>{"Administration"}</UiText></a><a href="/#contact" onClick={() => setOpen(false)}><UiText>{"Contact"}</UiText></a><a href="/portal" onClick={() => setOpen(false)}><UiText>{"Portal"}</UiText></a><a className="portal-link" href="/admission"><UiText>{ADMISSIONS_OPEN ? "Apply" : "Admissions preview"}</UiText></a></nav></header>;
}
