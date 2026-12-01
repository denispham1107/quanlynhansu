import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const app = readFileSync(join(root, "app.js"), "utf8");
const sdkNames = [...new Set([...app.matchAll(/import\s*\{([^}]+)\}\s*from\s*"https:\/\/www\.gstatic\.com[^"\n]+"/g)]
  .flatMap((match) => match[1].split(",").map((name) => name.trim().split(/\s+as\s+/)[0]).filter(Boolean)))];
const sdk = `
const test = window.__SDK_TEST__;
class TestTimestamp {
  constructor(date) { this.date = date; }
  toDate() { return this.date; }
  toMillis() { return this.date.getTime(); }
  static fromDate(date) { return new TestTimestamp(date); }
  static now() { return TestTimestamp.fromDate(new Date()); }
}
const now = TestTimestamp.now();
const day = new Date();
const dateKey = [day.getFullYear(), String(day.getMonth()+1).padStart(2,'0'), String(day.getDate()).padStart(2,'0')].join('-');
const documents = (values) => values.map((value) => ({ id: value.id, data: () => value, exists: () => true }));
const users = documents([
  { id: 'admin-test', uid: 'admin-test', role: 'admin', name: 'Admin test' },
  { id: 'employee-one', uid: 'employee-one', role: 'employee', employmentStatus: 'working', name: 'Nhân viên 1' },
  { id: 'employee-two', uid: 'employee-two', role: 'employee', employmentStatus: 'working', name: 'Nhân viên 2' }
]);
const completed = Array.from({ length: 22 }, (_, index) => ({ id: 'done-'+index, title: 'Công việc '+index,
  status: 'completed', approvedAt: now, createdAt: now, taskDate: dateKey,
  assignedToUid: 'employee-one', assignedToName: 'Nhân viên 1', workOrderId: 'order-'+index,
  workOrderName: 'Phiếu '+index, workOrderTaskCount: 1, deadlineMinutes: 30 }));
const active = { id: 'active', title: 'Việc còn đang làm từ hôm trước', status: 'doing', taskDate: '2020-01-01',
  assignedToUid: 'employee-two', assignedToName: 'Nhân viên 2', createdAt: now,
  deadlineAt: TestTimestamp.fromDate(new Date(Date.now()+300000)), deadlineMinutes: 30 };
const orders = documents(completed.map((task) => ({ id: task.workOrderId, name: task.workOrderName, status: 'dispatched', createdAt: now, taskCount: 1 })));
const snap = (docs, cache=false) => ({ docs, size: docs.length, empty: !docs.length,
  metadata: { fromCache: cache, hasPendingWrites: false }, docChanges: () => docs.map((doc) => ({ type: 'added', doc })) });
function dataFor(ref) {
  if (ref.name === 'users') return users;
  if (ref.name === 'tasks') {
    const status = ref.constraints?.find((value) => value.field === 'status');
    return documents(status ? [active] : completed);
  }
  if (ref.name === 'workOrders') return ref.constraints?.some((value) => value.field === 'status') ? [] : orders;
  return [];
}
const impl = {
  initializeApp: () => ({}), getApps: () => [], getApp: () => ({}), getAuth: () => ({}),
  onAuthStateChanged: (_auth, next) => { setTimeout(() => next({ uid: 'admin-test', email: 'admin@test.local' }), 20); return () => {}; },
  initializeFirestore: () => ({}), getFirestore: () => ({}), persistentLocalCache: () => ({}), persistentMultipleTabManager: () => ({}),
  collection: (_db, name) => ({ name }), doc: (_db, name, id) => ({ name, id }),
  query: (ref, ...constraints) => ({ ...ref, constraints: [...(ref.constraints || []), ...constraints] }),
  where: (field, op, value) => ({ field, op, value }), orderBy: (field) => ({ order: field }), limit: (value) => ({ limit: value }),
  onSnapshot: (ref, ...args) => {
    const next = args.find((value) => typeof value === 'function');
    let stopped = false;
    const isHeavy = ['tasks','workOrders'].includes(ref.name) && ref.constraints?.some((value) => value.order === 'createdAt')
      && !ref.constraints.some((value) => value.limit || value.field);
    const emit = (cache=false) => { if (!stopped && !isHeavy) next(ref.id ? { ...snap([],cache), exists: () => false } : snap(dataFor(ref),cache)); };
    test.callbacks.push(emit);
    if (test.warm) setTimeout(() => emit(true), 5);
    setTimeout(() => { if (!test.stalled || test.reconnects) emit(); }, 150);
    return () => { stopped = true; };
  },
  getDoc: async (ref) => ({ id: ref.id, exists: () => ref.name === 'users', data: () => ({ role: 'admin', name: 'Admin test' }) }),
  getDocFromServer: async (ref) => impl.getDoc(ref), getDocs: async (ref) => snap(dataFor(ref)), getDocsFromServer: async (ref) => snap(dataFor(ref)),
  disableNetwork: async () => {}, enableNetwork: async () => { test.reconnects += 1; test.callbacks.forEach((emit) => emit()); },
  Timestamp: TestTimestamp, serverTimestamp: () => TestTimestamp.now(),
  httpsCallable: (_functions, name) => async (data) => {
    if(name === 'createCompletedLunchBreaks') {
      (test.lunchCalls ||= []).push(data);
      if(test.failLunch) { test.failLunch=false; throw new Error('Mạng gián đoạn'); }
      return {data:{createdCount:data.employeeUids.length}};
    }
    return { data: {} };
  }, isSupported: async () => false,
  writeBatch: () => ({ update() {}, delete() {}, set() {}, commit: async () => {} })
};
${sdkNames.map((name) => `export const ${name} = impl.${name} || (() => ({}));`).join("\n")}
`;
const server = createServer((request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  if (path === "/sdk.mjs") { response.setHeader("Content-Type", "text/javascript"); response.end(sdk); return; }
  if (path === "/sw.js") { response.writeHead(404); response.end(); return; }
  const file = path === "/" ? "index.html" : path.slice(1);
  if (file.includes("..") || !existsSync(join(root, file))) { response.writeHead(404); response.end(); return; }
  let content = readFileSync(join(root, file));
  if (file === "app.js") content = Buffer.from(content.toString().replace(/https:\/\/www\.gstatic\.com\/firebasejs\/10\.12\.5\/firebase-[a-z]+\.js/g, "/sdk.mjs") + `
    window.__openManualLunchTest = () => {
      state.workOrderSettingsAuthorizationToken='test-session';
      state.workOrderSettingsAuthorizationExpiresAt=Date.now()+600000;
      openWorkOrderSettingsModal();
    };
    window.__adminNavigationTest = {
      open(page, queueFirst=false) {
        closeWorkOrderSettingsModal(); closeEmployeeStatusHistoryModal();
        if(!els.imageGalleryView.classList.contains('hidden')) backFromImageGalleryPage();
        backToAdminDashboard();
        const task={id:'new-submission',status:'submitted',title:'Công việc vừa báo hoàn thành',submittedAt:Timestamp.now()};
        state.tasks=[...state.tasks.filter(item=>item.id!==task.id),task];
        if(queueFirst) scheduleAdminAutoScrollToSubmittedTask([task]);
        if(page==='images') openImageGalleryPage();
        else { openEmployeeManagerPage(); if(page==='history') openEmployeeStatusHistoryModal(); }
      },
      submit() { scheduleAdminAutoScrollToSubmittedTask(state.tasks.filter(task=>task.status==='submitted')); },
      read() { return {images:!els.imageGalleryView.classList.contains('hidden'),employees:!els.employeeManagerView.classList.contains('hidden'),
        history:!els.employeeStatusHistoryModal.classList.contains('hidden'),dashboard:!els.adminView.classList.contains('hidden'),
        queued:state.adminAutoScrollSubmittedTaskId,filters:JSON.stringify([state.adminStatusFilter,state.adminDateFilter,state.imageGalleryDateFilter])}; },
      back() { closeEmployeeStatusHistoryModal(); if(!els.imageGalleryView.classList.contains('hidden')) backFromImageGalleryPage();else backToAdminDashboard(); }
    };
  `);
  if (file === "startup-sync.mjs") content = Buffer.from(content.toString().replace("timeoutMs = 8000", "timeoutMs = 500"));
  response.setHeader("Content-Type", file.endsWith(".html") ? "text/html" : file.endsWith(".css") ? "text/css" : /\.(?:js|mjs)$/.test(file) ? "text/javascript" : "application/octet-stream");
  response.end(content);
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const url = `http://127.0.0.1:${server.address().port}/`;
const chrome = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
assert.ok(chrome);
const profile = mkdtempSync(join(tmpdir(), "culao-runtime-"));
const port = 20000 + Math.floor(Math.random()*20000);
const browser = spawn(chrome, ["--headless=new", "--disable-gpu", "--no-first-run", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
const delay = (ms) => new Promise((done) => setTimeout(done, ms));
let socket;
try {
  let target;
  for (let index=0; index<50; index++) {
    try { target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json(); break; } catch { await delay(100); }
  }
  assert.ok(target);
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, reject) => { socket.addEventListener("open",done,{once:true}); socket.addEventListener("error",reject,{once:true}); });
  let id=0; const pending=new Map(); const errors=[];
  socket.addEventListener("message", (event) => { const message=JSON.parse(event.data); if(message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text); const call=pending.get(message.id); if(call) { pending.delete(message.id); message.error ? call.reject(message.error) : call.resolve(message.result); } });
  const send=(method,params={})=>new Promise((done,reject)=>{ pending.set(++id,{resolve:done,reject}); socket.send(JSON.stringify({id,method,params})); });
  await send("Page.enable"); await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", {width:390,height:844,deviceScaleFactor:1,mobile:true});
  for (const scenario of [{name:"cold",warm:false,stalled:false},{name:"warm",warm:true,stalled:false},{name:"stalled",warm:false,stalled:true}]) {
    const initializer=await send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__SDK_TEST__=${JSON.stringify({...scenario,callbacks:[],reconnects:0})}; localStorage.clear(); ${scenario.warm ? "localStorage.setItem('culao-startup-profile-v1:admin-test',JSON.stringify({uid:'admin-test',savedAt:Date.now(),profile:{role:'admin',name:'Admin test'}}));" : ""}` });
    const start=Date.now();
    await send("Page.navigate",{url});
    let measurement;
    for(let index=0;index<60;index++) {
      measurement=(await send("Runtime.evaluate",{expression:`({completed:document.getElementById('statCompleted')?.textContent,reconnects:window.__SDK_TEST__?.reconnects,loaded:!document.getElementById('appView')?.classList.contains('hidden')})`,returnByValue:true})).result.value;
      if(measurement?.completed==="22" && measurement.loaded) break;
      await delay(100);
    }
    assert.equal(measurement.completed,"22",`${scenario.name}: công việc hiện tại phải tải trước kho lịch sử bị treo; ${errors.join("; ")}`);
    assert.ok(Date.now()-start<4000,`${scenario.name}: màn hình chính chờ quá lâu`);
    if(scenario.stalled) assert.equal(measurement.reconnects,1);
    assert.deepEqual(errors, [], `${scenario.name}: lỗi khi khởi động ứng dụng`);
    console.log(`PASS | Runtime ${scenario.name} | dữ liệu chính ${Date.now()-start}ms; lịch sử lớn chưa trả về`);
    await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:initializer.identifier});
  }
  const lunch = await send("Runtime.evaluate", { awaitPromise:true,returnByValue:true,expression:`(async () => {
    window.__openManualLunchTest();
    const el=id=>document.getElementById(id);
    el('manualLunchDate').value='2020-02-29';
    el('manualLunchTimePicker').open=true;
    el('manualLunchPickHour').value='13'; el('manualLunchPickMinute').value='07';
    el('manualLunchApplyTime').click();
    const picked=el('manualLunchTime').value;
    el('manualLunchHours').value='1'; el('manualLunchMinutes').value='15';
    el('manualLunchEmployees').querySelectorAll('input').forEach(input=>input.checked=true);
    window.__SDK_TEST__.failLunch=true;
    const submit=async()=>{el('manualLunchForm').requestSubmit();await new Promise(done=>setTimeout(done,30));};
    await submit();
    const failed=el('manualLunchResult').textContent;
    await submit();
    const success=el('manualLunchResult').textContent;
    const checked=el('manualLunchEmployees').querySelectorAll('input:checked').length;
    el('manualLunchEmployees').querySelector('input').checked=true;
    el('manualLunchDate').value='2099-01-01';
    el('manualLunchForm').dispatchEvent(new Event('submit',{cancelable:true}));
    return {picked,failed,success,checked,calls:window.__SDK_TEST__.lunchCalls,error:el('manualLunchResult').textContent,
      settingsOpen:!el('workOrderSettingsModal').classList.contains('hidden')};
  })()` });
  const lr=lunch.result.value;
  assert.equal(lr.picked,'13:07'); assert.match(lr.failed,/Mạng gián đoạn/);
  assert.match(lr.success,/Đã tạo 2 Phiếu/); assert.equal(lr.checked,0); assert.equal(lr.calls.length,2);
  assert.equal(lr.calls[0].requestId,lr.calls[1].requestId); assert.equal(lr.calls[1].minutes,75);
  assert.match(lr.error,/hiện tại hoặc quá khứ/); assert.ok(lr.settingsOpen);
  assert.deepEqual(errors,[]);
  console.log('PASS | Manual lunch runtime: 24h picker, multi employee, retry, duration and future validation');
  for(const [width,height] of [[320,700],[375,812],[390,844],[430,932],[844,390],[932,430],[1440,900]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1100});
    for(const page of ['images','employees','history']) {
      const response=await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
        const nav=window.__adminNavigationTest;
        nav.open('${page}',true);
        await new Promise(done=>setTimeout(done,400));
        window.scrollTo({top:120,behavior:'instant'});
        const before={...nav.read(),scrollY};
        const name=document.getElementById('employeeName');
        if(name) name.value='Nội dung Admin đang nhập';
        nav.submit();nav.submit();
        await new Promise(done=>setTimeout(done,500));
        const after={...nav.read(),scrollY};
        const retained=!name||name.value==='Nội dung Admin đang nhập';
        nav.back();
        return {before,after,retained,manualBack:nav.read().dashboard};
      })()`});
      const r=response.result.value;
      assert.deepEqual(r.after,r.before,`${page} ${width}: sự kiện nền làm đổi trang/bộ lọc/vị trí cuộn`);
      assert.ok(r.retained);assert.ok(r.manualBack);
      assert.ok(page==='images'?r.after.images:r.after.employees);
      if(page==='history') assert.ok(r.after.history);
      assert.equal(r.after.dashboard,false);assert.equal(r.after.queued,'');
    }
    console.log(`PASS | Protected admin pages runtime ${width}x${height}: background submissions preserve page, history, filters and scroll`);
  }
  assert.deepEqual(errors,[],'No runtime errors during protected page navigation');
  const realSdk = await send("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression: `(async () => {
    const { initializeApp } = await import('https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js');
    const f = await import('https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js');
    const app = initializeApp({projectId:'startup-runtime-test',apiKey:'test',appId:'test'}, 'startup-runtime-test');
    const db = f.initializeFirestore(app, {localCache:f.persistentLocalCache({tabManager:f.persistentMultipleTabManager()}),
      experimentalForceLongPolling:true,experimentalLongPollingOptions:{timeoutSeconds:10},useFetchStreams:false});
    await f.disableNetwork(db);
    const snapshot = await f.getDocsFromCache(f.collection(db,'startup-test'));
    await f.terminate(db);
    return {cacheReady:true,size:snapshot.size};
  })()` });
  assert.equal(realSdk.result.value?.cacheReady, true, JSON.stringify(realSdk.exceptionDetails));
  console.log("PASS | SDK Firebase thật khởi tạo cache IndexedDB và cấu hình kết nối iOS; không ghi dữ liệu máy chủ.");
} finally {
  socket?.close(); browser.kill(); server.close(); await delay(300);
  if(resolve(profile).startsWith(resolve(tmpdir())+"\\")) {
    try { rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100}); } catch {}
  }
}
