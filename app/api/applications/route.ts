import { ADMISSIONS_OPEN } from "../../../lib/admission-status";
import { api, ApiError, backend, rows, snakeRow } from "../../../lib/backend";
import { uploadPrivate, removePrivate } from "../../../lib/content-server";
import { isAdmin, verifySupabaseRequest } from "../../../lib/supabase-server";

import { collectAnswers, validateAnswers } from "../../../lib/application-form.mjs";
import { admissionProgrammeNames } from "../../../lib/admissions-2027";
const programs = new Set<string>(admissionProgrammeNames);
const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function clean(form: FormData, name: string, max = 180) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export const GET = api(async function GET(request:Request){
  const user=await verifySupabaseRequest(request);
  if(!isAdmin(user))return Response.json({error:"Administrator access required."},{status:403});
  const applications=await rows(backend(request).from("lai_applications").select("*").order("created_at",{ascending:false}).limit(250));
  return Response.json({applications});
});

export const POST = api(async function POST(request: Request) {
  let photoKey: string | null = null;
  let savedApplication=false;
  const uploaded:string[]=[];
  try {
    const authenticatedUser = await verifySupabaseRequest(request);
    if (!authenticatedUser?.email || !authenticatedUser.email_confirmed_at) return Response.json({ error: "Confirm your email before applying." }, { status: 401 });
    const normalizedEmail = authenticatedUser.email.trim().toLowerCase();
    const [existingApplication] = await rows(backend(request).from("lai_applications").select("reference,status,photo_key,religious_responses").eq("submitted_by_id",authenticatedUser.id).eq("is_current",true).limit(1));
    if (existingApplication && existingApplication.status !== "amendment_requested") {
      return Response.json({ error: "An application already exists for this email address.", reference: existingApplication.reference, status: existingApplication.status }, { status: 409 });
    }
    const testPermission=await backend(request).rpc('lai_admission_test_access');
    const acceptanceTest=!testPermission.error&&testPermission.data===true;
    if(!ADMISSIONS_OPEN&&!acceptanceTest&&!existingApplication)return Response.json({error:"New applications are temporarily paused while the institute completes portal testing."},{status:503});
    if(!existingApplication){const access=await backend(request).rpc('lai_has_application_access');if(access.error)throw new ApiError(503,'Could not verify payment access.');if(access.data!==true)throw new ApiError(403,'Redeem your payment access code before applying.');}
    const form = await request.formData();
    const answers=collectAnswers(form);
    const validation=validateAnswers(answers);
    if(validation||form.get("dataConsent")!=="yes") return Response.json({error:validation||"Accept the data consent."},{status:400});
    const firstName = clean(form, "firstName", 80);
    const otherNames = clean(form, "otherNames", 100);
    const surname = clean(form, "surname", 80);
    const contact = clean(form, "contact", 160);
    const program = clean(form, "program", 120);
    const age = Number(clean(form, "age", 3));
    const declaration = clean(form, "declaration", 10);
    if (!firstName || !surname || !contact || !programs.has(program) || !Number.isInteger(age) || age < 17 || age > 100 || declaration !== "yes") {
      return Response.json({ error: "Applicants must be 17 or above. Select a 2027 programme, complete every required field and accept the declaration." }, { status: 400 });
    }

    const photo = form.get("photo");
    if (!(photo instanceof File) || !imageTypes.has(photo.type) || photo.size > 5 * 1024 * 1024) {
      return Response.json({ error: "Add a JPG, PNG or WebP passport photo smaller than 5 MB." }, { status: 400 });
    }
    photoKey = `applications/${authenticatedUser.id}/${crypto.randomUUID()}-${photo.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    await uploadPrivate(request, photoKey, photo);

    let previousDocs:any[]=[];try{previousDocs=JSON.parse(existingApplication?.religiousResponses||'{}').supportingDocuments||[]}catch{}
    const files=form.getAll('supportingDocuments').filter((v):v is File=>v instanceof File&&v.size>0);
    const types=new Set(['application/pdf',...imageTypes]);
    if(files.length+previousDocs.length>10||files.some(f=>!types.has(f.type)||f.size>5*1024*1024))throw new ApiError(400,'Supporting documents must be PDF or images, maximum 10 files of 5 MB each.');
    const supportingDocuments=[...previousDocs];
    for(const f of files){const key=`application-documents/${authenticatedUser.id}/${crypto.randomUUID()}-${f.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;await uploadPrivate(request,key,f);uploaded.push(key);supportingDocuments.push({key,name:f.name.slice(0,180),type:f.type});}
    const religiousResponses=JSON.stringify({...answers,dataConsent:true,declaration:true,supportingDocuments,acceptanceTest});
    let reference = `LAI-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
    const payload = {
      reference, firstName, otherNames, surname,
      fullName: [firstName, otherNames, surname].filter(Boolean).join(" "),
      motherName: clean(form, "motherName"), fatherName: clean(form, "fatherName"),
      nationality: clean(form, "nationality", 80), gender: clean(form, "gender", 20),
      maritalStatus: clean(form, "maritalStatus", 30), occupation: clean(form, "occupation"),
      contact, address: clean(form, "address", 300), age, program,
      islamicEducationLevel: clean(form, "islamicEducationLevel", 30),
      islamicSchoolType: clean(form, "islamicSchoolType", 30),
      islamicSchoolName: clean(form, "islamicSchoolName"),
      englishEducationLevel: clean(form, "englishEducationLevel", 30),
      englishSchoolName: clean(form, "englishSchoolName"),
      religiousResponses, photoKey, message: clean(form, "message", 4000),
      submittedById: authenticatedUser.id, submittedByEmail: normalizedEmail, createdAt: new Date(),
    };
    const [saved] = await rows(backend(request).rpc("lai_submit_application", {p_record:snakeRow(payload)}));
    reference=saved.reference;
    savedApplication=true;
    if(existingApplication?.photoKey)await removePrivate(request,existingApplication.photoKey).catch(()=>undefined);
    return Response.json({ reference }, { status: 201 });
  } catch (error) {
    if(!savedApplication)for(const key of uploaded)await removePrivate(request,key).catch(()=>undefined);
    if (!savedApplication&&photoKey) await removePrivate(request, photoKey).catch(() => undefined);
    throw error;
  }
});
