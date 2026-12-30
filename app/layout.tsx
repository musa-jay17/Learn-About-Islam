import type { Metadata } from "next";
import { DM_Sans, Lora } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";
import {LanguageProvider,LanguageSwitcher} from './components/LanguageProvider';

const sans = DM_Sans({ variable: "--font-sans", subsets: ["latin"] });
const serif = Lora({ variable: "--font-serif", subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const origin = `${protocol}://${host}`;
  const title = "Learn About Islam | Islamic Education Institute";
  const description = "Empowering Muslim youths with Islamic knowledge through structured learning and trusted teaching in Freetown, Sierra Leone.";
  return {
    metadataBase: new URL(origin), title, description,
    icons: { icon: "/images/lai-logo-2026.jpg", apple: "/images/lai-logo-2026.jpg" },
    openGraph: { title, description, images: [{ url: `${origin}/og.png`, width: 1728, height: 909, alt: "Learn About Islam" }] },
    twitter: { card: "summary_large_image", title, description, images: [`${origin}/og.png`] },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const cookie=(await headers()).get('cookie')||'';
  const language: 'en'|'ar'=/(?:^|;\s*)lai-language=ar(?:;|$)/.test(cookie)?'ar':'en';
  return <html lang={language} dir={language==='ar'?'rtl':'ltr'}><body className={`${sans.variable} ${serif.variable}`}><LanguageProvider initialLanguage={language}><LanguageSwitcher/>{children}</LanguageProvider></body></html>;
}
