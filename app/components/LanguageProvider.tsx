'use client';
import {createContext,useContext,useEffect,useState,type ReactNode,Children,type ComponentProps} from 'react';
import {translate,localizedOption} from '../../lib/translations.mjs';
type Language='en'|'ar';
const Context=createContext({language:'en' as Language,setLanguage:(_value:Language)=>{},t:(value:string)=>value});
export function LanguageProvider({children,initialLanguage='en'}:{children:ReactNode;initialLanguage?:Language}){const[language,setLanguage]=useState<Language>(initialLanguage);useEffect(()=>{document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';document.cookie=`lai-language=${language}; Path=/; Max-Age=31536000; SameSite=Lax`},[language]);return <Context.Provider value={{language,setLanguage,t:(value:string)=>translate(value,language)}}>{children}</Context.Provider>}
export function useLanguage(){return useContext(Context)}
export function Text({children}:{children:ReactNode}){const{t}=useLanguage();return <>{typeof children==='string'?t(children):children}</>}
export function LocalizedOption({children,value,...props}:ComponentProps<'option'>){const{language}=useLanguage();const caption=Children.toArray(children).map(c=>typeof c==='string'||typeof c==='number'?String(c):'').join('');const option=localizedOption(value??caption,caption,language);return <option {...props} value={option.value}>{option.label}</option>}
export function LanguageSwitcher(){const{language,setLanguage}=useLanguage();return <nav className="language-switcher" aria-label="Language / اللغة"><button type="button" lang="en" dir="ltr" aria-pressed={language==='en'} onClick={()=>setLanguage('en')}>English</button><button type="button" lang="ar" dir="rtl" aria-pressed={language==='ar'} onClick={()=>setLanguage('ar')}>العربية</button></nav>}
