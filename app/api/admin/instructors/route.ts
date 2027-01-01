import { api, ApiError, backend, rows, validId } from "../../../../lib/backend";
import { programs as catalog } from "../../../../lib/programs";
import { isAdmin, verifySupabaseRequest } from "../../../../lib/supabase-server";
async function requireAdmin(request:Request){if(!isAdmin(await verifySupabaseRequest(request)))throw new ApiError(403,"Administrator access required.");}
export const GET=api(async(request:Request)=>{
 await requireAdmin(request);
 return Response.json({instructors:await rows(backend(request).from("lai_instructors").select("*").order("created_at",{ascending:false}))});
});
export const POST=api(async(request:Request)=>{
 await requireAdmin(request);
 const body=await request.json() as {email?:string;fullName?:string;programs?:string[]};
 const email=body.email?.trim().toLowerCase()??"",fullName=body.fullName?.trim()??"";
 const programs=Array.isArray(body.programs)?[...new Set(body.programs)].filter(p=>catalog.some(c=>c.title===p)):[];
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!fullName||!programs.length)throw new ApiError(400,"Name, valid email and at least one programme are required.");
 const [instructor]=await rows(backend(request).from("lai_instructors").upsert({email,full_name:fullName.slice(0,120),programs:JSON.stringify(programs),status:"active"},{onConflict:"email"}).select());
 return Response.json({instructor},{status:201});
});
export const PATCH=api(async(request:Request)=>{
 await requireAdmin(request);
 const body=await request.json() as {id?:number;status?:string},id=validId(body.id);
 if(!["active","inactive"].includes(body.status??""))throw new ApiError(400,"Invalid instructor status.");
 const updated=await rows(backend(request).from("lai_instructors").update({status:body.status}).eq("id",id).select("id"));
 if(!updated.length)throw new ApiError(404,"Instructor not found.");
 return Response.json({ok:true});
});
export const DELETE=api(async(request:Request)=>{
 await requireAdmin(request);
 const body=await request.json() as {id?:number},id=validId(body.id);
 const deleted=await rows(backend(request).from("lai_instructors").delete().eq("id",id).select("id"));
 if(!deleted.length)throw new ApiError(404,"Instructor not found.");
 return Response.json({ok:true});
});
