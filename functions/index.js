"use strict";

const crypto = require("node:crypto");
const { parseManualLunch, manualLunchDocuments } = require("./manual-lunch");
const {
  storagePathFromGalleryPhoto,
  galleryPhotoKey,
  isAllowedGalleryPhotoPath,
  isPhotoMetadataOnlyUpdate,
  taskPhotoUpdateAction
} = require("./gallery-photo-delete");
const {
  SCHEDULED_ASSIGNMENT_BLOCKING_TASK_STATUSES,
  findAvailableScheduledEmployees,
  findScheduledCountdownEmployees
} = require("./scheduled-availability");
const { scheduledTaskDateKey } = require("./scheduled-task-date");
const { scheduledLunchDocumentId, employeesWithoutActiveScheduledLunch } = require("./scheduled-lunch");
const { shouldPrepareNextDailyScheduledOccurrence } = require("./scheduled-recurrence");
const { reconcileExcludedEmployees } = require("./work-supervision-exclusions");
const {
  isValidScheduledEditDeletePolicy,
  normalizeScheduledEditDeletePolicy,
  canModifyScheduledWorkOrder
} = require("./scheduled-edit-policy");
const {
  ordinaryDraftWorkOrderUpdate,
  ordinaryDraftTaskUpdate,
  isScheduledDraftConversionUpdate,
  convertedScheduleUpdate,
  collectWorkOrderAssignees,
  hotelDeliveredScheduleUpdate,
  linkedLunchCompletionUpdate
} = require("./scheduled-conversion");
const { initializeApp } = require("firebase-admin/app");
const { getAuth: getAdminAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");
const { getFunctions: getAdminFunctions } = require("firebase-admin/functions");
const { getMessaging } = require("firebase-admin/messaging");
const { getStorage: getAdminStorage } = require("firebase-admin/storage");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onDocumentCreated, onDocumentWritten } = require("firebase-functions/v2/firestore");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onTaskDispatched } = require("firebase-functions/v2/tasks");
const { defineSecret } = require("firebase-functions/params");
const { blocksQueue, planTaskQueue } = require("./task-queue");

initializeApp();

const db = getFirestore();
const workOrderSettingsPassword = defineSecret("WORK_ORDER_SETTINGS_PASSWORD");

const REGION = "asia-southeast1";
const SESSION_TTL_MS = 10 * 60 * 1000;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const BLOCK_DURATION_MS = 5 * 60 * 1000;
const ALLOWED_EXTEND_LIMITS = new Set([10, 20, 30]);
const PUSH_SUBSCRIPTIONS_COLLECTION = "pushSubscriptions";
const MAX_PUSH_TOKEN_LENGTH = 4096;
const WORK_SUPERVISION_COLLECTION = "workSupervision";
const WORK_SUPERVISION_LEGACY_STATE_PATH = `${WORK_SUPERVISION_COLLECTION}/current`;
const WORK_SUPERVISION_DEFAULT_COUNTDOWN_MINUTES = 5;
const WORK_SUPERVISION_MIN_COUNTDOWN_MINUTES = 1;
const WORK_SUPERVISION_MAX_COUNTDOWN_MINUTES = 30;
const WORK_SUPERVISION_DEFAULT_LUNCH_CREDIT_MINUTES = 5;
const WORK_SUPERVISION_MIN_LUNCH_CREDIT_MINUTES = 0;
const WORK_SUPERVISION_MAX_LUNCH_CREDIT_MINUTES = 30;
const WORK_SUPERVISION_LUNCH_TOTAL_MINUTES = 30;
const WORK_SUPERVISION_TIME_ZONE = "Asia/Ho_Chi_Minh";
const WORK_SUPERVISION_ACTIVE_TASK_STATUSES = ["doing", "lunch_break", "hotel", "redo", "overdue"];
const HOTEL_SECONDS_PER_PET = 4 * 60 + 30;
const HOTEL_EXCLUSIVE_ACTIVE_STATUSES = new Set(["doing", "hotel", "redo", "overdue"]);
const SCHEDULED_GROUP_ASSIGNMENT_TIMEOUT_DEFAULT_MINUTES = 10;
const SCHEDULED_GROUP_ASSIGNMENT_TIMEOUT_MIN_MINUTES = 1;
const SCHEDULED_GROUP_ASSIGNMENT_TIMEOUT_MAX_MINUTES = 1440;
const SCHEDULED_GROUP_LUNCH_DEFAULT_MINUTES = 30;
const SCHEDULED_QUEUE_LOOKAHEAD_MS = 28 * 24 * 60 * 60 * 1000;
const SCHEDULED_DAILY_INTERVAL_MS = 24 * 60 * 60 * 1000;

function pushTokenDocumentId(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function sanitizePushText(value, fallback, maxLength = 240) {
  const text = typeof value === "string" ? value.trim() : "";
  return (text || fallback).slice(0, maxLength);
}

function getWebAppBaseUrl() {
  return "https://denispham1107.github.io/quanlynhansu/";
}

function assertAuthenticated(request) {
  if (!request.auth?.uid) {
    throw new HttpsError("unauthenticated", "Bạn cần đăng nhập để thực hiện thao tác này.");
  }
  return request.auth.uid;
}

async function assertAdmin(uid) {
  const userSnap = await db.doc(`users/${uid}`).get();
  if (!userSnap.exists || userSnap.data()?.role !== "admin") {
    throw new HttpsError("permission-denied", "Chỉ Admin được truy cập Cài đặt.");
  }
  return userSnap.data();
}

async function assertCanManageEmployeeAccounts(uid) {
  const userSnap = await db.doc(`users/${uid}`).get();
  const profile = userSnap.exists ? userSnap.data() : null;
  const allowed = profile?.role === "admin"
    || (
      profile?.role === "supervisor"
      && profile?.permissions
      && profile.permissions.manageEmployeeAccounts === true
    );
  if (!allowed) {
    throw new HttpsError("permission-denied", "Tài khoản chưa được cấp quyền quản lý nhân viên.");
  }
  return profile;
}

function safeStringEqual(left, right) {
  const leftBuffer = Buffer.from(String(left), "utf8");
  const rightBuffer = Buffer.from(String(right), "utf8");
  if (leftBuffer.length !== rightBuffer.length) return false;
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function base64UrlEncode(value) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function base64UrlDecode(value) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function signSessionPayload(encodedPayload, secret) {
  return crypto
    .createHmac("sha256", `work-order-settings-session:${secret}`)
    .update(encodedPayload)
    .digest("base64url");
}

function issueAuthorizationToken(uid, secret) {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = {
    uid,
    exp: expiresAt,
    nonce: crypto.randomBytes(18).toString("base64url")
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = signSessionPayload(encodedPayload, secret);
  return {
    authorizationToken: `${encodedPayload}.${signature}`,
    expiresAt
  };
}

function verifyAuthorizationToken(token, uid, secret) {
  if (typeof token !== "string" || token.length < 40 || token.length > 2048) {
    throw new HttpsError("unauthenticated", "Phiên xác thực Cài đặt không hợp lệ.");
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    throw new HttpsError("unauthenticated", "Phiên xác thực Cài đặt không hợp lệ.");
  }

  const [encodedPayload, receivedSignature] = parts;
  const expectedSignature = signSessionPayload(encodedPayload, secret);
  if (!safeStringEqual(receivedSignature, expectedSignature)) {
    throw new HttpsError("unauthenticated", "Phiên xác thực Cài đặt không hợp lệ.");
  }

  let payload;
  try {
    payload = JSON.parse(base64UrlDecode(encodedPayload));
  } catch (_) {
    throw new HttpsError("unauthenticated", "Phiên xác thực Cài đặt không hợp lệ.");
  }

  if (payload?.uid !== uid || !Number.isFinite(payload?.exp) || payload.exp <= Date.now()) {
    throw new HttpsError("unauthenticated", "Phiên xác thực Cài đặt đã hết hạn.");
  }

  return payload;
}

function rateLimitRef(uid) {
  const safeUid = crypto.createHash("sha256").update(uid).digest("hex");
  return db.doc(`securityRateLimits/workOrderSettings_${safeUid}`);
}

async function assertNotBlocked(uid) {
  const snap = await rateLimitRef(uid).get();
  const blockedUntil = snap.data()?.blockedUntil;
  if (blockedUntil instanceof Timestamp && blockedUntil.toMillis() > Date.now()) {
    throw new HttpsError("resource-exhausted", "Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau.");
  }
}

async function recordFailedAttempt(uid) {
  const ref = rateLimitRef(uid);
  const nowMs = Date.now();

  await db.runTransaction(async (transaction) => {
    const snap = await transaction.get(ref);
    const data = snap.exists ? snap.data() : {};
    const lastAttemptMs = data.lastAttemptAt instanceof Timestamp
      ? data.lastAttemptAt.toMillis()
      : 0;
    const previousCount = nowMs - lastAttemptMs <= ATTEMPT_WINDOW_MS
      ? Number(data.failedAttempts || 0)
      : 0;
    const failedAttempts = previousCount + 1;
    const shouldBlock = failedAttempts >= MAX_FAILED_ATTEMPTS;

    transaction.set(ref, {
      failedAttempts: shouldBlock ? 0 : failedAttempts,
      lastAttemptAt: Timestamp.fromMillis(nowMs),
      blockedUntil: shouldBlock
        ? Timestamp.fromMillis(nowMs + BLOCK_DURATION_MS)
        : null,
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
  });
}

async function clearFailedAttempts(uid) {
  await rateLimitRef(uid).set({
    failedAttempts: 0,
    blockedUntil: null,
    lastAttemptAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  }, { merge: true });
}

exports.verifyWorkOrderSettingsPassword = onCall({
  region: REGION,
  secrets: [workOrderSettingsPassword],
  timeoutSeconds: 30,
  memory: "256MiB",
  maxInstances: 10
}, async (request) => {
  const uid = assertAuthenticated(request);
  await assertAdmin(uid);
  await assertNotBlocked(uid);

  const password = request.data?.password;
  if (typeof password !== "string" || password.length < 1 || password.length > 128) {
    throw new HttpsError("invalid-argument", "Mật khẩu không hợp lệ.");
  }

  const expectedPassword = workOrderSettingsPassword.value();
  if (!expectedPassword) {
    throw new HttpsError("failed-precondition", "Chưa cấu hình mật khẩu Cài đặt trên máy chủ.");
  }

  if (!safeStringEqual(password, expectedPassword)) {
    await recordFailedAttempt(uid);
    throw new HttpsError("permission-denied", "Mật khẩu không đúng.");
  }

  await clearFailedAttempts(uid);
  const session = issueAuthorizationToken(uid, expectedPassword);

  return {
    authorized: true,
    authorizationToken: session.authorizationToken,
    expiresAt: session.expiresAt
  };
});

exports.saveWorkOrderControlSettings = onCall({
  region: REGION,
  secrets: [workOrderSettingsPassword],
  timeoutSeconds: 30,
  memory: "256MiB",
  maxInstances: 10
}, async (request) => {
  const uid = assertAuthenticated(request);
  const adminProfile = await assertAdmin(uid);
  const expectedPassword = workOrderSettingsPassword.value();

  if (!expectedPassword) {
    throw new HttpsError("failed-precondition", "Chưa cấu hình mật khẩu Cài đặt trên máy chủ.");
  }

  verifyAuthorizationToken(request.data?.authorizationToken, uid, expectedPassword);

  const rawMaxExtendMinutes = request.data?.maxExtendMinutes;
  const maxExtendMinutes = rawMaxExtendMinutes === null || rawMaxExtendMinutes === undefined
    ? null
    : Number(rawMaxExtendMinutes);
  const preventWorkOrderDeletion = request.data?.preventWorkOrderDeletion;
  const rawPreventDispatchedPhotoRequirementEditing = request.data?.preventDispatchedPhotoRequirementEditing;
  const rawHideEndTaskButton = request.data?.hideEndTaskButton;
  const rawAllowAdminHotelTimeEditing = request.data?.allowAdminHotelTimeEditing;
  const rawAllowEditDeleteLockedSchedules = request.data?.allowEditDeleteLockedSchedules;
  const rawAllowDeleteArchivedSchedules = request.data?.allowDeleteArchivedSchedules;
  const existingSettingsSnap = rawPreventDispatchedPhotoRequirementEditing === undefined
    || rawHideEndTaskButton === undefined
    || rawAllowAdminHotelTimeEditing === undefined
    || rawAllowEditDeleteLockedSchedules === undefined
    || rawAllowDeleteArchivedSchedules === undefined
    ? await db.doc("appSettings/workOrderControls").get()
    : null;
  const preventDispatchedPhotoRequirementEditing = rawPreventDispatchedPhotoRequirementEditing === undefined
    ? existingSettingsSnap?.data()?.preventDispatchedPhotoRequirementEditing === true
    : rawPreventDispatchedPhotoRequirementEditing;
  const hideEndTaskButton = rawHideEndTaskButton === undefined
    ? existingSettingsSnap?.data()?.hideEndTaskButton === true
    : rawHideEndTaskButton;
  const allowAdminHotelTimeEditing = rawAllowAdminHotelTimeEditing === undefined
    ? existingSettingsSnap?.data()?.allowAdminHotelTimeEditing === true
    : rawAllowAdminHotelTimeEditing;
  const allowEditDeleteLockedSchedules = rawAllowEditDeleteLockedSchedules === undefined
    ? existingSettingsSnap?.data()?.allowEditDeleteLockedSchedules === true
    : rawAllowEditDeleteLockedSchedules;
  const allowDeleteArchivedSchedules = rawAllowDeleteArchivedSchedules === undefined
    ? existingSettingsSnap?.data()?.allowDeleteArchivedSchedules === true
    : rawAllowDeleteArchivedSchedules;
  const allowOverdueTimeExtension = request.data?.allowOverdueTimeExtension;
  const rawAllowEditCompletedTaskActualTime = request.data?.allowEditCompletedTaskActualTime;
  const allowEditCompletedTaskActualTime = rawAllowEditCompletedTaskActualTime === undefined
    ? false
    : rawAllowEditCompletedTaskActualTime;
  const workSupervisionEnabled = request.data?.workSupervisionEnabled;
  const rawWorkSupervisionCountdownMinutes = request.data?.workSupervisionCountdownMinutes;
  const workSupervisionCountdownMinutes = Number(rawWorkSupervisionCountdownMinutes);
  const rawWorkSupervisionLunchCreditMinutes = request.data?.workSupervisionLunchCreditMinutes;
  const workSupervisionLunchCreditMinutes = rawWorkSupervisionLunchCreditMinutes === undefined
    ? workSupervisionCountdownMinutes
    : Number(rawWorkSupervisionLunchCreditMinutes);
  const legacyWorkSupervisionExcludedEmployeeUid = typeof request.data?.workSupervisionExcludedEmployeeUid === "string"
    ? request.data.workSupervisionExcludedEmployeeUid.trim()
    : "";
  const rawWorkSupervisionExcludedEmployeeUids = Array.isArray(request.data?.workSupervisionExcludedEmployeeUids)
    ? request.data.workSupervisionExcludedEmployeeUids
    : (legacyWorkSupervisionExcludedEmployeeUid ? [legacyWorkSupervisionExcludedEmployeeUid] : []);
  let workSupervisionExcludedEmployeeUids = [...new Set(
    rawWorkSupervisionExcludedEmployeeUids
      .map((employeeUid) => String(employeeUid || "").trim())
      .filter(Boolean)
  )];

  if (maxExtendMinutes !== null && !ALLOWED_EXTEND_LIMITS.has(maxExtendMinutes)) {
    throw new HttpsError("invalid-argument", "Giới hạn thêm giờ chỉ được là 10, 20 hoặc 30 phút.");
  }
  if (typeof preventWorkOrderDeletion !== "boolean") {
    throw new HttpsError("invalid-argument", "Giá trị khóa xóa Phiếu không hợp lệ.");
  }
  if (typeof preventDispatchedPhotoRequirementEditing !== "boolean") {
    throw new HttpsError("invalid-argument", "Giá trị khóa chỉnh số Ảnh báo cáo không hợp lệ.");
  }
  if (typeof hideEndTaskButton !== "boolean") {
    throw new HttpsError("invalid-argument", "Giá trị ẩn nút Kết thúc không hợp lệ.");
  }
  if (typeof allowOverdueTimeExtension !== "boolean") {
    throw new HttpsError("invalid-argument", "Giá trị cho phép thêm giờ công việc quá hạn không hợp lệ.");
  }
  if (typeof allowEditCompletedTaskActualTime !== "boolean") {
    throw new HttpsError("invalid-argument", "Giá trị cho phép sửa Phiếu công việc đã hoàn thành không hợp lệ.");
  }
  if (typeof allowAdminHotelTimeEditing !== "boolean") {
    throw new HttpsError("invalid-argument", "Giá trị quyền chỉnh/thêm giờ Phiếu Hotel không hợp lệ.");
  }
  if (typeof allowEditDeleteLockedSchedules !== "boolean") {
    throw new HttpsError("invalid-argument", "Giá trị quyền sửa, xóa lịch đã khóa không hợp lệ.");
  }
  if (typeof allowDeleteArchivedSchedules !== "boolean") {
    throw new HttpsError("invalid-argument", "Giá trị quyền xóa lịch sử lịch không hợp lệ.");
  }
  if (typeof workSupervisionEnabled !== "boolean") {
    throw new HttpsError("invalid-argument", "Giá trị Giám sát công việc không hợp lệ.");
  }
  if (
    !Number.isInteger(workSupervisionCountdownMinutes)
    || workSupervisionCountdownMinutes < WORK_SUPERVISION_MIN_COUNTDOWN_MINUTES
    || workSupervisionCountdownMinutes > WORK_SUPERVISION_MAX_COUNTDOWN_MINUTES
  ) {
    throw new HttpsError("invalid-argument", "Thời gian Giám sát công việc phải từ 1 đến 30 phút.");
  }
  if (
    !Number.isInteger(workSupervisionLunchCreditMinutes)
    || workSupervisionLunchCreditMinutes < WORK_SUPERVISION_MIN_LUNCH_CREDIT_MINUTES
    || workSupervisionLunchCreditMinutes > WORK_SUPERVISION_MAX_LUNCH_CREDIT_MINUTES
  ) {
    throw new HttpsError("invalid-argument", "Số phút cộng thêm vào Phiếu nghỉ trưa phải từ 0 đến 30 phút.");
  }
  if (workSupervisionExcludedEmployeeUids.length > 500) {
    throw new HttpsError("invalid-argument", "Danh sách nhân viên miễn giám sát vượt quá giới hạn cho phép.");
  }
  if (workSupervisionExcludedEmployeeUids.some((employeeUid) => employeeUid.length > 128)) {
    throw new HttpsError("invalid-argument", "Nhân viên miễn giám sát không hợp lệ.");
  }

  const workSupervisionExcludedEmployeeNames = {};
  let removedInvalidExcludedEmployeeCount = 0;
  if (workSupervisionExcludedEmployeeUids.length) {
    const [settingsSnap, excludedEmployeeSnaps] = await Promise.all([
      existingSettingsSnap || db.doc("appSettings/workOrderControls").get(),
      Promise.all(workSupervisionExcludedEmployeeUids.map((employeeUid) => db.doc(`users/${employeeUid}`).get()))
    ]);
    const previousSettings = settingsSnap.data() || {};
    const previousExcludedEmployeeUids = Array.isArray(previousSettings.workSupervisionExcludedEmployeeUids)
      ? previousSettings.workSupervisionExcludedEmployeeUids
      : [previousSettings.workSupervisionExcludedEmployeeUid].filter(Boolean);
    const employeeProfiles = new Map();
    excludedEmployeeSnaps.forEach((excludedEmployeeSnap, index) => {
      const employeeUid = workSupervisionExcludedEmployeeUids[index];
      if (excludedEmployeeSnap.exists) employeeProfiles.set(employeeUid, excludedEmployeeSnap.data() || {});
    });
    const reconciled = reconcileExcludedEmployees(
      workSupervisionExcludedEmployeeUids,
      previousExcludedEmployeeUids,
      employeeProfiles
    );
    if (reconciled.hasInvalidNewUid) {
      throw new HttpsError("invalid-argument", "Tất cả tài khoản được miễn giám sát phải là nhân viên hợp lệ.");
    }
    workSupervisionExcludedEmployeeUids = reconciled.validUids;
    removedInvalidExcludedEmployeeCount = reconciled.removedStaleCount;
    workSupervisionExcludedEmployeeUids.forEach((employeeUid) => {
      const excludedEmployee = employeeProfiles.get(employeeUid);
      workSupervisionExcludedEmployeeNames[employeeUid] = supervisionEmployeeName({
        uid: employeeUid,
        ...excludedEmployee
      }).slice(0, 120);
    });
  }
  const workSupervisionExcludedEmployees = workSupervisionExcludedEmployeeUids.map((employeeUid) => ({
    uid: employeeUid,
    name: workSupervisionExcludedEmployeeNames[employeeUid] || "Nhân viên"
  }));
  const workSupervisionExcludedEmployeeUid = workSupervisionExcludedEmployeeUids[0] || "";
  const workSupervisionExcludedEmployeeName = workSupervisionExcludedEmployeeNames[workSupervisionExcludedEmployeeUid] || "";

  const settings = {
    maxExtendMinutes,
    preventWorkOrderDeletion,
    preventDispatchedPhotoRequirementEditing,
    hideEndTaskButton,
    allowOverdueTimeExtension,
    allowEditCompletedTaskActualTime,
    allowAdminHotelTimeEditing,
    allowEditDeleteLockedSchedules,
    allowDeleteArchivedSchedules,
    workSupervisionEnabled,
    workSupervisionCountdownMinutes,
    workSupervisionLunchCreditMinutes,
    workSupervisionExcludedEmployeeUids,
    workSupervisionExcludedEmployeeNames,
    workSupervisionExcludedEmployees,
    // Giữ hai field cũ để các bản client chưa cập nhật vẫn đọc được ít nhất người đầu tiên.
    workSupervisionExcludedEmployeeUid,
    workSupervisionExcludedEmployeeName,
    updatedAt: FieldValue.serverTimestamp(),
    updatedByUid: uid,
    updatedByName: String(adminProfile?.name || request.auth.token?.email || "Admin").slice(0, 120)
  };

  await db.doc("appSettings/workOrderControls").set(settings, { merge: true });

  // Khi Admin bật/tắt Giám sát công việc, đánh giá điều kiện ngay để giao diện
  // không phải chờ đến lượt Cloud Scheduler kế tiếp.
  await evaluateWorkSupervision({ source: "settings_save" });

  return {
    saved: true,
    removedInvalidExcludedEmployeeCount,
    settings: {
      maxExtendMinutes,
      preventWorkOrderDeletion,
      preventDispatchedPhotoRequirementEditing,
      hideEndTaskButton,
      allowOverdueTimeExtension,
      allowEditCompletedTaskActualTime,
      allowAdminHotelTimeEditing,
      allowEditDeleteLockedSchedules,
      allowDeleteArchivedSchedules,
      workSupervisionEnabled,
      workSupervisionCountdownMinutes,
      workSupervisionLunchCreditMinutes,
      workSupervisionExcludedEmployeeUids,
      workSupervisionExcludedEmployeeNames,
      workSupervisionExcludedEmployees,
      workSupervisionExcludedEmployeeUid,
      workSupervisionExcludedEmployeeName
    }
  };
});

exports.updateEmployeeProfile = onCall({
  region: REGION,
  timeoutSeconds: 30,
  memory: "256MiB"
}, async (request) => {
  const requesterUid = assertAuthenticated(request);
  const managerProfile = await assertCanManageEmployeeAccounts(requesterUid);
  const employeeUid = String(request.data?.employeeUid || "").trim();
  const name = String(request.data?.name || "").trim();
  const employeeGroupId = String(request.data?.employeeGroupId || "").trim();

  if (!employeeUid || employeeUid.length > 160 || employeeUid.includes("/")) {
    throw new HttpsError("invalid-argument", "Mã nhân viên không hợp lệ.");
  }
  if (!name || name.length > 80) {
    throw new HttpsError("invalid-argument", "Tên nhân viên phải có từ 1 đến 80 ký tự.");
  }
  if (employeeGroupId && (employeeGroupId.length > 160 || employeeGroupId.includes("/"))) {
    throw new HttpsError("invalid-argument", "Nhóm nhân viên không hợp lệ.");
  }

  const employeeRef = db.doc(`users/${employeeUid}`);
  const [employeeSnapshot, groupSnapshot] = await Promise.all([
    employeeRef.get(),
    employeeGroupId ? db.doc(`employeeGroups/${employeeGroupId}`).get() : Promise.resolve(null)
  ]);
  const employee = employeeSnapshot.exists ? employeeSnapshot.data() : null;
  if (!employee || employee.role !== "employee") {
    throw new HttpsError("not-found", "Không tìm thấy tài khoản Nhân viên cần cập nhật.");
  }
  if (employeeGroupId && !groupSnapshot?.exists) {
    throw new HttpsError("failed-precondition", "Nhóm nhân viên đã chọn không còn tồn tại.");
  }

  const employeeGroupName = employeeGroupId
    ? String(groupSnapshot.data()?.name || "").trim().slice(0, 80)
    : "";

  try {
    await getAdminAuth().updateUser(employeeUid, { displayName: name });
  } catch (error) {
    console.error("Could not update employee Authentication profile", error);
    throw new HttpsError("internal", "Không cập nhật được tên đăng nhập của nhân viên.");
  }

  await employeeRef.update({
    name,
    employeeGroupId,
    employeeGroupName,
    profileUpdatedAt: FieldValue.serverTimestamp(),
    profileUpdatedByUid: requesterUid,
    profileUpdatedByName: String(managerProfile?.name || request.auth.token?.email || "Admin").slice(0, 120)
  });

  return { updated: true, employeeUid, name, employeeGroupId, employeeGroupName };
});

exports.assignDraftTaskFromSupervisionLunch = onCall({
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 20
}, async (request) => {
  const adminUid = assertAuthenticated(request);
  const adminProfile = await assertAdmin(adminUid);
  const lunchTaskId = String(request.data?.lunchTaskId || "").trim();
  const sourceTaskId = String(request.data?.sourceTaskId || "").trim();

  if (!lunchTaskId || !sourceTaskId || lunchTaskId === sourceTaskId
    || lunchTaskId.includes("/") || sourceTaskId.includes("/")
    || lunchTaskId.length > 180 || sourceTaskId.length > 180) {
    throw new HttpsError("invalid-argument", "Phiếu nghỉ trưa hoặc công việc được chọn không hợp lệ.");
  }

  const lunchRef = db.doc(`tasks/${lunchTaskId}`);
  const sourceTaskRef = db.doc(`tasks/${sourceTaskId}`);
  const splitWorkOrderRef = db.doc(`workOrders/${`supervisionAssigned_${sourceTaskId}`.slice(0, 180)}`);
  const now = Timestamp.now();
  const adminName = String(adminProfile?.name || request.auth.token?.email || "Admin").slice(0, 120);

  const result = await db.runTransaction(async (transaction) => {
    const [lunchSnapshot, sourceTaskSnapshot] = await transaction.getAll(lunchRef, sourceTaskRef);
    if (!lunchSnapshot.exists) {
      throw new HttpsError("not-found", "Phiếu nghỉ trưa tự động không còn tồn tại.");
    }
    if (!sourceTaskSnapshot.exists) {
      throw new HttpsError("not-found", "Công việc chưa giao đã chọn không còn tồn tại.");
    }

    const lunchTask = lunchSnapshot.data() || {};
    const sourceTask = sourceTaskSnapshot.data() || {};
    const isAutomaticLunch = lunchTask.isLunchBreak === true
      && lunchTask.autoCreatedByWorkSupervision === true;
    if (!isAutomaticLunch || lunchTask.status !== "lunch_break" || !lunchTask.assignedToUid) {
      throw new HttpsError("failed-precondition", "Phiếu nghỉ trưa tự động đã kết thúc hoặc không còn sẵn sàng.");
    }
    if (sourceTask.status !== "draft") {
      throw new HttpsError("failed-precondition", "Công việc này đã được giao bởi một thao tác khác.");
    }

    const workOrderId = String(sourceTask.workOrderId || "").trim();
    if (!workOrderId) {
      throw new HttpsError("failed-precondition", "Công việc chưa thuộc Phiếu công việc hợp lệ.");
    }
    const workOrderRef = db.doc(`workOrders/${workOrderId}`);
    const workOrderSnapshot = await transaction.get(workOrderRef);
    if (!workOrderSnapshot.exists || workOrderSnapshot.data()?.status !== "draft") {
      throw new HttpsError("failed-precondition", "Phiếu công việc này không còn ở trạng thái Chưa giao việc.");
    }

    const siblingDraftQuery = db.collection("tasks")
      .where("workOrderId", "==", workOrderId);
    const siblingTaskSnapshot = await transaction.get(siblingDraftQuery);
    const siblingDraftCount = siblingTaskSnapshot.docs
      .filter((item) => item.data()?.status === "draft")
      .length;

    if (sourceTask.isHotel === true) {
      const activeHotelSnapshot = await transaction.get(
        db.collection("tasks").where("isHotel", "==", true)
      );
      const blockingHotel = activeHotelSnapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }))
        .find((task) => task.id !== sourceTaskId && isActivelyAssignedHotelTask(task));
      if (blockingHotel) {
        throw new HttpsError("failed-precondition", `Phiếu Hotel “${String(blockingHotel.title || "Làm Hotel")}" đang được thực hiện. Hãy đợi Phiếu này hoàn thành.`);
      }
    }

    const activeStart = firestoreTimestampOrNull(lunchTask.queueStartAt)
      || firestoreTimestampOrNull(lunchTask.dispatchedAt)
      || firestoreTimestampOrNull(lunchTask.createdAt)
      || now;
    const accumulatedWorkedMs = Math.max(0, Number(lunchTask.accumulatedWorkedMs || 0));
    const actualMs = accumulatedWorkedMs + Math.max(0, now.toMillis() - activeStart.toMillis());
    const actualMinutes = Math.max(0, Math.ceil(actualMs / 60000));
    const lunchResult = completedLunchResultFields(actualMinutes);
    const employeeUid = String(lunchTask.assignedToUid || "");
    const employeeName = String(lunchTask.assignedToName || "Nhân viên");
    const deadlineMinutes = Math.max(0, Number(sourceTask.deadlineMinutes || 0));
    if (deadlineMinutes <= 0) {
      throw new HttpsError("failed-precondition", "Công việc đã chọn chưa có thời gian hoàn thành hợp lệ.");
    }

    const nextStatus = sourceTask.isLunchBreak === true
      ? "lunch_break"
      : sourceTask.isHotel === true
        ? "hotel"
        : "doing";
    const originalWorkOrder = workOrderSnapshot.data() || {};
    const shouldSplitWorkOrder = siblingDraftCount > 1;
    const assignedWorkOrderId = shouldSplitWorkOrder ? splitWorkOrderRef.id : workOrderId;
    const assignedWorkOrderName = String(originalWorkOrder.name || sourceTask.workOrderName || "Phiếu công việc");

    transaction.update(lunchRef, {
      status: "completed",
      submittedAt: now,
      approvedAt: now,
      actualMinutes,
      resultType: lunchResult.resultType,
      differenceMinutes: lunchResult.differenceMinutes,
      differencePercent: lunchResult.differencePercent,
      autoCompletedByDraftTaskAssignment: true,
      autoCompletedAt: now,
      autoCompletedByUid: adminUid,
      autoCompletedByName: adminName,
      assignedDraftTaskId: sourceTaskId
    });

    transaction.update(sourceTaskRef, {
      assignedToUid: employeeUid,
      assignedToName: employeeName,
      assignedByUid: adminUid,
      assignedByName: adminName,
      status: nextStatus,
      dispatchedAt: now,
      queueStartAt: now,
      deadlineAt: Timestamp.fromMillis(now.toMillis() + Math.round(deadlineMinutes * 60 * 1000)),
      pauseStartedAt: null,
      remainingMsAtPause: null,
      accumulatedWorkedMs: Math.max(0, Number(sourceTask.accumulatedWorkedMs || 0)),
      workOrderId: assignedWorkOrderId,
      workOrderName: assignedWorkOrderName,
      workOrderTaskCount: shouldSplitWorkOrder ? 1 : Number(sourceTask.workOrderTaskCount || 1),
      rowIndex: shouldSplitWorkOrder ? 0 : Number(sourceTask.rowIndex || 0),
      originalDraftWorkOrderId: shouldSplitWorkOrder ? workOrderId : String(sourceTask.originalDraftWorkOrderId || ""),
      assignedFromSupervisionLunchTaskId: lunchTaskId,
      assignedFromSupervisionLunchAt: now
    });

    if (shouldSplitWorkOrder) {
      transaction.set(splitWorkOrderRef, {
        id: splitWorkOrderRef.id,
        name: assignedWorkOrderName,
        createdByUid: adminUid,
        createdByName: adminName,
        createdAt: now,
        updatedAt: now,
        taskCount: 1,
        status: "dispatched",
        splitFromDraftWorkOrderId: workOrderId,
        assignedFromSupervisionLunchTaskId: lunchTaskId
      }, { merge: false });
      transaction.update(workOrderRef, {
        taskCount: Math.max(1, siblingDraftCount - 1),
        updatedAt: now
      });
    } else {
      transaction.update(workOrderRef, {
        status: "dispatched",
        updatedAt: now
      });
    }

    const employeeNotificationRef = db.collection("notifications").doc();
    transaction.set(employeeNotificationRef, {
      id: employeeNotificationRef.id,
      recipientUid: employeeUid,
      type: "task_assigned_from_supervision_lunch",
      title: "Bạn có công việc mới",
      message: `Admin đã giao cho bạn “${String(sourceTask.title || "Công việc")}" và Phiếu nghỉ trưa tự động đã kết thúc.`,
      taskId: sourceTaskId,
      taskTitle: String(sourceTask.title || "Công việc"),
      actorUid: adminUid,
      actorName: adminName,
      createdAt: now,
      readAt: null
    });

    const adminNotificationRef = db.collection("notifications").doc();
    transaction.set(adminNotificationRef, {
      id: adminNotificationRef.id,
      recipientUid: adminUid,
      type: "task_assigned_from_supervision_lunch_admin",
      title: "Đã giao việc và kết thúc nghỉ trưa",
      message: `Đã giao “${String(sourceTask.title || "Công việc")}" cho ${employeeName}. Phiếu nghỉ trưa tự động đã kết thúc sau ${actualMinutes} phút.`,
      taskId: sourceTaskId,
      taskTitle: String(sourceTask.title || "Công việc"),
      actorUid: adminUid,
      actorName: adminName,
      createdAt: now,
      readAt: null
    });

    return {
      sourceTaskId,
      sourceTaskTitle: String(sourceTask.title || "Công việc"),
      employeeUid,
      employeeName,
      lunchActualMinutes: actualMinutes
    };
  });

  return { assigned: true, ...result };
});


// =========================
// Lên lịch Phiếu công việc theo Nhóm nhân viên
// =========================
function scheduledQueueTaskId(scheduleId, stage) {
  return crypto.createHash("sha256").update(`${stage}:${scheduleId}`).digest("hex").slice(0, 36);
}

function scheduledQueue(functionName) {
  return getAdminFunctions().taskQueue(`locations/${REGION}/functions/${functionName}`);
}

function normalizeScheduledWorkPhoto(photo = {}, index = 0) {
  const url = String(photo?.url || "").trim().slice(0, 4000);
  if (!url) return null;
  const uploadedAtMs = Number(photo?.uploadedAtMs || 0);
  return {
    id: String(photo?.id || `scheduled-photo-${index + 1}`).trim().slice(0, 180),
    url,
    storagePath: String(photo?.storagePath || photo?.fullPath || photo?.path || "").trim().slice(0, 1000),
    name: String(photo?.name || `Ảnh công việc ${index + 1}`).trim().slice(0, 220),
    contentType: String(photo?.contentType || "image/jpeg").trim().slice(0, 120),
    uploadedAt: firestoreTimestampOrNull(photo?.uploadedAt)
      || (Number.isFinite(uploadedAtMs) && uploadedAtMs > 0 ? Timestamp.fromMillis(uploadedAtMs) : Timestamp.now())
  };
}

function normalizeScheduledWorkOrderRows(rawRows) {
  if (!Array.isArray(rawRows) || !rawRows.length || rawRows.length > 50) {
    throw new HttpsError("invalid-argument", "Phiếu lên lịch cần từ 1 đến 50 công việc.");
  }

  const rows = rawRows.map((rawRow, index) => {
    const title = String(rawRow?.title || "").trim().slice(0, 180);
    const description = String(rawRow?.description || "").trim().slice(0, 3000);
    const taskDate = String(rawRow?.taskDate || "").trim();
    const isLunchBreak = rawRow?.isLunchBreak === true;
    const isHotel = rawRow?.isHotel === true;
    const isShip = rawRow?.isShip === true;
    const hotelPetCount = isHotel ? Math.max(0, Math.trunc(Number(rawRow?.hotelPetCount || 0))) : 0;
    const deadlineMinutes = Math.max(0, Number(rawRow?.deadlineMinutes || 0));
    const workPhotos = (Array.isArray(rawRow?.workPhotos) ? rawRow.workPhotos : [])
      .slice(0, 100)
      .map(normalizeScheduledWorkPhoto)
      .filter(Boolean);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(taskDate)) {
      throw new HttpsError("invalid-argument", `Công việc #${index + 1}: ngày giao việc không hợp lệ.`);
    }
    if (isLunchBreak && isHotel) {
      throw new HttpsError("invalid-argument", `Công việc #${index + 1}: không thể đồng thời là Nghỉ trưa và Hotel.`);
    }
    if (isHotel && (!hotelPetCount || hotelPetCount > 500)) {
      throw new HttpsError("invalid-argument", `Công việc #${index + 1}: Số lượng bé Hotel phải từ 1 đến 500.`);
    }
    if (!isHotel && (!deadlineMinutes || deadlineMinutes > 10080)) {
      throw new HttpsError("invalid-argument", `Công việc #${index + 1}: thời gian quy định không hợp lệ.`);
    }
    if (isLunchBreak && deadlineMinutes > 30) {
      throw new HttpsError("invalid-argument", `Công việc #${index + 1}: Phiếu Nghỉ trưa tối đa 30 phút.`);
    }

    return {
      index,
      title,
      description,
      taskDate,
      deadlineMinutes,
      isLunchBreak,
      isHotel,
      isShip,
      hotelPetCount,
      workPhotos
    };
  });

  if (rows.filter((row) => row.isHotel).length > 1) {
    throw new HttpsError("invalid-argument", "Mỗi Phiếu lên lịch chỉ được có tối đa 1 công việc Hotel.");
  }
  return rows;
}

function scheduledWorkOrderRowForClient(row = {}, index = 0) {
  return {
    index: Math.max(0, Math.trunc(Number(row.index ?? index))),
    title: String(row.title || ""),
    description: String(row.description || ""),
    taskDate: String(row.taskDate || ""),
    deadlineMinutes: Math.max(0, Number(row.deadlineMinutes || 0)),
    isLunchBreak: row.isLunchBreak === true,
    isHotel: row.isHotel === true,
    isShip: row.isShip === true,
    hotelPetCount: Math.max(0, Math.trunc(Number(row.hotelPetCount || 0))),
    workPhotos: (Array.isArray(row.workPhotos) ? row.workPhotos : []).slice(0, 100).map((photo, photoIndex) => ({
      id: String(photo?.id || `scheduled-photo-${photoIndex + 1}`),
      url: String(photo?.url || ""),
      storagePath: String(photo?.storagePath || ""),
      name: String(photo?.name || `Ảnh công việc ${photoIndex + 1}`),
      contentType: String(photo?.contentType || "image/jpeg"),
      uploadedAtMs: firestoreTimestampOrNull(photo?.uploadedAt)?.toMillis() || 0
    })).filter((photo) => photo.url)
  };
}

function normalizeScheduledAssignmentCountdownMinutes(value) {
  const parsed = Math.trunc(Number(value));
  if (
    Number.isInteger(parsed)
    && parsed >= SCHEDULED_GROUP_ASSIGNMENT_TIMEOUT_MIN_MINUTES
    && parsed <= SCHEDULED_GROUP_ASSIGNMENT_TIMEOUT_MAX_MINUTES
  ) return parsed;
  return SCHEDULED_GROUP_ASSIGNMENT_TIMEOUT_DEFAULT_MINUTES;
}

function normalizeScheduledRepeatMode(value) {
  return String(value || "none").trim().toLowerCase() === "daily" ? "daily" : "none";
}

function shiftScheduledIsoDate(dateValue, dayCount = 1) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateValue || ""));
  if (!match) return String(dateValue || "");
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  date.setUTCDate(date.getUTCDate() + dayCount);
  const pad = (part) => String(part).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function nextDailyScheduledRows(rows = []) {
  return rows.map((row) => ({
    ...row,
    taskDate: shiftScheduledIsoDate(row?.taskDate, 1)
  }));
}

async function ensureNextDailyScheduledOccurrence(scheduleId, schedule = {}) {
  if (normalizeScheduledRepeatMode(schedule.repeatMode) !== "daily") return null;
  const currentScheduledAt = firestoreTimestampOrNull(schedule.scheduledAt);
  if (!currentScheduledAt) return null;

  const nextScheduledAt = Timestamp.fromMillis(currentScheduledAt.toMillis() + SCHEDULED_DAILY_INTERVAL_MS);
  const seriesId = String(schedule.seriesId || scheduleId).slice(0, 180);
  const nextScheduleId = `daily_${crypto.createHash("sha256")
    .update(`${seriesId}:${nextScheduledAt.toMillis()}`)
    .digest("hex")
    .slice(0, 36)}`;
  const nextScheduleRef = db.doc(`scheduledWorkOrders/${nextScheduleId}`);
  const currentScheduleRef = db.doc(`scheduledWorkOrders/${scheduleId}`);
  let created = false;
  let canCreateNext = false;

  await db.runTransaction(async (transaction) => {
    const [nextSnapshot, currentSnapshot] = await transaction.getAll(nextScheduleRef, currentScheduleRef);
    const currentSchedule = currentSnapshot?.data() || {};
    if (
      !currentSnapshot?.exists
      || ["cancelled", "deleting"].includes(String(currentSchedule.status || ""))
      || normalizeScheduledRepeatMode(currentSchedule.repeatMode) !== "daily"
      || firestoreTimestampOrNull(currentSchedule.scheduledAt)?.toMillis() !== currentScheduledAt.toMillis()
      || String(currentSchedule.seriesId || scheduleId) !== seriesId
    ) return;
    canCreateNext = true;
    if (!nextSnapshot.exists) {
      const now = Timestamp.now();
      transaction.set(nextScheduleRef, {
        id: nextScheduleId,
        name: String(currentSchedule.name || "Phiếu công việc lên lịch").slice(0, 180),
        employeeGroupId: String(currentSchedule.employeeGroupId || "").slice(0, 180),
        employeeGroupName: String(currentSchedule.employeeGroupName || "Nhóm nhân viên").slice(0, 80),
        scheduledAt: nextScheduledAt,
        rows: nextDailyScheduledRows(Array.isArray(currentSchedule.rows) ? currentSchedule.rows : []),
        photoRequired: currentSchedule.photoRequired === true,
        requiredPhotoCount: Math.max(0, Math.min(100, Math.trunc(Number(currentSchedule.requiredPhotoCount || 0)))),
        assignmentCountdownMinutes: normalizeScheduledAssignmentCountdownMinutes(currentSchedule.assignmentCountdownMinutes),
        repeatMode: "daily",
        editDeletePolicy: normalizeScheduledEditDeletePolicy(currentSchedule.editDeletePolicy),
        seriesId,
        occurrenceIndex: Math.max(0, Math.trunc(Number(currentSchedule.occurrenceIndex || 0))) + 1,
        previousScheduleId: scheduleId,
        status: "pending",
        createdByUid: String(currentSchedule.createdByUid || "system").slice(0, 180),
        createdByName: String(currentSchedule.createdByName || "Admin").slice(0, 120),
        createdAt: now,
        updatedAt: now,
        materializationEnqueuedAt: null,
        generatedAt: null,
        generatedWorkOrderId: "",
        generatedTaskDateKey: "",
        assignmentDeadlineAt: null,
        assignmentCountdownStartedAt: null,
        assignmentCountdownWaitingForAvailableEmployee: false,
        availableEmployeeCountAtCountdownStart: 0,
        assignmentCountdownEmployeeUids: [],
        timeoutProcessedAt: null,
        assignedAt: null,
        assignedToUid: "",
        assignedToName: ""
      }, { merge: false });
      created = true;
    }
    transaction.set(currentScheduleRef, {
      nextScheduleId,
      nextScheduledAt,
      updatedAt: Timestamp.now()
    }, { merge: true });
  });

  if (!canCreateNext) return null;
  if (created) await tryEnqueueScheduledMaterialization(nextScheduleId, nextScheduledAt);
  return { nextScheduleId, nextScheduledAt, created };
}

async function enqueueScheduledStage(functionName, scheduleId, scheduleTime, stage) {
  await scheduledQueue(functionName).enqueue(
    { scheduleId },
    {
      scheduleTime,
      id: scheduledQueueTaskId(scheduleId, stage),
      dispatchDeadlineSeconds: 300
    }
  );
}

async function tryEnqueueScheduledMaterialization(scheduleId, scheduledAt) {
  const scheduleTime = firestoreTimestampOrNull(scheduledAt)?.toDate();
  if (!scheduleTime) return false;
  if (scheduleTime.getTime() - Date.now() > SCHEDULED_QUEUE_LOOKAHEAD_MS) return false;

  try {
    await enqueueScheduledStage(
      "materializeScheduledWorkOrder",
      scheduleId,
      scheduleTime,
      "materialize"
    );
    await db.doc(`scheduledWorkOrders/${scheduleId}`).set({
      materializationEnqueuedAt: Timestamp.now(),
      queueEnqueueError: FieldValue.delete()
    }, { merge: true });
    return true;
  } catch (error) {
    if (String(error?.code || "").includes("task-already-exists")) return true;
    console.error("Could not enqueue scheduled work order", scheduleId, error);
    await db.doc(`scheduledWorkOrders/${scheduleId}`).set({
      queueEnqueueError: String(error?.message || error).slice(0, 500),
      queueEnqueueFailedAt: Timestamp.now()
    }, { merge: true });
    return false;
  }
}

function scheduledAssignmentAvailableEmployees(usersSnapshot, activeTasksSnapshot, groupId, ignoredWorkOrderId = "") {
  const users = usersSnapshot.docs.map((userSnapshot) => ({
    ...userSnapshot.data(),
    uid: userSnapshot.id
  }));
  const tasks = activeTasksSnapshot.docs.map((taskSnapshot) => taskSnapshot.data() || {});
  return findAvailableScheduledEmployees(users, tasks, groupId, ignoredWorkOrderId);
}

function scheduledCountdownEligibleEmployees(usersSnapshot, activeTasksSnapshot, schedule, workOrderId) {
  const users = usersSnapshot.docs.map((userSnapshot) => ({ ...userSnapshot.data(), uid: userSnapshot.id }));
  const tasks = activeTasksSnapshot.docs.map((taskSnapshot) => taskSnapshot.data() || {});
  return findScheduledCountdownEmployees(
    users,
    tasks,
    schedule.employeeGroupId,
    workOrderId,
    schedule.assignmentCountdownEmployeeUids
  );
}

// Dừng Phiếu nghỉ trưa cùng transaction với thao tác đổi/xóa lịch. Giữ nguyên
// document và số phút đã nghỉ; thao tác giao việc đến trễ không thể làm nó chạy lại.
async function finishScheduledLunchesInTransaction(transaction, workOrderId, endedAt, reason) {
  const lunchSnapshot = await transaction.get(
    db.collection("tasks").where("sourceScheduledWorkOrderId", "==", workOrderId)
  );
  lunchSnapshot.docs.forEach((item) => {
    const lunch = item.data() || {};
    if (lunch.autoCreatedByScheduledGroupTimeout !== true
      || !["lunch_break", "overdue"].includes(String(lunch.status || ""))) return;
    transaction.update(item.ref, lunch.approvedAt
      ? { status: "completed" }
      : linkedLunchCompletionUpdate(lunch, endedAt, workOrderId, reason));
  });
}

async function enqueueScheduledAssignmentTimeout(scheduleId, assignmentDeadlineAt) {
  const deadline = firestoreTimestampOrNull(assignmentDeadlineAt);
  if (!deadline) return false;

  try {
    await enqueueScheduledStage(
      "processScheduledGroupAssignmentTimeout",
      scheduleId,
      deadline.toDate(),
      "assignment-timeout"
    );
    await db.doc(`scheduledWorkOrders/${scheduleId}`).set({
      timeoutEnqueuedAt: Timestamp.now(),
      timeoutQueueError: FieldValue.delete()
    }, { merge: true });
    return true;
  } catch (error) {
    if (String(error?.code || "").includes("task-already-exists")) return true;
    console.error("Could not enqueue scheduled assignment timeout", scheduleId, error);
    await db.doc(`scheduledWorkOrders/${scheduleId}`).set({
      timeoutQueueError: String(error?.message || error).slice(0, 500),
      timeoutQueueFailedAt: Timestamp.now()
    }, { merge: true });
    return false;
  }
}

exports.createScheduledWorkOrder = onCall({
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 20
}, async (request) => {
  const adminUid = assertAuthenticated(request);
  const adminProfile = await assertAdmin(adminUid);
  const name = String(request.data?.name || "").trim().slice(0, 180);
  const employeeGroupId = String(request.data?.employeeGroupId || "").trim();
  const scheduledForMs = Number(request.data?.scheduledForMs || 0);
  const requestedAssignmentCountdownMinutes = Number(request.data?.assignmentCountdownMinutes);
  const assignmentCountdownMinutes = normalizeScheduledAssignmentCountdownMinutes(
    requestedAssignmentCountdownMinutes
  );
  const repeatMode = normalizeScheduledRepeatMode(request.data?.repeatMode);
  const requestedEditDeletePolicy = request.data?.editDeletePolicy;
  const editDeletePolicy = normalizeScheduledEditDeletePolicy(requestedEditDeletePolicy);
  const photoRequired = request.data?.photoRequired === true;
  const requiredPhotoCount = photoRequired
    ? Math.max(1, Math.min(100, Math.trunc(Number(request.data?.requiredPhotoCount || 1))))
    : 0;
  const scheduledTaskDate = scheduledTaskDateKey(scheduledForMs, WORK_SUPERVISION_TIME_ZONE);
  const rows = normalizeScheduledWorkOrderRows(request.data?.rows).map((row) => ({
    ...row,
    taskDate: scheduledTaskDate
  }));

  if (!name) throw new HttpsError("invalid-argument", "Vui lòng nhập tên Phiếu công việc.");
  if (requestedEditDeletePolicy != null && !isValidScheduledEditDeletePolicy(requestedEditDeletePolicy)) {
    throw new HttpsError("invalid-argument", "Quyền Sửa-Xóa lịch không hợp lệ.");
  }
  if (
    !Number.isInteger(requestedAssignmentCountdownMinutes)
    || requestedAssignmentCountdownMinutes < SCHEDULED_GROUP_ASSIGNMENT_TIMEOUT_MIN_MINUTES
    || requestedAssignmentCountdownMinutes > SCHEDULED_GROUP_ASSIGNMENT_TIMEOUT_MAX_MINUTES
  ) {
    throw new HttpsError("invalid-argument", "Thời gian đếm ngược phải từ 1 đến 1440 phút.");
  }
  if (!employeeGroupId || employeeGroupId.includes("/") || employeeGroupId.length > 180) {
    throw new HttpsError("invalid-argument", "Vui lòng chọn Nhóm nhân viên hợp lệ.");
  }
  if (!Number.isFinite(scheduledForMs) || scheduledForMs < Date.now() + 5000) {
    throw new HttpsError("invalid-argument", "Thời điểm lên lịch phải sau thời điểm hiện tại ít nhất 5 giây.");
  }

  const groupSnapshot = await db.doc(`employeeGroups/${employeeGroupId}`).get();
  if (!groupSnapshot.exists) {
    throw new HttpsError("failed-precondition", "Nhóm nhân viên đã chọn không còn tồn tại.");
  }

  const scheduleRef = db.collection("scheduledWorkOrders").doc();
  const now = Timestamp.now();
  const scheduledAt = Timestamp.fromMillis(Math.trunc(scheduledForMs));
  const employeeGroupName = String(groupSnapshot.data()?.name || "Nhóm nhân viên").trim().slice(0, 80);
  const adminName = String(adminProfile?.name || request.auth.token?.email || "Admin").slice(0, 120);

  await scheduleRef.set({
    id: scheduleRef.id,
    name,
    employeeGroupId,
    employeeGroupName,
    scheduledAt,
    rows,
    photoRequired,
    requiredPhotoCount,
    assignmentCountdownMinutes,
    repeatMode,
    editDeletePolicy,
    seriesId: scheduleRef.id,
    occurrenceIndex: 0,
    status: "pending",
    createdByUid: adminUid,
    createdByName: adminName,
    createdAt: now,
    updatedAt: now,
    materializationEnqueuedAt: null,
    generatedAt: null,
    generatedWorkOrderId: "",
    generatedTaskDateKey: "",
    assignmentDeadlineAt: null,
    assignmentCountdownStartedAt: null,
    assignmentCountdownWaitingForAvailableEmployee: false,
    availableEmployeeCountAtCountdownStart: 0,
    assignmentCountdownEmployeeUids: [],
    timeoutProcessedAt: null,
    assignedAt: null,
    assignedToUid: "",
    assignedToName: ""
  });

  const enqueued = await tryEnqueueScheduledMaterialization(scheduleRef.id, scheduledAt);
  if (repeatMode === "daily") {
    try {
      await ensureNextDailyScheduledOccurrence(scheduleRef.id, {
        scheduledAt, repeatMode, seriesId: scheduleRef.id
      });
    } catch (error) {
      console.error("Không chuẩn bị được lịch lặp của ngày kế tiếp:", error);
    }
  }
  return {
    created: true,
    scheduleId: scheduleRef.id,
    scheduledForMs: scheduledAt.toMillis(),
    employeeGroupId,
    employeeGroupName,
    assignmentCountdownMinutes,
    repeatMode,
    editDeletePolicy,
    enqueued
  };
});

exports.updateScheduledWorkOrder = onCall({
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 20
}, async (request) => {
  const adminUid = assertAuthenticated(request);
  await assertAdmin(adminUid);
  const scheduleId = String(request.data?.scheduleId || "").trim();
  const name = String(request.data?.name || "").trim().slice(0, 180);
  const employeeGroupId = String(request.data?.employeeGroupId || "").trim();
  const scheduledForMs = Number(request.data?.scheduledForMs || 0);
  const requestedAssignmentCountdownMinutes = Number(request.data?.assignmentCountdownMinutes);
  const assignmentCountdownMinutes = normalizeScheduledAssignmentCountdownMinutes(
    requestedAssignmentCountdownMinutes
  );
  const repeatMode = normalizeScheduledRepeatMode(request.data?.repeatMode);
  const requestedEditDeletePolicy = request.data?.editDeletePolicy;
  const editDeletePolicy = normalizeScheduledEditDeletePolicy(requestedEditDeletePolicy);
  const photoRequired = request.data?.photoRequired === true;
  const requiredPhotoCount = photoRequired
    ? Math.max(1, Math.min(100, Math.trunc(Number(request.data?.requiredPhotoCount || 1))))
    : 0;
  const scheduledTaskDate = scheduledTaskDateKey(scheduledForMs, WORK_SUPERVISION_TIME_ZONE);
  const rows = normalizeScheduledWorkOrderRows(request.data?.rows).map((row) => ({
    ...row,
    taskDate: scheduledTaskDate
  }));

  if (!scheduleId || scheduleId.includes("/") || scheduleId.length > 180) {
    throw new HttpsError("invalid-argument", "Lịch Phiếu công việc không hợp lệ.");
  }
  if (!name) throw new HttpsError("invalid-argument", "Vui lòng nhập tên Phiếu công việc.");
  if (requestedEditDeletePolicy != null && !isValidScheduledEditDeletePolicy(requestedEditDeletePolicy)) {
    throw new HttpsError("invalid-argument", "Quyền Sửa-Xóa lịch không hợp lệ.");
  }
  if (
    !Number.isInteger(requestedAssignmentCountdownMinutes)
    || requestedAssignmentCountdownMinutes < SCHEDULED_GROUP_ASSIGNMENT_TIMEOUT_MIN_MINUTES
    || requestedAssignmentCountdownMinutes > SCHEDULED_GROUP_ASSIGNMENT_TIMEOUT_MAX_MINUTES
  ) {
    throw new HttpsError("invalid-argument", "Thời gian đếm ngược phải từ 1 đến 1440 phút.");
  }
  if (!employeeGroupId || employeeGroupId.includes("/") || employeeGroupId.length > 180) {
    throw new HttpsError("invalid-argument", "Vui lòng chọn Nhóm nhân viên hợp lệ.");
  }
  if (!Number.isFinite(scheduledForMs)) {
    throw new HttpsError("invalid-argument", "Thời điểm lên lịch không hợp lệ.");
  }

  const scheduleRef = db.doc(`scheduledWorkOrders/${scheduleId}`);
  const groupRef = db.doc(`employeeGroups/${employeeGroupId}`);
  const settingsRef = db.doc("appSettings/workOrderControls");
  const replacedHistoryRef = db.collection("replacedScheduledWorkOrders").doc();
  const scheduledAt = Timestamp.fromMillis(Math.trunc(scheduledForMs));
  let employeeGroupName = "Nhóm nhân viên";
  let previousStatus = "pending";
  let generatedWorkOrderId = "";
  let existingNextScheduleId = "";
  let seriesId = scheduleId;
  let allowEditDeleteLockedSchedules = false;

  await db.runTransaction(async (transaction) => {
    const [scheduleSnapshot, groupSnapshot, settingsSnapshot] = await transaction.getAll(
      scheduleRef, groupRef, settingsRef
    );
    allowEditDeleteLockedSchedules = settingsSnapshot.data()?.allowEditDeleteLockedSchedules === true;
    if (!scheduleSnapshot.exists) {
      throw new HttpsError("not-found", "Lịch Phiếu công việc không còn tồn tại.");
    }
    const currentSchedule = scheduleSnapshot.data() || {};
    if (String(currentSchedule.createdByUid || "") !== adminUid) {
      throw new HttpsError("permission-denied", "Bạn không có quyền chỉnh sửa lịch này.");
    }
    if (!canModifyScheduledWorkOrder(currentSchedule, allowEditDeleteLockedSchedules)) {
      throw new HttpsError("failed-precondition", "Lịch này đã khóa Sửa-Xóa và không thể chỉnh sửa.");
    }
    previousStatus = String(currentSchedule.status || "pending");
    if (!["pending", "generated", "failed"].includes(previousStatus)) {
      throw new HttpsError(
        "failed-precondition",
        previousStatus === "assigned"
          ? "Lịch này đã giao việc nên không thể thay đổi dữ liệu công việc đã giao."
          : "Lịch này không còn ở trạng thái có thể chỉnh sửa."
      );
    }
    if (previousStatus !== "generated" && scheduledForMs < Date.now() + 5000) {
      throw new HttpsError("invalid-argument", "Thời điểm lên lịch phải sau thời điểm hiện tại ít nhất 5 giây.");
    }
    if (!groupSnapshot.exists) {
      throw new HttpsError("failed-precondition", "Nhóm nhân viên đã chọn không còn tồn tại.");
    }

    employeeGroupName = String(groupSnapshot.data()?.name || "Nhóm nhân viên").trim().slice(0, 80);
    generatedWorkOrderId = String(
      currentSchedule.generatedWorkOrderId || `scheduled_${scheduleId}`
    ).slice(0, 180);
    existingNextScheduleId = String(currentSchedule.nextScheduleId || "").slice(0, 180);
    seriesId = String(currentSchedule.seriesId || scheduleId).slice(0, 180);
    const updatedAt = Timestamp.now();
    await finishScheduledLunchesInTransaction(transaction, generatedWorkOrderId, updatedAt, "updated");
    // Bản lịch cũ chỉ dùng để xem lại. Nó không nằm trong scheduledWorkOrders,
    // nên không thể kích hoạt bộ đếm hoặc tự tạo Phiếu lần nữa.
    transaction.set(replacedHistoryRef, {
      sourceScheduleId: scheduleId,
      name: String(currentSchedule.name || "Phiếu công việc").slice(0, 180),
      employeeGroupId: String(currentSchedule.employeeGroupId || "").slice(0, 180),
      employeeGroupName: String(currentSchedule.employeeGroupName || "Nhóm nhân viên").slice(0, 80),
      scheduledAt: currentSchedule.scheduledAt || null,
      taskNames: (Array.isArray(currentSchedule.rows) ? currentSchedule.rows : [])
        .map((row) => String(row?.title || "").trim().slice(0, 180))
        .filter(Boolean),
      assignmentCountdownMinutes: normalizeScheduledAssignmentCountdownMinutes(currentSchedule.assignmentCountdownMinutes),
      repeatMode: normalizeScheduledRepeatMode(currentSchedule.repeatMode),
      editDeletePolicy: normalizeScheduledEditDeletePolicy(currentSchedule.editDeletePolicy),
      seriesId,
      occurrenceIndex: Math.max(0, Math.trunc(Number(currentSchedule.occurrenceIndex || 0))),
      status: "replaced",
      replacementPreviousStatus: previousStatus,
      createdByUid: adminUid,
      createdAt: currentSchedule.createdAt || updatedAt,
      replacedAt: updatedAt,
      replacedByUid: adminUid
    });
    const nextScheduleData = {
      name,
      employeeGroupId,
      employeeGroupName,
      scheduledAt,
      rows,
      photoRequired,
      requiredPhotoCount,
      assignmentCountdownMinutes,
      repeatMode,
      editDeletePolicy,
      nextScheduleId: FieldValue.delete(),
      nextScheduledAt: FieldValue.delete(),
      updatedAt,
      materializationEnqueuedAt: null,
      queueEnqueueError: FieldValue.delete(),
      queueEnqueueFailedAt: FieldValue.delete(),
      failureReason: FieldValue.delete()
    };

    if (previousStatus === "generated") {
      transaction.update(scheduleRef, {
        ...nextScheduleData,
        status: "updating"
      });
      return;
    }
    transaction.update(scheduleRef, {
      ...nextScheduleData,
      status: "pending"
    });
  });

  if (previousStatus === "generated") {
    const taskSnapshot = await db.collection("tasks").where("workOrderId", "==", generatedWorkOrderId).get();
    const oldHotelDates = Array.from(new Set(taskSnapshot.docs
      .filter((item) => item.data()?.isHotel === true)
      .map((item) => String(item.data()?.taskDate || "").trim())
      .filter((dateKey) => /^\d{4}-\d{2}-\d{2}$/.test(dateKey))));
    const refsToDelete = new Map([
      [db.doc(`workOrders/${generatedWorkOrderId}`).path, db.doc(`workOrders/${generatedWorkOrderId}`)]
    ]);
    taskSnapshot.docs.forEach((item) => refsToDelete.set(item.ref.path, item.ref));
    const refs = [...refsToDelete.values()];
    for (let offset = 0; offset < refs.length; offset += 450) {
      const batch = db.batch();
      refs.slice(offset, offset + 450).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }
    await Promise.all(oldHotelDates.map((dateKey) => cleanupHotelDailyDataIfNoTasks(dateKey)));

    await db.runTransaction(async (transaction) => {
      const scheduleSnapshot = await transaction.get(scheduleRef);
      if (!scheduleSnapshot.exists || String(scheduleSnapshot.data()?.status || "") !== "updating") {
        throw new HttpsError("aborted", "Lịch đã thay đổi trong lúc cập nhật. Vui lòng thử lại.");
      }
      transaction.update(scheduleRef, {
        status: "pending",
        generatedAt: null,
        generatedWorkOrderId: "",
        generatedTaskDateKey: "",
        firstTaskId: "",
        assignmentDeadlineAt: null,
        assignmentCountdownStartedAt: null,
        assignmentCountdownWaitingForAvailableEmployee: false,
        availableEmployeeCountAtCountdownStart: 0,
        assignmentCountdownEmployeeUids: [],
        timeoutProcessedAt: null,
        assignedAt: null,
        assignedToUid: "",
        assignedToName: "",
        nextScheduleId: FieldValue.delete(),
        nextScheduledAt: FieldValue.delete(),
        updatedAt: Timestamp.now()
      });
    });

  }

  if (existingNextScheduleId) {
    const nextScheduleRef = db.doc(`scheduledWorkOrders/${existingNextScheduleId}`);
    const nextScheduleSnapshot = await nextScheduleRef.get();
    const nextSchedule = nextScheduleSnapshot.data() || {};
    const canUpdateNext = nextScheduleSnapshot.exists
      && String(nextSchedule.previousScheduleId || "") === scheduleId
      && String(nextSchedule.createdByUid || "") === adminUid
      && String(nextSchedule.status || "") === "pending"
      && canModifyScheduledWorkOrder(nextSchedule, allowEditDeleteLockedSchedules);
    if (canUpdateNext) {
      // Lịch kế tiếp đã được tạo sớm: bỏ bản cũ để dữ liệu chỉnh sửa được áp dụng.
      await nextScheduleRef.delete();
    }
  }

  let enqueued = false;
  if (scheduledAt.toMillis() <= Date.now() + 1000) {
    await materializeScheduledWorkOrderById(scheduleId);
    enqueued = true;
  } else {
    enqueued = await tryEnqueueScheduledMaterialization(scheduleId, scheduledAt);
  }
  if (repeatMode === "daily") {
    try {
      await ensureNextDailyScheduledOccurrence(scheduleId, {
        scheduledAt, repeatMode, seriesId
      });
    } catch (error) {
      console.error("Không chuẩn bị lại được lịch lặp của ngày kế tiếp:", error);
    }
  }
  return {
    updated: true,
    scheduleId,
    replacedHistoryId: replacedHistoryRef.id,
    scheduledForMs: scheduledAt.toMillis(),
    employeeGroupId,
    employeeGroupName,
    assignmentCountdownMinutes,
    repeatMode,
    editDeletePolicy,
    enqueued
  };
});

exports.listScheduledWorkOrders = onCall({
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 20
}, async (request) => {
  const adminUid = assertAuthenticated(request);
  await assertAdmin(adminUid);
  let snapshot = await db.collection("scheduledWorkOrders").get();
  const nowMs = Date.now();
  const todayKey = scheduledTaskDateKey(nowMs, WORK_SUPERVISION_TIME_ZONE);
  const schedulesNeedingNext = snapshot.docs.filter((item) => {
    const schedule = item.data() || {};
    return String(schedule.createdByUid || "") === adminUid
      && shouldPrepareNextDailyScheduledOccurrence(
        schedule,
        scheduledTaskDateKey(firestoreTimestampOrNull(schedule.scheduledAt)?.toMillis(), WORK_SUPERVISION_TIME_ZONE),
        todayKey
      );
  });
  for (const item of schedulesNeedingNext) {
    await ensureNextDailyScheduledOccurrence(item.id, item.data() || {});
  }
  if (schedulesNeedingNext.length) snapshot = await db.collection("scheduledWorkOrders").get();
  const [deletedSnapshot, replacedSnapshot] = await Promise.all([
    db.collection("deletedScheduledWorkOrders").where("createdByUid", "==", adminUid).get(),
    db.collection("replacedScheduledWorkOrders").where("createdByUid", "==", adminUid).get()
  ]);
  const scheduleItems = [...snapshot.docs, ...deletedSnapshot.docs, ...replacedSnapshot.docs]
    .map((item) => ({ id: item.id, ...item.data() }))
    .filter((item) => String(item.createdByUid || "") === adminUid);
  const convertedWorkOrderIds = new Set(scheduleItems
    .filter((item) => item.status === "converted")
    .map((item) => String(item.convertedWorkOrderId || "").trim())
    .filter(Boolean));
  const assignedMissingName = scheduleItems.filter((item) => item.status === "assigned"
    && item.hotelDelivered !== true && !String(item.assignedToName || "").trim());
  const relatedWorkOrderIds = new Set([
    ...convertedWorkOrderIds,
    ...assignedMissingName.map((item) => String(item.generatedWorkOrderId || "").trim()).filter(Boolean)
  ]);
  const relatedTasks = [];
  const relatedIds = [...relatedWorkOrderIds];
  for (let offset = 0; offset < relatedIds.length; offset += 25) {
    const taskSnapshot = await db.collection("tasks")
      .where("workOrderId", "in", relatedIds.slice(offset, offset + 25))
      .get();
    relatedTasks.push(...taskSnapshot.docs.map((task) => task.data() || {}));
  }
  const relatedAssignees = collectWorkOrderAssignees(relatedTasks, relatedWorkOrderIds);
  const assignedHistoryNames = new Map();
  for (let offset = 0; offset < assignedMissingName.length; offset += 50) {
    const historyItems = assignedMissingName.slice(offset, offset + 50);
    const historySnapshots = await db.getAll(...historyItems
      .map((item) => db.doc(`workAssignmentHistory/${`scheduled_${item.id}`.slice(0, 180)}`)));
    historySnapshots.forEach((historySnapshot, index) => {
      if (!historySnapshot.exists) return;
      const history = historySnapshot.data() || {};
      const name = String(history.assignedEmployeeNames?.[0] || "").trim().slice(0, 120);
      if (String(history.scheduleId || "") === historyItems[index].id && name) {
        assignedHistoryNames.set(historyItems[index].id, name);
      }
    });
  }
  const schedules = scheduleItems
    .sort((left, right) => (
      (firestoreTimestampOrNull(right.scheduledAt)?.toMillis() || 0)
      - (firestoreTimestampOrNull(left.scheduledAt)?.toMillis() || 0)
    ))
    .map((item) => ({
      id: item.id,
      name: String(item.name || "Phiếu công việc"),
      scheduledForMs: firestoreTimestampOrNull(item.scheduledAt)?.toMillis() || 0,
      employeeGroupId: String(item.employeeGroupId || ""),
      employeeGroupName: String(item.employeeGroupName || "Nhóm nhân viên"),
      rows: (Array.isArray(item.rows) ? item.rows : []).map(scheduledWorkOrderRowForClient),
      photoRequired: item.photoRequired === true,
      requiredPhotoCount: Math.max(0, Math.min(100, Math.trunc(Number(item.requiredPhotoCount || 0)))),
      taskNames: Array.isArray(item.taskNames)
        ? item.taskNames.map((name) => String(name || "").trim()).filter(Boolean)
        : (Array.isArray(item.rows) ? item.rows : [])
          .map((row) => String(row?.title || "").trim())
          .filter(Boolean),
      assignmentCountdownMinutes: normalizeScheduledAssignmentCountdownMinutes(item.assignmentCountdownMinutes),
      repeatMode: normalizeScheduledRepeatMode(item.repeatMode),
      editDeletePolicy: normalizeScheduledEditDeletePolicy(item.editDeletePolicy),
      seriesId: String(item.seriesId || item.id),
      sourceScheduleId: String(item.sourceScheduleId || ""),
      occurrenceIndex: Math.max(0, Math.trunc(Number(item.occurrenceIndex || 0))),
      status: String(item.status || "pending"),
      assignedToName: String(String(item.assignedToName || "").trim() || assignedHistoryNames.get(item.id)
        || relatedAssignees.get(String(item.generatedWorkOrderId || "").trim())?.[0] || "").slice(0, 120),
      assignedToNames: item.status === "converted"
        ? relatedAssignees.get(String(item.convertedWorkOrderId || "").trim()) || []
        : [],
      assignmentCountdownWaitingForAvailableEmployee: item.assignmentCountdownWaitingForAvailableEmployee === true,
      assignmentCountdownStartedAtMs: firestoreTimestampOrNull(item.assignmentCountdownStartedAt)?.toMillis() || 0,
      assignmentDeadlineAtMs: firestoreTimestampOrNull(item.assignmentDeadlineAt)?.toMillis() || 0,
      generatedWorkOrderId: String(item.generatedWorkOrderId || ""),
      convertedWorkOrderId: String(item.convertedWorkOrderId || ""),
      hotelDelivered: item.hotelDelivered === true,
      hotelDeliveredAtMs: firestoreTimestampOrNull(item.hotelDeliveredAt)?.toMillis() || 0,
      createdAtMs: firestoreTimestampOrNull(item.createdAt)?.toMillis() || 0,
      deletedAtMs: firestoreTimestampOrNull(item.deletedAt)?.toMillis() || 0,
      replacedAtMs: firestoreTimestampOrNull(item.replacedAt)?.toMillis() || 0,
      deletionReason: String(item.deletionReason || "")
    }));

  return { schedules };
});

exports.deleteScheduledWorkOrder = onCall({
  region: REGION,
  timeoutSeconds: 120,
  memory: "256MiB",
  maxInstances: 20
}, async (request) => {
  const adminUid = assertAuthenticated(request);
  await assertAdmin(adminUid);
  const scheduleId = String(request.data?.scheduleId || "").trim();
  const deletionReason = typeof request.data?.reason === "string" ? request.data.reason.trim() : "";
  if (!scheduleId || scheduleId.includes("/") || scheduleId.length > 180) {
    throw new HttpsError("invalid-argument", "Lịch Phiếu công việc không hợp lệ.");
  }
  if (!deletionReason || deletionReason.length > 500) {
    throw new HttpsError("invalid-argument", "Vui lòng nhập lý do xóa lịch (tối đa 500 ký tự).");
  }

  const scheduleRef = db.doc(`scheduledWorkOrders/${scheduleId}`);
  const schedule = await db.runTransaction(async (transaction) => {
    const [scheduleSnapshot, settingsSnapshot] = await transaction.getAll(
      scheduleRef, db.doc("appSettings/workOrderControls")
    );
    if (!scheduleSnapshot.exists) {
      throw new HttpsError("not-found", "Lịch Phiếu công việc không còn tồn tại.");
    }
    const currentSchedule = scheduleSnapshot.data() || {};
    if (String(currentSchedule.createdByUid || "") !== adminUid) {
      throw new HttpsError("permission-denied", "Bạn không có quyền xóa lịch này.");
    }
    if (!canModifyScheduledWorkOrder(
      currentSchedule, settingsSnapshot.data()?.allowEditDeleteLockedSchedules === true
    )) {
      throw new HttpsError("failed-precondition", "Lịch này đã khóa Sửa-Xóa và không thể xóa.");
    }
    const generatedWorkOrderId = String(currentSchedule.generatedWorkOrderId || `scheduled_${scheduleId}`).slice(0, 180);
    const deletingAt = Timestamp.now();
    await finishScheduledLunchesInTransaction(transaction, generatedWorkOrderId, deletingAt, "deleted");
    const deletionPreviousStatus = String(
      currentSchedule.deletionPreviousStatus || currentSchedule.status || "pending"
    );
    transaction.update(scheduleRef, {
      status: "deleting",
      deletionPreviousStatus,
      deletionReason,
      deletingAt,
      deletingByUid: adminUid,
      updatedAt: deletingAt
    });
    return { ...currentSchedule, deletionPreviousStatus, deletionReason };
  });

  const generatedWorkOrderId = String(schedule.generatedWorkOrderId || "").trim();
  const workOrderRef = generatedWorkOrderId
    ? db.doc(`workOrders/${generatedWorkOrderId}`)
    : null;
  const [workOrderSnapshot, taskSnapshot] = await Promise.all([
    workOrderRef ? workOrderRef.get() : Promise.resolve(null),
    generatedWorkOrderId
      ? db.collection("tasks").where("workOrderId", "==", generatedWorkOrderId).get()
      : Promise.resolve(null)
  ]);
  const workOrder = workOrderSnapshot?.exists ? workOrderSnapshot.data() || {} : {};
  const shouldRemoveGeneratedDraft = Boolean(
    String(schedule.deletionPreviousStatus || schedule.status || "") === "generated"
    || (
      workOrderSnapshot?.exists
      && workOrder.scheduledWorkOrder === true
      && workOrder.status === "draft"
      && workOrder.scheduledGroupAssignmentPending === true
    )
  );

  const refsToDelete = new Map();
  if (shouldRemoveGeneratedDraft && workOrderRef) {
    refsToDelete.set(workOrderRef.path, workOrderRef);
    taskSnapshot?.docs.forEach((item) => refsToDelete.set(item.ref.path, item.ref));
  }
  const refs = [...refsToDelete.values()];
  for (let offset = 0; offset < refs.length; offset += 450) {
    const batch = db.batch();
    refs.slice(offset, offset + 450).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }

  // Chỉ giữ một bản ghi lịch sử để hiển thị; lịch hoạt động vẫn bị xóa khỏi
  // scheduledWorkOrders. Ghi lịch sử và xóa lịch cùng một batch để không mất dòng.
  const deletedAt = Timestamp.now();
  const deletedScheduleRef = db.doc(`deletedScheduledWorkOrders/${scheduleId}`);
  const finalBatch = db.batch();
  finalBatch.set(deletedScheduleRef, {
    name: String(schedule.name || "Phiếu công việc").slice(0, 180),
    employeeGroupId: String(schedule.employeeGroupId || "").slice(0, 180),
    employeeGroupName: String(schedule.employeeGroupName || "Nhóm nhân viên").slice(0, 80),
    scheduledAt: schedule.scheduledAt || null,
    taskNames: (Array.isArray(schedule.rows) ? schedule.rows : [])
      .map((row) => String(row?.title || "").trim().slice(0, 180))
      .filter(Boolean),
    assignmentCountdownMinutes: normalizeScheduledAssignmentCountdownMinutes(schedule.assignmentCountdownMinutes),
    repeatMode: normalizeScheduledRepeatMode(schedule.repeatMode),
    editDeletePolicy: normalizeScheduledEditDeletePolicy(schedule.editDeletePolicy),
    seriesId: String(schedule.seriesId || scheduleId).slice(0, 180),
    occurrenceIndex: Math.max(0, Math.trunc(Number(schedule.occurrenceIndex || 0))),
    status: "deleted",
    deletionPreviousStatus: String(schedule.deletionPreviousStatus || "pending").slice(0, 40),
    deletionReason: String(schedule.deletionReason || "").trim().slice(0, 500),
    createdByUid: adminUid,
    createdAt: schedule.createdAt || deletedAt,
    deletedAt,
    deletedByUid: adminUid
  });
  finalBatch.delete(scheduleRef);
  await finalBatch.commit();

  return {
    deleted: true,
    scheduleId,
    deletedGeneratedDraft: shouldRemoveGeneratedDraft,
    deletedDocumentCount: refs.length + 1
  };
});

exports.purgeScheduledWorkOrderHistory = onCall({
  region: REGION,
  timeoutSeconds: 30,
  memory: "256MiB",
  maxInstances: 20
}, async (request) => {
  const adminUid = assertAuthenticated(request);
  await assertAdmin(adminUid);
  const scheduleId = String(request.data?.scheduleId || "").trim();
  const historyStatus = String(request.data?.historyStatus || "").trim();
  if (!scheduleId || scheduleId.includes("/") || scheduleId.length > 180) {
    throw new HttpsError("invalid-argument", "Lịch Phiếu công việc không hợp lệ.");
  }
  if (historyStatus !== "deleted" && historyStatus !== "replaced") {
    throw new HttpsError("invalid-argument", "Chỉ được xóa lịch sử Đã xóa hoặc Đã thay thế.");
  }
  const historyCollection = historyStatus === "deleted"
    ? "deletedScheduledWorkOrders"
    : "replacedScheduledWorkOrders";

  const historyRef = db.doc(`${historyCollection}/${scheduleId}`);
  const settingsRef = db.doc("appSettings/workOrderControls");
  await db.runTransaction(async (transaction) => {
    const [historySnapshot, settingsSnapshot] = await transaction.getAll(historyRef, settingsRef);
    if (settingsSnapshot.data()?.allowDeleteArchivedSchedules !== true) {
      throw new HttpsError("failed-precondition", "Cài đặt xóa lịch Đã xóa và Đã thay thế chưa được bật.");
    }
    if (!historySnapshot.exists) {
      throw new HttpsError("not-found", "Dòng lịch sử này không còn tồn tại.");
    }
    const history = historySnapshot.data() || {};
    if (String(history.createdByUid || "") !== adminUid) {
      throw new HttpsError("permission-denied", "Bạn không có quyền xóa dòng lịch sử này.");
    }
    if (String(history.status || "") !== historyStatus) {
      throw new HttpsError("failed-precondition", "Trạng thái dòng lịch sử đã thay đổi.");
    }
    transaction.delete(historyRef);
  });

  return { deleted: true, scheduleId, historyStatus };
});

async function processScheduledGeneratedWorkOrderArrival(request, arrivalType) {
  const adminUid = assertAuthenticated(request);
  await assertAdmin(adminUid);
  const workOrderId = String(request.data?.workOrderId || "").trim();
  if (!workOrderId || workOrderId.includes("/") || workOrderId.length > 180) {
    throw new HttpsError("invalid-argument", "Phiếu công việc không hợp lệ.");
  }
  if (!["spa", "hotel"].includes(arrivalType)) {
    throw new HttpsError("invalid-argument", "Lựa chọn Đã mang đến không hợp lệ.");
  }

  const workOrderRef = db.doc(`workOrders/${workOrderId}`);
  const conversion = await db.runTransaction(async (transaction) => {
    const workOrderSnapshot = await transaction.get(workOrderRef);
    const workOrder = workOrderSnapshot.data() || {};
    const scheduleId = String(workOrder.scheduleId || "");
    if (!workOrderSnapshot.exists || !scheduleId || scheduleId.includes("/")
      || workOrder.scheduledWorkOrder !== true || workOrder.status !== "draft"
      || workOrder.scheduledGroupAssignmentPending !== true) {
      throw new HttpsError("failed-precondition", "Phiếu này không còn là Phiếu chưa giao việc được tạo từ lịch.");
    }
    if (String(workOrder.createdByUid || "") !== adminUid) {
      throw new HttpsError("permission-denied", "Bạn không có quyền chuyển Phiếu này.");
    }

    const scheduleRef = db.doc(`scheduledWorkOrders/${scheduleId}`);
    const scheduleSnapshot = await transaction.get(scheduleRef);
    const schedule = scheduleSnapshot.data() || {};
    if (!scheduleSnapshot.exists || String(schedule.createdByUid || "") !== adminUid
      || schedule.status !== "generated" || String(schedule.generatedWorkOrderId || "") !== workOrderId) {
      throw new HttpsError("failed-precondition", "Lịch tạo ra Phiếu này không còn chờ giao.");
    }
    if (!canModifyScheduledWorkOrder(schedule)
      || !canModifyScheduledWorkOrder({ editDeletePolicy: workOrder.scheduledEditDeletePolicy })) {
      throw new HttpsError("failed-precondition", "Lịch này đã khóa Sửa-Xóa và không thể chuyển Phiếu.");
    }

    const taskSnapshot = await transaction.get(db.collection("tasks").where("workOrderId", "==", workOrderId));
    const lunchSnapshot = await transaction.get(
      db.collection("tasks").where("sourceScheduledWorkOrderId", "==", workOrderId)
    );
    const tasks = taskSnapshot.docs;
    if (!tasks.length || tasks.length !== Number(workOrder.taskCount || 0)
      || tasks.some((item) => {
        const task = item.data() || {};
        return task.status !== "draft" || Boolean(task.assignedToUid)
          || task.scheduledWorkOrder !== true || String(task.scheduleId || "") !== scheduleId;
      })) {
      throw new HttpsError("failed-precondition", "Các công việc trong Phiếu đã thay đổi; vui lòng tải lại.");
    }
    if (lunchSnapshot.docs.some((item) => {
      const lunch = item.data() || {};
      return lunch.autoCreatedByScheduledGroupTimeout !== true
        || String(lunch.scheduleId || "") !== scheduleId
        || !["lunch_break", "overdue", "completed"].includes(String(lunch.status || ""));
    })) {
      throw new HttpsError("failed-precondition", "Có Phiếu nghỉ trưa liên quan đã thay đổi; vui lòng kiểm tra trước khi chuyển.");
    }

    const now = Timestamp.now();
    const deletionMarker = FieldValue.delete();
    if (arrivalType === "hotel") {
      transaction.update(scheduleRef, hotelDeliveredScheduleUpdate(now, adminUid));
      transaction.delete(workOrderRef);
      tasks.forEach((item) => transaction.delete(item.ref));
    } else {
      transaction.update(scheduleRef, convertedScheduleUpdate(now, adminUid, workOrderId));
      transaction.update(workOrderRef, ordinaryDraftWorkOrderUpdate(now, deletionMarker));
      tasks.forEach((item) => transaction.update(item.ref, ordinaryDraftTaskUpdate(deletionMarker)));
    }
    const activeLunchTasks = lunchSnapshot.docs.filter((item) =>
      ["lunch_break", "overdue"].includes(String(item.data()?.status || ""))
    );
    activeLunchTasks.forEach((item) => {
      transaction.update(item.ref, linkedLunchCompletionUpdate(item.data() || {}, now, workOrderId));
    });

    return {
      converted: true,
      arrivalType,
      workOrderId,
      scheduleId,
      taskCount: tasks.length,
      completedLinkedLunchCount: activeLunchTasks.length,
      repeatMode: normalizeScheduledRepeatMode(schedule.repeatMode),
      seriesId: String(schedule.seriesId || scheduleId),
      scheduledAt: schedule.scheduledAt || null
    };
  });
  let recurrenceVerified = true;
  if (conversion.repeatMode === "daily" && conversion.scheduledAt) {
    try {
      await ensureNextDailyScheduledOccurrence(conversion.scheduleId, conversion);
    } catch (error) {
      recurrenceVerified = false;
      console.error("Không kiểm tra được lịch lặp tiếp theo sau khi chuyển Phiếu:", error);
    }
  }
  const { repeatMode, seriesId, scheduledAt, ...result } = conversion;
  return { ...result, recurrenceVerified };
}

const scheduledArrivalCallableOptions = {
  region: REGION,
  timeoutSeconds: 120,
  memory: "256MiB",
  maxInstances: 20
};

exports.convertScheduledGeneratedWorkOrderToDraft = onCall(
  scheduledArrivalCallableOptions,
  async (request) => processScheduledGeneratedWorkOrderArrival(request, "spa")
);

exports.markScheduledHotelDelivered = onCall(
  scheduledArrivalCallableOptions,
  async (request) => processScheduledGeneratedWorkOrderArrival(request, "hotel")
);

exports.getConvertedScheduledDraftLink = onCall({
  region: REGION,
  timeoutSeconds: 30,
  memory: "256MiB",
  maxInstances: 20
}, async (request) => {
  const adminUid = assertAuthenticated(request);
  await assertAdmin(adminUid);
  const workOrderId = String(request.data?.workOrderId || "").trim();
  if (!workOrderId || workOrderId.includes("/") || workOrderId.length > 180) {
    throw new HttpsError("invalid-argument", "Phiếu công việc không hợp lệ.");
  }
  const workOrderSnapshot = await db.doc(`workOrders/${workOrderId}`).get();
  const workOrder = workOrderSnapshot.data() || {};
  if (!workOrderSnapshot.exists || String(workOrder.createdByUid || "") !== adminUid
    || workOrder.status !== "draft" || workOrder.scheduledWorkOrder === true) {
    throw new HttpsError("failed-precondition", "Phiếu chưa giao việc này không còn hợp lệ để sửa.");
  }
  const linkedSchedules = await db.collection("scheduledWorkOrders")
    .where("convertedWorkOrderId", "==", workOrderId)
    .get();
  return { linked: linkedSchedules.docs.some((item) => {
    const schedule = item.data() || {};
    return String(schedule.createdByUid || "") === adminUid && schedule.status === "converted";
  }) };
});

async function materializeScheduledWorkOrderById(scheduleIdInput) {
  const scheduleId = String(scheduleIdInput || "").trim();
  if (!scheduleId || scheduleId.includes("/") || scheduleId.length > 180) return null;

  const scheduleRef = db.doc(`scheduledWorkOrders/${scheduleId}`);
  const scheduleSnapshot = await scheduleRef.get();
  if (!scheduleSnapshot.exists) return null;
  const schedule = scheduleSnapshot.data() || {};
  if (["assigned", "cancelled", "converted", "deleting", "updating"].includes(String(schedule.status || ""))) return null;
  const scheduledAt = firestoreTimestampOrNull(schedule.scheduledAt);
  // Một Cloud Task cũ có thể vẫn thức dậy sau khi Admin đổi giờ của lịch.
  // Luôn đọc lại thời điểm mới và không tạo Phiếu sớm; bộ quét mỗi phút sẽ
  // tạo đúng lúc nếu task cũ không thể được xếp lịch lại với cùng định danh.
  if (scheduledAt && scheduledAt.toMillis() > Date.now() + 1000) {
    return { scheduleId, waitingUntilMs: scheduledAt.toMillis() };
  }

  const workOrderId = `scheduled_${scheduleId}`.slice(0, 180);
  const workOrderRef = db.doc(`workOrders/${workOrderId}`);
  const rows = Array.isArray(schedule.rows) ? schedule.rows : [];
  if (!rows.length) return null;
  const occurrenceTaskDate = scheduledTaskDateKey(
    firestoreTimestampOrNull(schedule.scheduledAt)?.toDate(),
    WORK_SUPERVISION_TIME_ZONE
  ) || String(rows[0]?.taskDate || "");
  const taskRefs = rows.map((_, index) => db.doc(`tasks/${`${workOrderId}_${index + 1}`.slice(0, 180)}`));
  const hotelDateKeys = rows.some((row) => row.isHotel === true) && occurrenceTaskDate
    ? [occurrenceTaskDate]
    : [];
  const hotelBudgetRefs = hotelDateKeys.map((dateKey) => db.doc(`hotelDailyBudgets/${dateKey}`));
  const groupRef = db.doc(`employeeGroups/${String(schedule.employeeGroupId || "")}`);
  let assignmentDeadlineAt = null;
  let firstTaskId = taskRefs[0]?.id || "";
  let alreadyGenerated = false;
  let waitingForAvailableEmployee = false;
  let materializationFailed = false;

  await db.runTransaction(async (transaction) => {
    const usersSnapshot = await transaction.get(
      db.collection("users").where("role", "==", "employee")
    );
    const activeTasksSnapshot = await transaction.get(
      db.collection("tasks").where("status", "in", SCHEDULED_ASSIGNMENT_BLOCKING_TASK_STATUSES)
    );
    const snapshots = await transaction.getAll(scheduleRef, workOrderRef, groupRef, ...hotelBudgetRefs);
    const freshScheduleSnapshot = snapshots[0];
    const workOrderSnapshot = snapshots[1];
    const groupSnapshot = snapshots[2];
    const freshSchedule = freshScheduleSnapshot.data() || {};

    if (["assigned", "cancelled", "converted", "deleting"].includes(String(freshSchedule.status || ""))) return;
    if (workOrderSnapshot.exists || freshSchedule.status === "generated") {
      alreadyGenerated = true;
      assignmentDeadlineAt = firestoreTimestampOrNull(
        freshSchedule.assignmentDeadlineAt || workOrderSnapshot.data()?.scheduledAssignmentDeadlineAt
      );
      waitingForAvailableEmployee = freshSchedule.assignmentCountdownWaitingForAvailableEmployee === true
        || workOrderSnapshot.data()?.scheduledAssignmentWaitingForAvailableEmployee === true;
      firstTaskId = String(freshSchedule.firstTaskId || firstTaskId);
      return;
    }
    if (!groupSnapshot.exists) {
      materializationFailed = true;
      transaction.update(scheduleRef, {
        status: "failed",
        failureReason: "Nhóm nhân viên không còn tồn tại.",
        updatedAt: Timestamp.now()
      });
      return;
    }

    const now = Timestamp.now();
    const assignmentCountdownMinutes = normalizeScheduledAssignmentCountdownMinutes(
      freshSchedule.assignmentCountdownMinutes
    );
    const availableEmployees = scheduledAssignmentAvailableEmployees(
      usersSnapshot,
      activeTasksSnapshot,
      freshSchedule.employeeGroupId,
      workOrderId
    );
    waitingForAvailableEmployee = availableEmployees.length === 0;
    const assignmentCountdownEmployeeUids = availableEmployees.map((employee) => employee.uid);
    assignmentDeadlineAt = waitingForAvailableEmployee
      ? null
      : Timestamp.fromMillis(now.toMillis() + assignmentCountdownMinutes * 60 * 1000);
    const budgetByDate = new Map();
    hotelDateKeys.forEach((dateKey, index) => {
      const snapshot = snapshots[3 + index];
      budgetByDate.set(dateKey, snapshot?.exists ? snapshot.data() : null);
    });

    transaction.set(workOrderRef, {
      id: workOrderId,
      name: String(freshSchedule.name || "Phiếu công việc lên lịch"),
      createdByUid: String(freshSchedule.createdByUid || "system"),
      createdByName: String(freshSchedule.createdByName || "Admin"),
      createdAt: now,
      updatedAt: now,
      taskCount: rows.length,
      status: "draft",
      scheduledWorkOrder: true,
      scheduleId,
      scheduledAt: freshSchedule.scheduledAt || now,
      scheduledTaskDate: occurrenceTaskDate,
      scheduledGeneratedAt: now,
      scheduledEmployeeGroupId: String(freshSchedule.employeeGroupId || ""),
      scheduledEmployeeGroupName: String(freshSchedule.employeeGroupName || groupSnapshot.data()?.name || "Nhóm nhân viên"),
      scheduledGroupAssignmentPending: true,
      scheduledDraftRevision: 0,
      scheduledAssignmentDeadlineAt: assignmentDeadlineAt,
      scheduledAssignmentCountdownStartedAt: waitingForAvailableEmployee ? null : now,
      scheduledAssignmentWaitingForAvailableEmployee: waitingForAvailableEmployee,
      scheduledAvailableEmployeeCountAtCountdownStart: availableEmployees.length,
      scheduledCountdownEmployeeUids: assignmentCountdownEmployeeUids,
      scheduledAssignmentCountdownMinutes: assignmentCountdownMinutes,
      scheduledRepeatMode: normalizeScheduledRepeatMode(freshSchedule.repeatMode),
      scheduledEditDeletePolicy: normalizeScheduledEditDeletePolicy(freshSchedule.editDeletePolicy),
      scheduledGroupTimeoutProcessed: false
    }, { merge: false });

    rows.forEach((row, index) => {
      const taskRef = taskRefs[index];
      const isHotel = row.isHotel === true;
      const petCount = isHotel ? Math.max(0, Math.trunc(Number(row.hotelPetCount || 0))) : 0;
      const dateKey = occurrenceTaskDate || String(row.taskDate || "");
      const existingBudget = isHotel ? budgetByDate.get(dateKey) : null;
      const totalAllowedSeconds = petCount * HOTEL_SECONDS_PER_PET;
      const consumedSeconds = Math.max(0, Math.round(Number(existingBudget?.consumedSeconds || 0)));
      const hotelRemainingSeconds = isHotel ? Math.max(0, totalAllowedSeconds - consumedSeconds) : 0;
      const deadlineMinutes = isHotel ? hotelRemainingSeconds / 60 : Math.max(0, Number(row.deadlineMinutes || 0));
      const totalRequiredPhotoCount = isHotel ? petCount + 10 : 0;
      const uploadedPhotoCount = isHotel ? Math.max(0, Math.trunc(Number(existingBudget?.uploadedPhotoCount || 0))) : 0;
      const hotelRequiredPhotoCount = isHotel ? Math.max(0, totalRequiredPhotoCount - uploadedPhotoCount) : 0;
      const workPhotos = Array.isArray(row.workPhotos) ? row.workPhotos.slice(0, 100) : [];

      if (isHotel && !existingBudget) {
        transaction.set(db.doc(`hotelDailyBudgets/${dateKey}`), {
          id: dateKey,
          date: dateKey,
          petCount,
          secondsPerPet: HOTEL_SECONDS_PER_PET,
          totalAllowedSeconds,
          consumedSeconds: 0,
          totalRequiredPhotoCount,
          uploadedPhotoCount: 0,
          createdByUid: String(freshSchedule.createdByUid || "system"),
          createdByName: String(freshSchedule.createdByName || "Admin"),
          createdAt: now,
          updatedAt: now,
          createdFromScheduleId: scheduleId
        }, { merge: false });
      }

      transaction.set(taskRef, {
        id: taskRef.id,
        title: String(row.title || ""),
        description: String(row.description || ""),
        taskDate: dateKey,
        scheduledForDate: dateKey,
        assignedToUid: "",
        assignedToName: "",
        assignedByUid: String(freshSchedule.createdByUid || "system"),
        assignedByName: String(freshSchedule.createdByName || "Admin"),
        workOrderId,
        workOrderName: String(freshSchedule.name || "Phiếu công việc lên lịch"),
        workOrderTaskCount: rows.length,
        rowIndex: index,
        createdAt: now,
        deadlineMinutes,
        isLunchBreak: row.isLunchBreak === true,
        isHotel,
        isShip: row.isShip === true,
        hotelPetCount: petCount,
        hotelAllowedMinutes: isHotel ? totalAllowedSeconds / 60 : 0,
        hotelPhotoRequired: isHotel,
        hotelTotalRequiredPhotoCount: totalRequiredPhotoCount,
        hotelRequiredPhotoCount,
        hotelPhotoInstruction: isHotel
          ? `Chụp 10 hình ảnh không gian trong phòng, hành lang, ban công khu vực chó mèo hotel; chụp ${petCount} chuồng các bé đang ở.`
          : "",
        deadlineAt: null,
        dispatchedAt: null,
        queueStartAt: null,
        pauseStartedAt: null,
        remainingMsAtPause: null,
        accumulatedWorkedMs: 0,
        submittedAt: null,
        approvedAt: null,
        status: "draft",
        actualMinutes: null,
        resultType: null,
        differenceMinutes: null,
        differencePercent: null,
        workPhotos,
        workPhotoCount: workPhotos.length,
        lastWorkPhotoUploadedAt: workPhotos.length ? now : null,
        photoRequired: row.isLunchBreak === true || isHotel ? false : freshSchedule.photoRequired === true,
        requiredPhotoCount: row.isLunchBreak === true || isHotel
          ? 0
          : Math.max(0, Math.trunc(Number(freshSchedule.requiredPhotoCount || 0))),
        photos: [],
        photoCount: 0,
        lastPhotoUploadedAt: null,
        scheduledWorkOrder: true,
        scheduledPhotoRequirementLocked: true,
        scheduleId,
        scheduledEmployeeGroupId: String(freshSchedule.employeeGroupId || ""),
        scheduledEmployeeGroupName: String(freshSchedule.employeeGroupName || groupSnapshot.data()?.name || "Nhóm nhân viên")
      }, { merge: false });
    });

    const adminNotificationRef = db.collection("notifications").doc(`scheduledCreated_${scheduleId}`.slice(0, 180));
    transaction.set(adminNotificationRef, {
      id: adminNotificationRef.id,
      recipientUid: String(freshSchedule.createdByUid || ""),
      type: "scheduled_work_order_created",
      title: "Phiếu lên lịch đã được tạo",
      message: waitingForAvailableEmployee
        ? `Phiếu “${String(freshSchedule.name || "Phiếu công việc")}” đã được tạo cho nhóm ${String(freshSchedule.employeeGroupName || "Nhân viên")} và đang chờ xuất hiện nhân viên trống trước khi bắt đầu đếm ngược.`
        : `Phiếu “${String(freshSchedule.name || "Phiếu công việc")}” đã được tạo cho nhóm ${String(freshSchedule.employeeGroupName || "Nhân viên")}. Hãy giao trong ${assignmentCountdownMinutes} phút.`,
      taskId: firstTaskId,
      taskTitle: String(freshSchedule.name || "Phiếu công việc"),
      actorUid: "system",
      actorName: "Hệ thống Lên lịch",
      createdAt: now,
      readAt: null
    }, { merge: false });

    transaction.update(scheduleRef, {
      status: "generated",
      generatedAt: now,
      generatedWorkOrderId: workOrderId,
      firstTaskId,
      generatedTaskDateKey: occurrenceTaskDate,
      assignmentDeadlineAt,
      assignmentCountdownStartedAt: waitingForAvailableEmployee ? null : now,
      assignmentCountdownWaitingForAvailableEmployee: waitingForAvailableEmployee,
      availableEmployeeCountAtCountdownStart: availableEmployees.length,
      assignmentCountdownEmployeeUids,
      updatedAt: now,
      failureReason: FieldValue.delete()
    });
  });

  if (materializationFailed) return null;
  await ensureNextDailyScheduledOccurrence(scheduleId, schedule);
  if (assignmentDeadlineAt) {
    await enqueueScheduledAssignmentTimeout(scheduleId, assignmentDeadlineAt);
  }

  return { scheduleId, workOrderId, firstTaskId, alreadyGenerated, waitingForAvailableEmployee };
}

exports.materializeScheduledWorkOrder = onTaskDispatched({
  region: REGION,
  timeoutSeconds: 300,
  memory: "256MiB",
  retryConfig: { maxAttempts: 5, minBackoffSeconds: 5 },
  rateLimits: { maxConcurrentDispatches: 10 }
}, async (request) => {
  await materializeScheduledWorkOrderById(request.data?.scheduleId);
});

async function repairScheduledGeneratedTaskDates(scheduleIdInput, scheduleInput = null) {
  const scheduleId = String(scheduleIdInput || "").trim();
  if (!scheduleId || scheduleId.includes("/") || scheduleId.length > 180) return null;

  const scheduleRef = db.doc(`scheduledWorkOrders/${scheduleId}`);
  let schedule = scheduleInput && typeof scheduleInput === "object" ? scheduleInput : null;
  if (!schedule) {
    const scheduleSnapshot = await scheduleRef.get();
    if (!scheduleSnapshot.exists) return null;
    schedule = scheduleSnapshot.data() || {};
  }
  if (String(schedule.status || "") !== "generated") return null;

  const desiredTaskDate = scheduledTaskDateKey(
    firestoreTimestampOrNull(schedule.scheduledAt)?.toDate(),
    WORK_SUPERVISION_TIME_ZONE
  );
  if (!desiredTaskDate || String(schedule.generatedTaskDateKey || "") === desiredTaskDate) {
    return { repairedTaskCount: 0, desiredTaskDate };
  }

  const rows = Array.isArray(schedule.rows) ? schedule.rows : [];
  const workOrderId = String(schedule.generatedWorkOrderId || `scheduled_${scheduleId}`).slice(0, 180);
  const workOrderRef = db.doc(`workOrders/${workOrderId}`);
  const taskRefs = rows.map((_, index) => db.doc(`tasks/${`${workOrderId}_${index + 1}`.slice(0, 180)}`));
  const snapshots = await db.getAll(workOrderRef, ...taskRefs);
  const workOrderSnapshot = snapshots[0];
  const now = Timestamp.now();
  const batch = db.batch();
  let repairedTaskCount = 0;

  taskRefs.forEach((taskRef, index) => {
    const taskSnapshot = snapshots[index + 1];
    const task = taskSnapshot?.data() || {};
    if (
      !taskSnapshot?.exists
      || task.scheduledWorkOrder !== true
      || String(task.scheduleId || "") !== scheduleId
      || String(task.status || "") !== "draft"
    ) return;
    if (
      String(task.taskDate || "") === desiredTaskDate
      && String(task.scheduledForDate || "") === desiredTaskDate
    ) return;
    batch.update(taskRef, {
      taskDate: desiredTaskDate,
      scheduledForDate: desiredTaskDate
    });
    repairedTaskCount += 1;
  });

  if (workOrderSnapshot?.exists) {
    batch.update(workOrderRef, {
      scheduledTaskDate: desiredTaskDate,
      updatedAt: now
    });
  }
  batch.update(scheduleRef, {
    generatedTaskDateKey: desiredTaskDate,
    generatedTaskDateRepairedAt: now,
    updatedAt: now
  });
  await batch.commit();
  return { repairedTaskCount, desiredTaskDate };
}

async function startScheduledAssignmentCountdownIfEligible(scheduleIdInput) {
  const scheduleId = String(scheduleIdInput || "").trim();
  if (!scheduleId || scheduleId.includes("/") || scheduleId.length > 180) return null;

  const scheduleRef = db.doc(`scheduledWorkOrders/${scheduleId}`);
  const scheduleSnapshot = await scheduleRef.get();
  if (!scheduleSnapshot.exists) return null;
  const schedule = scheduleSnapshot.data() || {};
  if (
    schedule.status !== "generated"
    || schedule.timeoutProcessedAt
    || firestoreTimestampOrNull(schedule.assignmentDeadlineAt)
  ) return null;

  await repairScheduledGeneratedTaskDates(scheduleId, schedule);

  const workOrderId = String(schedule.generatedWorkOrderId || `scheduled_${scheduleId}`);
  const workOrderRef = db.doc(`workOrders/${workOrderId}`);
  let assignmentDeadlineAt = null;

  const result = await db.runTransaction(async (transaction) => {
    const usersSnapshot = await transaction.get(
      db.collection("users").where("role", "==", "employee")
    );
    const activeTasksSnapshot = await transaction.get(
      db.collection("tasks").where("status", "in", SCHEDULED_ASSIGNMENT_BLOCKING_TASK_STATUSES)
    );
    const [freshScheduleSnapshot, workOrderSnapshot] = await transaction.getAll(scheduleRef, workOrderRef);
    const freshSchedule = freshScheduleSnapshot?.data() || {};
    const workOrder = workOrderSnapshot?.data() || {};

    if (
      freshSchedule.status !== "generated"
      || freshSchedule.timeoutProcessedAt
      || firestoreTimestampOrNull(freshSchedule.assignmentDeadlineAt)
    ) return { started: false, reason: "not_waiting" };

    const now = Timestamp.now();
    if (!workOrderSnapshot?.exists) {
      transaction.update(scheduleRef, {
        status: "cancelled",
        cancelledAt: now,
        cancellationReason: "Phiếu công việc đã bị xóa khi đang chờ nhân viên trống.",
        assignmentCountdownWaitingForAvailableEmployee: false,
        updatedAt: now
      });
      return { started: false, reason: "missing_work_order" };
    }
    if (
      workOrder.scheduledGroupAssignmentPending !== true
      || workOrder.status !== "draft"
    ) return { started: false, reason: "work_order_not_pending" };

    const availableEmployees = scheduledAssignmentAvailableEmployees(
      usersSnapshot,
      activeTasksSnapshot,
      freshSchedule.employeeGroupId || workOrder.scheduledEmployeeGroupId,
      workOrderId
    );
    if (!availableEmployees.length) return { started: false, reason: "no_available_employee" };

    const assignmentCountdownMinutes = normalizeScheduledAssignmentCountdownMinutes(
      freshSchedule.assignmentCountdownMinutes || workOrder.scheduledAssignmentCountdownMinutes
    );
    assignmentDeadlineAt = Timestamp.fromMillis(
      now.toMillis() + assignmentCountdownMinutes * 60 * 1000
    );

    transaction.update(scheduleRef, {
      assignmentDeadlineAt,
      assignmentCountdownStartedAt: now,
      assignmentCountdownWaitingForAvailableEmployee: false,
      availableEmployeeCountAtCountdownStart: availableEmployees.length,
      assignmentCountdownEmployeeUids: availableEmployees.map((employee) => employee.uid),
      updatedAt: now,
      timeoutQueueError: FieldValue.delete()
    });
    transaction.update(workOrderRef, {
      scheduledAssignmentDeadlineAt: assignmentDeadlineAt,
      scheduledAssignmentCountdownStartedAt: now,
      scheduledAssignmentWaitingForAvailableEmployee: false,
      scheduledAvailableEmployeeCountAtCountdownStart: availableEmployees.length,
      scheduledCountdownEmployeeUids: availableEmployees.map((employee) => employee.uid),
      updatedAt: now
    });

    const notificationRef = db.doc(`notifications/${`scheduledCountdownStarted_${scheduleId}`.slice(0, 180)}`);
    transaction.set(notificationRef, {
      id: notificationRef.id,
      recipientUid: String(freshSchedule.createdByUid || ""),
      type: "scheduled_group_countdown_started",
      title: `Bắt đầu đếm ngược ${assignmentCountdownMinutes} phút`,
      message: `Nhóm ${String(freshSchedule.employeeGroupName || workOrder.scheduledEmployeeGroupName || "Nhân viên")} đã có ${availableEmployees.length} nhân viên trống. Phiếu “${String(freshSchedule.name || workOrder.name || "Phiếu công việc")}” bắt đầu đếm ngược để giao việc.`,
      taskId: String(freshSchedule.firstTaskId || ""),
      taskTitle: String(freshSchedule.name || workOrder.name || "Phiếu công việc"),
      actorUid: "system",
      actorName: "Hệ thống Lên lịch",
      createdAt: now,
      readAt: null
    }, { merge: false });

    return { started: true, availableEmployeeCount: availableEmployees.length };
  });

  if (result?.started && assignmentDeadlineAt) {
    await enqueueScheduledAssignmentTimeout(scheduleId, assignmentDeadlineAt);
  }
  return { scheduleId, ...result, assignmentDeadlineAt };
}

async function pauseScheduledAssignmentCountdownIfNoEligibleEmployee(scheduleIdInput) {
  const scheduleId = String(scheduleIdInput || "").trim();
  if (!scheduleId || scheduleId.includes("/") || scheduleId.length > 180) return null;
  const scheduleRef = db.doc(`scheduledWorkOrders/${scheduleId}`);
  return db.runTransaction(async (transaction) => {
    const usersSnapshot = await transaction.get(db.collection("users").where("role", "==", "employee"));
    const activeTasksSnapshot = await transaction.get(
      db.collection("tasks").where("status", "in", SCHEDULED_ASSIGNMENT_BLOCKING_TASK_STATUSES)
    );
    const scheduleSnapshot = await transaction.get(scheduleRef);
    const schedule = scheduleSnapshot.data() || {};
    const deadline = firestoreTimestampOrNull(schedule.assignmentDeadlineAt);
    if (schedule.status !== "generated" || schedule.timeoutProcessedAt || !deadline) return { paused: false };
    const workOrderId = String(schedule.generatedWorkOrderId || `scheduled_${scheduleId}`);
    const workOrderRef = db.doc(`workOrders/${workOrderId}`);
    const workOrderSnapshot = await transaction.get(workOrderRef);
    const workOrder = workOrderSnapshot.data() || {};
    if (!workOrderSnapshot.exists || workOrder.status !== "draft"
      || workOrder.scheduledGroupAssignmentPending !== true) return { paused: false };
    const eligible = scheduledCountdownEligibleEmployees(
      usersSnapshot, activeTasksSnapshot, schedule, workOrderId
    );
    if (eligible.length) return { paused: false };

    const now = Timestamp.now();
    transaction.update(scheduleRef, {
      assignmentDeadlineAt: null,
      assignmentCountdownStartedAt: null,
      assignmentCountdownWaitingForAvailableEmployee: true,
      availableEmployeeCountAtCountdownStart: 0,
      assignmentCountdownEmployeeUids: [],
      updatedAt: now
    });
    transaction.update(workOrderRef, {
      scheduledAssignmentDeadlineAt: null,
      scheduledAssignmentCountdownStartedAt: null,
      scheduledAssignmentWaitingForAvailableEmployee: true,
      scheduledAvailableEmployeeCountAtCountdownStart: 0,
      scheduledCountdownEmployeeUids: [],
      updatedAt: now
    });
    return { paused: true };
  });
}

async function processScheduledGroupAssignmentTimeoutById(scheduleIdInput) {
  const scheduleId = String(scheduleIdInput || "").trim();
  if (!scheduleId || scheduleId.includes("/") || scheduleId.length > 180) return null;

  const scheduleRef = db.doc(`scheduledWorkOrders/${scheduleId}`);
  const scheduleSnapshot = await scheduleRef.get();
  if (!scheduleSnapshot.exists) return null;
  const schedule = scheduleSnapshot.data() || {};
  const assignmentCountdownMinutes = normalizeScheduledAssignmentCountdownMinutes(
    schedule.assignmentCountdownMinutes
  );
  if (schedule.status !== "generated" || schedule.timeoutProcessedAt) return null;
  const deadline = firestoreTimestampOrNull(schedule.assignmentDeadlineAt);
  if (!deadline) return null;
  if (deadline && deadline.toMillis() > Date.now() + 1000) return null;

  const workOrderId = String(schedule.generatedWorkOrderId || `scheduled_${scheduleId}`);
  const workOrderRef = db.doc(`workOrders/${workOrderId}`);
  const result = await db.runTransaction(async (transaction) => {
    const usersSnapshot = await transaction.get(db.collection("users").where("role", "==", "employee"));
    const activeTasksSnapshot = await transaction.get(
      db.collection("tasks").where("status", "in", SCHEDULED_ASSIGNMENT_BLOCKING_TASK_STATUSES)
    );
    const [freshScheduleSnapshot, workOrderSnapshot] = await transaction.getAll(scheduleRef, workOrderRef);
    const freshSchedule = freshScheduleSnapshot?.data() || {};
    const workOrder = workOrderSnapshot?.data() || {};
    if (freshSchedule.status !== "generated" || freshSchedule.timeoutProcessedAt) return { created: 0 };
    const freshDeadline = firestoreTimestampOrNull(freshSchedule.assignmentDeadlineAt);
    if (!freshDeadline || freshDeadline.toMillis() > Date.now() + 1000) return { created: 0 };
    const now = Timestamp.now();
    if (!workOrderSnapshot?.exists) {
      transaction.update(scheduleRef, {
        status: "cancelled",
        cancelledAt: now,
        cancellationReason: "Phiếu công việc đã bị xóa trước khi hết thời gian chờ giao.",
        updatedAt: now
      });
      return { created: 0, cancelled: true };
    }
    if (workOrder.scheduledGroupAssignmentPending !== true || workOrder.status !== "draft") {
      return { created: 0 };
    }
    const employees = scheduledCountdownEligibleEmployees(
      usersSnapshot, activeTasksSnapshot, freshSchedule, workOrderId
    );
    if (!employees.length) {
      transaction.update(scheduleRef, {
        assignmentDeadlineAt: null,
        assignmentCountdownStartedAt: null,
        assignmentCountdownWaitingForAvailableEmployee: true,
        availableEmployeeCountAtCountdownStart: 0,
        assignmentCountdownEmployeeUids: [],
        updatedAt: now
      });
      transaction.update(workOrderRef, {
        scheduledAssignmentDeadlineAt: null,
        scheduledAssignmentCountdownStartedAt: null,
        scheduledAssignmentWaitingForAvailableEmployee: true,
        scheduledAvailableEmployeeCountAtCountdownStart: 0,
        scheduledCountdownEmployeeUids: [],
        updatedAt: now
      });
      return { created: 0, waitingForAvailableEmployee: true };
    }
    const generatedAt = firestoreTimestampOrNull(workOrder.scheduledGeneratedAt)
      || firestoreTimestampOrNull(freshSchedule.generatedAt)
      || firestoreTimestampOrNull(workOrder.createdAt);
    const lunchEmployees = employeesWithoutActiveScheduledLunch(
      employees,
      activeTasksSnapshot.docs.map((item) => item.data() || {}),
      workOrderId
    );
    const lunchEntries = lunchEmployees.map((employee) => {
      const lunchWorkOrderId = scheduledLunchDocumentId(scheduleId, generatedAt, employee.uid);
      return {
        employee,
        workOrderRef: db.doc(`workOrders/${lunchWorkOrderId}`),
        taskRef: db.doc(`tasks/${lunchWorkOrderId}`)
      };
    });
    const snapshots = lunchEntries.length
      ? await transaction.getAll(...lunchEntries.flatMap((entry) => [entry.workOrderRef, entry.taskRef]))
      : [];

    lunchEntries.forEach((entry, index) => {
      const workOrderSnapshotAtIndex = snapshots[index * 2];
      const taskSnapshotAtIndex = snapshots[index * 2 + 1];
      const employeeName = String(entry.employee.name || entry.employee.email || "Nhân viên");
      const lunchWorkOrderName = `Nghỉ trưa chờ giao việc - ${employeeName}`.slice(0, 180);
      const deadlineAt = Timestamp.fromMillis(now.toMillis() + SCHEDULED_GROUP_LUNCH_DEFAULT_MINUTES * 60 * 1000);

      transaction.set(entry.workOrderRef, {
        id: entry.workOrderRef.id,
        name: lunchWorkOrderName,
        createdByUid: String(freshSchedule.createdByUid || "system"),
        createdByName: "Hệ thống Lên lịch",
        createdAt: workOrderSnapshotAtIndex?.data()?.createdAt || now,
        updatedAt: now,
        taskCount: 1,
        status: "dispatched",
        autoCreatedByScheduledGroupTimeout: true,
        scheduleId,
        sourceScheduledWorkOrderId: workOrderId
      }, { merge: false });

      transaction.set(entry.taskRef, {
        id: entry.taskRef.id,
        title: "Phiếu nghỉ trưa",
        description: `Tự động tạo vì Phiếu lên lịch “${String(freshSchedule.name || "Phiếu công việc")}” của nhóm ${String(freshSchedule.employeeGroupName || "Nhân viên")} chưa được giao sau ${assignmentCountdownMinutes} phút. Phiếu kết thúc khi nhân viên nhận việc mới hoặc Admin chỉnh sửa, dời, xóa lịch.`,
        taskDate: supervisionDateKey(new Date(now.toMillis())),
        assignedToUid: entry.employee.uid,
        assignedToName: employeeName,
        assignedByUid: String(freshSchedule.createdByUid || "system"),
        assignedByName: "Hệ thống Lên lịch",
        workOrderId: entry.workOrderRef.id,
        workOrderName: lunchWorkOrderName,
        workOrderTaskCount: 1,
        rowIndex: 0,
        createdAt: taskSnapshotAtIndex?.data()?.createdAt || now,
        deadlineMinutes: SCHEDULED_GROUP_LUNCH_DEFAULT_MINUTES,
        isLunchBreak: true,
        isHotel: false,
        isShip: false,
        hotelPetCount: 0,
        hotelAllowedMinutes: 0,
        deadlineAt,
        dispatchedAt: now,
        queueStartAt: now,
        pauseStartedAt: null,
        remainingMsAtPause: null,
        accumulatedWorkedMs: 0,
        submittedAt: null,
        approvedAt: null,
        status: "lunch_break",
        actualMinutes: null,
        resultType: null,
        differenceMinutes: null,
        differencePercent: null,
        autoCreatedByScheduledGroupTimeout: true,
        preventEmployeeCompletion: true,
        scheduleId,
        sourceScheduledWorkOrderId: workOrderId,
        workPhotos: [],
        workPhotoCount: 0,
        lastWorkPhotoUploadedAt: null,
        photoRequired: false,
        requiredPhotoCount: 0,
        photos: [],
        photoCount: 0,
        lastPhotoUploadedAt: null
      }, { merge: false });

      const notificationRef = db.doc(`notifications/${`scheduledLunch_${entry.taskRef.id}`.slice(0, 180)}`);
      transaction.set(notificationRef, {
        id: notificationRef.id,
        recipientUid: entry.employee.uid,
        type: "scheduled_group_lunch_created",
        title: "Phiếu nghỉ trưa tự động",
        message: `Phiếu lên lịch của nhóm ${String(freshSchedule.employeeGroupName || "Nhân viên")} chưa được giao sau ${assignmentCountdownMinutes} phút. Phiếu nghỉ trưa sẽ kết thúc khi nhận việc mới hoặc lịch được chỉnh sửa, dời, xóa.`,
        taskId: entry.taskRef.id,
        taskTitle: "Phiếu nghỉ trưa",
        actorUid: "system",
        actorName: "Hệ thống Lên lịch",
        createdAt: now,
        readAt: null
      }, { merge: false });
    });

    transaction.update(workOrderRef, {
      scheduledGroupTimeoutProcessed: true,
      scheduledGroupTimeoutProcessedAt: now,
      updatedAt: now
    });
    transaction.update(scheduleRef, {
      timeoutProcessedAt: now,
      timeoutEmployeeCount: lunchEntries.length,
      updatedAt: now
    });

    const adminNotificationRef = db.doc(`notifications/${`scheduledTimeoutAdmin_${scheduleId}`.slice(0, 180)}`);
    transaction.set(adminNotificationRef, {
      id: adminNotificationRef.id,
      recipientUid: String(freshSchedule.createdByUid || ""),
      type: "scheduled_group_timeout_admin",
      title: `Phiếu lên lịch chưa được giao sau ${assignmentCountdownMinutes} phút`,
      message: `Đã tạo ${lunchEntries.length} Phiếu nghỉ trưa cho các nhân viên còn rảnh thuộc nhóm ${String(freshSchedule.employeeGroupName || "Nhân viên")}.`,
      taskId: String(freshSchedule.firstTaskId || ""),
      taskTitle: String(freshSchedule.name || "Phiếu công việc"),
      actorUid: "system",
      actorName: "Hệ thống Lên lịch",
      createdAt: now,
      readAt: null
    }, { merge: false });

    return { created: lunchEntries.length };
  });
  return { scheduleId, ...result };
}

exports.processScheduledGroupAssignmentTimeout = onTaskDispatched({
  region: REGION,
  timeoutSeconds: 300,
  memory: "256MiB",
  retryConfig: { maxAttempts: 5, minBackoffSeconds: 5 },
  rateLimits: { maxConcurrentDispatches: 10 }
}, async (request) => {
  await processScheduledGroupAssignmentTimeoutById(request.data?.scheduleId);
});

async function startWaitingScheduledAssignmentCountdowns() {
  const snapshot = await db.collection("scheduledWorkOrders").where("status", "==", "generated").get();
  let startedCount = 0;
  for (const item of snapshot.docs) {
    const schedule = item.data() || {};
    if (schedule.timeoutProcessedAt || firestoreTimestampOrNull(schedule.assignmentDeadlineAt)) continue;
    const result = await startScheduledAssignmentCountdownIfEligible(item.id);
    if (result?.started) startedCount += 1;
  }
  return { startedCount };
}

exports.processScheduledWorkOrdersFallback = onSchedule({
  schedule: "every 1 minutes",
  region: REGION,
  timeZone: WORK_SUPERVISION_TIME_ZONE,
  timeoutSeconds: 300,
  memory: "256MiB"
}, async () => {
  const nowMs = Date.now();
  const todayKey = scheduledTaskDateKey(nowMs, WORK_SUPERVISION_TIME_ZONE);
  const snapshot = await db.collection("scheduledWorkOrders").where("status", "in", ["pending", "generated"]).get();
  for (const item of snapshot.docs) {
    const schedule = item.data() || {};
    const scheduledAtMs = firestoreTimestampOrNull(schedule.scheduledAt)?.toMillis() || 0;
    if (shouldPrepareNextDailyScheduledOccurrence(
      schedule,
      scheduledTaskDateKey(scheduledAtMs, WORK_SUPERVISION_TIME_ZONE),
      todayKey
    )) {
      await ensureNextDailyScheduledOccurrence(item.id, schedule);
    }
    if (schedule.status === "pending") {
      if (scheduledAtMs <= nowMs) {
        await materializeScheduledWorkOrderById(item.id);
      } else if (!schedule.materializationEnqueuedAt && scheduledAtMs - nowMs <= SCHEDULED_QUEUE_LOOKAHEAD_MS) {
        await tryEnqueueScheduledMaterialization(item.id, schedule.scheduledAt);
      }
      continue;
    }

    const deadlineMs = firestoreTimestampOrNull(schedule.assignmentDeadlineAt)?.toMillis() || 0;
    if (schedule.status === "generated") {
      await repairScheduledGeneratedTaskDates(item.id, schedule);
    }
    if (schedule.status === "generated" && !schedule.timeoutProcessedAt && !deadlineMs) {
      await startScheduledAssignmentCountdownIfEligible(item.id);
      continue;
    }
    if (schedule.status === "generated" && !schedule.timeoutProcessedAt && deadlineMs) {
      const result = await pauseScheduledAssignmentCountdownIfNoEligibleEmployee(item.id);
      if (result?.paused) continue;
    }
    if (schedule.status === "generated" && !schedule.timeoutProcessedAt && deadlineMs <= nowMs) {
      await processScheduledGroupAssignmentTimeoutById(item.id);
    }
  }
});

exports.getScheduledGeneratedWorkOrderForEdit = onCall({
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 20
}, async (request) => {
  const adminUid = assertAuthenticated(request);
  await assertAdmin(adminUid);
  const workOrderId = String(request.data?.workOrderId || "").trim();
  if (!workOrderId || workOrderId.includes("/") || workOrderId.length > 180) {
    throw new HttpsError("invalid-argument", "Phiếu công việc không hợp lệ.");
  }
  const workOrderSnapshot = await db.doc(`workOrders/${workOrderId}`).get();
  const workOrder = workOrderSnapshot.data() || {};
  const scheduleId = String(workOrder.scheduleId || "");
  if (!workOrderSnapshot.exists || !scheduleId || workOrder.scheduledWorkOrder !== true
    || workOrder.status !== "draft" || workOrder.scheduledGroupAssignmentPending !== true) {
    throw new HttpsError("failed-precondition", "Phiếu này không còn chờ giao cho nhóm.");
  }
  const [scheduleSnapshot, taskSnapshot, settingsSnapshot] = await Promise.all([
    db.doc(`scheduledWorkOrders/${scheduleId}`).get(),
    db.collection("tasks").where("workOrderId", "==", workOrderId).get(),
    db.doc("appSettings/workOrderControls").get()
  ]);
  const schedule = scheduleSnapshot.data() || {};
  if (String(workOrder.createdByUid || "") !== adminUid
    || String(schedule.createdByUid || "") !== adminUid) {
    throw new HttpsError("permission-denied", "Bạn không có quyền chỉnh sửa Phiếu này.");
  }
  const allowLockedSchedules = settingsSnapshot.data()?.allowEditDeleteLockedSchedules === true;
  if (!scheduleSnapshot.exists || schedule.status !== "generated"
    || !canModifyScheduledWorkOrder(schedule, allowLockedSchedules)
    || !canModifyScheduledWorkOrder({ editDeletePolicy: workOrder.scheduledEditDeletePolicy }, allowLockedSchedules)) {
    throw new HttpsError("failed-precondition", "Lịch này đã khóa Sửa-Xóa hoặc không còn chờ giao.");
  }
  const tasks = taskSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
    .sort((left, right) => Number(left.rowIndex || 0) - Number(right.rowIndex || 0));
  if (!tasks.length || tasks.some((task) => task.status !== "draft" || task.assignedToUid
    || task.scheduledWorkOrder !== true || String(task.scheduleId || "") !== scheduleId)) {
    throw new HttpsError("failed-precondition", "Các công việc của Phiếu đã thay đổi; vui lòng tải lại.");
  }
  return {
    workOrderId,
    name: String(workOrder.name || ""),
    revision: Math.max(0, Number(workOrder.scheduledDraftRevision || 0)),
    generatedAtMs: firestoreTimestampOrNull(workOrder.scheduledGeneratedAt)?.toMillis() || 0,
    scheduledForMs: firestoreTimestampOrNull(workOrder.scheduledAt || schedule.scheduledAt)?.toMillis() || 0,
    taskDate: String(workOrder.scheduledTaskDate || tasks[0].taskDate || ""),
    employeeGroupId: String(workOrder.scheduledEmployeeGroupId || schedule.employeeGroupId || ""),
    assignmentCountdownMinutes: normalizeScheduledAssignmentCountdownMinutes(workOrder.scheduledAssignmentCountdownMinutes),
    repeatMode: normalizeScheduledRepeatMode(workOrder.scheduledRepeatMode || schedule.repeatMode),
    editDeletePolicy: normalizeScheduledEditDeletePolicy(schedule.editDeletePolicy),
    photoRequired: tasks.some((task) => task.photoRequired === true),
    requiredPhotoCount: Math.max(0, Number(tasks.find((task) => task.photoRequired === true)?.requiredPhotoCount || 0)),
    rows: tasks.map((task) => ({
      taskId: task.id,
      title: String(task.title || ""),
      description: String(task.description || ""),
      taskDate: String(task.taskDate || ""),
      deadlineMinutes: Number(task.deadlineMinutes || 0),
      isLunchBreak: task.isLunchBreak === true,
      isHotel: task.isHotel === true,
      isShip: task.isShip === true,
      hotelPetCount: Number(task.hotelPetCount || 0),
      workPhotos: Array.isArray(task.workPhotos) ? task.workPhotos : []
    }))
  };
});

exports.updateScheduledGeneratedWorkOrder = onCall({
  region: REGION,
  timeoutSeconds: 120,
  memory: "256MiB",
  maxInstances: 20
}, async (request) => {
  const adminUid = assertAuthenticated(request);
  await assertAdmin(adminUid);
  const workOrderId = String(request.data?.workOrderId || "").trim();
  const name = String(request.data?.name || "").trim().slice(0, 180);
  if (!workOrderId || workOrderId.includes("/") || workOrderId.length > 180 || !name) {
    throw new HttpsError("invalid-argument", "Tên hoặc mã Phiếu công việc không hợp lệ.");
  }
  const requestedRows = request.data?.rows;
  if (!Array.isArray(requestedRows)) {
    throw new HttpsError("invalid-argument", "Danh sách công việc không hợp lệ.");
  }
  // Ngày giao và người được giao luôn do Phiếu gốc quyết định, không tin dữ liệu từ trình duyệt.
  const rows = normalizeScheduledWorkOrderRows(requestedRows.map((row) => ({ ...row, taskDate: "2000-01-01", workPhotos: [] })));
  const requestedPhotoRequired = request.data?.photoRequired === true;
  const requestedPhotoCount = Number(request.data?.requiredPhotoCount || 0);
  if (requestedPhotoRequired && (!Number.isInteger(requestedPhotoCount) || requestedPhotoCount < 1 || requestedPhotoCount > 100)) {
    throw new HttpsError("invalid-argument", "Số lượng hình bắt buộc phải từ 1 đến 100.");
  }
  const workOrderRef = db.doc(`workOrders/${workOrderId}`);
  const saved = await db.runTransaction(async (transaction) => {
    const workOrderSnapshot = await transaction.get(workOrderRef);
    const workOrder = workOrderSnapshot.data() || {};
    const scheduleId = String(workOrder.scheduleId || "");
    if (!workOrderSnapshot.exists || !scheduleId || workOrder.scheduledWorkOrder !== true
      || workOrder.status !== "draft" || workOrder.scheduledGroupAssignmentPending !== true) {
      throw new HttpsError("failed-precondition", "Phiếu này đã được giao hoặc không còn chờ giao cho nhóm.");
    }
    if (Number(request.data?.expectedRevision) !== Number(workOrder.scheduledDraftRevision || 0)
      || Number(request.data?.expectedGeneratedAtMs) !== (firestoreTimestampOrNull(workOrder.scheduledGeneratedAt)?.toMillis() || 0)) {
      throw new HttpsError("aborted", "Phiếu đã thay đổi trong lúc chỉnh sửa; vui lòng mở lại.");
    }
    const scheduleRef = db.doc(`scheduledWorkOrders/${scheduleId}`);
    const [scheduleSnapshot, taskSnapshot, settingsSnapshot] = await Promise.all([
      transaction.get(scheduleRef),
      transaction.get(db.collection("tasks").where("workOrderId", "==", workOrderId)),
      transaction.get(db.doc("appSettings/workOrderControls"))
    ]);
    const schedule = scheduleSnapshot.data() || {};
    if (String(workOrder.createdByUid || "") !== adminUid
      || String(schedule.createdByUid || "") !== adminUid) {
      throw new HttpsError("permission-denied", "Bạn không có quyền chỉnh sửa Phiếu này.");
    }
    const allowLockedSchedules = settingsSnapshot.data()?.allowEditDeleteLockedSchedules === true;
    if (!scheduleSnapshot.exists || schedule.status !== "generated"
      || !canModifyScheduledWorkOrder(schedule, allowLockedSchedules)
      || !canModifyScheduledWorkOrder({ editDeletePolicy: workOrder.scheduledEditDeletePolicy }, allowLockedSchedules)) {
      throw new HttpsError("failed-precondition", "Lịch này đã khóa Sửa-Xóa hoặc không còn chờ giao.");
    }
    const currentTasks = new Map(taskSnapshot.docs.map((item) => [item.id, { ref: item.ref, ...item.data() }]));
    if (!currentTasks.size || [...currentTasks.values()].some((task) => task.status !== "draft" || task.assignedToUid
      || task.scheduledWorkOrder !== true || String(task.scheduleId || "") !== scheduleId)) {
      throw new HttpsError("failed-precondition", "Danh sách công việc đã thay đổi; vui lòng tải lại.");
    }
    const taskDate = String(workOrder.scheduledTaskDate || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(taskDate)) {
      throw new HttpsError("failed-precondition", "Ngày giao của Phiếu không hợp lệ.");
    }
    const usedIds = new Set();
    const now = Timestamp.now();
    const adminName = String(request.auth.token?.email || "Admin").slice(0, 120);
    const taskIds = [];
    rows.forEach((row, index) => {
      const taskId = String(requestedRows[index]?.taskId || "").trim();
      if (taskId && (!currentTasks.has(taskId) || usedIds.has(taskId))) {
        throw new HttpsError("invalid-argument", "Công việc đã thay đổi hoặc bị trùng; vui lòng tải lại.");
      }
      if (taskId) usedIds.add(taskId);
      const current = taskId ? currentTasks.get(taskId) : null;
      if (row.isHotel !== (current?.isHotel === true) || (row.isHotel && row.hotelPetCount !== Number(current?.hotelPetCount || 0))) {
        throw new HttpsError("failed-precondition", "Không thể thêm, bỏ hoặc thay đổi Số lượng bé Hotel khi Phiếu đã được tạo.");
      }
      const ref = current?.ref || db.collection("tasks").doc();
      taskIds.push(ref.id);
      const photoRequired = !row.isLunchBreak && !row.isHotel && requestedPhotoRequired;
      const changes = {
        title: row.title,
        description: row.description,
        taskDate,
        scheduledForDate: taskDate,
        workOrderName: name,
        workOrderTaskCount: rows.length,
        rowIndex: index,
        deadlineMinutes: row.isHotel ? Number(current?.deadlineMinutes || 0) : row.deadlineMinutes,
        isLunchBreak: row.isLunchBreak,
        isHotel: row.isHotel,
        isShip: row.isShip,
        photoRequired,
        requiredPhotoCount: photoRequired ? requestedPhotoCount : 0
      };
      if (current) transaction.update(ref, changes);
      else transaction.set(ref, {
        id: ref.id,
        ...changes,
        assignedToUid: "",
        assignedToName: "",
        assignedByUid: adminUid,
        assignedByName: adminName,
        workOrderId,
        createdAt: now,
        deadlineAt: null,
        dispatchedAt: null,
        queueStartAt: null,
        pauseStartedAt: null,
        remainingMsAtPause: null,
        accumulatedWorkedMs: 0,
        submittedAt: null,
        approvedAt: null,
        status: "draft",
        actualMinutes: null,
        resultType: null,
        differenceMinutes: null,
        differencePercent: null,
        hotelPetCount: 0,
        hotelAllowedMinutes: 0,
        hotelPhotoRequired: false,
        hotelTotalRequiredPhotoCount: 0,
        hotelRequiredPhotoCount: 0,
        hotelPhotoInstruction: "",
        workPhotos: [],
        workPhotoCount: 0,
        lastWorkPhotoUploadedAt: null,
        photos: [],
        photoCount: 0,
        lastPhotoUploadedAt: null,
        scheduledWorkOrder: true,
        scheduledPhotoRequirementLocked: true,
        scheduleId,
        scheduledEmployeeGroupId: String(workOrder.scheduledEmployeeGroupId || ""),
        scheduledEmployeeGroupName: String(workOrder.scheduledEmployeeGroupName || "")
      });
    });
    for (const [taskId, task] of currentTasks) {
      if (usedIds.has(taskId)) continue;
      if (task.isHotel === true || (Array.isArray(task.workPhotos) && task.workPhotos.length) || (Array.isArray(task.photos) && task.photos.length)) {
        throw new HttpsError("failed-precondition", "Không thể bỏ công việc Hotel hoặc công việc có ảnh đã lưu trong Phiếu.");
      }
      transaction.delete(task.ref);
    }
    transaction.update(workOrderRef, {
      name,
      taskCount: rows.length,
      scheduledDraftRevision: Math.max(0, Number(workOrder.scheduledDraftRevision || 0)) + 1,
      updatedAt: now
    });
    if (String(schedule.firstTaskId || "") !== taskIds[0]) {
      transaction.update(scheduleRef, { firstTaskId: taskIds[0], updatedAt: now });
    }
    return { workOrderId, taskCount: rows.length };
  });
  return { saved: true, ...saved };
});

exports.assignScheduledWorkOrderToGroupEmployee = onCall({
  region: REGION,
  timeoutSeconds: 120,
  memory: "256MiB",
  maxInstances: 20
}, async (request) => {
  const adminUid = assertAuthenticated(request);
  const adminProfile = await assertAdmin(adminUid);
  const workOrderId = String(request.data?.workOrderId || "").trim();
  const employeeUid = String(request.data?.employeeUid || "").trim();
  if (!workOrderId || !employeeUid || workOrderId.includes("/") || employeeUid.includes("/")) {
    throw new HttpsError("invalid-argument", "Phiếu hoặc nhân viên được chọn không hợp lệ.");
  }

  const workOrderRef = db.doc(`workOrders/${workOrderId}`);
  const employeeRef = db.doc(`users/${employeeUid}`);
  const [workOrderSnapshot, employeeSnapshot, taskSnapshot, activeTaskSnapshot, lunchTaskSnapshot] = await Promise.all([
    workOrderRef.get(),
    employeeRef.get(),
    db.collection("tasks").where("workOrderId", "==", workOrderId).get(),
    db.collection("tasks").where("assignedToUid", "==", employeeUid).get(),
    db.collection("tasks").where("sourceScheduledWorkOrderId", "==", workOrderId).get()
  ]);
  if (!workOrderSnapshot.exists) throw new HttpsError("not-found", "Phiếu lên lịch không còn tồn tại.");
  const workOrder = workOrderSnapshot.data() || {};
  const scheduleId = String(workOrder.scheduleId || "");
  const scheduleRef = db.doc(`scheduledWorkOrders/${scheduleId}`);
  const tasks = taskSnapshot.docs.map((item) => ({ ref: item.ref, id: item.id, ...item.data() }));
  const lunchTasks = lunchTaskSnapshot.docs.map((item) => ({ ref: item.ref, id: item.id, ...item.data() }));
  const employee = employeeSnapshot.data() || {};

  if (!scheduleId || workOrder.scheduledWorkOrder !== true || workOrder.scheduledGroupAssignmentPending !== true || workOrder.status !== "draft") {
    throw new HttpsError("failed-precondition", "Phiếu lên lịch đã được giao hoặc không còn sẵn sàng.");
  }
  if (!tasks.length || tasks.some((task) => task.status !== "draft")) {
    throw new HttpsError("failed-precondition", "Danh sách công việc của Phiếu lên lịch không còn ở trạng thái Chưa giao việc.");
  }
  if (employee.role !== "employee" || employee.employmentStatus === "off") {
    throw new HttpsError("failed-precondition", "Nhân viên đã chọn đang Off hoặc không còn hợp lệ.");
  }
  if (String(employee.employeeGroupId || "") !== String(workOrder.scheduledEmployeeGroupId || "")) {
    throw new HttpsError("permission-denied", "Chỉ được giao Phiếu cho nhân viên thuộc đúng nhóm đã lên lịch.");
  }
  const blockingTask = activeTaskSnapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .find((task) => (
      SCHEDULED_ASSIGNMENT_BLOCKING_TASK_STATUSES.includes(String(task.status || ""))
      && !(
        task.autoCreatedByScheduledGroupTimeout === true
        && String(task.sourceScheduledWorkOrderId || "") === workOrderId
      )
    ));
  if (blockingTask) {
    throw new HttpsError("failed-precondition", `${String(employee.name || "Nhân viên")} đang có công việc chưa hoàn thành.`);
  }

  if (tasks.some((task) => task.isHotel === true)) {
    const hotelSnapshot = await db.collection("tasks").where("isHotel", "==", true).get();
    const blockingHotel = hotelSnapshot.docs
      .map((item) => ({ id: item.id, ...item.data() }))
      .find((task) => !tasks.some((candidate) => candidate.id === task.id) && isActivelyAssignedHotelTask(task));
    if (blockingHotel) {
      throw new HttpsError("failed-precondition", "Đang có một Phiếu Hotel khác hoạt động. Hãy đợi Phiếu đó hoàn thành.");
    }
  }

  const now = Timestamp.now();
  const adminName = String(adminProfile?.name || request.auth.token?.email || "Admin").slice(0, 120);
  const employeeName = String(employee.name || employee.email || "Nhân viên").slice(0, 120);
  let queueCursorMs = now.toMillis();
  const orderedTasks = tasks.slice().sort((left, right) => Number(left.rowIndex || 0) - Number(right.rowIndex || 0));

  const result = await db.runTransaction(async (transaction) => {
    const allSnapshots = await transaction.getAll(
      workOrderRef,
      scheduleRef,
      employeeRef,
      ...orderedTasks.map((task) => task.ref),
      ...lunchTasks.map((task) => task.ref)
    );
    const freshWorkOrder = allSnapshots[0]?.data() || {};
    const freshSchedule = allSnapshots[1]?.data() || {};
    const freshEmployee = allSnapshots[2]?.data() || {};
    if (freshWorkOrder.scheduledGroupAssignmentPending !== true || freshWorkOrder.status !== "draft") {
      throw new HttpsError("already-exists", "Phiếu lên lịch vừa được giao bởi một thao tác khác.");
    }
    if (Number(freshWorkOrder.scheduledDraftRevision || 0) !== Number(workOrder.scheduledDraftRevision || 0)
      || Number(freshWorkOrder.taskCount || 0) !== orderedTasks.length) {
      throw new HttpsError("aborted", "Phiếu vừa được chỉnh sửa; vui lòng mở lại Giao cho nhóm.");
    }
    if (freshSchedule.status !== "generated") {
      throw new HttpsError("failed-precondition", "Lịch này không còn ở trạng thái chờ giao.");
    }
    if (freshEmployee.employmentStatus === "off" || String(freshEmployee.employeeGroupId || "") !== String(freshWorkOrder.scheduledEmployeeGroupId || "")) {
      throw new HttpsError("failed-precondition", "Nhân viên không còn đủ điều kiện nhận Phiếu của nhóm này.");
    }

    orderedTasks.forEach((task, index) => {
      const freshTask = allSnapshots[3 + index]?.data() || {};
      if (freshTask.status !== "draft") {
        throw new HttpsError("failed-precondition", "Một công việc trong Phiếu đã được thay đổi.");
      }
      if (!String(freshTask.title || "").trim()) {
        throw new HttpsError("failed-precondition", "Phiếu chưa có tên công việc. Hãy chỉnh sửa Phiếu trước khi giao cho nhóm.");
      }
      const deadlineMinutes = Math.max(0, Number(freshTask.deadlineMinutes || 0));
      if (deadlineMinutes <= 0) {
        throw new HttpsError("failed-precondition", `Công việc “${String(freshTask.title || "Công việc")}” không còn thời gian thực hiện.`);
      }
      const queueStartAt = Timestamp.fromMillis(queueCursorMs);
      queueCursorMs += Math.round(deadlineMinutes * 60 * 1000);
      transaction.update(task.ref, {
        assignedToUid: employeeUid,
        assignedToName: employeeName,
        assignedByUid: adminUid,
        assignedByName: adminName,
        status: freshTask.isLunchBreak === true ? "lunch_break" : freshTask.isHotel === true ? "hotel" : "doing",
        dispatchedAt: now,
        queueStartAt,
        deadlineAt: Timestamp.fromMillis(queueCursorMs),
        pauseStartedAt: null,
        remainingMsAtPause: null,
        accumulatedWorkedMs: Math.max(0, Number(freshTask.accumulatedWorkedMs || 0)),
        scheduledAssignedAt: now,
        scheduledAssignedByUid: adminUid
      });
    });

    let completedScheduledLunchCount = 0;
    lunchTasks.forEach((lunchTask, index) => {
      const freshLunch = allSnapshots[3 + orderedTasks.length + index]?.data() || {};
      if (freshLunch.autoCreatedByScheduledGroupTimeout !== true || !["lunch_break", "overdue"].includes(String(freshLunch.status || ""))) return;
      completedScheduledLunchCount += 1;
      const start = firestoreTimestampOrNull(freshLunch.queueStartAt)
        || firestoreTimestampOrNull(freshLunch.dispatchedAt)
        || firestoreTimestampOrNull(freshLunch.createdAt)
        || now;
      const actualMs = Math.max(0, Number(freshLunch.accumulatedWorkedMs || 0))
        + Math.max(0, now.toMillis() - start.toMillis());
      const actualMinutes = Math.max(0, Math.ceil(actualMs / 60000));
      const deadlineMinutes = Math.max(1, Number(freshLunch.deadlineMinutes || SCHEDULED_GROUP_LUNCH_DEFAULT_MINUTES));
      const differenceMinutes = Math.abs(deadlineMinutes - actualMinutes);
      const resultType = actualMinutes > deadlineMinutes ? "slower" : actualMinutes < deadlineMinutes ? "faster" : "on_time";
      const differencePercent = resultType === "on_time"
        ? 0
        : Number(((differenceMinutes / (resultType === "slower" ? actualMinutes : deadlineMinutes)) * 100).toFixed(1));
      transaction.update(lunchTask.ref, {
        status: "completed",
        submittedAt: now,
        approvedAt: now,
        actualMinutes,
        resultType,
        differenceMinutes,
        differencePercent,
        autoCompletedByScheduledGroupAssignment: true,
        autoCompletedAt: now,
        assignedScheduledWorkOrderId: workOrderId,
        assignedScheduledEmployeeUid: employeeUid
      });
    });

    transaction.update(workOrderRef, {
      status: "dispatched",
      scheduledGroupAssignmentPending: false,
      scheduledAssignedAt: now,
      scheduledAssignedToUid: employeeUid,
      scheduledAssignedToName: employeeName,
      updatedAt: now
    });
    transaction.update(scheduleRef, {
      status: "assigned",
      assignedAt: now,
      assignedToUid: employeeUid,
      assignedToName: employeeName,
      updatedAt: now
    });

    const historyRef = db.doc(`workAssignmentHistory/${`scheduled_${scheduleId}`.slice(0, 180)}`);
    transaction.set(historyRef, {
      id: historyRef.id,
      workOrderId,
      workOrderName: String(freshWorkOrder.name || "Phiếu công việc lên lịch"),
      workOrderCreatedAt: firestoreTimestampOrNull(freshWorkOrder.createdAt) || now,
      assignedAt: now,
      assignedByUid: adminUid,
      assignedByName: adminName,
      assignedEmployeeUids: [employeeUid],
      assignedEmployeeNames: [employeeName],
      taskIds: orderedTasks.map((task) => task.id),
      taskNames: orderedTasks.map((task) => String(task.title || "Công việc")),
      taskAssignments: orderedTasks.map((task) => ({
        taskId: task.id,
        taskName: String(task.title || "Công việc"),
        employeeUid,
        employeeName
      })),
      taskCount: orderedTasks.length,
      source: "scheduled_group_assigned",
      scheduleId,
      scheduledEmployeeGroupId: String(freshWorkOrder.scheduledEmployeeGroupId || ""),
      scheduledEmployeeGroupName: String(freshWorkOrder.scheduledEmployeeGroupName || ""),
      completedScheduledLunchCount
    }, { merge: false });

    const employeeNotificationRef = db.doc(`notifications/${`scheduledAssigned_${scheduleId}_${crypto.createHash("sha256").update(employeeUid).digest("hex").slice(0, 18)}`.slice(0, 180)}`);
    transaction.set(employeeNotificationRef, {
      id: employeeNotificationRef.id,
      recipientUid: employeeUid,
      type: "scheduled_work_order_assigned",
      title: "Bạn có Phiếu công việc lên lịch mới",
      message: `Admin đã giao Phiếu “${String(freshWorkOrder.name || "Phiếu công việc")}” của nhóm ${String(freshWorkOrder.scheduledEmployeeGroupName || "Nhân viên")} cho bạn.`,
      taskId: orderedTasks[0].id,
      taskTitle: String(orderedTasks[0].title || "Công việc"),
      actorUid: adminUid,
      actorName: adminName,
      createdAt: now,
      readAt: null
    }, { merge: false });

    return { employeeName, completedLunchCount: lunchTasks.length, taskCount: orderedTasks.length };
  });

  return { assigned: true, workOrderId, employeeUid, ...result };
});


// =========================
// Giám sát công việc -> mỗi nhân viên có một bộ đếm riêng
// =========================
function supervisionTimestampToMillis(value) {
  if (value instanceof Timestamp) return value.toMillis();
  if (value && typeof value.toMillis === "function") return value.toMillis();
  if (value instanceof Date) return value.getTime();
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function supervisionEmployeeName(data = {}) {
  return String(data.name || data.email || "Nhân viên").trim().slice(0, 120) || "Nhân viên";
}

function supervisionTaskDateKey(task = {}) {
  const directTaskDate = typeof task.taskDate === "string" ? task.taskDate.trim() : "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(directTaskDate)) return directTaskDate;

  const createdAtMs = supervisionTimestampToMillis(task.createdAt);
  return createdAtMs ? supervisionDateKey(new Date(createdAtMs)) : "";
}

function supervisionTaskBlocksEmployee(task = {}, nowMs = Date.now()) {
  const assignedToUid = typeof task.assignedToUid === "string" ? task.assignedToUid.trim() : "";
  if (!assignedToUid || !WORK_SUPERVISION_ACTIVE_TASK_STATUSES.includes(task.status)) return false;

  // Giống ô “Tổng số bạn nhân viên đang chưa được giao việc” trên giao diện:
  // task đang chờ đến lượt (queueStartAt ở tương lai) chưa chiếm thời gian làm thực tế.
  const queueStartMs = supervisionTimestampToMillis(task.queueStartAt);
  if (queueStartMs > nowMs) return false;
  return true;
}

function supervisionDateKey(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: WORK_SUPERVISION_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function supervisionTimeLabel(now = new Date()) {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: WORK_SUPERVISION_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(now);
}

function supervisionCycleId(nowMs, participantUids) {
  return crypto
    .createHash("sha256")
    .update(`${nowMs}:${participantUids.slice().sort().join("|")}:${crypto.randomBytes(8).toString("hex")}`)
    .digest("hex")
    .slice(0, 24);
}

function normalizeWorkSupervisionCountdownMinutes(value) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return WORK_SUPERVISION_DEFAULT_COUNTDOWN_MINUTES;
  return Math.min(
    WORK_SUPERVISION_MAX_COUNTDOWN_MINUTES,
    Math.max(WORK_SUPERVISION_MIN_COUNTDOWN_MINUTES, parsed)
  );
}

function normalizeWorkSupervisionLunchCreditMinutes(value, fallbackValue = WORK_SUPERVISION_DEFAULT_LUNCH_CREDIT_MINUTES) {
  const parsed = Number(value);
  if (Number.isInteger(parsed)) {
    return Math.min(
      WORK_SUPERVISION_MAX_LUNCH_CREDIT_MINUTES,
      Math.max(WORK_SUPERVISION_MIN_LUNCH_CREDIT_MINUTES, parsed)
    );
  }
  const fallback = Number(fallbackValue);
  if (Number.isInteger(fallback)) {
    return Math.min(
      WORK_SUPERVISION_MAX_LUNCH_CREDIT_MINUTES,
      Math.max(WORK_SUPERVISION_MIN_LUNCH_CREDIT_MINUTES, fallback)
    );
  }
  return WORK_SUPERVISION_DEFAULT_LUNCH_CREDIT_MINUTES;
}

function workSupervisionEmployeeStateRef(employeeUid) {
  return db.doc(`${WORK_SUPERVISION_COLLECTION}/${employeeUid}`);
}

function normalizeEmployeeSupervisionState(snapshot) {
  const data = snapshot.data() || {};
  const employeeUid = String(data.employeeUid || snapshot.id || "").trim();
  if (!employeeUid || snapshot.id === "current") return null;
  return {
    id: snapshot.id,
    ...data,
    employeeUid,
    employeeName: String(data.employeeName || "Nhân viên").trim().slice(0, 120) || "Nhân viên"
  };
}

async function loadWorkSupervisionContext(nowMs = Date.now()) {
  const [settingsSnap, statesSnap] = await Promise.all([
    db.doc("appSettings/workOrderControls").get(),
    db.collection(WORK_SUPERVISION_COLLECTION).get()
  ]);
  const settingsData = settingsSnap.data() || {};
  const enabled = settingsData.workSupervisionEnabled === true;
  const draftWorkOrderDateKey = supervisionDateKey(new Date(nowMs));
  const countdownMinutes = normalizeWorkSupervisionCountdownMinutes(settingsData.workSupervisionCountdownMinutes);
  const lunchCreditMinutes = normalizeWorkSupervisionLunchCreditMinutes(
    settingsData.workSupervisionLunchCreditMinutes,
    countdownMinutes
  );
  const legacyExcludedEmployeeUid = typeof settingsData.workSupervisionExcludedEmployeeUid === "string"
    ? settingsData.workSupervisionExcludedEmployeeUid.trim()
    : "";
  const excludedEmployeeUids = [...new Set(
    (Array.isArray(settingsData.workSupervisionExcludedEmployeeUids)
      ? settingsData.workSupervisionExcludedEmployeeUids
      : (legacyExcludedEmployeeUid ? [legacyExcludedEmployeeUid] : []))
      .map((employeeUid) => String(employeeUid || "").trim())
      .filter(Boolean)
  )].sort();
  const excludedEmployeeUidSet = new Set(excludedEmployeeUids);
  const excludedEmployeeNames = {};
  if (settingsData.workSupervisionExcludedEmployeeNames && typeof settingsData.workSupervisionExcludedEmployeeNames === "object" && !Array.isArray(settingsData.workSupervisionExcludedEmployeeNames)) {
    Object.entries(settingsData.workSupervisionExcludedEmployeeNames).forEach(([employeeUid, employeeName]) => {
      const safeUid = String(employeeUid || "").trim();
      const safeName = String(employeeName || "").trim();
      if (safeUid && safeName) excludedEmployeeNames[safeUid] = safeName;
    });
  }
  const legacyExcludedEmployeeName = typeof settingsData.workSupervisionExcludedEmployeeName === "string"
    ? settingsData.workSupervisionExcludedEmployeeName.trim()
    : "";
  if (legacyExcludedEmployeeUid && legacyExcludedEmployeeName && !excludedEmployeeNames[legacyExcludedEmployeeUid]) {
    excludedEmployeeNames[legacyExcludedEmployeeUid] = legacyExcludedEmployeeName;
  }

  const legacyStateSnap = statesSnap.docs.find((snap) => snap.id === "current");
  const legacyState = legacyStateSnap?.data() || {};
  const employeeStates = statesSnap.docs
    .map(normalizeEmployeeSupervisionState)
    .filter(Boolean);
  const stateByEmployeeUid = new Map(employeeStates.map((item) => [item.employeeUid, item]));

  // Khi tính năng đang tắt, chỉ cần danh sách state để tắt các bộ đếm còn sót.
  if (!enabled) {
    return {
      enabled: false,
      freeEmployees: [],
      totalFreeEmployeeCount: 0,
      admins: [],
      draftWorkOrderCount: 0,
      waitingAssigneeWorkOrderCount: 0,
      availableWorkOrderCount: 0,
      draftWorkOrderDateKey,
      countdownMinutes,
      lunchCreditMinutes,
      excludedEmployeeUids,
      excludedEmployeeNames,
      employeeStates,
      stateByEmployeeUid,
      legacyState
    };
  }

  const [employeesSnap, adminsSnap, activeTasksSnap, draftTasksSnap, waitingAssigneeTasksSnap] = await Promise.all([
    db.collection("users").where("role", "==", "employee").get(),
    db.collection("users").where("role", "==", "admin").get(),
    db.collection("tasks").where("status", "in", WORK_SUPERVISION_ACTIVE_TASK_STATUSES).get(),
    db.collection("tasks")
      .where("status", "==", "draft")
      .where("taskDate", "==", draftWorkOrderDateKey)
      .get(),
    db.collection("tasks")
      .where("status", "==", "waiting_assignee")
      .get()
  ]);

  const workingEmployees = employeesSnap.docs
    .map((snap) => ({ uid: snap.id, ...snap.data() }))
    .filter((employee) => employee.employmentStatus !== "off")
    .map((employee) => ({ uid: String(employee.uid || employee.id || "").trim(), name: supervisionEmployeeName(employee) }))
    .filter((employee) => employee.uid);

  const busyUids = new Set();
  activeTasksSnap.docs.forEach((snap) => {
    const task = snap.data() || {};
    if (supervisionTaskBlocksEmployee(task, nowMs)) {
      busyUids.add(String(task.assignedToUid || "").trim());
    }
  });

  const allFreeEmployees = workingEmployees.filter((employee) => !busyUids.has(employee.uid));
  const freeEmployees = allFreeEmployees.filter((employee) => !excludedEmployeeUidSet.has(employee.uid));

  // Phiếu tạo bởi “Lên lịch” có bộ đếm tùy chỉnh và cơ chế tạo Nghỉ trưa riêng,
  // giới hạn theo scheduledEmployeeGroupId. Không đưa các task này vào Giám sát
  // công việc chung, nếu không mọi nhân viên đang rảnh ở nhóm khác cũng bị đếm.
  const draftWorkOrderCount = draftTasksSnap.docs.some(
    (snap) => snap.data()?.scheduledWorkOrder !== true
  ) ? 1 : 0;
  const waitingAssigneeWorkOrderCount = waitingAssigneeTasksSnap.docs.some(
    (snap) => snap.data()?.scheduledWorkOrder !== true
  ) ? 1 : 0;
  const availableWorkOrderCount = draftWorkOrderCount + waitingAssigneeWorkOrderCount;

  const admins = adminsSnap.docs
    .map((snap) => ({ uid: snap.id, ...snap.data() }))
    .map((admin) => ({ uid: String(admin.uid || admin.id || "").trim(), name: supervisionEmployeeName(admin) }))
    .filter((admin) => admin.uid);

  return {
    enabled,
    freeEmployees,
    totalFreeEmployeeCount: allFreeEmployees.length,
    admins,
    draftWorkOrderCount,
    waitingAssigneeWorkOrderCount,
    availableWorkOrderCount,
    draftWorkOrderDateKey,
    countdownMinutes,
    lunchCreditMinutes,
    excludedEmployeeUids,
    excludedEmployeeNames,
    employeeStates,
    stateByEmployeeUid,
    legacyState
  };
}

async function retireLegacyWorkSupervisionState(legacyState = {}, source = "migration") {
  if (!legacyState || (legacyState.active !== true && legacyState.status === "per_employee_migrated")) return;
  await db.doc(WORK_SUPERVISION_LEGACY_STATE_PATH).set({
    active: false,
    status: "per_employee_migrated",
    participantUids: [],
    participantNames: {},
    participantCount: 0,
    startedAt: null,
    endsAt: null,
    reason: "per_employee_countdown_enabled",
    source: String(source || "migration").slice(0, 80),
    updatedAt: FieldValue.serverTimestamp()
  }, { merge: true });
}

function workSupervisionHistoryDocumentId(eventType, cycleId, employeeUid) {
  const safeType = String(eventType || "event").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "event";
  const safeCycleId = String(cycleId || "cycle").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48) || "cycle";
  const safeEmployeeId = crypto.createHash("sha256").update(String(employeeUid || "unknown")).digest("hex").slice(0, 18);
  return `workSupervision_${safeType}_${safeCycleId}_${safeEmployeeId}`;
}

function addWorkSupervisionHistoryToBatch(batch, eventType, state = {}, eventAtMs = Date.now(), reason = "", source = "") {
  if (!batch) return;

  const employeeUid = String(state.employeeUid || "").trim();
  if (!employeeUid) return;

  const employeeName = String(state.employeeName || "Nhân viên").trim().slice(0, 120) || "Nhân viên";
  const cycleId = String(state.cycleId || state.lastCycleId || "").trim();
  if (!cycleId) return;

  const countdownMinutes = normalizeWorkSupervisionCountdownMinutes(state.countdownMinutes);
  const startedAtMs = supervisionTimestampToMillis(state.startedAt) || Number(eventAtMs || Date.now());
  const safeEventAtMs = Number(eventAtMs || Date.now());
  const plannedSeconds = Math.max(1, countdownMinutes * 60);
  const rawElapsedSeconds = Math.max(0, Math.floor((safeEventAtMs - startedAtMs) / 1000));
  const isEnded = eventType === "countdown_ended";
  const elapsedSeconds = isEnded ? Math.min(rawElapsedSeconds, plannedSeconds) : 0;
  const historyType = isEnded
    ? "work_supervision_countdown_ended"
    : "work_supervision_countdown_started";
  const historyId = workSupervisionHistoryDocumentId(eventType, cycleId, employeeUid);
  const eventAt = Timestamp.fromMillis(safeEventAtMs);
  const startedAt = Timestamp.fromMillis(startedAtMs);

  batch.set(db.doc(`workAssignmentHistory/${historyId}`), {
    id: historyId,
    historyType,
    source: "work_supervision_countdown",
    workOrderId: "",
    workOrderName: `Giám sát công việc - ${employeeName}`,
    workOrderCreatedAt: isEnded ? startedAt : eventAt,
    assignedAt: eventAt,
    assignedByUid: "system",
    assignedByName: "Giám sát công việc",
    assignedEmployeeUids: [employeeUid],
    assignedEmployeeNames: [employeeName],
    taskIds: [],
    taskNames: [],
    taskAssignments: [],
    taskCount: 0,
    workSupervisionCycleId: cycleId,
    workSupervisionEmployeeUid: employeeUid,
    workSupervisionEmployeeName: employeeName,
    countdownMinutes,
    countdownStartedAt: startedAt,
    countdownEndedAt: isEnded ? eventAt : null,
    elapsedSeconds,
    endReason: isEnded ? String(reason || "countdown_ended").slice(0, 120) : "",
    triggerSource: String(source || "unknown").slice(0, 80),
    ensuredByServer: true
  }, { merge: false });
}

async function writeWorkSupervisionCountdownEndHistory(previous = {}, eventAtMs = Date.now(), reason = "", source = "") {
  if (previous?.active !== true && previous?.status !== "counting") return;
  const batch = db.batch();
  addWorkSupervisionHistoryToBatch(batch, "countdown_ended", previous, eventAtMs, reason, source);
  await batch.commit();
}

async function writeEmployeeWorkSupervisionIdle(employeeUid, reason, source, previous = {}) {
  const safeUid = String(employeeUid || previous.employeeUid || "").trim();
  if (!safeUid) return;

  const nowMs = Date.now();
  const batch = db.batch();
  if (previous?.active === true || previous?.status === "counting") {
    addWorkSupervisionHistoryToBatch(batch, "countdown_ended", {
      ...previous,
      employeeUid: safeUid
    }, nowMs, reason, source);
  }

  batch.set(workSupervisionEmployeeStateRef(safeUid), {
    scope: "employee",
    employeeUid: safeUid,
    employeeName: String(previous.employeeName || "Nhân viên").trim().slice(0, 120) || "Nhân viên",
    active: false,
    status: "idle",
    reason: String(reason || "condition_not_met").slice(0, 120),
    source: String(source || "unknown").slice(0, 80),
    startedAt: null,
    endsAt: null,
    updatedAt: FieldValue.serverTimestamp(),
    lastCycleId: previous.cycleId || previous.lastCycleId || ""
  }, { merge: true });
  await batch.commit();
}

async function cancelEmployeeWorkSupervisionStates(states, reason, source) {
  const activeStates = (Array.isArray(states) ? states : []).filter(
    (item) => item?.active === true || item?.status === "counting"
  );
  if (!activeStates.length) return;

  const batch = db.batch();
  const nowMs = Date.now();
  activeStates.forEach((item) => {
    addWorkSupervisionHistoryToBatch(batch, "countdown_ended", item, nowMs, reason, source);
    batch.set(workSupervisionEmployeeStateRef(item.employeeUid), {
      scope: "employee",
      employeeUid: item.employeeUid,
      employeeName: item.employeeName || "Nhân viên",
      active: false,
      status: "idle",
      reason: String(reason || "condition_not_met").slice(0, 120),
      source: String(source || "unknown").slice(0, 80),
      startedAt: null,
      endsAt: null,
      updatedAt: FieldValue.serverTimestamp(),
      lastCycleId: item.cycleId || item.lastCycleId || ""
    }, { merge: true });
  });
  await batch.commit();
}

async function startEmployeeWorkSupervisionCountdown(context, employee, nowMs, source) {
  const cycleId = supervisionCycleId(nowMs, [employee.uid]);
  const countdownMinutes = normalizeWorkSupervisionCountdownMinutes(context.countdownMinutes);
  const countdownMs = countdownMinutes * 60 * 1000;
  const now = Timestamp.fromMillis(nowMs);
  const stateRef = workSupervisionEmployeeStateRef(employee.uid);
  const batch = db.batch();

  batch.set(stateRef, {
    scope: "employee",
    active: true,
    status: "counting",
    cycleId,
    source: String(source || "schedule").slice(0, 80),
    employeeUid: employee.uid,
    employeeName: employee.name,
    participantUids: [employee.uid],
    participantNames: { [employee.uid]: employee.name },
    participantCount: 1,
    draftWorkOrderCount: context.draftWorkOrderCount,
    waitingAssigneeWorkOrderCount: context.waitingAssigneeWorkOrderCount,
    availableWorkOrderCount: context.availableWorkOrderCount,
    draftWorkOrderDateKey: context.draftWorkOrderDateKey || supervisionDateKey(new Date(nowMs)),
    countdownMinutes,
    lunchCreditMinutes: normalizeWorkSupervisionLunchCreditMinutes(context.lunchCreditMinutes, countdownMinutes),
    startedAt: now,
    endsAt: Timestamp.fromMillis(nowMs + countdownMs),
    updatedAt: FieldValue.serverTimestamp(),
    reason: ""
  }, { merge: false });

  addWorkSupervisionHistoryToBatch(batch, "countdown_started", {
    cycleId,
    employeeUid: employee.uid,
    employeeName: employee.name,
    countdownMinutes,
    startedAt: now
  }, nowMs, "countdown_started", source);

  const safeEmployeeId = crypto.createHash("sha256").update(employee.uid).digest("hex").slice(0, 18);
  const notificationId = `workSupervisionStarted_${cycleId}_${safeEmployeeId}`;
  batch.set(db.doc(`notifications/${notificationId}`), {
    id: notificationId,
    recipientUid: employee.uid,
    type: "work_supervision_countdown_started",
    title: "Bạn đang được Giám sát công việc",
    message: `Bộ đếm riêng ${countdownMinutes} phút của bạn đã bắt đầu. Nếu hết thời gian mà bạn vẫn chưa nhận việc mới, hệ thống sẽ tạo Phiếu nghỉ trưa tự động và cộng sẵn ${normalizeWorkSupervisionLunchCreditMinutes(context.lunchCreditMinutes, countdownMinutes)} phút theo Cài đặt.`,
    actorUid: "system",
    actorName: "Giám sát công việc",
    createdAt: now,
    readAt: null
  }, { merge: true });

  await batch.commit();
  return cycleId;
}

async function createAutomaticLunchBreakForEmployee(context, currentState, employee, nowMs, source) {
  if (!employee?.uid) {
    await writeEmployeeWorkSupervisionIdle(currentState?.employeeUid, "employee_not_free", source, currentState);
    return { created: false };
  }

  const cycleId = String(currentState.cycleId || supervisionCycleId(nowMs, [employee.uid]))
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 32);
  const stateRef = workSupervisionEmployeeStateRef(employee.uid);
  const primaryAdmin = context.admins[0] || { uid: "system", name: "Giám sát công việc" };
  const now = Timestamp.fromMillis(nowMs);
  const countdownMinutes = normalizeWorkSupervisionCountdownMinutes(
    currentState.countdownMinutes || context.countdownMinutes
  );
  const lunchCreditMinutes = normalizeWorkSupervisionLunchCreditMinutes(
    currentState.lunchCreditMinutes,
    context.lunchCreditMinutes
  );
  const lunchCreditMs = lunchCreditMinutes * 60 * 1000;
  const remainingMinutes = Math.max(0, WORK_SUPERVISION_LUNCH_TOTAL_MINUTES - lunchCreditMinutes);
  const deadlineAt = Timestamp.fromMillis(nowMs + remainingMinutes * 60 * 1000);
  const taskDate = supervisionDateKey(new Date(nowMs));
  const timeLabel = supervisionTimeLabel(new Date(nowMs));
  const batch = db.batch();

  const safeEmployeeId = crypto.createHash("sha256").update(employee.uid).digest("hex").slice(0, 18);
  const workOrderId = `supervisionLunch_${cycleId}_${safeEmployeeId}`;
  const taskId = `supervisionLunch_${cycleId}_${safeEmployeeId}`;
  const workOrderName = `Nghỉ trưa tự động - ${employee.name} - ${timeLabel}`;

  batch.set(db.doc(`workOrders/${workOrderId}`), {
    id: workOrderId,
    name: workOrderName,
    createdByUid: primaryAdmin.uid,
    createdByName: "Giám sát công việc",
    createdAt: now,
    taskCount: 1,
    status: "dispatched",
    autoCreatedByWorkSupervision: true,
    workSupervisionCycleId: cycleId,
    workSupervisionEmployeeUid: employee.uid,
    workSupervisionEmployeeName: employee.name
  }, { merge: true });

  batch.set(db.doc(`tasks/${taskId}`), {
    id: taskId,
    title: "Phiếu nghỉ trưa",
    description: `Tự động tạo bởi Giám sát công việc. Phiếu được cộng sẵn ${lunchCreditMinutes} phút nghỉ theo Cài đặt của Admin.`,
    taskDate,
    assignedToUid: employee.uid,
    assignedToName: employee.name,
    assignedByUid: primaryAdmin.uid,
    assignedByName: "Giám sát công việc",
    workOrderId,
    workOrderName,
    workOrderTaskCount: 1,
    rowIndex: 0,
    createdAt: now,
    deadlineMinutes: WORK_SUPERVISION_LUNCH_TOTAL_MINUTES,
    isLunchBreak: true,
    isHotel: false,
    isShip: false,
    hotelPetCount: 0,
    hotelAllowedMinutes: 0,
    deadlineAt,
    dispatchedAt: now,
    queueStartAt: now,
    pauseStartedAt: null,
    remainingMsAtPause: null,
    accumulatedWorkedMs: lunchCreditMs,
    workSupervisionInitialMinutes: lunchCreditMinutes,
    workSupervisionLunchCreditMinutes: lunchCreditMinutes,
    autoCreatedByWorkSupervision: true,
    workSupervisionCycleId: cycleId,
    submittedAt: null,
    approvedAt: null,
    status: "lunch_break",
    actualMinutes: null,
    resultType: null,
    differenceMinutes: null,
    differencePercent: null,
    workPhotos: [],
    workPhotoCount: 0,
    lastWorkPhotoUploadedAt: null,
    photoRequired: false,
    requiredPhotoCount: 0,
    photos: [],
    photoCount: 0,
    lastPhotoUploadedAt: null
  }, { merge: true });

  addWorkSupervisionHistoryToBatch(batch, "countdown_ended", {
    ...currentState,
    cycleId,
    employeeUid: employee.uid,
    employeeName: employee.name,
    countdownMinutes
  }, nowMs, "countdown_completed", source);

  const notificationId = `supervisionLunch_${cycleId}_${safeEmployeeId}`;
  batch.set(db.doc(`notifications/${notificationId}`), {
    id: notificationId,
    recipientUid: employee.uid,
    type: "work_supervision_lunch_created",
    title: "Đã tạo Phiếu nghỉ trưa tự động",
    message: `Bộ đếm riêng của bạn đã hết ${countdownMinutes} phút. Hệ thống đã tạo một Phiếu nghỉ trưa riêng và cộng sẵn ${lunchCreditMinutes} phút theo Cài đặt.`,
    taskId,
    taskTitle: "Phiếu nghỉ trưa",
    actorUid: primaryAdmin.uid,
    actorName: "Giám sát công việc",
    createdAt: now,
    readAt: null
  }, { merge: true });

  context.admins.forEach((admin) => {
    const safeAdminId = crypto.createHash("sha256").update(admin.uid).digest("hex").slice(0, 18);
    const adminNotificationId = `supervisionLunchAdmin_${cycleId}_${safeEmployeeId}_${safeAdminId}`;
    batch.set(db.doc(`notifications/${adminNotificationId}`), {
      id: adminNotificationId,
      recipientUid: admin.uid,
      type: "work_supervision_lunch_created_admin",
      title: "Giám sát công việc đã tạo Phiếu nghỉ trưa",
      message: `Bộ đếm riêng của ${employee.name} đã kết thúc. Hệ thống đã tạo Phiếu nghỉ trưa riêng và cộng sẵn ${lunchCreditMinutes} phút theo Cài đặt.`,
      taskId,
      taskTitle: "Phiếu nghỉ trưa tự động",
      actorUid: "system",
      actorName: "Giám sát công việc",
      createdAt: now,
      readAt: null
    }, { merge: true });
  });

  batch.set(stateRef, {
    scope: "employee",
    employeeUid: employee.uid,
    employeeName: employee.name,
    active: false,
    status: "lunch_created",
    source: String(source || "schedule").slice(0, 80),
    completedAt: now,
    updatedAt: now,
    createdWorkOrderId: workOrderId,
    createdTaskId: taskId,
    lastCycleId: cycleId,
    reason: "countdown_completed"
  }, { merge: true });

  await batch.commit();
  return { created: true, workOrderId, taskId, employeeUid: employee.uid };
}

async function evaluateWorkSupervision({ source = "schedule" } = {}) {
  const nowMs = Date.now();
  const context = await loadWorkSupervisionContext(nowMs);
  await retireLegacyWorkSupervisionState(context.legacyState, source);

  const activeStates = context.employeeStates.filter(
    (item) => item.active === true && item.status === "counting"
  );

  if (!context.enabled) {
    await cancelEmployeeWorkSupervisionStates(activeStates, "setting_disabled", source);
    return { active: false, reason: "setting_disabled" };
  }

  // Điều kiện chung vẫn giữ nguyên: phải có trên 1 nhân viên chưa được giao việc
  // và phải còn Phiếu Chưa giao việc hôm nay hoặc Phiếu Chờ chọn người.
  const hasAvailableWork = context.draftWorkOrderCount > 0
    || context.waitingAssigneeWorkOrderCount > 0;
  const baseCondition = context.totalFreeEmployeeCount > 1
    && context.freeEmployees.length > 0
    && hasAvailableWork;

  if (!baseCondition) {
    const reason = context.totalFreeEmployeeCount <= 1
      ? "not_enough_free_employees"
      : (context.freeEmployees.length < 1
        ? "all_free_employees_excluded"
        : "no_draft_or_waiting_assignee_work_orders");
    await cancelEmployeeWorkSupervisionStates(activeStates, reason, source);
    return { active: false, reason: "condition_not_met" };
  }

  const eligibleByUid = new Map(context.freeEmployees.map((employee) => [employee.uid, employee]));
  const statesToCancel = activeStates.filter((item) => !eligibleByUid.has(item.employeeUid));
  await cancelEmployeeWorkSupervisionStates(statesToCancel, "employee_received_work_or_excluded", source);

  let startedCount = 0;
  let createdCount = 0;
  let activeCount = 0;

  for (const employee of context.freeEmployees) {
    const current = context.stateByEmployeeUid.get(employee.uid) || null;
    const currentCountdownMinutes = normalizeWorkSupervisionCountdownMinutes(current?.countdownMinutes);
    const currentLunchCreditMinutes = normalizeWorkSupervisionLunchCreditMinutes(
      current?.lunchCreditMinutes,
      currentCountdownMinutes
    );
    const mustStart = !current
      || current.active !== true
      || current.status !== "counting"
      || currentCountdownMinutes !== context.countdownMinutes
      || currentLunchCreditMinutes !== context.lunchCreditMinutes;

    if (mustStart) {
      if (current?.active === true && current?.status === "counting") {
        await writeWorkSupervisionCountdownEndHistory(current, nowMs, "countdown_restarted", source);
      }
      await startEmployeeWorkSupervisionCountdown(context, employee, nowMs, source);
      startedCount += 1;
      activeCount += 1;
      continue;
    }

    const endsAtMs = supervisionTimestampToMillis(current.endsAt);
    if (endsAtMs && nowMs >= endsAtMs) {
      const result = await createAutomaticLunchBreakForEmployee(context, current, employee, nowMs, source);
      if (result.created) createdCount += 1;
      continue;
    }

    activeCount += 1;
  }

  return {
    active: activeCount > 0,
    startedCount,
    createdCount,
    activeCount,
    participantCount: context.freeEmployees.length
  };
}

exports.processWorkSupervisionNow = onCall({
  region: REGION,
  timeoutSeconds: 120,
  memory: "256MiB",
  maxInstances: 10
}, async (request) => {
  const callerUid = assertAuthenticated(request);
  const employeeUid = typeof request.data?.employeeUid === "string"
    ? request.data.employeeUid.trim().slice(0, 128)
    : "";
  const requestedCycleId = typeof request.data?.cycleId === "string"
    ? request.data.cycleId.trim().slice(0, 64)
    : "";

  if (!employeeUid || !requestedCycleId) {
    return { processed: false, reason: "missing_employee_or_cycle" };
  }

  if (callerUid !== employeeUid) {
    const callerProfile = await db.doc(`users/${callerUid}`).get();
    if (!callerProfile.exists || callerProfile.data()?.role !== "admin") {
      throw new HttpsError("permission-denied", "Bạn không có quyền xử lý bộ đếm của nhân viên khác.");
    }
  }

  const stateSnap = await workSupervisionEmployeeStateRef(employeeUid).get();
  const current = stateSnap.exists ? stateSnap.data() || {} : {};
  const endsAtMs = supervisionTimestampToMillis(current.endsAt);

  if (
    current.active !== true
    || current.status !== "counting"
    || requestedCycleId !== String(current.cycleId || "")
    || !endsAtMs
    || Date.now() < endsAtMs
  ) {
    return { processed: false, reason: "not_ready" };
  }

  const result = await evaluateWorkSupervision({ source: "client_countdown_elapsed" });
  return { processed: true, result };
});

exports.monitorWorkSupervision = onSchedule({
  schedule: "every 1 minutes",
  timeZone: WORK_SUPERVISION_TIME_ZONE,
  region: REGION,
  timeoutSeconds: 120,
  memory: "256MiB",
  maxInstances: 1
}, async () => {
  await evaluateWorkSupervision({ source: "schedule" });
});

function supervisionTaskSignature(data = {}) {
  return [
    String(data.status || ""),
    String(data.assignedToUid || ""),
    String(supervisionTimestampToMillis(data.queueStartAt) || 0)
  ].join("|");
}

exports.monitorWorkSupervisionOnTaskChange = onDocumentWritten({
  document: "tasks/{taskId}",
  region: REGION,
  timeoutSeconds: 120,
  memory: "256MiB",
  maxInstances: 5
}, async (event) => {
  const before = event.data?.before?.data() || {};
  const after = event.data?.after?.data() || {};
  if (after.manuallyCreatedCompletedLunch === true || before.manuallyCreatedCompletedLunch === true) return;
  if (supervisionTaskSignature(before) === supervisionTaskSignature(after)) return;
  await Promise.all([
    evaluateWorkSupervision({ source: "task_change" }),
    startWaitingScheduledAssignmentCountdowns()
  ]);
});

function taskQueueSignature(task = {}) {
  return [
    String(task.status || ""),
    String(task.assignedToUid || ""),
    supervisionTimestampToMillis(task.dispatchedAt),
    supervisionTimestampToMillis(task.queueStartAt),
    supervisionTimestampToMillis(task.deadlineAt),
    Number(task.deadlineMinutes || 0),
    Number(task.rowIndex || 0)
  ].join("|");
}

async function reconcileEmployeeTaskQueue(employeeUid, releasedTask = null, eventTime = null) {
  if (!employeeUid) return;
  const snapshot = await db.collection("tasks").where("assignedToUid", "==", employeeUid).get();
  if (snapshot.empty) return;
  const refs = snapshot.docs.map((item) => item.ref);
  await db.runTransaction(async (transaction) => {
    const current = await transaction.getAll(...refs);
    const tasks = current.filter((item) => item.exists)
      .map((item) => ({ id: item.id, ...item.data() }))
      .filter((task) => task.assignedToUid === employeeUid);
    const nowMs = releasedTask && eventTime ? Date.parse(eventTime) || Date.now() : Date.now();
    const updates = planTaskQueue(tasks, nowMs, releasedTask);
    updates.forEach(({ id, start, end }) => {
      transaction.update(db.doc(`tasks/${id}`), {
        queueStartAt: Timestamp.fromMillis(start),
        deadlineAt: Timestamp.fromMillis(end)
      });
    });
  });
}

exports.reconcileTaskQueueOnChange = onDocumentWritten({
  document: "tasks/{taskId}",
  region: REGION,
  timeoutSeconds: 120,
  memory: "256MiB",
  maxInstances: 10
}, async (event) => {
  const before = { id: event.params.taskId, ...(event.data?.before?.data() || {}) };
  const after = { id: event.params.taskId, ...(event.data?.after?.data() || {}) };
  if (after.manuallyCreatedCompletedLunch === true || before.manuallyCreatedCompletedLunch === true) return;
  if (taskQueueSignature(before) === taskQueueSignature(after)) return;
  const beforeUid = String(before.assignedToUid || "");
  const afterUid = String(after.assignedToUid || "");
  const released = blocksQueue(before) && (!blocksQueue(after) || beforeUid !== afterUid);
  await Promise.all([...new Set([beforeUid, afterUid].filter(Boolean))].map((uid) =>
    reconcileEmployeeTaskQueue(uid, released && uid === beforeUid ? before : null, event.time)
  ));
});

exports.monitorWorkSupervisionOnWorkOrderChange = onDocumentWritten({
  document: "workOrders/{workOrderId}",
  region: REGION,
  timeoutSeconds: 120,
  memory: "256MiB",
  maxInstances: 5
}, async (event) => {
  if (event.data?.after?.data()?.manuallyCreatedCompletedLunch === true
    || event.data?.before?.data()?.manuallyCreatedCompletedLunch === true) return;
  const beforeStatus = String(event.data?.before?.data()?.status || "");
  const afterStatus = String(event.data?.after?.data()?.status || "");
  if (beforeStatus === afterStatus) return;
  await evaluateWorkSupervision({ source: "work_order_change" });
});

exports.monitorWorkSupervisionOnUserChange = onDocumentWritten({
  document: "users/{userId}",
  region: REGION,
  timeoutSeconds: 120,
  memory: "256MiB",
  maxInstances: 5
}, async (event) => {
  const before = event.data?.before?.data() || {};
  const after = event.data?.after?.data() || {};
  const beforeSignature = `${String(before.role || "")}|${String(before.employmentStatus || "working")}|${String(before.employeeGroupId || "")}`;
  const afterSignature = `${String(after.role || "")}|${String(after.employmentStatus || "working")}|${String(after.employeeGroupId || "")}`;
  if (beforeSignature === afterSignature) return;
  await Promise.all([
    evaluateWorkSupervision({ source: "user_change" }),
    startWaitingScheduledAssignmentCountdowns()
  ]);
});

function hotelTaskActualSeconds(task = {}) {
  if (task.status !== "completed" || task.isHotel !== true) return 0;

  const storedSeconds = Number(task.hotelActualSeconds || 0);
  if (
    Number.isFinite(storedSeconds)
    && (storedSeconds > 0 || task.hotelActualSecondsManuallyEdited === true)
  ) {
    return Math.max(0, Math.round(storedSeconds));
  }

  // Hotel chốt thời gian tại lúc nhân viên bấm “Hoàn thành”, không cộng thêm
  // thời gian chờ Admin duyệt vào thời gian thực tế của Phiếu.
  const completedAt = firestoreTimestampOrNull(task.submittedAt)
    || firestoreTimestampOrNull(task.approvedAt);
  const startedAt = firestoreTimestampOrNull(task.queueStartAt)
    || firestoreTimestampOrNull(task.dispatchedAt)
    || firestoreTimestampOrNull(task.createdAt);
  const accumulatedWorkedMs = Math.max(0, Number(task.accumulatedWorkedMs || 0));

  if (completedAt && startedAt) {
    const activeMs = Math.max(0, completedAt.toMillis() - startedAt.toMillis());
    return Math.max(0, Math.ceil((accumulatedWorkedMs + activeMs) / 1000));
  }

  return Math.max(0, Math.round(Number(task.actualMinutes || 0) * 60));
}

function hotelTaskEndedSeconds(task = {}) {
  if (task.isHotel !== true || !["submitted", "completed"].includes(String(task.status || ""))) return 0;
  if (task.status === "completed") return hotelTaskActualSeconds(task);

  const completedAt = firestoreTimestampOrNull(task.submittedAt);
  const startedAt = firestoreTimestampOrNull(task.queueStartAt)
    || firestoreTimestampOrNull(task.dispatchedAt)
    || firestoreTimestampOrNull(task.createdAt);
  const accumulatedWorkedMs = Math.max(0, Number(task.accumulatedWorkedMs || 0));
  if (!completedAt || !startedAt) return 0;

  const activeMs = Math.max(0, completedAt.toMillis() - startedAt.toMillis());
  return Math.max(0, Math.ceil((accumulatedWorkedMs + activeMs) / 1000));
}

function shipTaskActualSeconds(task = {}) {
  if (task.status !== "completed" || task.isShip !== true) return 0;

  const storedSeconds = Number(task.shipActualSeconds);
  if (Object.prototype.hasOwnProperty.call(task, "shipActualSeconds") && Number.isFinite(storedSeconds)) {
    return Math.max(0, Math.round(storedSeconds));
  }

  // Chốt thời gian Ship tại lúc nhân viên bấm “Hoàn thành”, không cộng thời gian
  // chờ Admin duyệt. Trường hợp Admin chủ động kết thúc thì submittedAt cũng được
  // ghi cùng thời điểm kết thúc nên vẫn dùng chung công thức này.
  const completedAt = firestoreTimestampOrNull(task.submittedAt)
    || firestoreTimestampOrNull(task.approvedAt);
  const startedAt = firestoreTimestampOrNull(task.queueStartAt)
    || firestoreTimestampOrNull(task.dispatchedAt)
    || firestoreTimestampOrNull(task.createdAt);
  const accumulatedWorkedMs = Math.max(0, Number(task.accumulatedWorkedMs || 0));

  if (completedAt && startedAt) {
    const activeMs = Math.max(0, completedAt.toMillis() - startedAt.toMillis());
    return Math.max(0, Math.ceil((accumulatedWorkedMs + activeMs) / 1000));
  }

  return Math.max(0, Math.round(Number(task.actualMinutes || 0) * 60));
}

function hotelPhotoIsInvalid(photo = {}) {
  const validationStatus = String(photo.validationStatus || photo.validity || "").trim().toLowerCase();
  const capturedBeforeAssignment = photo.capturedBeforeAssignment === true
    || photo.takenBeforeDispatch === true
    || String(photo.capturedBeforeAssignment || "").trim().toLowerCase() === "true"
    || String(photo.takenBeforeDispatch || "").trim().toLowerCase() === "true";
  return capturedBeforeAssignment
    || photo.invalid === true
    || photo.isInvalid === true
    || validationStatus === "invalid";
}

function hotelTaskValidPhotoCount(task = {}) {
  const photos = Array.isArray(task.photos) ? task.photos : [];
  return photos.filter((photo) => photo?.url && !hotelPhotoIsInvalid(photo)).length;
}

async function reconcileHotelDailyPhotoRequirement(dateKeyInput, { updatePhotoCountOnly = false } = {}) {
  const dateKey = String(dateKeyInput || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;

  const budgetRef = db.doc(`hotelDailyBudgets/${dateKey}`);
  const autoWorkOrderId = `hotelPhotoMissingLunch_${dateKey}`;
  const autoTaskId = `hotelPhotoMissingLunch_${dateKey}`;
  const autoWorkOrderRef = db.doc(`workOrders/${autoWorkOrderId}`);
  const autoTaskRef = db.doc(`tasks/${autoTaskId}`);
  const employeeNotificationRef = db.doc(`notifications/hotelPhotoMissingLunchEmployee_${dateKey}`);
  const adminNotificationRef = db.doc(`notifications/hotelPhotoMissingLunchAdmin_${dateKey}`);
  const [tasksSnapshot, budgetSnapshot, autoWorkOrderSnapshot, autoTaskSnapshot] = await Promise.all([
    db.collection("tasks").where("taskDate", "==", dateKey).get(),
    budgetRef.get(),
    autoWorkOrderRef.get(),
    autoTaskRef.get()
  ]);
  if (!budgetSnapshot.exists) return;

  const hotelTasks = tasksSnapshot.docs
    .map((snapshot) => ({ id: snapshot.id, ...snapshot.data() }))
    .filter((task) => task.isHotel === true);
  const petCount = Math.max(0, Math.trunc(Number(
    budgetSnapshot.data()?.petCount || hotelTasks[0]?.hotelPetCount || 0
  )));
  const totalRequiredPhotoCount = Math.max(0, Math.trunc(Number(
    budgetSnapshot.data()?.totalRequiredPhotoCount ?? (petCount + 10)
  )));
  const uploadedPhotoCount = hotelTasks.reduce(
    (sum, task) => sum + hotelTaskValidPhotoCount(task),
    0
  );
  if (updatePhotoCountOnly) {
    // Admin xóa ảnh khỏi thư viện là thao tác dọn dữ liệu, không phải một lần
    // nhân viên hoàn thành Hotel mới. Chỉ đồng bộ số ảnh, không tạo/xóa Phiếu nghỉ bù.
    await budgetRef.set({
      uploadedPhotoCount,
      hotelPhotoUpdatedAt: Timestamp.now(),
      updatedAt: Timestamp.now()
    }, { merge: true });
    return;
  }
  const endedHotelTasks = hotelTasks
    .map((task) => ({ ...task, endedSeconds: hotelTaskEndedSeconds(task) }))
    .filter((task) => task.endedSeconds > 0);
  const qualifyingTasks = endedHotelTasks.filter((task) => (
    task.endedSeconds >= Math.max(0, Math.round(Number(task.deadlineMinutes || 0) * 60))
  ));
  const totalActualSeconds = endedHotelTasks.reduce((sum, task) => sum + task.endedSeconds, 0);
  const shouldCreateLunch = totalRequiredPhotoCount > 0
    && uploadedPhotoCount < totalRequiredPhotoCount
    && qualifyingTasks.length > 0
    && totalActualSeconds > 0;
  const now = Timestamp.now();
  const batch = db.batch();

  batch.set(budgetRef, {
    totalRequiredPhotoCount,
    uploadedPhotoCount,
    hotelPhotoUpdatedAt: now,
    updatedAt: now
  }, { merge: true });

  if (!shouldCreateLunch) {
    if (autoTaskSnapshot.exists) batch.delete(autoTaskRef);
    if (autoWorkOrderSnapshot.exists) batch.delete(autoWorkOrderRef);
    batch.delete(employeeNotificationRef);
    batch.delete(adminNotificationRef);
    await batch.commit();
    return;
  }

  const sourceTask = qualifyingTasks
    .slice()
    .sort((left, right) => {
      const rightMs = firestoreTimestampOrNull(right.approvedAt)?.toMillis()
        || firestoreTimestampOrNull(right.submittedAt)?.toMillis()
        || 0;
      const leftMs = firestoreTimestampOrNull(left.approvedAt)?.toMillis()
        || firestoreTimestampOrNull(left.submittedAt)?.toMillis()
        || 0;
      return rightMs - leftMs;
    })[0];
  const employeeUid = String(sourceTask.assignedToUid || "");
  if (!employeeUid) {
    await batch.commit();
    return;
  }

  const employeeName = String(sourceTask.assignedToName || "Nhân viên");
  const assignedByUid = String(sourceTask.assignedByUid || "system");
  const lunchMinutes = totalActualSeconds / 60;
  const missingPhotoCount = Math.max(0, totalRequiredPhotoCount - uploadedPhotoCount);
  const workOrderName = `Nghỉ trưa do Hotel thiếu ảnh - ${dateKey}`.slice(0, 180);
  const description = `Tự động tạo và hoàn thành vì tổng ảnh Hotel ngày ${dateKey} còn thiếu ${missingPhotoCount} hình sau khi thời gian thực tế đã đạt hoặc vượt thời gian quy định. Thời gian nghỉ bằng tổng thời gian thực tế của các Phiếu Hotel: ${formatHotelSeconds(totalActualSeconds)}.`;

  batch.set(autoWorkOrderRef, {
    id: autoWorkOrderId,
    name: workOrderName,
    createdByUid: assignedByUid,
    createdByName: "Hệ thống Hotel",
    createdAt: autoWorkOrderSnapshot.data()?.createdAt || now,
    updatedAt: now,
    taskCount: 1,
    status: "dispatched",
    autoCreatedByHotelMissingPhotos: true,
    sourceHotelDate: dateKey
  }, { merge: false });
  batch.set(autoTaskRef, {
    id: autoTaskId,
    title: "Phiếu nghỉ trưa",
    description,
    taskDate: dateKey,
    assignedToUid: employeeUid,
    assignedToName: employeeName,
    assignedByUid,
    assignedByName: "Hệ thống Hotel",
    workOrderId: autoWorkOrderId,
    workOrderName,
    workOrderTaskCount: 1,
    rowIndex: 0,
    createdAt: autoTaskSnapshot.data()?.createdAt || now,
    deadlineMinutes: lunchMinutes,
    isLunchBreak: true,
    isHotel: false,
    isShip: false,
    hotelPetCount: 0,
    hotelAllowedMinutes: 0,
    deadlineAt: now,
    dispatchedAt: now,
    queueStartAt: now,
    pauseStartedAt: null,
    remainingMsAtPause: null,
    accumulatedWorkedMs: totalActualSeconds * 1000,
    submittedAt: now,
    approvedAt: now,
    status: "completed",
    actualMinutes: lunchMinutes,
    resultType: "on_time",
    differenceMinutes: 0,
    differencePercent: 0,
    autoCreatedByHotelMissingPhotos: true,
    sourceHotelDate: dateKey,
    hotelMissingPhotoCount: missingPhotoCount,
    hotelRequiredPhotoCount: totalRequiredPhotoCount,
    hotelUploadedPhotoCount: uploadedPhotoCount,
    workPhotos: [],
    workPhotoCount: 0,
    lastWorkPhotoUploadedAt: null,
    photoRequired: false,
    requiredPhotoCount: 0,
    photos: [],
    photoCount: 0,
    lastPhotoUploadedAt: null,
    ...preservedManualLunchActualTime(autoTaskSnapshot, lunchMinutes)
  }, { merge: false });
  batch.set(employeeNotificationRef, {
    id: employeeNotificationRef.id,
    recipientUid: employeeUid,
    type: "hotel_photo_missing_lunch_created",
    title: "Đã cộng Phiếu nghỉ trưa do Hotel thiếu ảnh",
    message: `Hotel ngày ${dateKey} còn thiếu ${missingPhotoCount}/${totalRequiredPhotoCount} hình. Hệ thống đã tạo Phiếu nghỉ trưa ${formatHotelSeconds(totalActualSeconds)}.`,
    taskId: autoTaskId,
    taskTitle: "Phiếu nghỉ trưa",
    actorUid: "system",
    actorName: "Hệ thống Hotel",
    createdAt: now,
    readAt: null
  }, { merge: false });

  if (assignedByUid && assignedByUid !== "system") {
    batch.set(adminNotificationRef, {
      id: adminNotificationRef.id,
      recipientUid: assignedByUid,
      type: "hotel_photo_missing_lunch_created_admin",
      title: "Đã tạo Phiếu nghỉ trưa do Hotel thiếu ảnh",
      message: `Hotel ngày ${dateKey} còn thiếu ${missingPhotoCount}/${totalRequiredPhotoCount} hình. Đã tạo Phiếu nghỉ trưa ${formatHotelSeconds(totalActualSeconds)} cho ${employeeName}.`,
      taskId: autoTaskId,
      taskTitle: "Phiếu nghỉ trưa",
      actorUid: "system",
      actorName: "Hệ thống Hotel",
      createdAt: now,
      readAt: null
    }, { merge: false });
  } else {
    batch.delete(adminNotificationRef);
  }

  await batch.commit();
}

function formatHotelSeconds(totalSecondsInput) {
  const totalSeconds = Math.max(0, Math.round(Number(totalSecondsInput || 0)));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [];
  if (hours) parts.push(`${hours} giờ`);
  if (minutes) parts.push(`${minutes} phút`);
  if (seconds) parts.push(`${seconds} giây`);
  return parts.join(" ") || "0 phút";
}

async function cleanupHotelDailyDataIfNoTasks(dateKeyInput) {
  const dateKey = String(dateKeyInput || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return { deleted: false, reason: "invalid_date" };
  }

  const sameDayTasksSnapshot = await db.collection("tasks")
    .where("taskDate", "==", dateKey)
    .get();
  const hasHotelTask = sameDayTasksSnapshot.docs.some((snapshot) => (
    snapshot.data()?.isHotel === true
  ));

  if (hasHotelTask) {
    return { deleted: false, reason: "hotel_tasks_remain" };
  }

  const contributionSnapshot = await db.collection("hotelBudgetContributions")
    .where("date", "==", dateKey)
    .get();
  const refsToDelete = [
    db.doc(`hotelDailyBudgets/${dateKey}`),
    db.doc(`hotelDailyReports/${dateKey}`),
    db.doc(`tasks/hotelPhotoMissingLunch_${dateKey}`),
    db.doc(`workOrders/hotelPhotoMissingLunch_${dateKey}`),
    db.doc(`notifications/hotelPhotoMissingLunchEmployee_${dateKey}`),
    db.doc(`notifications/hotelPhotoMissingLunchAdmin_${dateKey}`),
    ...contributionSnapshot.docs.map((snapshot) => snapshot.ref)
  ];

  for (let start = 0; start < refsToDelete.length; start += 400) {
    const batch = db.batch();
    refsToDelete.slice(start, start + 400).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }

  return {
    deleted: true,
    dateKey,
    deletedContributionCount: contributionSnapshot.size
  };
}

exports.cleanupOrphanHotelDailyBudget = onCall({
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 10
}, async (request) => {
  const uid = assertAuthenticated(request);
  await assertAdmin(uid);

  const dateKey = String(request.data?.dateKey || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    throw new HttpsError("invalid-argument", "Ngày Hotel không hợp lệ.");
  }

  return cleanupHotelDailyDataIfNoTasks(dateKey);
});

exports.extendHotelTaskTime = onCall({
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 10
}, async (request) => {
  const uid = assertAuthenticated(request);
  const adminProfile = await assertAdmin(uid);
  const taskId = String(request.data?.taskId || "").trim();
  const minutes = Number(request.data?.minutes);
  const reason = String(request.data?.reason || "").trim().slice(0, 300);

  if (!taskId || taskId.length > 256) {
    throw new HttpsError("invalid-argument", "Phiếu Hotel không hợp lệ.");
  }
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
    throw new HttpsError("invalid-argument", "Số phút thêm phải là số nguyên từ 1 đến 1440.");
  }
  if (!reason) {
    throw new HttpsError("invalid-argument", "Vui lòng nhập mục đích thêm giờ.");
  }

  const taskRef = db.doc(`tasks/${taskId}`);
  const settingsRef = db.doc("appSettings/workOrderControls");
  let result = null;

  await db.runTransaction(async (transaction) => {
    const [settingsSnapshot, taskSnapshot] = await Promise.all([
      transaction.get(settingsRef),
      transaction.get(taskRef)
    ]);
    const settings = settingsSnapshot.data() || {};
    const task = taskSnapshot.data() || {};

    if (settings.allowAdminHotelTimeEditing !== true) {
      throw new HttpsError("failed-precondition", "Quyền chỉnh/thêm giờ Phiếu Hotel đang tắt.");
    }
    if (!taskSnapshot.exists || task.isHotel !== true) {
      throw new HttpsError("not-found", "Không tìm thấy Phiếu Hotel.");
    }
    if (!["doing", "hotel", "redo", "overdue"].includes(String(task.status || ""))) {
      throw new HttpsError("failed-precondition", "Chỉ có thể thêm giờ cho Phiếu Hotel đang làm.");
    }

    const deadlineAt = firestoreTimestampOrNull(task.deadlineAt);
    const isOverdue = task.status === "overdue"
      || Boolean(deadlineAt && deadlineAt.toMillis() <= Date.now());
    if (isOverdue && settings.allowOverdueTimeExtension !== true) {
      throw new HttpsError("failed-precondition", "Quá hạn thời gian không thể thêm giờ.");
    }

    const configuredMaxMinutes = Number(settings.maxExtendMinutes || 0);
    const usedExtensionMinutes = Math.max(0, Number(task.timeExtensionTotalMinutes || 0));
    if (configuredMaxMinutes > 0 && usedExtensionMinutes + minutes > configuredMaxMinutes) {
      throw new HttpsError(
        "failed-precondition",
        `Cài đặt chỉ cho phép thêm tối đa ${configuredMaxMinutes} phút cho mỗi công việc.`
      );
    }

    const dateKey = String(task.taskDate || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      throw new HttpsError("failed-precondition", "Ngày của Phiếu Hotel không hợp lệ.");
    }
    const budgetRef = db.doc(`hotelDailyBudgets/${dateKey}`);
    const budgetSnapshot = await transaction.get(budgetRef);
    if (!budgetSnapshot.exists) {
      throw new HttpsError("failed-precondition", "Không tìm thấy hạn mức Hotel của ngày này.");
    }

    const now = Timestamp.now();
    const oldDeadlineMinutes = Math.max(0, Number(task.deadlineMinutes || 0));
    const newDeadlineMinutes = oldDeadlineMinutes + minutes;
    const oldDeadlineMillis = deadlineAt?.toMillis() || now.toMillis();
    const newDeadlineAt = Timestamp.fromMillis(oldDeadlineMillis + (minutes * 60 * 1000));
    const oldExtensions = Array.isArray(task.timeExtensions) ? task.timeExtensions.slice(-199) : [];
    const extensionRecord = {
      minutes,
      reason,
      addedByUid: uid,
      addedByName: String(adminProfile?.name || request.auth.token?.email || "Admin").slice(0, 120),
      addedAt: now
    };
    const currentTotalAllowedSeconds = Math.max(0, Math.round(Number(
      budgetSnapshot.data()?.totalAllowedSeconds || 0
    )));
    const addedSeconds = minutes * 60;
    const newStatus = task.status === "overdue" && newDeadlineAt.toMillis() > now.toMillis()
      ? "hotel"
      : task.status;

    transaction.update(taskRef, {
      deadlineMinutes: newDeadlineMinutes,
      hotelAllowedMinutes: Math.max(
        Math.max(0, Number(task.hotelAllowedMinutes || 0)),
        currentTotalAllowedSeconds / 60
      ) + minutes,
      deadlineAt: newDeadlineAt,
      status: newStatus,
      timeExtensionCount: Math.max(0, Math.trunc(Number(task.timeExtensionCount || oldExtensions.length))) + 1,
      timeExtensionTotalMinutes: usedExtensionMinutes + minutes,
      timeExtensions: [...oldExtensions, extensionRecord],
      lastTimeExtendedAt: now,
      lastTimeExtendedByUid: uid,
      lastTimeExtendedByName: extensionRecord.addedByName
    });
    transaction.set(budgetRef, {
      totalAllowedSeconds: currentTotalAllowedSeconds + addedSeconds,
      adminAddedSeconds: Math.max(0, Math.round(Number(budgetSnapshot.data()?.adminAddedSeconds || 0))) + addedSeconds,
      lastTimeExtendedAt: now,
      lastTimeExtendedByUid: uid,
      lastTimeExtendedByName: extensionRecord.addedByName,
      updatedAt: now
    }, { merge: true });

    result = {
      taskId,
      title: String(task.title || "Làm hotel"),
      assignedToUid: String(task.assignedToUid || ""),
      newDeadlineMinutes,
      newTotalAllowedSeconds: currentTotalAllowedSeconds + addedSeconds,
      status: newStatus
    };
  });

  return { updated: true, task: result };
});

exports.editCompletedHotelActualTime = onCall({
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 10
}, async (request) => {
  const uid = assertAuthenticated(request);
  const adminProfile = await assertAdmin(uid);
  const taskId = String(request.data?.taskId || "").trim();
  const actualSeconds = Number(request.data?.actualSeconds);

  if (!taskId || taskId.length > 256) {
    throw new HttpsError("invalid-argument", "Phiếu Hotel không hợp lệ.");
  }
  if (!Number.isInteger(actualSeconds) || actualSeconds < 0 || actualSeconds > 168 * 3600) {
    throw new HttpsError("invalid-argument", "Thời gian thực tế phải từ 0 đến 168 giờ.");
  }

  const taskRef = db.doc(`tasks/${taskId}`);
  const settingsRef = db.doc("appSettings/workOrderControls");
  let result = null;

  await db.runTransaction(async (transaction) => {
    const [settingsSnapshot, taskSnapshot] = await Promise.all([
      transaction.get(settingsRef),
      transaction.get(taskRef)
    ]);
    const settings = settingsSnapshot.data() || {};
    const task = taskSnapshot.data() || {};

    if (settings.allowAdminHotelTimeEditing !== true) {
      throw new HttpsError("failed-precondition", "Quyền chỉnh thời gian Phiếu Hotel đang tắt.");
    }
    if (!taskSnapshot.exists || task.isHotel !== true || task.status !== "completed") {
      throw new HttpsError("failed-precondition", "Chỉ sửa được Phiếu Hotel đã hoàn thành.");
    }

    const dateKey = String(task.taskDate || "").trim();
    const budgetRef = db.doc(`hotelDailyBudgets/${dateKey}`);
    const contributionRef = db.doc(`hotelBudgetContributions/${taskId}`);
    const [budgetSnapshot, contributionSnapshot] = await Promise.all([
      transaction.get(budgetRef),
      transaction.get(contributionRef)
    ]);
    if (!budgetSnapshot.exists) {
      throw new HttpsError("failed-precondition", "Không tìm thấy hạn mức Hotel của ngày này.");
    }

    const oldActualSeconds = hotelTaskActualSeconds(task);
    const recordedContributionSeconds = contributionSnapshot.exists
      ? Math.max(0, Math.round(Number(contributionSnapshot.data()?.seconds || 0)))
      : oldActualSeconds;
    const currentConsumedSeconds = Math.max(0, Math.round(Number(
      budgetSnapshot.data()?.consumedSeconds || 0
    )));
    const deadlineSeconds = Math.max(0, Math.round(Number(task.deadlineMinutes || 0) * 60));
    const overtimeSeconds = Math.max(0, actualSeconds - deadlineSeconds);
    const differenceSeconds = Math.abs(actualSeconds - deadlineSeconds);
    const resultType = actualSeconds > deadlineSeconds ? "slower" : "on_time";
    const now = Timestamp.now();
    const editedByName = String(adminProfile?.name || request.auth.token?.email || "Admin").slice(0, 120);
    const oldHistory = Array.isArray(task.actualMinutesEditHistory)
      ? task.actualMinutesEditHistory.slice(-199)
      : [];
    const historyRecord = {
      editedAt: now,
      editedByUid: uid,
      editedByName,
      fromMinutes: oldActualSeconds / 60,
      toMinutes: actualSeconds / 60,
      fromSeconds: oldActualSeconds,
      toSeconds: actualSeconds,
      resultType,
      differenceMinutes: differenceSeconds / 60,
      differencePercent: deadlineSeconds > 0
        ? Number(((differenceSeconds / deadlineSeconds) * 100).toFixed(2))
        : 0
    };
    const taskUpdate = {
      actualMinutes: actualSeconds / 60,
      hotelActualSeconds: actualSeconds,
      hotelActualSecondsManuallyEdited: true,
      hotelOvertimeSeconds: overtimeSeconds,
      resultType,
      differenceMinutes: differenceSeconds / 60,
      differencePercent: historyRecord.differencePercent,
      actualMinutesManuallyEdited: true,
      actualMinutesEditedAt: now,
      actualMinutesEditedByUid: uid,
      actualMinutesEditedByName: editedByName,
      actualMinutesEditCount: Math.max(0, Math.trunc(Number(task.actualMinutesEditCount || 0))) + 1,
      actualMinutesEditHistory: [...oldHistory, historyRecord]
    };
    if (!Number.isFinite(Number(task.actualMinutesOriginal))) {
      taskUpdate.actualMinutesOriginal = oldActualSeconds / 60;
    }
    if (!Number.isFinite(Number(task.hotelActualSecondsOriginal))) {
      taskUpdate.hotelActualSecondsOriginal = oldActualSeconds;
    }

    transaction.update(taskRef, taskUpdate);
    transaction.set(budgetRef, {
      consumedSeconds: Math.max(0, currentConsumedSeconds + actualSeconds - recordedContributionSeconds),
      updatedAt: now
    }, { merge: true });
    transaction.set(contributionRef, {
      taskId,
      date: dateKey,
      seconds: actualSeconds,
      updatedAt: now
    }, { merge: false });

    result = {
      taskId,
      actualSeconds,
      overtimeSeconds,
      deadlineSeconds
    };
  });

  return { updated: true, task: result };
});

exports.editCompletedLunchActualTime = onCall({
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 10
}, async (request) => {
  const uid = assertAuthenticated(request);
  const adminProfile = await assertAdmin(uid);
  const taskId = String(request.data?.taskId || "").trim();
  const actualSeconds = request.data?.actualSeconds;
  if (!taskId || taskId.length > 256) {
    throw new HttpsError("invalid-argument", "Phiếu nghỉ trưa không hợp lệ.");
  }
  if (typeof actualSeconds !== "number" || !Number.isInteger(actualSeconds)
    || actualSeconds < 0 || actualSeconds > 168 * 3600) {
    throw new HttpsError("invalid-argument", "Thời gian thực tế phải từ 0 đến 168 giờ.");
  }

  const taskRef = db.doc(`tasks/${taskId}`);
  const settingsRef = db.doc("appSettings/workOrderControls");
  let result = null;
  await db.runTransaction(async (transaction) => {
    const [settingsSnapshot, taskSnapshot] = await Promise.all([
      transaction.get(settingsRef),
      transaction.get(taskRef)
    ]);
    const settings = settingsSnapshot.data() || {};
    const task = taskSnapshot.data() || {};
    if (settings.allowEditCompletedTaskActualTime !== true) {
      throw new HttpsError("failed-precondition", "Chế độ sửa Phiếu công việc đã hoàn thành đang tắt.");
    }
    if (!taskSnapshot.exists || task.isLunchBreak !== true || task.status !== "completed") {
      throw new HttpsError("failed-precondition", "Chỉ sửa được Phiếu nghỉ trưa đã hoàn thành.");
    }

    const oldActualMinutes = Number.isFinite(Number(task.actualMinutes))
      ? Math.max(0, Number(task.actualMinutes))
      : 0;
    const deadlineSeconds = Math.max(0, Math.round(Number(task.deadlineMinutes || 0) * 60));
    const differenceSeconds = Math.abs(actualSeconds - deadlineSeconds);
    const resultType = actualSeconds < deadlineSeconds ? "faster"
      : actualSeconds > deadlineSeconds ? "slower" : "on_time";
    const differencePercent = deadlineSeconds > 0
      ? Number(((differenceSeconds / deadlineSeconds) * 100).toFixed(2)) : 0;
    const now = Timestamp.now();
    const editedByName = String(adminProfile?.name || request.auth.token?.email || "Admin").slice(0, 120);
    const oldHistory = Array.isArray(task.actualMinutesEditHistory)
      ? task.actualMinutesEditHistory.slice(-199) : [];
    const historyRecord = {
      editedAt: now,
      editedByUid: uid,
      editedByName,
      fromMinutes: oldActualMinutes,
      toMinutes: actualSeconds / 60,
      fromSeconds: Math.round(oldActualMinutes * 60),
      toSeconds: actualSeconds,
      resultType,
      differenceMinutes: differenceSeconds / 60,
      differencePercent
    };
    const taskUpdate = {
      actualMinutes: actualSeconds / 60,
      resultType,
      differenceMinutes: differenceSeconds / 60,
      differencePercent,
      actualMinutesManuallyEdited: true,
      actualMinutesEditedAt: now,
      actualMinutesEditedByUid: uid,
      actualMinutesEditedByName: editedByName,
      actualMinutesEditCount: Math.max(0, Math.trunc(Number(task.actualMinutesEditCount || 0))) + 1,
      actualMinutesEditHistory: [...oldHistory, historyRecord]
    };
    if (!Number.isFinite(Number(task.actualMinutesOriginal))) {
      taskUpdate.actualMinutesOriginal = oldActualMinutes;
    }
    transaction.update(taskRef, taskUpdate);
    result = { taskId, actualSeconds };
  });
  return { updated: true, task: result };
});

function preservedManualLunchActualTime(snapshot, deadlineMinutes) {
  const task = snapshot.data() || {};
  if (!snapshot.exists || task.actualMinutesManuallyEdited !== true) return {};
  const actualSeconds = Math.max(0, Math.round(Number(task.actualMinutes || 0) * 60));
  const deadlineSeconds = Math.max(0, Math.round(Number(deadlineMinutes || 0) * 60));
  const differenceSeconds = Math.abs(actualSeconds - deadlineSeconds);
  return {
    actualMinutes: task.actualMinutes,
    resultType: actualSeconds < deadlineSeconds ? "faster"
      : actualSeconds > deadlineSeconds ? "slower" : "on_time",
    differenceMinutes: differenceSeconds / 60,
    differencePercent: deadlineSeconds > 0
      ? Number(((differenceSeconds / deadlineSeconds) * 100).toFixed(2)) : 0,
    actualMinutesManuallyEdited: true,
    actualMinutesOriginal: task.actualMinutesOriginal,
    actualMinutesEditedAt: task.actualMinutesEditedAt,
    actualMinutesEditedByUid: task.actualMinutesEditedByUid,
    actualMinutesEditedByName: task.actualMinutesEditedByName,
    actualMinutesEditCount: task.actualMinutesEditCount,
    actualMinutesEditHistory: task.actualMinutesEditHistory
  };
}

exports.deleteGalleryPhotos = onCall({
  region: REGION,
  timeoutSeconds: 300,
  memory: "256MiB",
  maxInstances: 10
}, async (request) => {
  const uid = assertAuthenticated(request);
  await assertAdmin(uid);
  const rawItems = request.data?.items;
  if (!Array.isArray(rawItems) || !rawItems.length || rawItems.length > 40) {
    throw new HttpsError("invalid-argument", "Mỗi lượt xóa phải có từ 1 đến 40 ảnh.");
  }

  const groups = new Map();
  const seen = new Set();
  for (const raw of rawItems) {
    const taskId = String(raw?.taskId || "").trim();
    const kind = String(raw?.kind || "");
    const photoKey = String(raw?.photoKey || "");
    if (!taskId || taskId.length > 256 || taskId.includes("/")
      || !["report", "work"].includes(kind)
      || !photoKey || photoKey.length > 2000) {
      throw new HttpsError("invalid-argument", "Thông tin ảnh cần xóa không hợp lệ.");
    }
    const key = JSON.stringify([taskId, kind, photoKey]);
    if (seen.has(key)) continue;
    seen.add(key);
    const groupKey = JSON.stringify([taskId, kind]);
    if (!groups.has(groupKey)) groups.set(groupKey, { taskId, kind, entries: [] });
    groups.get(groupKey).entries.push({ taskId, kind, photoKey, key });
  }

  const bucket = getAdminStorage().bucket();
  const deletedKeys = [];
  const missingKeys = [];
  const failedKeys = [];
  const targetsByPath = new Map();
  for (const group of groups.values()) {
    const snapshot = await db.doc(`tasks/${group.taskId}`).get();
    if (!snapshot.exists) {
      missingKeys.push(...group.entries.map((item) => item.key));
      continue;
    }
    const field = group.kind === "report" ? "photos" : "workPhotos";
    const photos = Array.isArray(snapshot.data()?.[field]) ? snapshot.data()[field] : [];
    for (const entry of group.entries) {
      const photo = photos.find((item) => galleryPhotoKey(item, bucket.name) === entry.photoKey);
      if (!photo) {
        missingKeys.push(entry.key);
        continue;
      }
      const path = storagePathFromGalleryPhoto(photo, bucket.name);
      if (!isAllowedGalleryPhotoPath(path, group.taskId, group.kind)) {
        failedKeys.push(entry.key);
        continue;
      }
      if (!targetsByPath.has(path)) targetsByPath.set(path, { kind: group.kind, anchorTaskId: group.taskId, keys: [] });
      targetsByPath.get(path).keys.push(entry.key);
    }
  }

  if (targetsByPath.size) {
    // Ảnh CV trong lịch lặp lại có thể dùng chung một tệp cho nhiều Phiếu.
    // Dọn mọi tham chiếu cùng tệp, kể cả hàng mẫu của lịch, để Phiếu sau không tạo lại ảnh đã xóa.
    const [taskSnapshot, scheduleSnapshot] = await Promise.all([
      db.collection("tasks").get(),
      [...targetsByPath.values()].some((target) => target.kind === "work")
        ? db.collection("scheduledWorkOrders").get()
        : Promise.resolve(null)
    ]);
    for (const [path, target] of targetsByPath) {
      try {
        if (target.kind === "work" && scheduleSnapshot) {
          for (const schedule of scheduleSnapshot.docs) {
            const rows = Array.isArray(schedule.data()?.rows) ? schedule.data().rows : [];
            if (!rows.some((row) => (Array.isArray(row.workPhotos) ? row.workPhotos : [])
              .some((photo) => storagePathFromGalleryPhoto(photo, bucket.name) === path))) continue;
            await db.runTransaction(async (transaction) => {
              const fresh = await transaction.get(schedule.ref);
              if (!fresh.exists) return;
              const currentRows = Array.isArray(fresh.data()?.rows) ? fresh.data().rows : [];
              const nextRows = currentRows.map((row) => ({
                ...row,
                workPhotos: (Array.isArray(row.workPhotos) ? row.workPhotos : [])
                  .filter((photo) => storagePathFromGalleryPhoto(photo, bucket.name) !== path)
              }));
              if (!currentRows.some((row, index) =>
                (Array.isArray(row.workPhotos) ? row.workPhotos.length : 0) !== nextRows[index].workPhotos.length
              )) return;
              transaction.update(schedule.ref, { rows: nextRows, updatedAt: Timestamp.now() });
            });
          }
        }

        await bucket.file(path).delete({ ignoreNotFound: true });
        const field = target.kind === "report" ? "photos" : "workPhotos";
        const references = taskSnapshot.docs.filter((task) =>
          (Array.isArray(task.data()?.[field]) ? task.data()[field] : [])
            .some((photo) => storagePathFromGalleryPhoto(photo, bucket.name) === path)
        );
        // Giữ Phiếu mà Admin chọn đến cuối. Nếu một cập nhật khác lỗi, Phiếu này vẫn còn
        // tham chiếu để Admin bấm thử lại; Storage ignoreNotFound khiến lần thử lại an toàn.
        references.sort((left, right) => Number(left.id === target.anchorTaskId) - Number(right.id === target.anchorTaskId));
        for (const task of references) {
          await db.runTransaction(async (transaction) => {
            const fresh = await transaction.get(task.ref);
            if (!fresh.exists) return;
            const photos = Array.isArray(fresh.data()?.[field]) ? fresh.data()[field] : [];
            const remaining = photos.filter((photo) => storagePathFromGalleryPhoto(photo, bucket.name) !== path);
            if (remaining.length === photos.length) return;
            const latestUploadedAt = remaining.reduce((latest, photo) => {
              const currentTime = firestoreTimestampOrNull(photo?.uploadedAt);
              return currentTime && (!latest || currentTime.toMillis() > latest.toMillis())
                ? currentTime : latest;
            }, null);
            transaction.update(task.ref, {
              [field]: remaining,
              [target.kind === "report" ? "photoCount" : "workPhotoCount"]: remaining.length,
              [target.kind === "report" ? "lastPhotoUploadedAt" : "lastWorkPhotoUploadedAt"]: latestUploadedAt
            });
          });
        }
        deletedKeys.push(...target.keys);
      } catch (error) {
        console.error("Không xóa sạch được ảnh trong thư viện:", path, error);
        failedKeys.push(...target.keys);
      }
    }
  }
  return {
    deletedCount: deletedKeys.length,
    failedCount: failedKeys.length,
    deletedKeys,
    missingKeys,
    failedKeys
  };
});

async function syncHotelBudgetAndOvertimeLunch(taskId, beforeTask, afterTask) {
  const sourceTask = afterTask || beforeTask;
  if (!sourceTask || sourceTask.isHotel !== true) return;

  const dateKey = String(sourceTask.taskDate || "").trim();
  if (!dateKey) return;

  const afterSeconds = hotelTaskActualSeconds(afterTask || {});
  const isCompleted = afterTask?.isHotel === true && afterTask.status === "completed";
  const deadlineSeconds = Math.max(0, Math.round(Number(afterTask?.deadlineMinutes || 0) * 60));
  const overtimeSeconds = isCompleted ? Math.max(0, afterSeconds - deadlineSeconds) : 0;
  const budgetRef = db.doc(`hotelDailyBudgets/${dateKey}`);
  const contributionRef = db.doc(`hotelBudgetContributions/${taskId}`);
  const sourceTaskRef = db.doc(`tasks/${taskId}`);
  const autoWorkOrderId = `hotelOvertimeLunch_${taskId}`;
  const autoTaskId = `hotelOvertimeLunch_${taskId}`;
  const autoWorkOrderRef = db.doc(`workOrders/${autoWorkOrderId}`);
  const autoTaskRef = db.doc(`tasks/${autoTaskId}`);

  await db.runTransaction(async (transaction) => {
    const budgetSnapshot = await transaction.get(budgetRef);
    const contributionSnapshot = await transaction.get(contributionRef);
    const autoTaskSnapshot = await transaction.get(autoTaskRef);
    const autoWorkOrderSnapshot = await transaction.get(autoWorkOrderRef);
    const recordedContributionSeconds = contributionSnapshot.exists
      && contributionSnapshot.data()?.date === dateKey
        ? Math.max(0, Math.round(Number(contributionSnapshot.data()?.seconds || 0)))
        : 0;
    const contributionDelta = afterSeconds - recordedContributionSeconds;
    const petCount = Math.max(0, Math.trunc(Number(
      budgetSnapshot.data()?.petCount || sourceTask.hotelPetCount || 0
    )));

    if (budgetSnapshot.exists) {
      if (contributionDelta !== 0) {
        const currentConsumedSeconds = Math.max(0, Math.round(Number(
          budgetSnapshot.data()?.consumedSeconds || 0
        )));
        transaction.set(budgetRef, {
          consumedSeconds: Math.max(0, currentConsumedSeconds + contributionDelta),
          updatedAt: Timestamp.now()
        }, { merge: true });
      }
    } else if (afterTask && petCount > 0) {
      transaction.set(budgetRef, {
        id: dateKey,
        date: dateKey,
        petCount,
        secondsPerPet: HOTEL_SECONDS_PER_PET,
        totalAllowedSeconds: petCount * HOTEL_SECONDS_PER_PET,
        consumedSeconds: Math.max(0, afterSeconds),
        totalRequiredPhotoCount: petCount + 10,
        uploadedPhotoCount: hotelTaskValidPhotoCount(afterTask),
        createdByUid: String(sourceTask.assignedByUid || "system"),
        createdByName: String(sourceTask.assignedByName || "Hệ thống"),
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        restoredByServer: true
      }, { merge: false });
    }

    if (afterTask && afterSeconds > 0) {
      transaction.set(contributionRef, {
        taskId,
        date: dateKey,
        seconds: afterSeconds,
        updatedAt: Timestamp.now()
      }, { merge: false });
    } else if (contributionSnapshot.exists) {
      transaction.delete(contributionRef);
    }

    if (isCompleted && afterTask && (
      Number(afterTask.hotelActualSeconds || 0) !== afterSeconds
      || Number(afterTask.hotelOvertimeSeconds || 0) !== overtimeSeconds
    )) {
      transaction.set(sourceTaskRef, {
        hotelActualSeconds: afterSeconds,
        hotelOvertimeSeconds: overtimeSeconds,
        hotelBudgetSyncedAt: Timestamp.now()
      }, { merge: true });
    }

    const employeeUid = String(sourceTask.assignedToUid || "");
    const assignedByUid = String(sourceTask.assignedByUid || "system");
    const employeeNotificationId = employeeUid
      ? `hotelOvertimeLunch_${taskId}_${crypto.createHash("sha256").update(employeeUid).digest("hex").slice(0, 18)}`
      : "";
    const adminNotificationId = assignedByUid && assignedByUid !== "system"
      ? `hotelOvertimeLunchAdmin_${taskId}_${crypto.createHash("sha256").update(assignedByUid).digest("hex").slice(0, 18)}`
      : "";

    if (overtimeSeconds <= 0 || !afterTask?.assignedToUid) {
      if (autoTaskSnapshot.exists) transaction.delete(autoTaskRef);
      if (autoWorkOrderSnapshot.exists) transaction.delete(autoWorkOrderRef);
      if (employeeNotificationId) transaction.delete(db.doc(`notifications/${employeeNotificationId}`));
      if (adminNotificationId) transaction.delete(db.doc(`notifications/${adminNotificationId}`));
      return;
    }

    const now = Timestamp.now();
    const employeeName = String(afterTask.assignedToName || "Nhân viên");
    const overtimeMinutes = overtimeSeconds / 60;
    const workOrderName = `Nghỉ trưa bù do làm Hotel quá giờ - ${employeeName}`.slice(0, 180);
    const description = `Tự động tạo và hoàn thành do Phiếu Hotel “${String(afterTask.title || "Làm hotel")}” làm quá ${formatHotelSeconds(overtimeSeconds)} so với thời gian quy định.`;

    transaction.set(autoWorkOrderRef, {
      id: autoWorkOrderId,
      name: workOrderName,
      createdByUid: assignedByUid,
      createdByName: "Hệ thống Hotel",
      createdAt: autoWorkOrderSnapshot.data()?.createdAt || now,
      updatedAt: now,
      taskCount: 1,
      status: "dispatched",
      autoCreatedByHotelOvertime: true,
      sourceHotelTaskId: taskId
    }, { merge: false });

    transaction.set(autoTaskRef, {
      id: autoTaskId,
      title: "Phiếu nghỉ trưa",
      description,
      taskDate: dateKey,
      assignedToUid: employeeUid,
      assignedToName: employeeName,
      assignedByUid,
      assignedByName: "Hệ thống Hotel",
      workOrderId: autoWorkOrderId,
      workOrderName,
      workOrderTaskCount: 1,
      rowIndex: 0,
      createdAt: autoTaskSnapshot.data()?.createdAt || now,
      deadlineMinutes: overtimeMinutes,
      isLunchBreak: true,
      isHotel: false,
      isShip: false,
      hotelPetCount: 0,
      hotelAllowedMinutes: 0,
      deadlineAt: now,
      dispatchedAt: now,
      queueStartAt: now,
      pauseStartedAt: null,
      remainingMsAtPause: null,
      accumulatedWorkedMs: overtimeSeconds * 1000,
      submittedAt: now,
      approvedAt: now,
      status: "completed",
      actualMinutes: overtimeMinutes,
      resultType: "on_time",
      differenceMinutes: 0,
      differencePercent: 0,
      autoCreatedByHotelOvertime: true,
      sourceHotelTaskId: taskId,
      hotelOvertimeSeconds: overtimeSeconds,
      workPhotos: [],
      workPhotoCount: 0,
      lastWorkPhotoUploadedAt: null,
      photoRequired: false,
      requiredPhotoCount: 0,
      photos: [],
      photoCount: 0,
      lastPhotoUploadedAt: null,
      ...preservedManualLunchActualTime(autoTaskSnapshot, overtimeMinutes)
    }, { merge: false });

    transaction.set(db.doc(`notifications/${employeeNotificationId}`), {
      id: employeeNotificationId,
      recipientUid: employeeUid,
      type: "hotel_overtime_lunch_created",
      title: "Đã cộng Phiếu nghỉ trưa do làm Hotel quá giờ",
      message: `Bạn làm Hotel quá ${formatHotelSeconds(overtimeSeconds)}. Hệ thống đã tự tạo và hoàn thành Phiếu nghỉ trưa đúng bằng thời gian này.`,
      taskId: autoTaskId,
      taskTitle: "Phiếu nghỉ trưa",
      actorUid: "system",
      actorName: "Hệ thống Hotel",
      createdAt: now,
      readAt: null
    }, { merge: false });

    if (assignedByUid && assignedByUid !== "system") {
      transaction.set(db.doc(`notifications/${adminNotificationId}`), {
        id: adminNotificationId,
        recipientUid: assignedByUid,
        type: "hotel_overtime_lunch_created_admin",
        title: "Đã tạo Phiếu nghỉ trưa do Hotel quá giờ",
        message: `${employeeName} làm Hotel quá ${formatHotelSeconds(overtimeSeconds)}. Hệ thống đã tự tạo và hoàn thành Phiếu nghỉ trưa tương ứng.`,
        taskId: autoTaskId,
        taskTitle: "Phiếu nghỉ trưa",
        actorUid: "system",
        actorName: "Hệ thống Hotel",
        createdAt: now,
        readAt: null
      }, { merge: false });
    }
  });

  await reconcileHotelDailyPhotoRequirement(dateKey);

  if (beforeTask?.isHotel === true && !afterTask) {
    await cleanupHotelDailyDataIfNoTasks(dateKey);
  }
}

async function syncShipOvertimeLunch(taskId, beforeTask, afterTask) {
  const sourceTask = afterTask || beforeTask;
  if (!sourceTask || sourceTask.isShip !== true || sourceTask.isLunchBreak === true) return;

  const isCompleted = afterTask?.isShip === true && afterTask.status === "completed";
  const actualSeconds = isCompleted ? shipTaskActualSeconds(afterTask) : 0;
  const deadlineSeconds = isCompleted
    ? Math.max(0, Math.round(Number(afterTask.deadlineMinutes || 0) * 60))
    : 0;
  const overtimeSeconds = isCompleted ? Math.max(0, actualSeconds - deadlineSeconds) : 0;
  const dateKey = String(sourceTask.taskDate || "").trim();
  const sourceTaskRef = db.doc(`tasks/${taskId}`);
  const autoWorkOrderId = `shipOvertimeLunch_${taskId}`;
  const autoTaskId = `shipOvertimeLunch_${taskId}`;
  const autoWorkOrderRef = db.doc(`workOrders/${autoWorkOrderId}`);
  const autoTaskRef = db.doc(`tasks/${autoTaskId}`);

  await db.runTransaction(async (transaction) => {
    const [autoTaskSnapshot, autoWorkOrderSnapshot] = await transaction.getAll(
      autoTaskRef,
      autoWorkOrderRef
    );
    const employeeUid = String(sourceTask.assignedToUid || "");
    const assignedByUid = String(sourceTask.assignedByUid || "system");
    const employeeNotificationId = employeeUid
      ? `shipOvertimeLunch_${taskId}_${crypto.createHash("sha256").update(employeeUid).digest("hex").slice(0, 18)}`
      : "";
    const adminNotificationId = assignedByUid && assignedByUid !== "system"
      ? `shipOvertimeLunchAdmin_${taskId}_${crypto.createHash("sha256").update(assignedByUid).digest("hex").slice(0, 18)}`
      : "";

    if (overtimeSeconds <= 0 || !afterTask?.assignedToUid || !dateKey) {
      if (autoTaskSnapshot.exists) transaction.delete(autoTaskRef);
      if (autoWorkOrderSnapshot.exists) transaction.delete(autoWorkOrderRef);
      if (employeeNotificationId) transaction.delete(db.doc(`notifications/${employeeNotificationId}`));
      if (adminNotificationId) transaction.delete(db.doc(`notifications/${adminNotificationId}`));
      return;
    }

    const now = Timestamp.now();
    const employeeName = String(afterTask.assignedToName || "Nhân viên");
    const overtimeMinutes = overtimeSeconds / 60;
    const workOrderName = `Nghỉ trưa bù do Ship quá giờ - ${employeeName}`.slice(0, 180);
    const description = `Tự động tạo và hoàn thành do Phiếu Ship “${String(afterTask.title || "Công việc Ship")}” làm quá ${formatHotelSeconds(overtimeSeconds)} so với thời gian quy định.`;

    if (
      Number(afterTask.shipActualSeconds || 0) !== actualSeconds
      || Number(afterTask.shipOvertimeSeconds || 0) !== overtimeSeconds
    ) {
      transaction.set(sourceTaskRef, {
        shipActualSeconds: actualSeconds,
        shipOvertimeSeconds: overtimeSeconds,
        shipOvertimeSyncedAt: now
      }, { merge: true });
    }

    transaction.set(autoWorkOrderRef, {
      id: autoWorkOrderId,
      name: workOrderName,
      createdByUid: assignedByUid,
      createdByName: "Hệ thống Ship",
      createdAt: autoWorkOrderSnapshot.data()?.createdAt || now,
      updatedAt: now,
      taskCount: 1,
      status: "dispatched",
      autoCreatedByShipOvertime: true,
      sourceShipTaskId: taskId
    }, { merge: false });

    transaction.set(autoTaskRef, {
      id: autoTaskId,
      title: "Phiếu nghỉ trưa",
      description,
      taskDate: dateKey,
      assignedToUid: employeeUid,
      assignedToName: employeeName,
      assignedByUid,
      assignedByName: "Hệ thống Ship",
      workOrderId: autoWorkOrderId,
      workOrderName,
      workOrderTaskCount: 1,
      rowIndex: 0,
      createdAt: autoTaskSnapshot.data()?.createdAt || now,
      deadlineMinutes: overtimeMinutes,
      isLunchBreak: true,
      isHotel: false,
      isShip: false,
      hotelPetCount: 0,
      hotelAllowedMinutes: 0,
      deadlineAt: now,
      dispatchedAt: now,
      queueStartAt: now,
      pauseStartedAt: null,
      remainingMsAtPause: null,
      accumulatedWorkedMs: overtimeSeconds * 1000,
      submittedAt: now,
      approvedAt: now,
      status: "completed",
      actualMinutes: overtimeMinutes,
      resultType: "on_time",
      differenceMinutes: 0,
      differencePercent: 0,
      autoCreatedByShipOvertime: true,
      sourceShipTaskId: taskId,
      shipOvertimeSeconds: overtimeSeconds,
      workPhotos: [],
      workPhotoCount: 0,
      lastWorkPhotoUploadedAt: null,
      photoRequired: false,
      requiredPhotoCount: 0,
      photos: [],
      photoCount: 0,
      lastPhotoUploadedAt: null,
      ...preservedManualLunchActualTime(autoTaskSnapshot, overtimeMinutes)
    }, { merge: false });

    transaction.set(db.doc(`notifications/${employeeNotificationId}`), {
      id: employeeNotificationId,
      recipientUid: employeeUid,
      type: "ship_overtime_lunch_created",
      title: "Đã cộng Phiếu nghỉ trưa do Ship quá giờ",
      message: `Bạn làm Ship quá ${formatHotelSeconds(overtimeSeconds)}. Hệ thống đã tự tạo và hoàn thành Phiếu nghỉ trưa đúng bằng thời gian này.`,
      taskId: autoTaskId,
      taskTitle: "Phiếu nghỉ trưa",
      actorUid: "system",
      actorName: "Hệ thống Ship",
      createdAt: now,
      readAt: null
    }, { merge: false });

    if (assignedByUid && assignedByUid !== "system") {
      transaction.set(db.doc(`notifications/${adminNotificationId}`), {
        id: adminNotificationId,
        recipientUid: assignedByUid,
        type: "ship_overtime_lunch_created_admin",
        title: "Đã tạo Phiếu nghỉ trưa do Ship quá giờ",
        message: `${employeeName} làm Ship quá ${formatHotelSeconds(overtimeSeconds)}. Hệ thống đã tự tạo và hoàn thành Phiếu nghỉ trưa tương ứng.`,
        taskId: autoTaskId,
        taskTitle: "Phiếu nghỉ trưa",
        actorUid: "system",
        actorName: "Hệ thống Ship",
        createdAt: now,
        readAt: null
      }, { merge: false });
    }
  });
}

function isActivelyAssignedHotelTask(task = {}) {
  return task.isHotel === true
    && Boolean(String(task.assignedToUid || "").trim())
    && HOTEL_EXCLUSIVE_ACTIVE_STATUSES.has(String(task.status || ""));
}

function hotelAssignmentStartMillis(task = {}) {
  return firestoreTimestampOrNull(task.dispatchedAt)?.toMillis()
    || firestoreTimestampOrNull(task.queueStartAt)?.toMillis()
    || firestoreTimestampOrNull(task.createdAt)?.toMillis()
    || Number.MAX_SAFE_INTEGER;
}

async function enforceSingleActiveHotelTask(changedTaskId, afterTask) {
  if (!isActivelyAssignedHotelTask(afterTask || {})) return;

  const snapshot = await db.collection("tasks").where("isHotel", "==", true).get();
  const activeHotelTasks = snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .filter(isActivelyAssignedHotelTask)
    .sort((left, right) => (
      hotelAssignmentStartMillis(left) - hotelAssignmentStartMillis(right)
      || String(left.id).localeCompare(String(right.id))
    ));

  if (activeHotelTasks.length <= 1) return;

  const winner = activeHotelTasks[0];
  const losers = activeHotelTasks.slice(1);
  const batch = db.batch();
  const now = FieldValue.serverTimestamp();

  losers.forEach((task) => {
    const taskRef = db.doc(`tasks/${task.id}`);
    const employeeUid = String(task.assignedToUid || "");
    const employeeName = String(task.assignedToName || "nhân viên");
    const assignedByUid = String(task.assignedByUid || "");
    const remainingMs = Math.max(0, Math.round(Number(task.deadlineMinutes || 0) * 60 * 1000));
    const winnerEmployeeName = String(winner.assignedToName || "nhân viên khác");

    batch.update(taskRef, {
      assignedToUid: "",
      assignedToName: "",
      status: "waiting_assignee",
      dispatchedAt: null,
      queueStartAt: null,
      deadlineAt: null,
      pauseStartedAt: now,
      remainingMsAtPause: remainingMs,
      hotelParallelAssignmentBlockedAt: now,
      hotelParallelAssignmentBlockedByTaskId: winner.id
    });

    if (employeeUid) {
      const employeeNotificationId = `hotelParallelBlockedEmployee_${task.id}`;
      batch.set(db.doc(`notifications/${employeeNotificationId}`), {
        id: employeeNotificationId,
        recipientUid: employeeUid,
        type: "hotel_parallel_assignment_blocked",
        title: "Phiếu Hotel đang chờ đến lượt",
        message: `Phiếu Hotel “${String(task.title || "Làm Hotel")}" đã được chuyển về Chờ chọn người vì ${winnerEmployeeName} đang thực hiện một Phiếu Hotel khác.`,
        taskId: task.id,
        taskTitle: String(task.title || "Làm Hotel"),
        actorUid: "system",
        actorName: "Hệ thống Hotel",
        createdAt: now,
        readAt: null
      }, { merge: false });
    }

    if (assignedByUid) {
      const adminNotificationId = `hotelParallelBlockedAdmin_${task.id}`;
      batch.set(db.doc(`notifications/${adminNotificationId}`), {
        id: adminNotificationId,
        recipientUid: assignedByUid,
        type: "hotel_parallel_assignment_blocked_admin",
        title: "Đã chặn giao song song Phiếu Hotel",
        message: `Không thể giao “${String(task.title || "Làm Hotel")}" cho ${employeeName} vì ${winnerEmployeeName} đang thực hiện Phiếu Hotel “${String(winner.title || "Làm Hotel")}". Phiếu mới đã trở về Chờ chọn người.`,
        taskId: task.id,
        taskTitle: String(task.title || "Làm Hotel"),
        actorUid: "system",
        actorName: "Hệ thống Hotel",
        createdAt: now,
        readAt: null
      }, { merge: false });
    }
  });

  await batch.commit();
  console.warn("Blocked parallel Hotel assignments", {
    changedTaskId,
    winnerTaskId: winner.id,
    blockedTaskIds: losers.map((task) => task.id)
  });
}

exports.syncHotelBudgetAndOvertimeLunch = onDocumentWritten({
  document: "tasks/{taskId}",
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 20
}, async (event) => {
  const beforeSnapshot = event.data?.before;
  const afterSnapshot = event.data?.after;
  const beforeTask = beforeSnapshot?.exists ? beforeSnapshot.data() : null;
  const afterTask = afterSnapshot?.exists ? afterSnapshot.data() : null;

  // Tách Phiếu khỏi lịch chỉ đổi metadata của task nháp, không tính lại Hotel/Ship.
  if (afterTask?.manuallyCreatedCompletedLunch === true || beforeTask?.manuallyCreatedCompletedLunch === true) return;
  if (isScheduledDraftConversionUpdate(beforeTask, afterTask)) return;

  const photoUpdateAction = taskPhotoUpdateAction(beforeTask, afterTask);
  if (photoUpdateAction !== "normal") {
    if (photoUpdateAction === "reconcile_photos") {
      // Ảnh mới vẫn được tính vào điều kiện ảnh Hotel như trước.
      await reconcileHotelDailyPhotoRequirement(afterTask.taskDate);
    } else if (photoUpdateAction === "count_only") {
      // Xóa ảnh sau khi Phiếu đã hoàn thành không được tạo lại Phiếu nghỉ bù
      // hoặc ghi Lịch sử giao việc mới cho nhân viên đã Đang off.
      await reconcileHotelDailyPhotoRequirement(afterTask.taskDate, { updatePhotoCountOnly: true });
    }
    return;
  }

  await enforceSingleActiveHotelTask(event.params.taskId, afterTask);
  await syncHotelBudgetAndOvertimeLunch(
    event.params.taskId,
    beforeTask,
    afterTask
  );
  await syncShipOvertimeLunch(
    event.params.taskId,
    beforeTask,
    afterTask
  );
});


// =========================
// Google Calendar -> Phiếu công việc nháp
// Calendar ID được lưu phía máy chủ; API Key được mã hóa trước khi lưu trong Firestore và không trả về frontend.
// =========================
const GOOGLE_CALENDAR_CANCELLED_LABEL = "Khách hủy -Đã xóa trên Google lịch";
const GOOGLE_CALENDAR_DEFAULT_DEADLINE_MINUTES = 30;
const MAX_CALENDAR_RANGE_DAYS = 366;
const MAX_CALENDAR_PREVIEW_EVENTS = 1000;
const GOOGLE_CALENDAR_CONFIG_REF = db.doc("serverSecrets/googleCalendarImport");

function getGoogleCalendarEncryptionKey() {
  const secret = String(workOrderSettingsPassword.value() || "");
  if (!secret) {
    throw new HttpsError("failed-precondition", "Chưa cấu hình khóa bảo mật phía máy chủ.");
  }
  return crypto.createHash("sha256")
    .update(`google-calendar-import-config:${secret}`)
    .digest();
}

function encryptGoogleCalendarApiKey(apiKey) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getGoogleCalendarEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(apiKey), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    version: 1,
    algorithm: "aes-256-gcm",
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    data: encrypted.toString("base64")
  };
}

function decryptGoogleCalendarApiKey(payload) {
  if (!payload || payload.algorithm !== "aes-256-gcm") return "";
  try {
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getGoogleCalendarEncryptionKey(),
      Buffer.from(String(payload.iv || ""), "base64")
    );
    decipher.setAuthTag(Buffer.from(String(payload.tag || ""), "base64"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(String(payload.data || ""), "base64")),
      decipher.final()
    ]);
    return decrypted.toString("utf8");
  } catch (error) {
    console.error("Không thể giải mã Google Calendar API Key:", error?.message || error);
    throw new HttpsError("failed-precondition", "API Key đã lưu không thể đọc. Vui lòng nhập API Key mới.");
  }
}

async function readGoogleCalendarImportConfig() {
  const snap = await GOOGLE_CALENDAR_CONFIG_REF.get();
  if (!snap.exists) return { calendarId: "", apiKey: "", hasApiKey: false };
  const data = snap.data() || {};
  const apiKey = data.apiKeyEncrypted ? decryptGoogleCalendarApiKey(data.apiKeyEncrypted) : "";
  return {
    calendarId: String(data.calendarId || "").trim(),
    apiKey,
    hasApiKey: Boolean(apiKey)
  };
}

async function saveGoogleCalendarImportConfig({ calendarId, apiKey, uid, actorName }) {
  const data = {
    calendarId: String(calendarId || "").trim(),
    updatedAt: FieldValue.serverTimestamp(),
    updatedByUid: uid,
    updatedByName: String(actorName || "Admin").slice(0, 120)
  };
  if (apiKey) data.apiKeyEncrypted = encryptGoogleCalendarApiKey(apiKey);
  await GOOGLE_CALENDAR_CONFIG_REF.set(data, { merge: true });
}

exports.getGoogleCalendarImportSettings = onCall({
  region: REGION,
  timeoutSeconds: 30,
  memory: "256MiB",
  maxInstances: 5,
  secrets: [workOrderSettingsPassword]
}, async (request) => {
  const uid = assertAuthenticated(request);
  await assertAdmin(uid);
  const config = await readGoogleCalendarImportConfig();
  return {
    calendarId: config.calendarId,
    hasApiKey: config.hasApiKey
  };
});

function normalizeDateOnly(value, fieldName) {
  const text = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    throw new HttpsError("invalid-argument", `${fieldName} không hợp lệ.`);
  }
  const date = new Date(`${text}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    throw new HttpsError("invalid-argument", `${fieldName} không hợp lệ.`);
  }
  return text;
}

function dateOnlyToUtcBoundary(value, endExclusive = false) {
  const [year, month, day] = value.split("-").map(Number);
  const base = Date.UTC(year, month - 1, day, 0, 0, 0, 0) - 7 * 60 * 60 * 1000;
  return new Date(base + (endExclusive ? 24 * 60 * 60 * 1000 : 0));
}

function safeTimeZone(value) {
  const candidate = String(value || "Asia/Ho_Chi_Minh").slice(0, 80);
  try {
    new Intl.DateTimeFormat("vi-VN", { timeZone: candidate }).format(new Date());
    return candidate;
  } catch (_) {
    return "Asia/Ho_Chi_Minh";
  }
}

function getEventStartDate(event) {
  const dateTime = event?.start?.dateTime;
  if (dateTime) {
    const parsed = new Date(dateTime);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const dateOnly = event?.start?.date;
  if (dateOnly && /^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) {
    return new Date(`${dateOnly}T00:00:00.000Z`);
  }
  return null;
}

function getEventTaskDate(event, timeZone) {
  if (event?.start?.date && /^\d{4}-\d{2}-\d{2}$/.test(event.start.date)) return event.start.date;
  const start = getEventStartDate(event);
  if (!start) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(start).reduce((acc, part) => ({ ...acc, [part.type]: part.value }), {});
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function formatCalendarWorkOrderName(event, timeZone) {
  if (event?.start?.date && !event?.start?.dateTime) {
    const [year, month, day] = event.start.date.split("-");
    return `${day}/${month}/${year} • Cả ngày`;
  }
  const start = getEventStartDate(event);
  if (!start) return "Sự kiện Google Calendar";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(start).replace(",", "");
}

function getCalendarEventKey(event) {
  const originalStart = event?.originalStartTime?.dateTime || event?.originalStartTime?.date || "";
  return `${String(event?.id || "")}|${originalStart}`;
}

function getCalendarDocumentSuffix(calendarId, event) {
  return crypto.createHash("sha256")
    .update(`${calendarId}\n${getCalendarEventKey(event)}`)
    .digest("hex")
    .slice(0, 40);
}

function buildGoogleCalendarUrl({ calendarId, apiKey, timeMin, timeMax, pageToken }) {
  const url = new URL(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`);
  url.searchParams.set("key", apiKey);
  url.searchParams.set("timeMin", timeMin.toISOString());
  url.searchParams.set("timeMax", timeMax.toISOString());
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("showDeleted", "true");
  url.searchParams.set("maxResults", "2500");
  url.searchParams.set("orderBy", "startTime");
  if (pageToken) url.searchParams.set("pageToken", pageToken);
  return url;
}

async function fetchGoogleCalendarEvents(params) {
  const items = [];
  let pageToken = "";
  do {
    const response = await fetch(buildGoogleCalendarUrl({ ...params, pageToken }), {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(45000)
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const googleMessage = payload?.error?.message || "Google Calendar từ chối yêu cầu.";
      const status = response.status === 404 ? "not-found" : response.status === 403 ? "permission-denied" : "failed-precondition";
      throw new HttpsError(status, googleMessage);
    }
    if (Array.isArray(payload.items)) items.push(...payload.items);
    pageToken = String(payload.nextPageToken || "");
  } while (pageToken && items.length < 10000);
  return items.slice(0, 10000);
}

async function resolveGoogleCalendarOperationContext(request) {
  const uid = assertAuthenticated(request);
  const adminProfile = await assertAdmin(uid);

  const submittedCalendarId = String(request.data?.calendarId || "").trim();
  const submittedApiKey = String(request.data?.apiKey || "").trim();
  const savedConfig = await readGoogleCalendarImportConfig();
  const calendarId = submittedCalendarId || savedConfig.calendarId;
  const apiKey = submittedApiKey || savedConfig.apiKey;
  const fromDate = normalizeDateOnly(request.data?.fromDate, "Từ ngày");
  const toDate = normalizeDateOnly(request.data?.toDate, "Đến ngày");
  const timeZone = safeTimeZone(request.data?.timeZone);

  if (!calendarId || calendarId.length > 500) {
    throw new HttpsError("invalid-argument", "Calendar ID không hợp lệ.");
  }
  if (!apiKey || apiKey.length > 500) {
    throw new HttpsError("invalid-argument", "Google Calendar API Key không hợp lệ. Hãy nhập API Key ở lần đầu sử dụng.");
  }

  const actorName = String(adminProfile?.name || request.auth.token?.email || "Admin").slice(0, 120);
  if (submittedCalendarId || submittedApiKey || !savedConfig.calendarId || !savedConfig.hasApiKey) {
    await saveGoogleCalendarImportConfig({
      calendarId,
      apiKey: submittedApiKey || savedConfig.apiKey,
      uid,
      actorName
    });
  }

  const timeMin = dateOnlyToUtcBoundary(fromDate, false);
  const timeMax = dateOnlyToUtcBoundary(toDate, true);
  const rangeDays = Math.ceil((timeMax.getTime() - timeMin.getTime()) / 86400000);
  if (rangeDays < 1 || rangeDays > MAX_CALENDAR_RANGE_DAYS) {
    throw new HttpsError("invalid-argument", `Chỉ được nạp tối đa ${MAX_CALENDAR_RANGE_DAYS} ngày mỗi lần.`);
  }

  return {
    uid,
    actorName,
    calendarId,
    apiKey,
    fromDate,
    toDate,
    timeZone,
    timeMin,
    timeMax
  };
}

function createGoogleCalendarEntry(calendarId, event) {
  const suffix = getCalendarDocumentSuffix(calendarId, event);
  return {
    selectionId: suffix,
    event,
    workOrderRef: db.doc(`workOrders/gcal_${suffix}`),
    taskRef: db.doc(`tasks/gcal_task_${suffix}`)
  };
}

exports.previewGoogleCalendarEvents = onCall({
  region: REGION,
  timeoutSeconds: 300,
  memory: "512MiB",
  maxInstances: 5,
  secrets: [workOrderSettingsPassword]
}, async (request) => {
  const context = await resolveGoogleCalendarOperationContext(request);
  const events = await fetchGoogleCalendarEvents({
    calendarId: context.calendarId,
    apiKey: context.apiKey,
    timeMin: context.timeMin,
    timeMax: context.timeMax
  });
  const usableEvents = events.filter((event) => event?.id);

  if (usableEvents.length > MAX_CALENDAR_PREVIEW_EVENTS) {
    throw new HttpsError(
      "resource-exhausted",
      `Khoảng thời gian có ${usableEvents.length} sự kiện. Hãy chọn khoảng ngắn hơn, tối đa ${MAX_CALENDAR_PREVIEW_EVENTS} sự kiện mỗi lần xem trước.`
    );
  }

  const entries = usableEvents.map((event) => createGoogleCalendarEntry(context.calendarId, event));
  const snapshots = entries.length
    ? await db.getAll(...entries.flatMap((entry) => [entry.workOrderRef, entry.taskRef]))
    : [];
  const existing = new Map();
  snapshots.forEach((snapshot) => existing.set(snapshot.ref.path, snapshot));

  const items = entries.map((entry) => {
    const event = entry.event;
    const workOrderSnap = existing.get(entry.workOrderRef.path);
    const taskSnap = existing.get(entry.taskRef.path);
    const wasImported = Boolean(workOrderSnap?.exists || taskSnap?.exists);
    const isCancelled = event.status === "cancelled";
    const selectable = !isCancelled || wasImported;
    const startAt = getEventStartDate(event);
    const endAt = event?.end?.dateTime
      ? new Date(event.end.dateTime)
      : event?.end?.date && /^\d{4}-\d{2}-\d{2}$/.test(event.end.date)
        ? new Date(`${event.end.date}T00:00:00.000Z`)
        : null;

    let statusLabel = "Chưa nạp";
    let statusClass = "is-new";
    if (isCancelled && wasImported) {
      statusLabel = "Đã hủy • sẽ cập nhật";
      statusClass = "is-cancelled";
    } else if (isCancelled) {
      statusLabel = "Đã hủy • không thể nạp";
      statusClass = "is-disabled";
    } else if (wasImported) {
      statusLabel = "Đã nạp • có thể cập nhật";
      statusClass = "is-existing";
    }

    return {
      selectionId: entry.selectionId,
      workOrderName: formatCalendarWorkOrderName(event, context.timeZone),
      summary: String(event.summary || "(Sự kiện không có tựa đề)").trim().slice(0, 1000),
      description: String(event.description || "").trim().slice(0, 2000),
      location: String(event.location || "").trim().slice(0, 500),
      taskDate: getEventTaskDate(event, context.timeZone),
      startAt: startAt && !Number.isNaN(startAt.getTime()) ? startAt.toISOString() : null,
      endAt: endAt && !Number.isNaN(endAt.getTime()) ? endAt.toISOString() : null,
      allDay: Boolean(event?.start?.date && !event?.start?.dateTime),
      wasImported,
      isCancelled,
      selectable,
      statusLabel,
      statusClass
    };
  });

  return {
    calendarId: context.calendarId,
    fromDate: context.fromDate,
    toDate: context.toDate,
    read: events.length,
    items
  };
});

exports.importGoogleCalendarEvents = onCall({
  region: REGION,
  timeoutSeconds: 300,
  memory: "512MiB",
  maxInstances: 5,
  secrets: [workOrderSettingsPassword]
}, async (request) => {
  const context = await resolveGoogleCalendarOperationContext(request);
  const selectedEventIdsInput = request.data?.selectedEventIds;
  const selectedEventIds = Array.isArray(selectedEventIdsInput)
    ? Array.from(new Set(selectedEventIdsInput.map((value) => String(value || "").trim()).filter(Boolean)))
    : null;
  if (selectedEventIds && selectedEventIds.length > MAX_CALENDAR_PREVIEW_EVENTS) {
    throw new HttpsError("invalid-argument", `Chỉ được chọn tối đa ${MAX_CALENDAR_PREVIEW_EVENTS} Phiếu mỗi lần.`);
  }
  if (selectedEventIds && selectedEventIds.some((value) => !/^[a-f0-9]{40}$/.test(value))) {
    throw new HttpsError("invalid-argument", "Danh sách Phiếu được chọn không hợp lệ.");
  }
  if (selectedEventIds && selectedEventIds.length === 0) {
    throw new HttpsError("invalid-argument", "Hãy chọn ít nhất một Phiếu cần xuất lịch.");
  }

  const events = await fetchGoogleCalendarEvents({
    calendarId: context.calendarId,
    apiKey: context.apiKey,
    timeMin: context.timeMin,
    timeMax: context.timeMax
  });
  const usableEvents = events.filter((event) => event?.id);
  const requestedIds = selectedEventIds ? new Set(selectedEventIds) : null;
  const entries = usableEvents
    .map((event) => createGoogleCalendarEntry(context.calendarId, event))
    .filter((entry) => !requestedIds || requestedIds.has(entry.selectionId));

  if (requestedIds && entries.length === 0) {
    throw new HttpsError(
      "failed-precondition",
      "Các sự kiện đã chọn không còn tồn tại trong Google Calendar. Hãy quay lại xem trước danh sách mới."
    );
  }

  const snapshots = entries.length
    ? await db.getAll(...entries.flatMap((entry) => [entry.workOrderRef, entry.taskRef]))
    : [];

  const existing = new Map();
  snapshots.forEach((snapshot) => existing.set(snapshot.ref.path, snapshot));

  let created = 0;
  let updated = 0;
  let cancelled = 0;
  let skipped = requestedIds ? Math.max(0, requestedIds.size - entries.length) : 0;
  let operationCount = 0;
  let batch = db.batch();

  async function commitIfNeeded(force = false) {
    if (operationCount >= 400 || (force && operationCount > 0)) {
      await batch.commit();
      batch = db.batch();
      operationCount = 0;
    }
  }

  const calendarIdHash = crypto.createHash("sha256").update(context.calendarId).digest("hex");

  for (const entry of entries) {
    const event = entry.event;
    const workOrderSnap = existing.get(entry.workOrderRef.path);
    const taskSnap = existing.get(entry.taskRef.path);
    const wasImported = Boolean(workOrderSnap?.exists || taskSnap?.exists);
    const isCancelled = event.status === "cancelled";

    if (isCancelled && !wasImported) {
      skipped += 1;
      continue;
    }

    const baseName = formatCalendarWorkOrderName(event, context.timeZone);
    const summary = String(event.summary || "(Sự kiện không có tựa đề)").trim().slice(0, 1000);
    const workOrderName = isCancelled ? `${GOOGLE_CALENDAR_CANCELLED_LABEL} • ${baseName}` : baseName;
    const taskDescription = isCancelled ? `${GOOGLE_CALENDAR_CANCELLED_LABEL}\n${summary}` : summary;
    const taskDate = getEventTaskDate(event, context.timeZone);
    const eventStart = getEventStartDate(event);
    const eventEnd = event?.end?.dateTime ? new Date(event.end.dateTime) : null;
    const updatedAt = event?.updated ? new Date(event.updated) : null;
    const googleMetadata = {
      source: "google_calendar",
      googleCalendarEventId: String(event.id),
      googleCalendarEventKey: getCalendarEventKey(event),
      googleCalendarIdHash: calendarIdHash,
      googleCalendarStatus: isCancelled ? "cancelled" : "confirmed",
      googleCalendarCancellationMessage: isCancelled ? GOOGLE_CALENDAR_CANCELLED_LABEL : null,
      googleCalendarSummary: summary,
      googleCalendarEventUpdatedAt: updatedAt && !Number.isNaN(updatedAt.getTime()) ? Timestamp.fromDate(updatedAt) : null,
      googleCalendarEventStartAt: eventStart ? Timestamp.fromDate(eventStart) : null,
      googleCalendarEventEndAt: eventEnd && !Number.isNaN(eventEnd.getTime()) ? Timestamp.fromDate(eventEnd) : null,
      googleCalendarLastSyncedAt: FieldValue.serverTimestamp(),
      googleCalendarLastSyncedByUid: context.uid,
      googleCalendarLastSyncedByName: context.actorName
    };

    if (!wasImported) {
      batch.set(entry.workOrderRef, {
        id: entry.workOrderRef.id,
        name: workOrderName,
        createdByUid: context.uid,
        createdByName: context.actorName,
        createdAt: FieldValue.serverTimestamp(),
        taskCount: 1,
        status: "draft",
        ...googleMetadata
      });
      operationCount += 1;

      batch.set(entry.taskRef, {
        id: entry.taskRef.id,
        title: "",
        description: taskDescription,
        taskDate,
        assignedToUid: "",
        assignedToName: "",
        assignedByUid: context.uid,
        assignedByName: context.actorName,
        workOrderId: entry.workOrderRef.id,
        workOrderName,
        workOrderTaskCount: 1,
        rowIndex: 0,
        createdAt: FieldValue.serverTimestamp(),
        deadlineMinutes: GOOGLE_CALENDAR_DEFAULT_DEADLINE_MINUTES,
        isLunchBreak: false,
        isHotel: false,
        hotelPetCount: 0,
        hotelAllowedMinutes: 0,
        deadlineAt: null,
        dispatchedAt: null,
        queueStartAt: null,
        pauseStartedAt: null,
        remainingMsAtPause: null,
        accumulatedWorkedMs: 0,
        submittedAt: null,
        approvedAt: null,
        status: "draft",
        actualMinutes: null,
        resultType: null,
        differenceMinutes: null,
        differencePercent: null,
        workPhotos: [],
        workPhotoCount: 0,
        lastWorkPhotoUploadedAt: null,
        photoRequired: true,
        requiredPhotoCount: 1,
        photos: [],
        photoCount: 0,
        lastPhotoUploadedAt: null,
        importedDefaultDeadlineMinutes: GOOGLE_CALENDAR_DEFAULT_DEADLINE_MINUTES,
        ...googleMetadata
      });
      operationCount += 1;
      created += 1;
    } else {
      batch.set(entry.workOrderRef, {
        name: workOrderName,
        taskCount: 1,
        ...googleMetadata
      }, { merge: true });
      operationCount += 1;

      batch.set(entry.taskRef, {
        description: taskDescription,
        taskDate,
        workOrderName,
        ...googleMetadata
      }, { merge: true });
      operationCount += 1;
      if (isCancelled) cancelled += 1;
      else updated += 1;
    }

    await commitIfNeeded(false);
  }

  await commitIfNeeded(true);

  return {
    read: events.length,
    created,
    updated,
    cancelled,
    skipped,
    defaultDeadlineMinutes: GOOGLE_CALENDAR_DEFAULT_DEADLINE_MINUTES
  };
});

// =========================
// Web Push / Firebase Cloud Messaging
// =========================
exports.registerWebPushToken = onCall({
  region: REGION,
  timeoutSeconds: 30,
  memory: "256MiB",
  maxInstances: 20
}, async (request) => {
  const uid = assertAuthenticated(request);
  const token = typeof request.data?.token === "string" ? request.data.token.trim() : "";

  if (!token || token.length > MAX_PUSH_TOKEN_LENGTH) {
    throw new HttpsError("invalid-argument", "Mã thiết bị nhận thông báo không hợp lệ.");
  }

  const tokenId = pushTokenDocumentId(token);
  const platform = sanitizePushText(request.data?.platform, "web", 40);
  const userAgent = sanitizePushText(request.data?.userAgent, "", 500);

  await db.doc(`${PUSH_SUBSCRIPTIONS_COLLECTION}/${tokenId}`).set({
    uid,
    token,
    platform,
    standalone: request.data?.standalone === true,
    userAgent,
    active: true,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  }, { merge: true });

  return { registered: true };
});

exports.unregisterWebPushToken = onCall({
  region: REGION,
  timeoutSeconds: 30,
  memory: "256MiB",
  maxInstances: 20
}, async (request) => {
  const uid = assertAuthenticated(request);
  const token = typeof request.data?.token === "string" ? request.data.token.trim() : "";

  if (!token || token.length > MAX_PUSH_TOKEN_LENGTH) {
    throw new HttpsError("invalid-argument", "Mã thiết bị nhận thông báo không hợp lệ.");
  }

  const ref = db.doc(`${PUSH_SUBSCRIPTIONS_COLLECTION}/${pushTokenDocumentId(token)}`);
  const snap = await ref.get();
  if (snap.exists && snap.data()?.uid === uid) {
    await ref.delete();
  }

  return { unregistered: true };
});


const CHAT_CONVERSATIONS_COLLECTION = "chatConversations";
const CHAT_USER_CONVERSATIONS_COLLECTION = "chatUserConversations";
const CHAT_DELETION_LOGS_COLLECTION = "chatDeletionLogs";
const MAX_CHAT_TEXT_LENGTH = 2000;
const MAX_CHAT_USERS = 500;
const MAX_CHAT_CONVERSATIONS = 1000;
const MAX_CHAT_ATTACHMENTS = 5;
const MAX_CHAT_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_CHAT_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_CHAT_FILE_BYTES = 50 * 1024 * 1024;
const MAX_CHAT_FILE_NAME_LENGTH = 180;
const CHAT_ALLOWED_FILE_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "text/csv",
  "application/json",
  "application/zip",
  "application/vnd.rar",
  "application/x-7z-compressed"
]);

function chatConversationId(uidA, uidB) {
  return [String(uidA || "").trim(), String(uidB || "").trim()]
    .filter(Boolean)
    .sort()
    .map((uid) => encodeURIComponent(uid))
    .join("::");
}

function sanitizeChatText(value) {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n/g, "\n").trim().slice(0, MAX_CHAT_TEXT_LENGTH);
}

function sanitizeChatClientMessageId(value) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || text.length > 180 || !/^[a-zA-Z0-9._:-]+$/.test(text)) {
    throw new HttpsError("invalid-argument", "Mã gửi tin nhắn không hợp lệ.");
  }
  return text;
}

function sanitizeChatFileName(value, fallback = "tep-dinh-kem") {
  const raw = typeof value === "string" ? value.trim() : "";
  const cleaned = (raw || fallback)
    .replace(/[\\/<>:"|?*\u0000-\u001f]+/g, "-")
    .replace(/\s+/g, " ")
    .slice(0, MAX_CHAT_FILE_NAME_LENGTH);
  return cleaned || fallback;
}

function getChatAttachmentKind(contentType) {
  if (typeof contentType !== "string") return "";
  if (contentType.startsWith("image/")) return "image";
  if (contentType.startsWith("video/")) return "video";
  if (CHAT_ALLOWED_FILE_TYPES.has(contentType)) return "file";
  return "";
}

function chatAttachmentSummary(attachments) {
  const items = Array.isArray(attachments) ? attachments : [];
  if (!items.length) return "";
  if (items.length === 1) {
    if (items[0].kind === "video") return "Đã gửi một video";
    if (items[0].kind === "file") return `Đã gửi tệp ${items[0].name || "đính kèm"}`;
    return "Đã gửi một hình ảnh";
  }
  const imageCount = items.filter((item) => item.kind === "image").length;
  const videoCount = items.filter((item) => item.kind === "video").length;
  const fileCount = items.filter((item) => item.kind === "file").length;
  if (fileCount && !imageCount && !videoCount) return `Đã gửi ${fileCount} tệp`;
  if (imageCount && !videoCount && !fileCount) return `Đã gửi ${imageCount} hình ảnh`;
  if (videoCount && !imageCount && !fileCount) return `Đã gửi ${videoCount} video`;
  return `Đã gửi ${items.length} tệp đính kèm`;
}

async function validateChatAttachments(rawAttachments, { conversationId, senderUid, clientMessageId }) {
  const rawItems = Array.isArray(rawAttachments) ? rawAttachments : [];
  if (rawItems.length > MAX_CHAT_ATTACHMENTS) {
    throw new HttpsError("invalid-argument", `Mỗi tin nhắn chỉ được gửi tối đa ${MAX_CHAT_ATTACHMENTS} tệp đính kèm.`);
  }
  if (!rawItems.length) return [];

  const expectedPrefix = `chat-media/${conversationId}/${senderUid}/${clientMessageId}/`;
  const bucket = getAdminStorage().bucket();
  const validated = [];

  for (let index = 0; index < rawItems.length; index += 1) {
    const raw = rawItems[index] && typeof rawItems[index] === "object" ? rawItems[index] : {};
    const storagePath = typeof raw.storagePath === "string" ? raw.storagePath.trim() : "";
    if (!storagePath || !storagePath.startsWith(expectedPrefix) || storagePath.includes("..")) {
      throw new HttpsError("invalid-argument", "Đường dẫn tệp Chat không hợp lệ.");
    }

    let metadata;
    try {
      [metadata] = await bucket.file(storagePath).getMetadata();
    } catch (error) {
      console.error("Không đọc được metadata tệp Chat:", storagePath, error);
      throw new HttpsError("failed-precondition", "Tệp Chat chưa tải lên hoàn tất hoặc không còn tồn tại.");
    }

    const contentType = String(metadata?.contentType || raw.contentType || "").toLowerCase();
    const kind = getChatAttachmentKind(contentType);
    const size = Number(metadata?.size || raw.size || 0);
    const customMetadata = metadata?.metadata || {};
    if (!kind || !Number.isFinite(size) || size <= 0) {
      throw new HttpsError("invalid-argument", "Định dạng tệp Chat không được hỗ trợ.");
    }
    if (kind === "image" && size > MAX_CHAT_IMAGE_BYTES) {
      throw new HttpsError("invalid-argument", "Mỗi hình ảnh Chat tối đa 15 MB.");
    }
    if (kind === "video" && size > MAX_CHAT_VIDEO_BYTES) {
      throw new HttpsError("invalid-argument", "Mỗi video Chat tối đa 100 MB.");
    }
    if (kind === "file" && size > MAX_CHAT_FILE_BYTES) {
      throw new HttpsError("invalid-argument", "Mỗi tệp Chat tối đa 50 MB.");
    }
    if (customMetadata.uploaderUid !== senderUid
      || customMetadata.conversationId !== conversationId
      || customMetadata.uploadId !== clientMessageId
      || customMetadata.kind !== kind) {
      throw new HttpsError("permission-denied", "Thông tin xác thực tệp Chat không hợp lệ.");
    }

    validated.push({
      storagePath,
      name: sanitizeChatFileName(
        raw.name || metadata?.name?.split("/").pop(),
        kind === "video" ? "video" : kind === "file" ? "tep-dinh-kem" : "hinh-anh"
      ),
      contentType,
      kind,
      size,
      width: Math.max(0, Math.round(Number(raw.width || 0))),
      height: Math.max(0, Math.round(Number(raw.height || 0))),
      duration: Math.max(0, Math.round(Number(raw.duration || 0) * 100) / 100)
    });
  }
  return validated;
}

function sanitizedChatProfile(snapshot) {
  const data = snapshot.data() || {};
  const role = ["admin", "supervisor", "employee"].includes(data.role)
    ? data.role
    : "employee";
  return {
    uid: snapshot.id,
    name: sanitizePushText(data.name, data.email || "Tài khoản", 120),
    email: sanitizePushText(data.email, "", 180),
    role
  };
}


function chatUserConversationRef(uid, conversationId) {
  return db.doc(`${CHAT_USER_CONVERSATIONS_COLLECTION}/${uid}/conversations/${conversationId}`);
}

function normalizeChatConversationSummary(data = {}, conversationId = "") {
  const participantIds = Array.isArray(data.participantIds)
    ? data.participantIds.filter((uid) => typeof uid === "string" && uid.trim())
    : [];

  return {
    id: String(data.id || conversationId || ""),
    participantIds,
    participantNames: data.participantNames && typeof data.participantNames === "object"
      ? data.participantNames
      : {},
    participantRoles: data.participantRoles && typeof data.participantRoles === "object"
      ? data.participantRoles
      : {},
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
    lastMessage: typeof data.lastMessage === "string" ? data.lastMessage : "",
    lastMessageAt: data.lastMessageAt || null,
    lastSenderId: typeof data.lastSenderId === "string" ? data.lastSenderId : "",
    lastMessageId: typeof data.lastMessageId === "string" ? data.lastMessageId : "",
    messageCount: Math.max(0, Number(data.messageCount || 0)),
    unreadCounts: data.unreadCounts && typeof data.unreadCounts === "object"
      ? data.unreadCounts
      : {},
    readAtBy: data.readAtBy && typeof data.readAtBy === "object"
      ? data.readAtBy
      : {},
    lastReadMessageIdBy: data.lastReadMessageIdBy && typeof data.lastReadMessageIdBy === "object"
      ? data.lastReadMessageIdBy
      : {},
    historyClearedAt: data.historyClearedAt || null,
    historyClearedByUid: typeof data.historyClearedByUid === "string"
      ? data.historyClearedByUid
      : ""
  };
}

function setChatConversationIndexesInTransaction(transaction, conversationData, conversationId = "") {
  const summary = normalizeChatConversationSummary(conversationData, conversationId);
  summary.participantIds.forEach((uid) => {
    transaction.set(chatUserConversationRef(uid, summary.id), summary, { merge: false });
  });
}

function timestampToMillis(value) {
  if (!value) return null;
  if (typeof value.toMillis === "function") return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value.seconds === "number") {
    return value.seconds * 1000 + Math.floor(Number(value.nanoseconds || 0) / 1e6);
  }
  return null;
}

function serializeChatConversationSummary(data = {}, conversationId = "") {
  const summary = normalizeChatConversationSummary(data, conversationId);
  const readAtBy = Object.fromEntries(
    Object.entries(summary.readAtBy || {}).map(([uid, value]) => [uid, timestampToMillis(value)])
  );

  return {
    ...summary,
    createdAt: timestampToMillis(summary.createdAt),
    updatedAt: timestampToMillis(summary.updatedAt),
    lastMessageAt: timestampToMillis(summary.lastMessageAt),
    historyClearedAt: timestampToMillis(summary.historyClearedAt),
    readAtBy
  };
}

async function repairChatConversationIndex(uid, conversationDocs) {
  const indexCollection = db.collection(CHAT_USER_CONVERSATIONS_COLLECTION).doc(uid).collection("conversations");
  const existingSnapshot = await indexCollection.get();
  const desiredIds = new Set(conversationDocs.map((item) => item.id));
  const operations = [];

  conversationDocs.forEach((item) => {
    operations.push({
      type: "set",
      ref: indexCollection.doc(item.id),
      data: normalizeChatConversationSummary(item.data() || {}, item.id)
    });
  });

  existingSnapshot.docs.forEach((item) => {
    if (!desiredIds.has(item.id)) operations.push({ type: "delete", ref: item.ref });
  });

  for (let start = 0; start < operations.length; start += 400) {
    const batch = db.batch();
    operations.slice(start, start + 400).forEach((operation) => {
      if (operation.type === "delete") batch.delete(operation.ref);
      else batch.set(operation.ref, operation.data, { merge: false });
    });
    await batch.commit();
  }
}

function normalizeOptionalIsoDate(value, fieldName) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return "";

  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    throw new HttpsError("invalid-argument", `${fieldName} không đúng định dạng YYYY-MM-DD.`);
  }

  const [year, month, day] = text.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  const valid = parsed.getUTCFullYear() === year
    && parsed.getUTCMonth() === month - 1
    && parsed.getUTCDate() === day;

  if (!valid) {
    throw new HttpsError("invalid-argument", `${fieldName} không phải ngày hợp lệ.`);
  }

  return text;
}


async function assertWorkAssignmentHistoryDeletionAllowed() {
  const settingsSnap = await db.doc("appSettings/workOrderControls").get();
  if (settingsSnap.exists && settingsSnap.data()?.preventWorkOrderDeletion === true) {
    throw new HttpsError(
      "failed-precondition",
      "Chức năng xóa Phiếu công việc và Lịch sử giao việc đang bị khóa trong Cài đặt."
    );
  }
}

function normalizeHistoryDocumentId(value) {
  const historyId = typeof value === "string" ? value.trim() : "";
  if (!historyId || historyId.length > 180 || historyId.includes("/")) {
    throw new HttpsError("invalid-argument", "Mã Lịch sử giao việc không hợp lệ.");
  }
  return historyId;
}

function isAutomaticSupervisionLunchHistory(history = {}) {
  return history?.autoCreatedByWorkSupervision === true
    || history?.autoCreatedByHotelOvertime === true
    || history?.autoCreatedByShipOvertime === true
    || String(history?.historyType || "") === "automatic_lunch_break"
    || String(history?.source || "") === "work_supervision_auto_lunch"
    || String(history?.source || "") === "hotel_overtime_auto_lunch"
    || String(history?.source || "") === "ship_overtime_auto_lunch"
    || String(history?.workOrderId || "").startsWith("supervisionLunch_")
    || String(history?.workOrderId || "").startsWith("hotelOvertimeLunch_")
    || String(history?.workOrderId || "").startsWith("shipOvertimeLunch_");
}

function automaticLunchHistoryDeletionMarkerRef(historyId) {
  return db.doc(`workAssignmentHistoryDeletionMarkers/${historyId}`);
}

exports.deleteWorkAssignmentHistoryItem = onCall({
  region: REGION,
  timeoutSeconds: 30,
  memory: "256MiB",
  maxInstances: 10
}, async (request) => {
  const uid = assertAuthenticated(request);
  await assertAdmin(uid);
  await assertWorkAssignmentHistoryDeletionAllowed();

  const historyId = normalizeHistoryDocumentId(request.data?.historyId);
  const historyRef = db.doc(`workAssignmentHistory/${historyId}`);
  const historySnap = await historyRef.get();

  if (!historySnap.exists) {
    return { deleted: false, historyId };
  }

  const history = historySnap.data() || {};
  const batch = db.batch();

  // Riêng Phiếu nghỉ trưa tự động, lưu marker xóa thủ công để trigger/backfill
  // không được tự tạo lại dòng lịch sử sau khi Admin đã chủ động xóa.
  if (isAutomaticSupervisionLunchHistory(history)) {
    batch.set(automaticLunchHistoryDeletionMarkerRef(historyId), {
      historyId,
      workOrderId: String(history.workOrderId || ""),
      deletedByUid: uid,
      deletedAt: Timestamp.now(),
      reason: "manual_history_delete"
    }, { merge: true });
  }

  batch.delete(historyRef);
  await batch.commit();
  return { deleted: true, historyId };
});

exports.deleteAllWorkAssignmentHistory = onCall({
  region: REGION,
  timeoutSeconds: 120,
  memory: "256MiB",
  maxInstances: 3
}, async (request) => {
  const uid = assertAuthenticated(request);
  await assertAdmin(uid);
  await assertWorkAssignmentHistoryDeletionAllowed();

  let deletedCount = 0;

  while (true) {
    // Dùng tối đa 200 dòng để batch vẫn dưới giới hạn 500 writes kể cả khi
    // mỗi dòng Nghỉ trưa tự động cần thêm một marker xóa thủ công.
    const snapshot = await db.collection("workAssignmentHistory").limit(200).get();
    if (snapshot.empty) break;

    const batch = db.batch();
    snapshot.docs.forEach((item) => {
      const history = item.data() || {};
      if (isAutomaticSupervisionLunchHistory(history)) {
        batch.set(automaticLunchHistoryDeletionMarkerRef(item.id), {
          historyId: item.id,
          workOrderId: String(history.workOrderId || ""),
          deletedByUid: uid,
          deletedAt: Timestamp.now(),
          reason: "manual_delete_all_history"
        }, { merge: true });
      }
      batch.delete(item.ref);
    });
    await batch.commit();
    deletedCount += snapshot.size;
  }

  return { deletedCount };
});

function firestoreTimestampOrNull(value) {
  if (!value) return null;
  if (value instanceof Timestamp) return value;
  if (typeof value.toDate === "function") {
    const date = value.toDate();
    if (date instanceof Date && Number.isFinite(date.getTime())) return Timestamp.fromDate(date);
  }
  if (value instanceof Date && Number.isFinite(value.getTime())) return Timestamp.fromDate(value);
  return null;
}

function earliestTimestamp(values = []) {
  return values
    .map(firestoreTimestampOrNull)
    .filter(Boolean)
    .sort((left, right) => left.toMillis() - right.toMillis())[0] || null;
}

async function ensureInitialWorkAssignmentHistory(workOrderId, beforeData, afterData) {
  if (!workOrderId || !afterData || afterData.status !== "dispatched") return;
  if (beforeData?.status === "dispatched") return;

  const isAutomaticSupervisionLunch = afterData.autoCreatedByWorkSupervision === true
    || String(workOrderId || "").startsWith("supervisionLunch_");
  const isHotelOvertimeLunch = afterData.autoCreatedByHotelOvertime === true
    || String(workOrderId || "").startsWith("hotelOvertimeLunch_");
  const isShipOvertimeLunch = afterData.autoCreatedByShipOvertime === true
    || String(workOrderId || "").startsWith("shipOvertimeLunch_");
  const isAutomaticLunch = isAutomaticSupervisionLunch || isHotelOvertimeLunch || isShipOvertimeLunch;

  // Nếu Admin đã chủ động xóa dòng lịch sử của Phiếu nghỉ trưa tự động thì tuyệt đối
  // không được tự tạo lại ở các lần backfill/trigger sau. Marker chỉ được ghi bởi
  // Cloud Function xóa lịch sử và không phụ thuộc vào việc Phiếu gốc còn tồn tại.
  const deterministicHistoryId = `initial_${workOrderId}`.slice(0, 180);
  if (isAutomaticLunch) {
    const deletionMarker = await db.doc(`workAssignmentHistoryDeletionMarkers/${deterministicHistoryId}`).get();
    if (deletionMarker.exists) return;
  }

  // Nếu client đã ghi lịch sử trong cùng batch thì không tạo thêm dòng trùng.
  const existing = await db.collection("workAssignmentHistory")
    .where("workOrderId", "==", workOrderId)
    .limit(1)
    .get();
  if (!existing.empty) return;

  const taskSnapshot = await db.collection("tasks")
    .where("workOrderId", "==", workOrderId)
    .get();
  if (taskSnapshot.empty) return;

  const recipients = new Map();
  const taskIds = [];
  const taskAssignments = [];
  const taskNames = new Set();
  const taskCreatedAtValues = [];
  const dispatchedAtValues = [];
  let assignedByUid = typeof afterData.createdByUid === "string" ? afterData.createdByUid : "";
  let assignedByName = typeof afterData.createdByName === "string" ? afterData.createdByName : "Admin";

  taskSnapshot.docs.forEach((item) => {
    const task = item.data() || {};
    taskIds.push(item.id);
    taskCreatedAtValues.push(task.createdAt);
    dispatchedAtValues.push(task.dispatchedAt);

    const employeeUid = typeof task.assignedToUid === "string" ? task.assignedToUid.trim() : "";
    if (employeeUid) {
      const employeeName = typeof task.assignedToName === "string" && task.assignedToName.trim()
        ? task.assignedToName.trim()
        : "Nhân viên";
      if (!recipients.has(employeeUid)) recipients.set(employeeUid, employeeName);

      const taskName = typeof task.title === "string" ? task.title.trim() : "";
      if (taskName) {
        taskNames.add(taskName);
        taskAssignments.push({
          taskId: item.id,
          taskName,
          employeeUid,
          employeeName
        });
      }
    }

    if (!assignedByUid && typeof task.assignedByUid === "string") assignedByUid = task.assignedByUid;
    if ((!assignedByName || assignedByName === "Admin") && typeof task.assignedByName === "string" && task.assignedByName.trim()) {
      assignedByName = task.assignedByName.trim();
    }
  });

  if (!recipients.size) return;

  const workOrderCreatedAt = firestoreTimestampOrNull(afterData.createdAt)
    || earliestTimestamp(taskCreatedAtValues)
    || Timestamp.now();
  const assignedAt = earliestTimestamp(dispatchedAtValues)
    || firestoreTimestampOrNull(afterData.updatedAt)
    || Timestamp.now();
  const historyId = deterministicHistoryId;
  const historyRef = db.doc(`workAssignmentHistory/${historyId}`);

  // Kiểm tra deterministic ID thêm lần cuối để an toàn khi nhiều trigger chạy gần nhau.
  const deterministicSnap = await historyRef.get();
  if (deterministicSnap.exists) return;

  await historyRef.set({
    id: historyId,
    workOrderId,
    workOrderName: typeof afterData.name === "string" && afterData.name.trim()
      ? afterData.name.trim()
      : "Phiếu công việc",
    workOrderCreatedAt,
    assignedAt,
    assignedByUid: assignedByUid || "system",
    assignedByName: assignedByName || "Admin",
    assignedEmployeeUids: Array.from(recipients.keys()),
    assignedEmployeeNames: Array.from(recipients.values()),
    taskIds,
    taskNames: Array.from(taskNames),
    taskAssignments,
    taskCount: Math.max(1, Number(afterData.taskCount || taskIds.length || 1)),
    source: isAutomaticSupervisionLunch
      ? "work_supervision_auto_lunch"
      : isHotelOvertimeLunch
        ? "hotel_overtime_auto_lunch"
        : isShipOvertimeLunch
          ? "ship_overtime_auto_lunch"
          : (beforeData?.status === "draft" ? "draft_dispatched" : "created_and_dispatched"),
    historyType: isAutomaticLunch ? "automatic_lunch_break" : "assignment",
    autoCreatedByWorkSupervision: isAutomaticSupervisionLunch,
    autoCreatedByHotelOvertime: isHotelOvertimeLunch,
    autoCreatedByShipOvertime: isShipOvertimeLunch,
    sourceHotelTaskId: isHotelOvertimeLunch ? String(afterData.sourceHotelTaskId || "") : "",
    sourceShipTaskId: isShipOvertimeLunch ? String(afterData.sourceShipTaskId || "") : "",
    workSupervisionCycleId: isAutomaticSupervisionLunch
      ? String(afterData.workSupervisionCycleId || "")
      : "",
    ensuredByServer: true
  }, { merge: false });
}

exports.ensureWorkAssignmentHistoryOnDispatch = onDocumentWritten({
  document: "workOrders/{workOrderId}",
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 20
}, async (event) => {
  const afterSnapshot = event.data?.after;
  if (!afterSnapshot?.exists) return;

  const beforeSnapshot = event.data?.before;
  const beforeData = beforeSnapshot?.exists ? beforeSnapshot.data() : null;
  const afterData = afterSnapshot.data() || {};

  await ensureInitialWorkAssignmentHistory(
    event.params.workOrderId,
    beforeData,
    afterData
  );
});

exports.backfillAutomaticLunchBreakAssignmentHistory = onCall({
  region: REGION,
  timeoutSeconds: 120,
  memory: "256MiB",
  maxInstances: 3
}, async (request) => {
  const uid = assertAuthenticated(request);
  await assertAdmin(uid);

  // Bổ sung các Phiếu nghỉ trưa tự động đã tồn tại trước bản cập nhật này.
  // ensureInitialWorkAssignmentHistory tự kiểm tra trùng và marker xóa thủ công,
  // nên lịch sử mà Admin đã xóa sẽ không bao giờ bị backfill tạo lại.
  const snapshot = await db.collection("workOrders")
    .where("autoCreatedByWorkSupervision", "==", true)
    .get();

  let processedCount = 0;
  for (let start = 0; start < snapshot.docs.length; start += 60) {
    const slice = snapshot.docs.slice(start, start + 60);
    await Promise.all(slice.map(async (item) => {
      const workOrder = item.data() || {};
      if (String(workOrder.status || "") !== "dispatched") return;
      await ensureInitialWorkAssignmentHistory(item.id, null, workOrder);
      processedCount += 1;
    }));
  }

  return { scannedCount: snapshot.size, processedCount };
});


const INVALID_TASK_HISTORY_MIN_FAST_PERCENT = 15;

function taskHasTimeExtensionForInvalidHistory(task = {}) {
  const extensions = Array.isArray(task.timeExtensions) ? task.timeExtensions : [];
  return Number(task.timeExtensionTotalMinutes || 0) > 0
    || Number(task.timeExtensionCount || 0) > 0
    || extensions.some((item) => Number(item?.minutes || 0) > 0);
}

function invalidTaskHistoryFastPercent(task = {}) {
  const deadlineMinutes = Number(task.deadlineMinutes || 0);
  const differenceMinutes = Number(task.differenceMinutes || 0);
  if (deadlineMinutes <= 0 || differenceMinutes <= 0) return 0;
  return Number(((differenceMinutes / deadlineMinutes) * 100).toFixed(1));
}

function shouldRecordInvalidTaskHistory(task = {}) {
  if (String(task.status || "") !== "completed") return false;
  if (String(task.resultType || "") !== "faster") return false;
  if (task.isLunchBreak === true || task.isHotel === true) return false;
  if (taskHasTimeExtensionForInvalidHistory(task)) return false;

  return invalidTaskHistoryFastPercent(task) >= INVALID_TASK_HISTORY_MIN_FAST_PERCENT;
}

function invalidTaskHistoryCompletedAt(task = {}) {
  const direct = firestoreTimestampOrNull(task.approvedAt)
    || firestoreTimestampOrNull(task.adminEndedAt)
    || firestoreTimestampOrNull(task.submittedAt);
  if (direct) return direct;

  // Dữ liệu cũ có thể thiếu approvedAt/submittedAt. Dùng mốc bắt đầu + thời gian
  // thực tế để có completedAt ổn định, tránh tạo bản ghi trùng ở mỗi lần backfill.
  const startedAt = firestoreTimestampOrNull(task.queueStartAt)
    || firestoreTimestampOrNull(task.dispatchedAt)
    || firestoreTimestampOrNull(task.createdAt);
  const actualMinutes = Math.max(0, Number(task.actualMinutes || 0));
  if (startedAt) return Timestamp.fromMillis(startedAt.toMillis() + (actualMinutes * 60000));

  return Timestamp.fromMillis(0);
}

async function upsertInvalidTaskHistory(taskId, task = {}) {
  if (!taskId || !shouldRecordInvalidTaskHistory(task)) return false;

  const completedAt = invalidTaskHistoryCompletedAt(task);
  const completedAtMs = completedAt.toMillis();
  const historyId = `${String(taskId)}_${completedAtMs}`.slice(0, 180);
  const ref = db.doc(`invalidTaskHistory/${historyId}`);
  const differencePercent = invalidTaskHistoryFastPercent(task);

  await ref.set({
    id: historyId,
    taskId: String(taskId),
    taskName: typeof task.title === "string" && task.title.trim() ? task.title.trim() : "Công việc",
    workOrderId: typeof task.workOrderId === "string" ? task.workOrderId : "",
    workOrderName: typeof task.workOrderName === "string" && task.workOrderName.trim()
      ? task.workOrderName.trim()
      : "Phiếu công việc",
    employeeUid: typeof task.assignedToUid === "string" ? task.assignedToUid : "",
    employeeName: typeof task.assignedToName === "string" && task.assignedToName.trim()
      ? task.assignedToName.trim()
      : "Nhân viên",
    actualMinutes: Math.max(0, Number(task.actualMinutes || 0)),
    deadlineMinutes: Math.max(0, Number(task.deadlineMinutes || 0)),
    differenceMinutes: Math.max(0, Number(task.differenceMinutes || 0)),
    differencePercent,
    completedType: task.isShip === true ? "ship" : "normal",
    completedAt,
    recordedAt: Timestamp.now(),
    source: task.adminEndedAt ? "admin_ended" : "completed_result"
  }, { merge: true });

  return true;
}

async function syncInvalidTaskHistoryForCompletedTask(taskId, task = {}) {
  const existingSnapshot = await db.collection("invalidTaskHistory").where("taskId", "==", String(taskId)).get();

  if (!shouldRecordInvalidTaskHistory(task)) {
    if (existingSnapshot.empty) return false;
    const batch = db.batch();
    existingSnapshot.docs.forEach((item) => batch.delete(item.ref));
    await batch.commit();
    return true;
  }

  const completedAt = invalidTaskHistoryCompletedAt(task);
  const expectedHistoryId = `${String(taskId)}_${completedAt.toMillis()}`.slice(0, 180);
  await upsertInvalidTaskHistory(taskId, task);

  const staleDocs = existingSnapshot.docs.filter((item) => item.id !== expectedHistoryId);
  if (staleDocs.length) {
    const batch = db.batch();
    staleDocs.forEach((item) => batch.delete(item.ref));
    await batch.commit();
  }
  return true;
}

exports.ensureInvalidTaskHistoryOnCompletion = onDocumentWritten({
  document: "tasks/{taskId}",
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 20
}, async (event) => {
  const afterSnapshot = event.data?.after;
  if (!afterSnapshot?.exists) return;

  const after = afterSnapshot.data() || {};
  if (String(after.status || "") !== "completed") return;

  const before = event.data?.before?.exists ? event.data.before.data() : null;
  if (isPhotoMetadataOnlyUpdate(before, after)) return;

  // Đồng bộ ở mọi lần ghi khi task đã hoàn thành, không chỉ lúc chuyển trạng thái.
  // Nhờ vậy khi Admin sửa “Thời gian thực tế”, Lịch sử công việc không hợp lệ
  // sẽ tự cập nhật hoặc tự gỡ nếu kết quả mới không còn nhanh hơn >= 15%.
  await syncInvalidTaskHistoryForCompletedTask(event.params.taskId, after);
});

exports.backfillInvalidTaskHistory = onCall({
  region: REGION,
  timeoutSeconds: 120,
  memory: "256MiB",
  maxInstances: 3
}, async (request) => {
  const uid = assertAuthenticated(request);
  await assertAdmin(uid);

  const snapshot = await db.collection("tasks").where("status", "==", "completed").get();
  let createdCount = 0;

  for (let start = 0; start < snapshot.docs.length; start += 80) {
    const slice = snapshot.docs.slice(start, start + 80);
    const results = await Promise.all(slice.map(async (item) => {
      const task = item.data() || {};
      if (!shouldRecordInvalidTaskHistory(task)) return false;
      return upsertInvalidTaskHistory(item.id, task);
    }));
    createdCount += results.filter(Boolean).length;
  }

  return {
    scannedCount: snapshot.size,
    qualifyingCount: createdCount,
    minFastPercent: INVALID_TASK_HISTORY_MIN_FAST_PERCENT
  };
});


function normalizeInvalidTaskHistoryDocumentId(value) {
  const historyId = typeof value === "string" ? value.trim() : "";
  if (!historyId || historyId.length > 180 || historyId.includes("/")) {
    throw new HttpsError("invalid-argument", "Mã Lịch sử công việc không hợp lệ.");
  }
  return historyId;
}

function invalidConversionMediaStoragePaths(task = {}) {
  const paths = new Set();
  const items = [
    ...(Array.isArray(task.photos) ? task.photos : []),
    ...(Array.isArray(task.workPhotos) ? task.workPhotos : [])
  ];

  items.forEach((photo) => {
    if (!photo || typeof photo !== "object") return;
    const direct = [photo.storagePath, photo.fullPath, photo.path]
      .find((value) => typeof value === "string" && value.trim());
    if (direct) {
      paths.add(direct.trim());
      return;
    }

    const url = typeof photo.url === "string" ? photo.url : "";
    if (!url.includes("/o/")) return;
    try {
      const encodedPath = url.split("/o/")[1]?.split("?")[0] || "";
      const decoded = decodeURIComponent(encodedPath);
      if (decoded) paths.add(decoded);
    } catch (error) {
      console.warn("Không đọc được đường dẫn ảnh khi chuyển công việc không hợp lệ:", error);
    }
  });

  return [...paths];
}

async function deleteInvalidConversionMediaBestEffort(task = {}) {
  const paths = invalidConversionMediaStoragePaths(task);
  if (!paths.length) return;

  const bucket = getAdminStorage().bucket();
  await Promise.all(paths.map(async (storagePath) => {
    try {
      await bucket.file(storagePath).delete({ ignoreNotFound: true });
    } catch (error) {
      const code = Number(error?.code || 0);
      if (code === 404) return;
      console.error("Không xóa được ảnh của công việc đã chuyển:", storagePath, error);
    }
  }));
}

// A completed lunch entry is an accounting record, not an assignment. In
// particular, never write notifications or end the employee's current task.
exports.createCompletedLunchBreaks = onCall({
  region: REGION,
  secrets: [workOrderSettingsPassword],
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 10
}, async (request) => {
  const adminUid = assertAuthenticated(request);
  const adminProfile = await assertAdmin(adminUid);
  const secret = workOrderSettingsPassword.value();
  if (!secret) throw new HttpsError("failed-precondition", "Chưa cấu hình mật khẩu Cài đặt trên máy chủ.");
  verifyAuthorizationToken(request.data?.authorizationToken, adminUid, secret);
  let input;
  try { input = parseManualLunch(request.data); }
  catch (error) { throw new HttpsError("invalid-argument", error.message); }
  const now = Timestamp.now();
  if (input.atMs > now.toMillis()) {
    throw new HttpsError("invalid-argument", "Chỉ được tạo Phiếu nghỉ trưa vào thời điểm hiện tại hoặc quá khứ.");
  }
  const key = crypto.createHash("sha256").update(`${adminUid}:${input.requestId}`).digest("hex");
  const receiptRef = db.doc(`manualLunchRequests/${key}`);
  const fingerprint = JSON.stringify([input.date, input.time, input.minutes, input.employeeUids]);
  return db.runTransaction(async (transaction) => {
    const receipt = await transaction.get(receiptRef);
    if (receipt.exists) {
      const previous = receipt.data();
      if (previous.fingerprint !== fingerprint) throw new HttpsError("already-exists", "Mã yêu cầu đã được sử dụng cho nội dung khác.");
      return { createdCount: previous.createdCount, alreadyCreated: true };
    }
    const employees = await transaction.getAll(...input.employeeUids.map((uid) => db.doc(`users/${uid}`)));
    if (employees.some((employee) => !employee.exists || employee.data()?.role !== "employee")) {
      throw new HttpsError("failed-precondition", "Có nhân viên không còn tồn tại hoặc không còn là tài khoản nhân viên. Vui lòng chọn lại.");
    }
    const at = Timestamp.fromMillis(input.atMs);
    const adminName = String(adminProfile.name || "Admin").slice(0, 120);
    employees.forEach((employee) => {
      const suffix = crypto.createHash("sha256").update(employee.id).digest("hex").slice(0, 24);
      const id = `manualLunch_${key}_${suffix}`;
      const records = manualLunchDocuments({
        id, employee: { uid: employee.id, name: String(employee.data().name || "Nhân viên").slice(0, 120) },
        adminUid, adminName, at, recordedAt: now, date: input.date,
        minutes: input.minutes, result: completedLunchResultFields(input.minutes)
      });
      transaction.create(db.doc(`workOrders/${id}`), records.workOrder);
      transaction.create(db.doc(`tasks/${id}`), records.task);
    });
    transaction.create(receiptRef, {
      fingerprint, createdCount: employees.length, recordedAt: now, recordedByUid: adminUid
    });
    return { createdCount: employees.length, alreadyCreated: false };
  });
});

function completedLunchResultFields(actualMinutes) {
  const actual = Math.max(0, Math.trunc(Number(actualMinutes || 0)));
  const deadline = WORK_SUPERVISION_LUNCH_TOTAL_MINUTES;
  if (actual < deadline) {
    const differenceMinutes = deadline - actual;
    return {
      resultType: "faster",
      differenceMinutes,
      differencePercent: Number(((differenceMinutes / deadline) * 100).toFixed(1))
    };
  }
  if (actual > deadline) {
    const differenceMinutes = actual - deadline;
    return {
      resultType: "slower",
      differenceMinutes,
      differencePercent: Number(((differenceMinutes / actual) * 100).toFixed(1))
    };
  }
  return { resultType: "on_time", differenceMinutes: 0, differencePercent: 0 };
}

exports.convertInvalidTaskHistoryToLunchBreak = onCall({
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 10
}, async (request) => {
  const adminUid = assertAuthenticated(request);
  const adminProfile = await assertAdmin(adminUid);
  await assertWorkAssignmentHistoryDeletionAllowed();

  const historyId = normalizeInvalidTaskHistoryDocumentId(request.data?.historyId);
  const historyRef = db.doc(`invalidTaskHistory/${historyId}`);
  const historySnapshot = await historyRef.get();
  if (!historySnapshot.exists) {
    throw new HttpsError("not-found", "Không tìm thấy Lịch sử công việc không hợp lệ.");
  }

  const initialHistory = historySnapshot.data() || {};
  if (initialHistory.convertedAt) {
    return {
      converted: true,
      alreadyConverted: true,
      actualMinutes: Math.max(0, Math.trunc(Number(initialHistory.actualMinutes || 0))),
      lunchTaskId: initialHistory.convertedLunchTaskId || "",
      lunchWorkOrderId: initialHistory.convertedLunchWorkOrderId || ""
    };
  }

  const sourceTaskId = typeof initialHistory.taskId === "string" ? initialHistory.taskId.trim() : "";
  const sourceTaskRef = sourceTaskId ? db.doc(`tasks/${sourceTaskId}`) : null;
  const sourceTaskSnapshot = sourceTaskRef ? await sourceTaskRef.get() : null;
  const initialSourceTask = sourceTaskSnapshot?.exists ? sourceTaskSnapshot.data() || {} : null;
  const sourceWorkOrderId = String(
    initialSourceTask?.workOrderId || initialHistory.workOrderId || ""
  ).trim();

  let groupSnapshots = [];
  if (sourceWorkOrderId && sourceWorkOrderId !== "legacy") {
    const querySnapshot = await db.collection("tasks").where("workOrderId", "==", sourceWorkOrderId).get();
    groupSnapshots = querySnapshot.docs;
  } else if (sourceTaskSnapshot?.exists) {
    groupSnapshots = [sourceTaskSnapshot];
  }

  const now = Timestamp.now();
  const adminName = String(adminProfile?.name || request.auth?.token?.email || "Admin").slice(0, 120);
  const deterministicKey = crypto.createHash("sha256").update(historyId).digest("hex").slice(0, 22);
  const lunchWorkOrderId = `invalidLunchOrder_${deterministicKey}`;
  const lunchTaskId = `invalidLunchTask_${deterministicKey}`;
  const lunchWorkOrderRef = db.doc(`workOrders/${lunchWorkOrderId}`);
  const lunchTaskRef = db.doc(`tasks/${lunchTaskId}`);
  const sourceWorkOrderRef = sourceWorkOrderId && sourceWorkOrderId !== "legacy"
    ? db.doc(`workOrders/${sourceWorkOrderId}`)
    : null;

  const transactionResult = await db.runTransaction(async (transaction) => {
    const currentHistorySnapshot = await transaction.get(historyRef);
    if (!currentHistorySnapshot.exists) {
      throw new HttpsError("not-found", "Dòng Lịch sử công việc không hợp lệ đã không còn tồn tại.");
    }
    const history = currentHistorySnapshot.data() || {};
    if (history.convertedAt) {
      return {
        alreadyConverted: true,
        actualMinutes: Math.max(0, Math.trunc(Number(history.actualMinutes || 0))),
        sourceTask: null,
        sourceTaskDeleted: false
      };
    }

    const sourceSnapshot = sourceTaskRef ? await transaction.get(sourceTaskRef) : null;
    const sourceTask = sourceSnapshot?.exists ? sourceSnapshot.data() || {} : null;

    const currentGroupSnapshots = [];
    for (const item of groupSnapshots) {
      if (sourceTaskRef && item.id === sourceTaskRef.id) continue;
      const current = await transaction.get(item.ref);
      if (current.exists) currentGroupSnapshots.push(current);
    }

    const sourceWorkOrderSnapshot = sourceWorkOrderRef
      ? await transaction.get(sourceWorkOrderRef)
      : null;

    const employeeUid = String(history.employeeUid || sourceTask?.assignedToUid || "").trim();
    const employeeName = String(history.employeeName || sourceTask?.assignedToName || "Nhân viên").trim() || "Nhân viên";
    if (!employeeUid) {
      throw new HttpsError("failed-precondition", "Dòng lịch sử thiếu nhân viên nên không thể tạo Phiếu nghỉ trưa.");
    }

    const actualMinutes = Math.max(0, Math.trunc(Number(
      history.actualMinutes ?? sourceTask?.actualMinutes ?? 0
    )));
    const completedAt = firestoreTimestampOrNull(history.completedAt)
      || (sourceTask ? invalidTaskHistoryCompletedAt(sourceTask) : null)
      || now;
    const completedAtMs = completedAt.toMillis();
    const startedAtMs = Math.max(0, completedAtMs - (actualMinutes * 60 * 1000));
    const startedAt = Timestamp.fromMillis(startedAtMs);
    const deadlineAt = Timestamp.fromMillis(startedAtMs + (WORK_SUPERVISION_LUNCH_TOTAL_MINUTES * 60 * 1000));
    const taskDate = supervisionDateKey(new Date(completedAtMs));
    const result = completedLunchResultFields(actualMinutes);
    const workOrderName = `Phiếu nghỉ trưa - ${employeeName}`.slice(0, 180);

    if (sourceSnapshot?.exists && sourceTaskRef) {
      transaction.delete(sourceTaskRef);
    }

    const remainingGroup = currentGroupSnapshots
      .filter((item) => item.id !== sourceTaskId)
      .sort((left, right) => Number(left.data()?.rowIndex ?? 0) - Number(right.data()?.rowIndex ?? 0));

    remainingGroup.forEach((item, index) => {
      transaction.update(item.ref, {
        rowIndex: index,
        workOrderTaskCount: remainingGroup.length
      });
    });

    if (sourceWorkOrderRef && sourceWorkOrderSnapshot?.exists) {
      if (remainingGroup.length === 0) {
        transaction.delete(sourceWorkOrderRef);
      } else {
        transaction.update(sourceWorkOrderRef, { taskCount: remainingGroup.length });
      }
    }

    transaction.set(lunchWorkOrderRef, {
      id: lunchWorkOrderId,
      name: workOrderName,
      createdByUid: adminUid,
      createdByName: adminName,
      createdAt: startedAt,
      taskCount: 1,
      status: "dispatched",
      convertedFromInvalidTaskHistoryId: historyId,
      convertedFromTaskId: sourceTaskId
    }, { merge: false });

    transaction.set(lunchTaskRef, {
      id: lunchTaskId,
      title: "Phiếu nghỉ trưa",
      description: `Được Admin chuyển từ công việc không hợp lệ “${String(history.taskName || sourceTask?.title || "Công việc").trim()}”. Thời gian nghỉ được lấy đúng theo thời gian thực tế đã ghi nhận: ${actualMinutes} phút.`,
      taskDate,
      assignedToUid: employeeUid,
      assignedToName: employeeName,
      assignedByUid: adminUid,
      assignedByName: adminName,
      workOrderId: lunchWorkOrderId,
      workOrderName,
      workOrderTaskCount: 1,
      rowIndex: 0,
      createdAt: startedAt,
      deadlineMinutes: WORK_SUPERVISION_LUNCH_TOTAL_MINUTES,
      isLunchBreak: true,
      isHotel: false,
      isShip: false,
      hotelPetCount: 0,
      hotelAllowedMinutes: 0,
      deadlineAt,
      dispatchedAt: startedAt,
      queueStartAt: startedAt,
      pauseStartedAt: null,
      remainingMsAtPause: null,
      accumulatedWorkedMs: 0,
      submittedAt: completedAt,
      approvedAt: completedAt,
      status: "completed",
      actualMinutes,
      resultType: result.resultType,
      differenceMinutes: result.differenceMinutes,
      differencePercent: result.differencePercent,
      workPhotos: [],
      workPhotoCount: 0,
      lastWorkPhotoUploadedAt: null,
      photoRequired: false,
      requiredPhotoCount: 0,
      photos: [],
      photoCount: 0,
      lastPhotoUploadedAt: null,
      convertedFromInvalidTaskHistoryId: historyId,
      convertedFromTaskId: sourceTaskId,
      convertedAt: now,
      convertedByUid: adminUid,
      convertedByName: adminName
    }, { merge: false });

    transaction.update(historyRef, {
      convertedAt: now,
      convertedByUid: adminUid,
      convertedByName: adminName,
      convertedLunchTaskId: lunchTaskId,
      convertedLunchWorkOrderId: lunchWorkOrderId,
      conversionType: "completed_lunch_break",
      sourceTaskDeleted: Boolean(sourceSnapshot?.exists)
    });

    return {
      alreadyConverted: false,
      actualMinutes,
      sourceTask,
      sourceTaskDeleted: Boolean(sourceSnapshot?.exists),
      deletedSourceWorkOrder: Boolean(sourceWorkOrderSnapshot?.exists && remainingGroup.length === 0)
    };
  });

  if (transactionResult.sourceTask) {
    await deleteInvalidConversionMediaBestEffort(transactionResult.sourceTask);
  }

  return {
    converted: true,
    alreadyConverted: Boolean(transactionResult.alreadyConverted),
    actualMinutes: transactionResult.actualMinutes,
    sourceTaskDeleted: Boolean(transactionResult.sourceTaskDeleted),
    deletedSourceWorkOrder: Boolean(transactionResult.deletedSourceWorkOrder),
    lunchTaskId,
    lunchWorkOrderId
  };
});

exports.getEmployeeUnassignedTaskCount = onCall({
  region: REGION,
  timeoutSeconds: 30,
  memory: "256MiB",
  maxInstances: 30
}, async (request) => {
  assertAuthenticated(request);

  const dateScope = request.data?.dateScope && typeof request.data.dateScope === "object"
    ? request.data.dateScope
    : {};
  const from = normalizeOptionalIsoDate(dateScope.from, "Ngày bắt đầu");
  const to = normalizeOptionalIsoDate(dateScope.to, "Ngày kết thúc");

  if (from && to && from > to) {
    throw new HttpsError("invalid-argument", "Ngày bắt đầu không được lớn hơn ngày kết thúc.");
  }

  // Chỉ đọc các task còn ở trạng thái draft và chỉ lấy các trường ngày cần thiết.
  // Cách này cho kết quả giống ô Chưa giao việc của Admin nhưng không mở
  // quyền đọc nội dung task nháp cho tài khoản Nhân viên.
  const snapshot = await db.collection("tasks")
    .where("status", "==", "draft")
    .select("taskDate", "scheduledForDate")
    .get();

  let count = 0;
  snapshot.docs.forEach((item) => {
    const data = item.data() || {};
    const taskDate = typeof data.scheduledForDate === "string" && data.scheduledForDate.trim()
      ? data.scheduledForDate.trim()
      : (typeof data.taskDate === "string" ? data.taskDate.trim() : "");

    // Giống isTaskInDateFilter ở giao diện Admin: khi không chọn giới hạn
    // ngày thì tính cả task thiếu taskDate; khi đã lọc ngày thì task thiếu
    // ngày không được tính.
    if (!from && !to) {
      count += 1;
      return;
    }

    if (!taskDate) return;
    if (from && taskDate < from) return;
    if (to && taskDate > to) return;
    count += 1;
  });

  return { count };
});


exports.getChatUsers = onCall({
  region: REGION,
  timeoutSeconds: 30,
  memory: "256MiB",
  maxInstances: 20
}, async (request) => {
  const uid = assertAuthenticated(request);
  const currentUser = await db.doc(`users/${uid}`).get();
  if (!currentUser.exists) {
    throw new HttpsError("failed-precondition", "Tài khoản chưa có hồ sơ người dùng.");
  }

  const snapshot = await db.collection("users").limit(MAX_CHAT_USERS).get();
  const users = snapshot.docs
    .map(sanitizedChatProfile)
    .filter((item) => item.uid !== uid)
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));
  return { users };
});


exports.syncChatConversationIndex = onCall({
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 30
}, async (request) => {
  const uid = assertAuthenticated(request);
  const profileSnapshot = await db.doc(`users/${uid}`).get();
  if (!profileSnapshot.exists) {
    throw new HttpsError("failed-precondition", "Tài khoản chưa có hồ sơ người dùng.");
  }

  const profileRole = profileSnapshot.data()?.role;
  const includeAll = request.data?.includeAll === true && profileRole === "admin";
  const repairIndex = request.data?.repairIndex === true;

  const ownQuery = db.collection(CHAT_CONVERSATIONS_COLLECTION)
    .where("participantIds", "array-contains", uid)
    .limit(MAX_CHAT_CONVERSATIONS);

  const [ownSnapshot, allSnapshot] = await Promise.all([
    ownQuery.get(),
    includeAll
      ? db.collection(CHAT_CONVERSATIONS_COLLECTION).limit(MAX_CHAT_CONVERSATIONS).get()
      : Promise.resolve(null)
  ]);
  const resultSnapshot = allSnapshot || ownSnapshot;

  if (repairIndex) {
    await repairChatConversationIndex(uid, ownSnapshot.docs);
  }

  const conversations = resultSnapshot.docs
    .map((item) => serializeChatConversationSummary(item.data() || {}, item.id))
    .sort((a, b) => Number(b.lastMessageAt || b.updatedAt || 0) - Number(a.lastMessageAt || a.updatedAt || 0));

  return { conversations, indexed: ownSnapshot.size, mode: includeAll ? "admin" : "participant" };
});

exports.ensureChatConversation = onCall({
  region: REGION,
  timeoutSeconds: 30,
  memory: "256MiB",
  maxInstances: 30
}, async (request) => {
  const senderUid = assertAuthenticated(request);
  const recipientUid = typeof request.data?.recipientUid === "string"
    ? request.data.recipientUid.trim()
    : "";

  if (!recipientUid || recipientUid === senderUid) {
    throw new HttpsError("invalid-argument", "Người nhận Chat không hợp lệ.");
  }

  const [senderSnap, recipientSnap] = await Promise.all([
    db.doc(`users/${senderUid}`).get(),
    db.doc(`users/${recipientUid}`).get()
  ]);
  if (!senderSnap.exists || !recipientSnap.exists) {
    throw new HttpsError("not-found", "Không tìm thấy tài khoản Chat.");
  }

  const sender = sanitizedChatProfile(senderSnap);
  const recipient = sanitizedChatProfile(recipientSnap);
  const conversationId = chatConversationId(senderUid, recipientUid);
  const conversationRef = db.doc(`${CHAT_CONVERSATIONS_COLLECTION}/${conversationId}`);
  await db.runTransaction(async (transaction) => {
    const existing = await transaction.get(conversationRef);
    const now = Timestamp.now();
    const previous = existing.exists ? (existing.data() || {}) : {};
    const conversationData = {
      id: conversationId,
      participantIds: [senderUid, recipientUid].sort(),
      participantNames: {
        ...(previous.participantNames || {}),
        [senderUid]: sender.name,
        [recipientUid]: recipient.name
      },
      participantRoles: {
        ...(previous.participantRoles || {}),
        [senderUid]: sender.role,
        [recipientUid]: recipient.role
      },
      createdAt: previous.createdAt || now,
      updatedAt: previous.updatedAt || now,
      lastMessage: typeof previous.lastMessage === "string" ? previous.lastMessage : "",
      lastMessageAt: previous.lastMessageAt || null,
      lastSenderId: typeof previous.lastSenderId === "string" ? previous.lastSenderId : "",
      lastMessageId: typeof previous.lastMessageId === "string" ? previous.lastMessageId : "",
      messageCount: Math.max(0, Number(previous.messageCount || 0)),
      unreadCounts: {
        ...(previous.unreadCounts || {}),
        [senderUid]: Math.max(0, Number(previous.unreadCounts?.[senderUid] || 0)),
        [recipientUid]: Math.max(0, Number(previous.unreadCounts?.[recipientUid] || 0))
      },
      readAtBy: {
        ...(previous.readAtBy || {}),
        [senderUid]: previous.readAtBy?.[senderUid] || now,
        [recipientUid]: previous.readAtBy?.[recipientUid] || now
      },
      lastReadMessageIdBy: {
        ...(previous.lastReadMessageIdBy || {}),
        [senderUid]: previous.lastReadMessageIdBy?.[senderUid] || "",
        [recipientUid]: previous.lastReadMessageIdBy?.[recipientUid] || ""
      }
    };

    transaction.set(conversationRef, conversationData, { merge: true });
    setChatConversationIndexesInTransaction(transaction, conversationData, conversationId);
  });

  return { conversationId };
});

exports.sendChatMessage = onCall({
  region: REGION,
  timeoutSeconds: 60,
  memory: "512MiB",
  maxInstances: 40
}, async (request) => {
  const senderUid = assertAuthenticated(request);
  const recipientUid = typeof request.data?.recipientUid === "string"
    ? request.data.recipientUid.trim()
    : "";
  const text = sanitizeChatText(request.data?.text);
  const clientMessageId = sanitizeChatClientMessageId(request.data?.clientMessageId);

  if (!recipientUid || recipientUid === senderUid) {
    throw new HttpsError("invalid-argument", "Người nhận tin nhắn không hợp lệ.");
  }

  const conversationId = chatConversationId(senderUid, recipientUid);
  if (!conversationId) {
    throw new HttpsError("invalid-argument", "Không tạo được mã cuộc trò chuyện.");
  }

  const attachments = await validateChatAttachments(request.data?.attachments, {
    conversationId,
    senderUid,
    clientMessageId
  });
  if (!text && !attachments.length) {
    throw new HttpsError("invalid-argument", "Tin nhắn phải có nội dung hoặc tệp đính kèm.");
  }

  const mediaSummary = chatAttachmentSummary(attachments);
  const previewText = text || mediaSummary;
  const messageType = attachments.length
    ? (attachments.length === 1 ? attachments[0].kind : "attachments")
    : "text";

  const messageId = crypto
    .createHash("sha256")
    .update(`${senderUid}:${clientMessageId}`)
    .digest("hex")
    .slice(0, 40);

  const senderRef = db.doc(`users/${senderUid}`);
  const recipientRef = db.doc(`users/${recipientUid}`);
  const conversationRef = db.doc(`${CHAT_CONVERSATIONS_COLLECTION}/${conversationId}`);
  const messageRef = conversationRef.collection("messages").doc(messageId);
  const notificationRef = db.collection("notifications").doc();
  const now = Timestamp.now();

  const result = await db.runTransaction(async (transaction) => {
    const [senderSnap, recipientSnap, conversationSnap, messageSnap] = await Promise.all([
      transaction.get(senderRef),
      transaction.get(recipientRef),
      transaction.get(conversationRef),
      transaction.get(messageRef)
    ]);

    if (!senderSnap.exists || !recipientSnap.exists) {
      throw new HttpsError("not-found", "Không tìm thấy tài khoản gửi hoặc nhận tin nhắn.");
    }

    if (messageSnap.exists) {
      return { duplicate: true, conversationId, messageId };
    }

    const sender = sanitizedChatProfile(senderSnap);
    const recipient = sanitizedChatProfile(recipientSnap);
    const previous = conversationSnap.exists ? conversationSnap.data() || {} : {};
    const previousUnread = previous.unreadCounts && typeof previous.unreadCounts === "object"
      ? previous.unreadCounts
      : {};
    const previousReadAt = previous.readAtBy && typeof previous.readAtBy === "object"
      ? previous.readAtBy
      : {};
    const previousLastRead = previous.lastReadMessageIdBy && typeof previous.lastReadMessageIdBy === "object"
      ? previous.lastReadMessageIdBy
      : {};

    const unreadCounts = {
      ...previousUnread,
      [senderUid]: 0,
      [recipientUid]: Math.max(0, Number(previousUnread[recipientUid] || 0)) + 1
    };
    const readAtBy = {
      ...previousReadAt,
      [senderUid]: now
    };
    const lastReadMessageIdBy = {
      ...previousLastRead,
      [senderUid]: messageId
    };
    const participantIds = [senderUid, recipientUid].sort();
    const participantNames = {
      ...(previous.participantNames || {}),
      [senderUid]: sender.name,
      [recipientUid]: recipient.name
    };
    const participantRoles = {
      ...(previous.participantRoles || {}),
      [senderUid]: sender.role,
      [recipientUid]: recipient.role
    };

    const conversationData = {
      id: conversationId,
      participantIds,
      participantNames,
      participantRoles,
      createdAt: conversationSnap.exists ? (previous.createdAt || now) : now,
      updatedAt: now,
      lastMessage: previewText.slice(0, 240),
      lastMessageAt: now,
      lastSenderId: senderUid,
      lastMessageId: messageId,
      messageCount: Math.max(0, Number(previous.messageCount || 0)) + 1,
      unreadCounts,
      readAtBy,
      lastReadMessageIdBy
    };

    transaction.set(conversationRef, conversationData, { merge: true });
    setChatConversationIndexesInTransaction(transaction, conversationData, conversationId);

    transaction.create(messageRef, {
      id: messageId,
      conversationId,
      senderId: senderUid,
      receiverId: recipientUid,
      senderName: sender.name,
      text,
      attachments,
      messageType,
      clientMessageId,
      createdAt: now
    });

    transaction.create(notificationRef, {
      id: notificationRef.id,
      recipientUid,
      type: "chat_message",
      title: `Tin nhắn từ ${sender.name}`,
      message: previewText.slice(0, 400),
      taskId: null,
      taskTitle: null,
      chatConversationId: conversationId,
      chatSenderUid: senderUid,
      actorUid: senderUid,
      actorName: sender.name,
      createdAt: now,
      readAt: null
    });

    return { duplicate: false, conversationId, messageId };
  });

  return result;
});

exports.discardChatMediaUpload = onCall({
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 20
}, async (request) => {
  const senderUid = assertAuthenticated(request);
  const recipientUid = typeof request.data?.recipientUid === "string"
    ? request.data.recipientUid.trim()
    : "";
  const uploadId = sanitizeChatClientMessageId(request.data?.uploadId);
  if (!recipientUid || recipientUid === senderUid) {
    throw new HttpsError("invalid-argument", "Người nhận Chat không hợp lệ.");
  }
  const conversationId = chatConversationId(senderUid, recipientUid);
  const messageId = crypto
    .createHash("sha256")
    .update(`${senderUid}:${uploadId}`)
    .digest("hex")
    .slice(0, 40);
  const messageSnapshot = await db.doc(
    `${CHAT_CONVERSATIONS_COLLECTION}/${conversationId}/messages/${messageId}`
  ).get();
  if (messageSnapshot.exists) {
    throw new HttpsError("failed-precondition", "Tin nhắn đã được lưu nên không thể xóa tệp đính kèm.");
  }

  const prefix = `chat-media/${conversationId}/${senderUid}/${uploadId}/`;
  await getAdminStorage().bucket().deleteFiles({ prefix, force: true });
  return { deleted: true };
});

exports.markChatConversationRead = onCall({
  region: REGION,
  timeoutSeconds: 30,
  memory: "256MiB",
  maxInstances: 40
}, async (request) => {
  const uid = assertAuthenticated(request);
  const conversationId = typeof request.data?.conversationId === "string"
    ? request.data.conversationId.trim()
    : "";
  if (!conversationId || conversationId.length > 1200) {
    throw new HttpsError("invalid-argument", "Mã cuộc trò chuyện không hợp lệ.");
  }

  const conversationRef = db.doc(`${CHAT_CONVERSATIONS_COLLECTION}/${conversationId}`);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(conversationRef);
    if (!snapshot.exists) return;
    const data = snapshot.data() || {};
    const participants = Array.isArray(data.participantIds) ? data.participantIds : [];
    if (!participants.includes(uid)) {
      throw new HttpsError("permission-denied", "Bạn không thuộc cuộc trò chuyện này.");
    }

    const unreadCounts = {
      ...(data.unreadCounts || {}),
      [uid]: 0
    };
    const readAtBy = {
      ...(data.readAtBy || {}),
      [uid]: Timestamp.now()
    };
    const lastReadMessageIdBy = {
      ...(data.lastReadMessageIdBy || {}),
      [uid]: data.lastMessageId || data.lastReadMessageIdBy?.[uid] || ""
    };

    const updatedConversationData = {
      ...data,
      id: data.id || conversationId,
      unreadCounts,
      readAtBy,
      lastReadMessageIdBy
    };

    transaction.update(conversationRef, {
      unreadCounts,
      readAtBy,
      lastReadMessageIdBy
    });
    setChatConversationIndexesInTransaction(transaction, updatedConversationData, conversationId);
  });

  return { read: true };
});

async function deleteQueryInBatches(queryRef, batchSize = 400) {
  let deleted = 0;
  while (true) {
    const snapshot = await queryRef.limit(batchSize).get();
    if (snapshot.empty) break;
    const batch = db.batch();
    snapshot.docs.forEach((item) => batch.delete(item.ref));
    await batch.commit();
    deleted += snapshot.size;
    if (snapshot.size < batchSize) break;
  }
  return deleted;
}

exports.deleteChatConversation = onCall({
  region: REGION,
  timeoutSeconds: 120,
  memory: "512MiB",
  maxInstances: 10
}, async (request) => {
  const adminUid = assertAuthenticated(request);
  const adminProfile = await assertAdmin(adminUid);
  const conversationId = typeof request.data?.conversationId === "string"
    ? request.data.conversationId.trim()
    : "";
  if (!conversationId || conversationId.length > 1200) {
    throw new HttpsError("invalid-argument", "Mã cuộc trò chuyện không hợp lệ.");
  }

  const conversationRef = db.doc(`${CHAT_CONVERSATIONS_COLLECTION}/${conversationId}`);
  const snapshot = await conversationRef.get();
  if (!snapshot.exists) return { deleted: true, messageCount: 0 };
  const data = snapshot.data() || {};
  const participants = Array.isArray(data.participantIds) ? data.participantIds : [];
  const deletedMessages = await deleteQueryInBatches(conversationRef.collection("messages"));
  const deletedNotifications = await deleteQueryInBatches(
    db.collection("notifications").where("chatConversationId", "==", conversationId)
  );
  let deletedMedia = false;
  try {
    await getAdminStorage().bucket().deleteFiles({
      prefix: `chat-media/${conversationId}/`,
      force: true
    });
    deletedMedia = true;
  } catch (error) {
    console.error("Không xóa được tệp Chat trong Storage:", conversationId, error);
  }
  const clearedAt = Timestamp.now();
  const unreadCounts = Object.fromEntries(participants.map((uid) => [uid, 0]));
  const readAtBy = Object.fromEntries(participants.map((uid) => [uid, clearedAt]));
  const lastReadMessageIdBy = Object.fromEntries(participants.map((uid) => [uid, ""]));

  // Giữ lại document phòng Chat rỗng để các thiết bị đang mở không bị mất quyền
  // đọc đột ngột. Chỉ lịch sử tin nhắn và thông báo liên quan bị xóa.
  const clearedConversationData = {
    ...data,
    id: data.id || conversationId,
    participantIds: participants,
    lastMessage: "",
    lastMessageAt: null,
    lastSenderId: "",
    lastMessageId: "",
    messageCount: 0,
    unreadCounts,
    readAtBy,
    lastReadMessageIdBy,
    updatedAt: clearedAt,
    historyClearedAt: clearedAt,
    historyClearedByUid: adminUid
  };

  await conversationRef.set(clearedConversationData, { merge: true });

  const indexBatch = db.batch();
  participants.forEach((uid) => {
    indexBatch.set(
      chatUserConversationRef(uid, conversationId),
      normalizeChatConversationSummary(clearedConversationData, conversationId),
      { merge: false }
    );
  });
  await indexBatch.commit();

  await db.collection(CHAT_DELETION_LOGS_COLLECTION).add({
    conversationId,
    participantIds: participants,
    participantNames: data.participantNames || {},
    deletedMessageCount: deletedMessages,
    deletedNotificationCount: deletedNotifications,
    deletedMedia,
    deletedByUid: adminUid,
    deletedByName: sanitizePushText(adminProfile?.name, adminProfile?.email || "Admin", 120),
    deletedAt: FieldValue.serverTimestamp()
  });

  return { deleted: true, messageCount: deletedMessages, deletedNotifications, deletedMedia };
});


exports.sendPushForNotification = onDocumentCreated({
  document: "notifications/{notificationId}",
  region: REGION,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 20,
  retry: false
}, async (event) => {
  const notification = event.data?.data();
  if (!notification) return;

  const recipientUid = typeof notification.recipientUid === "string"
    ? notification.recipientUid.trim()
    : "";
  if (!recipientUid) return;

  const subscriptionSnapshot = await db
    .collection(PUSH_SUBSCRIPTIONS_COLLECTION)
    .where("uid", "==", recipientUid)
    .get();

  if (subscriptionSnapshot.empty) return;

  const title = sanitizePushText(notification.title, "Culao Task", 100);
  const body = sanitizePushText(notification.message, "Bạn có thông báo mới.", 400);
  const taskId = typeof notification.taskId === "string" ? notification.taskId : "";
  const chatConversationId = typeof notification.chatConversationId === "string"
    ? notification.chatConversationId
    : "";
  const chatPartnerUid = typeof notification.chatSenderUid === "string"
    ? notification.chatSenderUid
    : "";
  const notificationId = event.params.notificationId;
  const targetUrl = chatConversationId
    ? `${getWebAppBaseUrl()}?chatId=${encodeURIComponent(chatConversationId)}&chatWith=${encodeURIComponent(chatPartnerUid)}&notificationId=${encodeURIComponent(notificationId)}`
    : taskId
      ? `${getWebAppBaseUrl()}?taskId=${encodeURIComponent(taskId)}&notificationId=${encodeURIComponent(notificationId)}`
      : `${getWebAppBaseUrl()}?notificationId=${encodeURIComponent(notificationId)}`;

  const docs = subscriptionSnapshot.docs.filter((item) => item.data()?.active !== false);
  const tokens = docs.map((item) => item.data()?.token).filter(Boolean);
  if (!tokens.length) return;

  for (let start = 0; start < tokens.length; start += 500) {
    const tokenChunk = tokens.slice(start, start + 500);
    const docChunk = docs.slice(start, start + 500);
    const response = await getMessaging().sendEachForMulticast({
      tokens: tokenChunk,
      notification: {
        title,
        body
      },
      data: {
        title,
        body,
        taskId,
        chatConversationId,
        chatPartnerUid,
        notificationId,
        url: targetUrl
      },
      webpush: {
        headers: {
          Urgency: "high",
          TTL: "86400"
        },
        notification: {
          title,
          body,
          icon: `${getWebAppBaseUrl()}icon-192.png`,
          badge: `${getWebAppBaseUrl()}notification-badge.png`,
          tag: notificationId,
          renotify: false,
          data: {
            url: targetUrl,
            taskId,
            chatConversationId,
            chatPartnerUid,
            notificationId
          }
        },
        fcmOptions: {
          link: targetUrl
        }
      }
    });

    const staleDeletes = [];
    response.responses.forEach((item, index) => {
      if (item.success) return;
      const code = item.error?.code || "";
      console.warn("Không gửi được Web Push:", code, item.error?.message || "");
      if (
        code === "messaging/registration-token-not-registered"
        || code === "messaging/invalid-registration-token"
        || code === "messaging/invalid-argument"
      ) {
        staleDeletes.push(docChunk[index].ref.delete());
      }
    });

    if (staleDeletes.length) await Promise.allSettled(staleDeletes);
  }
});
