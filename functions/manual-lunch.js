"use strict";

// Business dates are always Vietnam time, including requests sent from abroad.
function parseManualLunch(data = {}) {
  const date = String(data.date || "");
  const time = String(data.time || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new Error("Hãy chọn ngày hợp lệ và giờ theo định dạng 24 giờ HH:mm.");
  }
  const atMs = Date.parse(`${date}T${time}:00+07:00`);
  if (!Number.isFinite(atMs) || new Date(atMs + 7 * 3600000).toISOString().slice(0, 16) !== `${date}T${time}`
    || Number(date.slice(0, 4)) < 2000 || Number(date.slice(0, 4)) > 2100) {
    throw new Error("Ngày tạo Phiếu nghỉ trưa không hợp lệ.");
  }
  const minutes = data.minutes;
  if (!Number.isInteger(minutes) || minutes <= 0 || minutes > 168 * 60) {
    throw new Error("Thời gian nghỉ trưa phải lớn hơn 0 và tối đa 168 giờ.");
  }
  const employeeUids = data.employeeUids;
  if (!Array.isArray(employeeUids) || !employeeUids.length || employeeUids.length > 100
    || employeeUids.some((uid) => typeof uid !== "string" || !uid.trim() || uid.includes("/") || uid.length > 128)
    || new Set(employeeUids).size !== employeeUids.length) {
    throw new Error("Hãy chọn từ 1 đến 100 nhân viên khác nhau.");
  }
  if (typeof data.requestId !== "string" || !/^[a-zA-Z0-9_-]{16,80}$/.test(data.requestId)) {
    throw new Error("Yêu cầu tạo Phiếu không hợp lệ. Vui lòng mở lại Cài đặt.");
  }
  return { date, time, atMs, minutes, employeeUids: [...employeeUids].sort(), requestId: data.requestId };
}

function manualLunchDocuments({ id, employee, adminUid, adminName, at, recordedAt, date, minutes, result }) {
  const name = `Phiếu nghỉ trưa - ${employee.name}`.slice(0, 180);
  const audit = { manuallyCreatedCompletedLunch: true, recordedAt, recordedByUid: adminUid };
  return {
    workOrder: {
      id, name, createdByUid: adminUid, createdByName: adminName, createdAt: at,
      taskCount: 1, status: "dispatched", ...audit
    },
    task: {
      id, title: "Phiếu nghỉ trưa", description: "", taskDate: date,
      assignedToUid: employee.uid, assignedToName: employee.name,
      assignedByUid: adminUid, assignedByName: adminName,
      workOrderId: id, workOrderName: name, workOrderTaskCount: 1, rowIndex: 0,
      createdAt: at, dispatchedAt: at, queueStartAt: at, deadlineAt: at,
      deadlineMinutes: 30, isLunchBreak: true, isHotel: false, isShip: false,
      pauseStartedAt: null, remainingMsAtPause: null,
      accumulatedWorkedMs: minutes * 60000, actualMinutes: minutes,
      submittedAt: at, approvedAt: at, status: "completed", ...result,
      workPhotos: [], workPhotoCount: 0, lastWorkPhotoUploadedAt: null,
      photoRequired: false, requiredPhotoCount: 0, photos: [], photoCount: 0,
      lastPhotoUploadedAt: null, ...audit
    }
  };
}

module.exports = { parseManualLunch, manualLunchDocuments };
