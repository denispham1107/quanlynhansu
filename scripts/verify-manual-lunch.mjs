import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const crypto = require("node:crypto");
const { parseManualLunch, manualLunchDocuments } = require("../functions/manual-lunch.js");
const source = readFileSync(new URL("../functions/index.js", import.meta.url), "utf8");
const valid = { date: "2026-11-26", time: "13:05", minutes: 75,
  employeeUids: ["employee2", "employee1"], requestId: "request_1234567890" };
assert.equal(parseManualLunch(valid).atMs, Date.parse("2026-11-26T06:05:00Z"));
assert.equal(parseManualLunch({ ...valid, date: "2024-02-29" }).date, "2024-02-29");
for (const invalid of [{ date: "2026-02-29" }, { time: "24:00" }, { time: "1:05 PM" },
  { minutes: 0 }, { minutes: -5 }, { minutes: 10081 }, { minutes: 1.5 },
  { employeeUids: [] }, { employeeUids: ["employee1", "employee1"] },
  { employeeUids: ["users/other"] }, { requestId: "" }]) {
  assert.throws(() => parseManualLunch({ ...valid, ...invalid }));
}
class Stamp {
  constructor(ms) { this.ms = ms; }
  toMillis() { return this.ms; }
  static now() { return new Stamp(Date.parse("2026-11-27T06:00:00Z")); }
  static fromMillis(ms) { return new Stamp(ms); }
}
class HttpsError extends Error { constructor(code, message) { super(message); this.code = code; } }
const docs = new Map([
  ["users/employee1", { role: "employee", name: "AI" }],
  ["users/employee2", { role: "employee", name: "AI 1" }],
  ["tasks/current", { status: "doing", assignedToUid: "employee1" }]
]);
const snapshot = (path) => ({ id: path.split("/").at(-1), exists: docs.has(path), data: () => docs.get(path) });
const exports = {};
vm.runInNewContext(source.slice(source.indexOf("exports.createCompletedLunchBreaks ="),
  source.indexOf("exports.convertInvalidTaskHistoryToLunchBreak =")), {
  exports, crypto, parseManualLunch, manualLunchDocuments, REGION: "test", HttpsError, Timestamp: Stamp,
  WORK_SUPERVISION_LUNCH_TOTAL_MINUTES: 30,
  workOrderSettingsPassword: { value: () => "test-secret" },
  onCall: (_options, handler) => handler,
  assertAuthenticated: (req) => { if (!req.auth) throw new HttpsError("unauthenticated", "auth"); return req.auth.uid; },
  assertAdmin: async (uid) => { if (uid !== "admin") throw new HttpsError("permission-denied", "admin"); return { name: "Admin" }; },
  verifyAuthorizationToken: (token) => { if (token !== "valid") throw new HttpsError("permission-denied", "session"); },
  db: { doc: (path) => path, runTransaction: async (handler) => {
    const writes = []; let writing = false;
    const transaction = {
      get: async (path) => { assert.equal(writing, false); return snapshot(path); },
      getAll: async (...paths) => { assert.equal(writing, false); return paths.map(snapshot); },
      create: (path, data) => { writing = true; assert.ok(!docs.has(path)); writes.push([path, data]); }
    };
    const result = await handler(transaction);
    writes.forEach(([path, data]) => docs.set(path, data));
    return result;
  } }
});
const request = (data = valid, uid = "admin", token = "valid") => ({ auth: { uid }, data: { ...data, authorizationToken: token } });
const call = exports.createCompletedLunchBreaks;
await assert.rejects(call(request(valid, "employee1")), { code: "permission-denied" });
await assert.rejects(call(request(valid, "admin", "expired")), { code: "permission-denied" });
await assert.rejects(call(request({ ...valid, date: "2026-11-28" })), { code: "invalid-argument" });
await assert.rejects(call(request({ ...valid, employeeUids: ["employee1", "missing"] })), { code: "failed-precondition" });
assert.equal(docs.size, 3, "A bad employee must leave no partially created records");
const created = await call(request());
assert.equal(created.createdCount, 2);
const tasks = [...docs].filter(([path]) => path.startsWith("tasks/manualLunch_")).map(([, data]) => data);
assert.equal(tasks.length, 2);
for (const task of tasks) {
  assert.equal(task.status, "completed");
  assert.equal(task.title, "Phiếu nghỉ trưa");
  assert.equal(task.isLunchBreak, true);
  assert.equal(task.actualMinutes, 75);
  assert.equal(task.accumulatedWorkedMs, 75 * 60000);
  assert.equal(task.approvedAt.toMillis(), Date.parse("2026-11-26T06:05:00Z"));
  assert.equal(task.createdAt.toMillis(), task.approvedAt.toMillis());
  assert.equal(task.taskDate, "2026-11-26");
}
const size = docs.size;
assert.equal((await call(request())).alreadyCreated, true);
assert.equal(docs.size, size, "Lost response retry must not double lunch credit");
await assert.rejects(call(request({ ...valid, minutes: 76 })), { code: "already-exists" });
await call(request({ ...valid, minutes: 15, requestId: "second_request_123456" }));
const employeeTasks = [...docs].filter(([path, task]) => path.startsWith("tasks/") && task.isLunchBreak && task.assignedToUid === "employee1");
assert.equal(employeeTasks.reduce((total, [, task]) => total + task.actualMinutes, 0), 90);
assert.equal(docs.get("tasks/current").status, "doing");
assert.ok(![...docs.keys()].some((path) => path.startsWith("notifications/")));
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const report = { classList: { add() {}, remove() {} }, innerHTML: "" };
const reportContext = vm.createContext({
  state: { adminStatusFilter: "completed", adminCompletedTypeFilter: "lunch_break" },
  els: { adminCompletedTypeReport: report },
  isLunchBreakTask: (task) => task.isLunchBreak === true,
  isHotelTask: (task) => task.isHotel === true,
  isShipTask: (task) => task.isShip === true,
  getEmployeeDisplayNameByUid: (_uid, name) => name,
  escapeHtml: (value) => value, formatMinutes: (value) => `${value} phút`
});
for (const [start, end] of [
  ["function getCompletedTaskGroup(", "function getCompletedTypeFilterLabel("],
  ["function getCompletedReportTitle(", "function hasTaskTimeExtensions("],
  ["function renderCompletedTypeReport(", "function updateCompletedTypeFilterVisibility("]
]) vm.runInContext(app.slice(app.indexOf(start), app.indexOf(end)), reportContext);
const recorded = [...docs].filter(([path, task]) => path.startsWith("tasks/") && task.isLunchBreak).map(([, task]) => task);
reportContext.tasks = [...recorded, { isLunchBreak: true, status: "completed", assignedToUid: "employee1", assignedToName: "AI", actualMinutes: 20 }];
vm.runInContext("renderCompletedTypeReport(tasks)", reportContext);
assert.match(report.innerHTML, /AI: 110 phút/);
assert.match(report.innerHTML, /AI 1: 90 phút/);
assert.equal(reportContext.getCompletedTaskGroup(tasks[0]), "lunch_break");
// Run the real trigger handlers with a guard that fails on any attempted side effect.
for (const name of ["monitorWorkSupervisionOnTaskChange", "reconcileTaskQueueOnChange", "monitorWorkSupervisionOnWorkOrderChange", "syncHotelBudgetAndOvertimeLunch"]) {
  const start = source.indexOf(`exports.${name} =`);
  const end = source.indexOf("\n});", start) + 4;
  const triggers = {};
  vm.runInNewContext(source.slice(start, end), {
    exports: triggers, onDocumentWritten: (_options, handler) => handler, REGION: "test"
  });
  for (const [before, after] of [[null, tasks[0]], [tasks[0], tasks[0]], [tasks[0], null]]) {
    const snap = (data) => ({ exists: Boolean(data), data: () => data });
    await triggers[name]({ params: { taskId: "manual", workOrderId: "manual" }, data: { before: snap(before), after: snap(after) } });
  }
}
console.log("PASS manual lunch: admin/session, dates, completed records, cumulative time, atomic employees, retry deduplication, no notifications or active-task side effects");
