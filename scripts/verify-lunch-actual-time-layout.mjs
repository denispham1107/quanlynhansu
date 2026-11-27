import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const browserPath = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
].find(existsSync);
if (!browserPath) throw new Error("Không tìm thấy Chrome hoặc Edge.");

const profiles = [
  [320, 700], [375, 812], [390, 844], [430, 932], [844, 390], [932, 430]
];
const port = 20000 + Math.floor(Math.random() * 20000);
const profileDir = mkdtempSync(join(tmpdir(), "quanlynhansu-lunch-layout-"));
const browser = spawn(browserPath, [
  "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
  "--allow-file-access-from-files", `--remote-debugging-port=${port}`,
  `--user-data-dir=${profileDir}`, "about:blank"
], { stdio: "ignore" });
const delay = (ms) => new Promise((done) => setTimeout(done, ms));
let socket;
try {
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) { ready = true; break; }
    } catch { /* Chrome is starting. */ }
    await delay(100);
  }
  if (!ready) throw new Error("Không kết nối được Chrome DevTools.");
  const url = pathToFileURL(join(root, "index.html")).href;
  const targetResponse = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: "PUT" });
  const target = await targetResponse.json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, reject) => {
    socket.addEventListener("open", done, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  let id = 0;
  const pending = new Map();
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    const call = pending.get(message.id);
    if (!call) return;
    pending.delete(message.id);
    if (message.error) call.reject(new Error(message.error.message));
    else call.resolve(message.result);
  });
  const send = (method, params = {}) => new Promise((done, reject) => {
    const callId = ++id;
    pending.set(callId, { resolve: done, reject });
    socket.send(JSON.stringify({ id: callId, method, params }));
  });
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Network.setBlockedURLs", { urls: ["*app.js*", "*firebase*", "*jszip*"] });
  await send("Emulation.setUserAgentOverride", {
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1",
    platform: "iPhone"
  });
  await send("Page.navigate", { url });
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const state = await send("Runtime.evaluate", { expression: "document.readyState", returnByValue: true });
    if (state.result.value === "complete") break;
    await delay(100);
  }
  await send("Runtime.evaluate", { expression: `(() => {
    document.getElementById("actualTimeEditModal").classList.remove("hidden");
    document.getElementById("actualTimeEditSecondsField").classList.remove("hidden");
    document.body.classList.add("completed-actual-time-edit-open");
    document.getElementById("actualTimeEditTaskTitle").textContent = "Phiếu nghỉ trưa tự động do làm Ship vượt thời gian quy định";
    document.getElementById("actualTimeEditWorkOrderName").textContent = "Phiếu: Nghỉ trưa bù do làm Ship quá giờ - Nhân viên có tên dài";
    document.getElementById("actualTimeEditPreview").textContent = "Thời gian nghỉ trưa thực tế mới: 12 phút 12 giây. Thời điểm báo hoàn thành và Admin duyệt sẽ không đổi.";
    const history = document.createElement("div");
    history.className = "extension-box lunch-break-history-box";
    history.innerHTML = '<div class="extension-box-head"><strong>Lịch sử nghỉ trưa</strong><span>27/09/2026 17:00</span><button class="btn primary small completed-actual-time-edit-btn">Sửa thời gian thực tế</button></div>';
    document.body.append(history);
  })()`, returnByValue: true });

  const failures = [];
  for (const [width, height] of profiles) {
    await send("Emulation.setDeviceMetricsOverride", {
      width, height, deviceScaleFactor: 3, mobile: true, screenWidth: width, screenHeight: height
    });
    await delay(100);
    const response = await send("Runtime.evaluate", { returnByValue: true, expression: `(() => {
      const modal = document.getElementById("actualTimeEditModal");
      const card = modal.querySelector(".modal-card");
      const form = document.getElementById("actualTimeEditForm");
      const box = (element) => {
        const r = element.getBoundingClientRect();
        return { left:r.left, right:r.right, top:r.top, bottom:r.bottom, width:r.width, height:r.height };
      };
      const inside = (child, parent) => child.left >= parent.left - 1 && child.right <= parent.right + 1
        && child.top >= parent.top - 1 && child.bottom <= parent.bottom + 1;
      const cardBox = box(card), formBox = box(form);
      const inputGrid = box(document.querySelector(".actual-time-edit-input-grid"));
      const inputs = [...document.querySelectorAll(".actual-time-edit-input-shell")].map(box);
      const history = document.querySelector(".lunch-break-history-box");
      const historyBox = box(history);
      const historyButton = box(history.querySelector("button"));
      return {
        cardInViewport: cardBox.left >= 0 && cardBox.right <= innerWidth + 1 && cardBox.top >= 0 && cardBox.bottom <= innerHeight + 1,
        formInCard: inside(formBox, cardBox), inputsInGrid: inputs.every((input) => inside(input, inputGrid)),
        historyButtonInCard: historyButton.left >= historyBox.left - 1 && historyButton.right <= historyBox.right + 1,
        cardOverflow: getComputedStyle(card).overflowY, formOverflow: getComputedStyle(form).overflowY,
        bodyScrollWidth: document.documentElement.scrollWidth, viewportWidth: document.documentElement.clientWidth,
        cardBox, formBox, inputGrid, inputs, historyBox, historyButton
      };
    })()` });
    const result = response.result.value;
    const pass = result.cardInViewport && result.formInCard && result.inputsInGrid
      && result.historyButtonInCard && result.cardOverflow === "hidden"
      && result.formOverflow === "auto" && result.bodyScrollWidth <= width;
    console.log(`${pass ? "PASS" : "FAIL"} | ${width}x${height} | scroll ${result.bodyScrollWidth}/${width}`);
    if (!pass) failures.push({ width, height, result });
  }
  await send("Runtime.evaluate", { expression: `(() => {
    document.getElementById("actualTimeEditModal").classList.add("hidden");
    document.body.classList.remove("completed-actual-time-edit-open");
    document.querySelector(".lunch-break-history-box").remove();
    document.getElementById("workOrderSettingsModal").classList.remove("hidden");
    document.body.classList.add("work-order-settings-open");
    document.getElementById("manualLunchEmployees").innerHTML = Array.from({length:8},(_,i) => '<label><input type="checkbox"/><span>Nhân viên có tên rất dài để kiểm tra xuống dòng và không tràn lề '+i+'</span></label>').join('');
    for (const [id,count] of [["manualLunchPickHour",24],["manualLunchPickMinute",60]]) {
      document.getElementById(id).innerHTML = Array.from({length:count},(_,i)=>'<option>'+String(i).padStart(2,'0')+'</option>').join('');
    }
    document.getElementById("manualLunchTimePicker").open = true;
    document.getElementById("manualLunchResult").textContent = 'Đã tạo 8 Phiếu nghỉ trưa đã hoàn thành, mỗi Phiếu 1 giờ 30 phút. Không gửi thông báo cho nhân viên.';
  })()` });
  for (const [width,height] of [...profiles,[1024,768],[1440,900]]) {
    await send("Emulation.setDeviceMetricsOverride", { width,height,deviceScaleFactor:1,mobile:width<1100 });
    await delay(100);
    const response = await send("Runtime.evaluate", { returnByValue:true, expression:`(() => {
      const card=document.querySelector('#workOrderSettingsModal .modal-card');
      const scroll=card.querySelector('.work-order-settings-scroll');
      scroll.scrollTop=0;
      const form=document.getElementById('manualLunchForm');
      const rect=(el)=>el.getBoundingClientRect();
      const c=rect(card), s=rect(scroll), f=rect(form);
      const outside=[...form.querySelectorAll('input,select,button,fieldset,label,details')].filter(el=>{
        const r=rect(el);return r.width && (r.left<f.left-1||r.right>f.right+1);
      }).map(el=>el.id||el.tagName);
      const pickerLabels=[...document.querySelectorAll('#manualLunchTimePicker label')].map(rect);
      return { outside,cardInViewport:c.left>=0&&c.right<=innerWidth+1&&c.top>=0&&c.bottom<=innerHeight+1,
        scrollInCard:s.left>=c.left&&s.right<=c.right+1&&s.top>=c.top&&s.bottom<=c.bottom+1,
        noOverflow:form.scrollWidth<=form.clientWidth&&scroll.scrollWidth<=scroll.clientWidth&&document.documentElement.scrollWidth<=innerWidth,
        scrollInside:getComputedStyle(card).overflowY==='hidden'&&getComputedStyle(scroll).overflowY==='auto',
        nativeStacked:innerWidth>640||pickerLabels[1].top>=pickerLabels[0].bottom,
        card:{left:c.left,right:c.right,top:c.top,bottom:c.bottom},form:{width:f.width,scrollWidth:form.scrollWidth} };
    })()` });
    const r=response.result.value;
    const pass=r.cardInViewport&&r.scrollInCard&&r.noOverflow&&r.scrollInside&&r.nativeStacked&&!r.outside.length;
    console.log(`${pass?'PASS':'FAIL'} | Completed lunch settings ${width}x${height}`);
    if(!pass) failures.push({width,height,result:r});
  }
  if (failures.length) {
    console.error(JSON.stringify(failures, null, 2));
    process.exitCode = 1;
  }
} finally {
  socket?.close();
  browser.kill();
  await Promise.race([new Promise((done) => browser.once("exit", done)), delay(1500)]);
  const resolved = resolve(profileDir);
  if (resolved.startsWith(resolve(tmpdir()) + sep)) {
    try { rmSync(resolved, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }); }
    catch { /* Browser may still be releasing cache files. */ }
  }
}
