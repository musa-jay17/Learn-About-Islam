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
