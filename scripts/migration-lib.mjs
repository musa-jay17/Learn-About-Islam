import { createHash } from "node:crypto";
import path from "node:path";
export const TABLES = ["applications", "instructors", "enrollments", "course_content", "grades", "progress"];
const dates = new Set(["created_at", "enrolled_at", "published_at", "due_date", "completed_at"]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function sha256(data) { return createHash("sha256").update(data).digest("hex"); }
export function safeFilePath(directory, key) {
  if (typeof key !== "string" || !key || key.includes("\\") || key.includes(":") || key.split("/").some(part => !part || part === "." || part === "..")) throw new Error("Unsafe legacy file path.");
  const root = path.resolve(directory), destination = path.resolve(root, key);
  if (!destination.startsWith(root + path.sep)) throw new Error("File path escapes the backup directory.");
  return destination;
}
export function normalizeRow(row) {
  const result = {};
  for (const [key, raw] of Object.entries(row)) {
    const column = key.replace(/[A-Z]/g, c => "_" + c.toLowerCase());
    let value = raw;
    if (dates.has(column) && value != null) {
      const date = new Date(typeof value === "number" && Math.abs(value) < 1e12 ? value * 1000 : value);
      if (!Number.isFinite(date.getTime())) throw new Error("Invalid legacy timestamp.");
      value = date.toISOString();
    }
    if (column === "completed") {
      if (![true, false, 0, 1].includes(value)) throw new Error("Invalid legacy progress flag.");
      value = value === true || value === 1;
    }
    if (["email", "submitted_by_email", "created_by_email"].includes(column) && typeof value === "string") value = value.trim().toLowerCase();
    result[column] = value;
  }
  return result;
}
export function prepareSnapshot(snapshot, users, catalog, { identityMap = {} } = {}) {
  if (snapshot?.version !== 1) throw new Error("Unsupported export version.");
  const data = {};
  for (const table of TABLES) {
    const source = table === "course_content" ? snapshot.courseContent ?? snapshot.course_content : snapshot[table];
    if (!Array.isArray(source)) throw new Error(`Missing export table: ${table}.`);
    data[table] = source.map(normalizeRow).sort((a, b) => a.id - b.id);
    const ids = new Set();
    for (const row of data[table]) {
      if (!Number.isSafeInteger(row.id) || row.id <= 0 || ids.has(row.id)) throw new Error(`Invalid or duplicate ID in ${table}.`);
      ids.add(row.id);
    }
  }
  const byEmail = new Map(users.map(user => [user.email?.trim().toLowerCase(), user]));
  const byId = new Map(users.map(user => [user.id, user]));
  let relinkedRecords = 0;
  function identity(row, idColumn, emailColumn, label) {
    const email = row[emailColumn];
    let user = row[idColumn] ? byId.get(row[idColumn]) : byEmail.get(email);
    if (!user && row[idColumn] && identityMap[row[idColumn]]) {
      user = byId.get(identityMap[row[idColumn]]);
      if (!user || !(user.email_confirmed_at || user.emailConfirmed === true)) throw new Error('Approved identity mapping must target an email-confirmed account.');
      relinkedRecords++;
    }
    if (!user || !uuid.test(user.id) || user.email?.toLowerCase() !== email) throw new Error(`Unmatched Auth identity: ${label} record ${row.id}. Resolve this before importing.`);
    row[idColumn] = user.id;
  }
  const courses = new Map(catalog.map(p => [p.title, new Set(p.courses)]));
  const applicationById = new Map(), applicantIds = new Set(), references = new Set(), enrollmentById = new Map();
  for (const a of data.applications) {
    identity(a, "submitted_by_id", "submitted_by_email", "application");
    if (references.has(a.reference)) throw new Error("Duplicate applications require review before import.");
    applicantIds.add(a.submitted_by_id); references.add(a.reference);
    if (!courses.has(a.program) || !Number.isInteger(a.age) || a.age < 10 || a.age > 100 || !a.first_name?.trim() || !a.surname?.trim() || !a.contact?.trim()) throw new Error(`Incomplete application ${a.id}; correct it before importing.`);
    if (!["new", "approved", "amendment_requested", "rejected"].includes(a.status)) throw new Error(`Unknown application status at ${a.id}.`);
    applicationById.set(a.id, a);
  }
  let historicalApplications = 0, historicalEnrollments = 0;
  const currentApplication = new Map();
  for (const a of [...data.applications].sort((x,y)=>Date.parse(y.created_at)-Date.parse(x.created_at)||y.id-x.id)) {
    const current=currentApplication.get(a.submitted_by_id);
    a.is_current=!current;a.superseded_by=current?.id??null;
    if(current)historicalApplications++;else currentApplication.set(a.submitted_by_id,a);
  }
  let deactivatedEnrollments = 0;
  const enrollmentUsers = new Set();
  for (const e of data.enrollments) {
    identity(e, "user_id", "email", "enrollment");
    const a = applicationById.get(e.application_id);
    if (!a || a.submitted_by_id !== e.user_id || a.program !== e.program) throw new Error(`Enrollment ${e.id} has an inconsistent application or identity.`);
    enrollmentUsers.add(e.user_id);
    if (a.status !== "approved" && e.status === "active") { e.status = "inactive"; deactivatedEnrollments++; }
    enrollmentById.set(e.id, e);
  }
  const currentEnrollment=new Map();
  for(const e of [...data.enrollments].sort((x,y)=>Date.parse(y.enrolled_at)-Date.parse(x.enrolled_at)||y.id-x.id)) {
    const matchesCurrent=currentApplication.get(e.user_id)?.id===e.application_id;
    e.is_current=matchesCurrent&&!currentEnrollment.has(e.user_id);
    if(e.is_current)currentEnrollment.set(e.user_id,e);
    else {historicalEnrollments++;if(e.status==='active'){e.status='inactive';deactivatedEnrollments++;}}
  }
  const contentById = new Map();
  for (const c of data.course_content) {
    if (!courses.get(c.program)?.has(c.course)) throw new Error(`Content ${c.id} has an unknown programme/course.`);
    if (c.external_url) {
      const url = new URL(c.external_url);
      if (url.protocol !== "https:" || url.username || url.password) throw new Error(`Content ${c.id} needs a valid HTTPS resource link.`);
    }
    contentById.set(c.id, c);
  }
  for (const g of data.grades) {
    const e = enrollmentById.get(g.enrollment_id);
    if (!e || !courses.get(e.program)?.has(g.course) || !Number.isInteger(g.score) || !Number.isInteger(g.max_score) || g.max_score < 1 || g.score < 0 || g.score > g.max_score) throw new Error(`Grade ${g.id} needs correction before import.`);
  }
  for (const p of data.progress) {
    const e = enrollmentById.get(p.enrollment_id), c = contentById.get(p.content_id);
    if (!e || !c || e.program !== c.program) throw new Error(`Progress ${p.id} has an inconsistent enrollment or content link.`);
  }
  return { data, deactivatedEnrollments, relinkedRecords, historicalApplications, historicalEnrollments };
}
export function referencedFiles(data) {
  return [...new Set([...data.applications.map(a => a.photo_key), ...data.course_content.map(c => c.file_key)].filter(Boolean))].sort();
}
