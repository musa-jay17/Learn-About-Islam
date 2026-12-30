import test from "node:test";
import assert from "node:assert/strict";
import { normalizeRow, prepareSnapshot, safeFilePath } from "../scripts/migration-lib.mjs";
test("legacy timestamp and boolean values preserve their meaning", () => {
  assert.deepEqual(normalizeRow({ createdAt: 1767225600, dueDate: null, completed: 0, email: "TEST@EXAMPLE.COM" }), { created_at: "2026-01-01T00:00:00.000Z", due_date: null, completed: false, email: "test@example.com" });
  assert.throws(() => normalizeRow({ completed: "false" }));
  assert.throws(() => normalizeRow({ createdAt: "not-a-date" }));
});
test("backup files cannot escape their destination directory", () => {
  for (const key of ["../secret", "/absolute", "C:/secret", "a/../../b", "a\\b", "a//b"]) assert.throws(() => safeFilePath("./backup", key));
  assert.ok(safeFilePath("./backup", "applications/user/photo.jpg").endsWith("photo.jpg"));
});
test("missing or unmatched accounts stop import before changing any data", () => {
  const empty = { version: 1, applications: [], instructors: [], enrollments: [], courseContent: [], grades: [], progress: [] };
  assert.throws(() => prepareSnapshot({ ...empty, applications: [{ id: 1, submittedById: "missing", submittedByEmail: "x@example.test" }] }, [], []), /Unmatched Auth identity/);
  assert.throws(() => prepareSnapshot({ ...empty, enrollments: undefined }, [], []), /Missing export table/);
});

test("approved verified-account relinking preserves duplicate applications as history", () => {
  const oldId="00000000-0000-4000-8000-000000000010",currentId="00000000-0000-4000-8000-000000000002";
  const email="student@example.test",users=[{id:currentId,email,email_confirmed_at:"2026-01-01T00:00:00Z"}];
  const a={firstName:"Sample",surname:"Student",age:20,contact:"000000",program:"Foundation",status:"approved",submittedByEmail:email};
  const snapshot={version:1,applications:[{...a,id:1,reference:"OLD-1",submittedById:oldId,createdAt:"2026-01-01T00:00:00Z",photoKey:"applications/original.jpg"},{...a,id:2,reference:"OLD-2",submittedById:currentId,createdAt:"2026-01-02T00:00:00Z"}],enrollments:[{id:1,userId:oldId,email,program:"Foundation",applicationId:1,status:"active",enrolledAt:"2026-01-01T00:00:00Z"},{id:2,userId:currentId,email,program:"Foundation",applicationId:2,status:"active",enrolledAt:"2026-01-02T00:00:00Z"}],instructors:[],courseContent:[],grades:[],progress:[]};
  assert.throws(()=>prepareSnapshot(snapshot,users,[{title:"Foundation",courses:[]}]),/Unmatched Auth identity/);
  const result=prepareSnapshot(snapshot,users,[{title:"Foundation",courses:[]}],{identityMap:{[oldId]:currentId}});
  assert.equal(result.relinkedRecords,2);assert.equal(result.historicalApplications,1);assert.equal(result.historicalEnrollments,1);
  assert.equal(result.data.applications[0].id,1);assert.equal(result.data.applications[0].superseded_by,2);assert.equal(result.data.applications[0].photo_key,"applications/original.jpg");
  assert.equal(result.data.applications[1].is_current,true);assert.equal(result.data.enrollments[0].status,"inactive");assert.equal(result.data.enrollments[1].status,"active");
  assert.throws(()=>prepareSnapshot(snapshot,[{id:currentId,email}],[{title:"Foundation",courses:[]}],{identityMap:{[oldId]:currentId}}),/email-confirmed/);
});
