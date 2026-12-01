import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const autoSource = app.slice(app.indexOf("function isAdminPageProtectedFromAutomaticNavigation("),
  app.indexOf('\nif ("serviceWorker" in navigator)', app.indexOf("function queuePushTaskOpen(")));
const scrollSource = app.slice(app.indexOf("function scrollToTaskCard("), app.indexOf("async function openNotificationTarget("));
const timers = new Map();
let timerId = 0, navigation = 0, scrolls = 0, panelsClosed = 0, cardExists = true, admin = true;
const view = () => {
  const classes = new Set(["hidden"]);
  return { classList: { contains: (name) => classes.has(name), add: (name) => classes.add(name), remove: (name) => classes.delete(name) } };
};
const els = { imageGalleryView: view(), employeeManagerView: view(), employeeStatusHistoryModal: view(), notificationPanel: view() };
const state = { user: { uid: "admin" }, tasks: [{ id: "submitted", status: "submitted" }],
  adminAutoScrollSubmittedTaskId: "", adminAutoScrollSubmittedTaskTimer: null };
const context = vm.createContext({
  els, state,
  isAdminProfile: () => admin,
  getTaskSubmittedAtMs: () => 1,
  getSafeSelectorValue: (value) => value,
  showTaskInCurrentDashboard: () => { navigation++; },
  closeChatDirectory: () => { panelsClosed++; }, setMobileTopbarMenuOpen() {}, setMobileDataMenuOpen() {},
  document: { querySelector: () => cardExists ? { scrollIntoView: () => { scrolls++; }, classList: { add() {}, remove() {} } } : null },
  window: {
    setTimeout: (callback) => { const id = ++timerId; timers.set(id, callback); return id; },
    clearTimeout: (id) => timers.delete(id),
    requestAnimationFrame: (callback) => { const id = ++timerId; timers.set(id, callback); return id; }
  }
});
vm.runInContext(autoSource + scrollSource, context);
const flush = () => {
  for (let i = 0; timers.size && i < 50; i++) {
    const callbacks = [...timers.values()]; timers.clear(); callbacks.forEach((callback) => callback());
  }
  assert.equal(timers.size, 0, "No lingering retries");
};
const hide = () => Object.values(els).forEach((element) => element.classList.add("hidden"));
for (const page of ["imageGalleryView", "employeeManagerView", "employeeStatusHistoryModal"]) {
  hide(); els[page].classList.remove("hidden");
  const before = [navigation, scrolls, panelsClosed];
  context.scheduleAdminAutoScrollToSubmittedTask(state.tasks);
  flush();
  assert.deepEqual([navigation, scrolls, panelsClosed], before, `${page}: new submissions must not take over`);
  assert.equal(state.adminAutoScrollSubmittedTaskId, "");
  assert.equal(context.scrollToTaskCard("submitted"), false, "Late direct scroll must be blocked");

  hide(); context.scheduleAdminAutoScrollToSubmittedTask(state.tasks);
  // The timer was already queued when the user entered the protected page.
  els[page].classList.remove("hidden"); flush();
  assert.deepEqual([navigation, scrolls, panelsClosed], before, `${page}: timer must recheck active page`);

  hide(); state.adminAutoScrollSubmittedTaskId = "submitted"; cardExists = false;
  context.scrollToSubmittedTaskWithRetry("submitted");
  els[page].classList.remove("hidden"); cardExists = true; flush();
  assert.deepEqual([navigation, scrolls, panelsClosed], before, `${page}: retry must recheck active page`);

  hide(); context.scheduleAdminAutoScrollToSubmittedTask(state.tasks);
  const [id, callback] = timers.entries().next().value; timers.delete(id); callback();
  const afterNavigation = [navigation, scrolls, panelsClosed];
  els[page].classList.remove("hidden"); flush();
  assert.deepEqual([navigation, scrolls, panelsClosed], afterNavigation, `${page}: frame/scroll already queued must not scroll`);

  hide(); state.tasks = []; context.queuePushTaskOpen("late-task");
  els[page].classList.remove("hidden"); state.tasks = [{ id: "late-task", status: "doing" }];
  const beforePush = navigation; flush();
  assert.equal(navigation, beforePush, "Late task-loading callback must not take over");
  state.tasks = [{ id: "submitted", status: "submitted" }];
  hide(); flush();
  assert.equal(navigation, beforePush, "Leaving the protected page must not replay dropped events");
}
hide(); const before = navigation;
context.scheduleAdminAutoScrollToSubmittedTask(state.tasks); flush();
assert.equal(navigation, before + 1, "Dashboard automatic navigation still works");
assert.ok(scrolls > 0);
// Explicit notification clicks can still navigate without a delayed load.
els.imageGalleryView.classList.remove("hidden");
const beforeClick = navigation; context.queuePushTaskOpen("submitted");
assert.equal(navigation, beforeClick + 1); flush();
// Entering each protected screen must actively cancel a previously queued timer.
for (const [start, end] of [
  ["function openImageGalleryPage(", "function backFromImageGalleryPage("],
  ["function openEmployeeManagerPage(", "function backToAdminDashboard("],
  ["function openEmployeeStatusHistoryModal(", "function closeEmployeeStatusHistoryModal("]
]) assert.ok(app.slice(app.indexOf(start), app.indexOf(end)).includes("cancelAdminAutoScrollToSubmittedTask();"));
console.log("PASS | Protected admin pages: submissions, queued timers, frames, scroll retries and late push loads; dashboard and explicit navigation remain available");
