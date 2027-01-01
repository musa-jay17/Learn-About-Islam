'use client';
import{useEffect}from'react';
import type{Session}from'@supabase/supabase-js';
import{supabase}from'./supabase';
export function useDashboardPreview(session:Session|null,view:'administration'|'instructor'|'student'){
 useEffect(()=>{let cancelled=false;if(!session)return;
 supabase.rpc('lai_is_dashboard_reviewer').then(({data,error})=>{if(!cancelled&&!error&&data===true)window.location.replace('/review?view='+view)});
 return()=>{cancelled=true};
 },[session?.access_token,view]);
}
