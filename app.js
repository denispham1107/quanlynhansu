import { firebaseConfig } from "./firebase-config.js?v=20260905-push-vapid-fix-v67";
import { subscribeProgressively, createSyncRecovery } from "./startup-sync.mjs?v=20261201-preserve-admin-page-v153";
import { initializeApp, getApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  createUserWithEmailAndPassword,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  disableNetwork,
  enableNetwork,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  arrayUnion,
  writeBatch,
  runTransaction,
  increment,
  limit,
  startAfter
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  deleteObject,
  getBlob,
  getBytes
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-storage.js";
import {
  getFunctions,
  httpsCallable
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-functions.js";
import {
  getMessaging,
  getToken as getMessagingToken,
  deleteToken as deleteMessagingToken,
  isSupported as isMessagingSupported,
  onMessage as onForegroundMessage
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-messaging.js";

// =========================
// Firebase init
// =========================
function shouldUseIosLongPolling(userAgent, platform, maxTouchPoints) {
  return /ipad|iphone|ipod/i.test(userAgent)
    || (platform === "MacIntel" && maxTouchPoints > 1);
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
// iOS WebKit/PWA đôi khi giữ phản hồi WebChannel trong nhiều phút. Dùng long
// polling cho iOS để snapshot đầu tiên không phụ thuộc vào stream bị đệm.
const isIosWebKit = shouldUseIosLongPolling(
  navigator.userAgent,
  navigator.platform,
  navigator.maxTouchPoints
);
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  ...(isIosWebKit ? {
      experimentalForceLongPolling: true,
      experimentalLongPollingOptions: { timeoutSeconds: 10 },
      useFetchStreams: false
    } : {})
});
const storage = getStorage(app);
const functions = getFunctions(app, "asia-southeast1");

const verifyWorkOrderSettingsPasswordCallable = httpsCallable(
  functions,
  "verifyWorkOrderSettingsPassword"
);
const saveWorkOrderControlSettingsCallable = httpsCallable(
  functions,
  "saveWorkOrderControlSettings"
);
const importGoogleCalendarEventsCallable = httpsCallable(
  functions,
  "importGoogleCalendarEvents"
);
const previewGoogleCalendarEventsCallable = httpsCallable(
  functions,
  "previewGoogleCalendarEvents"
);
const getGoogleCalendarImportSettingsCallable = httpsCallable(
  functions,
  "getGoogleCalendarImportSettings"
);
const registerWebPushTokenCallable = httpsCallable(
  functions,
  "registerWebPushToken"
);
const unregisterWebPushTokenCallable = httpsCallable(
  functions,
  "unregisterWebPushToken"
);
const getChatUsersCallable = httpsCallable(functions, "getChatUsers");
const ensureChatConversationCallable = httpsCallable(functions, "ensureChatConversation");
const sendChatMessageCallable = httpsCallable(functions, "sendChatMessage");
const markChatConversationReadCallable = httpsCallable(functions, "markChatConversationRead");
const deleteChatConversationCallable = httpsCallable(functions, "deleteChatConversation");
const discardChatMediaUploadCallable = httpsCallable(functions, "discardChatMediaUpload");
const syncChatConversationIndexCallable = httpsCallable(functions, "syncChatConversationIndex");
const getEmployeeUnassignedTaskCountCallable = httpsCallable(
  functions,
  "getEmployeeUnassignedTaskCount"
);
const processWorkSupervisionNowCallable = httpsCallable(
  functions,
  "processWorkSupervisionNow"
);
const deleteWorkAssignmentHistoryItemCallable = httpsCallable(
  functions,
  "deleteWorkAssignmentHistoryItem"
);
const deleteAllWorkAssignmentHistoryCallable = httpsCallable(
  functions,
  "deleteAllWorkAssignmentHistory"
);
const convertInvalidTaskHistoryToLunchBreakCallable = httpsCallable(
  functions,
  "convertInvalidTaskHistoryToLunchBreak"
);
const cleanupOrphanHotelDailyBudgetCallable = httpsCallable(
  functions,
  "cleanupOrphanHotelDailyBudget"
);
const extendHotelTaskTimeCallable = httpsCallable(functions, "extendHotelTaskTime");
const editCompletedHotelActualTimeCallable = httpsCallable(
  functions,
  "editCompletedHotelActualTime"
);
const editCompletedLunchActualTimeCallable = httpsCallable(
  functions,
  "editCompletedLunchActualTime"
);
const createCompletedLunchBreaksCallable = httpsCallable(functions, "createCompletedLunchBreaks");
const deleteGalleryPhotosCallable = httpsCallable(functions, "deleteGalleryPhotos");
const updateEmployeeProfileCallable = httpsCallable(functions, "updateEmployeeProfile");
const assignDraftTaskFromSupervisionLunchCallable = httpsCallable(
  functions,
  "assignDraftTaskFromSupervisionLunch"
);
const createScheduledWorkOrderCallable = httpsCallable(functions, "createScheduledWorkOrder");
const updateScheduledWorkOrderCallable = httpsCallable(functions, "updateScheduledWorkOrder");
const listScheduledWorkOrdersCallable = httpsCallable(functions, "listScheduledWorkOrders");
const deleteScheduledWorkOrderCallable = httpsCallable(functions, "deleteScheduledWorkOrder");
const purgeScheduledWorkOrderHistoryCallable = httpsCallable(functions, "purgeScheduledWorkOrderHistory");
const assignScheduledWorkOrderToGroupEmployeeCallable = httpsCallable(
  functions,
  "assignScheduledWorkOrderToGroupEmployee"
);
const getScheduledGeneratedWorkOrderForEditCallable = httpsCallable(functions, "getScheduledGeneratedWorkOrderForEdit");
const updateScheduledGeneratedWorkOrderCallable = httpsCallable(functions, "updateScheduledGeneratedWorkOrder");
const convertScheduledGeneratedWorkOrderToDraftCallable = httpsCallable(functions, "convertScheduledGeneratedWorkOrderToDraft");
const markScheduledHotelDeliveredCallable = httpsCallable(functions, "markScheduledHotelDelivered");
const getConvertedScheduledDraftLinkCallable = httpsCallable(functions, "getConvertedScheduledDraftLink");

// Secondary app dùng riêng để Admin tạo tài khoản nhân viên.
// Cách này giúp tài khoản Admin hiện tại không bị đăng xuất khi createUserWithEmailAndPassword.
let secondaryAuth = null;

function getSecondaryAuth() {
  if (secondaryAuth) return secondaryAuth;

  const name = "SecondaryAuthApp";

  const secondaryApp = getApps().some((item) => item.name === name)
    ? getApp(name)
    : initializeApp(firebaseConfig, name);

  secondaryAuth = getAuth(secondaryApp);
  return secondaryAuth;
}

// =========================
// App state
// =========================
const state = {
  user: null,
  profile: null,
  employees: [],
  supervisors: [],
  staffAccounts: [],
  employeeGroups: [],
  tasks: [],
  workOrders: [],
  workOrderById: new Map(),
  workAssignmentHistory: [],
  workAssignmentHistoryExpanded: false,
  invalidTaskHistory: [],
  invalidTaskHistoryExpanded: false,
  timeExtensionReasons: [],
  workTemplates: [],
  hotelDailyReports: [],
  hotelDailyBudgets: [],
  hotelBudgetCleanupPendingDates: new Set(),
  notifications: [],
  knownNotificationIds: new Set(),
  notificationsReady: false,
  photoShareFile: null,
  photoShareTaskId: null,
  photoShareFileName: "",
  photoShareCacheKey: "",
  unsubs: [],
  editingWorkOrderId: null,
  editingScheduledWorkOrderId: "",
  scheduledEditorReturnToDashboard: false,
  scheduledEditorListScrollTop: 0,
  editingScheduledDraftWorkOrderId: "",
  editingScheduledDraftRevision: 0,
  editingScheduledDraftGeneratedAtMs: 0,
  taskModalMode: "create",
  scheduledAssignmentWorkOrderId: "",
  scheduledWorkOrders: [],
  deletingScheduledWorkOrderId: "",
  scheduledDeleteListScrollTop: 0,
  scheduledDeleteSubmitting: false,
  scheduledWorkOrderStatusFilter: "all",
  scheduledWorkOrderTimeFilter: "today",
  scheduledWorkOrderDateFilter: "",
  scheduledWorkOrderDateFromFilter: "",
  scheduledWorkOrderDateToFilter: "",
  scheduledListReturnToTaskModal: false,
  schedulePageReturnScrollY: 0,
  schedulePageScrollY: 0,
  editingWorkTemplateId: null,
  adminStatusFilter: "all",
  adminCompletedTypeFilter: "all",
  adminEmployeeFilter: "all",
  adminWorkOrderSearch: "",
  adminWorkOrderSuggestionIndex: -1,
  adminEmployeeStatusGroups: { free: [], assigned: [], hotel: [], lunch: [] },
  mobileEmployeeStatusExpanded: true,
  adminMobileFilterSheetOpen: false,
  adminHotelReportHygiene: "pending",
  adminHotelEndPetCount: "",
  adminHotelReportDrafts: {},
  employeeStatusFilter: "all",
  employeeStatusHistoryDateFilter: {
    mode: "all",
    from: "",
    to: ""
  },
  employeeStatusHistoryEmployeeFilter: "all",
  employeeCompletedTypeFilter: "all",
  employeeWorkOrderSearch: "",
  employeeWorkOrderSuggestionIndex: -1,
  employeeMobileFilterSheetOpen: false,
  employeeUnassignedTaskCountCache: new Map(),
  employeeUnassignedTaskCountPendingKey: "",
  employeeUnassignedTaskCountRequestSerial: 0,
  employeeUnassignedTaskCountWarningShown: false,
  adminDateFilter: {
    mode: "today",
    single: "",
    from: "",
    to: ""
  },
  employeeDateFilter: {
    mode: "today",
    single: "",
    from: "",
    to: ""
  },
  extendTimeTaskId: null,
  extendReasonListExpanded: false,
  reassignTaskId: null,
  photoReportTaskId: null,
  photoReportReturnView: null,
  photoReportReturnTaskId: null,
  photoReportReturnScrollY: 0,
  photoViewerPhotos: [],
  photoViewerIndex: -1,
  photoReportSelectedKeys: new Set(),
  imageGalleryDateFilter: { mode: "today", single: "", from: "", to: "" },
  imageGalleryUploaderFilter: "all",
  imageGalleryWorkOrderFilter: "all",
  imageGallerySelectedKeys: new Set(),
  imageGalleryTasks: null,
  imageGalleryUnsub: null,
  imageGalleryReturnScrollY: 0,
  imageGalleryDeleting: false,
  imageGalleryDownloading: false,
  workPhotoManagerRowId: null,
  workPhotoManagerTaskId: null,
  workPhotoManagerSelectedKeys: new Set(),
  deletingEmployeeUid: null,
  editingSupervisorUid: null,
  editingEmployeeUid: null,
  mobileTaskDetailOverrides: new Map(),
  desktopTaskDetailOverrides: new Map(),
  desktopTaskViewMode: "compact",
  workOrderControlSettings: {
    maxExtendMinutes: null,
    preventWorkOrderDeletion: false,
    preventDispatchedPhotoRequirementEditing: false,
    hideEndTaskButton: false,
    allowOverdueTimeExtension: false,
    allowEditCompletedTaskActualTime: false,
    allowAdminHotelTimeEditing: false,
    allowEditDeleteLockedSchedules: false,
    allowDeleteArchivedSchedules: false,
    workSupervisionEnabled: false,
    workSupervisionCountdownMinutes: 5,
    workSupervisionLunchCreditMinutes: 5,
    workSupervisionExcludedEmployeeUids: [],
    workSupervisionExcludedEmployeeNames: {},
    // Giữ hai field cũ để đọc dữ liệu của các bản trước.
    workSupervisionExcludedEmployeeUid: "",
    workSupervisionExcludedEmployeeName: ""
  },
  workOrderControlSettingsReady: false,
  workSupervisionState: null,
  workSupervisionStates: [],
  workSupervisionProcessRequestedCycleIds: new Set(),
  workSupervisionEmployeeNotificationCycleId: "",
  workSupervisionEmployeeNotificationSlot: -1,
  workSupervisionEmployeeNotificationTimer: null,
  workOrderSettingsAuthorizationToken: "",
  workOrderSettingsAuthorizationExpiresAt: 0,
  editingCompletedTaskActualTimeId: null,
  pushServiceWorkerRegistration: null,
  pushMessaging: null,
  pushToken: "",
  pushTokenOwnerUid: "",
  pushForegroundUnsubscribe: null,
  pendingPushTaskId: "",
  pendingPushConversationId: "",
  pendingPushChatPartnerUid: "",
  chatUsers: [],
  chatConversations: [],
  chatConversationMap: new Map(),
  chatViewStates: new Map(),
  chatDirectoryOpen: false,
  chatDirectoryFilter: "all",
  chatSearchText: "",
  chatAdminSearchText: "",
  chatMobileConversationId: "",
  chatMobilePartnerUid: "",
  chatMobileReviewMode: false,
  chatOpenDesktopIds: [],
  chatReadRequestsInFlight: new Set(),
  chatUsersLoading: false,
  chatConversationFallbackTimer: null,
  chatConversationListenerWarningShown: false,
  taskReviewAlertAudio: null,
  taskReviewAlertAudioFile: "",
  taskReviewAlertKind: "review",
  taskReviewAlertPendingCount: 0,
  taskReviewAlertUnlocked: false,
  taskReviewAlertEnableInFlight: false,
  taskReviewAlertNeedsGestureToastShown: false,
  taskReviewAlertAutoEnablePending: false,
  taskReviewAlertAutoEnableAttempted: false,
  adminTaskSnapshotReady: false,
  adminTaskDataReady: false,
  adminUsersSnapshotReady: false,
  adminTaskServerReady: false,
  adminWorkOrdersServerReady: false,
  adminHotelDailyBudgetsServerReady: false,
  adminAutoScrollSubmittedTaskId: "",
  adminAutoScrollSubmittedTaskTimer: null
};
let adminTasksRenderFrame = 0;
let adminSupplementaryTimer = 0;
let adminSupplementaryStarted = false;
let startupExtrasTimer = 0;
let startupExtrasUid = "";
let authBootGeneration = 0;
let activeDashboardRole = "";
let dashboardSyncRecovery = null;
let dashboardHiddenAt = 0;
let firestoreReconnectPromise = null;
const STARTUP_PROFILE_TIMEOUT_MS = 12000;
const STARTUP_PROFILE_CACHE_PREFIX = "culao-startup-profile-v1:";
const STARTUP_PROFILE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

function readStartupProfile(uid) {
  try {
    const cached = JSON.parse(localStorage.getItem(`${STARTUP_PROFILE_CACHE_PREFIX}${uid}`) || "null");
    if (!cached || cached.uid !== uid || !Number.isFinite(cached.savedAt)) return null;
    if (cached.savedAt > Date.now() || Date.now() - cached.savedAt > STARTUP_PROFILE_MAX_AGE_MS) return null;
    if (!["admin", "supervisor", "employee"].includes(cached.profile?.role)) return null;
    return cached.profile;
  } catch (_) {
    return null;
  }
}

function saveStartupProfile(uid, profile) {
  if (!uid || !["admin", "supervisor", "employee"].includes(profile?.role)) return;
  try {
    localStorage.setItem(`${STARTUP_PROFILE_CACHE_PREFIX}${uid}`, JSON.stringify({
      uid,
      savedAt: Date.now(),
      profile: {
        role: profile.role,
        name: String(profile.name || ""),
        email: String(profile.email || ""),
        employeeGroupId: String(profile.employeeGroupId || ""),
        employeeGroupName: String(profile.employeeGroupName || ""),
        permissions: profile.role === "supervisor" ? normalizeSupervisorPermissions(profile.permissions) : {},
        employmentStatus: String(profile.employmentStatus || "")
      }
    }));
  } catch (_) {
    // Dung lượng/bộ nhớ riêng tư bị chặn: lần sau vẫn tải hồ sơ trực tiếp.
  }
}

function clearStartupProfile(uid) {
  if (!uid) return;
  try { localStorage.removeItem(`${STARTUP_PROFILE_CACHE_PREFIX}${uid}`); } catch (_) {}
}

function withStartupDeadline(request, timeoutMs = STARTUP_PROFILE_TIMEOUT_MS) {
  let timer;
  return Promise.race([
    request,
    new Promise((_, reject) => {
      timer = window.setTimeout(() => reject(new Error("startup/profile-timeout")), timeoutMs);
    })
  ]).finally(() => window.clearTimeout(timer));
}


// =========================
// Vai trò Giám sát và phân quyền
// =========================
const SUPERVISOR_PERMISSION_DEFINITIONS = [
  { key: "createWorkOrder", label: "Quyền tạo phiếu", description: "Tạo Phiếu công việc mới và lưu ở trạng thái Chưa giao việc.", primary: true },
  { key: "deleteWorkOrder", label: "Quyền xóa phiếu", description: "Xóa từng Phiếu công việc và dữ liệu liên quan trong phiếu.", primary: true },
  { key: "accessEmployeeManager", label: "Quyền truy cập trang Danh sách nhân viên", description: "Mở trang tài khoản nhân viên/giám sát. Nếu không có quyền quản lý tài khoản thì chỉ được xem.", primary: true },
  { key: "accessWorkTemplates", label: "Quyền truy cập trang Danh sách công việc", description: "Mở và xem danh sách công việc mẫu đã tạo.", primary: true },
  { key: "dispatchWorkOrder", label: "Giao Phiếu công việc", description: "Giao một Phiếu đang nháp hoặc tạo và giao ngay cho nhân viên." },
  { key: "editWorkOrder", label: "Sửa Phiếu chưa giao", description: "Sửa tên Phiếu, các dòng công việc, nhân viên, thời gian và yêu cầu ảnh trước khi giao." },
  { key: "reviewTasks", label: "Duyệt kết quả công việc", description: "Xác nhận hoàn thành, yêu cầu làm lại và chủ động kết thúc công việc đã giao." },
  { key: "reassignTasks", label: "Đổi nhân viên phụ trách", description: "Chuyển công việc sang nhân viên khác hoặc đưa về trạng thái Chờ chọn người." },
  { key: "extendTaskTime", label: "Thêm giờ công việc", description: "Cộng thêm thời gian và quản lý danh sách mục đích thêm giờ." },
  { key: "managePhotoRequirements", label: "Chỉnh số ảnh bắt buộc", description: "Thay đổi số lượng ảnh báo cáo bắt buộc của công việc chưa hoàn thành." },
  { key: "deleteReportPhotos", label: "Xóa ảnh báo cáo", description: "Xóa ảnh đã chọn khỏi Phiếu và xóa file thật trên Firebase Storage." },
  { key: "manageHotelReports", label: "Lưu Tổng kết Hotel", description: "Nhập vệ sinh, số lượng bé và lưu báo cáo Hotel theo ngày." },
  { key: "manageWorkTemplates", label: "Quản lý công việc mẫu", description: "Tạo, chỉnh sửa và xóa công việc trong trang Danh sách công việc." },
  { key: "exportData", label: "Xuất dữ liệu", description: "Tải bản sao lưu JSON của dữ liệu hệ thống." },
  { key: "importData", label: "Nhập dữ liệu", description: "Khôi phục hoặc ghi đè dữ liệu từ file JSON. Đây là quyền có mức ảnh hưởng cao." },
  { key: "deleteAllWorkOrders", label: "Xóa toàn bộ Phiếu", description: "Xóa toàn bộ Phiếu, công việc, ảnh báo cáo và thông báo liên quan. Đây là quyền nguy hiểm." },
  { key: "manageEmployeeAccounts", label: "Quản lý tài khoản nhân viên", description: "Tạo, sửa tên/nhóm và xóa tài khoản Nhân viên. Không được tạo Giám sát hoặc tự thay đổi quyền Giám sát." }
];

const SUPERVISOR_PERMISSION_KEYS = SUPERVISOR_PERMISSION_DEFINITIONS.map((item) => item.key);

function isAdminProfile(profile = state.profile) {
  return profile?.role === "admin";
}

function isSupervisorProfile(profile = state.profile) {
  return profile?.role === "supervisor";
}

function isManagementProfile(profile = state.profile) {
  return isAdminProfile(profile) || isSupervisorProfile(profile);
}

// =========================
// Âm báo lặp khi có công việc chờ Admin xác nhận
// =========================
const TASK_REVIEW_ALERT_FILE = "./task-review-alert-max.wav";
const SCHEDULED_WORK_ORDER_ALERT_FILE = "./scheduled-work-order-alert-max.wav";
const TASK_REVIEW_ALERT_AUTO_PLAY_TIMEOUT_MS = 1800;


function getPendingTaskReviewCounts(excludedTaskId = "") {
  const excludedId = String(excludedTaskId || "").trim();
  const submittedTaskCount = state.tasks.filter((task) => (
    task?.status === "submitted"
    && (!excludedId || task.id !== excludedId)
  )).length;
  const scheduledDraftCount = state.workOrders.filter((workOrder) => (
    workOrder?.scheduledWorkOrder === true
    && workOrder?.status === "draft"
    && workOrder?.scheduledGroupAssignmentPending === true
  )).length;

  return {
    submitted: submittedTaskCount,
    scheduled: scheduledDraftCount,
    total: submittedTaskCount + scheduledDraftCount
  };
}

function getTaskReviewAlertFile(kind = state.taskReviewAlertKind) {
  return kind === "scheduled"
    ? SCHEDULED_WORK_ORDER_ALERT_FILE
    : TASK_REVIEW_ALERT_FILE;
}

function getTaskReviewAlertButtons() {
  return [els.taskReviewAlertEnableBtn, els.mobileTaskReviewAlertEnableBtn].filter(Boolean);
}

function updateTaskReviewAlertControls() {
  const isAdmin = Boolean(state.user && isAdminProfile());
  getTaskReviewAlertButtons().forEach((button) => {
    button.classList.toggle("hidden", !isAdmin);
    button.classList.toggle("is-enabled", isAdmin && state.taskReviewAlertUnlocked);
    button.disabled = !isAdmin || state.taskReviewAlertEnableInFlight || state.taskReviewAlertUnlocked;

    if (!isAdmin) {
      button.textContent = "🔊 Bật âm báo";
      return;
    }

    if (state.taskReviewAlertEnableInFlight) {
      button.textContent = "Đang bật âm báo...";
    } else if (state.taskReviewAlertUnlocked) {
      button.textContent = "🔊 Âm báo đã bật";
    } else {
      button.textContent = "🔊 Bật âm báo";
    }
  });
}

function ensureTaskReviewAlertAudio(kind = state.taskReviewAlertKind) {
  const normalizedKind = kind === "scheduled" ? "scheduled" : "review";
  const alertFile = getTaskReviewAlertFile(normalizedKind);

  if (state.taskReviewAlertAudio) {
    if (state.taskReviewAlertAudioFile !== alertFile) {
      state.taskReviewAlertAudio.pause();
      state.taskReviewAlertAudio.src = alertFile;
      state.taskReviewAlertAudioFile = alertFile;
      state.taskReviewAlertKind = normalizedKind;
      try {
        state.taskReviewAlertAudio.currentTime = 0;
        state.taskReviewAlertAudio.load();
      } catch (_) {
        // Một số WebView tự tải nguồn mới ngay khi gán src.
      }
    }
    return state.taskReviewAlertAudio;
  }

  const audio = new Audio();
  audio.preload = "auto";
  audio.loop = true;
  audio.volume = 1;
  audio.setAttribute("playsinline", "");
  audio.setAttribute("webkit-playsinline", "");
  audio.src = alertFile;

  // Nạp file âm báo càng sớm càng tốt. Trước đây audio chỉ bắt đầu tải đúng lúc
  // gọi play(), nên trên iOS/Android hoặc mạng chậm Promise play() có thể treo rất
  // lâu và nút bị kẹt ở trạng thái “Đang bật âm báo...”.
  try {
    audio.load();
  } catch (_) {
    // Một số WebView có thể tự tải ngay khi gán src và không cần load() thủ công.
  }

  state.taskReviewAlertAudio = audio;
  state.taskReviewAlertAudioFile = alertFile;
  state.taskReviewAlertKind = normalizedKind;
  return audio;
}

function warmTaskReviewAlertAudio() {
  const audio = ensureTaskReviewAlertAudio();
  if (audio.readyState >= 2) return;

  try {
    audio.load();
  } catch (_) {
    // Không chặn quá trình khởi động ứng dụng nếu trình duyệt không hỗ trợ preload.
  }
}

async function playTaskReviewAlertWithTimeout(audio, timeoutMs = TASK_REVIEW_ALERT_AUTO_PLAY_TIMEOUT_MS) {
  let timeoutId = null;
  // Phải gọi play() đồng bộ ngay trong call stack của thao tác chạm/click. Điều này
  // đặc biệt quan trọng trên iOS vì user activation có thể bị mất nếu trì hoãn sang
  // một task khác trước khi gọi play().
  let rawPlayPromise;
  try {
    rawPlayPromise = audio.play();
  } catch (error) {
    throw error;
  }
  const playPromise = Promise.resolve(rawPlayPromise);
  // Luôn gắn catch cho promise gốc để không tạo unhandled rejection nếu timeout
  // xảy ra trước khi trình duyệt trả kết quả play().
  playPromise.catch(() => undefined);

  try {
    return await Promise.race([
      playPromise.then(() => true),
      new Promise((_, reject) => {
        timeoutId = window.setTimeout(() => {
          reject(new Error("TASK_REVIEW_ALERT_PLAY_TIMEOUT"));
        }, Math.max(500, Number(timeoutMs) || TASK_REVIEW_ALERT_AUTO_PLAY_TIMEOUT_MS));
      })
    ]);
  } finally {
    if (timeoutId) window.clearTimeout(timeoutId);
  }
}

function stopTaskReviewAlertSound({ rewind = true } = {}) {
  const audio = state.taskReviewAlertAudio;
  if (!audio) return;

  audio.pause();
  audio.loop = true;
  if (rewind) {
    try {
      audio.currentTime = 0;
    } catch (_) {
      // Một số trình duyệt chưa cho đặt currentTime khi file chưa tải xong.
    }
  }
}

async function startTaskReviewAlertSound() {
  if (!state.user || !isAdminProfile() || !state.taskReviewAlertUnlocked) return false;
  if (state.taskReviewAlertPendingCount <= 0) {
    stopTaskReviewAlertSound();
    return false;
  }

  const audio = ensureTaskReviewAlertAudio();
  audio.loop = true;
  audio.volume = 1;

  try {
    await audio.play();
    return true;
  } catch (error) {
    console.warn("Trình duyệt chưa cho phép phát âm báo chờ duyệt:", error);
    state.taskReviewAlertUnlocked = false;
    state.taskReviewAlertAutoEnablePending = true;
    updateTaskReviewAlertControls();
    if (!state.taskReviewAlertNeedsGestureToastShown) {
      state.taskReviewAlertNeedsGestureToastShown = true;
      toast("Thiết bị đang chặn phát âm thanh tự động. Hãy chạm vào trang một lần để mở khóa âm báo.", "info");
    }
    return false;
  }
}

function syncTaskReviewAlertSound() {
  const pendingCounts = state.user && isAdminProfile()
    ? getPendingTaskReviewCounts()
    : { submitted: 0, scheduled: 0, total: 0 };
  const pendingCount = pendingCounts.total;
  const nextAlertKind = pendingCounts.scheduled > 0 ? "scheduled" : "review";

  if (state.taskReviewAlertKind !== nextAlertKind) {
    stopTaskReviewAlertSound();
    state.taskReviewAlertKind = nextAlertKind;
    ensureTaskReviewAlertAudio(nextAlertKind);
  }
  state.taskReviewAlertPendingCount = pendingCount;

  if (pendingCount <= 0) {
    stopTaskReviewAlertSound();
    state.taskReviewAlertNeedsGestureToastShown = false;
    return;
  }

  if (!state.taskReviewAlertUnlocked) {
    if (!state.taskReviewAlertNeedsGestureToastShown) {
      state.taskReviewAlertNeedsGestureToastShown = true;
      toast(
        pendingCounts.scheduled > 0
          ? `Có ${pendingCounts.scheduled} Phiếu lên lịch cần giao. Chuông lên lịch sẽ tự bật ngay khi Admin chạm vào trang.`
          : `Có ${pendingCount} Phiếu/công việc cần xử lý. Âm báo sẽ tự bật ngay khi Admin chạm vào trang.`,
        "info"
      );
    }
    return;
  }

  startTaskReviewAlertSound();
}

async function enableTaskReviewAlertFromUserGesture({ automatic = false, silentFailure = false } = {}) {
  if (!state.user || !isAdminProfile() || state.taskReviewAlertEnableInFlight) return false;
  if (state.taskReviewAlertUnlocked) return true;

  state.taskReviewAlertEnableInFlight = true;
  state.taskReviewAlertAutoEnableAttempted = true;
  updateTaskReviewAlertControls();
  if (!automatic) setMobileTopbarMenuOpen(false);

  const audio = ensureTaskReviewAlertAudio();
  const hasPendingReview = state.taskReviewAlertPendingCount > 0;

  try {
    // Gọi play() ngay trong thao tác người dùng để mở khóa âm thanh trên iOS/Android.
    // Nếu chưa có việc chờ duyệt, chỉ phát một đoạn rất ngắn và nhỏ để mở khóa,
    // sau đó âm báo thật vẫn luôn phát ở volume = 1 khi có việc chờ xác nhận.
    audio.loop = hasPendingReview;
    audio.volume = hasPendingReview ? 1 : (automatic ? 0.08 : 0.35);
    try {
      audio.currentTime = 0;
    } catch (_) {
      // File có thể chưa nạp xong ở lần mở đầu tiên.
    }

    await playTaskReviewAlertWithTimeout(audio);

    state.taskReviewAlertUnlocked = true;
    state.taskReviewAlertAutoEnablePending = false;
    state.taskReviewAlertNeedsGestureToastShown = false;

    if (!automatic) {
      toast("Đã bật âm báo ở mức lớn nhất mà trình duyệt cho phép.", "success");
    }

    if (!hasPendingReview) {
      window.setTimeout(() => {
        if (state.taskReviewAlertPendingCount <= 0) {
          stopTaskReviewAlertSound();
          const currentAudio = state.taskReviewAlertAudio;
          if (currentAudio) currentAudio.volume = 1;
        }
      }, automatic ? 140 : 420);
    } else {
      audio.loop = true;
      audio.volume = 1;
    }

    return true;
  } catch (error) {
    console.warn("Thiết bị chưa mở khóa âm báo:", error);
    // Không để một play() đang chờ tài nguyên giữ nút ở trạng thái “Đang bật...”
    // hàng chục giây/phút. Nếu trình duyệt chặn autoplay, lần chạm đầu tiên vào
    // ứng dụng sẽ thử lại ngay trong user gesture.
    try {
      audio.pause();
    } catch (_) {
      // Bỏ qua nếu media element chưa sẵn sàng.
    }
    state.taskReviewAlertUnlocked = false;
    state.taskReviewAlertAutoEnablePending = true;

    if (!silentFailure && !automatic) {
      toast(
        "Thiết bị chưa cho phép phát âm thanh. Hãy tăng âm lượng thiết bị, tắt chế độ im lặng nếu có rồi bấm Bật âm báo lại.",
        "error"
      );
    }
    return false;
  } finally {
    state.taskReviewAlertEnableInFlight = false;
    updateTaskReviewAlertControls();
    syncTaskReviewAlertSound();
  }
}

function scheduleTaskReviewAlertAutoEnable() {
  if (!state.user || !isAdminProfile()) return;

  // Bắt đầu tải WAV ngay khi xác định đây là tài khoản Admin, trước cả lúc thử play.
  warmTaskReviewAlertAudio();
  state.taskReviewAlertAutoEnablePending = true;
  updateTaskReviewAlertControls();

  // Thử tự bật ngay khi trang Admin khởi động. Desktop/PWA đã được trình duyệt
  // cho phép autoplay sẽ bật gần như tức thì. Nếu iOS/Android chặn autoplay,
  // lần chạm đầu tiên ở bất kỳ đâu trong ứng dụng sẽ mở khóa ngay.
  window.setTimeout(() => {
    if (!state.taskReviewAlertUnlocked && !state.taskReviewAlertEnableInFlight) {
      void enableTaskReviewAlertFromUserGesture({ automatic: true, silentFailure: true });
    }
  }, 0);
}

function handleTaskReviewAlertAutoEnableGesture() {
  if (
    !state.taskReviewAlertAutoEnablePending
    || state.taskReviewAlertUnlocked
    || state.taskReviewAlertEnableInFlight
    || !state.user
    || !isAdminProfile()
  ) return;

  void enableTaskReviewAlertFromUserGesture({ automatic: true, silentFailure: true });
}

// Không bắt pointerdown/touchstart ở capture phase nữa. Trên một số trình duyệt
// (đặc biệt iOS/Android), việc gọi audio.play() quá sớm trong capture phase có thể
// làm thao tác đầu tiên trên nút/select bị cảm giác "khựng" hoặc không phản hồi.
// Dùng click/keydown ở bubble phase: handler của chính nút chạy trước, sau đó mới
// thử mở khóa âm thanh nhưng vẫn còn trong cùng user activation.
document.addEventListener("click", handleTaskReviewAlertAutoEnableGesture);
document.addEventListener("keydown", handleTaskReviewAlertAutoEnableGesture);

// Khởi động tải file âm báo ngay từ lúc app.js chạy, thay vì đợi đăng nhập xong.
// File chỉ khoảng vài trăm KB và sau lần đầu sẽ được Service Worker/HTTP cache giữ lại.
warmTaskReviewAlertAudio();

window.addEventListener("pageshow", () => {
  if (state.user && isAdminProfile() && !state.taskReviewAlertUnlocked) {
    scheduleTaskReviewAlertAutoEnable();
  }
});

window.addEventListener("focus", () => {
  if (state.user && isAdminProfile() && !state.taskReviewAlertUnlocked && !state.taskReviewAlertEnableInFlight) {
    state.taskReviewAlertAutoEnablePending = true;
    warmTaskReviewAlertAudio();
  }
});

function markTaskReviewDecisionLocally(taskId, nextStatus) {
  const task = state.tasks.find((item) => item.id === taskId);
  if (task) task.status = nextStatus;
  syncTaskReviewAlertSound();
}

function resetTaskReviewAlertSound() {
  stopTaskReviewAlertSound();
  if (state.taskReviewAlertAudio) {
    state.taskReviewAlertAudio.src = "";
    state.taskReviewAlertAudio.load();
  }
  state.taskReviewAlertAudio = null;
  state.taskReviewAlertAudioFile = "";
  state.taskReviewAlertKind = "review";
  state.taskReviewAlertPendingCount = 0;
  state.taskReviewAlertUnlocked = false;
  state.taskReviewAlertEnableInFlight = false;
  state.taskReviewAlertNeedsGestureToastShown = false;
  state.taskReviewAlertAutoEnablePending = false;
  state.taskReviewAlertAutoEnableAttempted = false;
  updateTaskReviewAlertControls();
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && state.taskReviewAlertUnlocked) {
    syncTaskReviewAlertSound();
  }
});

function normalizeSupervisorPermissions(value = {}) {
  const input = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return SUPERVISOR_PERMISSION_KEYS.reduce((result, key) => {
    result[key] = input[key] === true;
    return result;
  }, {});
}

function hasPermission(permissionKey, profile = state.profile) {
  if (isAdminProfile(profile)) return true;
  if (!isSupervisorProfile(profile)) return false;
  return normalizeSupervisorPermissions(profile?.permissions)[permissionKey] === true;
}

function getGrantedSupervisorPermissionCount(profile) {
  if (!isSupervisorProfile(profile)) return 0;
  const permissions = normalizeSupervisorPermissions(profile.permissions);
  return SUPERVISOR_PERMISSION_KEYS.filter((key) => permissions[key]).length;
}

function getRoleDisplayName(role) {
  if (role === "admin") return "Admin";
  if (role === "supervisor") return "Giám sát";
  return "Nhân viên";
}

// =========================
// Cài đặt chung cho Phiếu công việc
// =========================
const WORK_ORDER_CONTROL_SETTINGS_DOC_ID = "workOrderControls";
const WORK_ORDER_EXTENSION_LIMIT_OPTIONS = [10, 20, 30];

function normalizeWorkOrderControlSettings(value = {}) {
  const input = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const parsedMax = Number(input.maxExtendMinutes);

  return {
    maxExtendMinutes: WORK_ORDER_EXTENSION_LIMIT_OPTIONS.includes(parsedMax) ? parsedMax : null,
    preventWorkOrderDeletion: input.preventWorkOrderDeletion === true,
    preventDispatchedPhotoRequirementEditing: input.preventDispatchedPhotoRequirementEditing === true,
    hideEndTaskButton: input.hideEndTaskButton === true,
    allowOverdueTimeExtension: input.allowOverdueTimeExtension === true,
    allowEditCompletedTaskActualTime: input.allowEditCompletedTaskActualTime === true,
    allowAdminHotelTimeEditing: input.allowAdminHotelTimeEditing === true,
    allowEditDeleteLockedSchedules: input.allowEditDeleteLockedSchedules === true,
    allowDeleteArchivedSchedules: input.allowDeleteArchivedSchedules === true,
    workSupervisionEnabled: input.workSupervisionEnabled === true,
    workSupervisionCountdownMinutes: Number.isInteger(Number(input.workSupervisionCountdownMinutes))
      && Number(input.workSupervisionCountdownMinutes) >= 1
      && Number(input.workSupervisionCountdownMinutes) <= 30
        ? Number(input.workSupervisionCountdownMinutes)
        : 5,
    workSupervisionLunchCreditMinutes: Number.isInteger(Number(input.workSupervisionLunchCreditMinutes))
      && Number(input.workSupervisionLunchCreditMinutes) >= 0
      && Number(input.workSupervisionLunchCreditMinutes) <= 30
        ? Number(input.workSupervisionLunchCreditMinutes)
        : (
          Number.isInteger(Number(input.workSupervisionCountdownMinutes))
          && Number(input.workSupervisionCountdownMinutes) >= 1
          && Number(input.workSupervisionCountdownMinutes) <= 30
            ? Number(input.workSupervisionCountdownMinutes)
            : 5
        ),
    ...(() => {
      const legacyUid = typeof input.workSupervisionExcludedEmployeeUid === "string"
        ? input.workSupervisionExcludedEmployeeUid.trim()
        : "";
      const rawUids = Array.isArray(input.workSupervisionExcludedEmployeeUids)
        ? input.workSupervisionExcludedEmployeeUids
        : (legacyUid ? [legacyUid] : []);
      const workSupervisionExcludedEmployeeUids = [...new Set(
        rawUids.map((uid) => String(uid || "").trim()).filter(Boolean)
      )];

      const names = {};
      if (input.workSupervisionExcludedEmployeeNames && typeof input.workSupervisionExcludedEmployeeNames === "object" && !Array.isArray(input.workSupervisionExcludedEmployeeNames)) {
        Object.entries(input.workSupervisionExcludedEmployeeNames).forEach(([uid, name]) => {
          const safeUid = String(uid || "").trim();
          const safeName = String(name || "").trim();
          if (safeUid && safeName) names[safeUid] = safeName;
        });
      }
      if (Array.isArray(input.workSupervisionExcludedEmployees)) {
        input.workSupervisionExcludedEmployees.forEach((employee) => {
          const safeUid = String(employee?.uid || "").trim();
          const safeName = String(employee?.name || "").trim();
          if (safeUid && safeName) names[safeUid] = safeName;
        });
      }
      const legacyName = typeof input.workSupervisionExcludedEmployeeName === "string"
        ? input.workSupervisionExcludedEmployeeName.trim()
        : "";
      if (legacyUid && legacyName && !names[legacyUid]) names[legacyUid] = legacyName;

      return {
        workSupervisionExcludedEmployeeUids,
        workSupervisionExcludedEmployeeNames: names,
        // Duy trì tương thích với các đoạn code hoặc dữ liệu cũ.
        workSupervisionExcludedEmployeeUid: workSupervisionExcludedEmployeeUids[0] || "",
        workSupervisionExcludedEmployeeName: names[workSupervisionExcludedEmployeeUids[0]] || legacyName || ""
      };
    })()
  };
}

function getWorkOrderControlSettings() {
  return normalizeWorkOrderControlSettings(state.workOrderControlSettings);
}

function getConfiguredMaxExtendMinutes() {
  return getWorkOrderControlSettings().maxExtendMinutes;
}

function isWorkOrderDeletionLocked() {
  return getWorkOrderControlSettings().preventWorkOrderDeletion === true;
}

function isOverdueTimeExtensionAllowed() {
  return getWorkOrderControlSettings().allowOverdueTimeExtension === true;
}

function isCompletedTaskActualTimeEditAllowed() {
  return getWorkOrderControlSettings().allowEditCompletedTaskActualTime === true;
}

function isAdminHotelTimeEditingAllowed() {
  return getWorkOrderControlSettings().allowAdminHotelTimeEditing === true;
}

function isDispatchedPhotoRequirementEditingLocked(task = {}) {
  return getWorkOrderControlSettings().preventDispatchedPhotoRequirementEditing === true
    && task.status !== "draft";
}

function isEndTaskButtonHidden() {
  return getWorkOrderControlSettings().hideEndTaskButton === true;
}

function canEditTaskPhotoRequirement(task = {}, mode = "admin") {
  return mode === "admin"
    && hasPermission("managePhotoRequirements")
    && !isHotelTask(task)
    && task.scheduledWorkOrder !== true
    && task.status !== "completed"
    && !isDispatchedPhotoRequirementEditingLocked(task);
}

function getTaskExtensionTotalMinutes(task = {}) {
  const storedTotal = Number(task.timeExtensionTotalMinutes);
  if (Number.isFinite(storedTotal) && storedTotal >= 0) return storedTotal;

  const extensions = Array.isArray(task.timeExtensions) ? task.timeExtensions : [];
  return extensions.reduce((sum, item) => {
    const minutes = Number(item?.minutes || 0);
    return sum + (Number.isFinite(minutes) && minutes > 0 ? minutes : 0);
  }, 0);
}

function getRemainingExtendMinutes(task = {}) {
  const maxMinutes = getConfiguredMaxExtendMinutes();
  if (!maxMinutes) return null;
  return Math.max(0, maxMinutes - getTaskExtensionTotalMinutes(task));
}

// =========================
// DOM helpers
// =========================
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

const els = {
  startupView: $("#startupView"),
  startupStatus: $("#startupStatus"),
  startupRetry: $("#startupRetry"),
  loginView: $("#loginView"),
  appView: $("#appView"),
  adminView: $("#adminView"),
  employeeView: $("#employeeView"),
  currentUserText: $("#currentUserText"),
  loginForm: $("#loginForm"),
  installPwaBtn: $("#installPwaBtn"),
  installPwaHelp: $("#installPwaHelp"),
  logoutBtn: $("#logoutBtn"),
  mobileTopbarMenuBtn: $("#mobileTopbarMenuBtn"),
  mobileTopbarMenu: $("#mobileTopbarMenu"),
  mobileNotificationPermissionBtn: $("#mobileNotificationPermissionBtn"),
  mobileLogoutBtn: $("#mobileLogoutBtn"),
  createEmployeeForm: $("#createEmployeeForm"),
  employeeList: $("#employeeList"),
  employeeSearch: $("#employeeSearch"),
  employeeRoleFilter: $("#employeeRoleFilter"),
  employeeStats: $("#employeeStats"),
  openEmployeeStatusHistoryBtn: $("#openEmployeeStatusHistoryBtn"),
  employeeStatusHistoryModal: $("#employeeStatusHistoryModal"),
  employeeStatusHistoryList: $("#employeeStatusHistoryList"),
  employeeStatusHistorySummary: $("#employeeStatusHistorySummary"),
  employeeStatusHistoryDateMode: $("#employeeStatusHistoryDateMode"),
  employeeStatusHistoryEmployeeFilter: $("#employeeStatusHistoryEmployeeFilter"),
  employeeStatusHistoryCustomRange: $("#employeeStatusHistoryCustomRange"),
  employeeStatusHistoryDateFrom: $("#employeeStatusHistoryDateFrom"),
  employeeStatusHistoryDateTo: $("#employeeStatusHistoryDateTo"),
  employeeStatusHistoryFilterSummary: $("#employeeStatusHistoryFilterSummary"),
  createStaffAccountPanel: $("#createStaffAccountPanel"),
  staffAccountRole: $("#staffAccountRole"),
  employeeGroupField: $("#employeeGroupField"),
  employeeGroupSelect: $("#employeeGroupSelect"),
  openEmployeeGroupManagerBtn: $("#openEmployeeGroupManagerBtn"),
  employeeGroupManagerModal: $("#employeeGroupManagerModal"),
  employeeGroupForm: $("#employeeGroupForm"),
  newEmployeeGroupName: $("#newEmployeeGroupName"),
  createEmployeeGroupBtn: $("#createEmployeeGroupBtn"),
  employeeGroupList: $("#employeeGroupList"),
  employeeProfileEditorModal: $("#employeeProfileEditorModal"),
  employeeProfileEditorEmail: $("#employeeProfileEditorEmail"),
  employeeProfileEditorForm: $("#employeeProfileEditorForm"),
  employeeProfileName: $("#employeeProfileName"),
  employeeProfileGroupSelect: $("#employeeProfileGroupSelect"),
  saveEmployeeProfileBtn: $("#saveEmployeeProfileBtn"),
  createSupervisorPermissions: $("#createSupervisorPermissions"),
  createSupervisorPermissionList: $("#createSupervisorPermissionList"),
  selectAllCreateSupervisorPermissions: $("#selectAllCreateSupervisorPermissions"),
  clearCreateSupervisorPermissions: $("#clearCreateSupervisorPermissions"),
  supervisorPermissionModal: $("#supervisorPermissionModal"),
  supervisorPermissionModalAccount: $("#supervisorPermissionModalAccount"),
  editSupervisorPermissionList: $("#editSupervisorPermissionList"),
  selectAllEditSupervisorPermissions: $("#selectAllEditSupervisorPermissions"),
  clearEditSupervisorPermissions: $("#clearEditSupervisorPermissions"),
  saveSupervisorPermissionsBtn: $("#saveSupervisorPermissionsBtn"),
  openTaskModalBtn: $("#openTaskModalBtn"),
  floatingCreateTaskBtn: $("#floatingCreateTaskBtn"),
  openScheduledWorkOrderBtn: $("#openScheduledWorkOrderBtn"),
  openWorkTemplatePageBtn: $("#openWorkTemplatePageBtn"),
  openEmployeeManagerPageBtn: $("#openEmployeeManagerPageBtn"),
  exportDataBtn: $("#exportDataBtn"),
  importDataBtn: $("#importDataBtn"),
  importDataInput: $("#importDataInput"),
  openGoogleCalendarImportBtn: $("#openGoogleCalendarImportBtn"),
  openGoogleCalendarImportMobileBtn: $("#openGoogleCalendarImportMobileBtn"),
  openImageGalleryBtn: $("#openImageGalleryBtn"),
  googleCalendarImportModal: $("#googleCalendarImportModal"),
  googleCalendarImportCloseBtn: $("#googleCalendarImportCloseBtn"),
  googleCalendarImportForm: $("#googleCalendarImportForm"),
  googleCalendarIdInput: $("#googleCalendarIdInput"),
  googleCalendarApiKeyInput: $("#googleCalendarApiKeyInput"),
  googleCalendarRangeMode: $("#googleCalendarRangeMode"),
  googleCalendarFromDate: $("#googleCalendarFromDate"),
  googleCalendarToDate: $("#googleCalendarToDate"),
  googleCalendarCustomRange: $("#googleCalendarCustomRange"),
  googleCalendarSavedStatus: $("#googleCalendarSavedStatus"),
  googleCalendarSetupSection: $("#googleCalendarSetupSection"),
  googleCalendarPreviewSection: $("#googleCalendarPreviewSection"),
  googleCalendarPreviewSummary: $("#googleCalendarPreviewSummary"),
  googleCalendarPreviewList: $("#googleCalendarPreviewList"),
  googleCalendarSelectAll: $("#googleCalendarSelectAll"),
  googleCalendarSelectedCount: $("#googleCalendarSelectedCount"),
  googleCalendarSecondaryBtn: $("#googleCalendarSecondaryBtn"),
  syncGoogleCalendarBtn: $("#syncGoogleCalendarBtn"),
  mobileDataActionsGroup: $("#mobileDataActionsGroup"),
  mobileDataMenuBtn: $("#mobileDataMenuBtn"),
  mobileDataMenu: $("#mobileDataMenu"),
  managementDashboardEyebrow: $("#managementDashboardEyebrow"),
  supervisorPermissionBanner: $("#supervisorPermissionBanner"),
  employeeManagerView: $("#employeeManagerView"),
  backToAdminFromEmployeesBtn: $("#backToAdminFromEmployeesBtn"),
  workTemplateView: $("#workTemplateView"),
  backToAdminBtn: $("#backToAdminBtn"),
  openWorkTemplateModalBtn: $("#openWorkTemplateModalBtn"),
  workTemplateModal: $("#workTemplateModal"),
  workTemplateForm: $("#workTemplateForm"),
  workTemplateModalTitle: $("#workTemplateModalTitle"),
  workTemplateName: $("#workTemplateName"),
  workTemplateHours: $("#workTemplateHours"),
  workTemplateMinutes: $("#workTemplateMinutes"),
  saveWorkTemplateBtn: $("#saveWorkTemplateBtn"),
  deleteWorkTemplateBtn: $("#deleteWorkTemplateBtn"),
  workTemplateSearch: $("#workTemplateSearch"),
  clearWorkTemplateSearchBtn: $("#clearWorkTemplateSearchBtn"),
  workTemplateList: $("#workTemplateList"),
  workTemplateOptions: $("#workTemplateOptions"),
  taskModal: $("#taskModal"),
  createTaskForm: $("#createTaskForm"),
  workOrderName: $("#workOrderName"),
  addTaskRowBtn: $("#addTaskRowBtn"),
  taskRowsContainer: $("#taskRowsContainer"),
  saveDraftBtn: $("#saveDraftBtn"),
  createTaskBtn: $("#createTaskBtn"),
  scheduledWorkOrderConfig: $("#scheduledWorkOrderConfig"),
  scheduledWorkOrderDate: $("#scheduledWorkOrderDate"),
  scheduledWorkOrderTime: $("#scheduledWorkOrderTime"),
  scheduledWorkOrderTimeSegments: $("#scheduledWorkOrderTimeSegments"),
  scheduledWorkOrderTimeField: $("#scheduledWorkOrderTimeField"),
  scheduledWorkOrderTimePickerBtn: $("#scheduledWorkOrderTimePickerBtn"),
  scheduledWorkOrderTimePicker: $("#scheduledWorkOrderTimePicker"),
  scheduledWorkOrderTimePickerParts: $("#scheduledWorkOrderTimePickerParts"),
  scheduledWorkOrderTimePickerValues: $("#scheduledWorkOrderTimePickerValues"),
  scheduledWorkOrderTimePickerPreview: $("#scheduledWorkOrderTimePickerPreview"),
  scheduledWorkOrderTimePickerCancel: $("#scheduledWorkOrderTimePickerCancel"),
  scheduledWorkOrderTimePickerApply: $("#scheduledWorkOrderTimePickerApply"),
  scheduledWorkOrderGroup: $("#scheduledWorkOrderGroup"),
  scheduledWorkOrderCountdownMinutes: $("#scheduledWorkOrderCountdownMinutes"),
  scheduledWorkOrderCountdownPreview: $("#scheduledWorkOrderCountdownPreview"),
  scheduledWorkOrderRepeatMode: $("#scheduledWorkOrderRepeatMode"),
  scheduledWorkOrderEditDeletePolicy: $("#scheduledWorkOrderEditDeletePolicy"),
  viewScheduledWorkOrdersBtn: $("#viewScheduledWorkOrdersBtn"),
  viewScheduledWorkOrdersHeaderBtn: $("#viewScheduledWorkOrdersHeaderBtn"),
  scheduleWorkOrderBtn: $("#scheduleWorkOrderBtn"),
  cancelScheduledDraftEditBtn: $("#cancelScheduledDraftEditBtn"),
  saveScheduledDraftEditBtn: $("#saveScheduledDraftEditBtn"),
  scheduledWorkOrderListModal: $("#scheduledWorkOrderListModal"),
  scheduledWorkOrderList: $("#scheduledWorkOrderList"),
  scheduledWorkOrderDeleteModal: $("#scheduledWorkOrderDeleteModal"),
  scheduledWorkOrderDeleteForm: $("#scheduledWorkOrderDeleteForm"),
  scheduledWorkOrderDeleteSummary: $("#scheduledWorkOrderDeleteSummary"),
  scheduledWorkOrderDeleteTitle: $("#scheduledWorkOrderDeleteTitle"),
  scheduledWorkOrderDeleteReasonField: $("#scheduledWorkOrderDeleteReasonField"),
  scheduledWorkOrderDeleteReason: $("#scheduledWorkOrderDeleteReason"),
  scheduledWorkOrderDeleteError: $("#scheduledWorkOrderDeleteError"),
  scheduledWorkOrderDeleteWarning: $("#scheduledWorkOrderDeleteWarning"),
  confirmScheduledWorkOrderDeleteBtn: $("#confirmScheduledWorkOrderDeleteBtn"),
  scheduledWorkOrderStatusFilter: $("#scheduledWorkOrderStatusFilter"),
  scheduledWorkOrderTimeFilter: $("#scheduledWorkOrderTimeFilter"),
  scheduledWorkOrderDateFilterField: $("#scheduledWorkOrderDateFilterField"),
  scheduledWorkOrderDateFilter: $("#scheduledWorkOrderDateFilter"),
  scheduledWorkOrderDateRangeFilter: $("#scheduledWorkOrderDateRangeFilter"),
  scheduledWorkOrderDateFromFilter: $("#scheduledWorkOrderDateFromFilter"),
  scheduledWorkOrderDateToFilter: $("#scheduledWorkOrderDateToFilter"),
  scheduledWorkOrderFilterCount: $("#scheduledWorkOrderFilterCount"),
  scheduledWorkOrderPreviousDayBtn: $("#scheduledWorkOrderPreviousDayBtn"),
  scheduledWorkOrderNextDayBtn: $("#scheduledWorkOrderNextDayBtn"),
  scheduledGroupAssignmentModal: $("#scheduledGroupAssignmentModal"),
  scheduledGroupAssignmentForm: $("#scheduledGroupAssignmentForm"),
  scheduledGroupAssignmentSummary: $("#scheduledGroupAssignmentSummary"),
  scheduledGroupEmployeeSelect: $("#scheduledGroupEmployeeSelect"),
  scheduledGroupAssignmentHelp: $("#scheduledGroupAssignmentHelp"),
  confirmScheduledGroupAssignmentBtn: $("#confirmScheduledGroupAssignmentBtn"),
  deleteAllWorkOrdersBtn: $("#deleteAllWorkOrdersBtn"),
  openWorkOrderSettingsBtn: $("#openWorkOrderSettingsBtn"),
  workOrderSettingsPasswordModal: $("#workOrderSettingsPasswordModal"),
  workOrderSettingsPasswordForm: $("#workOrderSettingsPasswordForm"),
  workOrderSettingsPasswordInput: $("#workOrderSettingsPasswordInput"),
  workOrderSettingsPasswordError: $("#workOrderSettingsPasswordError"),
  verifyWorkOrderSettingsPasswordBtn: $("#verifyWorkOrderSettingsPasswordBtn"),
  toggleWorkOrderSettingsPasswordBtn: $("#toggleWorkOrderSettingsPasswordBtn"),
  workOrderSettingsModal: $("#workOrderSettingsModal"),
  workOrderSettingsForm: $("#workOrderSettingsForm"),
  manualLunchForm: $("#manualLunchForm"),
  manualLunchEmployees: $("#manualLunchEmployees"),
  manualLunchDate: $("#manualLunchDate"),
  manualLunchTime: $("#manualLunchTime"),
  manualLunchHours: $("#manualLunchHours"),
  manualLunchMinutes: $("#manualLunchMinutes"),
  manualLunchTimePicker: $("#manualLunchTimePicker"),
  manualLunchPickHour: $("#manualLunchPickHour"),
  manualLunchPickMinute: $("#manualLunchPickMinute"),
  manualLunchApplyTime: $("#manualLunchApplyTime"),
  manualLunchResult: $("#manualLunchResult"),
  createManualLunchBtn: $("#createManualLunchBtn"),
  enableMaxExtendMinutes: $("#enableMaxExtendMinutes"),
  maxExtendMinutesOptions: $("#maxExtendMinutesOptions"),
  preventWorkOrderDeletion: $("#preventWorkOrderDeletion"),
  preventDispatchedPhotoRequirementEditing: $("#preventDispatchedPhotoRequirementEditing"),
  hideEndTaskButton: $("#hideEndTaskButton"),
  allowOverdueTimeExtension: $("#allowOverdueTimeExtension"),
  allowEditCompletedTaskActualTime: $("#allowEditCompletedTaskActualTime"),
  allowAdminHotelTimeEditing: $("#allowAdminHotelTimeEditing"),
  allowEditDeleteLockedSchedules: $("#allowEditDeleteLockedSchedules"),
  allowDeleteArchivedSchedules: $("#allowDeleteArchivedSchedules"),
  enableWorkSupervision: $("#enableWorkSupervision"),
  workSupervisionSettingControls: $("#workSupervisionSettingControls"),
  workSupervisionCountdownMinutes: $("#workSupervisionCountdownMinutes"),
  workSupervisionLunchCreditMinutes: $("#workSupervisionLunchCreditMinutes"),
  workSupervisionExcludedEmployeeList: $("#workSupervisionExcludedEmployeeList"),
  workSupervisionSettingHelp: $("#workSupervisionSettingHelp"),
  saveWorkOrderSettingsBtn: $("#saveWorkOrderSettingsBtn"),
  actualTimeEditModal: $("#actualTimeEditModal"),
  actualTimeEditForm: $("#actualTimeEditForm"),
  actualTimeEditTaskTitle: $("#actualTimeEditTaskTitle"),
  actualTimeEditWorkOrderName: $("#actualTimeEditWorkOrderName"),
  actualTimeEditCurrentValue: $("#actualTimeEditCurrentValue"),
  actualTimeEditDeadlineValue: $("#actualTimeEditDeadlineValue"),
  actualTimeEditHours: $("#actualTimeEditHours"),
  actualTimeEditMinutes: $("#actualTimeEditMinutes"),
  actualTimeEditSecondsField: $("#actualTimeEditSecondsField"),
  actualTimeEditSeconds: $("#actualTimeEditSeconds"),
  actualTimeEditPreview: $("#actualTimeEditPreview"),
  saveActualTimeEditBtn: $("#saveActualTimeEditBtn"),
  adminWorkSupervisionBanner: $("#adminWorkSupervisionBanner"),
  adminWorkSupervisionMessage: $("#adminWorkSupervisionMessage"),
  adminWorkSupervisionCountdown: $("#adminWorkSupervisionCountdown"),
  employeeWorkSupervisionBanner: $("#employeeWorkSupervisionBanner"),
  employeeWorkSupervisionMessage: $("#employeeWorkSupervisionMessage"),
  employeeWorkSupervisionCountdown: $("#employeeWorkSupervisionCountdown"),
  extendTimeLimitNote: $("#extendTimeLimitNote"),
  destructiveConfirmModal: $("#destructiveConfirmModal"),
  destructiveConfirmBackdrop: $("#destructiveConfirmBackdrop"),
  destructiveConfirmTitle: $("#destructiveConfirmTitle"),
  destructiveConfirmMessage: $("#destructiveConfirmMessage"),
  destructiveConfirmDetails: $("#destructiveConfirmDetails"),
  destructiveConfirmCancelBtn: $("#destructiveConfirmCancelBtn"),
  destructiveConfirmAcceptBtn: $("#destructiveConfirmAcceptBtn"),
  scheduledArrivalModal: $("#scheduledArrivalModal"),
  scheduledArrivalBackdrop: $("#scheduledArrivalBackdrop"),
  scheduledArrivalSummary: $("#scheduledArrivalSummary"),
  scheduledArrivalCancelBtn: $("#scheduledArrivalCancelBtn"),
  mobileTaskPanelMenuBtn: $("#mobileTaskPanelMenuBtn"),
  mobileTaskPanelMenu: $("#mobileTaskPanelMenu"),
  adminMobileEmployeeStatusToggle: $("#adminMobileEmployeeStatusToggle"),
  adminMobileEmployeeStatusOverview: $("#adminMobileEmployeeStatusOverview"),
  adminMobileEmployeeStatusChevron: $("#adminMobileEmployeeStatusChevron"),
  adminEmployeeStatusDetailBackdrop: $("#adminEmployeeStatusDetailBackdrop"),
  adminEmployeeStatusDetailSheet: $("#adminEmployeeStatusDetailSheet"),
  adminEmployeeStatusDetailTitle: $("#adminEmployeeStatusDetailTitle"),
  adminEmployeeStatusDetailList: $("#adminEmployeeStatusDetailList"),
  adminEmployeeStatusDetailCloseBtn: $("#adminEmployeeStatusDetailCloseBtn"),
  adminEmployeeFilter: $("#adminEmployeeFilter"),
  adminStatusFilter: $("#adminStatusFilter"),
  adminCompletedTypeFilter: $("#adminCompletedTypeFilter"),
  adminCompletedTypeReport: $("#adminCompletedTypeReport"),
  adminDateMode: $("#adminDateMode"),
  adminSingleDate: $("#adminSingleDate"),
  adminDateFrom: $("#adminDateFrom"),
  adminDateTo: $("#adminDateTo"),
  adminClearDateFilter: $("#adminClearDateFilter"),
  adminDateSummary: $("#adminDateSummary"),
  adminTasksSyncStatus: $("#adminTasksSyncStatus"),
  adminWorkOrderSearch: $("#adminWorkOrderSearch"),
  adminClearWorkOrderSearch: $("#adminClearWorkOrderSearch"),
  adminWorkOrderSuggestions: $("#adminWorkOrderSuggestions"),
  adminWorkOrderSearchSummary: $("#adminWorkOrderSearchSummary"),
  adminMobileFilterModalRoot: $("#adminMobileFilterModalRoot"),
  adminMobileFilterBackdrop: $("#adminMobileFilterBackdrop"),
  adminMobileFilterSheet: $("#adminMobileFilterSheet"),
  adminMobileFilterOpenBtn: $("#adminMobileFilterOpenBtn"),
  adminMobileFilterCount: $("#adminMobileFilterCount"),
  adminMobileFilterCloseBtn: $("#adminMobileFilterCloseBtn"),
  adminMobileFilterResetBtn: $("#adminMobileFilterResetBtn"),
  adminMobileFilterApplyBtn: $("#adminMobileFilterApplyBtn"),
  adminActiveFilterChips: $("#adminActiveFilterChips"),
  adminMobileResultSummary: $("#adminMobileResultSummary"),
  adminEmployeeStatusSummary: $("#adminEmployeeStatusSummary"),
  adminTaskList: $("#adminTaskList"),
  desktopCompactViewBtn: $("#desktopCompactViewBtn"),
  desktopDetailedViewBtn: $("#desktopDetailedViewBtn"),
  employeeStatusFilter: $("#employeeStatusFilter"),
  employeeCompletedTypeFilter: $("#employeeCompletedTypeFilter"),
  employeeCompletedTypeReport: $("#employeeCompletedTypeReport"),
  employeeDateMode: $("#employeeDateMode"),
  employeeSingleDate: $("#employeeSingleDate"),
  employeeDateFrom: $("#employeeDateFrom"),
  employeeDateTo: $("#employeeDateTo"),
  employeeClearDateFilter: $("#employeeClearDateFilter"),
  employeeDateSummary: $("#employeeDateSummary"),
  employeeWorkOrderSearch: $("#employeeWorkOrderSearch"),
  employeeClearWorkOrderSearch: $("#employeeClearWorkOrderSearch"),
  employeeWorkOrderSuggestions: $("#employeeWorkOrderSuggestions"),
  employeeWorkOrderSearchSummary: $("#employeeWorkOrderSearchSummary"),
  employeeMobileFilterModalRoot: $("#employeeMobileFilterModalRoot"),
  employeeMobileFilterBackdrop: $("#employeeMobileFilterBackdrop"),
  employeeMobileFilterSheet: $("#employeeMobileFilterSheet"),
  employeeMobileFilterOpenBtn: $("#employeeMobileFilterOpenBtn"),
  employeeMobileFilterCount: $("#employeeMobileFilterCount"),
  employeeMobileFilterCloseBtn: $("#employeeMobileFilterCloseBtn"),
  employeeMobileFilterResetBtn: $("#employeeMobileFilterResetBtn"),
  employeeMobileFilterApplyBtn: $("#employeeMobileFilterApplyBtn"),
  employeeActiveFilterChips: $("#employeeActiveFilterChips"),
  employeeMobileResultSummary: $("#employeeMobileResultSummary"),
  employeeUnassignedWorkOrderCard: $("#employeeUnassignedWorkOrderCard"),
  employeeUnassignedWorkOrderCount: $("#employeeUnassignedWorkOrderCount"),
  employeeTaskList: $("#employeeTaskList"),
  statDraft: $("#statDraft"),
  statDoing: $("#statDoing"),
  statHotel: $("#statHotel"),
  statCompleted: $("#statCompleted"),
  enableNotificationsBtn: $("#enableNotificationsBtn"),
  taskReviewAlertEnableBtn: $("#taskReviewAlertEnableBtn"),
  mobileTaskReviewAlertEnableBtn: $("#mobileTaskReviewAlertEnableBtn"),
  notificationBellBtn: $("#notificationBellBtn"),
  notificationPanel: $("#notificationPanel"),
  notificationList: $("#notificationList"),
  notificationBadge: $("#notificationBadge"),
  markAllNotificationsReadBtn: $("#markAllNotificationsReadBtn"),
  deleteAllNotificationsBtn: $("#deleteAllNotificationsBtn"),
  chatToggleBtn: $("#chatToggleBtn"),
  chatUnreadBadge: $("#chatUnreadBadge"),
  chatDirectoryPanel: $("#chatDirectoryPanel"),
  chatDirectoryView: $("#chatDirectoryView"),
  chatDirectorySearch: $("#chatDirectorySearch"),
  chatDirectoryList: $("#chatDirectoryList"),
  chatDirectoryAllTab: $("#chatDirectoryAllTab"),
  chatDirectoryUnreadTab: $("#chatDirectoryUnreadTab"),
  chatDirectoryCloseBtn: $("#chatDirectoryCloseBtn"),
  openChatAdminBtn: $("#openChatAdminBtn"),
  chatMobileConversationView: $("#chatMobileConversationView"),
  chatMobileBackBtn: $("#chatMobileBackBtn"),
  chatMobileCloseBtn: $("#chatMobileCloseBtn"),
  chatMobileTitle: $("#chatMobileTitle"),
  chatMobileSubtitle: $("#chatMobileSubtitle"),
  chatMobileMessages: $("#chatMobileMessages"),
  chatMobileLoadMoreBtn: $("#chatMobileLoadMoreBtn"),
  chatMobileComposer: $("#chatMobileComposer"),
  chatMobileInput: $("#chatMobileInput"),
  chatMobileAttachBtn: $("#chatMobileAttachBtn"),
  chatMobileFileInput: $("#chatMobileFileInput"),
  chatMiniContainer: $("#chatMiniContainer"),
  chatMediaViewer: $("#chatMediaViewer"),
  chatMediaViewerCloseBtn: $("#chatMediaViewerCloseBtn"),
  chatMediaViewerContent: $("#chatMediaViewerContent"),
  chatAdminModal: $("#chatAdminModal"),
  chatAdminCloseBtn: $("#chatAdminCloseBtn"),
  chatAdminSearch: $("#chatAdminSearch"),
  chatAdminConversationList: $("#chatAdminConversationList"),
  extendTimeModal: $("#extendTimeModal"),
  extendTimeForm: $("#extendTimeForm"),
  extendTimeTaskTitle: $("#extendTimeTaskTitle"),
  extendMinutes: $("#extendMinutes"),
  extendReasonSelect: $("#extendReasonSelect"),
  newExtendReason: $("#newExtendReason"),
  addExtendReasonBtn: $("#addExtendReasonBtn"),
  extendReasonList: $("#extendReasonList"),
  extendReasonListToggle: $("#extendReasonListToggle"),
  extendReasonCount: $("#extendReasonCount"),
  confirmExtendTimeBtn: $("#confirmExtendTimeBtn"),
  reassignEmployeeModal: $("#reassignEmployeeModal"),
  reassignEmployeeForm: $("#reassignEmployeeForm"),
  reassignTaskTitle: $("#reassignTaskTitle"),
  reassignCurrentEmployee: $("#reassignCurrentEmployee"),
  reassignEmployeeSelect: $("#reassignEmployeeSelect"),
  confirmReassignEmployeeBtn: $("#confirmReassignEmployeeBtn"),
  photoRequiredCheckbox: $("#photoRequiredCheckbox"),
  requiredPhotoCount: $("#requiredPhotoCount"),
  photoRequirementBox: $("#photoRequirementBox"),
  hotelPhotoRequirementBox: $("#hotelPhotoRequirementBox"),
  hotelPhotoRequiredCheckbox: $("#hotelPhotoRequiredCheckbox"),
  hotelRequiredPhotoCount: $("#hotelRequiredPhotoCount"),
  hotelPhotoRequirementNote: $("#hotelPhotoRequirementNote"),
  photoReportView: $("#photoReportView"),
  imageGalleryView: $("#imageGalleryView"),
  backFromImageGalleryBtn: $("#backFromImageGalleryBtn"),
  imageGalleryDateMode: $("#imageGalleryDateMode"),
  imageGalleryUploaderFilter: $("#imageGalleryUploaderFilter"),
  imageGalleryWorkOrderFilter: $("#imageGalleryWorkOrderFilter"),
  imageGallerySingleDateField: $("#imageGallerySingleDateField"),
  imageGallerySingleDate: $("#imageGallerySingleDate"),
  imageGalleryDateFromField: $("#imageGalleryDateFromField"),
  imageGalleryDateFrom: $("#imageGalleryDateFrom"),
  imageGalleryDateToField: $("#imageGalleryDateToField"),
  imageGalleryDateTo: $("#imageGalleryDateTo"),
  imageGallerySummary: $("#imageGallerySummary"),
  imageGallerySelectAllBtn: $("#imageGallerySelectAllBtn"),
  imageGalleryClearBtn: $("#imageGalleryClearBtn"),
  imageGalleryDownloadBtn: $("#imageGalleryDownloadBtn"),
  imageGalleryDeleteBtn: $("#imageGalleryDeleteBtn"),
  imageGalleryGrid: $("#imageGalleryGrid"),
  backFromPhotoReportBtn: $("#backFromPhotoReportBtn"),
  photoReportModal: $("#photoReportModal"),
  photoReportTaskTitle: $("#photoReportTaskTitle"),
  photoReportSummary: $("#photoReportSummary"),
  photoReportGrid: $("#photoReportGrid"),
  photoSelectionToolbar: $("#photoSelectionToolbar"),
  photoSelectionCount: $("#photoSelectionCount"),
  photoSelectAllBtn: $("#photoSelectAllBtn"),
  photoClearSelectionBtn: $("#photoClearSelectionBtn"),
  downloadSelectedPhotosBtn: $("#downloadSelectedPhotosBtn"),
  shareSelectedPhotosBtn: $("#shareSelectedPhotosBtn"),
  deleteSelectedPhotosBtn: $("#deleteSelectedPhotosBtn"),
  downloadPhotoZipBtn: $("#downloadPhotoZipBtn"),
  sharePhotoReportBtn: $("#sharePhotoReportBtn"),
  photoViewer: $("#photoViewer"),
  photoViewerImage: $("#photoViewerImage"),
  photoViewerName: $("#photoViewerName"),
  photoViewerMeta: $("#photoViewerMeta"),
  photoViewerCounter: $("#photoViewerCounter"),
  photoViewerStage: $("#photoViewerStage"),
  photoViewerPrevBtn: $("#photoViewerPrevBtn"),
  photoViewerNextBtn: $("#photoViewerNextBtn"),
  photoViewerCloseBtn: $("#photoViewerCloseBtn"),
  photoViewerOpenOriginal: $("#photoViewerOpenOriginal")
};

// =========================
// Popup xác nhận thao tác xóa nguy hiểm
// =========================
let destructiveConfirmResolver = null;
let destructiveConfirmPreviousFocus = null;

function isDestructiveConfirmOpen() {
  return Boolean(
    els.destructiveConfirmModal
    && !els.destructiveConfirmModal.classList.contains("hidden")
  );
}

function closeDestructiveConfirmModal(confirmed = false) {
  if (!isDestructiveConfirmOpen()) return;

  els.destructiveConfirmModal.classList.add("hidden");
  els.destructiveConfirmModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("destructive-confirm-open");

  const resolver = destructiveConfirmResolver;
  destructiveConfirmResolver = null;

  const previousFocus = destructiveConfirmPreviousFocus;
  destructiveConfirmPreviousFocus = null;

  if (previousFocus instanceof HTMLElement && document.contains(previousFocus)) {
    requestAnimationFrame(() => previousFocus.focus({ preventScroll: true }));
  }

  resolver?.(Boolean(confirmed));
}

function requestDestructiveConfirmation({
  title = "Xác nhận xóa",
  message = "Bạn có chắc chắn muốn thực hiện thao tác này không?",
  details = "Hành động này không thể hoàn tác.",
  confirmLabel = "Xóa",
  cancelLabel = "Hủy"
} = {}) {
  // Fallback an toàn nếu HTML của popup chưa được tải đúng phiên bản.
  if (!els.destructiveConfirmModal || !els.destructiveConfirmAcceptBtn) {
    return Promise.resolve(window.confirm(`${message}\n\n${details}`));
  }

  if (isDestructiveConfirmOpen()) {
    closeDestructiveConfirmModal(false);
  }

  destructiveConfirmPreviousFocus = document.activeElement instanceof HTMLElement
    ? document.activeElement
    : null;

  if (els.destructiveConfirmTitle) els.destructiveConfirmTitle.textContent = title;
  if (els.destructiveConfirmMessage) els.destructiveConfirmMessage.textContent = message;
  if (els.destructiveConfirmDetails) {
    els.destructiveConfirmDetails.textContent = details;
    els.destructiveConfirmDetails.classList.toggle("hidden", !String(details || "").trim());
  }
  if (els.destructiveConfirmAcceptBtn) els.destructiveConfirmAcceptBtn.textContent = confirmLabel;
  if (els.destructiveConfirmCancelBtn) els.destructiveConfirmCancelBtn.textContent = cancelLabel;

  els.destructiveConfirmModal.classList.remove("hidden");
  els.destructiveConfirmModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("destructive-confirm-open");

  return new Promise((resolve) => {
    destructiveConfirmResolver = resolve;
    requestAnimationFrame(() => {
      els.destructiveConfirmCancelBtn?.focus({ preventScroll: true });
    });
  });
}

let scheduledArrivalChoiceWorkOrderId = "";
let scheduledArrivalChoicePreviousFocus = null;

function closeScheduledArrivalChoice({ restoreFocus = true } = {}) {
  if (!els.scheduledArrivalModal || els.scheduledArrivalModal.classList.contains("hidden")) return;
  els.scheduledArrivalModal.classList.add("hidden");
  els.scheduledArrivalModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("destructive-confirm-open");
  scheduledArrivalChoiceWorkOrderId = "";
  const previousFocus = scheduledArrivalChoicePreviousFocus;
  scheduledArrivalChoicePreviousFocus = null;
  if (restoreFocus && previousFocus instanceof HTMLElement && document.contains(previousFocus)) {
    requestAnimationFrame(() => previousFocus.focus({ preventScroll: true }));
  }
}

function openScheduledArrivalChoice(workOrderId, triggerButton) {
  const workOrder = state.workOrders.find((item) => item.id === workOrderId);
  if (!isAdminProfile() || !workOrder?.scheduleId || workOrder.scheduledWorkOrder !== true
    || workOrder.status !== "draft" || workOrder.scheduledGroupAssignmentPending !== true) {
    toast("Phiếu này không còn là Phiếu chưa giao việc được tạo từ lịch.", "error");
    return;
  }
  if (workOrder.scheduledEditDeletePolicy === "locked") {
    toast("Lịch này đã khóa Sửa-Xóa và không thể chuyển Phiếu.", "info");
    return;
  }
  if (!els.scheduledArrivalModal) {
    void convertScheduledTicketToOrdinaryDraft(workOrderId, triggerButton, "spa");
    return;
  }
  scheduledArrivalChoiceWorkOrderId = workOrderId;
  scheduledArrivalChoicePreviousFocus = triggerButton || document.activeElement;
  if (els.scheduledArrivalSummary) {
    els.scheduledArrivalSummary.textContent = `Chọn cách ghi nhận cho Phiếu “${workOrder.name || "Phiếu công việc"}”.`;
  }
  els.scheduledArrivalModal.classList.remove("hidden");
  els.scheduledArrivalModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("destructive-confirm-open");
  requestAnimationFrame(() => {
    els.scheduledArrivalModal?.querySelector('[data-scheduled-arrival-choice="spa"]')?.focus({ preventScroll: true });
  });
}

els.destructiveConfirmCancelBtn?.addEventListener("click", () => {
  closeDestructiveConfirmModal(false);
});

els.destructiveConfirmAcceptBtn?.addEventListener("click", () => {
  closeDestructiveConfirmModal(true);
});

els.destructiveConfirmBackdrop?.addEventListener("click", () => {
  closeDestructiveConfirmModal(false);
});

els.scheduledArrivalCancelBtn?.addEventListener("click", closeScheduledArrivalChoice);
els.scheduledArrivalBackdrop?.addEventListener("click", closeScheduledArrivalChoice);
els.scheduledArrivalModal?.addEventListener("click", async (event) => {
  const choiceButton = event.target.closest("[data-scheduled-arrival-choice]");
  if (!choiceButton) return;
  const workOrderId = scheduledArrivalChoiceWorkOrderId;
  const triggerButton = scheduledArrivalChoicePreviousFocus;
  const arrivalType = choiceButton.dataset.scheduledArrivalChoice === "hotel" ? "hotel" : "spa";
  closeScheduledArrivalChoice({ restoreFocus: false });
  if (triggerButton instanceof HTMLElement && document.contains(triggerButton)) {
    triggerButton.focus({ preventScroll: true });
  }
  await convertScheduledTicketToOrdinaryDraft(workOrderId, triggerButton, arrivalType);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !els.scheduledArrivalModal?.classList.contains("hidden")) {
    event.preventDefault();
    closeScheduledArrivalChoice();
    return;
  }
  if (event.key !== "Escape" || !isDestructiveConfirmOpen()) return;
  event.preventDefault();
  closeDestructiveConfirmModal(false);
});

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function setButtonLoading(button, isLoading, textWhenLoading = "Đang xử lý...") {
  if (!button) return;

  if (isLoading) {
    button.dataset.originalText = button.textContent;
    button.textContent = textWhenLoading;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.originalText || button.textContent;
    button.disabled = false;
  }
}

function toast(message, type = "info") {
  const item = document.createElement("div");
  item.className = `toast ${type}`;
  item.textContent = message;
  $("#toastHost").appendChild(item);

  setTimeout(() => item.remove(), 4200);
}

function requirePermission(permissionKey, deniedMessage = "Tài khoản của bạn chưa được Admin cấp quyền thực hiện chức năng này.") {
  if (hasPermission(permissionKey)) return true;
  toast(deniedMessage, "error");
  return false;
}

function timestampToDate(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  if (value instanceof Date) return value;

  // Dữ liệu Chat có thể đến từ Firestore listener (Timestamp) hoặc từ
  // Cloud Function dự phòng (milliseconds / ISO string). Chuẩn hóa tất cả
  // về Date để giao diện sắp xếp và hiển thị thời gian nhất quán.
  if (typeof value === "number" && Number.isFinite(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  if (typeof value === "string") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  if (typeof value === "object" && Number.isFinite(Number(value.seconds))) {
    const milliseconds = Number(value.seconds) * 1000
      + Math.floor(Number(value.nanoseconds || 0) / 1e6);
    const date = new Date(milliseconds);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  return null;
}

function formatDateTime(value) {
  const date = timestampToDate(value);
  if (!date) return "--";

  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(date);
}

function formatFullDateTime(value) {
  const date = timestampToDate(value);
  if (!date) return "--";

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

function formatTimeWithSeconds(value) {
  const date = timestampToDate(value);
  if (!date) return "";

  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");

  return `${hours}:${minutes}:${seconds}`;
}

function formatFileSize(bytes = 0) {
  const size = Number(bytes) || 0;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function makeId(prefix = "id") {
  if (window.crypto?.randomUUID) return `${prefix}-${window.crypto.randomUUID()}`;
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function sanitizeStorageFileName(fileName = "image") {
  const name = String(fileName)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

  return name || "image";
}
function makeUniqueZipFileName(existingNames, fileName = "image") {
  const safeName = sanitizeStorageFileName(fileName || "image");
  const dotIndex = safeName.lastIndexOf(".");
  const baseName = dotIndex > 0 ? safeName.slice(0, dotIndex) : safeName;
  const extension = dotIndex > 0 ? safeName.slice(dotIndex) : ".jpg";
  let candidate = `${baseName}${extension}`;
  let counter = 2;

  while (existingNames.has(candidate.toLowerCase())) {
    candidate = `${baseName}-${counter}${extension}`;
    counter += 1;
  }

  existingNames.add(candidate.toLowerCase());
  return candidate;
}

function downloadBlobFile(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

let jsZipLoadPromise = null;
function loadJsZipWhenNeeded() {
  if (window.JSZip) return Promise.resolve(window.JSZip);
  if (jsZipLoadPromise) return jsZipLoadPromise;

  jsZipLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const timeoutId = window.setTimeout(() => fail(), 15000);
    function fail() {
      window.clearTimeout(timeoutId);
      script.remove();
      reject(new Error("Không tải được thư viện ZIP. Vui lòng kiểm tra kết nối rồi thử lại."));
    }
    script.async = true;
    script.src = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";
    script.onload = () => {
      window.clearTimeout(timeoutId);
      if (window.JSZip) resolve(window.JSZip);
      else fail();
    };
    script.onerror = fail;
    document.head.appendChild(script);
  }).catch((error) => {
    jsZipLoadPromise = null;
    throw error;
  });
  return jsZipLoadPromise;
}

const PHOTO_UPLOAD_MAX_DIMENSION = 1280;
const PHOTO_UPLOAD_JPEG_QUALITY = 0.72;
const PHOTO_UPLOAD_MIN_OPTIMIZE_BYTES = 200 * 1024;

const PHOTO_CAPTURE_BEFORE_ASSIGNMENT_TOLERANCE_MS = 2 * 60 * 1000;

function readExifAscii(view, offset, length) {
  if (!Number.isFinite(offset) || !Number.isFinite(length) || offset < 0 || length <= 0 || offset + length > view.byteLength) return "";
  let value = "";
  for (let index = 0; index < length; index += 1) {
    const code = view.getUint8(offset + index);
    if (!code) break;
    value += String.fromCharCode(code);
  }
  return value.trim();
}

function parseExifDateText(value = "") {
  const match = String(value).trim().match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (!match) return null;
  const [, year, month, day, hour, minute, second] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second));
  return Number.isNaN(date.getTime()) ? null : date;
}

function readTiffIfdEntries(view, tiffStart, ifdOffset, littleEndian) {
  const absoluteOffset = tiffStart + ifdOffset;
  if (absoluteOffset < 0 || absoluteOffset + 2 > view.byteLength) return [];
  const count = view.getUint16(absoluteOffset, littleEndian);
  const entries = [];
  for (let index = 0; index < count; index += 1) {
    const entryOffset = absoluteOffset + 2 + index * 12;
    if (entryOffset + 12 > view.byteLength) break;
    entries.push({
      tag: view.getUint16(entryOffset, littleEndian),
      type: view.getUint16(entryOffset + 2, littleEndian),
      count: view.getUint32(entryOffset + 4, littleEndian),
      valueOffset: entryOffset + 8,
      rawValue: view.getUint32(entryOffset + 8, littleEndian)
    });
  }
  return entries;
}

function readExifEntryAscii(view, tiffStart, entry, littleEndian) {
  if (!entry || entry.type !== 2 || !entry.count) return "";
  const dataOffset = entry.count <= 4 ? entry.valueOffset : tiffStart + entry.rawValue;
  return readExifAscii(view, dataOffset, entry.count);
}

async function readPhotoCapturedAt(file) {
  const fallbackDate = Number(file?.lastModified || 0) > 946684800000
    ? new Date(Number(file.lastModified))
    : null;

  try {
    const type = String(file?.type || "").toLowerCase();
    const name = String(file?.name || "").toLowerCase();
    const canContainJpegExif = type.includes("jpeg") || type.includes("jpg") || /\.jpe?g$/i.test(name);
    if (!canContainJpegExif) {
      return fallbackDate && !Number.isNaN(fallbackDate.getTime())
        ? { date: fallbackDate, source: "file_last_modified" }
        : { date: null, source: "unavailable" };
    }

    const buffer = await file.slice(0, Math.min(file.size, 1024 * 1024)).arrayBuffer();
    const view = new DataView(buffer);
    if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) throw new Error("Not JPEG");

    let offset = 2;
    while (offset + 4 <= view.byteLength) {
      if (view.getUint8(offset) !== 0xff) break;
      const marker = view.getUint8(offset + 1);
      const segmentLength = view.getUint16(offset + 2, false);
      if (segmentLength < 2 || offset + 2 + segmentLength > view.byteLength) break;

      if (marker === 0xe1 && segmentLength >= 10 && readExifAscii(view, offset + 4, 6) === "Exif") {
        const tiffStart = offset + 10;
        if (tiffStart + 8 > view.byteLength) break;
        const byteOrder = view.getUint16(tiffStart, false);
        const littleEndian = byteOrder === 0x4949;
        if (!littleEndian && byteOrder !== 0x4d4d) break;
        if (view.getUint16(tiffStart + 2, littleEndian) !== 42) break;

        const ifd0Offset = view.getUint32(tiffStart + 4, littleEndian);
        const ifd0Entries = readTiffIfdEntries(view, tiffStart, ifd0Offset, littleEndian);
        const exifPointer = ifd0Entries.find((entry) => entry.tag === 0x8769);
        const exifEntries = exifPointer
          ? readTiffIfdEntries(view, tiffStart, exifPointer.rawValue, littleEndian)
          : [];

        const dateEntry = exifEntries.find((entry) => entry.tag === 0x9003)
          || exifEntries.find((entry) => entry.tag === 0x9004)
          || ifd0Entries.find((entry) => entry.tag === 0x0132);
        const exifDate = parseExifDateText(readExifEntryAscii(view, tiffStart, dateEntry, littleEndian));
        if (exifDate) return { date: exifDate, source: "exif" };
        break;
      }

      offset += 2 + segmentLength;
    }
  } catch (error) {
    console.warn("Không đọc được EXIF của ảnh:", file?.name, error);
  }

  return fallbackDate && !Number.isNaN(fallbackDate.getTime())
    ? { date: fallbackDate, source: "file_last_modified" }
    : { date: null, source: "unavailable" };
}

function getTaskAssignmentDate(task) {
  return timestampToDate(task?.dispatchedAt) || timestampToDate(task?.createdAt);
}

function isPhotoCapturedBeforeTaskAssignment(capturedAt, task) {
  const capturedDate = capturedAt instanceof Date ? capturedAt : timestampToDate(capturedAt);
  const assignmentDate = getTaskAssignmentDate(task);
  if (!capturedDate || !assignmentDate) return false;
  return capturedDate.getTime() + PHOTO_CAPTURE_BEFORE_ASSIGNMENT_TOLERANCE_MS < assignmentDate.getTime();
}

function isTruthyPhotoValidationFlag(value) {
  if (value === true || value === 1) return true;
  const normalized = String(value ?? "").trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes";
}

function isPreAssignmentPhoto(photo) {
  return isTruthyPhotoValidationFlag(photo?.capturedBeforeAssignment)
    || isTruthyPhotoValidationFlag(photo?.takenBeforeDispatch);
}

function isInvalidReportPhoto(photo) {
  const validationStatus = String(photo?.validationStatus || photo?.validity || "").trim().toLowerCase();
  return isPreAssignmentPhoto(photo)
    || photo?.invalid === true
    || photo?.isInvalid === true
    || validationStatus === "invalid";
}

function getInvalidReportPhotoReason(photo) {
  if (isPreAssignmentPhoto(photo)) return "Ảnh chụp trước khi giao việc";
  return String(photo?.invalidReason || photo?.validationMessage || "Ảnh báo cáo không hợp lệ").trim()
    || "Ảnh báo cáo không hợp lệ";
}

function getOptimizedImageFileName(fileName = "image.jpg") {
  const safeName = sanitizeStorageFileName(fileName || "image.jpg");
  const dotIndex = safeName.lastIndexOf(".");
  const baseName = dotIndex > 0 ? safeName.slice(0, dotIndex) : safeName;
  return `${baseName || "image"}.jpg`;
}

function loadImageElementFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Không đọc được hình “${file.name}”.`));
    };

    image.src = url;
  });
}

function canvasToBlob(canvas, type = "image/jpeg", quality = PHOTO_UPLOAD_JPEG_QUALITY) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Không tối ưu được hình ảnh."));
    }, type, quality);
  });
}

async function optimizePhotoFileForUpload(file) {
  const type = String(file?.type || "").toLowerCase();

  // GIF thường có animation; SVG/HEIC có thể không vẽ lên canvas ổn định trên mọi trình duyệt.
  if (!type.startsWith("image/") || type.includes("gif") || type.includes("svg") || type.includes("heic")) {
    return {
      file,
      optimized: false,
      originalName: file.name,
      originalSize: Number(file.size || 0),
      width: 0,
      height: 0
    };
  }

  // Hình quá nhỏ không cần tối ưu, tránh giảm chất lượng không cần thiết.
  if (Number(file.size || 0) < PHOTO_UPLOAD_MIN_OPTIMIZE_BYTES) {
    return {
      file,
      optimized: false,
      originalName: file.name,
      originalSize: Number(file.size || 0),
      width: 0,
      height: 0
    };
  }

  const image = await loadImageElementFromFile(file);
  const width = image.naturalWidth || image.width || 0;
  const height = image.naturalHeight || image.height || 0;

  if (!width || !height) {
    return {
      file,
      optimized: false,
      originalName: file.name,
      originalSize: Number(file.size || 0),
      width,
      height
    };
  }

  const scale = Math.min(1, PHOTO_UPLOAD_MAX_DIMENSION / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(image, 0, 0, targetWidth, targetHeight);

  const blob = await canvasToBlob(canvas, "image/jpeg", PHOTO_UPLOAD_JPEG_QUALITY);

  // Chỉ dùng bản tối ưu nếu thật sự nhỏ hơn bản gốc.
  if (!blob || blob.size >= Number(file.size || 0)) {
    return {
      file,
      optimized: false,
      originalName: file.name,
      originalSize: Number(file.size || 0),
      width,
      height
    };
  }

  const optimizedName = getOptimizedImageFileName(file.name);
  const optimizedFile = new File([blob], optimizedName, {
    type: "image/jpeg",
    lastModified: Date.now()
  });

  return {
    file: optimizedFile,
    optimized: true,
    originalName: file.name,
    originalSize: Number(file.size || 0),
    width: targetWidth,
    height: targetHeight
  };
}

function getOptimizationSummary(results = []) {
  const optimizedItems = results.filter((item) => item?.optimized);
  const originalTotal = results.reduce((sum, item) => sum + Number(item?.originalSize || item?.file?.size || 0), 0);
  const finalTotal = results.reduce((sum, item) => sum + Number(item?.file?.size || 0), 0);
  const savedBytes = Math.max(0, originalTotal - finalTotal);

  return {
    optimizedCount: optimizedItems.length,
    originalTotal,
    finalTotal,
    savedBytes
  };
}

const REPORT_PHOTO_CONTENT_HASH_ALGORITHM = "sha256-v1";
const REPORT_PHOTO_VISUAL_HASH_ALGORITHM = "dhash64-v1";

function bytesToHex(bytes = []) {
  return Array.from(bytes, (value) => Number(value || 0).toString(16).padStart(2, "0")).join("");
}

function createFallbackBinaryHash(buffer) {
  const bytes = new Uint8Array(buffer || new ArrayBuffer(0));
  let hash = 0x811c9dc5;

  for (let index = 0; index < bytes.length; index += 1) {
    hash ^= bytes[index];
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }

  return `fnv32-${hash.toString(16).padStart(8, "0")}-${bytes.length}`;
}

async function createReportPhotoContentHash(blob) {
  const buffer = await blob.arrayBuffer();

  if (globalThis.crypto?.subtle?.digest) {
    const digest = await globalThis.crypto.subtle.digest("SHA-256", buffer);
    return bytesToHex(new Uint8Array(digest));
  }

  return createFallbackBinaryHash(buffer);
}

function getPixelGrayValue(pixelData, offset) {
  return Math.round(
    Number(pixelData[offset] || 0) * 0.299
    + Number(pixelData[offset + 1] || 0) * 0.587
    + Number(pixelData[offset + 2] || 0) * 0.114
  );
}

async function createReportPhotoVisualHash(blob) {
  const image = await loadImageElementFromFile(blob);
  const sourceWidth = Number(image.naturalWidth || image.width || 0);
  const sourceHeight = Number(image.naturalHeight || image.height || 0);

  if (!sourceWidth || !sourceHeight) {
    return { visualHash: "", aspectRatio: 0 };
  }

  const canvas = document.createElement("canvas");
  canvas.width = 9;
  canvas.height = 8;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { visualHash: "", aspectRatio: sourceWidth / sourceHeight };

  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let bitText = "";

  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width - 1; x += 1) {
      const leftOffset = (y * canvas.width + x) * 4;
      const rightOffset = (y * canvas.width + x + 1) * 4;
      bitText += getPixelGrayValue(imageData, leftOffset) > getPixelGrayValue(imageData, rightOffset)
        ? "1"
        : "0";
    }
  }

  let visualHash = "";
  for (let index = 0; index < bitText.length; index += 4) {
    visualHash += Number.parseInt(bitText.slice(index, index + 4), 2).toString(16);
  }

  return {
    visualHash: visualHash.padStart(16, "0"),
    aspectRatio: sourceWidth / sourceHeight
  };
}

async function createReportPhotoFingerprint(blob) {
  const contentHash = await createReportPhotoContentHash(blob);
  let visualInfo = { visualHash: "", aspectRatio: 0 };

  try {
    visualInfo = await createReportPhotoVisualHash(blob);
  } catch (error) {
    console.warn("Không tạo được dấu vân tay hình ảnh, sẽ kiểm tra trùng bằng nội dung file:", error);
  }

  return {
    contentHash,
    contentHashAlgorithm: REPORT_PHOTO_CONTENT_HASH_ALGORITHM,
    visualHash: visualInfo.visualHash,
    visualHashAlgorithm: REPORT_PHOTO_VISUAL_HASH_ALGORITHM,
    aspectRatio: Number(visualInfo.aspectRatio || 0)
  };
}

function getStoredReportPhotoFingerprint(photo = {}) {
  return {
    contentHash: String(photo.contentHash || photo.binaryHash || "").trim().toLowerCase(),
    contentHashAlgorithm: String(photo.contentHashAlgorithm || "").trim(),
    visualHash: String(photo.visualHash || photo.perceptualHash || "").trim().toLowerCase(),
    visualHashAlgorithm: String(photo.visualHashAlgorithm || "").trim(),
    aspectRatio: Number(photo.aspectRatio || 0)
  };
}

function areReportPhotoFingerprintsDuplicate(first = {}, second = {}) {
  const firstContentHash = String(first.contentHash || "").trim().toLowerCase();
  const secondContentHash = String(second.contentHash || "").trim().toLowerCase();
  if (firstContentHash && secondContentHash && firstContentHash === secondContentHash) return true;

  const firstVisualHash = String(first.visualHash || "").trim().toLowerCase();
  const secondVisualHash = String(second.visualHash || "").trim().toLowerCase();
  if (!firstVisualHash || !secondVisualHash || firstVisualHash !== secondVisualHash) return false;

  const firstRatio = Number(first.aspectRatio || 0);
  const secondRatio = Number(second.aspectRatio || 0);
  if (!firstRatio || !secondRatio) return true;

  return Math.abs(firstRatio - secondRatio) <= 0.015;
}

async function getReportPhotoBlob(photo) {
  const path = String(photo?.storagePath || "").trim();
  if (path) return getBlob(storageRef(storage, path));

  const url = String(photo?.url || "").trim();
  if (!url) throw new Error("Ảnh báo cáo không có đường dẫn để kiểm tra trùng lặp.");

  const response = await fetch(url);
  if (!response.ok) throw new Error(`Không đọc được ảnh đã đăng (${response.status}).`);
  return response.blob();
}

async function getExistingReportPhotoFingerprints(task, button) {
  const photos = getTaskPhotos(task);
  const fingerprints = [];

  for (let index = 0; index < photos.length; index += 1) {
    const photo = photos[index];
    let fingerprint = getStoredReportPhotoFingerprint(photo);

    if (!fingerprint.contentHash && !fingerprint.visualHash) {
      try {
        if (button) button.textContent = `Đang đối chiếu ảnh cũ ${index + 1}/${photos.length}...`;
        const blob = await getReportPhotoBlob(photo);
        fingerprint = await createReportPhotoFingerprint(blob);
      } catch (error) {
        console.warn("Không tạo được dấu vân tay cho ảnh báo cáo cũ:", photo, error);
      }
    }

    if (fingerprint.contentHash || fingerprint.visualHash) fingerprints.push(fingerprint);
  }

  return fingerprints;
}

function findMatchingReportPhotoFingerprint(fingerprint, knownFingerprints = []) {
  return knownFingerprints.find((item) => areReportPhotoFingerprintsDuplicate(fingerprint, item)) || null;
}


function getTaskPhotos(task) {
  return Array.isArray(task?.photos) ? task.photos.filter((item) => item?.url) : [];
}

function getTaskPhotoCount(task) {
  const count = Number(task?.photoCount ?? getTaskPhotos(task).length ?? 0);
  return Number.isFinite(count) ? count : 0;
}

function getTaskInvalidPhotos(task) {
  return getTaskPhotos(task).filter((photo) => isInvalidReportPhoto(photo));
}

function getTaskInvalidPhotoCount(task) {
  return getTaskInvalidPhotos(task).length;
}

function getTaskValidPhotoCount(task) {
  return Math.max(0, getTaskPhotoCount(task) - getTaskInvalidPhotoCount(task));
}

function taskRequiresPhotos(task) {
  return !isHotelTask(task) && Boolean(task?.photoRequired);
}

function getTaskRequiredPhotoCount(task) {
  if (!taskRequiresPhotos(task)) return 0;
  const count = Number(task?.requiredPhotoCount || 0);
  return Number.isFinite(count) && count > 0 ? count : 1;
}

function getTaskPhotoCompletionState(task) {
  const required = taskRequiresPhotos(task);
  const requiredCount = getTaskRequiredPhotoCount(task);
  const totalCount = getTaskPhotoCount(task);
  const invalidCount = getTaskInvalidPhotoCount(task);
  const validCount = Math.max(0, totalCount - invalidCount);
  const enoughValidPhotos = !required || validCount >= requiredCount;
  const ready = !required || (enoughValidPhotos && invalidCount === 0);

  return {
    required,
    requiredCount,
    totalCount,
    validCount,
    invalidCount,
    enoughValidPhotos,
    ready
  };
}

function getTaskPhotoCompletionBlockedMessage(task) {
  const photoState = getTaskPhotoCompletionState(task);
  if (!photoState.required || photoState.ready) return "";

  if (photoState.invalidCount > 0) {
    const missingCount = Math.max(0, photoState.requiredCount - photoState.validCount);
    const replacementText = missingCount > 0
      ? ` Bạn cần đăng lại ít nhất ${missingCount} ảnh hợp lệ để đủ số lượng.`
      : ` Hãy xóa ${photoState.invalidCount} ảnh này trước khi hoàn thành.`;
    return `Có ${photoState.invalidCount} ảnh báo cáo không hợp lệ.${replacementText}`;
  }

  const missingCount = Math.max(0, photoState.requiredCount - photoState.validCount);
  return `Cần đăng thêm ${missingCount} ảnh báo cáo hợp lệ trước khi hoàn thành.`;
}

function hasEnoughRequiredPhotos(task) {
  return getTaskPhotoCompletionState(task).ready;
}

const LUNCH_BREAK_MAX_MINUTES_PER_DAY = 30;

function isLunchBreakTask(task) {
  return Boolean(task?.isLunchBreak);
}

function isHotelTask(task) {
  return Boolean(task?.isHotel);
}

const HOTEL_EXCLUSIVE_ACTIVE_STATUSES = new Set(["doing", "hotel", "redo", "overdue"]);

function isActivelyAssignedHotelTask(task) {
  return isHotelTask(task)
    && Boolean(String(task?.assignedToUid || "").trim())
    && HOTEL_EXCLUSIVE_ACTIVE_STATUSES.has(String(task?.status || ""));
}

function getHotelAssignmentBlockedMessage(task) {
  const taskTitle = String(task?.title || "Phiếu Hotel").trim() || "Phiếu Hotel";
  const employeeName = String(task?.assignedToName || "nhân viên đang thực hiện").trim();
  return `Phiếu Hotel “${taskTitle}” đang được giao cho ${employeeName}. Hãy đợi nhân viên này bấm Hoàn thành rồi mới giao Phiếu Hotel tiếp theo.`;
}

async function assertNoOtherActiveHotelTask(ignoredTaskIds = []) {
  const ignoredIds = new Set(
    (Array.isArray(ignoredTaskIds) ? ignoredTaskIds : [ignoredTaskIds])
      .map((value) => String(value || "").trim())
      .filter(Boolean)
  );
  const snapshot = await getDocs(query(collection(db, "tasks"), where("isHotel", "==", true)));
  const blocker = snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .find((task) => !ignoredIds.has(task.id) && isActivelyAssignedHotelTask(task));

  if (blocker) {
    throw new Error(getHotelAssignmentBlockedMessage(blocker));
  }
}

function isShipTask(task) {
  return Boolean(task?.isShip);
}

function isActiveLunchBreakTask(task) {
  return isLunchBreakTask(task)
    && Boolean(task?.assignedToUid)
    && !["draft", "waiting_assignee", "submitted", "completed"].includes(task.status);
}

function employeeHasActiveLunchBreak(employeeUid, ignoredTaskId = "") {
  if (!employeeUid) return false;

  return state.tasks.some((task) => (
    task.id !== ignoredTaskId
    && task.assignedToUid === employeeUid
    && isActiveLunchBreakTask(task)
  ));
}

function validateLunchBreakBasicRows(rows) {
  const invalidRow = rows.find((row) => row.isLunchBreak && Number(row.deadlineMinutes || 0) > LUNCH_BREAK_MAX_MINUTES_PER_DAY);
  if (invalidRow) {
    return `Công việc #${invalidRow.index + 1}: phiếu Nghỉ trưa không được lớn hơn ${LUNCH_BREAK_MAX_MINUTES_PER_DAY} phút.`;
  }

  const zeroRow = rows.find((row) => row.isLunchBreak && Number(row.deadlineMinutes || 0) <= 0);
  if (zeroRow) {
    return `Công việc #${zeroRow.index + 1}: thời gian Nghỉ trưa phải lớn hơn 0 phút.`;
  }

  return null;
}

function validateLunchBreakRowsForDispatch(rows) {
  const basicError = validateLunchBreakBasicRows(rows);
  if (basicError) return basicError;

  const plannedActiveKeys = new Set();

  for (const row of rows) {
    if (!row.isLunchBreak || !row.assignedToUid) continue;

    const employeeName = row.assignedEmployee?.name || row.assignedEmployee?.email || "nhân viên này";
    const activeKey = row.assignedToUid;
    const ignoredTaskId = row.taskId || "";

    if (plannedActiveKeys.has(activeKey)) {
      return `${employeeName} đã có 1 phiếu Nghỉ trưa trong chính lượt giao này. Mỗi nhân viên chỉ được có 1 phiếu Nghỉ trưa đang chạy.`;
    }

    if (employeeHasActiveLunchBreak(row.assignedToUid, ignoredTaskId)) {
      return `${employeeName} đang có phiếu Nghỉ trưa chưa báo hoàn thành. Chỉ tạo phiếu nghỉ trưa mới sau khi nhân viên đã bấm Hoàn thành.`;
    }

    plannedActiveKeys.add(activeKey);
  }

  return null;
}

function validateLunchBreakAssignment(task, employeeUid) {
  if (!isLunchBreakTask(task) || !employeeUid) return null;

  const employee = state.employees.find((item) => item.uid === employeeUid);
  const employeeName = employee?.name || employee?.email || "Nhân viên này";
  const deadlineMinutes = Number(task.deadlineMinutes || 0);

  if (deadlineMinutes <= 0 || deadlineMinutes > LUNCH_BREAK_MAX_MINUTES_PER_DAY) {
    return `Phiếu Nghỉ trưa chỉ được từ 1 đến ${LUNCH_BREAK_MAX_MINUTES_PER_DAY} phút.`;
  }

  if (employeeHasActiveLunchBreak(employeeUid, task.id)) {
    return `${employeeName} đang có phiếu Nghỉ trưa chưa báo hoàn thành. Chỉ chọn lại nhân viên sau khi phiếu Nghỉ trưa trước đã báo hoàn thành.`;
  }

  return null;
}

function getActiveTaskStatusFromFlags(value = {}) {
  if (value.isLunchBreak) return "lunch_break";
  if (value.isHotel) return "hotel";
  return "doing";
}

function formatDateOnly(value) {
  if (!value) return "--";
  const [year, month, day] = String(value).split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

function toLocalDateInputValue(date) {
  if (!(date instanceof Date)) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function todayInputValue() {
  return toLocalDateInputValue(new Date());
}

function yesterdayInputValue() {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return toLocalDateInputValue(date);
}

function tomorrowInputValue(referenceDate = new Date()) {
  const date = new Date(referenceDate);
  date.setDate(date.getDate() + 1);
  return toLocalDateInputValue(date);
}

function getMonthDateRange(monthOffset = 0) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const end = new Date(now.getFullYear(), now.getMonth() + monthOffset + 1, 0);

  return {
    from: toLocalDateInputValue(start),
    to: toLocalDateInputValue(end)
  };
}

function getDateRangeByMode(mode) {
  if (mode === "today") {
    const today = todayInputValue();
    return { from: today, to: today };
  }

  if (mode === "yesterday") {
    const yesterday = yesterdayInputValue();
    return { from: yesterday, to: yesterday };
  }

  if (mode === "current_month") return getMonthDateRange(0);
  if (mode === "previous_month") return getMonthDateRange(-1);

  return { from: "", to: "" };
}

function getTaskDateValue(task) {
  if (task?.scheduledWorkOrder === true) {
    if (task.scheduledForDate) return task.scheduledForDate;
    const scheduledWorkOrder = getWorkOrderMeta(task.workOrderId);
    const scheduledAt = timestampToDate(scheduledWorkOrder?.scheduledAt);
    if (scheduledWorkOrder?.scheduledWorkOrder === true && scheduledAt) return toLocalDateInputValue(scheduledAt);
  }
  if (task?.taskDate) return task.taskDate;
  return toLocalDateInputValue(timestampToDate(task?.createdAt));
}

function formatMinutes(totalMinutes = 0) {
  const totalSeconds = Math.max(0, Math.round((Number(totalMinutes) || 0) * 60));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [];

  if (hours) parts.push(`${hours} giờ`);
  if (minutes) parts.push(`${minutes} phút`);
  if (seconds) parts.push(`${seconds} giây`);
  return parts.join(" ") || "0 phút";
}

function formatCountdown(ms) {
  const abs = Math.abs(ms);
  const totalSeconds = Math.floor(abs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts = [];

  if (days) parts.push(`${days} ngày`);
  if (hours || days) parts.push(`${hours} giờ`);

  parts.push(`${minutes} phút`);
  parts.push(`${seconds} giây`);

  return parts.join(" ");
}

function statusLabel(status) {
  const labels = {
    draft: "Chưa giao việc",
    waiting_assignee: "Chờ chọn người",
    queued: "Đang chờ đến lượt",
    lunch_break: "Nghỉ trưa",
    hotel: "Hotel",
    ship: "Đang ship",
    doing: "Đang làm",
    near_due: "Gần hết giờ",
    overdue: "Quá hạn",
    submitted: "Chờ Admin xác nhận",
    completed: "Đã hoàn thành",
    redo: "Yêu cầu làm lại"
  };

  return labels[status] || status;
}

function getDisplayStatus(task) {
  if (task.status === "draft") return "draft";
  if (task.status === "waiting_assignee" || !task.assignedToUid) return "waiting_assignee";
  if (task.status === "completed") return "completed";
  if (task.status === "submitted") return "submitted";
  if (getBlockingQueuePredecessor(task)) return "queued";
  const queueStart = timestampToDate(task.queueStartAt);
  if (queueStart && Date.now() < queueStart.getTime()) return "queued";
  if (task.status === "lunch_break" || (task.isLunchBreak && task.status === "doing")) return "lunch_break";
  if (task.status === "hotel" || (task.isHotel && task.status === "doing")) return "hotel";

  if (task.status === "redo") {
    const deadline = timestampToDate(task.deadlineAt);
    if (deadline && Date.now() > deadline.getTime()) return "overdue";
    return "redo";
  }

  if (task.status === "overdue") return "overdue";

  const deadline = timestampToDate(task.deadlineAt);
  if (!deadline) return task.status || "doing";

  const remainingMs = deadline.getTime() - Date.now();

  if (remainingMs <= 0) return "overdue";
  if (isShipTask(task)) return "ship";

  const totalMs = Math.max(1, Number(task.deadlineMinutes || 1) * 60 * 1000);
  const nearThreshold = Math.min(15 * 60 * 1000, totalMs * 0.2);

  if (remainingMs <= nearThreshold) return "near_due";

  return "doing";
}

function taskCardClass(displayStatus) {
  return {
    draft: "is-draft",
    waiting_assignee: "is-waiting-assignee",
    queued: "is-queued",
    lunch_break: "is-lunch-break",
    hotel: "is-hotel",
    ship: "is-ship",
    doing: "",
    near_due: "is-near-due",
    overdue: "is-overdue",
    submitted: "is-submitted",
    completed: "is-completed",
    redo: "is-redo"
  }[displayStatus] || "";
}

function initials(name = "NV") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "NV";
}

// =========================
// PWA + Web Push notifications
// =========================
const PUSH_TOKEN_STORAGE_KEY = "shopTaskWebPushToken";
const PUSH_TOKEN_OWNER_STORAGE_KEY = "shopTaskWebPushTokenOwnerUid";
let serviceWorkerRegistrationPromise = window.__CULAO_PWA_INSTALL__?.serviceWorkerPromise || null;

registerServiceWorker();
updateNotificationPermissionButton();

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return Promise.resolve(null);
  if (serviceWorkerRegistrationPromise) {
    return Promise.resolve(serviceWorkerRegistrationPromise).then((registration) => {
      if (registration) state.pushServiceWorkerRegistration = registration;
      return registration;
    });
  }

  serviceWorkerRegistrationPromise = navigator.serviceWorker
    .register("./sw.js", { scope: "./" })
    .then(async (registration) => {
      state.pushServiceWorkerRegistration = registration;

      try {
        await registration.update();
      } catch (_) {
        // Trình duyệt có thể giới hạn kiểm tra cập nhật Service Worker. Không ảnh hưởng đăng ký hiện tại.
      }

      return registration;
    })
    .catch((error) => {
      serviceWorkerRegistrationPromise = null;
      console.warn("Không đăng ký được service worker:", error);
      return null;
    });

  return serviceWorkerRegistrationPromise;
}

function notificationSupported() {
  return "Notification" in window && "serviceWorker" in navigator;
}

function isIosDevice() {
  return shouldUseIosLongPolling(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);
}

function isStandaloneWebApp() {
  return window.matchMedia?.("(display-mode: standalone)")?.matches
    || window.navigator.standalone === true;
}


let deferredPwaInstallPrompt = window.__CULAO_PWA_INSTALL__?.promptEvent || null;
let pwaInstallPromptWaiters = [];
let pwaInstallCompletionHandled = false;

function isAndroidDevice() {
  return /android/i.test(navigator.userAgent);
}

function isChromiumBrowser() {
  const ua = navigator.userAgent || "";
  return /Chrome|CriOS|Edg|EdgiOS|SamsungBrowser/i.test(ua)
    && !/Firefox|FxiOS/i.test(ua);
}

function setPwaInstallHelp(message = "") {
  if (!els.installPwaHelp) return;
  els.installPwaHelp.innerHTML = message;
  els.installPwaHelp.hidden = !message;
}

function takePwaInstallPrompt() {
  const earlyState = window.__CULAO_PWA_INSTALL__;
  const promptEvent = deferredPwaInstallPrompt || earlyState?.promptEvent || null;
  if (!promptEvent) return null;

  deferredPwaInstallPrompt = null;
  if (earlyState) earlyState.promptEvent = null;
  return promptEvent;
}

function resolvePwaInstallPromptWaiters(promptEvent) {
  const waiters = pwaInstallPromptWaiters;
  pwaInstallPromptWaiters = [];
  waiters.forEach((resolve) => resolve(promptEvent));
}

function waitForPwaInstallPrompt(timeoutMs = 1800) {
  const available = deferredPwaInstallPrompt || window.__CULAO_PWA_INSTALL__?.promptEvent;
  if (available) return Promise.resolve(available);

  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      pwaInstallPromptWaiters = pwaInstallPromptWaiters.filter((item) => item !== finish);
      resolve(null);
    }, timeoutMs);

    const finish = (promptEvent) => {
      window.clearTimeout(timer);
      resolve(promptEvent || null);
    };

    pwaInstallPromptWaiters.push(finish);
  });
}

function refreshPwaInstallButton() {
  const button = els.installPwaBtn;
  if (!button) return;

  if (isStandaloneWebApp() || window.__CULAO_PWA_INSTALL__?.installed) {
    button.textContent = "Ứng dụng đã được cài đặt";
    button.disabled = true;
    setPwaInstallHelp("<strong>Culao Task đang chạy dưới dạng ứng dụng web độc lập.</strong>");
    return;
  }

  button.disabled = false;

  if (isIosDevice()) {
    button.textContent = "Cài đặt trên iPhone/iPad";
    return;
  }

  const promptReady = Boolean(
    deferredPwaInstallPrompt || window.__CULAO_PWA_INSTALL__?.promptEvent
  );
  button.textContent = promptReady ? "Cài đặt ứng dụng" : "Cài đặt";
}

function showIosPwaInstallGuide() {
  setPwaInstallHelp(
    "<strong>iPhone/iPad:</strong> Chrome trên iOS không được phép mở hộp cài đặt PWA. "
      + "Hãy mở đúng địa chỉ này bằng <strong>Safari</strong>, bấm nút <strong>Chia sẻ</strong>, "
      + "chọn <strong>Thêm vào Màn hình chính</strong>, rồi bấm <strong>Thêm</strong>. "
      + "Sau đó Culao Task sẽ chạy dưới dạng ứng dụng độc lập."
  );
}

function showAndroidPwaInstallPendingGuide() {
  setPwaInstallHelp(
    "<strong>Chrome đang kiểm tra điều kiện cài đặt ứng dụng.</strong> "
      + "Hãy giữ trang mở khoảng 30 giây và chạm vào trang ít nhất một lần. "
      + "Khi nút đổi thành <strong>“Cài đặt ứng dụng”</strong>, bấm nút để mở hộp cài đặt chính thức. "
      + "Nếu ứng dụng đã từng được cài, hãy gỡ bản cũ trước."
  );
}

function showDesktopPwaInstallGuide() {
  setPwaInstallHelp(
    "<strong>Trình duyệt chưa cấp hộp cài đặt.</strong> "
      + "Hãy dùng Chrome hoặc Edge ổn định, giữ trang mở một lúc rồi bấm lại. "
      + "Bạn cũng có thể mở menu trình duyệt và chọn <strong>Cài đặt ứng dụng</strong>."
  );
}

function handlePwaInstallPromptReady(event) {
  const promptEvent = event?.type === "beforeinstallprompt"
    ? event
    : window.__CULAO_PWA_INSTALL__?.promptEvent;

  if (event?.type === "beforeinstallprompt") {
    event.preventDefault();
  }

  if (promptEvent) {
    deferredPwaInstallPrompt = promptEvent;
    resolvePwaInstallPromptWaiters(promptEvent);
  }

  setPwaInstallHelp("");
  refreshPwaInstallButton();
}

window.addEventListener("beforeinstallprompt", handlePwaInstallPromptReady);
window.addEventListener("culao:pwa-install-ready", handlePwaInstallPromptReady);

function handlePwaInstalled() {
  if (pwaInstallCompletionHandled) return;
  pwaInstallCompletionHandled = true;
  deferredPwaInstallPrompt = null;
  if (window.__CULAO_PWA_INSTALL__) {
    window.__CULAO_PWA_INSTALL__.promptEvent = null;
    window.__CULAO_PWA_INSTALL__.installed = true;
  }
  resolvePwaInstallPromptWaiters(null);
  refreshPwaInstallButton();
  toast("Đã cài đặt Culao Task dưới dạng ứng dụng web.", "success");
}

window.addEventListener("appinstalled", handlePwaInstalled);
window.addEventListener("culao:pwa-installed", handlePwaInstalled);
window.matchMedia?.("(display-mode: standalone)")?.addEventListener?.("change", refreshPwaInstallButton);

async function openPwaInstallPrompt() {
  let promptEvent = takePwaInstallPrompt();

  if (!promptEvent) {
    await registerServiceWorker();
    try {
      await Promise.race([
        navigator.serviceWorker?.ready || Promise.resolve(null),
        new Promise((resolve) => window.setTimeout(resolve, 1200))
      ]);
    } catch (_) {
      // Việc đăng ký service worker sẽ được kiểm tra lại bằng sự kiện cài đặt.
    }

    await waitForPwaInstallPrompt(1200);
    promptEvent = takePwaInstallPrompt();
  }

  if (!promptEvent) return false;

  await promptEvent.prompt();
  const choice = await promptEvent.userChoice;
  if (choice?.outcome === "accepted") {
    toast("Đã xác nhận cài đặt Culao Task.", "success");
  } else {
    toast("Bạn đã hủy cài đặt ứng dụng.", "info");
  }
  return true;
}

els.installPwaBtn?.addEventListener("click", async () => {
  if (isStandaloneWebApp()) {
    refreshPwaInstallButton();
    toast("Culao Task đã được cài đặt trên thiết bị này.", "success");
    return;
  }

  if (isIosDevice()) {
    showIosPwaInstallGuide();
    return;
  }

  setButtonLoading(els.installPwaBtn, true, "Đang kiểm tra cài đặt...");
  setPwaInstallHelp("");

  try {
    const opened = await openPwaInstallPrompt();
    if (!opened) {
      if (isAndroidDevice() && isChromiumBrowser()) {
        showAndroidPwaInstallPendingGuide();
      } else {
        showDesktopPwaInstallGuide();
      }
    }
  } catch (error) {
    console.warn("Không mở được hộp cài đặt PWA:", error);
    if (isAndroidDevice() && isChromiumBrowser()) {
      showAndroidPwaInstallPendingGuide();
    } else {
      showDesktopPwaInstallGuide();
    }
  } finally {
    setButtonLoading(els.installPwaBtn, false);
    refreshPwaInstallButton();
  }
});

refreshPwaInstallButton();

function getConfiguredVapidKey() {
  const value = firebaseConfig?.messagingVapidKey
    || firebaseConfig?.vapidKey
    || "";
  return typeof value === "string" ? value.trim() : "";
}

function isFcmSubscriptionCredentialError(error) {
  const details = `${error?.code || ""} ${error?.message || error || ""}`.toLowerCase();
  return details.includes("messaging/token-subscribe-failed")
    || (details.includes("subscrib") && details.includes("authentication credential"));
}

async function resetStalePushSubscription(messaging, registration) {
  try {
    await deleteMessagingToken(messaging);
  } catch (error) {
    console.warn("Không xóa được đăng ký FCM cũ bằng Firebase SDK:", error);
  }

  try {
    const subscription = await registration?.pushManager?.getSubscription?.();
    if (subscription) await subscription.unsubscribe();
  } catch (error) {
    console.warn("Không xóa được Web Push subscription cũ:", error);
  }

  state.pushToken = "";
  state.pushTokenOwnerUid = "";
  localStorage.removeItem(PUSH_TOKEN_STORAGE_KEY);
  localStorage.removeItem(PUSH_TOKEN_OWNER_STORAGE_KEY);
  updateNotificationPermissionButton();
}

async function getMessagingTokenWithRecovery(messaging, tokenOptions) {
  try {
    return await getMessagingToken(messaging, tokenOptions);
  } catch (error) {
    if (!isFcmSubscriptionCredentialError(error)) throw error;

    console.warn("Đăng ký FCM cũ không còn hợp lệ, đang làm mới một lần:", error);
    await resetStalePushSubscription(messaging, tokenOptions.serviceWorkerRegistration);
    return getMessagingToken(messaging, tokenOptions);
  }
}

async function getPushMessaging() {
  if (state.pushMessaging) return state.pushMessaging;
  if (!(await isMessagingSupported())) return null;

  state.pushMessaging = getMessaging(app);

  if (!state.pushForegroundUnsubscribe) {
    state.pushForegroundUnsubscribe = onForegroundMessage(state.pushMessaging, (payload) => {
      // Firestore listener hiện tại chịu trách nhiệm toast/thông báo khi app đang mở.
      // Không tự bật thêm notification ở đây để tránh trùng lặp.
      console.debug("Đã nhận FCM khi app đang mở:", payload?.messageId || payload);
    });
  }

  return state.pushMessaging;
}

function updateNotificationPermissionButton() {
  const desktopButton = els.enableNotificationsBtn;
  const mobileButton = els.mobileNotificationPermissionBtn;
  if (!desktopButton && !mobileButton) return;

  let desktopText = "Bật thông báo";
  let mobileText = "🔔 Bật thông báo";
  let disabled = false;
  let statusClass = "";

  if (!notificationSupported()) {
    desktopText = "Trình duyệt không hỗ trợ thông báo";
    mobileText = "🔕 Không hỗ trợ thông báo";
    disabled = true;
  } else if (Notification.permission === "granted" && state.pushToken) {
    desktopText = "Đã bật thông báo nền";
    mobileText = "🔔 Đã bật thông báo nền";
    statusClass = "is-enabled";
  } else if (Notification.permission === "granted") {
    desktopText = "Hoàn tất bật thông báo";
    mobileText = "🔔 Hoàn tất bật thông báo";
  } else if (Notification.permission === "denied") {
    desktopText = "Thông báo đang bị chặn";
    mobileText = "🔕 Thông báo đang bị chặn";
    statusClass = "is-blocked";
  }

  [desktopButton, mobileButton].filter(Boolean).forEach((button) => {
    button.classList.remove("is-enabled", "is-blocked");
    if (statusClass) button.classList.add(statusClass);
    button.disabled = disabled;
  });

  if (desktopButton) desktopButton.textContent = desktopText;
  if (mobileButton) mobileButton.textContent = mobileText;
}

async function registerCurrentDeviceForPush({ showSuccessToast = false } = {}) {
  if (!state.user || Notification.permission !== "granted") return false;

  const registration = await registerServiceWorker();
  if (!registration) {
    throw new Error("Không đăng ký được Service Worker nhận thông báo nền.");
  }

  const messaging = await getPushMessaging();
  if (!messaging) {
    throw new Error("Thiết bị hoặc trình duyệt này chưa hỗ trợ Firebase Cloud Messaging.");
  }

  const tokenOptions = { serviceWorkerRegistration: registration };
  const vapidKey = getConfiguredVapidKey();
  if (vapidKey) tokenOptions.vapidKey = vapidKey;

  const token = await getMessagingTokenWithRecovery(messaging, tokenOptions);
  if (!token) {
    throw new Error("Không lấy được mã nhận thông báo của thiết bị.");
  }

  await registerWebPushTokenCallable({
    token,
    platform: isIosDevice() ? "ios-web" : "web",
    standalone: isStandaloneWebApp(),
    userAgent: navigator.userAgent.slice(0, 500)
  });

  state.pushToken = token;
  state.pushTokenOwnerUid = state.user.uid;
  localStorage.setItem(PUSH_TOKEN_STORAGE_KEY, token);
  localStorage.setItem(PUSH_TOKEN_OWNER_STORAGE_KEY, state.user.uid);
  updateNotificationPermissionButton();

  if (showSuccessToast) {
    toast("Đã bật thông báo nền. Thiết bị có thể nhận thông báo khi Web App đã đóng.", "success");
  }

  return true;
}

async function unregisterCurrentDevicePushToken() {
  const token = state.pushToken || localStorage.getItem(PUSH_TOKEN_STORAGE_KEY) || "";
  if (!token || !state.user) return;

  try {
    await unregisterWebPushTokenCallable({ token });
  } catch (error) {
    console.warn("Không xóa được đăng ký push trên máy chủ:", error);
  }

  try {
    const messaging = await getPushMessaging();
    if (messaging) await deleteMessagingToken(messaging);
  } catch (error) {
    console.warn("Không xóa được token FCM trên thiết bị:", error);
  }

  state.pushToken = "";
  state.pushTokenOwnerUid = "";
  localStorage.removeItem(PUSH_TOKEN_STORAGE_KEY);
  localStorage.removeItem(PUSH_TOKEN_OWNER_STORAGE_KEY);
  updateNotificationPermissionButton();
}

async function syncPushSubscriptionIfAllowed() {
  if (!state.user || !notificationSupported() || Notification.permission !== "granted") {
    updateNotificationPermissionButton();
    return;
  }

  try {
    await registerCurrentDeviceForPush();
  } catch (error) {
    console.warn("Chưa đồng bộ được thông báo nền:", error);
    updateNotificationPermissionButton();
  }
}

async function requestNotificationPermission() {
  if (!notificationSupported()) {
    toast("Trình duyệt này chưa hỗ trợ thông báo hệ thống.", "error");
    return;
  }

  if (isIosDevice() && !isStandaloneWebApp()) {
    toast("Trên iPhone/iPad, hãy thêm website vào Màn hình chính rồi mở từ biểu tượng Culao Task để bật thông báo nền.", "info");
    return;
  }

  try {
    const permission = Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
    updateNotificationPermissionButton();

    if (permission === "granted") {
      await registerCurrentDeviceForPush({ showSuccessToast: true });
      await showSystemNotification({
        id: "permission-test",
        title: "Culao Task đã bật thông báo nền",
        message: "Bạn sẽ nhận thông báo kể cả khi Web App không còn mở trên màn hình."
      });
    } else if (permission === "denied") {
      toast("Bạn đã chặn thông báo. Hãy mở quyền Notifications của Culao Task trong cài đặt thiết bị.", "error");
    } else {
      toast("Bạn chưa cấp quyền thông báo.", "info");
    }
  } catch (error) {
    console.error("PUSH REGISTRATION ERROR:", error);
    const message = isFcmSubscriptionCredentialError(error)
      ? "FCM chưa xác thực được thiết bị. Ứng dụng đã làm mới đăng ký; hãy tải lại trang rồi bấm bật thông báo thêm một lần"
      : (error?.message || String(error));
    const vapidHint = getConfiguredVapidKey()
      ? ""
      : " Nếu vẫn lỗi, hãy thêm Web Push VAPID public key vào firebaseConfig.messagingVapidKey.";
    toast(`Không bật được thông báo nền: ${message}.${vapidHint}`, "error");
  }
}

async function showSystemNotification(notification) {
  if (!notificationSupported() || Notification.permission !== "granted") return;

  const title = notification.title || "Culao Task";
  const chatConversationId = notification.chatConversationId || "";
  const chatPartnerUid = notification.chatSenderUid || notification.actorUid || "";
  const targetUrl = chatConversationId
    ? `./?chatId=${encodeURIComponent(chatConversationId)}&chatWith=${encodeURIComponent(chatPartnerUid)}`
    : notification.taskId
      ? `./?taskId=${encodeURIComponent(notification.taskId)}`
      : "./";
  const options = {
    body: notification.message || "Bạn có thông báo mới.",
    icon: "./icon-192.png",
    badge: "./notification-badge.png",
    tag: notification.id || chatConversationId || notification.taskId || `${Date.now()}`,
    data: {
      url: targetUrl,
      taskId: notification.taskId || null,
      chatConversationId: chatConversationId || null,
      chatPartnerUid: chatPartnerUid || null
    }
  };

  try {
    const registration = await registerServiceWorker();
    if (registration) {
      await registration.showNotification(title, options);
      return;
    }
  } catch (error) {
    console.warn("Không hiển thị được notification qua service worker:", error);
  }

  try {
    new Notification(title, options);
  } catch (error) {
    console.warn("Không hiển thị được notification:", error);
  }
}

els.enableNotificationsBtn?.addEventListener("click", requestNotificationPermission);
els.taskReviewAlertEnableBtn?.addEventListener("click", enableTaskReviewAlertFromUserGesture);
els.mobileTaskReviewAlertEnableBtn?.addEventListener("click", enableTaskReviewAlertFromUserGesture);

function getTaskSubmittedAtMs(task) {
  return timestampToDate(task?.submittedAt)?.getTime()
    || timestampToDate(task?.updatedAt)?.getTime()
    || timestampToDate(task?.createdAt)?.getTime()
    || 0;
}

function isAdminPageProtectedFromAutomaticNavigation() {
  return isAdminProfile() && [els.imageGalleryView, els.employeeManagerView, els.employeeStatusHistoryModal]
    .some((view) => view && !view.classList.contains("hidden"));
}

function cancelAdminAutoScrollToSubmittedTask() {
  state.adminAutoScrollSubmittedTaskId = "";
  if (state.adminAutoScrollSubmittedTaskTimer !== null) {
    window.clearTimeout(state.adminAutoScrollSubmittedTaskTimer);
    state.adminAutoScrollSubmittedTaskTimer = null;
  }
}

function scrollToSubmittedTaskWithRetry(taskId, attempt = 0) {
  if (isAdminPageProtectedFromAutomaticNavigation()) {
    cancelAdminAutoScrollToSubmittedTask();
    return;
  }
  if (!taskId || state.adminAutoScrollSubmittedTaskId !== taskId) return;

  const task = state.tasks.find((item) => item.id === taskId);
  if (!task || task.status !== "submitted" || !state.user || !isAdminProfile()) {
    state.adminAutoScrollSubmittedTaskId = "";
    return;
  }

  if (scrollToTaskCard(taskId)) {
    state.adminAutoScrollSubmittedTaskId = "";
    return;
  }

  if (attempt >= 10) {
    state.adminAutoScrollSubmittedTaskId = "";
    return;
  }

  window.setTimeout(() => scrollToSubmittedTaskWithRetry(taskId, attempt + 1), 120);
}

function scheduleAdminAutoScrollToSubmittedTask(tasks = []) {
  if (!state.user || !isAdminProfile()) return;
  if (isAdminPageProtectedFromAutomaticNavigation()) {
    cancelAdminAutoScrollToSubmittedTask();
    return;
  }

  const target = tasks
    .filter((task) => task?.id && task.status === "submitted")
    .sort((a, b) => getTaskSubmittedAtMs(b) - getTaskSubmittedAtMs(a))[0];

  if (!target) return;

  state.adminAutoScrollSubmittedTaskId = target.id;
  if (state.adminAutoScrollSubmittedTaskTimer) {
    window.clearTimeout(state.adminAutoScrollSubmittedTaskTimer);
  }

  state.adminAutoScrollSubmittedTaskTimer = window.setTimeout(() => {
    state.adminAutoScrollSubmittedTaskTimer = null;
    if (isAdminPageProtectedFromAutomaticNavigation()) {
      cancelAdminAutoScrollToSubmittedTask();
      return;
    }

    const freshTask = state.tasks.find((item) => item.id === target.id);
    if (!freshTask || freshTask.status !== "submitted" || !state.user || !isAdminProfile()) {
      state.adminAutoScrollSubmittedTaskId = "";
      return;
    }

    // Đưa Admin về đúng danh sách, tự bỏ các bộ lọc có thể đang che công việc
    // rồi cuộn tới chính xác thẻ vừa được nhân viên báo hoàn thành.
    closeChatDirectory();
    els.notificationPanel?.classList.add("hidden");
    setMobileTopbarMenuOpen(false);
    setMobileDataMenuOpen(false);
    showTaskInCurrentDashboard(freshTask);

    window.requestAnimationFrame(() => {
      window.setTimeout(() => scrollToSubmittedTaskWithRetry(target.id), 90);
    });
  }, 80);
}

function queuePushTaskOpen(taskId) {
  const normalizedTaskId = typeof taskId === "string" ? taskId.trim() : "";
  if (!normalizedTaskId) return;
  state.pendingPushTaskId = normalizedTaskId;

  let attempts = 0;
  const tryOpen = () => {
    attempts += 1;
    // A notification click can navigate immediately. A late retry must not
    // take over a page the Admin chose while waiting for the task to load.
    if (attempts > 1 && isAdminPageProtectedFromAutomaticNavigation()) {
      state.pendingPushTaskId = "";
      return;
    }
    const task = state.tasks.find((item) => item.id === normalizedTaskId);
    if (task) {
      state.pendingPushTaskId = "";
      showTaskInCurrentDashboard(task);
      window.setTimeout(() => scrollToTaskCard(normalizedTaskId), 180);
      return;
    }
    if (attempts < 20 && state.user) window.setTimeout(tryOpen, 500);
  };

  tryOpen();
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("message", (event) => {
    if (event.data?.type === "SHOP_TASK_PUSH_OPEN") {
      const chatConversationId = event.data.chatConversationId || "";
      if (chatConversationId) {
        queuePushChatOpen(chatConversationId, event.data.chatPartnerUid || "");
      } else {
        queuePushTaskOpen(event.data.taskId || "");
      }
    }
  });
}

const initialUrlParams = new URLSearchParams(window.location.search);
const initialPushTaskId = initialUrlParams.get("taskId") || "";
const initialPushConversationId = initialUrlParams.get("chatId") || "";
const initialPushChatPartnerUid = initialUrlParams.get("chatWith") || "";
if (initialPushTaskId) state.pendingPushTaskId = initialPushTaskId;
if (initialPushConversationId) {
  state.pendingPushConversationId = initialPushConversationId;
  state.pendingPushChatPartnerUid = initialPushChatPartnerUid;
}

function setMobileTopbarMenuOpen(open) {
  const shouldOpen = Boolean(open);
  els.mobileTopbarMenu?.classList.toggle("is-open", shouldOpen);
  els.mobileTopbarMenu?.setAttribute("aria-hidden", String(!shouldOpen));
  els.mobileTopbarMenuBtn?.setAttribute("aria-expanded", String(shouldOpen));
}

function setMobileDataMenuOpen(open) {
  const shouldOpen = Boolean(open);
  els.mobileDataMenu?.classList.toggle("is-open", shouldOpen);
  els.mobileDataActionsGroup?.classList.toggle("is-open", shouldOpen);
  els.mobileDataMenu?.setAttribute("aria-hidden", String(!shouldOpen));
  els.mobileDataMenuBtn?.setAttribute("aria-expanded", String(shouldOpen));
}

els.mobileTopbarMenuBtn?.addEventListener("click", (event) => {
  event.stopPropagation();
  closeChatDirectory();
  const shouldOpen = !els.mobileTopbarMenu?.classList.contains("is-open");
  setMobileDataMenuOpen(false);
  els.notificationPanel?.classList.add("hidden");
  setMobileTopbarMenuOpen(shouldOpen);
});

els.mobileNotificationPermissionBtn?.addEventListener("click", async () => {
  setMobileTopbarMenuOpen(false);
  await requestNotificationPermission();
});

els.mobileLogoutBtn?.addEventListener("click", () => {
  setMobileTopbarMenuOpen(false);
  els.logoutBtn?.click();
});

els.mobileDataMenuBtn?.addEventListener("click", (event) => {
  event.stopPropagation();
  closeChatDirectory();
  const shouldOpen = !els.mobileDataMenu?.classList.contains("is-open");
  setMobileTopbarMenuOpen(false);
  setMobileDataMenuOpen(shouldOpen);
});

[els.exportDataBtn, els.importDataBtn].filter(Boolean).forEach((button) => {
  button.addEventListener("click", () => setMobileDataMenuOpen(false));
});

els.notificationBellBtn?.addEventListener("click", () => {
  closeChatDirectory();
  setMobileTopbarMenuOpen(false);
  setMobileDataMenuOpen(false);
  els.notificationPanel.classList.toggle("hidden");
});

document.addEventListener("click", (event) => {
  if (!els.notificationPanel || els.notificationPanel.classList.contains("hidden")) return;
  const clickedInside = event.target.closest(".notification-wrap");
  if (!clickedInside) els.notificationPanel.classList.add("hidden");
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".mobile-topbar-menu-wrap")) setMobileTopbarMenuOpen(false);
  if (!event.target.closest(".dashboard-data-actions")) setMobileDataMenuOpen(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  setMobileTopbarMenuOpen(false);
  setMobileDataMenuOpen(false);
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 768) {
    setMobileTopbarMenuOpen(false);
    setMobileDataMenuOpen(false);
  }
});

els.markAllNotificationsReadBtn?.addEventListener("click", markAllNotificationsRead);
els.deleteAllNotificationsBtn?.addEventListener("click", deleteAllNotifications);

function setupNotificationListener() {
  if (!state.user) return;

  state.notifications = [];
  state.knownNotificationIds = new Set();
  state.notificationsReady = false;
  renderNotifications();

  const notificationsQuery = query(
    collection(db, "notifications"),
    where("recipientUid", "==", state.user.uid)
  );

  const unsubscribe = onSnapshot(
    notificationsQuery,
    (snapshot) => {
      const docs = snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }))
        .sort((a, b) => {
          const bTime = timestampToDate(b.createdAt)?.getTime() || 0;
          const aTime = timestampToDate(a.createdAt)?.getTime() || 0;
          return bTime - aTime;
        });

      state.notifications = docs;
      renderNotifications();

      if (!state.notificationsReady) {
        state.knownNotificationIds = new Set(snapshot.docs.map((item) => item.id));
        state.notificationsReady = true;
        return;
      }

      snapshot.docChanges().forEach((change) => {
        if (change.type !== "added") return;
        if (state.knownNotificationIds.has(change.doc.id)) return;

        const notification = { id: change.doc.id, ...change.doc.data() };
        state.knownNotificationIds.add(change.doc.id);

        if (notification.chatConversationId && isChatConversationVisible(notification.chatConversationId)) {
          markNotificationRead(notification.id);
          return;
        }

        const toastText = notification.type === "chat_message"
          ? (() => {
              const senderName = String(notification.actorName || "").trim();
              const title = String(notification.title || (senderName ? `Tin nhắn từ ${senderName}` : "Tin nhắn mới")).trim();
              const message = String(notification.message || "").trim();
              return message ? `${title}: ${message}` : title;
            })()
          : (notification.message || notification.title || "Bạn có thông báo mới.");

        toast(toastText, "info");
        showSystemNotification(notification);
      });
    },
    (error) => {
      console.error(error);
      toast("Không đọc được thông báo. Kiểm tra Firestore Rules cho collection notifications.", "error");
    }
  );

  state.unsubs.push(unsubscribe);
}

function renderNotifications() {
  if (!els.notificationList || !els.notificationBadge) return;

  const unreadCount = state.notifications.filter((item) => !item.readAt).length;

  els.notificationBadge.textContent = String(unreadCount);
  els.notificationBadge.classList.toggle("hidden", unreadCount === 0);

  if (!state.notifications.length) {
    els.notificationList.innerHTML = "Chưa có thông báo.";
    els.notificationList.classList.add("empty-box");
    return;
  }

  els.notificationList.classList.remove("empty-box");
  els.notificationList.innerHTML = state.notifications
    .slice(0, 30)
    .map((item) => `
      <article
        class="notification-item ${item.readAt ? "" : "unread"}"
        data-action="open-notification-target"
        data-notification-id="${escapeHtml(item.id)}"
        role="button"
        tabindex="0"
        title="Bấm để mở vị trí liên quan đến thông báo này"
      >
        <strong>${escapeHtml(item.title || "Thông báo")}</strong>
        <p>${escapeHtml(item.message || "")}</p>
        <time>${formatDateTime(item.createdAt)}</time>
        ${item.readAt ? "" : `<button class="link-btn" data-action="mark-notification-read" data-notification-id="${escapeHtml(item.id)}" type="button">Đã đọc</button>`}
      </article>
    `)
    .join("");
}

async function markNotificationRead(notificationId) {
  if (!notificationId) return;

  try {
    await updateDoc(doc(db, "notifications", notificationId), {
      readAt: serverTimestamp()
    });
  } catch (error) {
    console.error(error);
    toast("Không đánh dấu được thông báo đã đọc.", "error");
  }
}

async function markAllNotificationsRead() {
  const unread = state.notifications.filter((item) => !item.readAt);
  if (!unread.length) return;

  try {
    await Promise.all(
      unread.slice(0, 30).map((item) => updateDoc(doc(db, "notifications", item.id), {
        readAt: serverTimestamp()
      }))
    );
  } catch (error) {
    console.error(error);
    toast("Không đánh dấu được toàn bộ thông báo.", "error");
  }
}

async function deleteAllNotifications() {
  if (!state.notifications.length) {
    toast("Không có thông báo nào để xoá.", "info");
    return;
  }

  if (!window.confirm(`Xoá toàn bộ ${state.notifications.length} thông báo đang hiển thị trong tài khoản này?`)) {
    return;
  }

  setButtonLoading(els.deleteAllNotificationsBtn, true, "Đang xoá...");

  try {
    const ids = state.notifications.map((item) => item.id).filter(Boolean);

    for (let i = 0; i < ids.length; i += 450) {
      const batch = writeBatch(db);
      ids.slice(i, i + 450).forEach((id) => {
        batch.delete(doc(db, "notifications", id));
      });
      await batch.commit();
    }

    toast("Đã xoá toàn bộ thông báo.", "success");
  } catch (error) {
    console.error(error);
    toast("Không xoá được thông báo. Kiểm tra Firestore Rules notifications.", "error");
  } finally {
    setButtonLoading(els.deleteAllNotificationsBtn, false);
  }
}

function getSafeSelectorValue(value) {
  if (window.CSS?.escape) return CSS.escape(String(value));
  return String(value).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
}

function syncSelectValue(element, value) {
  if (element) element.value = value;
}

function showTaskInCurrentDashboard(task) {
  const taskDate = getTaskDateValue(task);

  if (isManagementProfile()) {
    backToAdminDashboard();

    state.adminStatusFilter = "all";
    state.adminCompletedTypeFilter = "all";
    state.adminEmployeeFilter = "all";
    state.adminWorkOrderSearch = "";
    state.adminWorkOrderSuggestionIndex = -1;
    if (els.adminWorkOrderSearch) els.adminWorkOrderSearch.value = "";
    hideAdminWorkOrderSuggestions();
    state.adminDateFilter = {
      mode: taskDate ? "single" : "all",
      single: taskDate || "",
      from: "",
      to: ""
    };

    syncSelectValue(els.adminStatusFilter, state.adminStatusFilter);
    syncSelectValue(els.adminCompletedTypeFilter, state.adminCompletedTypeFilter);
    syncSelectValue(els.adminEmployeeFilter, state.adminEmployeeFilter);
    syncSelectValue(els.adminDateMode, state.adminDateFilter.mode);
    syncSelectValue(els.adminSingleDate, state.adminDateFilter.single);
    syncSelectValue(els.adminDateFrom, "");
    syncSelectValue(els.adminDateTo, "");

    renderAdminTasks();
    return;
  }

  state.employeeStatusFilter = "all";
  state.employeeCompletedTypeFilter = "all";
  state.employeeWorkOrderSearch = "";
  state.employeeWorkOrderSuggestionIndex = -1;
  if (els.employeeWorkOrderSearch) els.employeeWorkOrderSearch.value = "";
  hideEmployeeWorkOrderSuggestions();
  state.employeeDateFilter = {
    mode: taskDate ? "single" : "all",
    single: taskDate || "",
    from: "",
    to: ""
  };

  syncSelectValue(els.employeeStatusFilter, state.employeeStatusFilter);
  syncSelectValue(els.employeeCompletedTypeFilter, state.employeeCompletedTypeFilter);
  syncSelectValue(els.employeeDateMode, state.employeeDateFilter.mode);
  syncSelectValue(els.employeeSingleDate, state.employeeDateFilter.single);
  syncSelectValue(els.employeeDateFrom, "");
  syncSelectValue(els.employeeDateTo, "");

  renderEmployeeTasks();
}

function scrollToTaskCard(taskId) {
  if (isAdminPageProtectedFromAutomaticNavigation()) return false;
  const selector = `[data-task-card][data-task-id="${getSafeSelectorValue(taskId)}"]`;
  const target = document.querySelector(selector);

  if (!target) return false;

  target.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
  target.classList.add("notification-jump-highlight");

  window.setTimeout(() => {
    target.classList.remove("notification-jump-highlight");
  }, 2200);

  return true;
}

async function openNotificationTarget(notificationId) {
  const notification = state.notifications.find((item) => item.id === notificationId);
  if (!notification) return;

  if (!notification.readAt) {
    markNotificationRead(notificationId);
  }

  els.notificationPanel?.classList.add("hidden");

  if (notification.chatConversationId) {
    await openChatConversationFromNotification(notification);
    return;
  }

  if (!notification.taskId) {
    toast("Thông báo này chưa có vị trí công việc để mở.", "info");
    return;
  }

  const task = state.tasks.find((item) => item.id === notification.taskId);

  if (!task) {
    toast("Không tìm thấy công việc liên quan. Công việc có thể đã bị xoá hoặc chưa tải xong.", "error");
    return;
  }

  showTaskInCurrentDashboard(task);

  window.setTimeout(() => {
    if (!scrollToTaskCard(notification.taskId)) {
      toast("Đã mở đúng bộ lọc nhưng chưa tìm thấy thẻ công việc trên màn hình.", "info");
    }
  }, 180);
}

async function createNotification({ recipientUid, type, title, message, taskId, taskTitle }) {
  if (!recipientUid || !state.user) return;

  const notificationRef = doc(collection(db, "notifications"));

  await setDoc(notificationRef, {
    id: notificationRef.id,
    recipientUid,
    type,
    title,
    message,
    taskId: taskId || null,
    taskTitle: taskTitle || null,
    actorUid: state.user.uid,
    actorName: state.profile?.name || state.user.email || "Người dùng",
    createdAt: serverTimestamp(),
    readAt: null
  });
}

async function createNotifications(items) {
  const unique = [];
  const seen = new Set();

  items.forEach((item) => {
    if (!item.recipientUid) return;
    const key = `${item.recipientUid}-${item.type}-${item.taskId || ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    unique.push(item);
  });

  if (!unique.length) return;

  try {
    await Promise.all(unique.map((item) => createNotification(item)));
  } catch (error) {
    console.error("Không tạo được thông báo:", error);
    toast("Thao tác chính đã xong nhưng chưa ghi được thông báo. Kiểm tra Firestore Rules notifications.", "error");
  }
}

// =========================
// Chat nội bộ 1-1
// =========================
const CHAT_PAGE_SIZE = 50;
const CHAT_MAX_DESKTOP_WINDOWS = 3;
const CHAT_MAX_ATTACHMENTS = 5;
const CHAT_MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const CHAT_MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const CHAT_MAX_FILE_BYTES = 50 * 1024 * 1024;
const CHAT_ALLOWED_VIDEO_TYPES = new Set(["video/mp4", "video/quicktime", "video/webm", "video/x-m4v", "video/3gpp"]);
const CHAT_FILE_TYPE_BY_EXTENSION = new Map([
  ["pdf", "application/pdf"],
  ["doc", "application/msword"],
  ["docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  ["xls", "application/vnd.ms-excel"],
  ["xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  ["ppt", "application/vnd.ms-powerpoint"],
  ["pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  ["txt", "text/plain"],
  ["csv", "text/csv"],
  ["json", "application/json"],
  ["zip", "application/zip"],
  ["rar", "application/vnd.rar"],
  ["7z", "application/x-7z-compressed"]
]);
const CHAT_ALLOWED_FILE_TYPES = new Set(CHAT_FILE_TYPE_BY_EXTENSION.values());
const chatMediaUrlCache = new Map();
let chatUiBound = false;
let chatMobileViewportRaf = 0;
let chatMobileViewportBaseHeight = 0;

function resetMobileChatVisualViewport() {
  if (chatMobileViewportRaf) {
    cancelAnimationFrame(chatMobileViewportRaf);
    chatMobileViewportRaf = 0;
  }
  chatMobileViewportBaseHeight = 0;
  document.body.classList.remove("culao-chat-keyboard-open");
  const panel = els.chatDirectoryPanel;
  if (!panel) return;
  ["--culao-chat-vv-top", "--culao-chat-vv-left", "--culao-chat-vv-width", "--culao-chat-vv-height"]
    .forEach((name) => panel.style.removeProperty(name));
}

function updateMobileChatVisualViewport({ keepLatestMessageVisible = false } = {}) {
  const panel = els.chatDirectoryPanel;
  if (!panel || !isMobileChatLayout() || panel.classList.contains("hidden")) {
    resetMobileChatVisualViewport();
    return;
  }

  const viewport = window.visualViewport;
  const viewportWidth = Math.max(1, Math.round(viewport?.width || document.documentElement.clientWidth || window.innerWidth || 1));
  const viewportHeight = Math.max(1, Math.round(viewport?.height || window.innerHeight || document.documentElement.clientHeight || 1));
  const viewportTop = Math.max(0, Math.round(viewport?.offsetTop || 0));
  const viewportLeft = Math.max(0, Math.round(viewport?.offsetLeft || 0));

  panel.style.setProperty("--culao-chat-vv-top", `${viewportTop}px`);
  panel.style.setProperty("--culao-chat-vv-left", `${viewportLeft}px`);
  panel.style.setProperty("--culao-chat-vv-width", `${viewportWidth}px`);
  panel.style.setProperty("--culao-chat-vv-height", `${viewportHeight}px`);

  const inputFocused = document.activeElement === els.chatMobileInput;
  if (!inputFocused) {
    chatMobileViewportBaseHeight = viewportHeight;
  } else if (!chatMobileViewportBaseHeight) {
    chatMobileViewportBaseHeight = Math.max(viewportHeight, Math.round(window.innerHeight || viewportHeight));
  }

  const keyboardOpen = inputFocused
    && chatMobileViewportBaseHeight > 0
    && chatMobileViewportBaseHeight - viewportHeight > 80;
  document.body.classList.toggle("culao-chat-keyboard-open", keyboardOpen);

  if ((keyboardOpen || keepLatestMessageVisible) && !els.chatMobileConversationView?.classList.contains("hidden")) {
    const messages = els.chatMobileMessages;
    if (messages) messages.scrollTop = messages.scrollHeight;
  }
}

function scheduleMobileChatVisualViewport(options = {}) {
  if (chatMobileViewportRaf) cancelAnimationFrame(chatMobileViewportRaf);
  chatMobileViewportRaf = requestAnimationFrame(() => {
    chatMobileViewportRaf = 0;
    updateMobileChatVisualViewport(options);
  });
}

function getChatConversationId(uidA, uidB) {
  return [String(uidA || "").trim(), String(uidB || "").trim()]
    .filter(Boolean)
    .sort()
    .map((uid) => encodeURIComponent(uid))
    .join("::");
}

function isMobileChatLayout() {
  return window.matchMedia?.("(max-width: 768px)")?.matches === true;
}

function getChatUser(uid) {
  const normalizedUid = String(uid || "").trim();
  if (!normalizedUid) return null;
  if (normalizedUid === state.user?.uid) {
    return {
      uid: normalizedUid,
      name: state.profile?.name || state.user?.email || "Tôi",
      email: state.profile?.email || state.user?.email || "",
      role: state.profile?.role || "employee"
    };
  }
  return state.chatUsers.find((item) => item.uid === normalizedUid) || null;
}

function getChatUserName(uid, conversation = null) {
  const user = getChatUser(uid);
  if (user?.name) return user.name;
  const storedName = conversation?.participantNames?.[uid];
  return storedName || "Tài khoản";
}

function getChatUserRole(uid, conversation = null) {
  const user = getChatUser(uid);
  const role = user?.role || conversation?.participantRoles?.[uid] || "employee";
  return getRoleDisplayName(role);
}

function getChatConversation(conversationId) {
  return state.chatConversationMap.get(conversationId) || null;
}

function getChatPartnerUid(conversation, currentUid = state.user?.uid) {
  const participants = Array.isArray(conversation?.participantIds)
    ? conversation.participantIds
    : [];
  return participants.find((uid) => uid !== currentUid) || "";
}

function getChatUnreadCount(conversation, uid = state.user?.uid) {
  const value = Number(conversation?.unreadCounts?.[uid] || 0);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function getChatTimestampMs(value) {
  return timestampToDate(value)?.getTime() || 0;
}

function formatChatListTime(value) {
  const date = timestampToDate(value);
  if (!date) return "";
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
}

function formatChatMessageTime(value) {
  const date = timestampToDate(value);
  if (!date) return "Đang gửi...";
  return date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

function chatAvatarHtml(user, conversation = null) {
  const name = user?.name || getChatUserName(user?.uid, conversation) || "Tài khoản";
  const avatarInitials = initials(name);
  const role = user?.role || conversation?.participantRoles?.[user?.uid] || "employee";
  return `<span class="culao-chat-avatar role-${escapeHtml(role)}" aria-hidden="true">${escapeHtml(avatarInitials)}</span>`;
}

function totalChatUnreadCount() {
  if (!state.user) return 0;
  return state.chatConversations.reduce((sum, item) => {
    if (!Array.isArray(item.participantIds) || !item.participantIds.includes(state.user.uid)) return sum;
    return sum + getChatUnreadCount(item);
  }, 0);
}

function updateChatUnreadBadge() {
  const unread = totalChatUnreadCount();
  if (!els.chatUnreadBadge) return;
  els.chatUnreadBadge.textContent = unread > 99 ? "99+" : String(unread);
  els.chatUnreadBadge.classList.toggle("hidden", unread === 0);
  els.chatToggleBtn?.setAttribute("aria-label", unread ? `Chat, ${unread} tin chưa đọc` : "Chat");
}

async function loadChatUsers({ silent = false } = {}) {
  if (!state.user || state.chatUsersLoading) return;
  state.chatUsersLoading = true;
  if (!silent) renderChatDirectory();

  try {
    const response = await getChatUsersCallable();
    const users = Array.isArray(response.data?.users) ? response.data.users : [];
    state.chatUsers = users
      .filter((item) => item?.uid && item.uid !== state.user.uid)
      .map((item) => ({
        uid: String(item.uid),
        name: String(item.name || item.email || "Tài khoản"),
        email: String(item.email || ""),
        role: ["admin", "supervisor", "employee"].includes(item.role) ? item.role : "employee"
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));
    renderChatDirectory();
  } catch (error) {
    console.error("Không tải được danh sách Chat:", error);
    if (!silent) toast(error.message || "Không tải được danh sách tài khoản Chat.", "error");
  } finally {
    state.chatUsersLoading = false;
    renderChatDirectory();
  }
}

function applyChatConversationList(items = []) {
  const conversations = (Array.isArray(items) ? items : [])
    .filter((item) => item?.id)
    .map((item) => ({ ...item, id: String(item.id) }))
    .sort((a, b) => getChatTimestampMs(b.lastMessageAt || b.updatedAt) - getChatTimestampMs(a.lastMessageAt || a.updatedAt));

  state.chatConversations = conversations;
  state.chatConversationMap = new Map(conversations.map((item) => [item.id, item]));
  updateChatUnreadBadge();
  renderChatDirectory();
  renderChatAdminConversations();
  refreshAllChatViews();
  markVisibleChatConversationsRead();

  if (state.pendingPushConversationId) {
    queuePushChatOpen(state.pendingPushConversationId, state.pendingPushChatPartnerUid);
  }
}

function stopChatConversationFallbackPolling() {
  if (!state.chatConversationFallbackTimer) return;
  clearInterval(state.chatConversationFallbackTimer);
  state.chatConversationFallbackTimer = null;
}

async function refreshChatConversationsViaCallable({ repairIndex = false, silent = true } = {}) {
  if (!state.user) return;
  const response = await syncChatConversationIndexCallable({
    includeAll: isAdminProfile(),
    repairIndex
  });
  applyChatConversationList(response.data?.conversations || []);
  if (!silent) renderChatDirectory();
}

function startChatConversationFallbackPolling() {
  if (!state.user || state.chatConversationFallbackTimer) return;

  const refresh = async () => {
    try {
      await refreshChatConversationsViaCallable({ repairIndex: false, silent: true });
    } catch (error) {
      console.warn("Đồng bộ Chat dự phòng chưa thành công:", error);
    }
  };

  refresh();
  state.chatConversationFallbackTimer = window.setInterval(refresh, 12000);
}

async function setupChatConversationListener() {
  if (!state.user) return;

  const isAdminChat = isAdminProfile();
  let repairAttempted = false;
  const conversationsQuery = isAdminChat
    ? collection(db, "chatConversations")
    : collection(db, "chatUserConversations", state.user.uid, "conversations");

  const unsubscribe = onSnapshot(
    conversationsQuery,
    { includeMetadataChanges: true },
    (snapshot) => {
      stopChatConversationFallbackPolling();
      applyChatConversationList(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
      // Chỉ sửa chỉ mục Chat cũ khi máy chủ xác nhận nó trống. Chỉ mục đã có
      // dữ liệu không cần bị quét và ghi lại vào mỗi lần đăng nhập.
      if (!isAdminChat && !snapshot.metadata.fromCache && snapshot.empty && !repairAttempted) {
        repairAttempted = true;
        void syncChatConversationIndexCallable({ includeAll: false, repairIndex: true })
          .catch((error) => console.warn("Chưa đồng bộ được chỉ mục Chat cũ:", error));
      }
    },
    (error) => {
      console.error("Không đồng bộ được danh sách cuộc trò chuyện realtime:", error);

      // Không để lỗi listener làm mất chức năng Chat. Hệ thống tự chuyển sang
      // callable polling; nội dung cuộc trò chuyện đang mở vẫn realtime qua
      // listener messages riêng.
      startChatConversationFallbackPolling();

      if (!state.chatConversationListenerWarningShown) {
        state.chatConversationListenerWarningShown = true;
        const errorCode = String(error?.code || "");
        if (["unavailable", "deadline-exceeded", "cancelled"].includes(errorCode) || navigator.onLine === false) {
          toast("Kết nối danh sách Chat đang gián đoạn. Hệ thống sẽ tự đồng bộ lại khi có mạng.", "error");
        } else {
          toast("Danh sách Chat đang dùng chế độ đồng bộ dự phòng và vẫn có thể nhắn tin bình thường.", "info");
        }
      }
    }
  );

  state.unsubs.push(unsubscribe);
}

async function setupChatFeature() {
  if (!state.user) return;
  bindChatUI();
  updateChatUnreadBadge();
  renderChatDirectory();
  await setupChatConversationListener();
  await loadChatUsers({ silent: true });
  if (state.pendingPushConversationId) {
    queuePushChatOpen(state.pendingPushConversationId, state.pendingPushChatPartnerUid);
  }
}

function cleanupChatFeature() {
  stopChatConversationFallbackPolling();
  state.chatConversationListenerWarningShown = false;
  state.chatViewStates?.forEach((view) => {
    try { view.unsubscribe?.(); } catch (_) { /* no-op */ }
  });
  state.chatViewStates = new Map();
  state.chatOpenDesktopIds = [];
  if (els.chatMiniContainer) els.chatMiniContainer.innerHTML = "";
  els.chatDirectoryPanel?.classList.add("hidden");
  els.chatAdminModal?.classList.add("hidden");
  closeChatMediaViewer();
  els.chatMobileConversationView?.classList.add("hidden");
  els.chatDirectoryView?.classList.remove("hidden");
  document.body.classList.remove("culao-chat-overlay-open");
}

function setChatDirectoryFilter(filter) {
  state.chatDirectoryFilter = filter === "unread" ? "unread" : "all";
  els.chatDirectoryAllTab?.classList.toggle("is-active", state.chatDirectoryFilter === "all");
  els.chatDirectoryUnreadTab?.classList.toggle("is-active", state.chatDirectoryFilter === "unread");
  renderChatDirectory();
}

function renderChatDirectory() {
  if (!els.chatDirectoryList) return;
  if (state.chatUsersLoading && !state.chatUsers.length) {
    els.chatDirectoryList.innerHTML = '<div class="culao-chat-empty">Đang tải danh sách tài khoản...</div>';
    return;
  }

  const search = normalizeSearchText(state.chatSearchText || "");
  const rows = state.chatUsers
    .map((user) => {
      const conversationId = getChatConversationId(state.user?.uid, user.uid);
      const conversation = getChatConversation(conversationId);
      return { user, conversationId, conversation, unread: getChatUnreadCount(conversation) };
    })
    .filter((item) => {
      if (state.chatDirectoryFilter === "unread" && item.unread <= 0) return false;
      if (!search) return true;
      return normalizeSearchText(`${item.user.name} ${item.user.email} ${getRoleDisplayName(item.user.role)}`).includes(search);
    })
    .sort((a, b) => {
      const timeDiff = getChatTimestampMs(b.conversation?.lastMessageAt) - getChatTimestampMs(a.conversation?.lastMessageAt);
      if (timeDiff) return timeDiff;
      return a.user.name.localeCompare(b.user.name, "vi");
    });

  els.openChatAdminBtn?.classList.toggle("hidden", !isAdminProfile());

  if (!rows.length) {
    els.chatDirectoryList.innerHTML = `<div class="culao-chat-empty">${state.chatDirectoryFilter === "unread" ? "Không có tin nhắn chưa đọc." : "Không tìm thấy tài khoản phù hợp."}</div>`;
    return;
  }

  els.chatDirectoryList.innerHTML = rows.map(({ user, conversationId, conversation, unread }) => {
    const preview = conversation?.lastMessage || "Bắt đầu trò chuyện";
    const senderPrefix = conversation?.lastSenderId === state.user?.uid ? "Bạn: " : "";
    return `
      <button class="culao-chat-contact ${unread ? "has-unread" : ""}" type="button" data-chat-action="open-user" data-chat-user-id="${escapeHtml(user.uid)}" data-chat-conversation-id="${escapeHtml(conversationId)}">
        ${chatAvatarHtml(user)}
        <span class="culao-chat-contact-copy">
          <span class="culao-chat-contact-line">
            <strong>${escapeHtml(user.name)}</strong>
            <time>${escapeHtml(formatChatListTime(conversation?.lastMessageAt))}</time>
          </span>
          <span class="culao-chat-contact-role">${escapeHtml(getRoleDisplayName(user.role))}</span>
          <span class="culao-chat-contact-preview">${escapeHtml(senderPrefix + preview)}</span>
        </span>
        ${unread ? `<span class="culao-chat-count">${unread > 99 ? "99+" : unread}</span>` : ""}
      </button>
    `;
  }).join("");
}

function openChatDirectory() {
  if (!state.user || !els.chatDirectoryPanel) return;
  state.chatDirectoryOpen = true;
  els.notificationPanel?.classList.add("hidden");
  setMobileTopbarMenuOpen(false);
  setMobileDataMenuOpen(false);
  els.chatDirectoryPanel.classList.remove("hidden");
  els.chatToggleBtn?.setAttribute("aria-expanded", "true");
  els.chatDirectoryView?.classList.remove("hidden");
  els.chatMobileConversationView?.classList.add("hidden");
  if (isMobileChatLayout()) {
    document.body.classList.add("culao-chat-overlay-open");
    scheduleMobileChatVisualViewport();
  }
  renderChatDirectory();
  loadChatUsers({ silent: true });
  if (!isMobileChatLayout()) window.setTimeout(() => els.chatDirectorySearch?.focus(), 60);
}

function closeChatDirectory() {
  state.chatDirectoryOpen = false;
  els.chatDirectoryPanel?.classList.add("hidden");
  els.chatToggleBtn?.setAttribute("aria-expanded", "false");
  document.body.classList.remove("culao-chat-overlay-open");
  closeMobileChatConversation({ returnToDirectory: false });
  resetMobileChatVisualViewport();
}

function toggleChatDirectory() {
  if (els.chatDirectoryPanel?.classList.contains("hidden")) openChatDirectory();
  else closeChatDirectory();
}

function getChatViewElements(viewKey) {
  if (viewKey === "mobile") {
    return {
      root: els.chatMobileConversationView,
      messages: els.chatMobileMessages,
      loadMore: els.chatMobileLoadMoreBtn,
      form: els.chatMobileComposer,
      input: els.chatMobileInput,
      attachButton: els.chatMobileAttachBtn,
      fileInput: els.chatMobileFileInput
    };
  }
  const safeKey = window.CSS?.escape ? CSS.escape(viewKey) : viewKey.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  const root = document.querySelector(`[data-chat-view-key="${safeKey}"]`);
  return {
    root,
    messages: root?.querySelector("[data-chat-messages]"),
    loadMore: root?.querySelector("[data-chat-load-more]"),
    form: root?.querySelector("[data-chat-composer]"),
    input: root?.querySelector("[data-chat-input]"),
    attachButton: root?.querySelector("[data-chat-attach]"),
    fileInput: root?.querySelector("[data-chat-file-input]")
  };
}

function unsubscribeChatView(viewKey) {
  const view = state.chatViewStates.get(viewKey);
  if (!view) return;
  try { view.unsubscribe?.(); } catch (_) { /* no-op */ }
  state.chatViewStates.delete(viewKey);
}

function getMergedChatMessages(view) {
  const map = new Map();
  [...(view.olderMessages || []), ...(view.realtimeMessages || [])].forEach((message) => {
    if (message?.id) map.set(message.id, message);
  });
  return [...map.values()].sort((a, b) => getChatTimestampMs(a.createdAt) - getChatTimestampMs(b.createdAt));
}

function isChatMessageReadByRecipient(message, conversation) {
  if (!message || message.senderId !== state.user?.uid) return false;
  const otherUid = message.receiverId || getChatPartnerUid(conversation);
  const readAt = conversation?.readAtBy?.[otherUid];
  return getChatTimestampMs(readAt) >= getChatTimestampMs(message.createdAt) && getChatTimestampMs(message.createdAt) > 0;
}


function getChatAttachmentKind(attachment) {
  const explicit = String(attachment?.kind || "").toLowerCase();
  if (["image", "video", "file"].includes(explicit)) return explicit;
  const type = String(attachment?.contentType || "").toLowerCase();
  if (type.startsWith("image/")) return "image";
  if (type.startsWith("video/")) return "video";
  if (type) return "file";
  return "";
}

function getChatMessageAttachments(message) {
  return Array.isArray(message?.attachments)
    ? message.attachments.filter((item) => item?.storagePath && getChatAttachmentKind(item))
    : [];
}

function formatChatFileSize(value) {
  const bytes = Number(value || 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
}

function getChatFileExtension(name = "") {
  const match = String(name || "").trim().toLowerCase().match(/\.([a-z0-9]{1,8})$/);
  return match?.[1] || "file";
}

function getChatFileIconLabel(name = "") {
  const extension = getChatFileExtension(name);
  const labels = {
    pdf: "PDF", doc: "DOC", docx: "DOCX", xls: "XLS", xlsx: "XLSX",
    ppt: "PPT", pptx: "PPTX", txt: "TXT", csv: "CSV", json: "JSON",
    zip: "ZIP", rar: "RAR", "7z": "7Z"
  };
  return labels[extension] || "FILE";
}

function renderChatAttachmentsHtml(message) {
  const attachments = getChatMessageAttachments(message);
  if (!attachments.length) return "";

  const mediaAttachments = attachments.filter((item) => getChatAttachmentKind(item) !== "file");
  const fileAttachments = attachments.filter((item) => getChatAttachmentKind(item) === "file");
  const mediaHtml = mediaAttachments.length ? `
    <div class="culao-chat-media-grid ${mediaAttachments.length === 1 ? "is-single" : ""}">
      ${mediaAttachments.map((attachment) => {
        const kind = getChatAttachmentKind(attachment);
        const path = escapeHtml(String(attachment.storagePath || ""));
        const name = escapeHtml(String(attachment.name || (kind === "video" ? "Video" : "Hình ảnh")));
        const contentType = escapeHtml(String(attachment.contentType || ""));
        if (kind === "video") {
          return `
            <div class="culao-chat-media-item" data-chat-media-container>
              <video
                controls
                playsinline
                preload="metadata"
                data-chat-attachment-path="${path}"
                data-chat-media-path="${path}"
                data-chat-media-kind="video"
                data-chat-media-name="${name}"
                data-chat-media-content-type="${contentType}"
                aria-label="${name}"
              ></video>
              <span class="culao-chat-media-loading">Đang tải video...</span>
            </div>
          `;
        }
        return `
          <button class="culao-chat-media-item" type="button" data-chat-media-open data-chat-media-view-path="${path}" data-chat-media-view-kind="image" data-chat-media-view-name="${name}" aria-label="Xem ${name}">
            <img
              loading="lazy"
              alt="${name}"
              data-chat-attachment-path="${path}"
              data-chat-media-path="${path}"
              data-chat-media-kind="image"
              data-chat-media-name="${name}"
              data-chat-media-content-type="${contentType}"
            />
            <span class="culao-chat-media-loading">Đang tải hình...</span>
          </button>
        `;
      }).join("")}
    </div>
  ` : "";

  const filesHtml = fileAttachments.length ? `
    <div class="culao-chat-file-list">
      ${fileAttachments.map((attachment) => {
        const path = escapeHtml(String(attachment.storagePath || ""));
        const name = escapeHtml(String(attachment.name || "Tệp đính kèm"));
        const contentType = escapeHtml(String(attachment.contentType || ""));
        const size = escapeHtml(formatChatFileSize(attachment.size));
        const icon = escapeHtml(getChatFileIconLabel(attachment.name));
        return `
          <div
            class="culao-chat-file-item"
            data-chat-attachment-path="${path}"
            data-chat-media-kind="file"
            data-chat-media-name="${name}"
            data-chat-media-content-type="${contentType}"
          >
            <span class="culao-chat-file-icon" aria-hidden="true">${icon}</span>
            <span class="culao-chat-file-info">
              <strong title="${name}">${name}</strong>
              <small>${size || "Tệp đính kèm"}</small>
            </span>
          </div>
        `;
      }).join("")}
    </div>
  ` : "";

  return `${mediaHtml}${filesHtml}`;
}

function renderChatMediaActionsHtml(message) {
  if (!getChatMessageAttachments(message).length) return "";
  return `
    <div class="culao-chat-media-actions">
      <button class="culao-chat-media-download-btn" type="button" data-chat-media-download aria-label="Tải tất cả tệp đính kèm trong tin nhắn này">
        <span aria-hidden="true">⬇</span>
        <span>Tải</span>
      </button>
    </div>
  `;
}

async function getChatMediaDownloadUrl(storagePath) {
  const path = String(storagePath || "").trim();
  if (!path) throw new Error("Đường dẫn tệp Chat không hợp lệ.");
  if (!chatMediaUrlCache.has(path)) {
    chatMediaUrlCache.set(path, getDownloadURL(storageRef(storage, path)).catch((error) => {
      chatMediaUrlCache.delete(path);
      throw error;
    }));
  }
  return chatMediaUrlCache.get(path);
}

function getChatMediaFileExtension(contentType = "", kind = "") {
  const type = String(contentType || "").toLowerCase();
  if (type.includes("jpeg") || type.includes("jpg")) return ".jpg";
  if (type.includes("png")) return ".png";
  if (type.includes("webp")) return ".webp";
  if (type.includes("gif")) return ".gif";
  if (type.includes("heic") || type.includes("heif")) return ".heic";
  if (type.includes("quicktime")) return ".mov";
  if (type.includes("webm")) return ".webm";
  if (type.includes("3gpp")) return ".3gp";
  if (type.includes("mp4") || type.includes("m4v")) return ".mp4";
  if (type === "application/pdf") return ".pdf";
  if (type === "application/msword") return ".doc";
  if (type.includes("wordprocessingml")) return ".docx";
  if (type === "application/vnd.ms-excel") return ".xls";
  if (type.includes("spreadsheetml")) return ".xlsx";
  if (type === "application/vnd.ms-powerpoint") return ".ppt";
  if (type.includes("presentationml")) return ".pptx";
  if (type === "text/plain") return ".txt";
  if (type === "text/csv") return ".csv";
  if (type === "application/json") return ".json";
  if (type === "application/zip") return ".zip";
  if (type === "application/vnd.rar") return ".rar";
  if (type === "application/x-7z-compressed") return ".7z";
  if (kind === "video") return ".mp4";
  if (kind === "image") return ".jpg";
  return ".bin";
}

function getChatMediaDownloadFileName(attachment, index = 0) {
  const kind = getChatAttachmentKind(attachment) || "file";
  const fallback = kind === "video"
    ? `video-chat-${index + 1}`
    : kind === "image"
      ? `hinh-chat-${index + 1}`
      : `tep-chat-${index + 1}`;
  const safeName = sanitizeStorageFileName(attachment?.name || fallback);
  if (/\.[a-zA-Z0-9]{1,8}$/.test(safeName)) return safeName;
  return `${safeName}${getChatMediaFileExtension(attachment?.contentType, kind)}`;
}

function collectChatMediaAttachmentsFromBubble(button) {
  const messageStack = button?.closest?.(".culao-chat-message-stack");
  if (!messageStack) return [];
  const seen = new Set();
  return [...messageStack.querySelectorAll("[data-chat-attachment-path], [data-chat-media-path]")]
    .map((element) => ({
      storagePath: String(element.dataset.chatAttachmentPath || element.dataset.chatMediaPath || "").trim(),
      name: String(element.dataset.chatMediaName || "").trim(),
      kind: String(element.dataset.chatMediaKind || "").trim(),
      contentType: String(element.dataset.chatMediaContentType || "").trim()
    }))
    .filter((item) => {
      if (!item.storagePath || seen.has(item.storagePath)) return false;
      seen.add(item.storagePath);
      return true;
    });
}

async function getChatMediaBlobForDownload(attachment) {
  const storagePath = String(attachment?.storagePath || "").trim();
  if (!storagePath) throw new Error("Đường dẫn tệp Chat không hợp lệ.");
  const errors = [];

  try {
    const blob = await getBlob(storageRef(storage, storagePath));
    if (blob instanceof Blob) return blob;
  } catch (error) {
    errors.push(error?.message || String(error));
  }

  try {
    const url = await getChatMediaDownloadUrl(storagePath);
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.blob();
  } catch (error) {
    errors.push(error?.message || String(error));
  }

  throw new Error(errors.filter(Boolean).join(" | ") || "Không tải được tệp Chat.");
}

function makeChatMediaZipFileName() {
  const now = new Date();
  const date = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
  const time = `${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}`;
  return `culao-task-chat-files-${date}-${time}.zip`;
}

async function downloadAllChatMediaFromButton(button) {
  const attachments = collectChatMediaAttachmentsFromBubble(button);
  if (!attachments.length) {
    toast("Không tìm thấy tệp đính kèm để tải.", "error");
    return;
  }

  const idleHtml = button.innerHTML;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");

  try {
    if (attachments.length === 1) {
      button.textContent = "Đang tải...";
      const blob = await getChatMediaBlobForDownload(attachments[0]);
      downloadBlobFile(blob, getChatMediaDownloadFileName(attachments[0], 0));
      toast("Đã tải tệp Chat về thiết bị.", "success");
      return;
    }

    const JSZip = await loadJsZipWhenNeeded();
    const zip = new JSZip();
    const usedNames = new Set();
    const failedFiles = [];
    let successCount = 0;

    for (let index = 0; index < attachments.length; index += 1) {
      const attachment = attachments[index];
      button.textContent = `Đang tải ${index + 1}/${attachments.length}...`;
      try {
        const blob = await getChatMediaBlobForDownload(attachment);
        const fileName = makeUniqueZipFileName(
          usedNames,
          `${String(index + 1).padStart(2, "0")}-${getChatMediaDownloadFileName(attachment, index)}`
        );
        zip.file(fileName, blob, { binary: true, compression: "STORE" });
        successCount += 1;
      } catch (error) {
        console.error("Không tải được tệp Chat để tạo ZIP:", attachment, error);
        failedFiles.push(`${attachment.name || `Tệp ${index + 1}`}: ${error?.message || "Không rõ lỗi"}`);
      }
      await new Promise((resolve) => window.requestAnimationFrame(resolve));
    }

    if (!successCount) {
      throw new Error("Không tải được tệp Chat nào. Hãy kiểm tra kết nối mạng và thử lại.");
    }

    if (failedFiles.length) {
      zip.file("tep-khong-tai-duoc.txt", failedFiles.join("\n"), { compression: "STORE" });
    }

    button.textContent = "Đang tạo ZIP 0%...";
    const zipBlob = await zip.generateAsync(
      { type: "blob", compression: "STORE", streamFiles: true },
      (metadata) => {
        if (button.isConnected) button.textContent = `Đang tạo ZIP ${Math.round(metadata.percent || 0)}%...`;
      }
    );

    downloadBlobFile(zipBlob, makeChatMediaZipFileName());
    toast(
      `Đã tải ${successCount}/${attachments.length} tệp Chat trong file ZIP.`,
      failedFiles.length ? "warning" : "success"
    );
  } catch (error) {
    console.error(error);
    toast(error.message || "Không tải được tệp đính kèm Chat.", "error");
  } finally {
    if (button.isConnected) {
      button.disabled = false;
      button.removeAttribute("aria-busy");
      button.innerHTML = idleHtml;
    }
  }
}

function hydrateChatMediaElements(root) {
  if (!root) return;
  root.querySelectorAll("[data-chat-media-path]").forEach((element) => {
    if (element.dataset.chatMediaHydrated === "true" || element.dataset.chatMediaLoading === "true") return;
    const storagePath = element.dataset.chatMediaPath || "";
    element.dataset.chatMediaLoading = "true";
    getChatMediaDownloadUrl(storagePath)
      .then((url) => {
        element.dataset.chatMediaHydrated = "true";
        element.src = url;
        const container = element.closest("[data-chat-media-container], .culao-chat-media-item");
        container?.querySelector(".culao-chat-media-loading")?.remove();
      })
      .catch((error) => {
        console.error("Không tải được tệp Chat:", error);
        const container = element.closest("[data-chat-media-container], .culao-chat-media-item");
        const loading = container?.querySelector(".culao-chat-media-loading");
        if (loading) {
          loading.className = "culao-chat-media-error";
          loading.textContent = "Không tải được tệp.";
        }
      })
      .finally(() => {
        delete element.dataset.chatMediaLoading;
      });
  });
}

async function openChatMediaViewer(storagePath, kind = "image", name = "Tệp Chat") {
  if (!els.chatMediaViewer || !els.chatMediaViewerContent) return;
  try {
    const url = await getChatMediaDownloadUrl(storagePath);
    els.chatMediaViewerContent.innerHTML = kind === "video"
      ? `<video src="${escapeHtml(url)}" controls autoplay playsinline aria-label="${escapeHtml(name)}"></video>`
      : `<img src="${escapeHtml(url)}" alt="${escapeHtml(name)}" />`;
    els.chatMediaViewer.classList.remove("hidden");
    document.body.classList.add("culao-chat-overlay-open");
  } catch (error) {
    console.error(error);
    toast("Không mở được tệp Chat.", "error");
  }
}

function closeChatMediaViewer() {
  if (!els.chatMediaViewer) return;
  els.chatMediaViewer.classList.add("hidden");
  const video = els.chatMediaViewerContent?.querySelector("video");
  try { video?.pause(); } catch (_) { /* no-op */ }
  if (els.chatMediaViewerContent) els.chatMediaViewerContent.innerHTML = "";
  if (!state.chatDirectoryOpen && els.chatAdminModal?.classList.contains("hidden")) {
    document.body.classList.remove("culao-chat-overlay-open");
  }
}

function inferChatMediaType(file) {
  const type = String(file?.type || "").toLowerCase().trim();
  if (type && (type.startsWith("image/") || type.startsWith("video/") || CHAT_ALLOWED_FILE_TYPES.has(type))) {
    return type;
  }
  const name = String(file?.name || "").toLowerCase();
  if (/\.(jpe?g|png|gif|webp|heic|heif)$/i.test(name)) return "image/jpeg";
  if (/\.mov$/i.test(name)) return "video/quicktime";
  if (/\.webm$/i.test(name)) return "video/webm";
  if (/\.3gp$/i.test(name)) return "video/3gpp";
  if (/\.(mp4|m4v)$/i.test(name)) return "video/mp4";
  const extension = getChatFileExtension(name);
  return CHAT_FILE_TYPE_BY_EXTENSION.get(extension) || "";
}

function readVideoFileMetadata(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    const finish = (result) => {
      URL.revokeObjectURL(url);
      video.removeAttribute("src");
      resolve(result);
    };
    video.preload = "metadata";
    video.onloadedmetadata = () => finish({
      width: Number(video.videoWidth || 0),
      height: Number(video.videoHeight || 0),
      duration: Number.isFinite(video.duration) ? Number(video.duration) : 0
    });
    video.onerror = () => finish({ width: 0, height: 0, duration: 0 });
    video.src = url;
  });
}

async function prepareChatMediaFile(file) {
  const contentType = inferChatMediaType(file);
  if (contentType.startsWith("image/")) {
    const optimized = await optimizePhotoFileForUpload(file);
    const preparedFile = optimized.file;
    const preparedType = inferChatMediaType(preparedFile);
    if (Number(preparedFile.size || 0) > CHAT_MAX_IMAGE_BYTES) {
      throw new Error(`Hình “${file.name}” vượt quá 15 MB.`);
    }
    let width = Number(optimized.width || 0);
    let height = Number(optimized.height || 0);
    if ((!width || !height) && !preparedType.includes("heic") && !preparedType.includes("heif")) {
      try {
        const image = await loadImageElementFromFile(preparedFile);
        width = Number(image.naturalWidth || image.width || 0);
        height = Number(image.naturalHeight || image.height || 0);
      } catch (_) { /* metadata không bắt buộc */ }
    }
    return {
      file: preparedFile,
      originalName: file.name,
      contentType: preparedType || contentType,
      kind: "image",
      width,
      height,
      duration: 0
    };
  }

  if (contentType.startsWith("video/")) {
    if (!CHAT_ALLOWED_VIDEO_TYPES.has(contentType)) {
      throw new Error(`Video “${file.name}” không thuộc định dạng MP4, MOV, WebM hoặc 3GP được hỗ trợ.`);
    }
    if (Number(file.size || 0) > CHAT_MAX_VIDEO_BYTES) {
      throw new Error(`Video “${file.name}” vượt quá 100 MB.`);
    }
    const metadata = await readVideoFileMetadata(file);
    return {
      file,
      originalName: file.name,
      contentType,
      kind: "video",
      ...metadata
    };
  }

  if (CHAT_ALLOWED_FILE_TYPES.has(contentType)) {
    if (Number(file.size || 0) <= 0) {
      throw new Error(`Tệp “${file.name}” đang trống.`);
    }
    if (Number(file.size || 0) > CHAT_MAX_FILE_BYTES) {
      throw new Error(`Tệp “${file.name}” vượt quá 50 MB.`);
    }
    return {
      file,
      originalName: file.name,
      contentType,
      kind: "file",
      width: 0,
      height: 0,
      duration: 0
    };
  }

  throw new Error(`Tệp “${file?.name || "đã chọn"}” chưa được hỗ trợ. Hãy chọn hình, video, PDF, Word, Excel, PowerPoint, TXT, CSV, JSON hoặc tệp nén ZIP/RAR/7Z.`);
}

function setChatMediaUploadBusy(elements, busy, current = 0, total = 0) {
  const button = elements?.attachButton;
  const fileInput = elements?.fileInput;
  if (button) {
    if (!button.dataset.idleLabel) button.dataset.idleLabel = button.textContent || "＋";
    button.disabled = busy;
    button.setAttribute("aria-busy", busy ? "true" : "false");
    button.textContent = busy ? (total > 1 ? `${current}/${total}` : "…") : button.dataset.idleLabel;
  }
  if (fileInput) fileInput.disabled = busy;
  const sendButton = elements?.form?.querySelector(".culao-chat-send-btn");
  if (sendButton) sendButton.disabled = busy;
}

async function sendChatMediaFiles(viewKey, recipientUid, fileList) {
  const view = state.chatViewStates.get(viewKey);
  const elements = getChatViewElements(viewKey);
  const files = Array.from(fileList || []).filter(Boolean);
  if (!view || view.reviewMode || !recipientUid || view.sendingMedia === true || !files.length) return;
  if (files.length > CHAT_MAX_ATTACHMENTS) {
    toast(`Mỗi lần chỉ gửi tối đa ${CHAT_MAX_ATTACHMENTS} tệp đính kèm.`, "error");
    if (elements.fileInput) elements.fileInput.value = "";
    return;
  }

  const text = getChatInputText(elements.input).trim();
  if (text.length > 2000) {
    toast("Mỗi tin nhắn tối đa 2.000 ký tự.", "error");
    return;
  }

  const clientMessageId = window.crypto?.randomUUID?.()
    || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const conversationId = view.conversationId || getChatConversationId(state.user?.uid, recipientUid);
  const uploadedAttachments = [];
  view.sendingMedia = true;
  setChatMediaUploadBusy(elements, true, 0, files.length);

  try {
    for (let index = 0; index < files.length; index += 1) {
      setChatMediaUploadBusy(elements, true, index + 1, files.length);
      const prepared = await prepareChatMediaFile(files[index]);
      const safeName = sanitizeStorageFileName(prepared.file.name || prepared.originalName || `tep-${index + 1}`);
      const storagePath = `chat-media/${conversationId}/${state.user.uid}/${clientMessageId}/${String(index + 1).padStart(2, "0")}-${safeName}`;
      await uploadBytes(storageRef(storage, storagePath), prepared.file, {
        contentType: prepared.contentType,
        customMetadata: {
          uploaderUid: state.user.uid,
          conversationId,
          uploadId: clientMessageId,
          originalName: String(prepared.originalName || prepared.file.name || "").slice(0, 180),
          kind: prepared.kind
        }
      });
      uploadedAttachments.push({
        storagePath,
        name: prepared.originalName || prepared.file.name || safeName,
        contentType: prepared.contentType,
        kind: prepared.kind,
        size: Number(prepared.file.size || 0),
        width: Number(prepared.width || 0),
        height: Number(prepared.height || 0),
        duration: Number(prepared.duration || 0)
      });
    }

    await sendChatMessageCallable({
      recipientUid,
      text,
      clientMessageId,
      attachments: uploadedAttachments
    });
    clearChatInput(elements.input);
    if (elements.fileInput) elements.fileInput.value = "";
    if (viewKey === "mobile") {
      window.requestAnimationFrame(() => {
        try { elements.input?.focus({ preventScroll: true }); } catch (_) { elements.input?.focus(); }
      });
      scheduleMobileChatVisualViewport({ keepLatestMessageVisible: true });
    }
  } catch (error) {
    console.error(error);
    try {
      await discardChatMediaUploadCallable({ recipientUid, uploadId: clientMessageId });
    } catch (cleanupError) {
      console.warn("Không dọn được tệp Chat tải dở:", cleanupError);
    }
    toast(error.message || "Không gửi được tệp đính kèm.", "error");
  } finally {
    view.sendingMedia = false;
    setChatMediaUploadBusy(elements, false);
    if (elements.fileInput) elements.fileInput.value = "";
  }
}

function renderChatMessages(viewKey, { preserveScroll = false, forceBottom = false } = {}) {
  const view = state.chatViewStates.get(viewKey);
  const elements = getChatViewElements(viewKey);
  if (!view || !elements.messages) return;

  const conversation = getChatConversation(view.conversationId);
  const messages = getMergedChatMessages(view);
  const previousHeight = elements.messages.scrollHeight;
  const previousTop = elements.messages.scrollTop;
  const wasNearBottom = previousHeight - previousTop - elements.messages.clientHeight < 90;

  if (!messages.length) {
    elements.messages.innerHTML = '<div class="culao-chat-empty culao-chat-message-empty">Chưa có tin nhắn. Hãy gửi lời nhắn đầu tiên.</div>';
  } else {
    elements.messages.innerHTML = messages.map((message, index) => {
      const own = message.senderId === state.user?.uid;
      const senderName = getChatUserName(message.senderId, conversation);
      const showSender = view.reviewMode || (!own && view.showSenderNames);
      const receipt = index === messages.length - 1 && own && isChatMessageReadByRecipient(message, conversation)
        ? '<span class="culao-chat-receipt">Đã xem ✓✓</span>'
        : "";
      const attachmentHtml = renderChatAttachmentsHtml(message);
      const mediaActionsHtml = renderChatMediaActionsHtml(message);
      const textHtml = message.text
        ? `<div class="${attachmentHtml ? "culao-chat-caption" : ""}">${escapeHtml(message.text).replace(/\n/g, "<br>")}</div>`
        : "";
      return `
        <div class="culao-chat-message-row ${own ? "is-own" : "is-other"}">
          <div class="culao-chat-message-stack ${attachmentHtml ? "has-media" : ""}">
            <div class="culao-chat-bubble">
              ${showSender ? `<strong class="culao-chat-sender-name">${escapeHtml(senderName)}</strong>` : ""}
              ${attachmentHtml}
              ${textHtml}
              <span class="culao-chat-message-meta">${escapeHtml(formatChatMessageTime(message.createdAt))}${receipt}</span>
            </div>
            ${mediaActionsHtml}
          </div>
        </div>
      `;
    }).join("");
  }

  hydrateChatMediaElements(elements.messages);

  if (elements.loadMore) {
    elements.loadMore.classList.toggle("hidden", !view.hasMore);
    elements.loadMore.disabled = view.loadingOlder === true;
    elements.loadMore.textContent = view.loadingOlder ? "Đang tải..." : "Tải tin nhắn cũ";
  }

  if (preserveScroll) {
    const nextHeight = elements.messages.scrollHeight;
    elements.messages.scrollTop = previousTop + (nextHeight - previousHeight);
  } else if (forceBottom || wasNearBottom || !view.hasRendered) {
    elements.messages.scrollTop = elements.messages.scrollHeight;
  }
  view.hasRendered = true;
}

function subscribeChatView({ viewKey, conversationId, partnerUid = "", reviewMode = false, showSenderNames = false }) {
  unsubscribeChatView(viewKey);
  const view = {
    viewKey,
    conversationId,
    partnerUid,
    reviewMode,
    showSenderNames,
    realtimeMessages: [],
    olderMessages: [],
    nextCursor: null,
    hasMore: false,
    loadingOlder: false,
    hasRendered: false,
    unsubscribe: null
  };
  state.chatViewStates.set(viewKey, view);

  const messagesQuery = query(
    collection(db, "chatConversations", conversationId, "messages"),
    orderBy("createdAt", "desc"),
    limit(CHAT_PAGE_SIZE)
  );

  view.unsubscribe = onSnapshot(
    messagesQuery,
    (snapshot) => {
      const docs = snapshot.docs;
      view.realtimeMessages = docs.map((item) => ({ id: item.id, ...item.data() }));
      if (!view.olderMessages.length) {
        view.nextCursor = docs[docs.length - 1] || null;
        view.hasMore = docs.length === CHAT_PAGE_SIZE;
      }
      renderChatMessages(viewKey, { forceBottom: !view.hasRendered });
      requestMarkChatRead(conversationId);
    },
    (error) => {
      console.error("Không đồng bộ được tin nhắn Chat:", error);
      const elements = getChatViewElements(viewKey);
      if (elements.messages) {
        const errorCode = String(error?.code || "");
        const message = errorCode === "permission-denied"
          ? "Không có quyền đọc cuộc trò chuyện này. Hãy tải lại trang sau khi cập nhật Firestore Rules."
          : (["unavailable", "deadline-exceeded", "cancelled"].includes(errorCode) || navigator.onLine === false)
            ? "Kết nối Chat đang bị gián đoạn. Hãy kiểm tra mạng rồi thử lại."
            : "Tin nhắn tạm thời chưa đồng bộ được. Hãy tải lại trang và thử lại.";
        elements.messages.innerHTML = `<div class="culao-chat-empty">${escapeHtml(message)}</div>`;
      }
    }
  );
}

async function loadOlderChatMessages(viewKey) {
  const view = state.chatViewStates.get(viewKey);
  if (!view || view.loadingOlder || !view.hasMore || !view.nextCursor) return;
  view.loadingOlder = true;
  renderChatMessages(viewKey, { preserveScroll: true });

  try {
    const olderQuery = query(
      collection(db, "chatConversations", view.conversationId, "messages"),
      orderBy("createdAt", "desc"),
      startAfter(view.nextCursor),
      limit(CHAT_PAGE_SIZE)
    );
    const snapshot = await getDocs(olderQuery);
    const page = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    view.olderMessages = [...view.olderMessages, ...page];
    view.nextCursor = snapshot.docs[snapshot.docs.length - 1] || view.nextCursor;
    view.hasMore = snapshot.docs.length === CHAT_PAGE_SIZE;
    renderChatMessages(viewKey, { preserveScroll: true });
  } catch (error) {
    console.error(error);
    toast("Không tải được tin nhắn cũ.", "error");
  } finally {
    view.loadingOlder = false;
    renderChatMessages(viewKey, { preserveScroll: true });
  }
}

function isChatConversationVisible(conversationId) {
  if (!conversationId) return false;
  if (state.chatMobileConversationId === conversationId
    && !els.chatMobileConversationView?.classList.contains("hidden")) {
    return true;
  }
  const safeId = window.CSS?.escape ? CSS.escape(conversationId) : conversationId;
  const windowRoot = els.chatMiniContainer?.querySelector(`[data-chat-conversation-id="${safeId}"]`);
  return Boolean(windowRoot && !windowRoot.classList.contains("is-minimized"));
}

async function markChatNotificationsRead(conversationId) {
  const unread = state.notifications.filter((item) =>
    item.chatConversationId === conversationId && !item.readAt
  );
  if (!unread.length) return;
  try {
    await Promise.all(unread.slice(0, 50).map((item) => updateDoc(doc(db, "notifications", item.id), {
      readAt: serverTimestamp()
    })));
  } catch (error) {
    console.warn("Không đánh dấu được thông báo Chat đã đọc:", error);
  }
}

async function requestMarkChatRead(conversationId) {
  const conversation = getChatConversation(conversationId);
  if (!state.user || !conversation || !Array.isArray(conversation.participantIds)) return;
  if (!conversation.participantIds.includes(state.user.uid)) return;
  if (state.chatReadRequestsInFlight.has(conversationId)) return;

  const shouldResetUnread = getChatUnreadCount(conversation) > 0;
  state.chatReadRequestsInFlight.add(conversationId);
  try {
    await Promise.all([
      shouldResetUnread ? markChatConversationReadCallable({ conversationId }) : Promise.resolve(),
      markChatNotificationsRead(conversationId)
    ]);
  } catch (error) {
    console.warn("Không đánh dấu được Chat đã đọc:", error);
  } finally {
    state.chatReadRequestsInFlight.delete(conversationId);
  }
}

function markVisibleChatConversationsRead() {
  state.chatViewStates.forEach((view) => {
    if (!view.reviewMode) requestMarkChatRead(view.conversationId);
  });
}

function refreshAllChatViews() {
  state.chatViewStates.forEach((view, viewKey) => {
    const conversation = getChatConversation(view.conversationId);
    if (conversation && Number(conversation.messageCount || 0) === 0 && !conversation.lastMessage) {
      view.realtimeMessages = [];
      view.olderMessages = [];
      view.nextCursor = null;
      view.hasMore = false;
    }
    renderChatMessages(viewKey);
  });
}

function getChatInputText(input) {
  if (!input) return "";
  if (input.isContentEditable) return String(input.textContent || "").replace(/\u00a0/g, " ");
  return String(input.value || "");
}

function clearChatInput(input) {
  if (!input) return;
  if (input.isContentEditable) {
    input.textContent = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  input.value = "";
}

function normalizeSingleLineChatText(value) {
  return String(value || "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .slice(0, 2000);
}

function setPlainTextAtSelection(element, text) {
  if (!element) return;
  const normalized = normalizeSingleLineChatText(text);
  const selection = window.getSelection?.();
  if (!selection || selection.rangeCount === 0 || !element.contains(selection.anchorNode)) {
    element.textContent = normalizeSingleLineChatText(`${getChatInputText(element)}${normalized}`);
    return;
  }
  const range = selection.getRangeAt(0);
  range.deleteContents();
  const node = document.createTextNode(normalized);
  range.insertNode(node);
  range.setStartAfter(node);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

function sanitizeMobileChatInput({ preserveCaret = true } = {}) {
  const input = els.chatMobileInput;
  if (!input?.isContentEditable) return;
  const current = getChatInputText(input);
  const normalized = normalizeSingleLineChatText(current);
  if (current === normalized) return;
  input.textContent = normalized;
  if (preserveCaret) {
    const selection = window.getSelection?.();
    const range = document.createRange?.();
    if (selection && range) {
      range.selectNodeContents(input);
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
    }
  }
}

async function sendChatMessage(viewKey, recipientUid) {
  const view = state.chatViewStates.get(viewKey);
  const elements = getChatViewElements(viewKey);
  const input = elements.input;
  const form = elements.form;
  if (!view || view.reviewMode || !input || !recipientUid || view.sending === true || view.sendingMedia === true) return;

  const text = getChatInputText(input).trim();
  if (!text) return;
  if (text.length > 2000) {
    toast("Mỗi tin nhắn tối đa 2.000 ký tự.", "error");
    return;
  }

  const sendButton = form?.querySelector(".culao-chat-send-btn")
    || form?.querySelector('[type="submit"]');
  view.sending = true;
  setButtonLoading(sendButton, true, "Đang gửi...");
  try {
    const clientMessageId = window.crypto?.randomUUID?.()
      || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    await sendChatMessageCallable({ recipientUid, text, clientMessageId });
    clearChatInput(input);

    // Trên iOS, giữ focus ngay trong vùng nhập để bàn phím không bị trượt xuống
    // khi người dùng bấm nút Gửi nằm ngoài contenteditable.
    window.requestAnimationFrame(() => {
      try { input.focus({ preventScroll: true }); } catch (_) { input.focus(); }
      if (input.isContentEditable) {
        const selection = window.getSelection?.();
        const range = document.createRange?.();
        if (selection && range) {
          range.selectNodeContents(input);
          range.collapse(false);
          selection.removeAllRanges();
          selection.addRange(range);
        }
      }
    });

    if (viewKey === "mobile") scheduleMobileChatVisualViewport({ keepLatestMessageVisible: true });
  } catch (error) {
    console.error(error);
    toast(error.message || "Không gửi được tin nhắn.", "error");
  } finally {
    view.sending = false;
    setButtonLoading(sendButton, false);
  }
}

function buildChatWindowTitle(conversationId, partnerUid, reviewMode) {
  const conversation = getChatConversation(conversationId);
  if (reviewMode && conversation) {
    return conversation.participantIds
      .map((uid) => getChatUserName(uid, conversation))
      .join(" ↔ ");
  }
  return getChatUserName(partnerUid, conversation);
}

function openDesktopChatWindow({ conversationId, partnerUid = "", reviewMode = false }) {
  if (!els.chatMiniContainer) return;
  const existing = els.chatMiniContainer.querySelector(`[data-chat-conversation-id="${window.CSS?.escape ? CSS.escape(conversationId) : conversationId}"]`);
  if (existing) {
    existing.classList.remove("is-minimized");
    existing.querySelector("[data-chat-input]")?.focus();
    return;
  }

  if (state.chatOpenDesktopIds.length >= CHAT_MAX_DESKTOP_WINDOWS) {
    closeDesktopChatWindow(state.chatOpenDesktopIds[0]);
  }

  const viewKey = `desktop:${conversationId}`;
  const title = buildChatWindowTitle(conversationId, partnerUid, reviewMode);
  const conversation = getChatConversation(conversationId);
  const subtitle = reviewMode
    ? "Chế độ xem của Admin"
    : getChatUserRole(partnerUid, conversation);
  const root = document.createElement("section");
  root.className = "culao-chat-mini-window";
  root.dataset.chatConversationId = conversationId;
  root.dataset.chatViewKey = viewKey;
  root.innerHTML = `
    <header class="culao-chat-mini-head">
      <div class="culao-chat-mini-person">
        ${reviewMode ? '<span class="culao-chat-avatar role-admin" aria-hidden="true">QL</span>' : chatAvatarHtml(getChatUser(partnerUid) || { uid: partnerUid, name: title }, conversation)}
        <span><strong>${escapeHtml(title)}</strong><small>${escapeHtml(subtitle)}</small></span>
      </div>
      <div class="culao-chat-mini-actions">
        <button type="button" data-chat-action="minimize-window" aria-label="Thu nhỏ">—</button>
        <button type="button" data-chat-action="close-window" aria-label="Đóng">×</button>
      </div>
    </header>
    <div class="culao-chat-mini-body">
      <button class="culao-chat-load-more hidden" type="button" data-chat-load-more>Tải tin nhắn cũ</button>
      <div class="culao-chat-messages" data-chat-messages></div>
      ${reviewMode ? '<div class="culao-chat-readonly-note">Admin đang xem lịch sử. Không thể gửi thay người tham gia.</div>' : `
        <form class="culao-chat-composer" data-chat-composer>
          <button type="button" class="culao-chat-attach-btn" data-chat-attach aria-label="Gửi hình ảnh, video hoặc tệp">＋</button>
          <input class="hidden" type="file" accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.json,.zip,.rar,.7z" multiple data-chat-file-input />
          <textarea data-chat-input rows="1" maxlength="2000" placeholder="Nhập tin nhắn..." aria-label="Nhập tin nhắn"></textarea>
          <button type="submit" class="culao-chat-send-btn" aria-label="Gửi tin nhắn">➤</button>
        </form>
      `}
    </div>
  `;
  els.chatMiniContainer.appendChild(root);
  state.chatOpenDesktopIds.push(conversationId);
  subscribeChatView({ viewKey, conversationId, partnerUid, reviewMode, showSenderNames: reviewMode });
  root.querySelector("[data-chat-input]")?.focus();
}

function closeDesktopChatWindow(conversationId) {
  const safeId = window.CSS?.escape ? CSS.escape(conversationId) : conversationId;
  const root = els.chatMiniContainer?.querySelector(`[data-chat-conversation-id="${safeId}"]`);
  const viewKey = root?.dataset.chatViewKey || `desktop:${conversationId}`;
  unsubscribeChatView(viewKey);
  root?.remove();
  state.chatOpenDesktopIds = state.chatOpenDesktopIds.filter((id) => id !== conversationId);
}

function openMobileChatConversation({ conversationId, partnerUid = "", reviewMode = false }) {
  if (!els.chatMobileConversationView) return;
  state.chatMobileConversationId = conversationId;
  state.chatMobilePartnerUid = partnerUid;
  state.chatMobileReviewMode = reviewMode;
  const title = buildChatWindowTitle(conversationId, partnerUid, reviewMode);
  const conversation = getChatConversation(conversationId);
  if (els.chatMobileTitle) els.chatMobileTitle.textContent = title;
  if (els.chatMobileSubtitle) {
    els.chatMobileSubtitle.textContent = reviewMode
      ? "Chế độ xem của Admin"
      : getChatUserRole(partnerUid, conversation);
  }
  els.chatDirectoryView?.classList.add("hidden");
  els.chatMobileConversationView.classList.remove("hidden");
  els.chatMobileComposer?.classList.toggle("hidden", reviewMode);
  subscribeChatView({ viewKey: "mobile", conversationId, partnerUid, reviewMode, showSenderNames: reviewMode });
  // Không tự bật bàn phím khi vừa mở cuộc trò chuyện. Chỉ mở khi người dùng
  // chủ động chạm vào ô nhập, giống hành vi của các ứng dụng nhắn tin.
  els.chatMobileInput?.blur();
  scheduleMobileChatVisualViewport({ keepLatestMessageVisible: true });
}

function closeMobileChatConversation({ returnToDirectory = true } = {}) {
  unsubscribeChatView("mobile");
  state.chatMobileConversationId = "";
  state.chatMobilePartnerUid = "";
  state.chatMobileReviewMode = false;
  els.chatMobileConversationView?.classList.add("hidden");
  els.chatMobileInput?.blur();
  document.body.classList.remove("culao-chat-keyboard-open");
  if (returnToDirectory) els.chatDirectoryView?.classList.remove("hidden");
  scheduleMobileChatVisualViewport();
}

async function openChatWithUser(userUid) {
  if (!state.user || !userUid || userUid === state.user.uid) return;
  const conversationId = getChatConversationId(state.user.uid, userUid);
  try {
    await ensureChatConversationCallable({ recipientUid: userUid });
  } catch (error) {
    console.error(error);
    toast(error.message || "Không mở được cuộc trò chuyện.", "error");
    return;
  }
  if (isMobileChatLayout()) {
    openChatDirectory();
    openMobileChatConversation({ conversationId, partnerUid: userUid });
  } else {
    closeChatDirectory();
    openDesktopChatWindow({ conversationId, partnerUid: userUid });
  }
}

async function openChatConversationById(conversationId, suggestedPartnerUid = "", { reviewMode = false } = {}) {
  if (!conversationId || !state.user) return;
  let conversation = getChatConversation(conversationId);
  if (!conversation) {
    try {
      const snapshot = await getDoc(doc(db, "chatConversations", conversationId));
      if (snapshot.exists()) conversation = { id: snapshot.id, ...snapshot.data() };
    } catch (error) {
      console.warn("Không đọc được cuộc trò chuyện cần mở:", error);
    }
  }

  const isParticipant = conversation?.participantIds?.includes(state.user.uid) === true;
  const effectiveReviewMode = reviewMode || (isAdminProfile() && conversation && !isParticipant);
  const partnerUid = suggestedPartnerUid
    || (isParticipant ? getChatPartnerUid(conversation) : "");

  if (!conversation && !partnerUid) {
    toast("Không tìm thấy cuộc trò chuyện.", "error");
    return;
  }

  closeChatAdminModal();
  if (isMobileChatLayout()) {
    openChatDirectory();
    openMobileChatConversation({ conversationId, partnerUid, reviewMode: effectiveReviewMode });
  } else {
    closeChatDirectory();
    openDesktopChatWindow({ conversationId, partnerUid, reviewMode: effectiveReviewMode });
  }
  clearChatPushQueryParams();
}

async function openChatConversationFromNotification(notification) {
  await openChatConversationById(
    notification.chatConversationId,
    notification.chatSenderUid || notification.actorUid || ""
  );
}

function clearChatPushQueryParams() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("chatId") && !url.searchParams.has("chatWith")) return;
  url.searchParams.delete("chatId");
  url.searchParams.delete("chatWith");
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
}

function queuePushChatOpen(conversationId, partnerUid = "") {
  const normalizedId = String(conversationId || "").trim();
  if (!normalizedId) return;
  state.pendingPushConversationId = normalizedId;
  state.pendingPushChatPartnerUid = String(partnerUid || "").trim();
  let attempts = 0;
  const tryOpen = async () => {
    attempts += 1;
    if (state.user && state.profile && !state.chatUsersLoading) {
      state.pendingPushConversationId = "";
      state.pendingPushChatPartnerUid = "";
      await openChatConversationById(normalizedId, partnerUid);
      return;
    }
    if (attempts < 30 && state.user) window.setTimeout(tryOpen, 400);
  };
  tryOpen();
}

function openChatAdminModal() {
  if (!isAdminProfile() || !els.chatAdminModal) return;
  closeChatDirectory();
  state.chatAdminSearchText = "";
  if (els.chatAdminSearch) els.chatAdminSearch.value = "";
  els.chatAdminModal.classList.remove("hidden");
  document.body.classList.add("culao-chat-overlay-open");
  renderChatAdminConversations();
}

function closeChatAdminModal() {
  els.chatAdminModal?.classList.add("hidden");
  if (!state.chatDirectoryOpen) document.body.classList.remove("culao-chat-overlay-open");
}

function renderChatAdminConversations() {
  if (!els.chatAdminConversationList || !isAdminProfile()) return;
  const search = normalizeSearchText(state.chatAdminSearchText || "");
  const conversations = state.chatConversations
    .filter((item) => Number(item.messageCount || 0) > 0 || item.lastMessage)
    .filter((item) => {
      if (!search) return true;
      const names = (item.participantIds || []).map((uid) => getChatUserName(uid, item)).join(" ");
      return normalizeSearchText(`${names} ${item.lastMessage || ""}`).includes(search);
    })
    .sort((a, b) => getChatTimestampMs(b.lastMessageAt) - getChatTimestampMs(a.lastMessageAt));

  if (!conversations.length) {
    els.chatAdminConversationList.innerHTML = '<div class="culao-chat-empty">Chưa có lịch sử trò chuyện phù hợp.</div>';
    return;
  }

  els.chatAdminConversationList.innerHTML = conversations.map((conversation) => {
    const participants = (conversation.participantIds || []).map((uid) => ({
      uid,
      name: getChatUserName(uid, conversation),
      role: getChatUserRole(uid, conversation)
    }));
    const participantText = participants.map((item) => `${item.name} (${item.role})`).join(" ↔ ");
    return `
      <article class="culao-chat-admin-row">
        <div class="culao-chat-admin-participants">
          <strong>${escapeHtml(participantText)}</strong>
          <span>${escapeHtml(conversation.lastMessage || "Chưa có nội dung")}</span>
        </div>
        <time>${escapeHtml(formatDateTime(conversation.lastMessageAt || conversation.updatedAt))}</time>
        <span class="culao-chat-admin-count">${Number(conversation.messageCount || 0)} tin</span>
        <div class="culao-chat-admin-actions">
          <button class="btn primary small" type="button" data-chat-action="admin-open-conversation" data-chat-conversation-id="${escapeHtml(conversation.id)}">Mở Chat</button>
          <button class="btn danger small" type="button" data-chat-action="admin-delete-conversation" data-chat-conversation-id="${escapeHtml(conversation.id)}">Xóa lịch sử</button>
        </div>
      </article>
    `;
  }).join("");
}

async function deleteChatConversationAsAdmin(conversationId, button) {
  if (!isAdminProfile() || !conversationId) return;
  const conversation = getChatConversation(conversationId);
  const names = conversation?.participantIds?.map((uid) => getChatUserName(uid, conversation)).join(" và ") || "hai tài khoản";
  if (!window.confirm(`Xóa toàn bộ lịch sử Chat giữa ${names}? Hành động này không thể hoàn tác.`)) return;

  setButtonLoading(button, true, "Đang xóa...");
  try {
    await deleteChatConversationCallable({ conversationId });
    closeDesktopChatWindow(conversationId);
    if (state.chatMobileConversationId === conversationId) closeMobileChatConversation();
    toast("Đã xóa toàn bộ lịch sử Chat.", "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không xóa được lịch sử Chat.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

function bindChatUI() {
  if (chatUiBound) return;
  chatUiBound = true;

  // Đưa panel ra thẳng body để position: fixed không bị ảnh hưởng bởi
  // backdrop-filter/stacking context của thanh topbar trên iOS và Android.
  if (els.chatDirectoryPanel && els.chatDirectoryPanel.parentElement !== document.body) {
    document.body.appendChild(els.chatDirectoryPanel);
  }

  els.chatToggleBtn?.addEventListener("click", (event) => {
    event.stopPropagation();
    toggleChatDirectory();
  });
  els.chatDirectoryCloseBtn?.addEventListener("click", closeChatDirectory);
  els.chatDirectorySearch?.addEventListener("input", () => {
    state.chatSearchText = els.chatDirectorySearch.value;
    renderChatDirectory();
  });
  els.chatDirectoryAllTab?.addEventListener("click", () => setChatDirectoryFilter("all"));
  els.chatDirectoryUnreadTab?.addEventListener("click", () => setChatDirectoryFilter("unread"));
  els.openChatAdminBtn?.addEventListener("click", openChatAdminModal);
  els.chatMobileBackBtn?.addEventListener("click", () => closeMobileChatConversation());
  els.chatMobileCloseBtn?.addEventListener("click", closeChatDirectory);
  els.chatMobileLoadMoreBtn?.addEventListener("click", () => loadOlderChatMessages("mobile"));
  els.chatMobileAttachBtn?.addEventListener("click", () => {
    if (!state.chatMobilePartnerUid || state.chatMobileReviewMode) return;
    els.chatMobileFileInput?.click();
  });
  els.chatMobileFileInput?.addEventListener("change", async () => {
    await sendChatMediaFiles("mobile", state.chatMobilePartnerUid, els.chatMobileFileInput?.files);
  });

  // iOS có thể làm mất focus của contenteditable ngay khi chạm nút Gửi,
  // khiến lần chạm đầu chỉ đóng bàn phím và sự kiện click bị nuốt. Gửi ngay từ
  // pointerdown/touchstart và preventDefault để giữ bàn phím mở.
  const mobileSendButton = els.chatMobileComposer?.querySelector(".culao-chat-send-btn");
  let mobileSendHandledAt = 0;
  const handleMobileSendPress = async (event) => {
    if (event?.cancelable) event.preventDefault();
    event?.stopPropagation?.();
    mobileSendHandledAt = Date.now();
    await sendChatMessage("mobile", state.chatMobilePartnerUid);
  };

  if (mobileSendButton) {
    if ("PointerEvent" in window) {
      mobileSendButton.addEventListener("pointerdown", handleMobileSendPress, { passive: false });
    } else {
      mobileSendButton.addEventListener("touchstart", handleMobileSendPress, { passive: false });
    }
    mobileSendButton.addEventListener("click", async (event) => {
      // Click là phương án dự phòng cho bàn phím/mouse; bỏ qua click phát sinh
      // ngay sau pointerdown để tránh gửi trùng.
      if (Date.now() - mobileSendHandledAt < 900) {
        if (event.cancelable) event.preventDefault();
        return;
      }
      await handleMobileSendPress(event);
    });
  }

  els.chatMobileInput?.addEventListener("keydown", async (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    await sendChatMessage("mobile", state.chatMobilePartnerUid);
    scheduleMobileChatVisualViewport({ keepLatestMessageVisible: true });
  });
  els.chatMobileInput?.addEventListener("beforeinput", (event) => {
    if (event.isComposing) return;
    if (event.inputType === "insertParagraph" || event.inputType === "insertLineBreak") {
      event.preventDefault();
    }
  });
  els.chatMobileInput?.addEventListener("paste", (event) => {
    event.preventDefault();
    setPlainTextAtSelection(els.chatMobileInput, event.clipboardData?.getData("text/plain") || "");
    sanitizeMobileChatInput();
  });
  els.chatMobileInput?.addEventListener("input", () => sanitizeMobileChatInput());
  els.chatMobileInput?.addEventListener("focus", () => {
    scheduleMobileChatVisualViewport({ keepLatestMessageVisible: true });
    window.setTimeout(() => scheduleMobileChatVisualViewport({ keepLatestMessageVisible: true }), 120);
    window.setTimeout(() => scheduleMobileChatVisualViewport({ keepLatestMessageVisible: true }), 360);
  });
  els.chatMobileInput?.addEventListener("blur", () => {
    document.body.classList.remove("culao-chat-keyboard-open");
    window.setTimeout(() => scheduleMobileChatVisualViewport(), 80);
  });

  const mobileChatViewportHandler = () => scheduleMobileChatVisualViewport({ keepLatestMessageVisible: true });
  window.visualViewport?.addEventListener("resize", mobileChatViewportHandler, { passive: true });
  window.visualViewport?.addEventListener("scroll", mobileChatViewportHandler, { passive: true });
  window.addEventListener("orientationchange", () => {
    chatMobileViewportBaseHeight = 0;
    window.setTimeout(mobileChatViewportHandler, 120);
  }, { passive: true });
  els.chatAdminCloseBtn?.addEventListener("click", closeChatAdminModal);
  els.chatAdminModal?.querySelector("[data-chat-admin-close]")?.addEventListener("click", closeChatAdminModal);
  els.chatAdminSearch?.addEventListener("input", () => {
    state.chatAdminSearchText = els.chatAdminSearch.value;
    renderChatAdminConversations();
  });

  els.chatDirectoryList?.addEventListener("click", (event) => {
    const button = event.target.closest('[data-chat-action="open-user"]');
    if (button) openChatWithUser(button.dataset.chatUserId);
  });

  els.chatMiniContainer?.addEventListener("click", (event) => {
    const actionButton = event.target.closest("[data-chat-action]");
    const root = event.target.closest("[data-chat-conversation-id]");
    if (!actionButton || !root) return;
    const conversationId = root.dataset.chatConversationId;
    const viewKey = root.dataset.chatViewKey;
    if (actionButton.dataset.chatAction === "close-window") closeDesktopChatWindow(conversationId);
    if (actionButton.dataset.chatAction === "minimize-window") root.classList.toggle("is-minimized");
    if (actionButton.hasAttribute("data-chat-load-more")) loadOlderChatMessages(viewKey);
  });

  els.chatMiniContainer?.addEventListener("click", (event) => {
    const attachButton = event.target.closest("[data-chat-attach]");
    const root = event.target.closest("[data-chat-view-key]");
    if (!attachButton || !root) return;
    root.querySelector("[data-chat-file-input]")?.click();
  });

  els.chatMiniContainer?.addEventListener("change", async (event) => {
    const fileInput = event.target.closest("[data-chat-file-input]");
    const root = event.target.closest("[data-chat-view-key]");
    if (!fileInput || !root) return;
    const view = state.chatViewStates.get(root.dataset.chatViewKey);
    await sendChatMediaFiles(root.dataset.chatViewKey, view?.partnerUid || "", fileInput.files);
  });

  els.chatMiniContainer?.addEventListener("submit", async (event) => {
    const form = event.target.closest("[data-chat-composer]");
    const root = event.target.closest("[data-chat-conversation-id]");
    if (!form || !root) return;
    event.preventDefault();
    const view = state.chatViewStates.get(root.dataset.chatViewKey);
    await sendChatMessage(root.dataset.chatViewKey, view?.partnerUid || "");
  });

  els.chatMiniContainer?.addEventListener("keydown", async (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
    const input = event.target.closest("[data-chat-input]");
    const root = event.target.closest("[data-chat-conversation-id]");
    if (!input || !root) return;
    event.preventDefault();
    const view = state.chatViewStates.get(root.dataset.chatViewKey);
    await sendChatMessage(root.dataset.chatViewKey, view?.partnerUid || "");
  });

  els.chatMiniContainer?.addEventListener("click", (event) => {
    const loadMore = event.target.closest("[data-chat-load-more]");
    const root = event.target.closest("[data-chat-view-key]");
    if (loadMore && root) loadOlderChatMessages(root.dataset.chatViewKey);
  });

  els.chatAdminConversationList?.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-chat-action]");
    if (!button) return;
    const conversationId = button.dataset.chatConversationId;
    if (button.dataset.chatAction === "admin-open-conversation") {
      await openChatConversationById(conversationId, "", { reviewMode: true });
    }
    if (button.dataset.chatAction === "admin-delete-conversation") {
      await deleteChatConversationAsAdmin(conversationId, button);
    }
  });

  els.chatMediaViewerCloseBtn?.addEventListener("click", closeChatMediaViewer);
  els.chatMediaViewer?.addEventListener("click", (event) => {
    if (event.target === els.chatMediaViewer) closeChatMediaViewer();
  });

  document.addEventListener("click", async (event) => {
    const downloadButton = event.target.closest("[data-chat-media-download]");
    if (downloadButton) {
      event.preventDefault();
      event.stopPropagation();
      await downloadAllChatMediaFromButton(downloadButton);
      return;
    }

    const mediaButton = event.target.closest("[data-chat-media-open]");
    if (mediaButton) {
      openChatMediaViewer(
        mediaButton.dataset.chatMediaViewPath || "",
        mediaButton.dataset.chatMediaViewKind || "image",
        mediaButton.dataset.chatMediaViewName || "Tệp Chat"
      );
      return;
    }
    if (!state.chatDirectoryOpen || isMobileChatLayout()) return;
    if (!event.target.closest(".culao-chat-wrap") && !event.target.closest(".culao-chat-directory-panel")) {
      closeChatDirectory();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!els.chatMediaViewer?.classList.contains("hidden")) {
      closeChatMediaViewer();
      return;
    }
    if (!els.chatAdminModal?.classList.contains("hidden")) {
      closeChatAdminModal();
      return;
    }
    if (state.chatDirectoryOpen) closeChatDirectory();
  });
}

bindChatUI();


// =========================
// Date filter helpers
// =========================
function bindDateFilterControls(scope) {
  const prefix = scope === "admin" ? "admin" : "employee";
  const modeEl = els[`${prefix}DateMode`];
  const singleEl = els[`${prefix}SingleDate`];
  const fromEl = els[`${prefix}DateFrom`];
  const toEl = els[`${prefix}DateTo`];
  const clearEl = els[`${prefix}ClearDateFilter`];

  if (!modeEl) return;

  const currentFilter = state[`${prefix}DateFilter`];
  modeEl.value = currentFilter.mode || "today";
  if ((currentFilter.mode || "today") === "today" && singleEl && !currentFilter.single) {
    singleEl.value = todayInputValue();
  } else if ((currentFilter.mode || "today") === "yesterday" && singleEl && !currentFilter.single) {
    singleEl.value = yesterdayInputValue();
  } else if (singleEl) {
    singleEl.value = currentFilter.single || "";
  }
  if (fromEl) fromEl.value = currentFilter.from || "";
  if (toEl) toEl.value = currentFilter.to || "";

  const onChange = () => {
    const mode = modeEl.value;
    const autoRange = getDateRangeByMode(mode);

    if (mode === "today" && singleEl) {
      singleEl.value = todayInputValue();
    }

    if (mode === "yesterday" && singleEl) {
      singleEl.value = yesterdayInputValue();
    }

    if (["current_month", "previous_month"].includes(mode) && singleEl) {
      singleEl.value = "";
    }

    state[`${prefix}DateFilter`] = {
      mode,
      single: ["today", "yesterday"].includes(mode) ? autoRange.from : (singleEl?.value || ""),
      from: ["current_month", "previous_month"].includes(mode) ? autoRange.from : (fromEl?.value || ""),
      to: ["current_month", "previous_month"].includes(mode) ? autoRange.to : (toEl?.value || "")
    };

    refreshDateFilterVisibility(scope);

    if (scope === "admin") {
      renderAdminTasks();
      // Nếu ô tìm kiếm đang mở, cập nhật ngay gợi ý theo phạm vi thời gian mới.
      renderAdminWorkOrderSuggestions();
    }
    if (scope === "employee") {
      renderEmployeeTasks();
      renderEmployeeWorkOrderSuggestions();
    }
  };

  modeEl.addEventListener("change", () => {
    const mode = modeEl.value;

    if (mode === "today" && singleEl) {
      singleEl.value = todayInputValue();
    }

    if (mode === "yesterday" && singleEl) {
      singleEl.value = yesterdayInputValue();
    }

    if (["current_month", "previous_month"].includes(mode)) {
      if (singleEl) singleEl.value = "";
      if (fromEl) fromEl.value = "";
      if (toEl) toEl.value = "";
    }

    onChange();
  });

  [singleEl, fromEl, toEl].forEach((input) => input?.addEventListener("change", onChange));

  clearEl?.addEventListener("click", () => {
    modeEl.value = "all";
    if (singleEl) singleEl.value = "";
    if (fromEl) fromEl.value = "";
    if (toEl) toEl.value = "";
    onChange();
  });

  refreshDateFilterVisibility(scope);
}

function refreshDateFilterVisibility(scope) {
  const prefix = scope === "admin" ? "admin" : "employee";
  const filter = state[`${prefix}DateFilter`];
  const singleEl = els[`${prefix}SingleDate`];
  const fromEl = els[`${prefix}DateFrom`];
  const toEl = els[`${prefix}DateTo`];
  const clearEl = els[`${prefix}ClearDateFilter`];
  const summaryEl = els[`${prefix}DateSummary`];

  // Cả Admin và Nhân viên dùng cùng giao diện Bộ lọc:
  // - “Chọn 1 ngày”: chỉ hiện 1 ô lịch.
  // - “Khoảng ngày”: chỉ hiện 2 ô lịch.
  // - Các chế độ còn lại không hiện ô lịch phụ.
  const showSingleDate = filter.mode === "single";
  const showDateRange = filter.mode === "range";
  const sheet = singleEl?.closest?.(".mobile-filter-sheet") || fromEl?.closest?.(".mobile-filter-sheet");

  singleEl?.classList.toggle("hidden", !showSingleDate);
  singleEl?.classList.remove("mobile-auto-date-control");
  fromEl?.classList.toggle("hidden", !showDateRange);
  toEl?.classList.toggle("hidden", !showDateRange);

  sheet?.querySelector(".mobile-single-date-label")?.classList.toggle("hidden", !showSingleDate);
  sheet?.querySelector(".mobile-date-from-label")?.classList.toggle("hidden", !showDateRange);
  sheet?.querySelector(".mobile-date-to-label")?.classList.toggle("hidden", !showDateRange);

  clearEl?.classList.toggle("hidden", filter.mode === "all");

  if (summaryEl) summaryEl.textContent = getDateFilterSummary(filter);
}

function getDateFilterSummary(filter) {
  if (filter.mode === "today") return `Đang hiển thị công việc giao hôm nay (${formatDateOnly(todayInputValue())}).`;
  if (filter.mode === "yesterday") return `Đang hiển thị công việc giao hôm qua (${formatDateOnly(yesterdayInputValue())}).`;

  if (filter.mode === "current_month") {
    const range = getMonthDateRange(0);
    return `Đang hiển thị công việc trong tháng này (${formatDateOnly(range.from)} đến ${formatDateOnly(range.to)}).`;
  }

  if (filter.mode === "previous_month") {
    const range = getMonthDateRange(-1);
    return `Đang hiển thị công việc trong tháng trước (${formatDateOnly(range.from)} đến ${formatDateOnly(range.to)}).`;
  }

  if (filter.mode === "single") return filter.single
    ? `Đang hiển thị công việc giao ngày ${formatDateOnly(filter.single)}.`
    : "Chọn ngày để lọc công việc.";
  if (filter.mode === "range") {
    if (filter.from && filter.to) return `Đang hiển thị công việc từ ${formatDateOnly(filter.from)} đến ${formatDateOnly(filter.to)}.`;
    if (filter.from) return `Đang hiển thị công việc từ ${formatDateOnly(filter.from)} trở đi.`;
    if (filter.to) return `Đang hiển thị công việc đến ${formatDateOnly(filter.to)}.`;
    return "Chọn khoảng ngày để lọc công việc.";
  }
  return "Đang hiển thị tất cả ngày giao việc.";
}

function isTaskInDateFilter(task, filter) {
  const taskDate = getTaskDateValue(task);
  if (!taskDate) return filter.mode === "all";

  if (filter.mode === "all") return true;
  if (filter.mode === "today") return taskDate === todayInputValue();
  if (filter.mode === "yesterday") return taskDate === yesterdayInputValue();

  if (["current_month", "previous_month"].includes(filter.mode)) {
    const range = filter.mode === "current_month" ? getMonthDateRange(0) : getMonthDateRange(-1);
    return taskDate >= range.from && taskDate <= range.to;
  }

  if (filter.mode === "single") return filter.single ? taskDate === filter.single : true;

  if (filter.mode === "range") {
    const fromOk = filter.from ? taskDate >= filter.from : true;
    const toOk = filter.to ? taskDate <= filter.to : true;
    return fromOk && toOk;
  }

  return true;
}

bindDateFilterControls("admin");
bindDateFilterControls("employee");
bindAdminWorkOrderSearch();
bindEmployeeWorkOrderSearch();

// =========================
// Auth flow
// =========================
els.loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const button = $("#loginBtn");
  setButtonLoading(button, true, "Đang đăng nhập...");

  try {
    const email = $("#loginEmail").value.trim();
    const password = $("#loginPassword").value;

    await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    console.error("LOGIN ERROR:", error);

    let message = `Lỗi đăng nhập: ${error.code || error.message}`;

    if (error.code === "auth/invalid-credential") {
      message = "Sai email hoặc mật khẩu, hoặc tài khoản chưa được tạo trong Firebase Authentication.";
    }

    if (error.code === "auth/user-not-found") {
      message = "Email này chưa có trong Firebase Authentication > Users.";
    }

    if (error.code === "auth/wrong-password") {
      message = "Sai mật khẩu.";
    }

    if (error.code === "auth/operation-not-allowed") {
      message = "Bạn chưa bật Email/Password trong Firebase Authentication.";
    }

    if (error.code === "auth/unauthorized-domain") {
      message = "Domain GitHub Pages chưa được thêm vào Firebase Authorized domains.";
    }

    toast(message, "error");
  } finally {
    setButtonLoading(button, false);
  }
});

els.logoutBtn.addEventListener("click", async () => {
  try {
    await unregisterCurrentDevicePushToken();
  } finally {
    clearStartupProfile(auth.currentUser?.uid);
    await signOut(auth);
  }
});

function activateAuthenticatedDashboard(profile) {
  const nextRoute = isManagementProfile(profile) ? "management" : "employee";
  const routeChanged = activeDashboardRole !== nextRoute;
  if (activeDashboardRole && routeChanged) {
    cleanupSubscriptions();
    state.tasks = [];
    state.workOrders = [];
    state.employees = [];
    state.supervisors = [];
    state.staffAccounts = [];
  }
  state.profile = profile;
  showApp();
  if (routeChanged) {
    activeDashboardRole = nextRoute;
    if (nextRoute === "management") setupAdminDashboard();
    else setupEmployeeDashboard();
  } else if (nextRoute === "management") {
    applyManagementPermissionUI();
  } else {
    renderEmployeeEmploymentStatusBanner();
  }
}

onAuthStateChanged(auth, async (user) => {
  window.__CULAO_STARTUP__?.authResolved();
  const bootGeneration = ++authBootGeneration;
  const previousUid = state.user?.uid;
  cleanupSubscriptions();
  cleanupChatFeature();
  resetTaskReviewAlertSound();
  activeDashboardRole = "";

  state.user = user;
  state.profile = null;
  state.employees = [];
  state.supervisors = [];
  state.staffAccounts = [];
  state.employeeGroups = [];
  state.editingEmployeeUid = null;
  state.tasks = [];
  state.workOrders = [];
  state.workOrderById = new Map();
  state.workAssignmentHistory = [];
  state.workAssignmentHistoryExpanded = false;
  state.invalidTaskHistory = [];
  state.invalidTaskHistoryExpanded = false;
  state.adminTaskServerReady = false;
  state.adminWorkOrdersServerReady = false;
  state.adminTaskSnapshotReady = false;
  state.adminTaskDataReady = false;
  state.adminUsersSnapshotReady = false;
  state.adminEmployeeStatusGroups = null;
  state.adminHotelDailyBudgetsServerReady = false;
  state.employeeUnassignedTaskCountCache = new Map();
  state.employeeUnassignedTaskCountPendingKey = "";
  state.employeeUnassignedTaskCountRequestSerial += 1;
  state.employeeUnassignedTaskCountWarningShown = false;
  state.adminWorkOrderSearch = "";
  state.adminWorkOrderSuggestionIndex = -1;
  if (els.adminWorkOrderSearch) els.adminWorkOrderSearch.value = "";
  hideAdminWorkOrderSuggestions();
  state.timeExtensionReasons = [];
  state.workTemplates = [];
  state.hotelDailyReports = [];
  state.hotelDailyBudgets = [];
  state.hotelBudgetCleanupPendingDates = new Set();
  state.notifications = [];
  state.knownNotificationIds = new Set();
  state.notificationsReady = false;
  state.workOrderControlSettings = normalizeWorkOrderControlSettings({});
  state.workOrderControlSettingsReady = false;
  state.workSupervisionState = null;
  state.workSupervisionStates = [];
  state.workSupervisionProcessRequestedCycleIds = new Set();
  resetWorkSupervisionEmployeeNotificationState();
  renderWorkSupervisionCountdown();
  state.workOrderSettingsAuthorizationToken = "";
  state.workOrderSettingsAuthorizationExpiresAt = 0;
  try {
    state.pushToken = localStorage.getItem(PUSH_TOKEN_STORAGE_KEY) || "";
    state.pushTokenOwnerUid = localStorage.getItem(PUSH_TOKEN_OWNER_STORAGE_KEY) || "";
  } catch (_) {
    state.pushToken = "";
    state.pushTokenOwnerUid = "";
  }
  state.chatUsers = [];
  state.chatConversations = [];
  state.chatConversationMap = new Map();
  state.chatViewStates = new Map();
  state.chatDirectoryOpen = false;
  state.chatDirectoryFilter = "all";
  state.chatSearchText = "";
  state.chatAdminSearchText = "";
  state.chatMobileConversationId = "";
  state.chatMobilePartnerUid = "";
  state.chatMobileReviewMode = false;
  state.chatOpenDesktopIds = [];
  state.chatReadRequestsInFlight = new Set();
  state.chatConversationFallbackTimer = null;
  state.chatConversationListenerWarningShown = false;

  if (!user) {
    clearStartupProfile(previousUid);
    showLogin();
    renderNotifications();
    return;
  }

  showStartup("Đang khôi phục hồ sơ và dữ liệu...");
  const cachedProfile = readStartupProfile(user.uid);
  try {
    const profileRef = doc(db, "users", user.uid);
    // Đưa yêu cầu xác minh hồ sơ vào hàng đợi trước các listener dữ liệu lớn.
    const profileRequest = cachedProfile ? getDocFromServer(profileRef) : getDoc(profileRef);
    if (cachedProfile) {
      // Hồ sơ đã xác minh ở lần trước cho phép mở dashboard ngay. Firestore Rules
      // vẫn quyết định mọi quyền đọc/ghi; hồ sơ mới trên máy chủ sẽ thay thế cache.
      activateAuthenticatedDashboard(cachedProfile);
      if (state.pendingPushTaskId) queuePushTaskOpen(state.pendingPushTaskId);
    }

    const profileSnap = await withStartupDeadline(profileRequest);
    if (bootGeneration !== authBootGeneration || state.user?.uid !== user.uid) return;

    if (!profileSnap.exists()) {
      clearStartupProfile(user.uid);
      toast("Tài khoản này chưa có hồ sơ trong collection users. Hãy tạo users/{uid} trước.", "error");
      await signOut(auth);
      return;
    }

    const profile = profileSnap.data();
    saveStartupProfile(user.uid, profile);
    activateAuthenticatedDashboard(profile);
    // Dashboard và dữ liệu công việc phải được đăng ký trước các luồng phụ
    // (Thông báo, Chat, FCM) để truy vấn lớn của luồng phụ không tranh lượt tải
    // với màn hình chính ngay khi người dùng vừa vào ứng dụng.
    if (!cachedProfile && state.pendingPushTaskId) queuePushTaskOpen(state.pendingPushTaskId);

    // Luồng phụ không cạnh tranh với snapshot màn hình chính ngay lúc mở app.
    // Nếu mạng chậm, vẫn khởi động chúng sau thời hạn để không mất thông báo.
    scheduleStartupExtras(user.uid, isManagementProfile() ? 12000 : 0);
  } catch (error) {
    if (bootGeneration !== authBootGeneration) return;
    console.error(error);
    if (String(error?.code || "").includes("permission-denied")) {
      clearStartupProfile(user.uid);
      toast("Không còn quyền truy cập hồ sơ người dùng.", "error");
      await signOut(auth);
      return;
    }
    if (cachedProfile) {
      toast("Chưa xác minh được hồ sơ mới do kết nối chậm. Đang dùng phiên đã lưu.", "warning");
      scheduleStartupExtras(user.uid, isManagementProfile() ? 12000 : 0);
    } else {
      showStartup("Không tải được hồ sơ. Kiểm tra kết nối rồi chọn Thử tải lại; phiên đăng nhập vẫn được giữ.", true);
    }
  }
}, (error) => {
  console.error("Không khôi phục được phiên đăng nhập:", error);
  showStartup("Không khôi phục được phiên đăng nhập. Kiểm tra kết nối rồi chọn Thử tải lại.", true);
  window.__CULAO_STARTUP__?.authResolved();
});

function showStartup(message, canRetry = false) {
  els.startupView?.classList.remove("hidden");
  els.loginView.classList.add("hidden");
  els.appView.classList.add("hidden");
  if (els.startupStatus) els.startupStatus.textContent = message;
  els.startupRetry?.classList.toggle("hidden", !canRetry);
}

function showLogin() {
  window.__CULAO_STARTUP__?.complete();
  stopImageGalleryListener();
  els.taskModal?.classList.add("hidden");
  els.scheduledWorkOrderListModal?.classList.add("hidden");
  els.scheduledWorkOrderDeleteModal?.classList.add("hidden");
  state.deletingScheduledWorkOrderId = "";
  document.body.classList.remove("scheduled-delete-dialog-open");
  document.body.classList.remove("schedule-page-open");
  els.startupView?.classList.add("hidden");
  els.loginView.classList.remove("hidden");
  els.appView.classList.add("hidden");
  els.adminView.classList.add("hidden");
  els.workTemplateView?.classList.add("hidden");
  els.employeeManagerView?.classList.add("hidden");
  els.photoReportView?.classList.add("hidden");
  els.imageGalleryView?.classList.add("hidden");
  els.employeeView.classList.add("hidden");
  els.notificationPanel?.classList.add("hidden");
  closeChatDirectory();
  closeChatAdminModal();
}

function showApp() {
  window.__CULAO_STARTUP__?.complete();
  els.startupView?.classList.add("hidden");
  els.loginView.classList.add("hidden");
  els.appView.classList.remove("hidden");

  const roleText = getRoleDisplayName(state.profile.role);

  els.currentUserText.textContent = `${state.profile.name || state.user.email} • ${roleText}`;
  updateNotificationPermissionButton();
  updateTaskReviewAlertControls();
  scheduleTaskReviewAlertAutoEnable();
}

function cleanupSubscriptions() {
  dashboardSyncRecovery?.stop();
  dashboardSyncRecovery = null;
  document.getElementById("dashboardSyncNotice")?.classList.add("hidden");
  state.unsubs.forEach((unsubscribe) => unsubscribe());
  state.unsubs = [];
  if (startupExtrasTimer) window.clearTimeout(startupExtrasTimer);
  startupExtrasTimer = 0;
  startupExtrasUid = "";
  if (adminSupplementaryTimer) window.clearTimeout(adminSupplementaryTimer);
  adminSupplementaryTimer = 0;
  adminSupplementaryStarted = false;
  if (adminTasksRenderFrame) {
    window.cancelAnimationFrame(adminTasksRenderFrame);
    adminTasksRenderFrame = 0;
  }
}

function beginDashboardSync(required) {
  dashboardSyncRecovery?.stop();
  dashboardSyncRecovery = createSyncRecovery({
    required,
    online: () => navigator.onLine !== false,
    reconnect: reconnectFirestore,
    notify(status) {
      const notice = document.getElementById("dashboardSyncNotice");
      const message = document.getElementById("dashboardSyncMessage");
      if (!notice || !message) return;
      notice.classList.toggle("hidden", status === "ready");
      message.textContent = status === "offline"
        ? "Đang mất kết nối. Dữ liệu đã lưu vẫn có thể xem; ứng dụng sẽ đồng bộ khi có mạng."
        : status === "reconnecting"
          ? "Kết nối chậm. Ứng dụng đang tự kết nối lại…"
          : "Chưa nhận được dữ liệu mới. Bạn có thể thử kết nối lại ngay tại đây.";
    }
  });
}

function reconnectFirestore() {
  if (firestoreReconnectPromise) return firestoreReconnectPromise;
  firestoreReconnectPromise = withStartupDeadline(
    disableNetwork(db).then(() => enableNetwork(db)), 6000
  ).finally(() => { firestoreReconnectPromise = null; });
  return firestoreReconnectPromise;
}

document.getElementById("retryDashboardSyncBtn")?.addEventListener("click", () => {
  void dashboardSyncRecovery?.retry();
});
window.addEventListener("online", () => dashboardSyncRecovery?.resume());
window.addEventListener("pageshow", (event) => {
  if (event.persisted) dashboardSyncRecovery?.resume();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) dashboardHiddenAt = Date.now();
  else if (dashboardHiddenAt && Date.now() - dashboardHiddenAt >= 15000) {
    dashboardHiddenAt = 0;
    dashboardSyncRecovery?.resume();
  }
});

function startStartupExtras(uid) {
  if (!uid || state.user?.uid !== uid || startupExtrasUid !== uid) return;
  startupExtrasUid = "";
  if (startupExtrasTimer) window.clearTimeout(startupExtrasTimer);
  startupExtrasTimer = 0;
  setupNotificationListener();
  void setupChatFeature();
  void syncPushSubscriptionIfAllowed();
}

function scheduleStartupExtras(uid, delayMs) {
  startupExtrasUid = uid;
  startupExtrasTimer = window.setTimeout(() => startStartupExtras(uid), delayMs);
}

// =========================
// Giao diện phân quyền Giám sát
// =========================
function permissionChecklistHtml(permissions = {}) {
  const normalized = normalizeSupervisorPermissions(permissions);

  return SUPERVISOR_PERMISSION_DEFINITIONS.map((permission) => `
    <label class="supervisor-permission-option ${permission.primary ? "is-primary" : ""}">
      <input type="checkbox" data-supervisor-permission-key="${escapeHtml(permission.key)}" ${normalized[permission.key] ? "checked" : ""} />
      <span class="supervisor-permission-copy">
        ${permission.primary ? '<span class="supervisor-permission-primary-tag">Quyền chính</span>' : ""}
        <strong>${escapeHtml(permission.label)}</strong>
        <span>${escapeHtml(permission.description)}</span>
      </span>
    </label>
  `).join("");
}

function renderSupervisorPermissionChecklist(container, permissions = {}) {
  if (!container) return;
  container.innerHTML = permissionChecklistHtml(permissions);
}

function readSupervisorPermissionChecklist(container) {
  const permissions = normalizeSupervisorPermissions({});
  if (!container) return permissions;

  container.querySelectorAll("[data-supervisor-permission-key]").forEach((checkbox) => {
    const key = checkbox.dataset.supervisorPermissionKey;
    if (SUPERVISOR_PERMISSION_KEYS.includes(key)) permissions[key] = checkbox.checked === true;
  });

  return permissions;
}

function setSupervisorPermissionChecklist(container, checked) {
  container?.querySelectorAll("[data-supervisor-permission-key]").forEach((checkbox) => {
    checkbox.checked = Boolean(checked);
  });
}

function updateCreateAccountRoleUI() {
  if (!els.staffAccountRole) return;

  const canCreateSupervisor = isAdminProfile();
  const supervisorOption = els.staffAccountRole.querySelector('option[value="supervisor"]');

  if (supervisorOption) supervisorOption.hidden = !canCreateSupervisor;
  if (!canCreateSupervisor && els.staffAccountRole.value === "supervisor") {
    els.staffAccountRole.value = "employee";
  }

  const isSupervisorAccount = canCreateSupervisor && els.staffAccountRole.value === "supervisor";
  els.createSupervisorPermissions?.classList.toggle("hidden", !isSupervisorAccount);
  els.employeeGroupField?.classList.toggle("hidden", isSupervisorAccount);
  els.openEmployeeGroupManagerBtn?.classList.toggle("hidden", !isAdminProfile());

  const createButton = $("#createEmployeeBtn");
  if (createButton && !createButton.disabled) {
    createButton.textContent = isSupervisorAccount ? "Tạo Giám sát" : "Tạo Nhân viên";
  }
}

function applyManagementPermissionUI() {
  if (!isManagementProfile()) return;

  const isAdmin = isAdminProfile();
  const canCreate = hasPermission("createWorkOrder");
  const canAccessTemplates = hasPermission("accessWorkTemplates");
  const canAccessEmployees = hasPermission("accessEmployeeManager");
  const canExport = hasPermission("exportData");
  const canImport = hasPermission("importData");

  if (els.managementDashboardEyebrow) {
    els.managementDashboardEyebrow.textContent = isAdmin ? "Admin Dashboard" : "Giám sát Dashboard";
  }
  document.querySelectorAll(".management-section-eyebrow").forEach((element) => {
    element.textContent = isAdmin ? "Admin Dashboard" : "Giám sát Dashboard";
  });

  if (els.supervisorPermissionBanner) {
    if (isSupervisorProfile()) {
      const permissions = normalizeSupervisorPermissions(state.profile?.permissions);
      const grantedLabels = SUPERVISOR_PERMISSION_DEFINITIONS
        .filter((item) => permissions[item.key])
        .map((item) => item.label);

      els.supervisorPermissionBanner.innerHTML = `
        <strong>Tài khoản Giám sát • ${grantedLabels.length}/${SUPERVISOR_PERMISSION_KEYS.length} quyền đang bật</strong>
        <span>${grantedLabels.length ? escapeHtml(grantedLabels.join(" • ")) : "Admin chưa cấp quyền thao tác. Bạn vẫn được xem toàn bộ Phiếu công việc và kết quả báo cáo."}</span>
      `;
      els.supervisorPermissionBanner.classList.remove("hidden");
    } else {
      els.supervisorPermissionBanner.classList.add("hidden");
      els.supervisorPermissionBanner.innerHTML = "";
    }
  }

  els.openTaskModalBtn?.classList.toggle("hidden", !canCreate);
  els.floatingCreateTaskBtn?.classList.toggle("hidden", !canCreate);
  els.openWorkTemplatePageBtn?.classList.toggle("hidden", !canAccessTemplates);
  els.openEmployeeManagerPageBtn?.classList.toggle("hidden", !canAccessEmployees);
  els.exportDataBtn?.classList.toggle("hidden", !canExport);
  els.importDataBtn?.classList.toggle("hidden", !canImport);
  els.openGoogleCalendarImportBtn?.classList.toggle("hidden", !isAdmin);
  els.openGoogleCalendarImportMobileBtn?.classList.toggle("hidden", !isAdmin);
  els.openScheduledWorkOrderBtn?.classList.toggle("hidden", !isAdmin);
  els.openImageGalleryBtn?.classList.toggle("hidden", !isAdmin);
  els.openEmployeeStatusHistoryBtn?.classList.toggle("hidden", !isAdmin);
  if (!isAdmin) closeEmployeeStatusHistoryModal();
  if (!isAdmin && els.imageGalleryView && !els.imageGalleryView.classList.contains("hidden")) {
    stopImageGalleryListener();
    els.imageGalleryView.classList.add("hidden");
    els.adminView?.classList.remove("hidden");
    state.imageGallerySelectedKeys.clear();
  }

  const deletionLocked = isWorkOrderDeletionLocked();
  els.deleteAllWorkOrdersBtn?.classList.toggle(
    "hidden",
    !hasPermission("deleteAllWorkOrders") || deletionLocked
  );
  els.openWorkOrderSettingsBtn?.classList.toggle("hidden", !isAdmin);
  updateMobileTaskPanelMenuAvailability();
  els.openWorkTemplateModalBtn?.classList.toggle("hidden", !hasPermission("manageWorkTemplates"));

  const backupActions = els.exportDataBtn?.closest(".backup-actions");
  backupActions?.classList.toggle("hidden", !canExport && !canImport);

  if (els.mobileDataMenuBtn) {
    els.mobileDataMenuBtn.textContent = canExport && canImport
      ? "Xuất / Nhập dữ liệu"
      : canExport
        ? "Xuất dữ liệu"
        : "Nhập dữ liệu";
  }
  els.mobileDataMenu?.classList.toggle("has-single-action", canExport !== canImport);

  const visibleSecondaryActions = [canAccessTemplates, canAccessEmployees].filter(Boolean).length;
  document.querySelector(".management-dashboard-actions")?.classList.toggle(
    "has-single-secondary-action",
    visibleSecondaryActions === 1
  );

  if (!canExport && !canImport) setMobileDataMenuOpen(false);

  const canManageEmployeeAccounts = isAdmin || hasPermission("manageEmployeeAccounts");
  els.createStaffAccountPanel?.classList.toggle("hidden", !canManageEmployeeAccounts);

  // Nếu Admin vừa thu hồi quyền trong lúc Giám sát đang mở một trang/modal,
  // đóng ngay khu vực đó để quyền mới có hiệu lực realtime, không cần đăng xuất lại.
  if (!canAccessTemplates && els.workTemplateView && !els.workTemplateView.classList.contains("hidden")) {
    els.workTemplateView.classList.add("hidden");
    els.workTemplateModal?.classList.add("hidden");
    els.adminView?.classList.remove("hidden");
  }

  if (!canAccessEmployees && els.employeeManagerView && !els.employeeManagerView.classList.contains("hidden")) {
    els.employeeManagerView.classList.add("hidden");
    els.adminView?.classList.remove("hidden");
  }

  if (!isAdmin && document.body.classList.contains("schedule-page-open")) {
    closeTaskModal();
  }

  if (!canCreate && els.taskModal && !els.taskModal.classList.contains("hidden")) {
    els.taskModal.classList.add("hidden");
    state.editingWorkOrderId = null;
  }

  if (!isAdmin) closeSupervisorPermissionModal();

  updateCreateAccountRoleUI();
  renderEmployees();
  renderWorkTemplateList();
  scheduleAdminTasksRender();
  refreshPhotoReportPageIfOpen();
  renderImageGalleryIfOpen();
}

function closeSupervisorPermissionModal() {
  state.editingSupervisorUid = null;
  els.supervisorPermissionModal?.classList.add("hidden");
}

function openSupervisorPermissionModal(supervisorUid) {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được thay đổi quyền của tài khoản Giám sát.", "error");
    return;
  }

  const supervisor = state.supervisors.find((item) => item.uid === supervisorUid);
  if (!supervisor) {
    toast("Không tìm thấy tài khoản Giám sát cần phân quyền.", "error");
    return;
  }

  state.editingSupervisorUid = supervisorUid;
  if (els.supervisorPermissionModalAccount) {
    els.supervisorPermissionModalAccount.textContent = `${supervisor.name || "Giám sát"} • ${supervisor.email || ""}`;
  }
  renderSupervisorPermissionChecklist(els.editSupervisorPermissionList, supervisor.permissions);
  els.supervisorPermissionModal?.classList.remove("hidden");
}

function bindSupervisorPermissionUI() {
  renderSupervisorPermissionChecklist(els.createSupervisorPermissionList, {});
  updateCreateAccountRoleUI();

  els.staffAccountRole?.addEventListener("change", updateCreateAccountRoleUI);
  els.selectAllCreateSupervisorPermissions?.addEventListener("click", () => setSupervisorPermissionChecklist(els.createSupervisorPermissionList, true));
  els.clearCreateSupervisorPermissions?.addEventListener("click", () => setSupervisorPermissionChecklist(els.createSupervisorPermissionList, false));
  els.selectAllEditSupervisorPermissions?.addEventListener("click", () => setSupervisorPermissionChecklist(els.editSupervisorPermissionList, true));
  els.clearEditSupervisorPermissions?.addEventListener("click", () => setSupervisorPermissionChecklist(els.editSupervisorPermissionList, false));

  document.querySelectorAll("[data-close-supervisor-permission-modal]").forEach((button) => {
    button.addEventListener("click", closeSupervisorPermissionModal);
  });

  els.saveSupervisorPermissionsBtn?.addEventListener("click", async () => {
    if (!isAdminProfile() || !state.editingSupervisorUid) return;

    const supervisor = state.supervisors.find((item) => item.uid === state.editingSupervisorUid);
    if (!supervisor) {
      toast("Không tìm thấy tài khoản Giám sát cần cập nhật.", "error");
      return;
    }

    const permissions = readSupervisorPermissionChecklist(els.editSupervisorPermissionList);
    setButtonLoading(els.saveSupervisorPermissionsBtn, true, "Đang lưu...");

    try {
      await updateDoc(doc(db, "users", supervisor.uid), {
        permissions,
        permissionsUpdatedAt: serverTimestamp(),
        permissionsUpdatedByUid: state.user.uid,
        permissionsUpdatedByName: state.profile?.name || state.user?.email || "Admin"
      });
      closeSupervisorPermissionModal();
      toast(`Đã cập nhật phân quyền cho ${supervisor.name || supervisor.email}.`, "success");
    } catch (error) {
      console.error(error);
      toast(error.message || "Không lưu được phân quyền Giám sát.", "error");
    } finally {
      setButtonLoading(els.saveSupervisorPermissionsBtn, false);
    }
  });
}

bindSupervisorPermissionUI();

// =========================
// Admin / Giám sát dashboard
// =========================

function scheduleAdminTasksRender() {
  if (adminTasksRenderFrame) return;
  adminTasksRenderFrame = window.requestAnimationFrame(() => {
    adminTasksRenderFrame = 0;
    if (isManagementProfile()) renderAdminTasks();
  });
}

function setAdminTasksSyncStatus(message) {
  if (!els.adminTasksSyncStatus) return;
  els.adminTasksSyncStatus.textContent = message;
  els.adminTasksSyncStatus.classList.toggle("hidden", !message);
}

function setupAdminDashboard() {
  const bootUid = state.user?.uid;
  const bootGeneration = authBootGeneration;
  beginDashboardSync(["tasks", "users"]);
  els.adminView.classList.remove("hidden");
  els.workTemplateView?.classList.add("hidden");
  els.employeeManagerView?.classList.add("hidden");
  els.photoReportView?.classList.add("hidden");
  els.imageGalleryView?.classList.add("hidden");
  els.employeeView.classList.add("hidden");
  setAdminTasksSyncStatus("Đang đồng bộ công việc từ Firebase...");
  applyManagementPermissionUI();

  const unsubUsers = onSnapshot(
    collection(db, "users"),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (state.user?.uid !== bootUid || bootGeneration !== authBootGeneration) return;
      dashboardSyncRecovery?.received("users", snapshot.metadata);
      state.adminUsersSnapshotReady = snapshot.docs.length > 0 || !snapshot.metadata.fromCache;
      const users = snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }));

      const currentProfile = users.find((item) => item.uid === state.user?.uid || item.id === state.user?.uid);
      if (currentProfile && isManagementProfile(currentProfile)) {
        state.profile = currentProfile;
        if (!snapshot.metadata.fromCache) saveStartupProfile(bootUid, currentProfile);
        showApp();
      }

      state.employees = users
        .filter((user) => user.role === "employee")
        .sort((a, b) => (a.name || "").localeCompare(b.name || "", "vi"));

      state.supervisors = users
        .filter((user) => user.role === "supervisor")
        .sort((a, b) => (a.name || "").localeCompare(b.name || "", "vi"));

      state.staffAccounts = [...state.employees, ...state.supervisors]
        .sort((a, b) => {
          const roleDifference = (a.role === "supervisor" ? 1 : 0) - (b.role === "supervisor" ? 1 : 0);
          return roleDifference || (a.name || "").localeCompare(b.name || "", "vi");
        });

      applyManagementPermissionUI();
      renderEmployeeSelects();
      renderEmployeeGroupList();
      // Trạng thái Đang Off chỉ phụ thuộc users; không đợi truy vấn toàn bộ tasks.
      scheduleAdminTasksRender();
      if (els.employeeStatusHistoryModal && !els.employeeStatusHistoryModal.classList.contains("hidden")) {
        renderEmployeeStatusHistory();
      }
    },
    handleSnapshotError
  );

  const unsubEmployeeGroups = onSnapshot(
    query(collection(db, "employeeGroups"), orderBy("name", "asc")),
    (snapshot) => {
      state.employeeGroups = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      refreshEmployeeGroupControls();
      renderEmployees();
    },
    handleSnapshotError
  );

  const tasksQuery = query(collection(db, "tasks"), orderBy("createdAt", "desc"));

  state.adminTaskSnapshotReady = false;
  state.adminTaskDataReady = false;
  state.adminTaskServerReady = false;
  state.adminWorkOrdersServerReady = false;
  state.adminHotelDailyBudgetsServerReady = false;
  state.adminAutoScrollSubmittedTaskId = "";
  if (state.adminAutoScrollSubmittedTaskTimer) {
    window.clearTimeout(state.adminAutoScrollSubmittedTaskTimer);
    state.adminAutoScrollSubmittedTaskTimer = null;
  }

  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const unsubTasks = subscribeProgressively({
    listen: onSnapshot,
    primaryQueries: [
      query(collection(db, "tasks"), where("status", "in", ["draft", "waiting_assignee", "doing", "lunch_break", "hotel", "redo", "overdue", "submitted"])),
      query(collection(db, "tasks"), where("taskDate", "==", todayInputValue())),
      query(collection(db, "tasks"), where("createdAt", ">=", Timestamp.fromDate(dayStart)))
    ],
    fullQuery: tasksQuery,
    next: async (snapshot) => {
      if (state.user?.uid !== bootUid || bootGeneration !== authBootGeneration) return;
      state.adminTaskDataReady = snapshot.metadata.startupReady ?? (snapshot.docs.length > 0 || !snapshot.metadata.fromCache);
      dashboardSyncRecovery?.received("tasks", snapshot.metadata);
      const wasServerReady = state.adminTaskServerReady;
      if (!snapshot.metadata.fromCache) {
        if (!snapshot.metadata.partial) state.adminTaskServerReady = true;
        setAdminTasksSyncStatus(snapshot.metadata.partial ? "Đã tải công việc hiện tại; đang nạp lịch sử ở nền…" : "");
      } else if (snapshot.docs.length) {
        setAdminTasksSyncStatus("Đang hiển thị dữ liệu lưu tạm; chờ đồng bộ Firebase...");
      }
      const previousStatusById = new Map(
        state.tasks.map((task) => [task.id, task.status])
      );
      const nextTasks = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      const newlySubmittedTasks = wasServerReady && isAdminProfile()
        ? snapshot.docChanges()
          .filter((change) => ["added", "modified"].includes(change.type))
          .map((change) => ({ id: change.doc.id, ...change.doc.data() }))
          .filter((task) => (
            task.status === "submitted"
            && previousStatusById.get(task.id) !== "submitted"
          ))
        : [];

      state.tasks = nextTasks;
      scheduleAdminTasksRender();
      syncScheduledWorkOrderAssigneeBadges();
      if (!snapshot.metadata.fromCache) {
        startStartupExtras(bootUid);
        startAdminSupplementaryListeners();
      }
      renderImageGalleryIfOpen();
      syncTaskReviewAlertSound();
      // Không chạy các callable backfill lịch sử ở mỗi lần đăng nhập/snapshot:
      // chúng quét và ghi lại dữ liệu cũ, cạnh tranh với việc tải Phiếu hiện tại.

      if (!state.adminTaskSnapshotReady) {
        // Không tự cuộn khi Admin vừa đăng nhập và snapshot đầu tiên chứa các
        // công việc đã chờ duyệt từ trước. Chỉ phản ứng với lần chuyển trạng thái mới.
        state.adminTaskSnapshotReady = true;
      } else if (newlySubmittedTasks.length) {
        scheduleAdminAutoScrollToSubmittedTask(newlySubmittedTasks);
      }

      cleanupKnownOrphanHotelDailyBudgets();

      // Chỉ tài khoản Admin tự đồng bộ trạng thái quá hạn vào database.
      // Giám sát vẫn nhìn thấy trạng thái tính toán realtime nhưng không tự ghi dữ liệu nếu không phải Admin.
      if (isAdminProfile() && !snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
        await repairApprovedTasksByAdmin();
        await syncOverdueTasksByAdmin();
      }
    },
    error: (error) => {
      setAdminTasksSyncStatus("Chưa đồng bộ được công việc. Ứng dụng sẽ thử kết nối lại.");
      handleSnapshotError(error);
    }
  });

  // Theo dõi riêng collection workOrders để những phiếu nháp CHƯA có công việc nào
  // (0 dòng) vẫn hiển thị được trên danh sách (nếu chỉ dựa vào tasks sẽ không thấy được).
  const workOrdersQuery = query(collection(db, "workOrders"), orderBy("createdAt", "desc"));

  const unsubWorkOrders = subscribeProgressively({
    listen: onSnapshot,
    primaryQueries: [query(workOrdersQuery, limit(100)), query(collection(db, "workOrders"), where("status", "==", "draft"))],
    fullQuery: workOrdersQuery,
    next: (snapshot) => {
      if (state.user?.uid !== bootUid || bootGeneration !== authBootGeneration) return;
      if (!snapshot.metadata.fromCache && !snapshot.metadata.partial) state.adminWorkOrdersServerReady = true;
      state.workOrders = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      state.workOrderById = new Map(state.workOrders.map((workOrder) => [workOrder.id, workOrder]));
      scheduleAdminTasksRender();
      syncScheduledWorkOrderAssigneeBadges();
      renderWorkSupervisionCountdown();
      syncTaskReviewAlertSound();
    },
    error: handleSnapshotError
  });

  function startAdminSupplementaryListeners() {
    if (adminSupplementaryStarted || state.user?.uid !== bootUid || bootGeneration !== authBootGeneration) return;
    if (!state.adminTaskDataReady) {
      adminSupplementaryTimer = window.setTimeout(startAdminSupplementaryListeners, 12000);
      return;
    }
    adminSupplementaryStarted = true;
    if (adminSupplementaryTimer) window.clearTimeout(adminSupplementaryTimer);
    adminSupplementaryTimer = 0;

  // Các dữ liệu lịch sử/mẫu/báo cáo được nạp sau snapshot công việc chính.
  // Không tranh lượt tải với dữ liệu chính khi kết nối đang cần phục hồi.
  // Lịch sử mỗi lần Phiếu Chưa giao việc được giao thành công.
  // Dùng collection riêng để lịch sử vẫn còn ngay cả khi Phiếu gốc thay đổi trạng thái.
  const assignmentHistoryQuery = query(
    collection(db, "workAssignmentHistory"),
    orderBy("assignedAt", "desc")
  );

  const unsubWorkAssignmentHistory = onSnapshot(
    assignmentHistoryQuery,
    (snapshot) => {
      state.workAssignmentHistory = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      scheduleAdminTasksRender();
      syncScheduledWorkOrderAssigneeBadges();
    },
    (error) => {
      console.error(error);
      toast("Không đọc được Lịch sử giao việc. Hãy deploy Firestore Rules mới nhất.", "error");
    }
  );

  // Lịch sử công việc không hợp lệ: các công việc hoàn thành nhanh hơn từ 15% trở lên.
  // Collection riêng giúp lịch sử vẫn còn ngay cả khi Phiếu/công việc gốc bị xóa sau này.
  const invalidTaskHistoryQuery = query(
    collection(db, "invalidTaskHistory"),
    orderBy("completedAt", "desc")
  );

  const unsubInvalidTaskHistory = onSnapshot(
    invalidTaskHistoryQuery,
    (snapshot) => {
      state.invalidTaskHistory = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      scheduleAdminTasksRender();
    },
    (error) => {
      console.error(error);
      toast("Không đọc được Lịch sử công việc không hợp lệ. Hãy deploy Firestore Rules mới nhất.", "error");
    }
  );

  const templatesQuery = query(collection(db, "workTemplates"), orderBy("createdAt", "desc"));

  const unsubWorkTemplates = onSnapshot(
    templatesQuery,
    (snapshot) => {
      state.workTemplates = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      renderWorkTemplateList();
      renderWorkTemplateOptions();
    },
    (error) => {
      console.error(error);
      toast("Không đọc được Danh sách công việc. Cần cập nhật Firestore Rules cho collection workTemplates.", "error");
    }
  );

  const reasonsQuery = query(collection(db, "timeExtensionReasons"), orderBy("createdAt", "asc"));

  const unsubTimeExtensionReasons = onSnapshot(
    reasonsQuery,
    (snapshot) => {
      state.timeExtensionReasons = snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }))
        .filter((reason) => reason.active !== false);
      renderExtendReasonOptions();
    },
    (error) => {
      console.error(error);
      toast("Không đọc được danh sách mục đích thêm giờ. Kiểm tra Firestore Rules timeExtensionReasons.", "error");
    }
  );

  const unsubHotelDailyReports = onSnapshot(
    collection(db, "hotelDailyReports"),
    (snapshot) => {
      state.hotelDailyReports = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      scheduleAdminTasksRender();
    },
    (error) => {
      console.error(error);
      toast("Không đọc được báo cáo Hotel hằng ngày. Cần cập nhật Firestore Rules hotelDailyReports.", "error");
    }
  );

    state.unsubs.push(
      unsubWorkAssignmentHistory,
      unsubInvalidTaskHistory,
      unsubWorkTemplates,
      unsubTimeExtensionReasons,
      unsubHotelDailyReports
    );
  }

  // Hạn mức Hotel ảnh hưởng trực tiếp việc tạo/sửa Phiếu nên không trì hoãn.
  const unsubHotelDailyBudgets = onSnapshot(
    collection(db, "hotelDailyBudgets"),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (!snapshot.metadata.fromCache) state.adminHotelDailyBudgetsServerReady = true;
      state.hotelDailyBudgets = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      syncAllHotelTaskRows();
      scheduleAdminTasksRender();
      cleanupKnownOrphanHotelDailyBudgets();
    },
    (error) => {
      console.error(error);
      toast("Không đọc được hạn mức Hotel hằng ngày. Hãy deploy Firestore Rules mới nhất.", "error");
    }
  );

  const workOrderSettingsRef = doc(db, "appSettings", WORK_ORDER_CONTROL_SETTINGS_DOC_ID);
  const unsubWorkOrderControlSettings = onSnapshot(
    workOrderSettingsRef,
    (snapshot) => {
      state.workOrderControlSettings = normalizeWorkOrderControlSettings(
        snapshot.exists() ? snapshot.data() : {}
      );
      state.workOrderControlSettingsReady = true;
      applyManagementPermissionUI();
      scheduleAdminTasksRender();
      updateExtendTimeLimitUI();
      if (!els.scheduledWorkOrderListModal?.classList.contains("hidden")) renderScheduledWorkOrderList();
    },
    (error) => {
      console.error(error);
      state.workOrderControlSettingsReady = false;
      if (!els.scheduledWorkOrderListModal?.classList.contains("hidden")) renderScheduledWorkOrderList();
      toast("Không đọc được Cài đặt Phiếu công việc. Hãy deploy Firestore Rules mới nhất.", "error");
    }
  );

  const unsubWorkSupervision = setupWorkSupervisionListener();

  state.unsubs.push(
    unsubUsers,
    unsubEmployeeGroups,
    unsubTasks,
    unsubWorkOrders,
    unsubHotelDailyBudgets,
    unsubWorkOrderControlSettings,
    unsubWorkSupervision
  );
  if (!adminSupplementaryStarted) {
    adminSupplementaryTimer = window.setTimeout(startAdminSupplementaryListeners, 12000);
  }
}

function handleSnapshotError(error) {
  console.error(error);
  toast("Không đọc được dữ liệu realtime. Kiểm tra Firestore Rules hoặc index.", "error");
}


const EMPLOYMENT_STATUS_WORKING = "working";
const EMPLOYMENT_STATUS_OFF = "off";

function normalizeEmploymentStatus(account) {
  return account?.employmentStatus === EMPLOYMENT_STATUS_OFF
    ? EMPLOYMENT_STATUS_OFF
    : EMPLOYMENT_STATUS_WORKING;
}

function isEmployeeWorking(employee) {
  return normalizeEmploymentStatus(employee) === EMPLOYMENT_STATUS_WORKING;
}

function getAssignableEmployees() {
  return state.employees.filter(isEmployeeWorking);
}

function getEmploymentStatusLabel(account) {
  return normalizeEmploymentStatus(account) === EMPLOYMENT_STATUS_OFF ? "Đang Off" : "Đang làm";
}

function ensureEmploymentStatusModal() {
  let modal = document.getElementById("employeeEmploymentStatusModal");
  if (modal) return modal;

  modal = document.createElement("div");
  modal.id = "employeeEmploymentStatusModal";
  modal.className = "employment-status-modal hidden";
  modal.setAttribute("aria-hidden", "true");
  modal.innerHTML = `
    <div class="employment-status-backdrop" data-action="close-employment-status"></div>
    <section class="employment-status-dialog" role="dialog" aria-modal="true" aria-labelledby="employmentStatusTitle">
      <button class="employment-status-close" type="button" data-action="close-employment-status" aria-label="Đóng">×</button>
      <p class="eyebrow">TRẠNG THÁI NHÂN VIÊN</p>
      <h3 id="employmentStatusTitle">Cập nhật trạng thái</h3>
      <p id="employmentStatusEmployeeInfo" class="muted"></p>
      <div class="employment-status-options">
        <label class="employment-status-option is-working">
          <input type="radio" name="employeeEmploymentStatus" value="working" />
          <span><strong>Đang làm</strong><small>Có thể nhận công việc mới bình thường.</small></span>
        </label>
        <label class="employment-status-option is-off">
          <input type="radio" name="employeeEmploymentStatus" value="off" />
          <span><strong>Đang Off</strong><small>Không xuất hiện trong các danh sách giao hoặc đổi người.</small></span>
        </label>
      </div>
      <label class="employment-status-note-field">
        Ghi chú <span>(không bắt buộc)</span>
        <textarea id="employmentStatusNote" rows="3" placeholder="Ví dụ: Xin nghỉ việc gia đình"></textarea>
      </label>
      <div class="employment-status-actions">
        <button class="btn ghost" type="button" data-action="close-employment-status">Hủy</button>
        <button id="saveEmploymentStatusBtn" class="btn primary" type="button">Lưu trạng thái</button>
      </div>
    </section>
  `;
  document.body.appendChild(modal);

  modal.addEventListener("click", (event) => {
    if (event.target.closest('[data-action="close-employment-status"]')) {
      closeEmploymentStatusModal();
    }
  });
  modal.querySelector("#saveEmploymentStatusBtn")?.addEventListener("click", saveEmploymentStatus);
  return modal;
}

function openEmploymentStatusModal(employeeUid) {
  if (!isAdminProfile()) return;
  const employee = state.employees.find((item) => item.uid === employeeUid);
  if (!employee) return;

  const modal = ensureEmploymentStatusModal();
  modal.dataset.employeeUid = employee.uid;
  modal.querySelector("#employmentStatusEmployeeInfo").textContent = `${employee.name || "Chưa đặt tên"} • ${employee.email || ""}`;
  const status = normalizeEmploymentStatus(employee);
  const radio = modal.querySelector(`input[name="employeeEmploymentStatus"][value="${status}"]`);
  if (radio) radio.checked = true;
  modal.querySelector("#employmentStatusNote").value = employee.employmentStatusNote || "";
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
}

function closeEmploymentStatusModal() {
  const modal = document.getElementById("employeeEmploymentStatusModal");
  if (!modal) return;
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
  delete modal.dataset.employeeUid;
  document.body.classList.remove("modal-open");
}

async function saveEmploymentStatus() {
  const modal = document.getElementById("employeeEmploymentStatusModal");
  const employeeUid = modal?.dataset.employeeUid;
  const employee = state.employees.find((item) => item.uid === employeeUid);
  const selected = modal?.querySelector('input[name="employeeEmploymentStatus"]:checked')?.value;
  if (!modal || !employee || ![EMPLOYMENT_STATUS_WORKING, EMPLOYMENT_STATUS_OFF].includes(selected)) return;

  const button = modal.querySelector("#saveEmploymentStatusBtn");
  const previousStatus = normalizeEmploymentStatus(employee);
  const note = modal.querySelector("#employmentStatusNote")?.value.trim() || "";

  try {
    setButtonLoading(button, true);
    const updatePayload = {
      employmentStatus: selected,
      employmentStatusNote: note,
      employmentStatusUpdatedAt: serverTimestamp(),
      employmentStatusUpdatedBy: state.user.uid,
      employmentStatusUpdatedByName: state.profile?.name || state.profile?.email || "Admin"
    };

    // Chỉ thêm một dòng Lịch sử khi trạng thái thật sự thay đổi Đang làm ↔ Đang Off.
    // Lưu kèm tên/email tại thời điểm thay đổi để lịch sử không bị đổi nội dung nếu
    // sau này Admin đổi tên tài khoản nhân viên.
    if (selected !== previousStatus) {
      updatePayload.employmentStatusHistory = arrayUnion({
        employeeUid: employee.uid,
        employeeName: employee.name || employee.email || "Nhân viên",
        employeeEmail: employee.email || "",
        from: previousStatus,
        to: selected,
        note,
        changedAt: Timestamp.now(),
        changedByUid: state.user.uid,
        changedByName: state.profile?.name || state.profile?.email || "Admin"
      });
    }

    await updateDoc(doc(db, "users", employee.uid), updatePayload);
    closeEmploymentStatusModal();

    if (selected !== previousStatus) {
      toast(`Đã chuyển ${employee.name || employee.email} sang trạng thái ${selected === EMPLOYMENT_STATUS_OFF ? "Đang Off" : "Đang làm"} và lưu vào Lịch sử.`, "success");
    } else {
      toast(`Trạng thái của ${employee.name || employee.email} không thay đổi.`, "info");
    }
  } catch (error) {
    console.error(error);
    toast(error.message || "Không cập nhật được trạng thái nhân viên.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

function employeeHasCurrentAssignedWork() {
  return state.tasks.some((task) => (
    task.assignedToUid === state.user?.uid
    && isUnfinishedAssignedTask(task)
  ));
}

function renderEmployeeEmploymentStatusBanner() {
  if (!els.employeeView || !state.profile || state.profile.role !== "employee") return;

  // Hai ô trạng thái của nhân viên phải luôn nằm ngay dưới ô "Chưa giao việc"
  // và phía trên bảng "Danh sách việc cần làm" trên cả desktop lẫn mobile.
  const unassignedSummary = els.employeeView.querySelector(".employee-unassigned-work-order-summary");
  const employeeHero = els.employeeView.querySelector(".employee-hero");

  let banner = document.getElementById("employeeEmploymentStatusBanner");
  if (!banner) {
    banner = document.createElement("section");
    banner.id = "employeeEmploymentStatusBanner";
  }

  if (unassignedSummary) {
    unassignedSummary.insertAdjacentElement("afterend", banner);
  } else {
    employeeHero?.insertAdjacentElement("afterend", banner);
  }

  let assignmentBanner = document.getElementById("employeeAssignmentStatusBanner");
  const isOff = normalizeEmploymentStatus(state.profile) === EMPLOYMENT_STATUS_OFF;
  banner.className = `employee-employment-status-banner ${isOff ? "is-off" : "is-working"}`;
  banner.innerHTML = isOff
    ? `<strong>Trạng thái làm việc: Đang Off</strong><span>Bạn hiện không nhận công việc mới. Các công việc đã được giao trước đó vẫn được giữ nguyên.</span>`
    : `<strong>Trạng thái làm việc: Đang làm</strong><span>Bạn có thể nhận công việc mới bình thường.</span>`;

  if (isOff) {
    assignmentBanner?.remove();
    return;
  }

  if (!assignmentBanner) {
    assignmentBanner = document.createElement("section");
    assignmentBanner.id = "employeeAssignmentStatusBanner";
    assignmentBanner.setAttribute("role", "status");
    assignmentBanner.setAttribute("aria-live", "polite");
  }

  const hasAssignedWork = employeeHasCurrentAssignedWork();
  const unassignedScopeKey = getEmployeeUnassignedDateScopeKey();
  const unassignedTaskCount = state.employeeUnassignedTaskCountCache.get(unassignedScopeKey);
  const hasNoNewUnassignedWork = Number.isFinite(unassignedTaskCount) && unassignedTaskCount === 0;

  assignmentBanner.className = `employee-assignment-status-banner ${hasAssignedWork ? "has-assigned-work" : "has-no-assigned-work"}`;
  assignmentBanner.innerHTML = hasAssignedWork
    ? `<strong>Đã nhận công việc</strong>`
    : hasNoNewUnassignedWork
      ? `<strong>Chưa có công việc mới, có thể nghỉ ngơi và vẫn được tính công lương</strong>`
      : `<strong>Chưa có việc được giao:</strong><span>Xuống bán hàng nhận công việc mới</span>`;
  banner.insertAdjacentElement("afterend", assignmentBanner);
}

function employmentStatusHistoryDateTime(value) {
  const date = timestampToDate(value);
  if (!date) return "--/--/---- --:--:--";

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");

  return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
}

function getEmployeeEmploymentStatusHistoryEntries() {
  return (Array.isArray(state.employees) ? state.employees : [])
    .flatMap((employee) => {
      const history = Array.isArray(employee?.employmentStatusHistory)
        ? employee.employmentStatusHistory
        : [];

      return history.map((item, index) => ({
        key: `${employee.uid || employee.id || "employee"}-${index}-${timestampToDate(item?.changedAt)?.getTime() || 0}`,
        employeeUid: item?.employeeUid || employee.uid || employee.id || "",
        employeeName: item?.employeeName || employee.name || employee.email || "Nhân viên",
        employeeEmail: item?.employeeEmail || employee.email || "",
        from: item?.from === EMPLOYMENT_STATUS_OFF ? EMPLOYMENT_STATUS_OFF : EMPLOYMENT_STATUS_WORKING,
        to: item?.to === EMPLOYMENT_STATUS_OFF ? EMPLOYMENT_STATUS_OFF : EMPLOYMENT_STATUS_WORKING,
        note: item?.note || "",
        changedAt: item?.changedAt || null,
        changedByUid: item?.changedByUid || "",
        changedByName: item?.changedByName || "Admin"
      }));
    })
    // Chỉ ghi nhận các lần trạng thái thật sự thay đổi Đang làm ↔ Đang Off.
    .filter((item) => item.from !== item.to)
    .sort((a, b) => {
      const aTime = timestampToDate(a.changedAt)?.getTime() || 0;
      const bTime = timestampToDate(b.changedAt)?.getTime() || 0;
      return bTime - aTime;
    });
}

function getEmployeeStatusHistoryDateKey(item) {
  return toLocalDateInputValue(timestampToDate(item?.changedAt));
}

function isEmployeeStatusHistoryInDateFilter(item, filter = state.employeeStatusHistoryDateFilter) {
  const dateKey = getEmployeeStatusHistoryDateKey(item);
  const mode = String(filter?.mode || "all");
  if (mode === "all") return true;
  if (!dateKey) return false;

  if (mode === "today") return dateKey === todayInputValue();
  if (mode === "yesterday") return dateKey === yesterdayInputValue();

  if (["current_month", "previous_month"].includes(mode)) {
    const range = getMonthDateRange(mode === "current_month" ? 0 : -1);
    return dateKey >= range.from && dateKey <= range.to;
  }

  if (mode === "range") {
    let from = String(filter?.from || "").trim();
    let to = String(filter?.to || "").trim();
    if (from && to && from > to) [from, to] = [to, from];
    const fromOk = from ? dateKey >= from : true;
    const toOk = to ? dateKey <= to : true;
    return fromOk && toOk;
  }

  return true;
}

function employeeStatusHistoryEmployeeKey(item) {
  const uid = String(item?.employeeUid || "").trim();
  if (uid) return `uid:${uid}`;
  return `name:${normalizeSearchText(item?.employeeName || "")}`;
}

function populateEmployeeStatusHistoryEmployeeFilter(entries = []) {
  if (!els.employeeStatusHistoryEmployeeFilter) return;

  const options = new Map();
  entries.forEach((item) => {
    const key = employeeStatusHistoryEmployeeKey(item);
    if (!key || key === "name:") return;
    const name = String(item?.employeeName || item?.employeeEmail || "Nhân viên").trim() || "Nhân viên";
    if (!options.has(key)) options.set(key, name);
  });

  const selected = String(state.employeeStatusHistoryEmployeeFilter || "all");
  const optionHtml = Array.from(options.entries())
    .sort((a, b) => a[1].localeCompare(b[1], "vi", { sensitivity: "base" }))
    .map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`)
    .join("");

  els.employeeStatusHistoryEmployeeFilter.innerHTML = `<option value="all">Tất cả nhân viên</option>${optionHtml}`;
  const canKeepSelected = selected === "all" || options.has(selected);
  state.employeeStatusHistoryEmployeeFilter = canKeepSelected ? selected : "all";
  els.employeeStatusHistoryEmployeeFilter.value = state.employeeStatusHistoryEmployeeFilter;
}

function refreshEmployeeStatusHistoryFilterControls() {
  const filter = state.employeeStatusHistoryDateFilter || { mode: "all", from: "", to: "" };
  const isRange = filter.mode === "range";

  if (els.employeeStatusHistoryDateMode) els.employeeStatusHistoryDateMode.value = filter.mode || "all";
  if (els.employeeStatusHistoryDateFrom) els.employeeStatusHistoryDateFrom.value = filter.from || "";
  if (els.employeeStatusHistoryDateTo) els.employeeStatusHistoryDateTo.value = filter.to || "";
  els.employeeStatusHistoryCustomRange?.classList.toggle("hidden", !isRange);
}

function getEmployeeStatusHistoryFilterSummary() {
  const filter = state.employeeStatusHistoryDateFilter || { mode: "all", from: "", to: "" };
  let timeLabel = "tất cả thời gian";

  if (filter.mode === "today") timeLabel = `hôm nay (${formatDateOnly(todayInputValue())})`;
  if (filter.mode === "yesterday") timeLabel = `hôm qua (${formatDateOnly(yesterdayInputValue())})`;
  if (filter.mode === "current_month") {
    const range = getMonthDateRange(0);
    timeLabel = `tháng này (${formatDateOnly(range.from)}–${formatDateOnly(range.to)})`;
  }
  if (filter.mode === "previous_month") {
    const range = getMonthDateRange(-1);
    timeLabel = `tháng trước (${formatDateOnly(range.from)}–${formatDateOnly(range.to)})`;
  }
  if (filter.mode === "range") {
    let from = String(filter.from || "").trim();
    let to = String(filter.to || "").trim();
    if (from && to && from > to) [from, to] = [to, from];
    if (from && to) timeLabel = `từ ${formatDateOnly(from)} đến ${formatDateOnly(to)}`;
    else if (from) timeLabel = `từ ${formatDateOnly(from)} trở đi`;
    else if (to) timeLabel = `đến ${formatDateOnly(to)}`;
    else timeLabel = "thời gian tùy chọn";
  }

  const selectedEmployeeKey = String(state.employeeStatusHistoryEmployeeFilter || "all");
  const employeeLabel = selectedEmployeeKey === "all"
    ? "tất cả nhân viên"
    : (els.employeeStatusHistoryEmployeeFilter?.selectedOptions?.[0]?.textContent || "nhân viên đã chọn");

  return `Đang lọc: ${timeLabel} • ${employeeLabel}.`;
}

function renderEmployeeStatusHistory() {
  if (!els.employeeStatusHistoryList || !els.employeeStatusHistorySummary) return;

  const allEntries = getEmployeeEmploymentStatusHistoryEntries();
  populateEmployeeStatusHistoryEmployeeFilter(allEntries);
  refreshEmployeeStatusHistoryFilterControls();

  const employeeFilter = String(state.employeeStatusHistoryEmployeeFilter || "all");
  const entries = allEntries.filter((item) => (
    isEmployeeStatusHistoryInDateFilter(item)
    && (employeeFilter === "all" || employeeStatusHistoryEmployeeKey(item) === employeeFilter)
  ));

  els.employeeStatusHistorySummary.textContent = allEntries.length
    ? `${entries.length}/${allEntries.length} lần thay đổi trạng thái phù hợp bộ lọc. Mới nhất hiển thị trước.`
    : "Chưa có lần thay đổi trạng thái Đang làm / Đang Off nào được ghi nhận.";

  if (els.employeeStatusHistoryFilterSummary) {
    els.employeeStatusHistoryFilterSummary.textContent = getEmployeeStatusHistoryFilterSummary();
  }

  if (!entries.length) {
    els.employeeStatusHistoryList.innerHTML = `
      <div class="employee-status-history-empty">
        ${allEntries.length ? "Không có lịch sử phù hợp với hai bộ lọc hiện tại." : "Chưa có lịch sử thay đổi trạng thái nhân viên."}
      </div>
    `;
    return;
  }

  els.employeeStatusHistoryList.innerHTML = entries.map((item) => {
    const fromLabel = item.from === EMPLOYMENT_STATUS_OFF ? "Đang Off" : "Đang làm";
    const toLabel = item.to === EMPLOYMENT_STATUS_OFF ? "Đang Off" : "Đang làm";
    const noteHtml = item.note
      ? `<div class="employee-status-history-note">Ghi chú: ${escapeHtml(item.note)}</div>`
      : "";
    const performedBy = item.changedByName
      ? `<span class="employee-status-history-by">Người thực hiện: ${escapeHtml(item.changedByName)}</span>`
      : "";

    return `
      <article class="employee-status-history-item ${item.to === EMPLOYMENT_STATUS_OFF ? "to-off" : "to-working"}" data-history-key="${escapeHtml(item.key)}">
        <div class="employee-status-history-time">${escapeHtml(employmentStatusHistoryDateTime(item.changedAt))}</div>
        <div class="employee-status-history-message">
          Admin đã đổi trạng thái <strong>“${escapeHtml(fromLabel)}”</strong> của
          <strong>“${escapeHtml(item.employeeName)}”</strong> sang trạng thái
          <strong>“${escapeHtml(toLabel)}”</strong>.
        </div>
        ${noteHtml}
        ${performedBy}
      </article>
    `;
  }).join("");
}

function openEmployeeStatusHistoryModal() {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được xem Lịch sử thay đổi trạng thái nhân viên.", "error");
    return;
  }

  cancelAdminAutoScrollToSubmittedTask();
  renderEmployeeStatusHistory();
  els.employeeStatusHistoryModal?.classList.remove("hidden");
  els.employeeStatusHistoryModal?.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
}

function closeEmployeeStatusHistoryModal() {
  els.employeeStatusHistoryModal?.classList.add("hidden");
  els.employeeStatusHistoryModal?.setAttribute("aria-hidden", "true");
  if (!document.querySelector('.employment-status-modal:not(.hidden), .employee-status-history-modal:not(.hidden)')) {
    document.body.classList.remove("modal-open");
  }
}

function employeeGroupOptionsHtml(selectedGroupId = "") {
  const selectedId = String(selectedGroupId || "");
  return [
    `<option value=""${selectedId ? "" : " selected"}>Chưa phân nhóm</option>`,
    ...state.employeeGroups.map((group) => (
      `<option value="${escapeHtml(group.id)}"${group.id === selectedId ? " selected" : ""}>${escapeHtml(group.name || "Nhóm chưa đặt tên")}</option>`
    ))
  ].join("");
}

function refreshEmployeeGroupControls() {
  const createValue = els.employeeGroupSelect?.value || "";
  if (els.employeeGroupSelect) {
    els.employeeGroupSelect.innerHTML = employeeGroupOptionsHtml(createValue);
    els.employeeGroupSelect.value = state.employeeGroups.some((group) => group.id === createValue) ? createValue : "";
  }

  const editValue = els.employeeProfileGroupSelect?.value || "";
  if (els.employeeProfileGroupSelect) {
    els.employeeProfileGroupSelect.innerHTML = employeeGroupOptionsHtml(editValue);
    els.employeeProfileGroupSelect.value = state.employeeGroups.some((group) => group.id === editValue) ? editValue : "";
  }

  const scheduledValue = els.scheduledWorkOrderGroup?.value || "";
  if (els.scheduledWorkOrderGroup) {
    els.scheduledWorkOrderGroup.innerHTML = [
      '<option value="">Chọn nhóm nhân viên</option>',
      ...state.employeeGroups.map((group) => (
        `<option value="${escapeHtml(group.id)}">${escapeHtml(group.name || "Nhóm chưa đặt tên")}</option>`
      ))
    ].join("");
    els.scheduledWorkOrderGroup.value = state.employeeGroups.some((group) => group.id === scheduledValue)
      ? scheduledValue
      : "";
  }

  renderEmployeeGroupList();
}

function renderEmployeeGroupList() {
  if (!els.employeeGroupList) return;
  if (!state.employeeGroups.length) {
    els.employeeGroupList.innerHTML = '<div class="employee-group-list-empty">Chưa có nhóm nhân viên. Hãy tạo nhóm đầu tiên ở bên trên.</div>';
    return;
  }

  els.employeeGroupList.innerHTML = state.employeeGroups.map((group) => {
    const memberCount = state.employees.filter((employee) => employee.employeeGroupId === group.id).length;
    return `
      <div class="employee-group-list-item">
        <strong title="${escapeHtml(group.name || "")}">${escapeHtml(group.name || "Nhóm chưa đặt tên")}</strong>
        <span>${memberCount} nhân viên</span>
      </div>
    `;
  }).join("");
}

function openEmployeeGroupManagerModal() {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được tạo Nhóm nhân viên.", "error");
    return;
  }
  renderEmployeeGroupList();
  els.employeeGroupManagerModal?.classList.remove("hidden");
  els.employeeGroupManagerModal?.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  window.setTimeout(() => els.newEmployeeGroupName?.focus(), 0);
}

function closeEmployeeGroupManagerModal() {
  els.employeeGroupManagerModal?.classList.add("hidden");
  els.employeeGroupManagerModal?.setAttribute("aria-hidden", "true");
  els.employeeGroupForm?.reset();
  document.body.classList.remove("modal-open");
}

function openEmployeeProfileEditor(employeeUid) {
  const canManage = isAdminProfile() || hasPermission("manageEmployeeAccounts");
  if (!canManage) {
    toast("Tài khoản của bạn chưa được cấp quyền chỉnh sửa nhân viên.", "error");
    return;
  }

  const employee = state.employees.find((item) => item.uid === employeeUid);
  if (!employee) {
    toast("Không tìm thấy tài khoản nhân viên.", "error");
    return;
  }

  state.editingEmployeeUid = employee.uid;
  els.employeeProfileName.value = employee.name || "";
  els.employeeProfileEditorEmail.textContent = employee.email || "";
  els.employeeProfileGroupSelect.innerHTML = employeeGroupOptionsHtml(employee.employeeGroupId || "");
  els.employeeProfileGroupSelect.value = employee.employeeGroupId || "";
  els.employeeProfileEditorModal?.classList.remove("hidden");
  els.employeeProfileEditorModal?.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  window.setTimeout(() => els.employeeProfileName?.focus(), 0);
}

function closeEmployeeProfileEditor() {
  state.editingEmployeeUid = null;
  els.employeeProfileEditorModal?.classList.add("hidden");
  els.employeeProfileEditorModal?.setAttribute("aria-hidden", "true");
  els.employeeProfileEditorForm?.reset();
  document.body.classList.remove("modal-open");
}

els.openEmployeeGroupManagerBtn?.addEventListener("click", openEmployeeGroupManagerModal);
els.employeeGroupManagerModal?.addEventListener("click", (event) => {
  if (event.target.closest('[data-action="close-employee-group-manager"]')) closeEmployeeGroupManagerModal();
});
els.employeeProfileEditorModal?.addEventListener("click", (event) => {
  if (event.target.closest('[data-action="close-employee-profile-editor"]')) closeEmployeeProfileEditor();
});

els.employeeGroupForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!isAdminProfile()) {
    toast("Chỉ Admin được tạo Nhóm nhân viên.", "error");
    return;
  }

  const name = String(els.newEmployeeGroupName?.value || "").trim();
  if (!name) return;
  if (state.employeeGroups.some((group) => normalizeSearchText(group.name) === normalizeSearchText(name))) {
    toast("Tên Nhóm nhân viên này đã tồn tại.", "error");
    return;
  }

  try {
    setButtonLoading(els.createEmployeeGroupBtn, true, "Đang tạo...");
    const groupRef = doc(collection(db, "employeeGroups"));
    await setDoc(groupRef, {
      id: groupRef.id,
      name,
      searchText: normalizeSearchText(name),
      createdByUid: state.user.uid,
      createdByName: state.profile?.name || state.user?.email || "Admin",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    els.employeeGroupForm.reset();
    toast(`Đã tạo Nhóm nhân viên “${name}”.`, "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không tạo được Nhóm nhân viên.", "error");
  } finally {
    setButtonLoading(els.createEmployeeGroupBtn, false);
  }
});

els.employeeProfileEditorForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const employeeUid = state.editingEmployeeUid;
  const name = String(els.employeeProfileName?.value || "").trim();
  const employeeGroupId = String(els.employeeProfileGroupSelect?.value || "");
  if (!employeeUid || !name) return;

  try {
    setButtonLoading(els.saveEmployeeProfileBtn, true, "Đang lưu...");
    await updateEmployeeProfileCallable({ employeeUid, name, employeeGroupId });
    closeEmployeeProfileEditor();
    toast("Đã cập nhật tên và Nhóm nhân viên.", "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không cập nhật được nhân viên.", "error");
  } finally {
    setButtonLoading(els.saveEmployeeProfileBtn, false);
  }
});

function renderEmployees() {
  if (!els.employeeList) return;

  const allAccounts = Array.isArray(state.staffAccounts) ? state.staffAccounts : [];
  const employeeCount = allAccounts.filter((account) => account.role !== "supervisor").length;
  const supervisorCount = allAccounts.filter((account) => account.role === "supervisor").length;

  if (els.employeeStats) {
    els.employeeStats.innerHTML = `
      <span class="employee-stat-pill">Tổng <strong>${allAccounts.length}</strong></span>
      <span class="employee-stat-pill">Nhân viên <strong>${employeeCount}</strong></span>
      <span class="employee-stat-pill is-supervisor">Giám sát <strong>${supervisorCount}</strong></span>
    `;
  }

  if (!allAccounts.length) {
    els.employeeList.innerHTML = "Chưa có tài khoản nhân viên hoặc giám sát.";
    els.employeeList.classList.add("empty");
    return;
  }

  const keyword = normalizeSearchText(els.employeeSearch?.value || "");
  const roleFilter = els.employeeRoleFilter?.value || "all";
  const visibleAccounts = allAccounts.filter((account) => {
    const roleMatches = roleFilter === "all" || account.role === roleFilter;
    const searchHaystack = normalizeSearchText(`${account.name || ""} ${account.email || ""} ${account.employeeGroupName || ""}`);
    return roleMatches && (!keyword || searchHaystack.includes(keyword));
  });

  els.employeeList.classList.remove("empty");

  if (!visibleAccounts.length) {
    els.employeeList.innerHTML = '<div class="employee-list-no-results">Không tìm thấy tài khoản phù hợp.</div>';
    return;
  }

  els.employeeList.innerHTML = visibleAccounts
    .map((account) => {
      const isDeleting = state.deletingEmployeeUid === account.uid;
      const accountLabel = account.name || account.email || "tài khoản này";
      const isSupervisor = account.role === "supervisor";
      const canEditPermissions = isAdminProfile() && isSupervisor;
      const canDeleteAccount = isAdminProfile()
        || (hasPermission("manageEmployeeAccounts") && account.role === "employee");
      const canEditEmployee = !isSupervisor && (isAdminProfile() || hasPermission("manageEmployeeAccounts"));
      const grantedCount = isSupervisor ? getGrantedSupervisorPermissionCount(account) : 0;

      return `
        <div class="employee-item ${account.role === "employee" && isAdminProfile() ? "is-status-clickable" : ""}" data-employee-uid="${escapeHtml(account.uid)}">
          <div class="avatar">${escapeHtml(initials(account.name))}</div>
          <div class="employee-item-info">
            <strong title="${escapeHtml(account.name || "Chưa đặt tên")}">${escapeHtml(account.name || "Chưa đặt tên")}</strong>
            <span title="${escapeHtml(account.email || "")}">${escapeHtml(account.email || "")}</span>
            <div class="staff-account-meta">
              <span class="staff-role-badge ${isSupervisor ? "is-supervisor" : ""}">${isSupervisor ? "Giám sát" : "Nhân viên"}</span>
              ${!isSupervisor ? `<span class="employment-status-badge ${normalizeEmploymentStatus(account) === EMPLOYMENT_STATUS_OFF ? "is-off" : "is-working"}">${getEmploymentStatusLabel(account)}</span>` : ""}
              ${!isSupervisor && account.employeeGroupName ? `<span class="employee-group-badge" title="Nhóm: ${escapeHtml(account.employeeGroupName)}">${escapeHtml(account.employeeGroupName)}</span>` : ""}
              ${isSupervisor ? `<span class="staff-permission-count">${grantedCount}/${SUPERVISOR_PERMISSION_KEYS.length} quyền</span>` : ""}
            </div>
          </div>
          <div class="staff-account-actions">
            ${canEditPermissions ? `
              <button
                type="button"
                class="btn ghost small staff-permission-btn"
                data-action="edit-supervisor-permissions"
                data-supervisor-uid="${escapeHtml(account.uid)}"
                aria-label="Phân quyền cho ${escapeHtml(accountLabel)}"
                title="Phân quyền"
              >Phân quyền</button>
            ` : ""}
            ${canEditEmployee ? `
              <button
                type="button"
                class="employee-edit-btn"
                data-action="edit-employee-profile"
                data-employee-uid="${escapeHtml(account.uid)}"
                aria-label="Chỉnh sửa tên và nhóm của ${escapeHtml(accountLabel)}"
                title="Chỉnh sửa tên và Nhóm nhân viên"
              >✎</button>
            ` : ""}
            ${canDeleteAccount ? `
              <button
                type="button"
                class="employee-delete-btn"
                data-action="delete-employee"
                data-employee-uid="${escapeHtml(account.uid)}"
                aria-label="Xóa toàn bộ dữ liệu của ${escapeHtml(accountLabel)}"
                title="Xóa toàn bộ dữ liệu tài khoản"
                ${isDeleting ? "disabled" : ""}
              >${isDeleting ? "…" : "×"}</button>
            ` : ""}
          </div>
        </div>
      `;
    })
    .join("");
}

function getHotelReportTimeStatusText(report, totalActualMinutes) {
  const endPetCount = normalizeHotelPetCount(report?.endPetCount);

  if (!endPetCount) {
    return report?.timeStatusText || "Chưa nhập số lượng bé hotel cuối ngày";
  }

  const allowedMinutes = calculateHotelAllowedMinutes(endPetCount);

  return Number(totalActualMinutes || 0) <= allowedMinutes
    ? "Các bạn đã làm đúng thời gian quy định"
    : "Các bạn đã làm lố thời gian quy định";
}

function hotelReportEntryBelongsToEmployee(entry, employee) {
  if (!entry || !employee) return false;
  if (entry.uid && entry.uid === employee.uid) return true;

  // Một số báo cáo Hotel cũ có thể chưa lưu uid, chỉ lưu tên nhân viên.
  // Chỉ dùng tên làm phương án dự phòng khi dòng báo cáo không có uid.
  if (!entry.uid && employee.name) {
    return normalizeSearchText(entry.name || "") === normalizeSearchText(employee.name);
  }

  return false;
}

async function deleteEmployeeData(employeeUid) {
  if (!employeeUid) return;

  const employee = state.staffAccounts.find((item) => item.uid === employeeUid);
  if (!employee) {
    toast("Không tìm thấy tài khoản cần xóa.", "error");
    return;
  }

  const canDelete = isAdminProfile()
    || (hasPermission("manageEmployeeAccounts") && employee.role === "employee");

  if (!canDelete) {
    toast("Tài khoản của bạn chưa được cấp quyền xóa tài khoản này.", "error");
    return;
  }

  if (employeeUid === state.user?.uid) {
    toast("Bạn không thể tự xóa tài khoản đang đăng nhập.", "error");
    return;
  }

  const employeeName = employee.name || employee.email || "tài khoản này";
  const currentEmployeeTasks = state.tasks.filter((task) => task.assignedToUid === employeeUid);
  const currentPhotoCount = getTaskPhotoStoragePaths(currentEmployeeTasks).length;
  const affectedTicketCount = new Set(
    currentEmployeeTasks
      .map((task) => task.workOrderId)
      .filter(Boolean)
  ).size;

  const confirmed = window.confirm(
    `Bạn có chắc chắn muốn xóa toàn bộ dữ liệu của tài khoản “${employeeName}” không?\n\n`
    + `Hệ thống sẽ xóa hồ sơ tài khoản, ${currentEmployeeTasks.length} công việc được giao, dữ liệu trong ${affectedTicketCount} phiếu liên quan, ${currentPhotoCount} hình ảnh báo cáo, thông báo và phần thống kê Hotel có liên quan.\n\n`
    + "Các công việc của người khác trong cùng Phiếu công việc vẫn được giữ lại. Hành động này không thể hoàn tác."
  );

  if (!confirmed) return;

  state.deletingEmployeeUid = employeeUid;
  renderEmployees();

  try {
    // Đọc dữ liệu mới nhất trước khi xóa để không phụ thuộc vào snapshot đang hiển thị.
    const [tasksSnapshot, workOrdersSnapshot, notificationsSnapshot, hotelReportsSnapshot] = await Promise.all([
      getDocs(collection(db, "tasks")),
      getDocs(collection(db, "workOrders")),
      getDocs(collection(db, "notifications")),
      getDocs(collection(db, "hotelDailyReports"))
    ]);

    const allTasks = tasksSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    const allWorkOrders = workOrdersSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    const employeeTasks = allTasks.filter((task) => task.assignedToUid === employeeUid);
    const employeeTaskIds = new Set(employeeTasks.map((task) => task.id));
    const affectedWorkOrderIds = new Set(
      employeeTasks
        .map((task) => task.workOrderId)
        .filter(Boolean)
    );

    // Xóa file ảnh trước. Nếu Storage gặp lỗi thì dừng để tránh Firestore bị xóa dở.
    const deletedPhotos = await deleteTaskPhotosFromStorage(employeeTasks);
    const operations = [];

    employeeTasks.forEach((task) => {
      operations.push((batch) => batch.delete(doc(db, "tasks", task.id)));
    });

    // Phiếu chỉ có công việc của nhân viên bị xóa sẽ bị xóa theo.
    // Phiếu có công việc của người khác sẽ được giữ lại và cập nhật lại số lượng/thứ tự.
    affectedWorkOrderIds.forEach((workOrderId) => {
      const workOrder = allWorkOrders.find((item) => item.id === workOrderId);
      const remainingTasks = allTasks
        .filter((task) => task.workOrderId === workOrderId && task.assignedToUid !== employeeUid)
        .sort((a, b) => Number(a.rowIndex || 0) - Number(b.rowIndex || 0));

      if (!remainingTasks.length) {
        if (workOrder) {
          operations.push((batch) => batch.delete(doc(db, "workOrders", workOrderId)));
        }
        return;
      }

      if (workOrder) {
        operations.push((batch) => batch.update(doc(db, "workOrders", workOrderId), {
          taskCount: remainingTasks.length
        }));
      }

      remainingTasks.forEach((task, index) => {
        operations.push((batch) => batch.update(doc(db, "tasks", task.id), {
          rowIndex: index,
          workOrderTaskCount: remainingTasks.length
        }));
      });
    });

    // Xóa thông báo trực tiếp của nhân viên và mọi thông báo tham chiếu tới task đã xóa.
    notificationsSnapshot.docs.forEach((item) => {
      const notification = item.data();
      if (
        notification.recipientUid === employeeUid
        || notification.actorUid === employeeUid
        || employeeTaskIds.has(notification.taskId)
      ) {
        operations.push((batch) => batch.delete(doc(db, "notifications", item.id)));
      }
    });

    // Gỡ phần thống kê của nhân viên khỏi các báo cáo Hotel lịch sử,
    // đồng thời tính lại tổng thời gian và kết luận của ngày đó.
    hotelReportsSnapshot.docs.forEach((item) => {
      const report = { id: item.id, ...item.data() };
      const originalTotals = Array.isArray(report.employeeTotals) ? report.employeeTotals : [];
      const employeeTotals = originalTotals.filter((entry) => !hotelReportEntryBelongsToEmployee(entry, employee));

      if (employeeTotals.length === originalTotals.length) return;

      const totalActualMinutes = employeeTotals.reduce(
        (sum, entry) => sum + Number(entry?.minutes || 0),
        0
      );

      operations.push((batch) => batch.update(doc(db, "hotelDailyReports", item.id), {
        employeeTotals,
        totalActualMinutes,
        allowedMinutes: calculateHotelAllowedMinutes(report.endPetCount),
        timeStatusText: getHotelReportTimeStatusText(report, totalActualMinutes),
        updatedAt: serverTimestamp()
      }));
    });

    // Xóa hồ sơ cuối cùng để tài khoản này mất quyền truy cập ứng dụng ngay sau khi dọn xong dữ liệu.
    operations.push((batch) => batch.delete(doc(db, "users", employeeUid)));

    await commitInChunks(operations);

    if (state.adminEmployeeFilter === employeeUid) {
      state.adminEmployeeFilter = "all";
      syncSelectValue(els.adminEmployeeFilter, "all");
    }

    toast(
      `Đã xóa dữ liệu của ${employeeName}: ${employeeTasks.length} công việc và ${deletedPhotos.deleted} hình ảnh báo cáo.`,
      "success"
    );
  } catch (error) {
    console.error(error);
    toast(error.message || `Không xóa được dữ liệu của ${employeeName}.`, "error");
  } finally {
    state.deletingEmployeeUid = null;
    renderEmployees();
  }
}

els.employeeSearch?.addEventListener("input", renderEmployees);
els.employeeRoleFilter?.addEventListener("change", renderEmployees);
els.openEmployeeStatusHistoryBtn?.addEventListener("click", openEmployeeStatusHistoryModal);
els.employeeStatusHistoryDateMode?.addEventListener("change", () => {
  const mode = els.employeeStatusHistoryDateMode?.value || "all";
  const previous = state.employeeStatusHistoryDateFilter || { mode: "all", from: "", to: "" };
  state.employeeStatusHistoryDateFilter = {
    mode,
    from: mode === "range" ? (previous.from || todayInputValue()) : "",
    to: mode === "range" ? (previous.to || todayInputValue()) : ""
  };
  renderEmployeeStatusHistory();
});
els.employeeStatusHistoryDateFrom?.addEventListener("change", () => {
  state.employeeStatusHistoryDateFilter = {
    ...(state.employeeStatusHistoryDateFilter || {}),
    mode: "range",
    from: els.employeeStatusHistoryDateFrom?.value || ""
  };
  renderEmployeeStatusHistory();
});
els.employeeStatusHistoryDateTo?.addEventListener("change", () => {
  state.employeeStatusHistoryDateFilter = {
    ...(state.employeeStatusHistoryDateFilter || {}),
    mode: "range",
    to: els.employeeStatusHistoryDateTo?.value || ""
  };
  renderEmployeeStatusHistory();
});
els.employeeStatusHistoryEmployeeFilter?.addEventListener("change", () => {
  state.employeeStatusHistoryEmployeeFilter = els.employeeStatusHistoryEmployeeFilter?.value || "all";
  renderEmployeeStatusHistory();
});
els.employeeStatusHistoryModal?.addEventListener("click", (event) => {
  if (event.target.closest('[data-action="close-employee-status-history"]')) {
    closeEmployeeStatusHistoryModal();
  }
});

els.employeeList?.addEventListener("click", (event) => {
  const permissionButton = event.target.closest('[data-action="edit-supervisor-permissions"]');
  if (permissionButton) {
    openSupervisorPermissionModal(permissionButton.dataset.supervisorUid);
    return;
  }

  const editEmployeeButton = event.target.closest('[data-action="edit-employee-profile"]');
  if (editEmployeeButton) {
    openEmployeeProfileEditor(editEmployeeButton.dataset.employeeUid);
    return;
  }

  const deleteButton = event.target.closest('[data-action="delete-employee"]');
  if (deleteButton) {
    if (!deleteButton.disabled) deleteEmployeeData(deleteButton.dataset.employeeUid);
    return;
  }

  const row = event.target.closest('.employee-item[data-employee-uid]');
  if (row && isAdminProfile()) {
    const account = state.employees.find((item) => item.uid === row.dataset.employeeUid);
    if (account) openEmploymentStatusModal(account.uid);
  }
});

function employeeOptionsHtml() {
  return getAssignableEmployees()
    .map((employee) => (
      `<option value="${escapeHtml(employee.uid)}">${escapeHtml(employee.name)} - ${escapeHtml(employee.email)}</option>`
    ))
    .join("");
}

// =========================
// Danh sách công việc mẫu
// =========================
function normalizeSearchText(value = "") {
  return String(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshteinDistance(a = "", b = "") {
  const first = normalizeSearchText(a);
  const second = normalizeSearchText(b);

  if (first === second) return 0;
  if (!first.length) return second.length;
  if (!second.length) return first.length;

  const dp = Array.from({ length: first.length + 1 }, () => []);

  for (let i = 0; i <= first.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= second.length; j += 1) dp[0][j] = j;

  for (let i = 1; i <= first.length; i += 1) {
    for (let j = 1; j <= second.length; j += 1) {
      const cost = first[i - 1] === second[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }

  return dp[first.length][second.length];
}

function isWorkTemplateMatch(template, queryText) {
  const queryValue = normalizeSearchText(queryText);
  if (!queryValue) return true;

  const nameValue = normalizeSearchText(template.name || "");
  if (!nameValue) return false;
  if (nameValue.includes(queryValue) || queryValue.includes(nameValue)) return true;

  const queryWords = queryValue.split(" ").filter(Boolean);
  const nameWords = nameValue.split(" ").filter(Boolean);

  if (queryWords.every((word) => nameValue.includes(word))) return true;

  return queryWords.some((queryWord) => (
    nameWords.some((nameWord) => {
      const limit = queryWord.length <= 4 ? 1 : 2;
      return levenshteinDistance(queryWord, nameWord) <= limit;
    })
  ));
}

function getWorkOrderSearchScore(name, queryText) {
  const queryValue = normalizeSearchText(queryText);
  const nameValue = normalizeSearchText(name);

  if (!queryValue || !nameValue) return queryValue ? Number.POSITIVE_INFINITY : 0;
  if (nameValue === queryValue) return 0;

  if (nameValue.startsWith(queryValue)) {
    return 5 + Math.max(0, nameValue.length - queryValue.length) / 100;
  }

  const directIndex = nameValue.indexOf(queryValue);
  if (directIndex >= 0) {
    return 10 + directIndex + Math.max(0, nameValue.length - queryValue.length) / 100;
  }

  const queryWords = queryValue.split(" ").filter(Boolean);
  const nameWords = nameValue.split(" ").filter(Boolean);

  // Với nội dung rất ngắn, chỉ nhận kết quả chứa trực tiếp để tránh gợi ý sai quá nhiều.
  if (queryValue.length < 3) return Number.POSITIVE_INFINITY;

  let score = 30;

  for (const queryWord of queryWords) {
    if (nameWords.some((nameWord) => nameWord.startsWith(queryWord))) {
      score += 1;
      continue;
    }

    if (nameValue.includes(queryWord)) {
      score += 3;
      continue;
    }

    let closestDistance = Number.POSITIVE_INFINITY;

    nameWords.forEach((nameWord) => {
      closestDistance = Math.min(closestDistance, levenshteinDistance(queryWord, nameWord));
    });

    const allowedDistance = queryWord.length <= 4 ? 1 : 2;
    if (closestDistance > allowedDistance) return Number.POSITIVE_INFINITY;

    score += 8 + (closestDistance * 4);
  }

  return score + Math.abs(nameValue.length - queryValue.length) / 100;
}

function getAdminSearchStatusPriority(taskOrStatus) {
  const displayStatus = typeof taskOrStatus === "string"
    ? taskOrStatus
    : (taskOrStatus?.displayStatus || getDisplayStatus(taskOrStatus || {}));

  const priorities = {
    // Thứ tự ưu tiên chung khi xem "Tất cả trạng thái":
    // Chưa giao việc → Chờ Admin xác nhận → Quá hạn → Chờ chọn người
    // → Đang làm/đang chờ/Hotel/nghỉ trưa → Gần hết giờ
    // → Yêu cầu làm lại → Hoàn thành.
    //
    // Quá hạn phải luôn nằm phía trên các Phiếu đang làm, nhưng vẫn nằm
    // phía dưới Phiếu chưa giao việc. Hàm này được dùng chung cho Admin,
    // Giám sát, tìm kiếm và danh sách của tài khoản Nhân viên.
    draft: 0,
    submitted: 1,
    overdue: 2,
    waiting_assignee: 3,
    queued: 4,
    doing: 4,
    ship: 4,
    lunch_break: 4,
    hotel: 4,
    near_due: 5,
    redo: 6,
    completed: 7
  };

  return priorities[displayStatus] ?? 8;
}

function getAdminSearchGroupStatusPriority(group) {
  if (!group?.tasks?.length) return getAdminSearchStatusPriority("draft");

  return Math.min(
    ...group.tasks.map((task) => getAdminSearchStatusPriority(task))
  );
}

function getAdminDateScopedTasks(tasks = state.tasks) {
  return tasks.filter((task) => isTaskInDateFilter(task, state.adminDateFilter));
}

function getAdminWorkOrderSearchScopedTasks(tasks = state.tasks) {
  let scopedTasks = tasks.map((task) => (
    task.displayStatus
      ? task
      : { ...task, displayStatus: getDisplayStatus(task) }
  ));

  // Ô tìm kiếm luôn phải tuân theo phạm vi thời gian Admin đang chọn.
  scopedTasks = getAdminDateScopedTasks(scopedTasks);

  // Đồng thời phải tuân theo bộ lọc trạng thái chính.
  if (state.adminStatusFilter !== "all") {
    scopedTasks = scopedTasks.filter((task) => (
      taskMatchesStatusFilter(task, state.adminStatusFilter)
    ));
  }

  // Khi lọc "Đã hoàn thành", tiếp tục áp dụng nhóm công việc đã hoàn thành
  // như Công việc bình thường, Đã nghỉ trưa hoặc Hotel đã làm.
  if (
    state.adminStatusFilter === "completed"
    && state.adminCompletedTypeFilter !== "all"
  ) {
    scopedTasks = scopedTasks.filter((task) => (
      getCompletedTaskGroup(task) === state.adminCompletedTypeFilter
    ));
  }

  return scopedTasks;
}

function shouldIncludeEmptyDraftGroupsInAdminSearch() {
  return state.adminStatusFilter === "all" || state.adminStatusFilter === "draft";
}

function getAdminEmptyDraftGroupsInDateFilter() {
  const coveredWorkOrderIds = new Set(state.tasks.map((task) => task.workOrderId).filter(Boolean));

  return state.workOrders
    .filter((workOrder) => workOrder.status === "draft" && !coveredWorkOrderIds.has(workOrder.id))
    // Phiếu nháp 0 công việc chưa có taskDate, nên dùng ngày tạo phiếu để kết hợp với bộ lọc thời gian.
    .filter((workOrder) => isTaskInDateFilter({ createdAt: workOrder.createdAt }, state.adminDateFilter))
    .map((workOrder) => ({
      key: workOrder.id,
      name: workOrder.name,
      tasks: [],
      totalTaskCount: Number(workOrder.taskCount || 0),
      createdAtMs: timestampToDate(workOrder.createdAt)?.getTime() || 0
    }));
}

function getAdminWorkOrderSearchEntries() {
  const entries = new Map();

  // Gợi ý chỉ được tạo từ các công việc đồng thời phù hợp bộ lọc thời gian
  // và toàn bộ bộ lọc trạng thái Admin đang chọn.
  getAdminWorkOrderSearchScopedTasks().forEach((task) => {
    const id = task.workOrderId || "legacy";
    const workOrder = getWorkOrderMeta(id);
    const name = String(
      workOrder?.name
      || task.workOrderName
      || (id === "legacy" ? "Công việc lẻ (giao trước khi có Phiếu)" : "")
    ).trim();

    if (!name) return;

    const existing = entries.get(id);
    const taskCount = Number(workOrder?.taskCount || task.workOrderTaskCount || 0);

    const statusPriority = getAdminSearchStatusPriority(task);

    if (existing) {
      existing.taskCount = Math.max(existing.taskCount, taskCount);
      existing.statusPriority = Math.min(existing.statusPriority, statusPriority);
      return;
    }

    entries.set(id, {
      id,
      name,
      taskCount,
      statusPriority,
      createdAtMs: timestampToDate(workOrder?.createdAt)?.getTime()
        || timestampToDate(task.createdAt)?.getTime()
        || 0
    });
  });

  // Phiếu nháp 0 công việc chỉ được tham gia tìm kiếm khi trạng thái hiện tại
  // là "Tất cả trạng thái" hoặc "Chưa giao việc".
  if (shouldIncludeEmptyDraftGroupsInAdminSearch()) {
    getAdminEmptyDraftGroupsInDateFilter().forEach((group) => {
      entries.set(group.key, {
        id: group.key,
        name: String(group.name || "").trim(),
        taskCount: Number(group.totalTaskCount || 0),
        statusPriority: getAdminSearchStatusPriority("draft"),
        createdAtMs: Number(group.createdAtMs || 0)
      });
    });
  }

  return Array.from(entries.values()).filter((entry) => entry.name);
}

function getAdminWorkOrderSearchResults(queryText = state.adminWorkOrderSearch) {
  const queryValue = normalizeSearchText(queryText);
  if (!queryValue) return [];

  return getAdminWorkOrderSearchEntries()
    .map((entry) => ({
      ...entry,
      searchScore: getWorkOrderSearchScore(entry.name, queryValue)
    }))
    .filter((entry) => Number.isFinite(entry.searchScore))
    .sort((a, b) => (
      a.statusPriority - b.statusPriority
      || a.searchScore - b.searchScore
      || b.createdAtMs - a.createdAtMs
      || a.name.localeCompare(b.name, "vi")
    ));
}

function hideAdminWorkOrderSuggestions() {
  if (!els.adminWorkOrderSuggestions) return;
  els.adminWorkOrderSuggestions.classList.add("hidden");
  els.adminWorkOrderSuggestions.innerHTML = "";
  els.adminWorkOrderSearch?.setAttribute("aria-expanded", "false");
  state.adminWorkOrderSuggestionIndex = -1;
}

function updateAdminWorkOrderSuggestionActiveState() {
  const options = Array.from(els.adminWorkOrderSuggestions?.querySelectorAll?.("[data-work-order-search-value]") || []);

  options.forEach((option, index) => {
    const isActive = index === state.adminWorkOrderSuggestionIndex;
    option.classList.toggle("is-active", isActive);
    option.setAttribute("aria-selected", isActive ? "true" : "false");

    if (isActive) option.scrollIntoView({ block: "nearest" });
  });
}

function renderAdminWorkOrderSuggestions() {
  const box = els.adminWorkOrderSuggestions;
  const input = els.adminWorkOrderSearch;
  if (!box || !input) return;

  const queryText = input.value.trim();
  state.adminWorkOrderSearch = queryText;
  els.adminClearWorkOrderSearch?.classList.toggle("hidden", !queryText);

  if (!queryText || document.activeElement !== input) {
    hideAdminWorkOrderSuggestions();
    return;
  }

  const results = getAdminWorkOrderSearchResults(queryText);
  const uniqueNames = new Map();

  results.forEach((item) => {
    const key = normalizeSearchText(item.name);
    const current = uniqueNames.get(key);

    if (current) {
      current.ticketCount += 1;
      current.taskCount += Number(item.taskCount || 0);
      return;
    }

    uniqueNames.set(key, { ...item, ticketCount: 1 });
  });

  const suggestions = Array.from(uniqueNames.values()).slice(0, 8);
  state.adminWorkOrderSuggestionIndex = suggestions.length ? 0 : -1;
  box.classList.remove("hidden");
  input.setAttribute("aria-expanded", "true");

  if (!suggestions.length) {
    box.innerHTML = `<div class="admin-work-order-suggestion-empty">Không tìm thấy tên Phiếu công việc gần giống theo ${escapeHtml(getAdminWorkOrderSearchScopeLabel())}.</div>`;
    return;
  }

  box.innerHTML = suggestions
    .map((item, index) => `
      <button
        class="admin-work-order-suggestion${index === 0 ? " is-active" : ""}"
        type="button"
        role="option"
        aria-selected="${index === 0 ? "true" : "false"}"
        data-work-order-search-value="${escapeHtml(item.name)}"
      >
        <strong>${escapeHtml(item.name)}</strong>
        <span>${item.ticketCount > 1 ? `${item.ticketCount} phiếu • ` : ""}${Number(item.taskCount || 0)} công việc</span>
      </button>
    `)
    .join("");
}

function setAdminWorkOrderSearch(value) {
  const nextValue = String(value || "").trim();
  state.adminWorkOrderSearch = nextValue;
  state.adminWorkOrderSuggestionIndex = -1;

  if (els.adminWorkOrderSearch) els.adminWorkOrderSearch.value = nextValue;
  els.adminClearWorkOrderSearch?.classList.toggle("hidden", !nextValue);
  hideAdminWorkOrderSuggestions();
  renderAdminTasks();
}

function bindAdminWorkOrderSearch() {
  const input = els.adminWorkOrderSearch;
  const suggestionBox = els.adminWorkOrderSuggestions;
  if (!input || !suggestionBox) return;

  const handleInput = () => {
    state.adminWorkOrderSearch = input.value.trim();
    state.adminWorkOrderSuggestionIndex = -1;
    renderAdminTasks();
    renderAdminWorkOrderSuggestions();
  };

  input.addEventListener("input", handleInput);
  input.addEventListener("search", handleInput);
  input.addEventListener("focus", renderAdminWorkOrderSuggestions);

  input.addEventListener("keydown", (event) => {
    const options = Array.from(suggestionBox.querySelectorAll("[data-work-order-search-value]"));

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!options.length) {
        renderAdminWorkOrderSuggestions();
        return;
      }

      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      const currentIndex = state.adminWorkOrderSuggestionIndex < 0 ? 0 : state.adminWorkOrderSuggestionIndex;
      state.adminWorkOrderSuggestionIndex = (currentIndex + direction + options.length) % options.length;
      updateAdminWorkOrderSuggestionActiveState();
      return;
    }

    if (event.key === "Enter" && options.length) {
      event.preventDefault();
      const selectedIndex = state.adminWorkOrderSuggestionIndex >= 0 ? state.adminWorkOrderSuggestionIndex : 0;
      const selected = options[selectedIndex];
      if (selected) setAdminWorkOrderSearch(selected.dataset.workOrderSearchValue || "");
      return;
    }

    if (event.key === "Escape") {
      hideAdminWorkOrderSuggestions();
    }
  });

  suggestionBox.addEventListener("pointerdown", (event) => {
    // Giữ focus ở ô nhập cho tới khi xử lý xong lựa chọn, đặc biệt trên iPhone/Safari.
    event.preventDefault();
  });

  suggestionBox.addEventListener("click", (event) => {
    const option = event.target.closest("[data-work-order-search-value]");
    if (!option) return;
    setAdminWorkOrderSearch(option.dataset.workOrderSearchValue || "");
    input.focus();
  });

  els.adminClearWorkOrderSearch?.addEventListener("click", () => {
    setAdminWorkOrderSearch("");
    input.focus();
  });

  document.addEventListener("pointerdown", (event) => {
    if (!event.target.closest(".admin-work-order-search")) hideAdminWorkOrderSuggestions();
  });
}

function getFilteredWorkTemplates() {
  const queryText = els.workTemplateSearch?.value || "";
  return state.workTemplates.filter((template) => isWorkTemplateMatch(template, queryText));
}

function renderWorkTemplateOptions() {
  if (!els.workTemplateOptions) return;

  els.workTemplateOptions.innerHTML = state.workTemplates
    .map((template) => `<option value="${escapeHtml(template.name || "")}"></option>`)
    .join("");

  // Nếu Danh sách công việc thay đổi trong lúc modal đang mở, đồng bộ lại
  // trạng thái khóa thời gian của các công việc đang nhập.
  $$("#taskRowsContainer .task-row").forEach((row) => {
    syncWorkTemplateDurationLock(row, { applyDuration: true });
  });
}

function renderWorkTemplateList() {
  if (!els.workTemplateList) return;

  if (!state.workTemplates.length) {
    els.workTemplateList.innerHTML = "Chưa có công việc mẫu.";
    els.workTemplateList.classList.add("empty");
    return;
  }

  const filteredTemplates = getFilteredWorkTemplates();

  if (!filteredTemplates.length) {
    els.workTemplateList.innerHTML = "Không tìm thấy công việc phù hợp với nội dung đang nhập.";
    els.workTemplateList.classList.add("empty");
    return;
  }

  const canManageTemplates = hasPermission("manageWorkTemplates");

  els.workTemplateList.classList.remove("empty");
  els.workTemplateList.innerHTML = filteredTemplates
    .map((template) => {
      const minutes = Number(template.deadlineMinutes || 0);
      const createdAt = template.createdAt ? formatFullDateTime(template.createdAt) : "--";
      const tagName = canManageTemplates ? "button" : "div";
      const attributes = canManageTemplates
        ? `type="button" data-edit-template-id="${escapeHtml(template.id)}" aria-label="Chỉnh sửa công việc ${escapeHtml(template.name || "Không tên")}"`
        : `role="group" aria-label="Công việc ${escapeHtml(template.name || "Không tên")}"`;

      return `
        <${tagName} class="work-template-item" ${attributes}>
          <div>
            <strong>${escapeHtml(template.name || "Không tên")}</strong>
            <span>Thời gian phải hoàn thành: ${escapeHtml(formatMinutes(minutes))}</span>
            <span>Tạo lúc: ${escapeHtml(createdAt)}${template.createdByName ? ` • ${escapeHtml(template.createdByName)}` : ""}</span>
            <span class="work-template-hint">${canManageTemplates ? "Bấm vào dòng này để chỉnh sửa hoặc xoá" : "Tài khoản chỉ có quyền xem danh sách"}</span>
          </div>
          <div class="work-template-duration">${escapeHtml(formatMinutes(minutes))}</div>
        </${tagName}>
      `;
    })
    .join("");
}

function openWorkTemplatePage() {
  if (!requirePermission("accessWorkTemplates", "Tài khoản của bạn chưa được cấp quyền truy cập trang Danh sách công việc.")) return;

  els.adminView.classList.add("hidden");
  els.employeeManagerView?.classList.add("hidden");
  els.photoReportView?.classList.add("hidden");
  els.imageGalleryView?.classList.add("hidden");
  els.workTemplateView?.classList.remove("hidden");
  renderWorkTemplateList();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openEmployeeManagerPage() {
  if (!requirePermission("accessEmployeeManager", "Tài khoản của bạn chưa được cấp quyền truy cập trang Danh sách nhân viên.")) return;

  cancelAdminAutoScrollToSubmittedTask();
  els.adminView.classList.add("hidden");
  els.workTemplateView?.classList.add("hidden");
  els.photoReportView?.classList.add("hidden");
  els.imageGalleryView?.classList.add("hidden");
  els.employeeManagerView?.classList.remove("hidden");
  renderEmployees();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function backToAdminDashboard() {
  els.workTemplateView?.classList.add("hidden");
  els.employeeManagerView?.classList.add("hidden");
  els.photoReportView?.classList.add("hidden");
  els.imageGalleryView?.classList.add("hidden");
  els.adminView.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openWorkTemplateModal(templateId = null) {
  if (!requirePermission("manageWorkTemplates", "Tài khoản của bạn chỉ được xem Danh sách công việc, chưa được cấp quyền tạo hoặc chỉnh sửa.")) return;

  const template = templateId
    ? state.workTemplates.find((item) => item.id === templateId)
    : null;

  state.editingWorkTemplateId = template?.id || null;
  els.workTemplateForm?.reset();

  if (template) {
    const deadlineMinutes = Number(template.deadlineMinutes || 0);
    if (els.workTemplateModalTitle) els.workTemplateModalTitle.textContent = "Chỉnh sửa công việc mẫu";
    if (els.workTemplateName) els.workTemplateName.value = template.name || "";
    if (els.workTemplateHours) els.workTemplateHours.value = Math.floor(deadlineMinutes / 60);
    if (els.workTemplateMinutes) els.workTemplateMinutes.value = deadlineMinutes % 60;
    if (els.saveWorkTemplateBtn) els.saveWorkTemplateBtn.textContent = "Lưu thay đổi";
    els.deleteWorkTemplateBtn?.classList.remove("hidden");
  } else {
    if (els.workTemplateModalTitle) els.workTemplateModalTitle.textContent = "+ Tạo công việc mẫu";
    if (els.workTemplateHours) els.workTemplateHours.value = 0;
    if (els.workTemplateMinutes) els.workTemplateMinutes.value = 30;
    if (els.saveWorkTemplateBtn) els.saveWorkTemplateBtn.textContent = "Lưu công việc";
    els.deleteWorkTemplateBtn?.classList.add("hidden");
  }

  els.workTemplateModal?.classList.remove("hidden");
  setTimeout(() => els.workTemplateName?.focus(), 50);
}

function closeWorkTemplateModal() {
  els.workTemplateModal?.classList.add("hidden");
  state.editingWorkTemplateId = null;
}

function findWorkTemplateByName(name) {
  const normalizedName = normalizeSearchText(name);
  if (!normalizedName) return null;

  return state.workTemplates.find((template) => normalizeSearchText(template.name || "") === normalizedName) || null;
}

function taskRowHasSelectedType(row) {
  return [".row-lunch-break", ".row-hotel", ".row-ship", ".row-cleaning"]
    .some((selector) => row?.querySelector(selector)?.checked === true);
}

function isLegacyUntypedTaskTitle(row, title) {
  const originalTitle = String(row?.dataset?.legacyUntypedTitle || "").trim();
  return Boolean(originalTitle && normalizeSearchText(originalTitle) === normalizeSearchText(title));
}

function legacyCustomShipDuration(row, title) {
  const originalTitle = String(row?.dataset?.legacyCustomShipTitle || "").trim();
  const originalMinutes = Number(row?.dataset?.legacyCustomShipDeadlineMinutes || 0);
  return originalTitle && originalMinutes > 0
    && normalizeSearchText(originalTitle) === normalizeSearchText(title)
    ? originalMinutes
    : 0;
}

function syncTaskRowTitleRestriction(row) {
  const titleInput = row?.querySelector(".row-title");
  if (!titleInput) return;
  const title = titleInput.value.trim();
  const invalid = Boolean(title && !taskRowHasSelectedType(row)
    && !findWorkTemplateByName(title) && !isLegacyUntypedTaskTitle(row, title));
  titleInput.setAttribute("aria-invalid", String(invalid));
  row.querySelector(".task-template-title-note")?.classList.toggle("hidden", !invalid);
}

function applyWorkTemplateToRow(row, template) {
  if (!row || !template) return;

  const deadlineMinutes = Number(template.deadlineMinutes || 0);
  if (deadlineMinutes <= 0) return;

  const hoursInput = row.querySelector(".row-hours");
  const minutesInput = row.querySelector(".row-minutes");

  if (hoursInput) hoursInput.value = Math.floor(deadlineMinutes / 60);
  if (minutesInput) minutesInput.value = deadlineMinutes % 60;
}

function setTaskDurationInputsLocked(row, locked, template = null, { customShip = false, fixedMinutes = 5 } = {}) {
  if (!row) return;

  const hoursInput = row.querySelector(".row-hours");
  const minutesInput = row.querySelector(".row-minutes");
  const isTemplateLocked = Boolean(locked && template);
  const isCustomShipLocked = Boolean(locked && customShip && !template);
  const isLegacyShipLocked = isCustomShipLocked && fixedMinutes !== 5;
  const isLocked = isTemplateLocked || isCustomShipLocked;
  const templateName = isTemplateLocked ? String(template.name || "").trim() : "";
  const deadlineMinutes = isTemplateLocked ? Number(template.deadlineMinutes || 0) : 0;

  row.classList.toggle("is-template-duration-locked", isTemplateLocked);
  row.classList.toggle("is-custom-ship-duration-locked", isCustomShipLocked);
  row.classList.toggle("is-legacy-custom-ship-duration-locked", isLegacyShipLocked);

  if (isTemplateLocked) {
    row.dataset.workTemplateId = String(template.id || "");
    row.dataset.workTemplateName = templateName;
    row.dataset.workTemplateDeadlineMinutes = String(deadlineMinutes);
  } else {
    delete row.dataset.workTemplateId;
    delete row.dataset.workTemplateName;
    delete row.dataset.workTemplateDeadlineMinutes;
  }

  if (isCustomShipLocked) {
    if (hoursInput) hoursInput.value = Math.floor(fixedMinutes / 60);
    if (minutesInput) minutesInput.value = fixedMinutes % 60;
  }

  [hoursInput, minutesInput].forEach((input) => {
    if (!input) return;

    input.readOnly = isLocked;
    input.setAttribute("aria-readonly", String(isLocked));
    input.classList.toggle("is-template-duration-locked", isLocked);

    if (isLocked) {
      input.dataset.templateLocked = "true";
      input.title = isCustomShipLocked
        ? isLegacyShipLocked
          ? "Giữ nguyên thời gian đã lưu của Phiếu Ship cũ."
          : "Công việc Ship nhập tay có thời gian quy định cố định 5 phút."
        : `Thời gian cố định theo công việc mẫu “${templateName}”.`;
    } else {
      delete input.dataset.templateLocked;
      input.removeAttribute("title");
    }
  });
}

function syncWorkTemplateDurationLock(row, { applyDuration = true } = {}) {
  if (!row) return null;
  syncTaskRowTitleRestriction(row);

  if (row.querySelector(".row-hotel")?.checked) {
    setTaskDurationInputsLocked(row, false);
    syncHotelRowControls(row);
    return null;
  }

  const title = row.querySelector(".row-title")?.value || "";
  const template = findWorkTemplateByName(title);
  const deadlineMinutes = Number(template?.deadlineMinutes || 0);

  if (!template || deadlineMinutes <= 0) {
    const originalShipMinutes = legacyCustomShipDuration(row, title);
    setTaskDurationInputsLocked(row, row.querySelector(".row-ship")?.checked === true,
      null, { customShip: true, fixedMinutes: originalShipMinutes || 5 });
    return null;
  }

  const titleInput = row.querySelector(".row-title");
  if (titleInput && titleInput.value !== template.name) titleInput.value = template.name;
  if (applyDuration) applyWorkTemplateToRow(row, template);
  setTaskDurationInputsLocked(row, true, template);
  return template;
}

els.openWorkTemplatePageBtn?.addEventListener("click", openWorkTemplatePage);
els.openEmployeeManagerPageBtn?.addEventListener("click", openEmployeeManagerPage);
els.backToAdminBtn?.addEventListener("click", backToAdminDashboard);
els.backToAdminFromEmployeesBtn?.addEventListener("click", backToAdminDashboard);
els.openWorkTemplateModalBtn?.addEventListener("click", openWorkTemplateModal);
els.clearWorkTemplateSearchBtn?.addEventListener("click", () => {
  if (els.workTemplateSearch) els.workTemplateSearch.value = "";
  renderWorkTemplateList();
  els.workTemplateSearch?.focus();
});
els.workTemplateSearch?.addEventListener("input", renderWorkTemplateList);


// =========================
// Backup / Restore JSON
// =========================
const BACKUP_COLLECTIONS = [
  "users",
  "employeeGroups",
  "workOrders",
  "workAssignmentHistory",
  "invalidTaskHistory",
  "tasks",
  "workTemplates",
  "timeExtensionReasons",
  "notifications",
  "hotelDailyReports",
  "hotelDailyBudgets"
];

function encodeBackupValue(value) {
  if (value == null) return value;

  if (value instanceof Timestamp || (typeof value.toDate === "function" && Number.isFinite(value.seconds))) {
    return {
      __backupType: "timestamp",
      seconds: value.seconds,
      nanoseconds: value.nanoseconds || 0
    };
  }

  if (Array.isArray(value)) return value.map(encodeBackupValue);

  if (typeof value === "object") {
    const output = {};
    Object.entries(value).forEach(([key, item]) => {
      if (typeof item !== "undefined") output[key] = encodeBackupValue(item);
    });
    return output;
  }

  return value;
}

function decodeBackupValue(value) {
  if (value == null) return value;

  if (Array.isArray(value)) return value.map(decodeBackupValue);

  if (typeof value === "object") {
    const seconds = Number(value.seconds);
    const nanoseconds = Number(value.nanoseconds || 0);

    if (
      value.__backupType === "timestamp"
      && Number.isFinite(seconds)
      && Number.isFinite(nanoseconds)
    ) {
      return new Timestamp(seconds, nanoseconds);
    }

    // Hỗ trợ thêm định dạng Timestamp JSON mặc định của Firebase SDK nếu có.
    if (
      (value.type === "firestore/timestamp" || value.__type__ === "timestamp")
      && Number.isFinite(seconds)
      && Number.isFinite(nanoseconds)
    ) {
      return new Timestamp(seconds, nanoseconds);
    }

    const output = {};
    Object.entries(value).forEach(([key, item]) => {
      output[key] = decodeBackupValue(item);
    });
    return output;
  }

  return value;
}

function backupFileName() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const mi = String(now.getMinutes()).padStart(2, "0");
  return `quanlynhansu-backup-${yyyy}-${mm}-${dd}-${hh}${mi}.json`;
}

function normalizeBackupCollection(collectionData) {
  if (!collectionData) return {};

  if (Array.isArray(collectionData)) {
    return collectionData.reduce((acc, item) => {
      if (item && typeof item.id === "string" && item.data && typeof item.data === "object") {
        acc[item.id] = item.data;
      }
      return acc;
    }, {});
  }

  if (typeof collectionData === "object") return collectionData;
  return {};
}

function countBackupDocuments(collections = {}) {
  return BACKUP_COLLECTIONS.reduce((total, collectionName) => {
    const collectionData = normalizeBackupCollection(collections[collectionName]);
    return total + Object.keys(collectionData).length;
  }, 0);
}

async function exportAllDataToJson() {
  if (!requirePermission("exportData", "Tài khoản của bạn chưa được cấp quyền Xuất dữ liệu.")) return;

  try {
    setButtonLoading(els.exportDataBtn, true, "Đang xuất...");

    const collections = {};

    for (const collectionName of BACKUP_COLLECTIONS) {
      const snapshot = await getDocs(collection(db, collectionName));
      collections[collectionName] = {};

      snapshot.forEach((docSnapshot) => {
        collections[collectionName][docSnapshot.id] = encodeBackupValue(docSnapshot.data());
      });
    }

    const backup = {
      app: "quanlynhansu",
      backupVersion: 1,
      exportedAt: new Date().toISOString(),
      exportedBy: {
        uid: state.user?.uid || "",
        name: state.profile?.name || "",
        email: state.user?.email || ""
      },
      collections
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = backupFileName();
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    toast(`Đã xuất ${countBackupDocuments(collections)} document ra file JSON.`, "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không xuất được dữ liệu JSON.", "error");
  } finally {
    setButtonLoading(els.exportDataBtn, false);
  }
}

function readTextFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("Không đọc được file."));
    reader.readAsText(file, "utf-8");
  });
}

async function importBackupJsonFile(file) {
  if (!requirePermission("importData", "Tài khoản của bạn chưa được cấp quyền Nhập dữ liệu.")) return;
  if (!file) return;

  try {
    setButtonLoading(els.importDataBtn, true, "Đang đọc...");

    const rawText = await readTextFile(file);
    const backup = JSON.parse(rawText);

    if (!backup || typeof backup !== "object" || !backup.collections || typeof backup.collections !== "object") {
      throw new Error("File JSON không đúng định dạng backup của hệ thống.");
    }

    const importCollections = isAdminProfile()
      ? BACKUP_COLLECTIONS
      : BACKUP_COLLECTIONS.filter((collectionName) => collectionName !== "users");
    const totalDocuments = importCollections.reduce((total, collectionName) => {
      const collectionData = normalizeBackupCollection(backup.collections[collectionName]);
      return total + Object.keys(collectionData).length;
    }, 0);
    if (totalDocuments <= 0) {
      throw new Error("File JSON không có dữ liệu để nhập.");
    }

    const confirmed = window.confirm(
      `Bạn chắc chắn muốn nhập ${totalDocuments} document từ file JSON này?\n\n` +
      "Hệ thống sẽ ghi đè/cập nhật các document có cùng ID. " +
      "Dữ liệu hiện có nhưng không nằm trong file sẽ được giữ nguyên."
    );

    if (!confirmed) return;

    setButtonLoading(els.importDataBtn, true, "Đang nhập...");

    let batch = writeBatch(db);
    let batchCount = 0;
    let importedCount = 0;

    async function commitBatchIfNeeded(force = false) {
      if (batchCount === 0) return;
      if (!force && batchCount < 450) return;
      await batch.commit();
      batch = writeBatch(db);
      batchCount = 0;
    }

    for (const collectionName of importCollections) {
      const collectionData = normalizeBackupCollection(backup.collections[collectionName]);
      const entries = Object.entries(collectionData);

      for (const [documentId, rawData] of entries) {
        if (!documentId || !rawData || typeof rawData !== "object" || Array.isArray(rawData)) continue;

        const decodedData = decodeBackupValue(rawData);
        batch.set(doc(db, collectionName, documentId), decodedData, { merge: false });
        batchCount += 1;
        importedCount += 1;
        await commitBatchIfNeeded(false);
      }
    }

    await commitBatchIfNeeded(true);

    toast(`Đã nhập thành công ${importedCount} document từ file JSON.`, "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không nhập được dữ liệu JSON.", "error");
  } finally {
    setButtonLoading(els.importDataBtn, false);
    if (els.importDataInput) els.importDataInput.value = "";
  }
}

els.exportDataBtn?.addEventListener("click", exportAllDataToJson);
els.importDataBtn?.addEventListener("click", () => {
  if (!requirePermission("importData", "Tài khoản của bạn chưa được cấp quyền Nhập dữ liệu.")) return;
  els.importDataInput?.click();
});
els.importDataInput?.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  importBackupJsonFile(file);
});

els.workTemplateList?.addEventListener("click", (event) => {
  const item = event.target.closest("[data-edit-template-id]");
  if (!item) return;
  openWorkTemplateModal(item.dataset.editTemplateId);
});

$$('[data-close-work-template-modal]').forEach((button) => {
  button.addEventListener("click", closeWorkTemplateModal);
});

els.workTemplateForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!requirePermission("manageWorkTemplates", "Tài khoản của bạn chưa được cấp quyền quản lý công việc mẫu.")) return;

  const name = els.workTemplateName?.value.trim() || "";
  const hours = Number(els.workTemplateHours?.value || 0);
  const minutes = Number(els.workTemplateMinutes?.value || 0);
  const deadlineMinutes = hours * 60 + minutes;

  try {
    if (!name) throw new Error("Vui lòng nhập tên công việc.");
    if (!Number.isInteger(hours) || hours < 0 || hours > 168) {
      throw new Error("Số giờ phải nằm trong khoảng 0 đến 168.");
    }
    if (!Number.isInteger(minutes) || minutes < 0 || minutes > 59) {
      throw new Error("Số phút phải nằm trong khoảng 0 đến 59.");
    }
    if (deadlineMinutes <= 0) {
      throw new Error("Thời gian hoàn thành phải lớn hơn 0 phút.");
    }
    const normalizedName = normalizeSearchText(name);
    const duplicatedTemplate = state.workTemplates.find((template) => (
      template.id !== state.editingWorkTemplateId
      && normalizeSearchText(template.name || "") === normalizedName
    ));

    if (duplicatedTemplate) {
      throw new Error("Tên công việc này đã tồn tại trong danh sách.");
    }

    const adminName = state.profile.name || state.user.email || "Admin";

    setButtonLoading(els.saveWorkTemplateBtn, true, "Đang lưu...");

    if (state.editingWorkTemplateId) {
      await updateDoc(doc(db, "workTemplates", state.editingWorkTemplateId), {
        name,
        searchText: normalizedName,
        deadlineMinutes,
        updatedByUid: state.user.uid,
        updatedByName: adminName,
        updatedAt: serverTimestamp()
      });

      closeWorkTemplateModal();
      toast(`Đã cập nhật công việc “${name}” với thời gian ${formatMinutes(deadlineMinutes)}.`, "success");
    } else {
      const templateRef = doc(collection(db, "workTemplates"));
      await setDoc(templateRef, {
        id: templateRef.id,
        name,
        searchText: normalizedName,
        deadlineMinutes,
        createdByUid: state.user.uid,
        createdByName: adminName,
        createdAt: serverTimestamp(),
        updatedAt: null
      });

      closeWorkTemplateModal();
      toast(`Đã tạo công việc “${name}” với thời gian ${formatMinutes(deadlineMinutes)}.`, "success");
    }
  } catch (error) {
    console.error(error);
    toast(error.message || "Không tạo được công việc mẫu.", "error");
  } finally {
    setButtonLoading(els.saveWorkTemplateBtn, false);
  }
});

els.deleteWorkTemplateBtn?.addEventListener("click", async () => {
  if (!state.editingWorkTemplateId) return;
  if (!requirePermission("manageWorkTemplates", "Tài khoản của bạn chưa được cấp quyền xóa công việc mẫu.")) return;

  const template = state.workTemplates.find((item) => item.id === state.editingWorkTemplateId);
  const templateName = template?.name || "công việc này";
  const confirmed = window.confirm(`Bạn chắc chắn muốn xoá “${templateName}” khỏi Danh sách công việc?`);

  if (!confirmed) return;

  try {
    setButtonLoading(els.deleteWorkTemplateBtn, true, "Đang xoá...");
    await deleteDoc(doc(db, "workTemplates", state.editingWorkTemplateId));
    closeWorkTemplateModal();
    toast(`Đã xoá công việc “${templateName}”.`, "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không xoá được công việc mẫu.", "error");
  } finally {
    setButtonLoading(els.deleteWorkTemplateBtn, false);
  }
});

function renderEmployeeSelects() {
  const employeeOptions = employeeOptionsHtml();

  els.adminEmployeeFilter.innerHTML = `<option value="all">Tất cả nhân viên</option>${employeeOptions}`;
  els.adminEmployeeFilter.value = state.adminEmployeeFilter;

  // Nếu modal tạo phiếu đang mở, cập nhật lại danh sách nhân viên trong từng dòng
  // (giữ nguyên lựa chọn cũ nếu nhân viên đó vẫn còn trong danh sách).
  $$("#taskRowsContainer .row-assignee").forEach((select) => {
    const currentValue = select.value;
    select.innerHTML = `<option value="">Chờ chọn người</option>${employeeOptions}`;
    if (currentValue) select.value = currentValue;
  });

  if (state.reassignTaskId && els.reassignEmployeeModal && !els.reassignEmployeeModal.classList.contains("hidden")) {
    renderReassignEmployeeOptions(state.reassignTaskId);
  }
}

els.createEmployeeForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const canManageEmployeeAccounts = isAdminProfile() || hasPermission("manageEmployeeAccounts");
  if (!canManageEmployeeAccounts) {
    toast("Tài khoản của bạn chưa được cấp quyền tạo tài khoản nhân viên.", "error");
    return;
  }

  const button = $("#createEmployeeBtn");
  setButtonLoading(button, true, "Đang tạo...");

  const name = $("#employeeName").value.trim();
  const email = $("#employeeEmail").value.trim().toLowerCase();
  const password = $("#employeePassword").value;
  const requestedRole = els.staffAccountRole?.value || "employee";
  const role = isAdminProfile() && requestedRole === "supervisor" ? "supervisor" : "employee";
  const selectedEmployeeGroupId = role === "employee" ? String(els.employeeGroupSelect?.value || "") : "";
  const selectedEmployeeGroup = selectedEmployeeGroupId
    ? state.employeeGroups.find((group) => group.id === selectedEmployeeGroupId)
    : null;
  const permissions = role === "supervisor"
    ? readSupervisorPermissionChecklist(els.createSupervisorPermissionList)
    : null;

  if (selectedEmployeeGroupId && !selectedEmployeeGroup) {
    setButtonLoading(button, false);
    toast("Nhóm nhân viên đã chọn không còn tồn tại. Vui lòng chọn lại.", "error");
    return;
  }

  try {
    const sAuth = getSecondaryAuth();
    const credential = await createUserWithEmailAndPassword(sAuth, email, password);

    await updateProfile(credential.user, {
      displayName: name
    });

    const userData = {
      uid: credential.user.uid,
      name,
      email,
      role,
      createdByUid: state.user.uid,
      createdAt: serverTimestamp()
    };

    if (role === "employee") {
      userData.employeeGroupId = selectedEmployeeGroup?.id || "";
      userData.employeeGroupName = selectedEmployeeGroup?.name || "";
    }

    if (role === "supervisor") {
      userData.permissions = normalizeSupervisorPermissions(permissions);
      userData.permissionsUpdatedAt = serverTimestamp();
      userData.permissionsUpdatedByUid = state.user.uid;
      userData.permissionsUpdatedByName = state.profile?.name || state.user?.email || "Admin";
    }

    await setDoc(doc(db, "users", credential.user.uid), userData);
    await signOut(sAuth);

    els.createEmployeeForm.reset();
    renderSupervisorPermissionChecklist(els.createSupervisorPermissionList, {});
    updateCreateAccountRoleUI();

    toast(
      role === "supervisor"
        ? `Đã tạo Giám sát ${name} với ${getGrantedSupervisorPermissionCount({ role, permissions })} quyền.`
        : `Đã tạo Nhân viên ${name}.`,
      "success"
    );
  } catch (error) {
    console.error(error);
    toast(getFriendlyFirebaseError(error), "error");
  } finally {
    setButtonLoading(button, false);
    updateCreateAccountRoleUI();
  }
});

// =========================
// Quản lý các dòng công việc trong phiếu (task rows)
// =========================
let taskRowIdCounter = 0;
let photoRequirementTouched = false;
const taskRowWorkPhotos = new Map();

const LUNCH_BREAK_AUTO_TITLE = "Phiếu nghỉ trưa";
const HOTEL_AUTO_TITLE = "Làm hotel";
const SHIP_AUTO_TITLE = "Đi ship";
const CLEANING_AUTO_TITLE = "Dọn dẹp vệ sinh";
const LEGACY_LUNCH_BREAK_AUTO_TITLES = ["Nghỉ trưa", LUNCH_BREAK_AUTO_TITLE];
const LEGACY_HOTEL_AUTO_TITLES = ["Hotel", HOTEL_AUTO_TITLE];
const LEGACY_SHIP_AUTO_TITLES = [SHIP_AUTO_TITLE];
const LEGACY_CLEANING_AUTO_TITLES = [CLEANING_AUTO_TITLE];
const HOTEL_BASE_PET_COUNT = 10;
const HOTEL_SECONDS_PER_PET = 4 * 60 + 30;

function normalizeHotelPetCount(value) {
  const count = Math.floor(Number(value || 0));
  return Number.isFinite(count) && count > 0 ? count : 0;
}

function calculateHotelAllowedMinutes(petCount) {
  const count = normalizeHotelPetCount(petCount);
  if (!count) return 0;

  return (count * HOTEL_SECONDS_PER_PET) / 60;
}

function getHotelDailyBudget(dateKey) {
  const cleanDateKey = String(dateKey || "").trim();
  if (!cleanDateKey) return null;

  const budget = state.hotelDailyBudgets.find((item) => item.id === cleanDateKey || item.date === cleanDateKey);
  if (!budget) return null;

  const petCount = normalizeHotelPetCount(budget.petCount);
  const totalAllowedSeconds = Math.max(0, Math.round(Number(
    budget.totalAllowedSeconds ?? (petCount * HOTEL_SECONDS_PER_PET)
  ) || 0));
  const consumedSeconds = Math.max(0, Math.round(Number(budget.consumedSeconds || 0)));
  const totalRequiredPhotoCount = Math.max(0, Math.trunc(Number(
    budget.totalRequiredPhotoCount ?? (petCount + 10)
  ) || 0));
  const fallbackUploadedPhotoCount = state.tasks
    .filter((task) => isHotelTask(task) && getTaskDateValue(task) === cleanDateKey)
    .reduce((sum, task) => sum + getTaskValidPhotoCount(task), 0);
  const uploadedPhotoCount = Math.max(0, Math.trunc(Number(
    budget.uploadedPhotoCount ?? fallbackUploadedPhotoCount
  ) || 0));

  if (!petCount || !totalAllowedSeconds) return null;

  return {
    ...budget,
    id: cleanDateKey,
    date: cleanDateKey,
    petCount,
    totalAllowedSeconds,
    consumedSeconds,
    remainingSeconds: Math.max(0, totalAllowedSeconds - consumedSeconds),
    totalRequiredPhotoCount,
    uploadedPhotoCount,
    remainingRequiredPhotoCount: Math.max(0, totalRequiredPhotoCount - uploadedPhotoCount)
  };
}

async function requestOrphanHotelDailyBudgetCleanup(dateKeyInput) {
  const dateKey = String(dateKeyInput || "").trim();
  if (!isAdminProfile() || !state.adminTaskServerReady || !state.adminHotelDailyBudgetsServerReady || !getHotelDailyBudget(dateKey)) return;
  if (state.hotelBudgetCleanupPendingDates.has(dateKey)) return;

  const hasHotelTask = state.tasks.some((task) => (
    isHotelTask(task) && getTaskDateValue(task) === dateKey
  ));
  if (hasHotelTask) return;

  state.hotelBudgetCleanupPendingDates.add(dateKey);
  try {
    const response = await cleanupOrphanHotelDailyBudgetCallable({ dateKey });
    if (response.data?.deleted) {
      state.hotelDailyBudgets = state.hotelDailyBudgets.filter((budget) => (
        budget.id !== dateKey && budget.date !== dateKey
      ));
      state.hotelDailyReports = state.hotelDailyReports.filter((report) => (
        report.id !== dateKey && report.date !== dateKey
      ));
      syncAllHotelTaskRows();
      renderAdminTasks();
    }
  } catch (error) {
    console.warn(`Không tự dọn được dữ liệu Hotel ngày ${dateKey}:`, error);
  } finally {
    state.hotelBudgetCleanupPendingDates.delete(dateKey);
  }
}

function cleanupKnownOrphanHotelDailyBudgets() {
  if (!isAdminProfile() || !state.adminTaskServerReady || !state.adminHotelDailyBudgetsServerReady) return;

  state.hotelDailyBudgets.forEach((budget) => {
    const dateKey = String(budget.date || budget.id || "").trim();
    if (dateKey) void requestOrphanHotelDailyBudgetCleanup(dateKey);
  });
}

function formatHotelDuration(totalMinutes = 0) {
  const totalSeconds = Math.max(0, Math.round((Number(totalMinutes) || 0) * 60));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [];

  if (hours) parts.push(`${hours} giờ`);
  if (minutes) parts.push(`${minutes} phút`);
  if (seconds) parts.push(`${seconds} giây`);

  return parts.join(" ") || "0 phút";
}

function setHotelDurationInputsLocked(row, locked) {
  if (!row) return;

  row.classList.toggle("is-hotel-duration-locked", Boolean(locked));
  [row.querySelector(".row-hours"), row.querySelector(".row-minutes")].forEach((input) => {
    if (!input) return;
    input.readOnly = Boolean(locked || input.dataset.templateLocked === "true");
    input.setAttribute("aria-readonly", String(input.readOnly));
    input.classList.toggle("is-hotel-duration-locked", Boolean(locked));
    if (locked) {
      input.title = "Thời gian Hotel được hệ thống tự tính và không thể chỉnh sửa.";
    } else if (!input.dataset.templateLocked) {
      input.removeAttribute("title");
    }
  });
}

function syncHotelRowControls(row) {
  if (!row) return;

  const hotelCheckbox = row.querySelector(".row-hotel");
  const hotelPetBox = row.querySelector(".hotel-pet-box");
  const hotelPetCountInput = row.querySelector(".row-hotel-pet-count");
  const hotelTimePreview = row.querySelector(".hotel-time-preview");
  const taskDate = row.querySelector(".row-date")?.value || "";
  const hoursInput = row.querySelector(".row-hours");
  const minutesInput = row.querySelector(".row-minutes");

  if (!hotelCheckbox?.checked) {
    hotelPetBox?.classList.add("hidden");
    row.classList.remove("has-existing-hotel-budget");
    delete row.dataset.hotelTotalAllowedSeconds;
    delete row.dataset.hotelRemainingSeconds;
    if (hotelPetCountInput) {
      hotelPetCountInput.readOnly = false;
      hotelPetCountInput.removeAttribute("aria-readonly");
      hotelPetCountInput.removeAttribute("title");
    }
    if (minutesInput) minutesInput.step = "1";
    setHotelDurationInputsLocked(row, false);
    syncHotelPhotoRequirementControls();
    return;
  }

  hotelPetBox?.classList.remove("hidden");
  if (!hotelPetCountInput || !hoursInput || !minutesInput) return;

  const dailyBudget = getHotelDailyBudget(taskDate);
  const budgetLocked = Boolean(dailyBudget);
  const petCount = dailyBudget?.petCount || normalizeHotelPetCount(hotelPetCountInput.value);

  if (budgetLocked) {
    hotelPetCountInput.value = String(dailyBudget.petCount);
  }

  hotelPetCountInput.readOnly = budgetLocked;
  hotelPetCountInput.setAttribute("aria-readonly", String(budgetLocked));
  hotelPetCountInput.title = budgetLocked
    ? "Số lượng bé đã được chốt từ Phiếu Hotel đầu tiên trong ngày này."
    : "Nhập số lượng bé đang ở Hotel để hệ thống tự tính thời gian.";
  row.classList.toggle("has-existing-hotel-budget", budgetLocked);

  const totalAllowedSeconds = dailyBudget?.totalAllowedSeconds
    || (petCount * HOTEL_SECONDS_PER_PET);
  const remainingSeconds = dailyBudget?.remainingSeconds ?? totalAllowedSeconds;

  row.dataset.hotelTotalAllowedSeconds = String(totalAllowedSeconds || 0);
  row.dataset.hotelRemainingSeconds = String(remainingSeconds || 0);

  const durationMinutes = Math.max(0, remainingSeconds / 60);
  hoursInput.value = Math.floor(durationMinutes / 60);
  minutesInput.value = Number((durationMinutes % 60).toFixed(2));
  minutesInput.step = "0.01";
  minutesInput.max = "59.99";
  setHotelDurationInputsLocked(row, true);

  if (hotelTimePreview) {
    if (!petCount) {
      hotelTimePreview.innerHTML = "Nhập <strong>Số lượng bé</strong> để hệ thống tính thời gian Hotel.";
    } else if (budgetLocked) {
      hotelTimePreview.innerHTML = `Số lượng bé đã khóa: <strong>${petCount} bé</strong> • Thời gian còn lại làm Hotel: <strong>${escapeHtml(formatHotelDuration(remainingSeconds / 60))}</strong>.`;
    } else {
      hotelTimePreview.innerHTML = `${petCount} bé × 4 phút 30 giây = <strong>${escapeHtml(formatHotelDuration(totalAllowedSeconds / 60))}</strong>. Thời gian này được khóa tự động.`;
    }
  }
  syncHotelPhotoRequirementControls();
}

function syncAllHotelTaskRows() {
  $$("#taskRowsContainer .task-row").forEach((row) => syncHotelRowControls(row));
}

function isAutoSpecialTitle(value, titles) {
  return titles.includes(String(value || "").trim());
}

function setWorkOrderNameForSpecialTask(autoName) {
  if (!els.workOrderName) return;
  els.workOrderName.value = autoName;
}

function clearWorkOrderNameIfAutoSpecial(autoTitles) {
  if (!els.workOrderName) return;
  if (isAutoSpecialTitle(els.workOrderName.value, autoTitles)) {
    els.workOrderName.value = "";
  }
}

function createTaskRowElement(prefill = null) {
  taskRowIdCounter += 1;
  const rowId = `row-${taskRowIdCounter}`;

  const wrapper = document.createElement("div");
  wrapper.className = "task-row";
  wrapper.dataset.rowId = rowId;
  if (prefill?.taskId) wrapper.dataset.taskId = prefill.taskId;
  if (prefill?.isHotel && Number(prefill?.deadlineMinutes || 0) > 0) {
    wrapper.dataset.originalHotelDeadlineMinutes = String(prefill.deadlineMinutes);
  }

  wrapper.innerHTML = `
    <div class="task-row-head">
      <button type="button" class="task-row-toggle" data-action="toggle-task-row" aria-expanded="true" aria-label="Thu gọn công việc này">
        <strong>Công việc</strong>
        <span class="task-row-summary-title">Chưa đặt tên công việc</span>
        <span class="task-row-toggle-icon" aria-hidden="true">⌃</span>
      </button>
      <div class="task-row-head-actions">
        <span class="task-row-visual-badge" aria-hidden="true">Nội dung</span>
        <button type="button" class="icon-btn small task-row-remove-btn" data-action="remove-task-row" data-row-id="${rowId}" aria-label="Xóa công việc này" title="Xóa công việc này">×</button>
      </div>
    </div>
    <div class="task-work-photo-actions">
      <button type="button" class="btn success small" data-action="upload-work-photos" data-row-id="${rowId}">Đăng ảnh CV</button>
      <button type="button" class="btn ghost small work-photo-view-btn hidden" data-action="view-work-photos" data-row-id="${rowId}">Ảnh CV (0)</button>
      <span class="task-work-photo-note">Ảnh hướng dẫn, mẫu hoặc yêu cầu cần thực hiện.</span>
    </div>
    <label class="task-row-field task-row-title-field">
      <span class="task-field-label">Tên công việc</span>
      <input type="text" class="row-title" list="workTemplateOptions" placeholder="Ví dụ: Dọn phòng khách sạn mèo" required />
    </label>
    <p class="small-note task-template-title-note hidden">Chưa chọn Loại công việc: hãy chọn đúng tên trong Danh sách công việc.</p>
    <label class="task-row-field task-row-description-field">
      <span class="task-field-label">Mô tả công việc <span class="optional-label">(không bắt buộc)</span></span>
      <textarea class="row-description" rows="3" placeholder="Có thể bỏ trống hoặc ghi rõ yêu cầu, tiêu chuẩn hoàn thành..."></textarea>
    </label>
    <div class="two-col task-row-schedule-grid">
      <label class="task-row-field">
        <span class="task-field-label">Ngày giao việc</span>
        <input type="date" class="row-date" required />
      </label>
      <label class="task-row-field">
        <span class="task-field-label">Người được giao <span class="optional-label">(có thể chọn sau)</span></span>
        <select class="row-assignee">
          <option value="">Chờ chọn người</option>
          ${employeeOptionsHtml()}
        </select>
      </label>
    </div>
    <div class="task-type-section">
      <span class="task-field-label">Loại công việc</span>
      <div class="task-type-options" role="group" aria-label="Loại công việc">
        <label class="checkbox-line lunch-break-line">
          <input type="checkbox" class="row-lunch-break" />
          <span>Nghỉ trưa</span>
        </label>
        <label class="checkbox-line hotel-line">
          <input type="checkbox" class="row-hotel" />
          <span>Hotel</span>
        </label>
        <label class="checkbox-line ship-line">
          <input type="checkbox" class="row-ship" />
          <span>Ship (CV khác)</span>
        </label>
        <label class="checkbox-line cleaning-line">
          <input type="checkbox" class="row-cleaning" />
          <span>Dọn dẹp vệ sinh</span>
        </label>
      </div>
    </div>
    <p class="small-note task-type-note lunch-break-note hidden">Phiếu Nghỉ trưa tối đa 30 phút. Mỗi nhân viên chỉ được có 1 phiếu Nghỉ trưa đang chạy.</p>
    <p class="small-note task-type-note hotel-note hidden">Phiếu Hotel sẽ áp dụng đúng cài đặt đăng hình của Admin ở bên dưới. <strong>Thời gian quy định dọn dẹp chuồng, vệ sinh chung, rửa chén, nấu cơm cho mỗi bé là 4 phút 30 giây.</strong></p>
    <div class="hotel-pet-box hidden">
      <label class="task-row-field">
        <span class="task-field-label">Số lượng bé</span>
        <input type="number" class="row-hotel-pet-count" min="1" max="500" step="1" inputmode="numeric" placeholder="Nhập số lượng bé đang ở Hotel" />
      </label>
      <p class="small-note hotel-time-preview">Nhập <strong>Số lượng bé</strong> để hệ thống tính thời gian Hotel.</p>
    </div>
    <div class="two-col task-row-duration-grid">
      <label class="task-row-field">
        <span class="task-field-label">Số giờ</span>
        <div class="duration-input-shell">
          <input type="number" class="row-hours" min="0" max="168" value="0" required />
          <span aria-hidden="true">giờ</span>
        </div>
      </label>
      <label class="task-row-field">
        <span class="task-field-label">Số phút</span>
        <div class="duration-input-shell">
          <input type="number" class="row-minutes" min="0" max="59" value="30" required />
          <span aria-hidden="true">phút</span>
        </div>
      </label>
    </div>
  `;

  const dateInput = wrapper.querySelector(".row-date");
  wrapper.querySelector(".row-title").required = !["schedule", "scheduled-draft-edit"].includes(state.taskModalMode);
  // Không dùng valueAsDate vì input date đọc ngày theo UTC, dễ bị lùi 1 ngày
  // khi máy người dùng ở múi giờ Việt Nam và mở form sau nửa đêm.
  dateInput.value = prefill?.taskDate || todayInputValue();

  if (prefill) {
    taskRowWorkPhotos.set(rowId, Array.isArray(prefill.workPhotos) ? prefill.workPhotos.slice() : []);
    wrapper.querySelector(".row-title").value = prefill.title || "";
    if (prefill.title && !prefill.isLunchBreak && !prefill.isHotel && !prefill.isShip && !prefill.isCleaning) {
      wrapper.dataset.legacyUntypedTitle = String(prefill.title).trim();
    }
    const originalShipMinutes = Number(prefill.hours || 0) * 60 + Number(prefill.minutes || 0);
    if (prefill.isShip && prefill.title && !findWorkTemplateByName(prefill.title)
      && originalShipMinutes > 0 && originalShipMinutes !== 5) {
      wrapper.dataset.legacyCustomShipTitle = String(prefill.title).trim();
      wrapper.dataset.legacyCustomShipDeadlineMinutes = String(originalShipMinutes);
    }
    wrapper.querySelector(".row-description").value = prefill.description || "";
    wrapper.querySelector(".row-hours").value = Number.isFinite(prefill.hours) ? prefill.hours : 0;
    wrapper.querySelector(".row-minutes").value = Number.isFinite(prefill.minutes) ? prefill.minutes : 30;

    if (prefill.assignedToUid) {
      wrapper.querySelector(".row-assignee").value = prefill.assignedToUid;
    }

    if (prefill.isLunchBreak) {
      wrapper.querySelector(".row-lunch-break").checked = true;
    }

    if (prefill.isHotel) {
      wrapper.querySelector(".row-hotel").checked = true;
      wrapper.querySelector(".row-hotel-pet-count").value = normalizeHotelPetCount(prefill.hotelPetCount) || "";
    }

    if (prefill.isShip) {
      wrapper.querySelector(".row-ship").checked = true;
    }
  }

  if (!taskRowWorkPhotos.has(rowId)) taskRowWorkPhotos.set(rowId, []);
  syncLunchBreakRowControls(wrapper);
  syncWorkTemplateDurationLock(wrapper, { applyDuration: true });
  syncHotelRowControls(wrapper);
  syncTaskRowSummary(wrapper);
  syncTaskRowWorkPhotoButtons(wrapper);
  return wrapper;
}

function getTaskRowFallbackTitle(row) {
  const rowNumber = row?.querySelector(".task-row-head strong")?.textContent?.trim() || "Công việc";
  return `${rowNumber} (chưa đặt tên)`;
}

function syncTaskRowSummary(row) {
  if (!row) return;

  const title = row.querySelector(".row-title")?.value?.trim();
  const summary = row.querySelector(".task-row-summary-title");
  if (summary) summary.textContent = title || getTaskRowFallbackTitle(row);
}

function setTaskRowCollapsed(row, collapsed) {
  if (!row) return;

  const isCollapsed = Boolean(collapsed);
  row.classList.toggle("is-collapsed", isCollapsed);

  const toggle = row.querySelector('[data-action="toggle-task-row"]');
  if (toggle) {
    toggle.setAttribute("aria-expanded", String(!isCollapsed));
    toggle.setAttribute("aria-label", isCollapsed ? "Mở công việc này để chỉnh sửa" : "Thu gọn công việc này");
  }

  const icon = row.querySelector(".task-row-toggle-icon");
  if (icon) icon.textContent = isCollapsed ? "⌄" : "⌃";

  syncTaskRowSummary(row);
}

function activateTaskRow(row, { focusTitle = false, scrollIntoView = false } = {}) {
  if (!row) return;

  $$("#taskRowsContainer .task-row").forEach((taskRow) => {
    setTaskRowCollapsed(taskRow, taskRow !== row);
  });
  syncHotelPhotoRequirementControls();

  if (scrollIntoView) {
    requestAnimationFrame(() => {
      row.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  if (focusTitle) {
    requestAnimationFrame(() => {
      row.querySelector(".row-title")?.focus({ preventScroll: true });
    });
  }
}

function addTaskRow({ focusTitle = false, scrollIntoView = false } = {}) {
  const row = createTaskRowElement();
  els.taskRowsContainer.appendChild(row);
  if (["schedule", "scheduled-draft-edit"].includes(state.taskModalMode)) {
    const assignee = row.querySelector(".row-assignee");
    if (assignee) {
      assignee.value = "";
      assignee.disabled = true;
    }
    const dateInput = row.querySelector(".row-date");
    if (dateInput) {
      dateInput.value = els.scheduledWorkOrderDate?.value || todayInputValue();
      dateInput.disabled = true;
    }
    if (state.taskModalMode === "scheduled-draft-edit") {
      row.querySelector(".row-hotel").disabled = true;
      row.querySelector(".row-hotel-pet-count").disabled = true;
    }
  }
  updateTaskRowHeadings();
  activateTaskRow(row, { focusTitle, scrollIntoView });
  syncPhotoRequirementDefaultFromTaskTypes();
  return row;
}

function removeTaskRow(rowId) {
  const rows = $$("#taskRowsContainer .task-row");
  if (rows.length <= 1) {
    toast("Phiếu cần có ít nhất 1 công việc.", "error");
    return;
  }

  const row = els.taskRowsContainer.querySelector(`[data-row-id="${rowId}"]`);
  if (state.taskModalMode === "scheduled-draft-edit"
    && (row?.querySelector(".row-hotel")?.checked || (taskRowWorkPhotos.get(rowId) || []).length)) {
    toast("Không thể bỏ công việc Hotel hoặc công việc có ảnh đã lưu.", "error");
    return;
  }
  const rowToActivate = row?.nextElementSibling || row?.previousElementSibling || null;
  row?.remove();
  taskRowWorkPhotos.delete(rowId);
  updateTaskRowHeadings();
  if (rowToActivate?.classList?.contains("task-row")) activateTaskRow(rowToActivate);
  syncPhotoRequirementDefaultFromTaskTypes();
}

function updateTaskRowHeadings() {
  const rows = $$("#taskRowsContainer .task-row");

  rows.forEach((row, index) => {
    row.querySelector(".task-row-head strong").textContent = `Công việc #${index + 1}`;
    syncTaskRowSummary(row);
  });

  // Chỉ cho xóa khi có nhiều hơn 1 dòng.
  rows.forEach((row) => {
    const removeBtn = row.querySelector('[data-action="remove-task-row"]');
    if (removeBtn) removeBtn.classList.toggle("hidden", rows.length <= 1);
  });
}

function syncLunchBreakRowControls(row, changedInput = null) {
  if (!row) return;

  const lunchCheckbox = row.querySelector(".row-lunch-break");
  const hotelCheckbox = row.querySelector(".row-hotel");
  const shipCheckbox = row.querySelector(".row-ship");
  const cleaningCheckbox = row.querySelector(".row-cleaning");
  const hoursInput = row.querySelector(".row-hours");
  const minutesInput = row.querySelector(".row-minutes");
  const titleInput = row.querySelector(".row-title");
  const lunchNote = row.querySelector(".lunch-break-note");
  const hotelNote = row.querySelector(".hotel-note");

  const lunchChanged = Boolean(changedInput?.matches?.(".row-lunch-break"));
  const hotelChanged = Boolean(changedInput?.matches?.(".row-hotel"));
  const shipChanged = Boolean(changedInput?.matches?.(".row-ship"));
  const cleaningChanged = Boolean(changedInput?.matches?.(".row-cleaning"));

  // Các loại checkbox đặc biệt không được chọn cùng lúc để tránh tự điền nhầm tên phiếu/công việc.
  if (lunchChanged && lunchCheckbox?.checked) {
    if (hotelCheckbox) hotelCheckbox.checked = false;
    if (shipCheckbox) shipCheckbox.checked = false;
    if (cleaningCheckbox) cleaningCheckbox.checked = false;
  }

  if (hotelChanged && hotelCheckbox?.checked) {
    if (lunchCheckbox) lunchCheckbox.checked = false;
    if (shipCheckbox) shipCheckbox.checked = false;
    if (cleaningCheckbox) cleaningCheckbox.checked = false;
  }

  if (shipChanged && shipCheckbox?.checked) {
    if (lunchCheckbox) lunchCheckbox.checked = false;
    if (hotelCheckbox) hotelCheckbox.checked = false;
    if (cleaningCheckbox) cleaningCheckbox.checked = false;
  }

  if (cleaningChanged && cleaningCheckbox?.checked) {
    if (lunchCheckbox) lunchCheckbox.checked = false;
    if (hotelCheckbox) hotelCheckbox.checked = false;
    if (shipCheckbox) shipCheckbox.checked = false;
  }

  if (lunchChanged && titleInput) {
    if (lunchCheckbox?.checked) {
      titleInput.value = LUNCH_BREAK_AUTO_TITLE;
      setWorkOrderNameForSpecialTask(LUNCH_BREAK_AUTO_TITLE);
    } else if (isAutoSpecialTitle(titleInput.value, LEGACY_LUNCH_BREAK_AUTO_TITLES)) {
      titleInput.value = "";
      clearWorkOrderNameIfAutoSpecial(LEGACY_LUNCH_BREAK_AUTO_TITLES);
    }
  }

  if (hotelChanged && titleInput) {
    if (hotelCheckbox?.checked) {
      titleInput.value = HOTEL_AUTO_TITLE;
      setWorkOrderNameForSpecialTask(HOTEL_AUTO_TITLE);
    } else if (isAutoSpecialTitle(titleInput.value, LEGACY_HOTEL_AUTO_TITLES)) {
      titleInput.value = "";
      clearWorkOrderNameIfAutoSpecial(LEGACY_HOTEL_AUTO_TITLES);
    }
  }

  if (shipChanged) {
    if (shipCheckbox?.checked) {
      setWorkOrderNameForSpecialTask(SHIP_AUTO_TITLE);
    } else {
      clearWorkOrderNameIfAutoSpecial(LEGACY_SHIP_AUTO_TITLES);
    }
  }

  if (cleaningChanged && titleInput) {
    if (cleaningCheckbox?.checked) {
      titleInput.value = CLEANING_AUTO_TITLE;
      setWorkOrderNameForSpecialTask(CLEANING_AUTO_TITLE);
    } else if (isAutoSpecialTitle(titleInput.value, LEGACY_CLEANING_AUTO_TITLES)) {
      titleInput.value = "";
      clearWorkOrderNameIfAutoSpecial(LEGACY_CLEANING_AUTO_TITLES);
    }
  }

  const isLunch = Boolean(lunchCheckbox?.checked);
  const isHotel = Boolean(hotelCheckbox?.checked);

  lunchNote?.classList.toggle("hidden", !isLunch);
  hotelNote?.classList.toggle("hidden", !isHotel);
  if (!hoursInput || !minutesInput) return;

  if (isLunch) {
    if (!titleInput.value.trim()) titleInput.value = LUNCH_BREAK_AUTO_TITLE;

    const totalMinutes = (Number(hoursInput.value || 0) * 60) + Number(minutesInput.value || 0);
    const nextMinutes = Math.min(Math.max(totalMinutes || 30, 1), LUNCH_BREAK_MAX_MINUTES_PER_DAY);

    hoursInput.value = 0;
    hoursInput.max = 0;
    minutesInput.min = 1;
    minutesInput.max = LUNCH_BREAK_MAX_MINUTES_PER_DAY;
    minutesInput.value = nextMinutes;
    return;
  }

  if (isHotel) {
    if (!titleInput.value.trim()) titleInput.value = HOTEL_AUTO_TITLE;

    hoursInput.max = 168;
    minutesInput.min = 0;
    minutesInput.max = 59.99;
    syncHotelRowControls(row);
    return;
  }

  syncHotelRowControls(row);

  if (cleaningCheckbox?.checked && titleInput && !titleInput.value.trim()) {
    titleInput.value = CLEANING_AUTO_TITLE;
  }

  hoursInput.max = 168;
  minutesInput.min = 0;
  minutesInput.max = 59;
  if (Number(minutesInput.value || 0) < 0) minutesInput.value = 0;
}
function resetTaskRows() {
  taskRowWorkPhotos.clear();
  els.taskRowsContainer.innerHTML = "";
  addTaskRow();
}

function setPhotoRequirementChecked(checked) {
  if (!els.photoRequiredCheckbox || !els.requiredPhotoCount) return;

  els.photoRequiredCheckbox.checked = Boolean(checked);
  els.requiredPhotoCount.disabled = !Boolean(checked);

  if (checked && Number(els.requiredPhotoCount.value || 0) <= 0) {
    els.requiredPhotoCount.value = 10;
  }
}

function hasSelectedHotelTaskRow() {
  return $$("#taskRowsContainer .row-hotel").some((checkbox) => checkbox.checked);
}

function isScheduledWorkOrderPhotoRequirementLockedInEditor() {
  if (!state.editingWorkOrderId) return false;
  return state.workOrders.some((workOrder) => (
    workOrder.id === state.editingWorkOrderId
    && workOrder.scheduledWorkOrder === true
  ));
}

function getSelectedHotelPhotoRequirement() {
  const hotelRows = $$("#taskRowsContainer .task-row").filter((row) => (
    row.querySelector(".row-hotel")?.checked
  ));
  const row = hotelRows.find((item) => !item.classList.contains("is-collapsed")) || hotelRows[0] || null;
  if (!row) return null;

  const dateKey = String(row.querySelector(".row-date")?.value || "").trim();
  const dailyBudget = getHotelDailyBudget(dateKey);
  const petCount = dailyBudget?.petCount
    || normalizeHotelPetCount(row.querySelector(".row-hotel-pet-count")?.value);
  const totalRequiredPhotoCount = dailyBudget?.totalRequiredPhotoCount
    || (petCount > 0 ? petCount + 10 : 0);
  const uploadedPhotoCount = dailyBudget?.uploadedPhotoCount || 0;

  return {
    dateKey,
    petCount,
    totalRequiredPhotoCount,
    uploadedPhotoCount,
    remainingRequiredPhotoCount: Math.max(0, totalRequiredPhotoCount - uploadedPhotoCount)
  };
}

function syncHotelPhotoRequirementControls() {
  const hasHotel = hasSelectedHotelTaskRow();
  const scheduledPhotoLock = isScheduledWorkOrderPhotoRequirementLockedInEditor();
  const requirement = hasHotel ? getSelectedHotelPhotoRequirement() : null;

  els.hotelPhotoRequirementBox?.classList.toggle("hidden", !hasHotel);
  els.photoRequirementBox?.classList.toggle("is-disabled-by-hotel", hasHotel || scheduledPhotoLock);
  if (els.photoRequiredCheckbox) {
    els.photoRequiredCheckbox.disabled = hasHotel || scheduledPhotoLock;
    if (hasHotel) els.photoRequiredCheckbox.checked = false;
  }
  if (els.requiredPhotoCount) {
    els.requiredPhotoCount.disabled = hasHotel || scheduledPhotoLock || !els.photoRequiredCheckbox?.checked;
  }
  if (els.hotelPhotoRequiredCheckbox) els.hotelPhotoRequiredCheckbox.checked = hasHotel;

  if (!hasHotel) return;

  const petCount = requirement?.petCount || 0;
  const totalCount = requirement?.totalRequiredPhotoCount || 0;
  const uploadedCount = requirement?.uploadedPhotoCount || 0;
  const remainingCount = requirement?.remainingRequiredPhotoCount || 0;
  if (els.hotelRequiredPhotoCount) els.hotelRequiredPhotoCount.value = String(remainingCount);
  if (!els.hotelPhotoRequirementNote) return;

  if (!petCount) {
    els.hotelPhotoRequirementNote.innerHTML = '<span aria-hidden="true">ⓘ</span> Nhập <strong>Số lượng bé</strong> để hệ thống tự tính hạn mức ảnh Hotel.';
    return;
  }

  const progressText = uploadedCount > 0
    ? ` Đã đăng tổng ${uploadedCount}/${totalCount} hình hợp lệ; Phiếu tiếp theo còn bắt buộc ${remainingCount} hình.`
    : ` Tổng số lượng hình gửi bắt buộc: ${totalCount} hình.`;
  els.hotelPhotoRequirementNote.innerHTML = `<span aria-hidden="true">ⓘ</span> Chụp 10 hình ảnh không gian trong phòng, hành lang, ban công khu vực chó mèo Hotel; chụp ${petCount} chuồng các bé đang ở.${progressText}`;
}

function syncPhotoRequirementDefaultFromTaskTypes() {
  if (!hasSelectedHotelTaskRow() && !photoRequirementTouched) {
    setPhotoRequirementChecked(false);
  }
  syncHotelPhotoRequirementControls();
}

function resetPhotoRequirementControls() {
  photoRequirementTouched = false;
  if (els.requiredPhotoCount) {
    els.requiredPhotoCount.value = 10;
  }
  // Mặc định không bắt buộc đăng hình cho công việc thường.
  setPhotoRequirementChecked(false);
  syncHotelPhotoRequirementControls();
}

function setPhotoRequirementControlsFromTask(task = null) {
  if (!els.photoRequiredCheckbox || !els.requiredPhotoCount) return;

  const required = task ? Boolean(task.photoRequired) : false;
  const count = task ? getTaskRequiredPhotoCount(task) : 10;

  photoRequirementTouched = Boolean(task);
  els.requiredPhotoCount.value = required ? Math.max(1, count) : 10;
  setPhotoRequirementChecked(required);
  syncHotelPhotoRequirementControls();
}

function readPhotoRequirementOptions() {
  const required = !hasSelectedHotelTaskRow() && Boolean(els.photoRequiredCheckbox?.checked);
  const count = required ? Number(els.requiredPhotoCount?.value || 0) : 0;

  return {
    photoRequired: required,
    requiredPhotoCount: required ? count : 0
  };
}

function validatePhotoRequirementOptions(options) {
  if (!options.photoRequired) return null;

  if (!Number.isInteger(options.requiredPhotoCount) || options.requiredPhotoCount <= 0) {
    return "Vui lòng nhập số lượng hình cần gửi lớn hơn 0.";
  }

  if (options.requiredPhotoCount > 100) {
    return "Số lượng hình cần gửi tối đa là 100 hình cho mỗi công việc.";
  }

  return null;
}

els.photoRequiredCheckbox?.addEventListener("change", () => {
  photoRequirementTouched = true;
  setPhotoRequirementChecked(Boolean(els.photoRequiredCheckbox.checked));
});

els.addTaskRowBtn.addEventListener("click", () => {
  addTaskRow({ focusTitle: true, scrollIntoView: true });
});

els.taskRowsContainer.addEventListener("click", async (event) => {
  const uploadWorkPhotoButton = event.target.closest('[data-action="upload-work-photos"]');
  if (uploadWorkPhotoButton) {
    await openWorkPhotoUploadPicker(uploadWorkPhotoButton.dataset.rowId, uploadWorkPhotoButton);
    return;
  }

  const viewWorkPhotoButton = event.target.closest('[data-action="view-work-photos"]');
  if (viewWorkPhotoButton) {
    openWorkPhotoManager({ rowId: viewWorkPhotoButton.dataset.rowId });
    return;
  }

  const removeButton = event.target.closest('[data-action="remove-task-row"]');
  if (removeButton) {
    removeTaskRow(removeButton.dataset.rowId);
    return;
  }

  const toggleButton = event.target.closest('[data-action="toggle-task-row"]');
  if (toggleButton) {
    const row = toggleButton.closest(".task-row");
    if (!row) return;

    if (row.classList.contains("is-collapsed")) {
      activateTaskRow(row, { scrollIntoView: true });
    } else {
      setTaskRowCollapsed(row, true);
    }
    return;
  }

  const collapsedRow = event.target.closest(".task-row.is-collapsed");
  if (collapsedRow) activateTaskRow(collapsedRow, { scrollIntoView: true });
});

els.taskRowsContainer.addEventListener("focusin", (event) => {
  const row = event.target.closest(".task-row");
  if (row) activateTaskRow(row);
});

els.taskRowsContainer.addEventListener("input", (event) => {
  const row = event.target.closest(".task-row");
  if (!row) return;

  if (event.target.matches(".row-hotel-pet-count")) {
    syncHotelRowControls(row);
  }

  if (event.target.matches(".row-title")) {
    syncTaskRowSummary(row);
    syncWorkTemplateDurationLock(row, { applyDuration: true });
  }
});

els.taskRowsContainer.addEventListener("change", (event) => {
  const row = event.target.closest(".task-row");
  if (!row) return;

  if (event.target.matches(".row-lunch-break, .row-hotel, .row-ship, .row-cleaning, .row-hours, .row-minutes, .row-date, .row-hotel-pet-count")) {
    syncLunchBreakRowControls(row, event.target);
    syncWorkTemplateDurationLock(row, { applyDuration: true });
    syncHotelRowControls(row);
    syncTaskRowSummary(row);

    if (event.target.matches(".row-lunch-break, .row-hotel, .row-ship, .row-cleaning")) {
      syncPhotoRequirementDefaultFromTaskTypes();
    }
  }

  const titleInput = event.target.closest(".row-title");
  if (!titleInput) return;

  const template = syncWorkTemplateDurationLock(row, { applyDuration: true });
  syncLunchBreakRowControls(row);
  syncWorkTemplateDurationLock(row, { applyDuration: true });
  syncTaskRowSummary(row);

  if (template) {
    toast(
      `Đã áp dụng và khóa thời gian ${formatMinutes(Number(template.deadlineMinutes || 0))} theo Danh sách công việc “${template.name}”.`,
      "success"
    );
  }
});

function syncScheduledTaskRowDates() {
  if (!["schedule", "scheduled-draft-edit"].includes(state.taskModalMode)) return;
  const scheduledDate = els.scheduledWorkOrderDate?.value || todayInputValue();
  $$("#taskRowsContainer .row-date").forEach((dateInput) => {
    dateInput.value = scheduledDate;
    dateInput.disabled = true;
  });
}

function updateScheduledWorkOrderEditorControls() {
  const editingSchedule = Boolean(state.editingScheduledWorkOrderId);
  if (els.scheduleWorkOrderBtn) {
    els.scheduleWorkOrderBtn.textContent = editingSchedule
      ? "💾 Lưu thay đổi lịch"
      : "🗓 Xác nhận lên lịch";
  }
  if (els.viewScheduledWorkOrdersBtn) {
    els.viewScheduledWorkOrdersBtn.textContent = editingSchedule
      ? "← Quay lại danh sách"
      : "📋 Xem lịch";
  }
  els.viewScheduledWorkOrdersHeaderBtn?.classList.toggle("hidden", state.taskModalMode !== "schedule" || editingSchedule);
}

function setTaskModalMode(mode = "create") {
  const editingScheduledDraft = mode === "scheduled-draft-edit";
  const scheduleMode = mode === "schedule" || editingScheduledDraft;
  state.taskModalMode = scheduleMode ? mode : "create";
  els.taskModal?.classList.toggle("is-schedule-mode", scheduleMode);
  els.taskModal?.classList.toggle("is-scheduled-draft-edit", editingScheduledDraft);
  if (els.taskModal) {
    els.taskModal.setAttribute("role", scheduleMode ? "main" : "dialog");
    if (scheduleMode) els.taskModal.removeAttribute("aria-modal");
    else els.taskModal.setAttribute("aria-modal", "true");
  }
  const closeButton = els.taskModal?.querySelector(".task-create-close-btn");
  if (closeButton) {
    closeButton.textContent = scheduleMode ? "←" : "×";
    closeButton.setAttribute("aria-label", scheduleMode
      ? (state.editingScheduledWorkOrderId ? "Quay lại danh sách lịch" : "Quay lại trang quản lý")
      : "Đóng");
  }
  const subtitle = els.taskModal?.querySelector(".task-create-subtitle");
  if (subtitle) {
    subtitle.textContent = editingScheduledDraft
      ? "Chỉnh sửa nội dung Phiếu hiện tại trước khi giao nhóm. Lịch lặp, ngày giao, người được giao, ảnh CV và hạn mức Hotel đã lưu được giữ nguyên."
      : "Nhập thông tin Phiếu và các công việc cần giao.";
  }
  els.scheduledWorkOrderConfig?.classList.toggle("hidden", !scheduleMode);
  els.saveDraftBtn?.classList.toggle("hidden", scheduleMode);
  els.createTaskBtn?.classList.toggle("hidden", scheduleMode);
  els.viewScheduledWorkOrdersBtn?.classList.toggle("hidden", mode !== "schedule");
  els.scheduleWorkOrderBtn?.classList.toggle("hidden", mode !== "schedule");
  els.cancelScheduledDraftEditBtn?.classList.toggle("hidden", !editingScheduledDraft);
  els.saveScheduledDraftEditBtn?.classList.toggle("hidden", !editingScheduledDraft);

  [els.scheduledWorkOrderDate, els.scheduledWorkOrderGroup, els.scheduledWorkOrderCountdownMinutes,
    els.scheduledWorkOrderRepeatMode, els.scheduledWorkOrderEditDeletePolicy, els.scheduledWorkOrderTimePickerBtn]
    .forEach((control) => { if (control) control.disabled = editingScheduledDraft; });
  scheduledTimeSegments().forEach((segment) => { segment.contentEditable = String(!editingScheduledDraft); });
  els.scheduledWorkOrderConfig?.setAttribute("aria-disabled", String(editingScheduledDraft));

  $$("#taskRowsContainer .row-assignee").forEach((select) => {
    if (scheduleMode) select.value = "";
    select.disabled = scheduleMode;
  });
  $$("#taskRowsContainer .row-title").forEach((input) => {
    input.required = !scheduleMode;
  });
  $$("#taskRowsContainer .row-date").forEach((dateInput) => {
    dateInput.disabled = scheduleMode;
  });
  $$("#taskRowsContainer .row-hotel, #taskRowsContainer .row-hotel-pet-count").forEach((control) => {
    control.disabled = editingScheduledDraft;
  });
  if (scheduleMode) syncScheduledTaskRowDates();
  updateScheduledWorkOrderEditorControls();
}

function localDateTimeInputValues(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return {
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  };
}

function normalize24HourTimeValue(value) {
  const raw = String(value || "").trim();
  const separated = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(raw);
  const compact = /^(\d{2})(\d{2})(\d{2})?$/.exec(raw);
  const parts = separated || compact;
  if (!parts) return "";
  const hours = Number(parts[1]);
  const minutes = Number(parts[2]);
  const seconds = Number(parts[3] || 0);
  if (hours > 23 || minutes > 59 || seconds > 59) return "";
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function scheduledTimeSegments() {
  return [...(els.scheduledWorkOrderTimeSegments?.querySelectorAll("[data-scheduled-time-part]") || [])];
}

function setScheduledWorkOrderTimeValue(value) {
  const normalized = normalize24HourTimeValue(value);
  const values = normalized ? normalized.split(":") : ["", "", ""];
  scheduledTimeSegments().forEach((segment, index) => {
    segment.textContent = values[index];
    segment.removeAttribute("aria-invalid");
  });
  if (els.scheduledWorkOrderTime) els.scheduledWorkOrderTime.value = normalized;
}

function syncScheduledWorkOrderTimeSegments() {
  const segments = scheduledTimeSegments();
  const values = segments.map((segment, index) => {
    const digits = (segment.textContent || "").replace(/\D/g, "").slice(0, 2);
    if (segment.textContent !== digits || (!digits && segment.childNodes.length)) {
      segment.textContent = digits;
      const selection = window.getSelection?.();
      if (selection && segment.firstChild) {
        const range = document.createRange();
        range.selectNodeContents(segment);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
      }
    }
    segment.toggleAttribute("aria-invalid", digits.length === 2 && Number(digits) > (index === 0 ? 23 : 59));
    return digits;
  });
  const normalized = values.every((digits) => digits.length === 2)
    ? normalize24HourTimeValue(values.join(":")) : "";
  if (els.scheduledWorkOrderTime) els.scheduledWorkOrderTime.value = normalized;
  return normalized;
}

const scheduledTimePickerParts = ["hour", "minute", "second"];
const scheduledTimePickerLabels = ["Giờ", "Phút", "Giây"];
let scheduledTimePickerSelection = [0, 0, 0];
let scheduledTimePickerPart = 0;

function formatScheduledTimePickerValue(values) {
  return values.map((value) => String(value).padStart(2, "0")).join(":");
}

function renderScheduledTimePicker() {
  if (!els.scheduledWorkOrderTimePickerParts || !els.scheduledWorkOrderTimePickerValues) return;
  els.scheduledWorkOrderTimePickerParts.innerHTML = scheduledTimePickerParts.map((part, index) => (
    `<button type="button" data-time-part="${part}" aria-pressed="${index === scheduledTimePickerPart}">${scheduledTimePickerLabels[index]} ${String(scheduledTimePickerSelection[index]).padStart(2, "0")}</button>`
  )).join("");
  const limit = scheduledTimePickerPart === 0 ? 24 : 60;
  els.scheduledWorkOrderTimePickerValues.innerHTML = Array.from({ length: limit }, (_, value) => (
    `<button type="button" data-time-value="${value}" aria-pressed="${value === scheduledTimePickerSelection[scheduledTimePickerPart]}">${String(value).padStart(2, "0")}</button>`
  )).join("");
  if (els.scheduledWorkOrderTimePickerPreview) {
    els.scheduledWorkOrderTimePickerPreview.textContent = formatScheduledTimePickerValue(scheduledTimePickerSelection);
  }
}

function closeScheduledTimePicker() {
  els.scheduledWorkOrderTimePicker?.classList.add("hidden");
  els.scheduledWorkOrderTimePickerBtn?.setAttribute("aria-expanded", "false");
}

function openScheduledTimePicker() {
  const initialValue = normalize24HourTimeValue(els.scheduledWorkOrderTime?.value)
    || localDateTimeInputValues().time;
  scheduledTimePickerSelection = initialValue.split(":").map(Number);
  scheduledTimePickerPart = 0;
  renderScheduledTimePicker();
  els.scheduledWorkOrderTimePicker?.classList.remove("hidden");
  els.scheduledWorkOrderTimePickerBtn?.setAttribute("aria-expanded", "true");
}

els.scheduledWorkOrderTimePickerBtn?.addEventListener("click", () => {
  if (els.scheduledWorkOrderTimePicker?.classList.contains("hidden")) openScheduledTimePicker();
  else closeScheduledTimePicker();
});
els.scheduledWorkOrderTimePickerParts?.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-time-part]");
  const index = scheduledTimePickerParts.indexOf(button?.dataset.timePart);
  if (index < 0) return;
  scheduledTimePickerPart = index;
  renderScheduledTimePicker();
});
els.scheduledWorkOrderTimePickerValues?.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-time-value]");
  const value = Number(button?.dataset.timeValue);
  const limit = scheduledTimePickerPart === 0 ? 24 : 60;
  if (!button || !Number.isInteger(value) || value < 0 || value >= limit) return;
  scheduledTimePickerSelection[scheduledTimePickerPart] = value;
  if (scheduledTimePickerPart < 2) scheduledTimePickerPart += 1;
  renderScheduledTimePicker();
});
els.scheduledWorkOrderTimePickerApply?.addEventListener("click", () => {
  if (els.scheduledWorkOrderTime) {
    setScheduledWorkOrderTimeValue(formatScheduledTimePickerValue(scheduledTimePickerSelection));
    resetScheduledWorkOrderTimeValidity();
    els.scheduledWorkOrderTime.dispatchEvent(new Event("change", { bubbles: true }));
  }
  closeScheduledTimePicker();
  els.scheduledWorkOrderTimePickerBtn?.focus({ preventScroll: true });
});
els.scheduledWorkOrderTimePickerCancel?.addEventListener("click", () => {
  closeScheduledTimePicker();
  els.scheduledWorkOrderTimePickerBtn?.focus({ preventScroll: true });
});
document.addEventListener("pointerdown", (event) => {
  if (!els.scheduledWorkOrderTimePicker?.classList.contains("hidden")
    && !els.scheduledWorkOrderTimeField?.contains(event.target)) closeScheduledTimePicker();
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || els.scheduledWorkOrderTimePicker?.classList.contains("hidden")) return;
  event.stopPropagation();
  closeScheduledTimePicker();
  els.scheduledWorkOrderTimePickerBtn?.focus({ preventScroll: true });
});

function resetScheduledWorkOrderTimeValidity() {
  els.scheduledWorkOrderTime?.setCustomValidity("");
  els.scheduledWorkOrderTime?.removeAttribute("aria-invalid");
}

els.scheduledWorkOrderTimeSegments?.addEventListener("input", (event) => {
  if (!event.target.closest?.("[data-scheduled-time-part]")) return;
  syncScheduledWorkOrderTimeSegments();
  resetScheduledWorkOrderTimeValidity();
  closeScheduledTimePicker();
});
els.scheduledWorkOrderTimeSegments?.addEventListener("keydown", (event) => {
  const segment = event.target.closest?.("[data-scheduled-time-part]");
  const segments = scheduledTimeSegments();
  const index = segments.indexOf(segment);
  if (index < 0) return;
  if (event.key === "Enter") event.preventDefault();
  if (event.key === "Backspace" && !segment.textContent && index > 0) segments[index - 1].focus();
  if (event.key === "ArrowRight" && index < 2) segments[index + 1].focus();
  if (event.key === "ArrowLeft" && index > 0) segments[index - 1].focus();
});
els.scheduledWorkOrderTimeSegments?.addEventListener("paste", (event) => {
  const segment = event.target.closest?.("[data-scheduled-time-part]");
  if (!segment) return;
  const pasted = event.clipboardData?.getData("text") || "";
  event.preventDefault();
  const fullTime = normalize24HourTimeValue(pasted);
  if (fullTime) setScheduledWorkOrderTimeValue(fullTime);
  else {
    segment.textContent = pasted.replace(/\D/g, "").slice(0, 2);
    syncScheduledWorkOrderTimeSegments();
  }
  resetScheduledWorkOrderTimeValidity();
});

function normalizeScheduledCountdownMinutes(value) {
  const parsed = Math.trunc(Number(value));
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 1440 ? parsed : 10;
}

function updateScheduledCountdownPreview() {
  if (!els.scheduledWorkOrderCountdownPreview) return;
  const minutes = normalizeScheduledCountdownMinutes(els.scheduledWorkOrderCountdownMinutes?.value);
  els.scheduledWorkOrderCountdownPreview.textContent = `${minutes} phút`;
}

function closeTaskModal() {
  const leavingSchedulePage = ["schedule", "scheduled-draft-edit"].includes(state.taskModalMode);
  closeScheduledTimePicker();
  els.taskModal?.classList.add("hidden");
  state.editingWorkOrderId = null;
  state.editingScheduledWorkOrderId = "";
  state.scheduledEditorReturnToDashboard = false;
  state.scheduledEditorListScrollTop = 0;
  state.editingScheduledDraftWorkOrderId = "";
  state.editingScheduledDraftRevision = 0;
  state.editingScheduledDraftGeneratedAtMs = 0;
  setTaskModalMode("create");
  if (leavingSchedulePage) {
    els.scheduledWorkOrderListModal?.classList.add("hidden");
    state.scheduledListReturnToTaskModal = false;
    document.body.classList.remove("schedule-page-open");
    els.adminView?.classList.remove("hidden");
    window.scrollTo({ top: state.schedulePageReturnScrollY || 0, behavior: "auto" });
  }
}

function openCreateWorkOrderModal() {
  if (!requirePermission("createWorkOrder", "Tài khoản của bạn chưa được cấp quyền tạo Phiếu công việc.")) return;

  setTaskModalMode("create");
  state.editingWorkOrderId = null;
  $("#taskModalTitle").textContent = "+ Tạo phiếu công việc";
  els.workOrderName.value = "";
  resetTaskRows();
  resetPhotoRequirementControls();

  // Khi Admin mở form tạo Phiếu mới, mặc định luôn yêu cầu ít nhất 1 ảnh báo cáo.
  // Admin vẫn có thể tự bỏ chọn hoặc thay đổi số lượng trước khi lưu Phiếu.
  if (isAdminProfile()) {
    if (els.requiredPhotoCount) els.requiredPhotoCount.value = 1;
    setPhotoRequirementChecked(true);
  }

  els.taskModal.classList.remove("hidden");
}

els.openTaskModalBtn?.addEventListener("click", openCreateWorkOrderModal);
els.floatingCreateTaskBtn?.addEventListener("click", openCreateWorkOrderModal);

function resetScheduledWorkOrderFormForCreate() {
  closeScheduledTimePicker();
  state.editingWorkOrderId = null;
  state.editingScheduledWorkOrderId = "";
  state.scheduledEditorReturnToDashboard = false;
  state.scheduledEditorListScrollTop = 0;
  els.workOrderName.value = "";
  resetTaskRows();
  resetPhotoRequirementControls();
  setTaskModalMode("schedule");

  const defaultMoment = new Date(Date.now() + 5 * 60 * 1000);
  const inputs = localDateTimeInputValues(defaultMoment);
  if (els.scheduledWorkOrderDate) els.scheduledWorkOrderDate.value = inputs.date;
  setScheduledWorkOrderTimeValue(inputs.time);
  resetScheduledWorkOrderTimeValidity();
  if (els.scheduledWorkOrderGroup) els.scheduledWorkOrderGroup.value = "";
  if (els.scheduledWorkOrderCountdownMinutes) els.scheduledWorkOrderCountdownMinutes.value = "10";
  if (els.scheduledWorkOrderRepeatMode) els.scheduledWorkOrderRepeatMode.value = "none";
  if (els.scheduledWorkOrderEditDeletePolicy) els.scheduledWorkOrderEditDeletePolicy.value = "editable";
  syncScheduledTaskRowDates();
  updateScheduledCountdownPreview();
  if (els.requiredPhotoCount) els.requiredPhotoCount.value = 1;
  setPhotoRequirementChecked(true);

  $("#taskModalTitle").textContent = "🗓 Lên lịch Phiếu công việc";
  updateScheduledWorkOrderEditorControls();
}

function openScheduledWorkOrderModal() {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được lên lịch Phiếu công việc.", "error");
    return;
  }
  if (!state.employeeGroups.length) {
    toast("Hãy tạo ít nhất một Nhóm nhân viên trước khi lên lịch.", "error");
    return;
  }

  state.schedulePageReturnScrollY = window.scrollY || 0;
  state.schedulePageScrollY = 0;
  resetScheduledWorkOrderFormForCreate();
  els.adminView?.classList.add("hidden");
  els.workTemplateView?.classList.add("hidden");
  els.employeeManagerView?.classList.add("hidden");
  els.photoReportView?.classList.add("hidden");
  els.imageGalleryView?.classList.add("hidden");
  document.body.classList.add("schedule-page-open");
  els.taskModal.classList.remove("hidden");
  setMobileTaskPanelMenuOpen(false);
  window.scrollTo({ top: 0, behavior: "auto" });
}

els.openScheduledWorkOrderBtn?.addEventListener("click", openScheduledWorkOrderModal);
els.scheduledWorkOrderCountdownMinutes?.addEventListener("input", updateScheduledCountdownPreview);
els.scheduledWorkOrderDate?.addEventListener("change", syncScheduledTaskRowDates);

function canOverrideLockedScheduledWorkOrder() {
  return isAdminProfile() && state.workOrderControlSettingsReady === true
    && getWorkOrderControlSettings().allowEditDeleteLockedSchedules === true;
}

function canEditScheduledWorkOrder(schedule) {
  return (schedule?.editDeletePolicy !== "locked" || canOverrideLockedScheduledWorkOrder())
    && ["pending", "generated", "failed"].includes(String(schedule?.status || "pending"));
}

function canDeleteScheduledWorkOrder(schedule) {
  if (["deleted", "replaced"].includes(String(schedule?.status || ""))) {
    return isAdminProfile() && state.workOrderControlSettingsReady === true
      && getWorkOrderControlSettings().allowDeleteArchivedSchedules === true;
  }
  return (schedule?.editDeletePolicy !== "locked" || canOverrideLockedScheduledWorkOrder())
    && !["deleted", "replaced"].includes(String(schedule?.status || "pending"));
}

function openScheduledWorkOrderEditor(scheduleId, { returnToDashboard = false } = {}) {
  closeScheduledTimePicker();
  if (!isAdminProfile()) {
    toast("Chỉ Admin được chỉnh sửa lịch Phiếu công việc.", "error");
    return;
  }

  const schedule = state.scheduledWorkOrders.find((item) => item.id === scheduleId);
  if (!schedule) {
    toast("Lịch Phiếu công việc không còn tồn tại.", "error");
    return;
  }
  if (!canEditScheduledWorkOrder(schedule)) {
    toast(
      schedule.editDeletePolicy === "locked" && !canOverrideLockedScheduledWorkOrder()
        ? "Lịch này đã khóa Sửa-Xóa và không thể chỉnh sửa."
        : schedule.status === "assigned"
        ? "Lịch này đã giao việc nên không thể thay đổi dữ liệu công việc đã giao."
        : "Lịch này không còn ở trạng thái có thể chỉnh sửa.",
      "info"
    );
    return;
  }

  const scheduledMoment = new Date(Number(schedule.scheduledForMs || 0));
  if (!Number.isFinite(scheduledMoment.getTime())) {
    toast("Thời điểm của lịch không hợp lệ.", "error");
    return;
  }

  state.editingWorkOrderId = null;
  state.editingScheduledWorkOrderId = schedule.id;
  state.scheduledEditorReturnToDashboard = returnToDashboard;
  state.scheduledEditorListScrollTop = returnToDashboard
    ? 0
    : (els.scheduledWorkOrderListModal?.querySelector(".scheduled-work-order-list-content")?.scrollTop || 0);
  els.workOrderName.value = schedule.name || "";
  taskRowWorkPhotos.clear();
  els.taskRowsContainer.innerHTML = "";

  const scheduledInputs = localDateTimeInputValues(scheduledMoment);
  if (els.scheduledWorkOrderDate) els.scheduledWorkOrderDate.value = scheduledInputs.date;
  setScheduledWorkOrderTimeValue(scheduledInputs.time);
  resetScheduledWorkOrderTimeValidity();
  if (els.scheduledWorkOrderGroup) els.scheduledWorkOrderGroup.value = schedule.employeeGroupId || "";
  if (els.scheduledWorkOrderCountdownMinutes) {
    els.scheduledWorkOrderCountdownMinutes.value = String(
      normalizeScheduledCountdownMinutes(schedule.assignmentCountdownMinutes)
    );
  }
  if (els.scheduledWorkOrderRepeatMode) {
    els.scheduledWorkOrderRepeatMode.value = schedule.repeatMode === "daily" ? "daily" : "none";
  }
  if (els.scheduledWorkOrderEditDeletePolicy) {
    els.scheduledWorkOrderEditDeletePolicy.value = schedule.editDeletePolicy === "locked" ? "locked" : "editable";
  }

  const rows = Array.isArray(schedule.rows) ? schedule.rows : [];
  rows.forEach((row) => {
    const deadlineMinutes = Math.max(0, Number(row?.deadlineMinutes || 0));
    els.taskRowsContainer.appendChild(createTaskRowElement({
      title: row?.title || "",
      description: row?.description || "",
      taskDate: scheduledInputs.date,
      assignedToUid: "",
      isLunchBreak: row?.isLunchBreak === true,
      isHotel: row?.isHotel === true,
      isShip: row?.isShip === true,
      hotelPetCount: Number(row?.hotelPetCount || 0),
      workPhotos: Array.isArray(row?.workPhotos) ? row.workPhotos : [],
      hours: Math.floor(deadlineMinutes / 60),
      minutes: deadlineMinutes % 60
    }));
  });
  if (!rows.length) addTaskRow();

  updateTaskRowHeadings();
  const firstTaskRow = els.taskRowsContainer.querySelector(".task-row");
  if (firstTaskRow) activateTaskRow(firstTaskRow);
  setPhotoRequirementControlsFromTask({
    photoRequired: schedule.photoRequired === true,
    requiredPhotoCount: Number(schedule.requiredPhotoCount || 0)
  });
  setTaskModalMode("schedule");
  syncScheduledTaskRowDates();
  updateScheduledCountdownPreview();
  $("#taskModalTitle").textContent = "🗓 Chỉnh sửa lịch Phiếu công việc";

  els.scheduledWorkOrderListModal?.classList.add("hidden");
  if (returnToDashboard) {
    els.adminView?.classList.add("hidden");
    els.workTemplateView?.classList.add("hidden");
    els.employeeManagerView?.classList.add("hidden");
    els.photoReportView?.classList.add("hidden");
    els.imageGalleryView?.classList.add("hidden");
  }
  els.taskModal?.classList.remove("hidden");
  document.body.classList.add("schedule-page-open");
  setMobileTaskPanelMenuOpen(false);
  window.scrollTo({ top: 0, behavior: "auto" });
}

async function openScheduledWorkOrderEditorFromTicket(workOrderId, button) {
  const workOrder = state.workOrders.find((item) => item.id === workOrderId);
  if (!isAdminProfile() || !workOrder?.scheduleId || workOrder.scheduledWorkOrder !== true
    || workOrder.status !== "draft" || workOrder.scheduledGroupAssignmentPending !== true) {
    toast("Phiếu này không còn là Phiếu chưa giao việc được tạo từ lịch.", "error");
    return;
  }
  if (workOrder.scheduledEditDeletePolicy === "locked" && !canOverrideLockedScheduledWorkOrder()) {
    toast("Lịch này đã khóa Sửa-Xóa và không thể dời lịch.", "info");
    return;
  }
  setButtonLoading(button, true, "Đang mở...");
  try {
    const result = await listScheduledWorkOrdersCallable({});
    const schedules = Array.isArray(result?.data?.schedules) ? result.data.schedules : [];
    const schedule = schedules.find((item) => item.id === workOrder.scheduleId);
    if (!schedule || schedule.status !== "generated"
      || schedule.generatedWorkOrderId !== workOrderId) {
      throw new Error("Lịch tạo ra Phiếu này không còn ở trạng thái có thể dời.");
    }
    if (!canEditScheduledWorkOrder(schedule)) {
      throw new Error("Lịch này đã khóa Sửa-Xóa và không thể dời lịch.");
    }
    state.scheduledWorkOrders = schedules;
    state.schedulePageReturnScrollY = window.scrollY || 0;
    state.schedulePageScrollY = 0;
    openScheduledWorkOrderEditor(schedule.id, { returnToDashboard: true });
  } catch (error) {
    console.error(error);
    toast(error?.message || "Không mở được lịch tạo ra Phiếu này.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

async function openScheduledWorkOrderListFromTicket(workOrderId, button) {
  const workOrder = state.workOrders.find((item) => item.id === workOrderId);
  if (!isAdminProfile() || !workOrder?.scheduleId || workOrder.scheduledWorkOrder !== true
    || workOrder.status !== "draft" || workOrder.scheduledGroupAssignmentPending !== true) {
    toast("Phiếu này không còn liên kết với lịch Phiếu công việc.", "error");
    return;
  }
  setButtonLoading(button, true, "Đang mở lịch...");
  try {
    state.schedulePageReturnScrollY = window.scrollY || 0;
    await openScheduledWorkOrderListModal({
      focusScheduleId: workOrder.scheduleId,
      focusMissingMessage: "Không còn tìm thấy lịch đã tạo ra Phiếu này."
    });
  } finally {
    setButtonLoading(button, false);
  }
}

async function convertScheduledTicketToOrdinaryDraft(workOrderId, button, arrivalType = "spa") {
  const workOrder = state.workOrders.find((item) => item.id === workOrderId);
  if (!isAdminProfile() || !workOrder?.scheduleId || workOrder.scheduledWorkOrder !== true
    || workOrder.status !== "draft" || workOrder.scheduledGroupAssignmentPending !== true) {
    toast("Phiếu này không còn là Phiếu chưa giao việc được tạo từ lịch.", "error");
    return;
  }
  if (workOrder.scheduledEditDeletePolicy === "locked") {
    toast("Lịch này đã khóa Sửa-Xóa và không thể chuyển Phiếu.", "info");
    return;
  }
  const hotelArrival = arrivalType === "hotel";
  const confirmed = await requestDestructiveConfirmation(hotelArrival ? {
    title: "Xác nhận Hotel đã mang đến?",
    message: `Phiếu “${workOrder.name || "Phiếu công việc"}” sẽ biến mất khỏi danh sách Chưa giao việc và lịch được đánh dấu Đã giao việc.`,
    details: "Danh sách lịch sẽ ghi thêm trạng thái “Hotel đã mang đến”. Thao tác này không thể hoàn tác.",
    confirmLabel: "Xác nhận Hotel"
  } : {
    title: "Chuyển thành Phiếu chưa giao việc thông thường?",
    message: `Giữ nguyên Phiếu “${workOrder.name || "Phiếu công việc"}” và các công việc bên trong, nhưng ngừng bộ đếm giao theo lịch.`,
    details: "Nếu lịch này đã tạo Phiếu nghỉ trưa tự động vì quá giờ, chỉ các Phiếu nghỉ trưa liên quan sẽ được kết thúc. Lịch lặp của ngày khác không thay đổi.",
    confirmLabel: "Xác nhận Spa"
  });
  if (!confirmed) return;

  setButtonLoading(button, true, hotelArrival ? "Đang ghi nhận Hotel..." : "Đang chuyển...");
  try {
    const result = hotelArrival
      ? await markScheduledHotelDeliveredCallable({ workOrderId })
      : await convertScheduledGeneratedWorkOrderToDraftCallable({ workOrderId });
    if (result?.data?.converted !== true) throw new Error("Máy chủ chưa xác nhận chuyển Phiếu.");
    if (hotelArrival) {
      state.workOrders = state.workOrders.filter((item) => item.id !== workOrderId);
      state.tasks = state.tasks.filter((item) => item.workOrderId !== workOrderId);
      state.scheduledWorkOrders = state.scheduledWorkOrders.map((item) => item.id === workOrder.scheduleId
        ? { ...item, status: "assigned", hotelDelivered: true, hotelDeliveredAtMs: Date.now(), generatedWorkOrderId: "" }
        : item);
    } else {
      state.workOrders = state.workOrders.map((item) => item.id === workOrderId
        ? { ...item, scheduledWorkOrder: false, scheduledGroupAssignmentPending: false, scheduleId: "" }
        : item);
      state.tasks = state.tasks.map((item) => item.workOrderId === workOrderId
        ? { ...item, scheduledWorkOrder: false, scheduledPhotoRequirementLocked: false, scheduleId: "" }
        : item);
      state.scheduledWorkOrders = state.scheduledWorkOrders.map((item) => item.id === workOrder.scheduleId
        ? { ...item, status: "converted", generatedWorkOrderId: "" }
        : item);
    }
    state.workOrderById = new Map(state.workOrders.map((item) => [item.id, item]));
    renderAdminTasks();
    toast(hotelArrival
      ? "Đã ghi nhận Hotel mang đến, xóa Phiếu chờ và chuyển lịch sang Đã giao việc."
      : "Đã chuyển thành Phiếu chưa giao việc thông thường. Bạn có thể Sửa phiếu hoặc Giao việc như bình thường.", "success");
    if (result.data.recurrenceVerified === false) {
      toast("Phiếu đã chuyển, nhưng chưa xác nhận được lịch lặp ngày tiếp theo. Hãy kiểm tra Danh sách lịch.", "error");
    }
  } catch (error) {
    console.error(error);
    const serverMessage = String(error?.message || "").trim();
    const genericServerError = !serverMessage
      || ["internal", "not-found", "not found"].includes(serverMessage.toLowerCase());
    toast(genericServerError
      ? (hotelArrival
        ? "Máy chủ chưa xử lý được Hotel đã mang đến. Phiếu và lịch chưa thay đổi; vui lòng kiểm tra Cloud Functions."
        : "Máy chủ chưa xử lý được thao tác chuyển Phiếu. Phiếu và lịch chưa thay đổi; vui lòng kiểm tra Cloud Functions.")
      : serverMessage, "error");
  } finally {
    setButtonLoading(button, false);
  }
}

async function openScheduledDraftEditor(workOrderId, button) {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được chỉnh sửa Phiếu lên lịch trước khi giao.", "error");
    return;
  }
  setButtonLoading(button, true, "Đang mở...");
  try {
    const result = await getScheduledGeneratedWorkOrderForEditCallable({ workOrderId });
    const ticket = result?.data || {};
    if (!Array.isArray(ticket.rows) || !ticket.rows.length) throw new Error("Phiếu này không còn công việc để chỉnh sửa.");
    const scheduledMoment = new Date(Number(ticket.scheduledForMs || 0));
    if (!Number.isFinite(scheduledMoment.getTime())) throw new Error("Thời điểm lên lịch không hợp lệ.");

    state.schedulePageReturnScrollY = window.scrollY || 0;
    state.editingWorkOrderId = null;
    state.editingScheduledWorkOrderId = "";
    state.editingScheduledDraftWorkOrderId = workOrderId;
    state.editingScheduledDraftRevision = Number(ticket.revision || 0);
    state.editingScheduledDraftGeneratedAtMs = Number(ticket.generatedAtMs || 0);
    closeScheduledTimePicker();
    taskRowWorkPhotos.clear();
    els.taskRowsContainer.innerHTML = "";
    els.workOrderName.value = ticket.name || "";
    const inputs = localDateTimeInputValues(scheduledMoment);
    if (els.scheduledWorkOrderDate) els.scheduledWorkOrderDate.value = ticket.taskDate || inputs.date;
    setScheduledWorkOrderTimeValue(inputs.time);
    if (els.scheduledWorkOrderGroup) els.scheduledWorkOrderGroup.value = ticket.employeeGroupId || "";
    if (els.scheduledWorkOrderCountdownMinutes) {
      els.scheduledWorkOrderCountdownMinutes.value = String(ticket.assignmentCountdownMinutes || 10);
    }
    if (els.scheduledWorkOrderRepeatMode) els.scheduledWorkOrderRepeatMode.value = ticket.repeatMode || "none";
    if (els.scheduledWorkOrderEditDeletePolicy) els.scheduledWorkOrderEditDeletePolicy.value = ticket.editDeletePolicy || "editable";

    ticket.rows.forEach((row) => {
      const deadlineMinutes = Number(row.deadlineMinutes || 0);
      els.taskRowsContainer.appendChild(createTaskRowElement({
        ...row,
        taskDate: ticket.taskDate || row.taskDate || inputs.date,
        assignedToUid: "",
        hours: Math.floor(deadlineMinutes / 60),
        minutes: deadlineMinutes % 60
      }));
    });
    updateTaskRowHeadings();
    const firstRow = els.taskRowsContainer.querySelector(".task-row");
    if (firstRow) activateTaskRow(firstRow);
    setPhotoRequirementControlsFromTask({
      photoRequired: ticket.photoRequired === true,
      requiredPhotoCount: Number(ticket.requiredPhotoCount || 0)
    });
    setTaskModalMode("scheduled-draft-edit");
    updateScheduledCountdownPreview();
    $("#taskModalTitle").textContent = "Chỉnh sửa Phiếu chưa giao việc từ lịch";
    els.adminView?.classList.add("hidden");
    els.taskModal?.classList.remove("hidden");
    document.body.classList.add("schedule-page-open");
    setMobileTaskPanelMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "auto" });
  } catch (error) {
    console.error(error);
    state.editingScheduledDraftWorkOrderId = "";
    state.editingScheduledDraftRevision = 0;
    state.editingScheduledDraftGeneratedAtMs = 0;
    toast(error?.code === "functions/not-found"
      ? "Máy chủ Firebase chưa triển khai chức năng chỉnh sửa Phiếu lên lịch."
      : error?.message || "Không mở được Phiếu lên lịch để chỉnh sửa.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

async function saveScheduledDraftEdit(button) {
  const workOrderId = state.editingScheduledDraftWorkOrderId;
  if (!isAdminProfile() || !workOrderId) return;
  setButtonLoading(button, true, "Đang lưu...");
  try {
    const name = els.workOrderName?.value.trim() || "";
    if (!name) throw new Error("Vui lòng nhập tên Phiếu công việc.");
    const rows = readTaskRowsData();
    const validationError = validateTaskRows(rows, { allowUntitled: true });
    if (validationError) throw new Error(validationError);
    const photoOptions = readPhotoRequirementOptions();
    const photoError = validatePhotoRequirementOptions(photoOptions);
    if (photoError) throw new Error(photoError);
    await updateScheduledGeneratedWorkOrderCallable({
      workOrderId,
      expectedRevision: state.editingScheduledDraftRevision,
      expectedGeneratedAtMs: state.editingScheduledDraftGeneratedAtMs,
      name,
      ...photoOptions,
      rows: rows.map((row) => ({
        taskId: row.taskId,
        title: row.title,
        description: row.description,
        deadlineMinutes: row.deadlineMinutes,
        isLunchBreak: row.isLunchBreak,
        isHotel: row.isHotel,
        isShip: row.isShip,
        hotelPetCount: row.hotelPetCount
      }))
    });
    closeTaskModal();
    toast("Đã lưu nội dung Phiếu. Bạn có thể bấm Giao cho nhóm.", "success");
  } catch (error) {
    console.error(error);
    toast(error?.code === "functions/not-found"
      ? "Máy chủ Firebase chưa triển khai chức năng lưu Phiếu lên lịch."
      : error?.message || "Không thể lưu nội dung Phiếu lên lịch.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

els.cancelScheduledDraftEditBtn?.addEventListener("click", closeTaskModal);
els.saveScheduledDraftEditBtn?.addEventListener("click", () => saveScheduledDraftEdit(els.saveScheduledDraftEditBtn));

function openEditWorkOrderModal(workOrderId) {
  if (!requirePermission("editWorkOrder", "Tài khoản của bạn chưa được cấp quyền sửa Phiếu chưa giao.")) return;

  if (getWorkOrderMeta(workOrderId)?.scheduledWorkOrder === true) {
    toast("Phiếu từ lịch phải được sửa bằng nút Chỉnh sửa riêng trước khi giao cho nhóm.", "error");
    return;
  }

  setTaskModalMode("create");

  const tasksInGroup = state.tasks
    .filter((task) => (task.workOrderId || "legacy") === workOrderId)
    .sort((a, b) => Number(a.rowIndex ?? 0) - Number(b.rowIndex ?? 0));
  const workOrder = getWorkOrderMeta(workOrderId);

  if (!tasksInGroup.length && !workOrder) {
    toast("Không tìm thấy phiếu này.", "error");
    return;
  }

  state.editingWorkOrderId = workOrderId;
  els.workOrderName.value = tasksInGroup[0]?.workOrderName || workOrder?.name || "";
  els.taskRowsContainer.innerHTML = "";

  if (tasksInGroup.length) {
    tasksInGroup.forEach((task) => {
      const deadlineMinutes = Number(task.deadlineMinutes || 0);

      els.taskRowsContainer.appendChild(createTaskRowElement({
        title: task.title,
        description: task.description,
        taskDate: task.taskDate,
        assignedToUid: task.assignedToUid,
        isLunchBreak: Boolean(task.isLunchBreak),
        isHotel: Boolean(task.isHotel),
        isShip: Boolean(task.isShip),
        hotelPetCount: Number(task.hotelPetCount || 0),
        workPhotos: Array.isArray(task.workPhotos) ? task.workPhotos : [],
        hours: Math.floor(deadlineMinutes / 60),
        minutes: deadlineMinutes % 60
      }));
    });
  } else {
    // Phiếu nháp chưa có công việc nào: bắt đầu với 1 dòng trống để admin điền thêm.
    addTaskRow();
  }

  updateTaskRowHeadings();
  const firstTaskRow = els.taskRowsContainer.querySelector(".task-row");
  if (firstTaskRow) activateTaskRow(firstTaskRow);
  setPhotoRequirementControlsFromTask(tasksInGroup[0] || null);

  $("#taskModalTitle").textContent = "Sửa phiếu công việc (đang Chưa giao việc)";
  els.taskModal.classList.remove("hidden");
}

$$("[data-close-modal]").forEach((button) => {
  button.addEventListener("click", () => {
    if (state.taskModalMode === "schedule" && state.editingScheduledWorkOrderId) {
      returnToScheduledWorkOrderListFromEditor();
    } else {
      closeTaskModal();
    }
  });
});

function readTaskRowsData() {
  const rowElements = $$("#taskRowsContainer .task-row");

  return rowElements.map((row, index) => {
    const title = row.querySelector(".row-title").value.trim();
    const description = row.querySelector(".row-description").value.trim();
    const taskDate = row.querySelector(".row-date").value;
    const assignedToUid = row.querySelector(".row-assignee").value;
    const isLunchBreak = Boolean(row.querySelector(".row-lunch-break")?.checked);
    const isHotel = Boolean(row.querySelector(".row-hotel")?.checked);
    const isShip = Boolean(row.querySelector(".row-ship")?.checked);
    const hasSelectedTaskType = taskRowHasSelectedType(row);
    const hotelPetCount = isHotel
      ? normalizeHotelPetCount(row.querySelector(".row-hotel-pet-count")?.value)
      : 0;
    const hotelAllowedMinutes = isHotel
      ? Math.max(0, Number(row.dataset.hotelTotalAllowedSeconds || 0) / 60)
      : 0;
    const hours = Number(row.querySelector(".row-hours").value || 0);
    const minutes = Number(row.querySelector(".row-minutes").value || 0);
    const matchedTemplate = findWorkTemplateByName(title);
    const templateDeadlineMinutes = Number(matchedTemplate?.deadlineMinutes || 0);
    const isLegacyUntypedTitle = isLegacyUntypedTaskTitle(row, title);
    const originalShipMinutes = isShip && !matchedTemplate ? legacyCustomShipDuration(row, title) : 0;
    // Bảo vệ lớp dữ liệu: nếu tên công việc khớp chính xác với Danh sách công việc,
    // luôn dùng thời gian của công việc mẫu kể cả khi DOM bị chỉnh thủ công.
    const deadlineMinutes = isHotel
      ? state.taskModalMode === "scheduled-draft-edit" && row.dataset.originalHotelDeadlineMinutes
        ? Number(row.dataset.originalHotelDeadlineMinutes)
        : Math.max(0, Number(row.dataset.hotelRemainingSeconds || 0) / 60)
      : templateDeadlineMinutes > 0
      ? templateDeadlineMinutes
      : isShip
      ? originalShipMinutes || 5
      : (hours * 60 + minutes);
    const assignedEmployee = state.employees.find((employee) => employee.uid === assignedToUid);

    return {
      index,
      rowId: row.dataset.rowId || "",
      taskId: row.dataset.taskId || "",
      workPhotos: (taskRowWorkPhotos.get(row.dataset.rowId || "") || []).slice(),
      title,
      description,
      taskDate,
      assignedToUid,
      assignedEmployee,
      deadlineMinutes,
      isLunchBreak,
      isHotel,
      isShip,
      hasSelectedTaskType,
      hasWorkTemplate: Boolean(matchedTemplate),
      isLegacyUntypedTitle,
      isLegacyCustomShip: originalShipMinutes > 0,
      enforceTaskTitlePolicy: true,
      hotelPetCount,
      hotelAllowedMinutes
    };
  });
}

function validateTaskRowTitlePolicies(rows) {
  for (const row of rows) {
    if (row.enforceTaskTitlePolicy !== true) continue;
    const rowLabel = `Công việc #${row.index + 1}`;
    if (row.title && !row.hasSelectedTaskType && !row.hasWorkTemplate && !row.isLegacyUntypedTitle) {
      return `${rowLabel}: nếu không chọn Loại công việc, hãy chọn tên có trong Danh sách công việc.`;
    }
    if (row.isShip && !row.hasWorkTemplate && !row.isLegacyCustomShip && row.deadlineMinutes !== 5) {
      return `${rowLabel}: công việc Ship nhập tay có thời gian quy định cố định 5 phút.`;
    }
  }
  return null;
}

function validateTaskRows(rows, { allowUntitled = false } = {}) {
  if (!rows.length) {
    return "Phiếu cần có ít nhất 1 công việc.";
  }

  const titlePolicyError = validateTaskRowTitlePolicies(rows);
  if (titlePolicyError) return titlePolicyError;

  for (const row of rows) {
    const rowLabel = `Công việc #${row.index + 1}`;

    if (!allowUntitled && !row.title) return `${rowLabel}: vui lòng nhập tên công việc.`;
    if (row.assignedToUid && !row.assignedEmployee) return `${rowLabel}: nhân viên được chọn không hợp lệ.`;
    if (row.isLunchBreak && row.isHotel) return `${rowLabel}: chỉ được chọn Nghỉ trưa hoặc Hotel, không chọn cả hai.`;
    if (!row.taskDate) return `${rowLabel}: vui lòng chọn ngày giao việc.`;
    if (row.isHotel && !row.hotelPetCount) return `${rowLabel}: vui lòng nhập Số lượng bé đang ở Hotel.`;
    if (row.isHotel && row.hotelPetCount > 500) return `${rowLabel}: Số lượng bé tối đa là 500.`;
    if (row.isHotel && row.deadlineMinutes <= 0) return `${rowLabel}: thời gian Hotel trong ngày này đã được sử dụng hết.`;
    if (row.deadlineMinutes <= 0) return `${rowLabel}: thời gian cần hoàn thành phải lớn hơn 0 phút.`;
  }

  const duplicateHotelDate = rows.find((row, index) => (
    row.isHotel
    && rows.some((other, otherIndex) => otherIndex !== index && other.isHotel && other.taskDate === row.taskDate)
  ));
  if (duplicateHotelDate) {
    return "Mỗi Phiếu chỉ được tạo 1 công việc Hotel cho cùng một ngày. Sau khi hoàn thành, hãy tạo Phiếu Hotel tiếp theo để hệ thống trừ đúng thời gian đã làm.";
  }

  return validateLunchBreakRowsForDispatch(rows);
}

// Lưu nháp chỉ bắt buộc có tên phiếu (kiểm tra riêng ở persistWorkOrder),
// không yêu cầu bất kỳ thông tin nào trong từng dòng công việc.
function validateTaskRowsForDraft(rows) {
  if (!rows.length) {
    return "Phiếu cần có ít nhất 1 công việc (có thể để trống thông tin, điền sau).";
  }

  const titlePolicyError = validateTaskRowTitlePolicies(rows);
  if (titlePolicyError) return titlePolicyError;

  const invalidHotelRow = rows.find((row) => row.isHotel && (!row.taskDate || !row.hotelPetCount || row.deadlineMinutes <= 0));
  if (invalidHotelRow) {
    return `Công việc #${invalidHotelRow.index + 1}: Phiếu Hotel cần ngày giao việc, Số lượng bé và thời gian Hotel còn lại lớn hơn 0.`;
  }

  const duplicateHotelDate = rows.find((row, index) => (
    row.isHotel
    && rows.some((other, otherIndex) => otherIndex !== index && other.isHotel && other.taskDate === row.taskDate)
  ));
  if (duplicateHotelDate) {
    return "Mỗi Phiếu chỉ được lưu 1 công việc Hotel cho cùng một ngày.";
  }

  return validateLunchBreakBasicRows(rows);
}

async function prepareHotelRowsForPersistence(rows) {
  const hotelRows = rows.filter((row) => row.isHotel);
  if (!hotelRows.length) return [];

  const dateKeys = Array.from(new Set(hotelRows.map((row) => String(row.taskDate || "").trim()).filter(Boolean)));
  const snapshots = await Promise.all(
    dateKeys.map((dateKey) => getDoc(doc(db, "hotelDailyBudgets", dateKey)))
  );
  const budgetsByDate = new Map();
  const newBudgets = [];

  snapshots.forEach((snapshot, index) => {
    const dateKey = dateKeys[index];
    if (!snapshot.exists()) return;

    const data = { id: snapshot.id, ...snapshot.data() };
    const petCount = normalizeHotelPetCount(data.petCount);
    const totalAllowedSeconds = Math.max(0, Math.round(Number(
      data.totalAllowedSeconds ?? (petCount * HOTEL_SECONDS_PER_PET)
    ) || 0));
    const consumedSeconds = Math.max(0, Math.round(Number(data.consumedSeconds || 0)));
    const totalRequiredPhotoCount = Math.max(0, Math.trunc(Number(
      data.totalRequiredPhotoCount ?? (petCount + 10)
    ) || 0));
    const fallbackUploadedPhotoCount = state.tasks
      .filter((task) => isHotelTask(task) && getTaskDateValue(task) === dateKey)
      .reduce((sum, task) => sum + getTaskValidPhotoCount(task), 0);
    const uploadedPhotoCount = Math.max(0, Math.trunc(Number(
      data.uploadedPhotoCount ?? fallbackUploadedPhotoCount
    ) || 0));

    if (!petCount || !totalAllowedSeconds) {
      throw new Error(`Hạn mức Hotel ngày ${dateKey} không hợp lệ. Vui lòng liên hệ Admin kiểm tra dữ liệu.`);
    }

    budgetsByDate.set(dateKey, {
      petCount,
      totalAllowedSeconds,
      consumedSeconds,
      remainingSeconds: Math.max(0, totalAllowedSeconds - consumedSeconds),
      totalRequiredPhotoCount,
      uploadedPhotoCount,
      remainingRequiredPhotoCount: Math.max(0, totalRequiredPhotoCount - uploadedPhotoCount)
    });
  });

  hotelRows.forEach((row) => {
    const dateKey = String(row.taskDate || "").trim();
    let budget = budgetsByDate.get(dateKey);

    if (!budget) {
      const petCount = normalizeHotelPetCount(row.hotelPetCount);
      if (!petCount) {
        throw new Error(`Công việc #${row.index + 1}: vui lòng nhập Số lượng bé đang ở Hotel.`);
      }

      const totalAllowedSeconds = petCount * HOTEL_SECONDS_PER_PET;
      const totalRequiredPhotoCount = petCount + 10;
      budget = {
        petCount,
        totalAllowedSeconds,
        consumedSeconds: 0,
        remainingSeconds: totalAllowedSeconds,
        totalRequiredPhotoCount,
        uploadedPhotoCount: 0,
        remainingRequiredPhotoCount: totalRequiredPhotoCount
      };
      budgetsByDate.set(dateKey, budget);
      newBudgets.push({ dateKey, ...budget });
    }

    if (budget.remainingSeconds <= 0) {
      throw new Error(`Thời gian Hotel ngày ${dateKey} đã được sử dụng hết, không thể tạo thêm Phiếu Hotel.`);
    }

    row.hotelPetCount = budget.petCount;
    row.hotelAllowedMinutes = budget.totalAllowedSeconds / 60;
    row.deadlineMinutes = budget.remainingSeconds / 60;
    row.hotelTotalRequiredPhotoCount = budget.totalRequiredPhotoCount;
    row.hotelRequiredPhotoCount = budget.remainingRequiredPhotoCount;
    row.hotelPhotoInstruction = `Chụp 10 hình ảnh không gian trong phòng, hành lang, ban công khu vực chó mèo Hotel; chụp ${budget.petCount} chuồng các bé đang ở.`;
  });

  return newBudgets;
}

// =========================
// Xếp hàng thời gian theo từng nhân viên
// =========================
// Một nhân viên chỉ "chạy" đếm ngược 1 công việc tại 1 thời điểm. Nếu được giao thêm
// công việc trong khi đang còn công việc khác (theo THỜI GIAN QUY ĐỊNH, không phải theo
// việc họ đã bấm hoàn thành hay chưa), công việc mới phải xếp hàng, chỉ thực sự bắt đầu
// đếm giờ khi công việc trước đó (của chính người này) hết thời gian quy định.
//
// Trả về map { uid: mốc thời gian (ms) mà nhân viên đó RẢNH để bắt đầu việc tiếp theo }.
// Chỉ các task nhân viên còn đang thực sự phải làm mới được tính vào hàng đợi.
// Task đã báo hoàn thành/chờ Admin duyệt hoặc đã hoàn thành sẽ không còn giữ chỗ thời gian,
// để nếu nhân viên làm xong sớm thì công việc mới được bắt đầu ngay thay vì phải chờ tới hạn cũ.
function isTaskBlockingQueue(task) {
  return Boolean(task?.assignedToUid)
    && ["doing", "lunch_break", "hotel", "redo", "overdue"].includes(task.status);
}

function compareTaskQueueOrder(a, b) {
  const aStart = timestampToDate(a.queueStartAt)?.getTime()
    || timestampToDate(a.dispatchedAt)?.getTime() || 0;
  const bStart = timestampToDate(b.queueStartAt)?.getTime()
    || timestampToDate(b.dispatchedAt)?.getTime() || 0;
  if (aStart !== bStart) return aStart - bStart;
  const aDispatch = timestampToDate(a.dispatchedAt)?.getTime() || 0;
  const bDispatch = timestampToDate(b.dispatchedAt)?.getTime() || 0;
  if (aDispatch !== bDispatch) return aDispatch - bDispatch;
  const rowDifference = Number(a.rowIndex || 0) - Number(b.rowIndex || 0);
  return rowDifference || String(a.id || "").localeCompare(String(b.id || ""));
}

function getBlockingQueuePredecessor(task, tasks = state.tasks) {
  if (!isTaskBlockingQueue(task)) return null;
  const ordered = tasks.filter((item) =>
    item.assignedToUid === task.assignedToUid && isTaskBlockingQueue(item)
  ).sort(compareTaskQueueOrder);
  const index = ordered.findIndex((item) => item.id === task.id);
  return index > 0 ? ordered[index - 1] : null;
}

function getQueuePredecessorsByTaskId(tasks = state.tasks) {
  const groups = new Map();
  tasks.forEach((task) => {
    if (!isTaskBlockingQueue(task)) return;
    if (!groups.has(task.assignedToUid)) groups.set(task.assignedToUid, []);
    groups.get(task.assignedToUid).push(task);
  });
  const predecessors = new Map();
  groups.forEach((group) => {
    group.sort(compareTaskQueueOrder);
    group.forEach((task, index) => {
      if (index > 0) predecessors.set(task.id, group[index - 1]);
    });
  });
  return predecessors;
}

function getTaskQueueEndMs(task) {
  const deadline = timestampToDate(task.deadlineAt);
  if (deadline) return deadline.getTime();
  const start = timestampToDate(task.queueStartAt) || timestampToDate(task.dispatchedAt);
  if (!start) return 0;

  return start.getTime() + Number(task.deadlineMinutes || 0) * 60 * 1000;
}

function getEmployeeQueueEndMap(assignedToUids) {
  const map = {};

  assignedToUids.forEach((uid) => {
    if (!uid || map[uid] !== undefined) return;

    let latestEnd = 0;

    state.tasks.forEach((task) => {
      if (task.assignedToUid !== uid) return;
      if (!isTaskBlockingQueue(task)) return;

      const end = getTaskQueueEndMs(task);
      if (end > latestEnd) latestEnd = end;
    });

    map[uid] = latestEnd;
  });

  return map;
}

// Khi Admin giao một công việc mới cho nhân viên đang Nghỉ trưa, Phiếu Nghỉ trưa
// phải được kết thúc ngay tại đúng thời điểm giao việc. Kết quả nghỉ trưa được tính
// giống hệt thao tác Admin bấm “Kết thúc”: lưu số phút thực tế, kết quả và lịch sử.
async function completeActiveLunchBreaksBeforeNewAssignment(employeeUids = [], completedAt = new Date()) {
  const uniqueUids = Array.from(new Set(
    employeeUids
      .map((uid) => String(uid || "").trim())
      .filter(Boolean)
  ));

  if (!uniqueUids.length) return [];

  const uidSet = new Set(uniqueUids);
  const localCandidates = state.tasks.filter((task) => (
    uidSet.has(String(task.assignedToUid || ""))
    && isLunchBreakTask(task)
    && task.status === "lunch_break"
  ));

  if (!localCandidates.length) return [];

  // Đọc lại từng Phiếu để tránh kết thúc nhầm khi dữ liệu realtime trên giao diện
  // chưa kịp cập nhật sau thao tác từ thiết bị khác.
  const freshTasks = [];
  const snapshots = await Promise.all(
    localCandidates.map((task) => getDoc(doc(db, "tasks", task.id)))
  );

  snapshots.forEach((snapshot) => {
    if (!snapshot.exists()) return;
    const task = { id: snapshot.id, ...snapshot.data() };
    if (!uidSet.has(String(task.assignedToUid || ""))) return;
    if (!isLunchBreakTask(task) || task.status !== "lunch_break") return;
    freshTasks.push(task);
  });

  if (!freshTasks.length) return [];

  const completedTimestamp = Timestamp.fromDate(completedAt);
  const batch = writeBatch(db);
  const completedRows = freshTasks.map((task) => {
    const result = calculateResultAt(task, completedAt);

    batch.update(doc(db, "tasks", task.id), {
      status: "completed",
      submittedAt: completedTimestamp,
      approvedAt: completedTimestamp,
      actualMinutes: result.actualMinutes,
      resultType: result.resultType,
      differenceMinutes: result.differenceMinutes,
      differencePercent: result.differencePercent,
      autoCompletedByNewAssignment: true,
      autoCompletedAt: completedTimestamp,
      autoCompletedByUid: state.user?.uid || "",
      autoCompletedByName: state.profile?.name || state.profile?.email || "Admin"
    });

    return { task, result };
  });

  await batch.commit();

  // Cập nhật ngay state cục bộ để việc mới không bị xếp hàng sau hạn nghỉ trưa cũ.
  completedRows.forEach(({ task, result }) => {
    const localTask = state.tasks.find((item) => item.id === task.id);
    if (!localTask) return;
    Object.assign(localTask, {
      status: "completed",
      submittedAt: completedTimestamp,
      approvedAt: completedTimestamp,
      actualMinutes: result.actualMinutes,
      resultType: result.resultType,
      differenceMinutes: result.differenceMinutes,
      differencePercent: result.differencePercent,
      autoCompletedByNewAssignment: true,
      autoCompletedAt: completedTimestamp,
      autoCompletedByUid: state.user?.uid || "",
      autoCompletedByName: state.profile?.name || state.profile?.email || "Admin"
    });
  });

  // Nếu trước đó đã có công việc chờ đến lượt phía sau Phiếu Nghỉ trưa, kéo các
  // công việc đó lên đúng mốc hiện tại trước khi xếp thêm công việc mới.
  for (const employeeUid of new Set(completedRows.map(({ task }) => task.assignedToUid).filter(Boolean))) {
    await reflowQueuedTasksForEmployee(employeeUid, "", completedAt);
  }

  const notifications = [];
  completedRows.forEach(({ task, result }) => {
    const employeeName = getEmployeeDisplayNameByUid(task.assignedToUid, task.assignedToName);
    notifications.push({
      recipientUid: task.assignedToUid,
      type: "lunch_break_auto_completed_for_new_assignment",
      title: "Phiếu Nghỉ trưa đã tự động kết thúc",
      message: `Admin đã giao công việc mới nên Phiếu Nghỉ trưa “${task.title}” được kết thúc tự động. Bạn đã nghỉ trưa được ${result.actualMinutes} phút.`,
      taskId: task.id,
      taskTitle: task.title
    });
    notifications.push({
      recipientUid: state.user.uid,
      type: "lunch_break_auto_completed_for_new_assignment_admin",
      title: "Đã tự động kết thúc Nghỉ trưa",
      message: `Khi giao công việc mới, hệ thống đã kết thúc Phiếu Nghỉ trưa của ${employeeName}. Thời gian nghỉ: ${result.actualMinutes} phút.`,
      taskId: task.id,
      taskTitle: task.title
    });
  });

  try {
    await createNotifications(notifications);
  } catch (error) {
    // Không để lỗi tạo thông báo làm hủy thao tác giao việc sau khi Phiếu Nghỉ trưa
    // đã được kết thúc và lưu kết quả thành công.
    console.warn("Không tạo được thông báo kết thúc Nghỉ trưa tự động", error);
  }

  return completedRows;
}

// Khi một task hoàn thành sớm, những task đang "Đang chờ đến lượt" của cùng nhân viên
// cần được kéo lên sớm hơn. Nếu không, task mới/đang chờ vẫn bị kẹt tới mốc hạn cũ.
async function reflowQueuedTasksForEmployee(employeeUid, completedTaskId = "", now = new Date()) {
  if (!employeeUid) return 0;

  const nowMs = now.getTime();
  const releasedTask = state.tasks.find((task) => task.id === completedTaskId);
  const releasedWasBlocking = releasedTask && isTaskBlockingQueue(releasedTask);
  const queuedTasks = state.tasks.filter((task) =>
    task.id !== completedTaskId
    && task.assignedToUid === employeeUid
    && isTaskBlockingQueue(task)
    && Number(task.deadlineMinutes || 0) > 0
  ).sort(compareTaskQueueOrder);
  if (!queuedTasks.length) return 0;

  const first = queuedTasks[0];
  const firstStartMs = timestampToDate(first.queueStartAt)?.getTime() || 0;
  const releasedBeforeFirst = releasedWasBlocking && compareTaskQueueOrder(releasedTask, first) < 0;
  const restartFirst = releasedBeforeFirst || !firstStartMs || firstStartMs > nowMs;
  let cursorMs = restartFirst
    ? nowMs
    : Math.max(nowMs, getTaskQueueEndMs(first));
  const batch = writeBatch(db);
  let changedCount = 0;
  const localQueueUpdates = [];

  queuedTasks.forEach((task, index) => {
    if (index === 0 && !restartFirst) return;
    const deadlineMinutes = Number(task.deadlineMinutes || 0);
    const newStartMs = cursorMs;
    const newEndMs = newStartMs + deadlineMinutes * 60 * 1000;
    cursorMs = newEndMs;

    // Khi việc trước đã quá hạn mà chưa xong, không chạy đồng hồ việc sau.
    // Giữ mốc cũ làm chỗ dự phòng; lượt thực tế được khóa bởi predecessor.
    if (index > 0 && !restartFirst && getTaskQueueEndMs(first) <= nowMs) return;

    const oldStartMs = timestampToDate(task.queueStartAt)?.getTime() || 0;
    const oldEndMs = timestampToDate(task.deadlineAt)?.getTime() || 0;

    if (Math.abs(oldStartMs - newStartMs) < 1000 && Math.abs(oldEndMs - newEndMs) < 1000) {
      return;
    }

    const nextQueueStartAt = Timestamp.fromDate(new Date(newStartMs));
    const nextDeadlineAt = Timestamp.fromDate(new Date(newEndMs));

    batch.update(doc(db, "tasks", task.id), {
      queueStartAt: nextQueueStartAt,
      deadlineAt: nextDeadlineAt
    });
    localQueueUpdates.push({ task, queueStartAt: nextQueueStartAt, deadlineAt: nextDeadlineAt });
    changedCount += 1;
  });

  if (!changedCount) return 0;

  await batch.commit();
  localQueueUpdates.forEach(({ task, queueStartAt, deadlineAt }) => {
    task.queueStartAt = queueStartAt;
    task.deadlineAt = deadlineAt;
  });
  return changedCount;
}

// Tính mốc bắt đầu đếm giờ thực sự cho 1 công việc mới của 1 nhân viên, đồng thời
// cập nhật luôn map hàng đợi để công việc TIẾP THEO của cùng người này (nếu có,
// trong cùng 1 lượt giao việc) được xếp nối tiếp theo đúng thứ tự.
function reserveQueueSlot(employeeQueueEnd, uid, deadlineMinutes, now) {
  const prevEnd = employeeQueueEnd[uid] || 0;
  const queueStartMs = Math.max(now.getTime(), prevEnd);
  const queueEndMs = queueStartMs + Number(deadlineMinutes || 0) * 60 * 1000;

  employeeQueueEnd[uid] = queueEndMs;

  return {
    queueStartDate: new Date(queueStartMs),
    deadlineDate: new Date(queueEndMs)
  };
}

function getUniqueAssignmentRecipients(items = []) {
  const recipientsByUid = new Map();

  items.forEach((item) => {
    const uid = String(item?.uid || item?.assignedToUid || "").trim();
    if (!uid || recipientsByUid.has(uid)) return;

    const name = String(
      item?.name
      || item?.assignedToName
      || item?.assignedEmployee?.name
      || item?.assignedEmployee?.email
      || getEmployeeDisplayNameByUid(uid, "")
      || "Nhân viên"
    ).trim();

    recipientsByUid.set(uid, name || "Nhân viên");
  });

  return Array.from(recipientsByUid, ([uid, name]) => ({ uid, name }));
}

function addWorkAssignmentHistoryToBatch(batch, {
  workOrderId,
  workOrderName,
  workOrderCreatedAt,
  recipients = [],
  taskIds = [],
  taskAssignments = [],
  taskCount = 0,
  source = "draft_dispatched"
} = {}) {
  if (!batch || !workOrderId || !workOrderName) return null;

  const uniqueRecipients = getUniqueAssignmentRecipients(recipients);
  if (!uniqueRecipients.length) return null;

  const historyRef = doc(collection(db, "workAssignmentHistory"));
  const safeTaskIds = Array.from(new Set(taskIds.map((id) => String(id || "").trim()).filter(Boolean)));
  const safeTaskAssignments = taskAssignments
    .map((item) => ({
      taskId: String(item?.taskId || item?.id || "").trim(),
      taskName: String(item?.taskName || item?.title || "").trim(),
      employeeUid: String(item?.employeeUid || item?.assignedToUid || item?.uid || "").trim(),
      employeeName: String(item?.employeeName || item?.assignedToName || item?.name || "").trim()
    }))
    .filter((item) => item.taskName && item.employeeUid)
    .filter((item, index, items) => items.findIndex((candidate) => (
      candidate.taskId === item.taskId
      && candidate.taskName === item.taskName
      && candidate.employeeUid === item.employeeUid
    )) === index);
  const safeTaskNames = Array.from(new Set(safeTaskAssignments.map((item) => item.taskName)));
  const createdAtValue = timestampToDate(workOrderCreatedAt)
    ? workOrderCreatedAt
    : serverTimestamp();

  batch.set(historyRef, {
    id: historyRef.id,
    workOrderId: String(workOrderId),
    workOrderName: String(workOrderName),
    workOrderCreatedAt: createdAtValue,
    assignedAt: serverTimestamp(),
    assignedByUid: state.user?.uid || "",
    assignedByName: state.profile?.name || state.user?.email || "Admin",
    assignedEmployeeUids: uniqueRecipients.map((item) => item.uid),
    assignedEmployeeNames: uniqueRecipients.map((item) => item.name),
    taskIds: safeTaskIds,
    taskNames: safeTaskNames,
    taskAssignments: safeTaskAssignments,
    taskCount: Math.max(1, Number(taskCount || safeTaskIds.length || 1)),
    source
  });

  return historyRef;
}

// Dùng chung cho cả 3 luồng: Lưu nháp mới, Sửa & lưu lại nháp, Sửa & giao việc luôn,
// và Tạo phiếu & giao việc ngay (trường hợp không sửa phiếu có sẵn).
async function persistWorkOrder(dispatch, button) {
  const isEditing = Boolean(state.editingWorkOrderId);
  const basePermission = isEditing ? "editWorkOrder" : "createWorkOrder";
  const baseMessage = isEditing
    ? "Tài khoản của bạn chưa được cấp quyền sửa Phiếu chưa giao."
    : "Tài khoản của bạn chưa được cấp quyền tạo Phiếu công việc.";

  if (!requirePermission(basePermission, baseMessage)) return;
  if (dispatch && !requirePermission("dispatchWorkOrder", "Tài khoản của bạn chưa được cấp quyền giao Phiếu công việc.")) return;

  setButtonLoading(button, true, dispatch ? "Đang giao việc..." : "Đang lưu...");

  try {
    if (state.editingWorkOrderId && getWorkOrderMeta(state.editingWorkOrderId)?.scheduledWorkOrder === true) {
      throw new Error("Phiếu tạo từ lịch không được lưu bằng luồng sửa Phiếu thông thường.");
    }
    const workOrderName = els.workOrderName.value.trim();

    if (!workOrderName) {
      throw new Error("Vui lòng nhập tên phiếu công việc.");
    }

    const rows = readTaskRowsData();
    const newHotelBudgets = await prepareHotelRowsForPersistence(rows);
    const validationError = dispatch ? validateTaskRows(rows) : validateTaskRowsForDraft(rows);

    if (validationError) {
      throw new Error(validationError);
    }

    const photoOptions = readPhotoRequirementOptions();
    const photoValidationError = validatePhotoRequirementOptions(photoOptions);

    if (photoValidationError) {
      throw new Error(photoValidationError);
    }

    const previousWorkOrderId = state.editingWorkOrderId;
    let preserveConvertedWorkOrderId = false;
    if (previousWorkOrderId && previousWorkOrderId !== "legacy" && isAdminProfile()) {
      try {
        const link = await getConvertedScheduledDraftLinkCallable({ workOrderId: previousWorkOrderId });
        preserveConvertedWorkOrderId = link.data?.linked === true;
      } catch (error) {
        if (String(error?.code || "").toLowerCase() !== "functions/not-found") throw error;
        // Bản máy chủ cũ chưa có callable này: Admin vẫn giữ mã Phiếu nháp
        // để không cắt liên kết lịch Spa khi sửa rồi giao việc.
        preserveConvertedWorkOrderId = true;
      }
    }

    if (dispatch) {
      const assignedHotelRows = rows.filter((row) => row.isHotel && row.assignedToUid);
      if (assignedHotelRows.length > 1) {
        throw new Error("Chỉ được giao 1 Phiếu Hotel tại một thời điểm. Hãy để các Phiếu Hotel còn lại ở trạng thái Chờ chọn người.");
      }
      if (assignedHotelRows.length === 1) {
        await assertNoOtherActiveHotelTask();
      }
    }

    const now = new Date();

    if (dispatch) {
      const employeesReceivingNewWork = rows
        .filter((row) => row.assignedToUid && !row.isLunchBreak)
        .map((row) => row.assignedToUid);
      await completeActiveLunchBreaksBeforeNewAssignment(employeesReceivingNewWork, now);
    }

    const batch = writeBatch(db);

    newHotelBudgets.forEach((budget) => {
      batch.set(doc(db, "hotelDailyBudgets", budget.dateKey), {
        id: budget.dateKey,
        date: budget.dateKey,
        petCount: budget.petCount,
        secondsPerPet: HOTEL_SECONDS_PER_PET,
        totalAllowedSeconds: budget.totalAllowedSeconds,
        consumedSeconds: 0,
        totalRequiredPhotoCount: budget.totalRequiredPhotoCount,
        uploadedPhotoCount: 0,
        createdByUid: state.user.uid,
        createdByName: state.profile?.name || state.user.email || "Admin",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });

    // Phiếu Spa chuyển từ lịch phải giữ nguyên mã để lịch còn theo dõi được người nhận việc.
    // Các Phiếu nháp khác vẫn dùng luồng xóa và tạo lại như trước.
    // Luôn giữ nguyên mốc tạo/lưu đầu tiên của Phiếu để Lịch sử giao việc hiển thị
    // đúng giờ tạo Phiếu, không bị đổi thành giờ giao việc sau khi sửa rồi giao.
    const previousWorkOrder = previousWorkOrderId
      ? getWorkOrderMeta(previousWorkOrderId)
      : null;
    const oldTasks = previousWorkOrderId
      ? state.tasks.filter((task) => (task.workOrderId || "legacy") === previousWorkOrderId)
      : [];
    const previousCreatedAtCandidates = [
      previousWorkOrder?.createdAt,
      ...oldTasks.map((task) => task.createdAt)
    ]
      .map((value) => timestampToDate(value))
      .filter(Boolean)
      .sort((a, b) => a.getTime() - b.getTime());
    const workOrderCreatedDate = previousCreatedAtCandidates[0] || now;
    const workOrderCreatedAtValue = Timestamp.fromDate(workOrderCreatedDate);

    if (previousWorkOrderId) {
      oldTasks.forEach((task) => batch.delete(doc(db, "tasks", task.id)));

      if (previousWorkOrderId !== "legacy" && !preserveConvertedWorkOrderId) {
        batch.delete(doc(db, "workOrders", previousWorkOrderId));
      }
    }

    const workOrderRef = preserveConvertedWorkOrderId
      ? doc(db, "workOrders", previousWorkOrderId)
      : doc(collection(db, "workOrders"));
    batch.set(workOrderRef, {
      id: workOrderRef.id,
      name: workOrderName,
      createdByUid: state.user.uid,
      createdByName: state.profile.name,
      createdAt: workOrderCreatedAtValue,
      updatedAt: serverTimestamp(),
      taskCount: rows.length,
      status: dispatch ? "dispatched" : "draft"
    });

    const notificationItems = [];
    const createdTaskRefs = [];

    // Chuẩn bị hàng đợi thời gian cho từng nhân viên xuất hiện trong phiếu này,
    // dựa trên các công việc HỌ đã được giao trước đó (ở bất kỳ phiếu nào khác).
    const employeeQueueEnd = dispatch
      ? getEmployeeQueueEndMap(rows.map((row) => row.assignedToUid))
      : {};

    rows.forEach((row) => {
      const taskRef = doc(collection(db, "tasks"));
      createdTaskRefs.push(taskRef);

      const assignedToUid = row.assignedToUid || "";
      const assignedToName = row.assignedEmployee?.name || "";
      const deadlineMinutes = Number(row.deadlineMinutes) || 0;

      const taskData = {
        id: taskRef.id,
        title: row.title,
        description: row.description,
        taskDate: row.taskDate || "",
        assignedToUid,
        assignedToName,
        assignedByUid: state.user.uid,
        assignedByName: state.profile.name,
        workOrderId: workOrderRef.id,
        workOrderName,
        // Lưu tổng số công việc của phiếu vào từng task để các màn hình có thể hiển thị thống nhất.
        workOrderTaskCount: rows.length,
        rowIndex: row.index,
        createdAt: serverTimestamp(),
        deadlineMinutes,
        isLunchBreak: Boolean(row.isLunchBreak),
        isHotel: Boolean(row.isHotel),
        isShip: Boolean(row.isShip),
        hotelPetCount: row.isHotel ? Number(row.hotelPetCount || 0) : 0,
        hotelAllowedMinutes: row.isHotel ? Number(row.hotelAllowedMinutes || 0) : 0,
        hotelPhotoRequired: Boolean(row.isHotel),
        hotelTotalRequiredPhotoCount: row.isHotel ? Number(row.hotelTotalRequiredPhotoCount || 0) : 0,
        hotelRequiredPhotoCount: row.isHotel ? Number(row.hotelRequiredPhotoCount || 0) : 0,
        hotelPhotoInstruction: row.isHotel ? String(row.hotelPhotoInstruction || "") : "",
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
        workPhotos: Array.isArray(row.workPhotos) ? row.workPhotos : [],
        workPhotoCount: Array.isArray(row.workPhotos) ? row.workPhotos.length : 0,
        lastWorkPhotoUploadedAt: getLatestUploadedAtFromPhotos(row.workPhotos || []),
        // Nghỉ trưa không cần ảnh. Hotel dùng hạn mức ảnh riêng theo ngày nên
        // không dùng bộ chặn ảnh thông thường của từng công việc.
        photoRequired: row.isLunchBreak || row.isHotel ? false : photoOptions.photoRequired,
        requiredPhotoCount: row.isLunchBreak || row.isHotel ? 0 : photoOptions.requiredPhotoCount,
        photos: [],
        photoCount: 0,
        lastPhotoUploadedAt: null
      };

      if (dispatch) {
        if (assignedToUid) {
          const { queueStartDate, deadlineDate } = reserveQueueSlot(employeeQueueEnd, assignedToUid, deadlineMinutes, now);

          taskData.status = getActiveTaskStatusFromFlags(row);
          taskData.dispatchedAt = serverTimestamp();
          taskData.queueStartAt = Timestamp.fromDate(queueStartDate);
          taskData.deadlineAt = Timestamp.fromDate(deadlineDate);

          const isQueued = queueStartDate.getTime() > now.getTime();
          const startNote = isQueued
            ? ` Do bạn còn công việc khác chưa hết thời gian quy định, công việc này sẽ tự bắt đầu tính giờ lúc ${formatDateTime(taskData.queueStartAt)}.`
            : "";

          notificationItems.push({
            recipientUid: assignedToUid,
            type: "task_assigned",
            title: "Bạn có công việc mới",
            message: `${state.profile.name || "Admin"} đã giao cho bạn: ${row.title} (phiếu “${workOrderName}”). Hạn hoàn thành: ${formatMinutes(deadlineMinutes)}.${startNote}`,
            taskId: taskRef.id,
            taskTitle: row.title
          });
        } else {
          taskData.status = "waiting_assignee";
          taskData.pauseStartedAt = serverTimestamp();
        }
      }

      batch.set(taskRef, taskData);
    });

    if (dispatch) {
      addWorkAssignmentHistoryToBatch(batch, {
        workOrderId: workOrderRef.id,
        workOrderName,
        // Đây là thời điểm Phiếu được tạo/lưu. assignedAt bên dưới là một mốc
        // riêng do máy chủ ghi khi giao việc thành công.
        workOrderCreatedAt: workOrderCreatedAtValue,
        recipients: rows
          .filter((row) => row.assignedToUid)
          .map((row) => ({
            uid: row.assignedToUid,
            name: row.assignedEmployee?.name || row.assignedEmployee?.email || row.assignedToName || ""
          })),
        taskIds: createdTaskRefs.map((item) => item.id),
        taskAssignments: rows
          .map((row, index) => ({
            taskId: createdTaskRefs[index]?.id || "",
            taskName: row.title || "",
            employeeUid: row.assignedToUid || "",
            employeeName: row.assignedEmployee?.name || row.assignedEmployee?.email || row.assignedToName || ""
          }))
          .filter((item) => item.employeeUid),
        taskCount: rows.length,
        source: previousWorkOrderId ? "draft_edited_and_dispatched" : "created_and_dispatched"
      });
    }

    await batch.commit();

    const adminWorkOrderNotification = {
      recipientUid: state.user.uid,
      type: dispatch ? "task_assigned_admin" : "work_order_draft_saved",
      title: dispatch ? "Đã tạo phiếu công việc" : "Đã lưu phiếu chưa giao việc",
      message: dispatch
        ? `Bạn đã tạo phiếu “${workOrderName}” với ${rows.length} công việc.`
        : `Bạn đã lưu phiếu “${workOrderName}” với ${rows.length} công việc ở trạng thái Chưa giao việc.`,
      taskId: createdTaskRefs[0]?.id || null,
      taskTitle: workOrderName
    };

    notificationItems.push(adminWorkOrderNotification);
    await createNotifications(notificationItems);

    state.editingWorkOrderId = null;
    els.workOrderName.value = "";
    resetTaskRows();
    resetPhotoRequirementControls();
    $("#taskModalTitle").textContent = "+ Tạo phiếu công việc";

    els.taskModal.classList.add("hidden");

    toast(
      dispatch
        ? `Đã tạo phiếu “${workOrderName}” với ${rows.length} công việc và gửi thông báo.`
        : `Đã lưu phiếu “${workOrderName}” (${rows.length} công việc) ở trạng thái Chưa giao việc.`,
      "success"
    );
  } catch (error) {
    console.error(error);
    toast(error.message || "Không lưu được phiếu công việc.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

async function createScheduledWorkOrder(button) {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được lên lịch Phiếu công việc.", "error");
    return;
  }

  const editingScheduleId = String(state.editingScheduledWorkOrderId || "");
  setButtonLoading(button, true, editingScheduleId ? "Đang lưu..." : "Đang lên lịch...");

  try {
    const name = els.workOrderName?.value?.trim() || "";
    const employeeGroupId = els.scheduledWorkOrderGroup?.value || "";
    const dateValue = els.scheduledWorkOrderDate?.value || "";
    const rawTimeValue = els.scheduledWorkOrderTime?.value || "";
    const timeValue = normalize24HourTimeValue(rawTimeValue);
    const assignmentCountdownMinutes = Number(els.scheduledWorkOrderCountdownMinutes?.value || 0);
    const repeatMode = els.scheduledWorkOrderRepeatMode?.value === "daily" ? "daily" : "none";
    const editDeletePolicy = els.scheduledWorkOrderEditDeletePolicy?.value === "locked" ? "locked" : "editable";
    const selectedGroup = state.employeeGroups.find((group) => group.id === employeeGroupId);

    if (!name) throw new Error("Vui lòng nhập tên Phiếu công việc.");
    if (!dateValue) throw new Error("Vui lòng chọn ngày lên lịch.");
    if (!timeValue) {
      const segments = scheduledTimeSegments();
      (segments.find((segment, index) => segment.textContent.length !== 2 || Number(segment.textContent) > (index === 0 ? 23 : 59)) || segments[0])?.focus({ preventScroll: true });
      throw new Error("Vui lòng nhập đủ Giờ : Phút : Giây hợp lệ theo khung 24 giờ.");
    }
    setScheduledWorkOrderTimeValue(timeValue);
    if (!selectedGroup) throw new Error("Vui lòng chọn Nhóm nhân viên hợp lệ.");
    if (!Number.isInteger(assignmentCountdownMinutes) || assignmentCountdownMinutes < 1 || assignmentCountdownMinutes > 1440) {
      throw new Error("Thời gian đếm ngược phải là số nguyên từ 1 đến 1440 phút.");
    }

    const scheduledMoment = new Date(dateValue + "T" + timeValue);
    if (!Number.isFinite(scheduledMoment.getTime())) {
      throw new Error("Ngày giờ lên lịch không hợp lệ.");
    }
    const editingSchedule = editingScheduleId
      ? state.scheduledWorkOrders.find((item) => item.id === editingScheduleId)
      : null;
    if (
      scheduledMoment.getTime() < Date.now() + 5000
      && String(editingSchedule?.status || "") !== "generated"
    ) {
      throw new Error("Thời điểm lên lịch phải sau thời điểm hiện tại ít nhất 5 giây.");
    }

    const rows = readTaskRowsData().map((row) => ({
      ...row,
      assignedToUid: "",
      assignedEmployee: null
    }));
    await prepareHotelRowsForPersistence(rows);
    const validationError = validateTaskRows(rows, { allowUntitled: true });
    if (validationError) throw new Error(validationError);

    const photoOptions = readPhotoRequirementOptions();
    const photoValidationError = validatePhotoRequirementOptions(photoOptions);
    if (photoValidationError) throw new Error(photoValidationError);

    const payloadRows = rows.map((row) => ({
      title: row.title,
      description: row.description,
      taskDate: dateValue,
      deadlineMinutes: Number(row.deadlineMinutes || 0),
      isLunchBreak: Boolean(row.isLunchBreak),
      isHotel: Boolean(row.isHotel),
      isShip: Boolean(row.isShip),
      hotelPetCount: Number(row.hotelPetCount || 0),
      workPhotos: Array.isArray(row.workPhotos) ? row.workPhotos : []
    }));

    const schedulePayload = {
      name,
      employeeGroupId,
      scheduledForMs: scheduledMoment.getTime(),
      assignmentCountdownMinutes,
      repeatMode,
      editDeletePolicy,
      photoRequired: photoOptions.photoRequired,
      requiredPhotoCount: photoOptions.requiredPhotoCount,
      rows: payloadRows
    };
    const result = editingScheduleId
      ? await updateScheduledWorkOrderCallable({ scheduleId: editingScheduleId, ...schedulePayload })
      : await createScheduledWorkOrderCallable(schedulePayload);

    if (editingScheduleId) {
      const refreshed = await listScheduledWorkOrdersCallable({});
      const refreshedSchedules = Array.isArray(refreshed?.data?.schedules)
        ? refreshed.data.schedules
        : [];
      const savedSchedule = refreshedSchedules.find((item) => item.id === editingScheduleId);
      const replacedHistoryId = String(result?.data?.replacedHistoryId || "");
      const replacedHistory = refreshedSchedules.find((item) => item.id === replacedHistoryId && item.status === "replaced");
      if (!savedSchedule || savedSchedule.editDeletePolicy !== editDeletePolicy) {
        throw new Error("Máy chủ chưa lưu quyền Sửa-Xóa của lịch. Cần triển khai Firebase Functions mới rồi thử lại.");
      }
      if (!replacedHistory) {
        throw new Error("Máy chủ chưa trả về lịch sử của lịch cũ. Vui lòng kiểm tra bản cập nhật Firebase Functions.");
      }
      state.scheduledWorkOrders = refreshedSchedules;
      state.editingScheduledWorkOrderId = "";
      resetScheduledWorkOrderFormForCreate();
      await openScheduledWorkOrderListModal({ focusScheduleId: savedSchedule.id });

      const groupName = result?.data?.employeeGroupName || selectedGroup.name || "Nhóm nhân viên";
      toast(
        `Đã cập nhật lịch “${name}” cho ${groupName} lúc ${formatDateTime(scheduledMoment)}.`,
        "success"
      );
      return;
    }

    if (editDeletePolicy === "locked" && result?.data?.editDeletePolicy !== "locked") {
      throw new Error("Máy chủ chưa xác nhận khóa Sửa-Xóa cho lịch mới. Cần triển khai Firebase Functions mới; hãy kiểm tra lịch vừa tạo trước khi thử lại.");
    }

    const createdScheduleId = String(result?.data?.scheduleId || "").trim();
    if (!createdScheduleId) {
      throw new Error("Máy chủ chưa trả về mã lịch vừa tạo. Vui lòng tải lại Danh sách lịch để kiểm tra.");
    }
    resetScheduledWorkOrderFormForCreate();
    await openScheduledWorkOrderListModal({ focusScheduleId: createdScheduleId });

    const groupName = result?.data?.employeeGroupName || selectedGroup.name || "Nhóm nhân viên";
    const repeatText = repeatMode === "daily" ? " và sẽ lặp lại hằng ngày" : "";
    toast(
      "Đã lên lịch Phiếu “" + name + "” cho " + groupName + " lúc " + formatDateTime(scheduledMoment)
      + `, đếm ngược ${assignmentCountdownMinutes} phút${repeatText}.`,
      "success"
    );
  } catch (error) {
    console.error(error);
    toast(error?.message || "Không thể lên lịch Phiếu công việc.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

els.createTaskForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (state.taskModalMode === "scheduled-draft-edit") {
    await saveScheduledDraftEdit(els.saveScheduledDraftEditBtn);
    return;
  }
  if (state.taskModalMode === "schedule") {
    await createScheduledWorkOrder(els.scheduleWorkOrderBtn);
    return;
  }
  await persistWorkOrder(true, $("#createTaskBtn"));
});

els.saveDraftBtn.addEventListener("click", async () => {
  await persistWorkOrder(false, els.saveDraftBtn);
});

els.scheduleWorkOrderBtn?.addEventListener("click", async () => {
  await createScheduledWorkOrder(els.scheduleWorkOrderBtn);
});

function returnToScheduledWorkOrderModal() {
  els.scheduledWorkOrderListModal?.classList.add("hidden");
  if (state.scheduledListReturnToTaskModal) {
    setTaskModalMode("schedule");
    els.taskModal?.classList.remove("hidden");
    window.scrollTo({ top: state.schedulePageScrollY || 0, behavior: "auto" });
  } else {
    els.taskModal?.classList.add("hidden");
    document.body.classList.remove("schedule-page-open");
    els.adminView?.classList.remove("hidden");
    window.scrollTo({ top: state.schedulePageReturnScrollY || 0, behavior: "auto" });
  }
  state.scheduledListReturnToTaskModal = false;
}

function returnToScheduledWorkOrderListFromEditor() {
  const scheduleId = state.editingScheduledWorkOrderId;
  if (!scheduleId) return;
  const returnToDashboard = state.scheduledEditorReturnToDashboard;
  const previousScrollTop = state.scheduledEditorListScrollTop;
  if (returnToDashboard) {
    closeTaskModal();
    openScheduledWorkOrderListModal({ focusScheduleId: scheduleId });
    return;
  }
  state.editingScheduledWorkOrderId = "";
  els.taskModal?.classList.add("hidden");
  resetScheduledWorkOrderFormForCreate();
  els.scheduledWorkOrderListModal?.classList.remove("hidden");
  syncScheduledWorkOrderListBackButtons();
  renderScheduledWorkOrderList();
  requestAnimationFrame(() => {
    const content = els.scheduledWorkOrderListModal?.querySelector(".scheduled-work-order-list-content");
    if (!content) return;
    content.scrollTop = previousScrollTop;
    const row = [...(els.scheduledWorkOrderList?.querySelectorAll("[data-scheduled-list-item-id]") || [])]
      .find((item) => item.dataset.scheduledListItemId === scheduleId);
    if (!row) {
      showScheduledWorkOrderInList(scheduleId);
      return;
    }
    const rowRect = row.getBoundingClientRect();
    const contentRect = content.getBoundingClientRect();
    if (rowRect.top < contentRect.top || rowRect.bottom > contentRect.bottom) {
      content.scrollTop += rowRect.top - contentRect.top - 12;
    }
    if (!row.hasAttribute("tabindex")) row.tabIndex = -1;
    row.focus({ preventScroll: true });
    row.classList.add("is-jump-target");
    setTimeout(() => row.classList.remove("is-jump-target"), 2400);
  });
}

function scheduledWorkOrderStatusLabel(status, waitingForAvailableEmployee = false) {
  if (String(status || "") === "generated" && waitingForAvailableEmployee) {
    return "Chờ nhân viên trống";
  }
  return ({
    pending: "Đang chờ đến giờ",
    generated: "Đã tạo Phiếu chưa giao việc",
    converted: "Đã chuyển thành Phiếu thường",
    assigned: "Đã giao việc",
    deleted: "Đã xóa",
    replaced: "Đã thay thế",
    cancelled: "Đã hủy",
    failed: "Tạo Phiếu thất bại"
  })[String(status || "")] || "Không xác định";
}

function formatScheduledListDateTime(milliseconds) {
  const date = new Date(Number(milliseconds || 0));
  if (!Number.isFinite(date.getTime())) return "--";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(date);
}

function formatScheduledReplacementDateTime(milliseconds) {
  const date = new Date(Number(milliseconds || 0));
  if (!Number.isFinite(date.getTime())) return "--";
  const time = new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  }).format(date);
  const day = new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit", month: "2-digit", year: "numeric"
  }).format(date);
  return `${time} ${day}`;
}

function scheduledReplacementTargets(schedules) {
  const targets = new Map();
  const byId = new Map(schedules.map((schedule) => [schedule.id, schedule]));
  const historiesBySource = new Map();
  schedules.forEach((schedule) => {
    if (schedule.status !== "replaced" || !schedule.sourceScheduleId) return;
    const history = historiesBySource.get(schedule.sourceScheduleId) || [];
    history.push(schedule);
    historiesBySource.set(schedule.sourceScheduleId, history);
  });
  historiesBySource.forEach((history, sourceScheduleId) => {
    history.sort((left, right) => (
      Number(left.replacedAtMs || 0) - Number(right.replacedAtMs || 0)
      || String(left.id).localeCompare(String(right.id))
    ));
    history.forEach((version, index) => {
      const successor = history[index + 1] || byId.get(sourceScheduleId);
      if (successor && Number(successor.scheduledForMs) > 0) targets.set(version.id, successor);
    });
  });
  return targets;
}

function scheduledWorkOrderMatchesStatusFilter(schedule, filterValue = "all") {
  const isLocked = schedule?.editDeletePolicy === "locked";
  if (filterValue === "locked") return isLocked;
  if (isLocked) return false;
  const status = String(schedule?.status || "pending");
  if (filterValue === "assigned") return status === "assigned";
  if (filterValue === "unassigned") return status === "pending" || status === "generated";
  if (filterValue === "deleted") return status === "deleted";
  if (filterValue === "replaced") return status === "replaced";
  if (filterValue === "converted") return status === "converted";
  return true;
}

function sortScheduledWorkOrdersForDisplay(schedules, filterValue = "all") {
  const chronological = [...schedules].sort((left, right) => (
    Number(left.scheduledForMs || 0) - Number(right.scheduledForMs || 0)
  ));
  if (filterValue !== "all" && filterValue !== "locked") return chronological;
  // Giữ thứ tự thời gian trong từng nhóm; lịch đã xóa luôn nằm cuối.
  const current = [];
  const completed = [];
  const replaced = [];
  const deleted = [];
  chronological.forEach((schedule) => {
    if (schedule.status === "deleted") deleted.push(schedule);
    else if (schedule.status === "replaced") replaced.push(schedule);
    else if (schedule.status === "assigned" || schedule.status === "converted") completed.push(schedule);
    else current.push(schedule);
  });
  return [...current, ...completed, ...replaced, ...deleted];
}

function scheduledWorkOrderFilterLabel(filterValue = "all") {
  return ({
    locked: "Không cho Sửa-Xóa",
    unassigned: "Chưa giao việc",
    assigned: "Đã giao việc",
    deleted: "Đã xóa",
    replaced: "Đã thay thế",
    converted: "Đã chuyển thành Phiếu thường"
  })[filterValue] || "Tất cả trạng thái";
}

function normalizeScheduledWorkOrderTimeFilter(filterValue = "today") {
  return ["today", "tomorrow", "yesterday", "this-month", "last-month", "date", "range", "all"].includes(filterValue)
    ? filterValue
    : "today";
}

function scheduledWorkOrderMonthKey(monthOffset = 0, referenceDate = new Date()) {
  return toLocalDateInputValue(new Date(
    referenceDate.getFullYear(), referenceDate.getMonth() + monthOffset, 1
  )).slice(0, 7);
}

function scheduledWorkOrderDateValue(schedule) {
  const date = new Date(Number(schedule?.scheduledForMs || 0));
  return Number.isFinite(date.getTime()) ? toLocalDateInputValue(date) : "";
}

function scheduledWorkOrderMatchesTimeFilter(schedule, filterValue = "today") {
  const activeFilter = normalizeScheduledWorkOrderTimeFilter(filterValue);
  if (activeFilter === "all") return true;
  const scheduleDate = scheduledWorkOrderDateValue(schedule);
  if (!scheduleDate) return false;
  if (activeFilter === "today") return scheduleDate === todayInputValue();
  if (activeFilter === "tomorrow") return scheduleDate === tomorrowInputValue();
  if (activeFilter === "yesterday") return scheduleDate === yesterdayInputValue();
  if (activeFilter === "this-month") return scheduleDate.slice(0, 7) === scheduledWorkOrderMonthKey();
  if (activeFilter === "last-month") return scheduleDate.slice(0, 7) === scheduledWorkOrderMonthKey(-1);
  if (activeFilter === "date") {
    return Boolean(state.scheduledWorkOrderDateFilter)
      && scheduleDate === state.scheduledWorkOrderDateFilter;
  }

  const fromDate = state.scheduledWorkOrderDateFromFilter;
  const toDate = state.scheduledWorkOrderDateToFilter;
  if (!fromDate || !toDate) return false;
  const rangeStart = fromDate <= toDate ? fromDate : toDate;
  const rangeEnd = fromDate <= toDate ? toDate : fromDate;
  return scheduleDate >= rangeStart && scheduleDate <= rangeEnd;
}

function scheduledWorkOrderTimeFilterLabel(filterValue = "today") {
  const activeFilter = normalizeScheduledWorkOrderTimeFilter(filterValue);
  if (activeFilter === "tomorrow") return "Ngày mai";
  if (activeFilter === "this-month") return "Tháng này";
  if (activeFilter === "last-month") return "Tháng trước";
  if (activeFilter === "all") return "Tất cả";
  if (activeFilter === "date") {
    return state.scheduledWorkOrderDateFilter
      ? `Ngày ${formatDateOnly(state.scheduledWorkOrderDateFilter)}`
      : "Ngày đã chọn";
  }
  if (activeFilter === "range") {
    if (!state.scheduledWorkOrderDateFromFilter || !state.scheduledWorkOrderDateToFilter) {
      return "Khoảng thời gian đã chọn";
    }
    const rangeStart = state.scheduledWorkOrderDateFromFilter <= state.scheduledWorkOrderDateToFilter
      ? state.scheduledWorkOrderDateFromFilter
      : state.scheduledWorkOrderDateToFilter;
    const rangeEnd = state.scheduledWorkOrderDateFromFilter <= state.scheduledWorkOrderDateToFilter
      ? state.scheduledWorkOrderDateToFilter
      : state.scheduledWorkOrderDateFromFilter;
    return `${formatDateOnly(rangeStart)} – ${formatDateOnly(rangeEnd)}`;
  }
  return activeFilter === "yesterday" ? "Hôm qua" : "Hôm nay";
}

function scheduledWorkOrderNavigationDateValue(filterValue = state.scheduledWorkOrderTimeFilter) {
  const activeFilter = normalizeScheduledWorkOrderTimeFilter(filterValue);
  if (activeFilter === "today") return todayInputValue();
  if (activeFilter === "tomorrow") return tomorrowInputValue();
  if (activeFilter === "yesterday") return yesterdayInputValue();
  return activeFilter === "date" ? state.scheduledWorkOrderDateFilter : "";
}

function shiftScheduledWorkOrderDate(dayOffset) {
  const dateValue = scheduledWorkOrderNavigationDateValue();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue) || ![-1, 1].includes(dayOffset)) return false;
  const [year, month, day] = dateValue.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  if (toLocalDateInputValue(date) !== dateValue) return false;
  date.setDate(date.getDate() + dayOffset);
  state.scheduledWorkOrderDateFilter = toLocalDateInputValue(date);
  state.scheduledWorkOrderTimeFilter = "date";
  return true;
}

function syncScheduledWorkOrderTimeFilterControls() {
  const activeFilter = normalizeScheduledWorkOrderTimeFilter(state.scheduledWorkOrderTimeFilter);
  state.scheduledWorkOrderTimeFilter = activeFilter;
  if (els.scheduledWorkOrderTimeFilter) els.scheduledWorkOrderTimeFilter.value = activeFilter;
  els.scheduledWorkOrderDateFilterField?.classList.toggle("hidden", activeFilter !== "date");
  els.scheduledWorkOrderDateRangeFilter?.classList.toggle("hidden", activeFilter !== "range");
  if (els.scheduledWorkOrderDateFilter) {
    els.scheduledWorkOrderDateFilter.value = state.scheduledWorkOrderDateFilter;
  }
  if (els.scheduledWorkOrderDateFromFilter) {
    els.scheduledWorkOrderDateFromFilter.value = state.scheduledWorkOrderDateFromFilter;
  }
  if (els.scheduledWorkOrderDateToFilter) {
    els.scheduledWorkOrderDateToFilter.value = state.scheduledWorkOrderDateToFilter;
  }
  const canNavigateDay = Boolean(scheduledWorkOrderNavigationDateValue(activeFilter));
  [els.scheduledWorkOrderPreviousDayBtn, els.scheduledWorkOrderNextDayBtn].forEach((button) => {
    if (button) button.disabled = !canNavigateDay;
  });
}

function resetScheduledWorkOrderTimeFilter() {
  const today = todayInputValue();
  state.scheduledWorkOrderTimeFilter = "today";
  state.scheduledWorkOrderDateFilter = today;
  state.scheduledWorkOrderDateFromFilter = today;
  state.scheduledWorkOrderDateToFilter = today;
  syncScheduledWorkOrderTimeFilterControls();
}

function renderScheduledWorkOrderAssigneeBadge(
  schedule,
  workOrders = state.workOrders,
  tasks = state.tasks,
  assignmentHistory = state.workAssignmentHistory
) {
  if (schedule?.hotelDelivered === true) return "";
  let names = schedule?.status === "converted"
    ? (Array.isArray(schedule.assignedToNames) ? schedule.assignedToNames : [])
    : schedule?.status === "assigned" ? [schedule.assignedToName] : [];
  if (schedule?.status === "assigned" && !names.some((name) => String(name || "").trim())) {
    const workOrderId = String(schedule.generatedWorkOrderId || `scheduled_${schedule.id}`).slice(0, 180);
    const workOrder = workOrders.find((item) => item.id === workOrderId && item.scheduleId === schedule.id);
    if (workOrder?.status === "dispatched" && workOrder.scheduledAssignedToName) {
      names = [workOrder.scheduledAssignedToName];
    } else {
      const history = assignmentHistory.find((item) => item.id === `scheduled_${schedule.id}`.slice(0, 180)
        && item.scheduleId === schedule.id);
      names = Array.isArray(history?.assignedEmployeeNames) ? history.assignedEmployeeNames : [];
    }
    if (!names.some((name) => String(name || "").trim())) {
      names = tasks.filter((task) => task.workOrderId === workOrderId && task.scheduleId === schedule.id
        && task.assignedToUid && !["draft", "waiting_assignee"].includes(task.status))
        .map((task) => task.assignedToName);
    }
  }
  if (schedule?.status === "converted"
    && !names.some((name) => String(name || "").trim()) && schedule.convertedWorkOrderId) {
    const workOrderId = schedule.convertedWorkOrderId;
    if (workOrders.some((item) => item.id === workOrderId && item.status === "dispatched")) {
      names = tasks.filter((task) => task.workOrderId === workOrderId && task.assignedToUid
        && !["draft", "waiting_assignee"].includes(task.status))
        .map((task) => task.assignedToName);
    }
  }
  const displayNames = [...new Set(names.map((name) => String(name || "").trim()).filter(Boolean))];
  if (!displayNames.length) return "";
  return `<span class="scheduled-work-order-assignee-badge">Nhân viên: ${displayNames.map(escapeHtml).join(", ")}</span>`;
}

function syncScheduledWorkOrderAssigneeBadges() {
  if (!els.scheduledWorkOrderList || els.scheduledWorkOrderListModal?.classList.contains("hidden")) return;
  const visibleRows = new Map([...els.scheduledWorkOrderList.querySelectorAll("[data-scheduled-list-item-id]")]
    .map((item) => [item.dataset.scheduledListItemId, item]));
  state.scheduledWorkOrders.forEach((schedule) => {
    const row = visibleRows.get(schedule.id);
    if (!row || !["assigned", "converted"].includes(schedule.status)) return;
    const badge = row.querySelector(".scheduled-work-order-assignee-badge");
    const desiredBadge = renderScheduledWorkOrderAssigneeBadge(schedule);
    if ((badge?.outerHTML || "") === desiredBadge) return;
    badge?.remove();
    if (desiredBadge) row.querySelector(".scheduled-work-order-status-badge")?.insertAdjacentHTML("afterend", desiredBadge);
  });
}

function renderScheduledWorkOrderList() {
  if (!els.scheduledWorkOrderList) return;
  const schedules = Array.isArray(state.scheduledWorkOrders) ? state.scheduledWorkOrders : [];
  const replacementTargets = scheduledReplacementTargets(schedules);
  const activeStatusFilter = ["all", "locked", "unassigned", "assigned", "deleted", "replaced", "converted"].includes(state.scheduledWorkOrderStatusFilter)
    ? state.scheduledWorkOrderStatusFilter
    : "all";
  const activeTimeFilter = normalizeScheduledWorkOrderTimeFilter(state.scheduledWorkOrderTimeFilter);
  const filteredSchedules = sortScheduledWorkOrdersForDisplay(schedules.filter((schedule) => (
    scheduledWorkOrderMatchesStatusFilter(schedule, activeStatusFilter)
    && scheduledWorkOrderMatchesTimeFilter(schedule, activeTimeFilter)
  )), activeStatusFilter);
  if (els.scheduledWorkOrderStatusFilter) {
    els.scheduledWorkOrderStatusFilter.value = activeStatusFilter;
  }
  syncScheduledWorkOrderTimeFilterControls();
  if (els.scheduledWorkOrderFilterCount) {
    els.scheduledWorkOrderFilterCount.textContent = `${filteredSchedules.length}/${schedules.length} lịch`;
  }
  if (!schedules.length) {
    els.scheduledWorkOrderList.innerHTML = '<div class="empty-state">Chưa có lịch Phiếu công việc nào.</div>';
    return;
  }
  if (!filteredSchedules.length) {
    const timeLabel = scheduledWorkOrderTimeFilterLabel(activeTimeFilter);
    const statusLabel = scheduledWorkOrderFilterLabel(activeStatusFilter);
    els.scheduledWorkOrderList.innerHTML = `<div class="empty-state">Không có lịch phù hợp với “${escapeHtml(timeLabel)}” và trạng thái “${escapeHtml(statusLabel)}”.</div>`;
    return;
  }

  els.scheduledWorkOrderList.innerHTML = filteredSchedules.map((schedule) => {
    const editable = canEditScheduledWorkOrder(schedule);
    const deletable = canDeleteScheduledWorkOrder(schedule);
    const assigned = schedule.status === "assigned";
    const converted = schedule.status === "converted";
    const deleted = schedule.status === "deleted";
    const replaced = schedule.status === "replaced";
    const replacementTarget = replaced ? replacementTargets.get(schedule.id) : null;
    const taskNames = Array.isArray(schedule.taskNames) && schedule.taskNames.length
      ? schedule.taskNames.join("; ")
      : "Chưa có tên công việc";
    const title = `${schedule.name || "Phiếu công việc"} - ${taskNames}`;
    const repeatLabel = schedule.repeatMode === "daily" ? "Lặp lại hằng ngày" : "Không lặp lại";
    const countdownMinutes = normalizeScheduledCountdownMinutes(schedule.assignmentCountdownMinutes);
    return `
      <article
        class="scheduled-work-order-list-item${editable ? " is-editable" : ""}${assigned ? " is-assigned" : ""}${converted ? " is-converted" : ""}${deleted ? " is-deleted" : ""}${replaced ? " is-replaced" : ""}"
        data-scheduled-list-item-id="${escapeHtml(schedule.id)}"
        ${editable ? `data-edit-scheduled-work-order="${escapeHtml(schedule.id)}" role="button" tabindex="0" aria-label="Chỉnh sửa lịch ${escapeHtml(schedule.name || "Phiếu công việc")}"` : ""}
      >
        <div class="scheduled-work-order-list-row${deletable ? "" : " is-locked"}">
          <div class="scheduled-work-order-list-main">
            <span class="scheduled-work-order-list-prefix">${escapeHtml(formatScheduledListDateTime(schedule.scheduledForMs))}, ${escapeHtml(schedule.employeeGroupName || "Nhóm nhân viên")}:</span>
            <span class="scheduled-work-order-list-title">“${escapeHtml(title)}”</span>
          </div>
          ${deletable ? `<button
            class="btn danger scheduled-work-order-delete-btn"
            type="button"
            data-delete-scheduled-work-order="${escapeHtml(schedule.id)}"
            aria-label="${deleted || replaced ? "Xóa vĩnh viễn lịch sử" : "Xóa lịch"} ${escapeHtml(schedule.name || "Phiếu công việc")}"
            title="${deleted || replaced ? "Xóa vĩnh viễn dòng lịch sử" : "Xóa lịch"}"
          >×</button>` : ""}
        </div>
        <div class="scheduled-work-order-list-meta">
          <span>${escapeHtml(repeatLabel)}</span>
          <span>Đếm ngược ${countdownMinutes} phút</span>
          <span>${deleted || replaced ? "Chỉ lưu lịch sử" : schedule.editDeletePolicy === "locked" ? "🔒 Không cho Sửa-Xóa" : "Cho phép Sửa-Xóa"}</span>
          <span class="scheduled-work-order-status-badge">${escapeHtml(scheduledWorkOrderStatusLabel(
            schedule.status,
            schedule.assignmentCountdownWaitingForAvailableEmployee === true
          ))}</span>
          ${renderScheduledWorkOrderAssigneeBadge(schedule)}
          ${assigned && schedule.hotelDelivered === true
            ? '<span class="scheduled-work-order-hotel-delivered-badge">Hotel đã mang đến</span>'
            : ""}
          ${replacementTarget ? `<button
            class="scheduled-work-order-replacement-link"
            type="button"
            data-show-scheduled-replacement="${escapeHtml(replacementTarget.id)}"
            aria-label="Xem lịch đã thay thế: ${escapeHtml(formatScheduledReplacementDateTime(replacementTarget.scheduledForMs))}"
          >Lịch mới: ${escapeHtml(formatScheduledReplacementDateTime(replacementTarget.scheduledForMs))} →</button>` : ""}
          ${deleted && schedule.deletionReason
            ? `<span class="scheduled-work-order-deletion-reason">Lý do: ${escapeHtml(schedule.deletionReason)}</span>`
            : ""}
        </div>
      </article>
    `;
  }).join("");
}

function showScheduledWorkOrderInList(scheduleId, { missingMessage = "Không còn tìm thấy lịch. Vui lòng tải lại danh sách." } = {}) {
  const target = state.scheduledWorkOrders.find((schedule) => schedule.id === scheduleId);
  if (!target) {
    toast(missingMessage, "error");
    return;
  }
  const targetDate = scheduledWorkOrderDateValue(target);
  if (!targetDate) {
    toast("Ngày của lịch đã thay thế không hợp lệ.", "error");
    return;
  }
  state.scheduledWorkOrderStatusFilter = target.editDeletePolicy === "locked" ? "locked" : "all";
  state.scheduledWorkOrderTimeFilter = "date";
  state.scheduledWorkOrderDateFilter = targetDate;
  renderScheduledWorkOrderList();
  requestAnimationFrame(() => {
    const row = [...(els.scheduledWorkOrderList?.querySelectorAll("[data-scheduled-list-item-id]") || [])]
      .find((item) => item.dataset.scheduledListItemId === scheduleId);
    const content = els.scheduledWorkOrderListModal?.querySelector(".scheduled-work-order-list-content");
    if (!row || !content) return;
    const rowRect = row.getBoundingClientRect();
    const contentRect = content.getBoundingClientRect();
    content.scrollTop += rowRect.top - contentRect.top - Math.max(0, (contentRect.height - rowRect.height) / 2);
    if (!row.hasAttribute("tabindex")) row.tabIndex = -1;
    row.focus({ preventScroll: true });
    row.classList.add("is-jump-target");
    setTimeout(() => row.classList.remove("is-jump-target"), 2400);
  });
}

function showScheduledReplacement(scheduleId) {
  showScheduledWorkOrderInList(scheduleId, {
    missingMessage: "Không còn tìm thấy lịch đã thay thế. Vui lòng tải lại danh sách."
  });
}

const scheduledWorkOrderListPageMedia = window.matchMedia("(max-width: 768px), (max-width: 1024px) and (max-height: 500px)");

function syncScheduledWorkOrderListPresentation() {
  if (!els.scheduledWorkOrderListModal) return;
  els.scheduledWorkOrderListModal.setAttribute("role", scheduledWorkOrderListPageMedia.matches ? "main" : "dialog");
  if (scheduledWorkOrderListPageMedia.matches) els.scheduledWorkOrderListModal.removeAttribute("aria-modal");
  else els.scheduledWorkOrderListModal.setAttribute("aria-modal", "true");
}

scheduledWorkOrderListPageMedia.addEventListener("change", syncScheduledWorkOrderListPresentation);

function syncScheduledWorkOrderListBackButtons() {
  const label = state.scheduledListReturnToTaskModal ? "Quay lại Lên lịch" : "Quay lại trang quản lý";
  els.scheduledWorkOrderListModal?.querySelectorAll("button[data-back-scheduled-work-order-list]").forEach((button) => {
    button.setAttribute("aria-label", label);
    button.title = label;
    if (!button.classList.contains("icon-btn")) button.textContent = `← ${label}`;
  });
}

async function openScheduledWorkOrderListModal({ focusScheduleId = "", focusMissingMessage = "" } = {}) {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được xem danh sách lịch.", "error");
    return;
  }
  if (els.scheduledWorkOrderList) {
    els.scheduledWorkOrderList.innerHTML = '<div class="empty-state">Đang tải danh sách lịch...</div>';
  }
  resetScheduledWorkOrderTimeFilter();
  if (els.scheduledWorkOrderStatusFilter) {
    els.scheduledWorkOrderStatusFilter.value = state.scheduledWorkOrderStatusFilter;
  }
  if (els.scheduledWorkOrderFilterCount) {
    els.scheduledWorkOrderFilterCount.textContent = "Đang tải...";
  }
  state.scheduledListReturnToTaskModal = Boolean(
    state.taskModalMode === "schedule"
    && els.taskModal
    && !els.taskModal.classList.contains("hidden")
  );
  if (state.scheduledListReturnToTaskModal) state.schedulePageScrollY = window.scrollY || 0;
  els.taskModal?.classList.add("hidden");
  syncScheduledWorkOrderListBackButtons();
  syncScheduledWorkOrderListPresentation();
  els.scheduledWorkOrderListModal?.classList.remove("hidden");
  const listContent = els.scheduledWorkOrderListModal?.querySelector(".scheduled-work-order-list-content");
  if (listContent) listContent.scrollTop = 0;
  setButtonLoading(els.viewScheduledWorkOrdersBtn, true, "Đang tải...");
  try {
    const result = await listScheduledWorkOrdersCallable({});
    state.scheduledWorkOrders = Array.isArray(result?.data?.schedules) ? result.data.schedules : [];
    renderScheduledWorkOrderList();
    if (focusScheduleId) {
      showScheduledWorkOrderInList(focusScheduleId, {
        missingMessage: focusMissingMessage
          || "Đã lưu lịch nhưng chưa tìm thấy lịch đó trong danh sách vừa tải. Vui lòng mở lại Danh sách lịch."
      });
    }
  } catch (error) {
    console.error(error);
    if (els.scheduledWorkOrderList) {
      els.scheduledWorkOrderList.innerHTML = '<div class="empty-state">Không tải được danh sách lịch. Vui lòng thử lại.</div>';
    }
    toast(error?.message || "Không tải được danh sách lịch.", "error");
  } finally {
    setButtonLoading(els.viewScheduledWorkOrdersBtn, false);
  }
}

function closeScheduledWorkOrderDeleteModal() {
  if (state.scheduledDeleteSubmitting) return;
  const scheduleId = state.deletingScheduledWorkOrderId;
  state.deletingScheduledWorkOrderId = "";
  els.scheduledWorkOrderDeleteModal?.classList.add("hidden");
  els.scheduledWorkOrderListModal?.classList.remove("hidden");
  document.body.classList.remove("scheduled-delete-dialog-open");
  const content = els.scheduledWorkOrderListModal?.querySelector(".scheduled-work-order-list-content");
  if (content) content.scrollTop = state.scheduledDeleteListScrollTop;
  const originalButton = [...(els.scheduledWorkOrderList?.querySelectorAll("[data-delete-scheduled-work-order]") || [])]
    .find((button) => button.dataset.deleteScheduledWorkOrder === scheduleId);
  (originalButton || els.scheduledWorkOrderStatusFilter)?.focus();
}

function openScheduledWorkOrderDeleteModal(scheduleId) {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được xóa lịch Phiếu công việc.", "error");
    return;
  }
  const schedule = state.scheduledWorkOrders.find((item) => item.id === scheduleId);
  if (!schedule) {
    toast("Lịch Phiếu công việc không còn tồn tại.", "error");
    return;
  }
  if (!canDeleteScheduledWorkOrder(schedule)) {
    toast(["deleted", "replaced"].includes(schedule.status)
      ? "Hãy bật quyền xóa Lịch Đã xóa và Đã thay thế trong Cài đặt trước."
      : "Lịch này đã khóa Sửa-Xóa và không thể xóa.", "info");
    return;
  }
  const deletingHistory = ["deleted", "replaced"].includes(schedule.status);
  state.deletingScheduledWorkOrderId = scheduleId;
  state.scheduledDeleteListScrollTop = els.scheduledWorkOrderListModal
    ?.querySelector(".scheduled-work-order-list-content")?.scrollTop || 0;
  if (els.scheduledWorkOrderDeleteSummary) {
    els.scheduledWorkOrderDeleteSummary.textContent = `“${schedule.name || "Phiếu công việc"}” • ${formatScheduledListDateTime(schedule.scheduledForMs)}`;
  }
  if (els.scheduledWorkOrderDeleteTitle) {
    els.scheduledWorkOrderDeleteTitle.textContent = deletingHistory ? "Xóa vĩnh viễn dòng lịch sử?" : "Lý do xóa lịch";
  }
  els.scheduledWorkOrderDeleteReasonField?.classList.toggle("hidden", deletingHistory);
  if (els.scheduledWorkOrderDeleteReason) {
    els.scheduledWorkOrderDeleteReason.value = "";
    els.scheduledWorkOrderDeleteReason.required = !deletingHistory;
  }
  if (els.scheduledWorkOrderDeleteWarning) {
    els.scheduledWorkOrderDeleteWarning.textContent = deletingHistory
      ? "Dòng lịch sử này sẽ bị xóa vĩnh viễn và không thể khôi phục. Lịch mới thay thế và các Phiếu đã giao không bị xóa."
      : "Lịch sẽ ngừng hoạt động và chỉ còn dòng lịch sử màu hồng. Nếu Phiếu chưa giao việc đã được tạo từ lịch này, Phiếu đó cũng sẽ bị xóa. Không thể hoàn tác.";
  }
  if (els.confirmScheduledWorkOrderDeleteBtn) {
    els.confirmScheduledWorkOrderDeleteBtn.textContent = deletingHistory ? "Xác nhận xóa vĩnh viễn" : "Xác nhận xóa lịch";
  }
  els.scheduledWorkOrderDeleteError?.classList.add("hidden");
  els.scheduledWorkOrderListModal?.classList.add("hidden");
  els.scheduledWorkOrderDeleteModal?.classList.remove("hidden");
  document.body.classList.add("scheduled-delete-dialog-open");
  requestAnimationFrame(() => (deletingHistory
    ? els.confirmScheduledWorkOrderDeleteBtn
    : els.scheduledWorkOrderDeleteReason)?.focus());
}

async function deleteScheduledWorkOrder(event) {
  event.preventDefault();
  if (state.scheduledDeleteSubmitting) return;
  const scheduleId = state.deletingScheduledWorkOrderId;
  const schedule = state.scheduledWorkOrders.find((item) => item.id === scheduleId);
  const deletingHistory = ["deleted", "replaced"].includes(schedule?.status);
  const reason = String(els.scheduledWorkOrderDeleteReason?.value || "").trim();
  if (!deletingHistory && (!reason || reason.length > 500)) {
    if (els.scheduledWorkOrderDeleteError) {
      els.scheduledWorkOrderDeleteError.textContent = "Vui lòng nhập lý do xóa lịch (tối đa 500 ký tự).";
      els.scheduledWorkOrderDeleteError.classList.remove("hidden");
    }
    els.scheduledWorkOrderDeleteReason?.focus();
    return;
  }
  if (!isAdminProfile() || !schedule || !canDeleteScheduledWorkOrder(schedule)) {
    closeScheduledWorkOrderDeleteModal();
    toast("Lịch này không còn có thể xóa.", "error");
    return;
  }

  state.scheduledDeleteSubmitting = true;
  setButtonLoading(els.confirmScheduledWorkOrderDeleteBtn, true, deletingHistory ? "Đang xóa vĩnh viễn..." : "Đang xóa...");
  try {
    if (deletingHistory) {
      await purgeScheduledWorkOrderHistoryCallable({ scheduleId, historyStatus: schedule.status });
      state.scheduledWorkOrders = state.scheduledWorkOrders.filter((item) => (
        item.id !== scheduleId || item.status !== schedule.status
      ));
    } else {
      await deleteScheduledWorkOrderCallable({ scheduleId, reason });
      state.scheduledWorkOrders = state.scheduledWorkOrders.map((item) => item.id === scheduleId
        ? { ...item, status: "deleted", deletionReason: reason, deletedAtMs: Date.now() }
        : item);
    }
    renderScheduledWorkOrderList();
    state.scheduledDeleteSubmitting = false;
    closeScheduledWorkOrderDeleteModal();
    toast(deletingHistory
      ? `Đã xóa vĩnh viễn dòng lịch sử “${schedule.name || "Phiếu công việc"}”.`
      : `Đã xóa lịch “${schedule.name || "Phiếu công việc"}”; dòng lịch sử vẫn được giữ lại.`, "success");
  } catch (error) {
    console.error(error);
    if (els.scheduledWorkOrderDeleteError) {
      els.scheduledWorkOrderDeleteError.textContent = error?.message || "Không thể xóa lịch Phiếu công việc.";
      els.scheduledWorkOrderDeleteError.classList.remove("hidden");
    }
    toast(error?.message || "Không thể xóa lịch Phiếu công việc.", "error");
  } finally {
    state.scheduledDeleteSubmitting = false;
    setButtonLoading(els.confirmScheduledWorkOrderDeleteBtn, false);
  }
}

els.scheduledWorkOrderDeleteForm?.addEventListener("submit", deleteScheduledWorkOrder);
els.scheduledWorkOrderDeleteReason?.addEventListener("input", () => {
  els.scheduledWorkOrderDeleteError?.classList.add("hidden");
});
$$('[data-cancel-scheduled-delete]').forEach((button) => {
  button.addEventListener("click", closeScheduledWorkOrderDeleteModal);
});

els.viewScheduledWorkOrdersBtn?.addEventListener("click", () => {
  if (state.editingScheduledWorkOrderId) {
    returnToScheduledWorkOrderListFromEditor();
    return;
  }
  openScheduledWorkOrderListModal();
});
els.viewScheduledWorkOrdersHeaderBtn?.addEventListener("click", () => {
  els.viewScheduledWorkOrdersBtn?.click();
});
els.scheduledWorkOrderStatusFilter?.addEventListener("change", () => {
  const nextFilter = els.scheduledWorkOrderStatusFilter?.value || "all";
  state.scheduledWorkOrderStatusFilter = ["locked", "unassigned", "assigned", "deleted", "replaced", "converted"].includes(nextFilter) ? nextFilter : "all";
  renderScheduledWorkOrderList();
});
els.scheduledWorkOrderTimeFilter?.addEventListener("change", () => {
  state.scheduledWorkOrderTimeFilter = normalizeScheduledWorkOrderTimeFilter(
    els.scheduledWorkOrderTimeFilter?.value || "today"
  );
  const today = todayInputValue();
  if (state.scheduledWorkOrderTimeFilter === "date" && !state.scheduledWorkOrderDateFilter) {
    state.scheduledWorkOrderDateFilter = today;
  }
  if (state.scheduledWorkOrderTimeFilter === "range") {
    if (!state.scheduledWorkOrderDateFromFilter) state.scheduledWorkOrderDateFromFilter = today;
    if (!state.scheduledWorkOrderDateToFilter) state.scheduledWorkOrderDateToFilter = today;
  }
  syncScheduledWorkOrderTimeFilterControls();
  renderScheduledWorkOrderList();
});
els.scheduledWorkOrderDateFilter?.addEventListener("change", () => {
  state.scheduledWorkOrderDateFilter = els.scheduledWorkOrderDateFilter?.value || "";
  renderScheduledWorkOrderList();
});
els.scheduledWorkOrderDateFromFilter?.addEventListener("change", () => {
  state.scheduledWorkOrderDateFromFilter = els.scheduledWorkOrderDateFromFilter?.value || "";
  renderScheduledWorkOrderList();
});
els.scheduledWorkOrderDateToFilter?.addEventListener("change", () => {
  state.scheduledWorkOrderDateToFilter = els.scheduledWorkOrderDateToFilter?.value || "";
  renderScheduledWorkOrderList();
});
els.scheduledWorkOrderPreviousDayBtn?.addEventListener("click", () => {
  if (shiftScheduledWorkOrderDate(-1)) renderScheduledWorkOrderList();
});
els.scheduledWorkOrderNextDayBtn?.addEventListener("click", () => {
  if (shiftScheduledWorkOrderDate(1)) renderScheduledWorkOrderList();
});
$$('[data-back-scheduled-work-order-list]').forEach((button) => {
  button.addEventListener("click", returnToScheduledWorkOrderModal);
});
els.scheduledWorkOrderList?.addEventListener("click", (event) => {
  const replacementLink = event.target.closest("[data-show-scheduled-replacement]");
  if (replacementLink) {
    showScheduledReplacement(replacementLink.dataset.showScheduledReplacement || "");
    return;
  }
  const button = event.target.closest("[data-delete-scheduled-work-order]");
  if (button) {
    openScheduledWorkOrderDeleteModal(button.dataset.deleteScheduledWorkOrder || "");
    return;
  }
  const item = event.target.closest("[data-edit-scheduled-work-order]");
  if (!item) return;
  openScheduledWorkOrderEditor(item.dataset.editScheduledWorkOrder || "");
});
els.scheduledWorkOrderList?.addEventListener("keydown", (event) => {
  if (!["Enter", " "].includes(event.key) || event.target.closest("button")) return;
  const item = event.target.closest("[data-edit-scheduled-work-order]");
  if (!item) return;
  event.preventDefault();
  openScheduledWorkOrderEditor(item.dataset.editScheduledWorkOrder || "");
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !els.scheduledWorkOrderDeleteModal?.classList.contains("hidden")) {
    event.preventDefault();
    closeScheduledWorkOrderDeleteModal();
    return;
  }
  if (event.key !== "Escape" || els.scheduledWorkOrderListModal?.classList.contains("hidden")) return;
  event.preventDefault();
  returnToScheduledWorkOrderModal();
});

async function dispatchWorkOrder(workOrderId, button) {
  if (!requirePermission("dispatchWorkOrder", "Tài khoản của bạn chưa được cấp quyền giao Phiếu công việc.")) return;

  const tasksInGroup = state.tasks
    .filter((task) => (task.workOrderId || "legacy") === workOrderId)
    // Sắp theo đúng thứ tự công việc trong phiếu (rowIndex) để hàng đợi theo nhân viên
    // được tính đúng thứ tự đã nhập, vì createdAt của các task tạo cùng lúc có thể trùng nhau.
    .sort((a, b) => Number(a.rowIndex ?? 0) - Number(b.rowIndex ?? 0));

  if (!tasksInGroup.length) {
    toast("Phiếu này chưa có công việc nào. Bấm “Sửa phiếu” để thêm công việc trước khi giao.", "error");
    return;
  }

  const validationRows = tasksInGroup.map((task, index) => ({
    index,
    taskId: task.id,
    title: task.title,
    taskDate: getTaskDateValue(task),
    assignedToUid: task.assignedToUid,
    assignedEmployee: state.employees.find((employee) => employee.uid === task.assignedToUid),
    deadlineMinutes: Number(task.deadlineMinutes || 0),
    isLunchBreak: Boolean(task.isLunchBreak),
    isHotel: Boolean(task.isHotel),
    isShip: Boolean(task.isShip),
    hotelPetCount: Number(task.hotelPetCount || 0),
    hotelAllowedMinutes: Number(task.hotelAllowedMinutes || 0),
    hotelTotalRequiredPhotoCount: Number(task.hotelTotalRequiredPhotoCount || 0),
    hotelRequiredPhotoCount: Number(task.hotelRequiredPhotoCount || 0),
    hotelPhotoInstruction: String(task.hotelPhotoInstruction || "")
  }));

  let newHotelBudgets = [];
  try {
    newHotelBudgets = await prepareHotelRowsForPersistence(validationRows);
  } catch (error) {
    toast(error.message || "Không kiểm tra được thời gian Hotel còn lại.", "error");
    return;
  }

  validationRows.forEach((row, index) => {
    Object.assign(tasksInGroup[index], {
      deadlineMinutes: row.deadlineMinutes,
      hotelPetCount: row.hotelPetCount,
      hotelAllowedMinutes: row.hotelAllowedMinutes,
      hotelTotalRequiredPhotoCount: row.hotelTotalRequiredPhotoCount,
      hotelRequiredPhotoCount: row.hotelRequiredPhotoCount,
      hotelPhotoInstruction: row.hotelPhotoInstruction
    });
  });

  const missingInfo = validationRows.find((task) => (
    !task.title ||
    !task.taskDate ||
    !Number(task.deadlineMinutes) ||
    Number(task.deadlineMinutes) <= 0
  ));

  if (missingInfo) {
    toast("Phiếu còn thiếu thông tin (tên công việc/ngày giao/thời gian). Bấm “Sửa phiếu” để hoàn thiện trước khi giao việc.", "error");
    return;
  }

  const lunchValidationError = validateTaskRows(validationRows);

  if (lunchValidationError) {
    toast(lunchValidationError, "error");
    return;
  }

  const assignedHotelTasks = tasksInGroup.filter((task) => isHotelTask(task) && task.assignedToUid);
  if (assignedHotelTasks.length > 1) {
    toast("Chỉ được giao 1 Phiếu Hotel tại một thời điểm. Hãy để các Phiếu Hotel còn lại ở trạng thái Chờ chọn người.", "error");
    return;
  }

  setButtonLoading(button, true, "Đang giao việc...");

  try {
    if (assignedHotelTasks.length === 1) {
      await assertNoOtherActiveHotelTask(tasksInGroup.map((task) => task.id));
    }

    const now = new Date();
    const employeesReceivingNewWork = tasksInGroup
      .filter((task) => task.assignedToUid && !isLunchBreakTask(task))
      .map((task) => task.assignedToUid);
    await completeActiveLunchBreaksBeforeNewAssignment(employeesReceivingNewWork, now);

    const batch = writeBatch(db);
    const notificationItems = [];

    newHotelBudgets.forEach((budget) => {
      batch.set(doc(db, "hotelDailyBudgets", budget.dateKey), {
        id: budget.dateKey,
        date: budget.dateKey,
        petCount: budget.petCount,
        secondsPerPet: HOTEL_SECONDS_PER_PET,
        totalAllowedSeconds: budget.totalAllowedSeconds,
        consumedSeconds: 0,
        totalRequiredPhotoCount: budget.totalRequiredPhotoCount,
        uploadedPhotoCount: 0,
        createdByUid: state.user.uid,
        createdByName: state.profile?.name || state.user.email || "Admin",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });

    // Hàng đợi seed từ các công việc ĐÃ GIAO khác (ngoài chính phiếu này, vì các task
    // trong tasksInGroup hiện vẫn đang ở trạng thái "draft" nên tự động bị loại khỏi map).
    const employeeQueueEnd = getEmployeeQueueEndMap(tasksInGroup.map((task) => task.assignedToUid));

    tasksInGroup.forEach((task) => {
      if (!task.assignedToUid) {
        batch.update(doc(db, "tasks", task.id), {
          status: "waiting_assignee",
          pauseStartedAt: serverTimestamp(),
          remainingMsAtPause: null,
          accumulatedWorkedMs: Number(task.accumulatedWorkedMs || 0),
          deadlineMinutes: Number(task.deadlineMinutes || 0),
          hotelPetCount: isHotelTask(task) ? Number(task.hotelPetCount || 0) : 0,
          hotelAllowedMinutes: isHotelTask(task) ? Number(task.hotelAllowedMinutes || 0) : 0,
          hotelPhotoRequired: isHotelTask(task),
          hotelTotalRequiredPhotoCount: isHotelTask(task) ? Number(task.hotelTotalRequiredPhotoCount || 0) : 0,
          hotelRequiredPhotoCount: isHotelTask(task) ? Number(task.hotelRequiredPhotoCount || 0) : 0,
          hotelPhotoInstruction: isHotelTask(task) ? String(task.hotelPhotoInstruction || "") : "",
          dispatchedAt: null,
          queueStartAt: null,
          deadlineAt: null
        });
        return;
      }

      const { queueStartDate, deadlineDate } = reserveQueueSlot(
        employeeQueueEnd,
        task.assignedToUid,
        Number(task.deadlineMinutes),
        now
      );

      batch.update(doc(db, "tasks", task.id), {
        status: getActiveTaskStatusFromFlags(task),
        dispatchedAt: serverTimestamp(),
        queueStartAt: Timestamp.fromDate(queueStartDate),
        deadlineAt: Timestamp.fromDate(deadlineDate),
        pauseStartedAt: null,
        remainingMsAtPause: null,
        accumulatedWorkedMs: Number(task.accumulatedWorkedMs || 0),
        deadlineMinutes: Number(task.deadlineMinutes || 0),
        hotelPetCount: isHotelTask(task) ? Number(task.hotelPetCount || 0) : 0,
        hotelAllowedMinutes: isHotelTask(task) ? Number(task.hotelAllowedMinutes || 0) : 0,
        hotelPhotoRequired: isHotelTask(task),
        hotelTotalRequiredPhotoCount: isHotelTask(task) ? Number(task.hotelTotalRequiredPhotoCount || 0) : 0,
        hotelRequiredPhotoCount: isHotelTask(task) ? Number(task.hotelRequiredPhotoCount || 0) : 0,
        hotelPhotoInstruction: isHotelTask(task) ? String(task.hotelPhotoInstruction || "") : ""
      });

      const isQueued = queueStartDate.getTime() > now.getTime();
      const startNote = isQueued
        ? ` Do bạn còn công việc khác chưa hết thời gian quy định, công việc này sẽ tự bắt đầu tính giờ lúc ${formatDateTime(Timestamp.fromDate(queueStartDate))}.`
        : "";

      notificationItems.push({
        recipientUid: task.assignedToUid,
        type: "task_assigned",
        title: "Bạn có công việc mới",
        message: `${state.profile.name || "Admin"} đã giao cho bạn: ${task.title} (phiếu “${task.workOrderName}”). Hạn hoàn thành: ${formatMinutes(task.deadlineMinutes)}.${startNote}`,
        taskId: task.id,
        taskTitle: task.title
      });
    });

    if (workOrderId !== "legacy") {
      batch.update(doc(db, "workOrders", workOrderId), { status: "dispatched" });
    }

    const workOrderMeta = getWorkOrderMeta(workOrderId);
    addWorkAssignmentHistoryToBatch(batch, {
      workOrderId,
      workOrderName: workOrderMeta?.name || tasksInGroup[0]?.workOrderName || "Phiếu công việc",
      workOrderCreatedAt: workOrderMeta?.createdAt || tasksInGroup[0]?.createdAt || Timestamp.fromDate(now),
      recipients: tasksInGroup
        .filter((task) => task.assignedToUid)
        .map((task) => ({ uid: task.assignedToUid, name: task.assignedToName })),
      taskIds: tasksInGroup.map((task) => task.id),
      taskAssignments: tasksInGroup
        .filter((task) => task.assignedToUid)
        .map((task) => ({
          taskId: task.id,
          taskName: task.title || "",
          employeeUid: task.assignedToUid,
          employeeName: task.assignedToName || ""
        })),
      taskCount: tasksInGroup.length,
      source: "draft_dispatched"
    });

    await batch.commit();

    notificationItems.push({
      recipientUid: state.user.uid,
      type: "task_assigned_admin",
      title: "Đã giao phiếu công việc",
      message: `Bạn đã giao phiếu “${tasksInGroup[0].workOrderName}” với ${tasksInGroup.length} công việc.`,
      taskId: tasksInGroup[0].id,
      taskTitle: tasksInGroup[0].workOrderName
    });

    await createNotifications(notificationItems);

    toast("Đã giao việc thành công và gửi thông báo.", "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không giao được việc.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

function getStoragePathFromPhoto(photo) {
  if (!photo) return "";

  if (photo.storagePath) return String(photo.storagePath);
  if (photo.fullPath) return String(photo.fullPath);
  if (photo.path) return String(photo.path);

  const url = String(photo.url || "");
  if (!url.includes("/o/")) return "";

  try {
    const encodedPath = url.split("/o/")[1]?.split("?")[0] || "";
    return decodeURIComponent(encodedPath);
  } catch (error) {
    console.warn("Không đọc được đường dẫn ảnh từ URL", error);
    return "";
  }
}

function getTaskPhotoStoragePaths(tasks = []) {
  const paths = new Set();

  tasks.forEach((task) => {
    [...getTaskPhotos(task), ...getTaskWorkPhotos(task)].forEach((photo) => {
      const path = getStoragePathFromPhoto(photo);
      if (path) paths.add(path);
    });
  });

  return Array.from(paths);
}

function isStorageObjectNotFound(error) {
  const code = String(error?.code || "").toLowerCase();
  const message = String(error?.message || "").toLowerCase();
  return code.includes("object-not-found") || message.includes("object does not exist");
}

async function deleteTaskPhotosFromStorage(tasks = []) {
  const paths = getTaskPhotoStoragePaths(tasks);
  const failed = [];
  let deleted = 0;

  for (const path of paths) {
    try {
      await deleteObject(storageRef(storage, path));
      deleted += 1;
    } catch (error) {
      if (isStorageObjectNotFound(error)) {
        continue;
      }

      console.error(`Không xoá được ảnh Storage: ${path}`, error);
      failed.push({ path, error });
    }
  }

  if (failed.length) {
    throw new Error(`Không xoá được ${failed.length} hình trong Firebase Storage. Hãy kiểm tra đã deploy storage.rules mới nhất rồi thử lại.`);
  }

  return { deleted, total: paths.length };
}

async function getCollectionDeleteOperations(collectionName) {
  const snapshot = await getDocs(collection(db, collectionName));
  return snapshot.docs.map((item) => (batch) => batch.delete(doc(db, collectionName, item.id)));
}

// Xóa riêng một công việc nhưng giữ nguyên Phiếu công việc.
// Quyền này dùng chung với quyền Xóa Phiếu để không phát sinh thêm một quyền quản trị mới.
// Sau khi xóa, hệ thống cập nhật lại số công việc/rowIndex của Phiếu và kéo lại hàng đợi
// thời gian của nhân viên nếu công việc bị xóa đang chiếm chỗ trong hàng đợi.
async function deleteSingleTask(taskId, button) {
  if (!isAdminProfile()) {
    toast("Chỉ tài khoản Admin mới được xóa riêng từng công việc trong Phiếu.", "error");
    return;
  }

  if (isWorkOrderDeletionLocked()) {
    toast("Chức năng Xóa công việc trong Phiếu đang bị khóa trong Cài đặt.", "error");
    return;
  }

  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) {
    toast("Không tìm thấy công việc cần xóa.", "error");
    return;
  }

  const workOrderId = task.workOrderId || "legacy";
  const tasksInGroup = state.tasks
    .filter((item) => (item.workOrderId || "legacy") === workOrderId)
    .slice()
    .sort((a, b) => Number(a.rowIndex ?? 0) - Number(b.rowIndex ?? 0));
  const remainingTasks = tasksInGroup.filter((item) => item.id !== task.id);
  const workOrder = workOrderId === "legacy" ? null : getWorkOrderMeta(workOrderId);
  const workOrderName = String(workOrder?.name || task.workOrderName || "Phiếu công việc").trim();
  const taskName = String(task.title || "(Chưa đặt tên công việc)").trim();

  const deletingLastTask = remainingTasks.length === 0;
  const confirmed = await requestDestructiveConfirmation({
    title: deletingLastTask ? "Xóa công việc cuối cùng và Phiếu?" : "Xóa công việc khỏi Phiếu?",
    message: deletingLastTask
      ? `Đây là công việc cuối cùng trong Phiếu “${workOrderName}”. Nếu xóa công việc “${taskName}”, toàn bộ Phiếu này cũng sẽ được xóa. Bạn có muốn tiếp tục không?`
      : `Bạn có thực sự muốn xóa công việc “${taskName}” khỏi Phiếu “${workOrderName}” không?`,
    details: deletingLastTask
      ? `Công việc, ảnh thuộc công việc và Phiếu “${workOrderName}” sẽ bị xóa. Lịch sử giao việc vẫn được giữ nguyên.`
      : `Chỉ công việc này và ảnh thuộc công việc này bị xóa. Phiếu “${workOrderName}” và các công việc còn lại vẫn được giữ nguyên. Lịch sử giao việc cũng không bị xóa.`,
    confirmLabel: deletingLastTask ? "Xóa công việc và Phiếu" : "Xóa công việc"
  });

  if (!confirmed) return;

  setButtonLoading(button, true, "Đang xoá...");

  try {
    await deleteTaskPhotosFromStorage([task]);

    const batch = writeBatch(db);
    batch.delete(doc(db, "tasks", task.id));

    // Chuẩn hóa lại thứ tự và tổng số công việc còn lại trong cùng Phiếu.
    remainingTasks.forEach((remainingTask, index) => {
      batch.update(doc(db, "tasks", remainingTask.id), {
        rowIndex: index,
        workOrderTaskCount: remainingTasks.length
      });
    });

    if (workOrderId !== "legacy" && workOrder) {
      if (!remainingTasks.length) {
        // Khi đây là công việc cuối cùng trong Phiếu, xóa luôn Phiếu công việc.
        // Lịch sử giao việc nằm ở collection riêng nên vẫn được giữ nguyên.
        batch.delete(doc(db, "workOrders", workOrderId));
      } else {
        batch.update(doc(db, "workOrders", workOrderId), {
          taskCount: remainingTasks.length
        });
      }
    }

    await batch.commit();

    // Nếu công việc bị xóa đang chạy/đang giữ chỗ thời gian, kéo các công việc
    // chờ phía sau của cùng nhân viên lên ngay để không còn khoảng trống sai.
    if (task.assignedToUid && isTaskBlockingQueue(task)) {
      try {
        await reflowQueuedTasksForEmployee(task.assignedToUid, task.id, new Date());
      } catch (queueError) {
        console.warn("Không cập nhật được hàng đợi sau khi xóa công việc", queueError);
      }
    }

    toast(
      remainingTasks.length
        ? `Đã xóa công việc “${taskName}”. Phiếu còn ${remainingTasks.length} công việc.`
        : `Đã xóa công việc cuối cùng và xóa luôn Phiếu “${workOrderName}”.`,
      "success"
    );
  } catch (error) {
    console.error(error);
    toast(error.message || "Không xóa được công việc.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

async function deleteWorkOrder(workOrderId, button) {
  if (!requirePermission("deleteWorkOrder", "Tài khoản của bạn chưa được cấp quyền xóa Phiếu công việc.")) return;

  if (isWorkOrderDeletionLocked()) {
    toast("Chức năng Xóa Phiếu đang bị khóa trong Cài đặt.", "error");
    return;
  }

  if (!state.adminTaskServerReady) {
    toast("Danh sách đầy đủ còn đang tải. Vui lòng thử xóa Phiếu lại sau ít giây.", "info");
    return;
  }

  const tasksInGroup = state.tasks.filter((task) => (task.workOrderId || "legacy") === workOrderId);

  const workOrder = getWorkOrderMeta(workOrderId);
  const workOrderName = String(workOrder?.name || tasksInGroup[0]?.workOrderName || "Phiếu công việc này").trim();
  const confirmed = await requestDestructiveConfirmation({
    title: "Xóa Phiếu công việc?",
    message: `Bạn có thực sự muốn xóa “${workOrderName}” cùng ${tasksInGroup.length} công việc bên trong không?`,
    details: "Toàn bộ ảnh báo cáo thuộc Phiếu cũng sẽ bị xóa khỏi Firebase Storage. Hành động này không thể hoàn tác.",
    confirmLabel: "Xóa Phiếu"
  });

  if (!confirmed) return;

  setButtonLoading(button, true, "Đang xoá...");

  try {
    await deleteTaskPhotosFromStorage(tasksInGroup);

    const batch = writeBatch(db);
    tasksInGroup.forEach((task) => batch.delete(doc(db, "tasks", task.id)));

    if (workOrderId !== "legacy") {
      batch.delete(doc(db, "workOrders", workOrderId));
    }

    await batch.commit();

    toast("Đã xoá phiếu và hình ảnh báo cáo trong phiếu.", "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không xoá được phiếu.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

// Firestore giới hạn tối đa 500 thao tác/batch, chia nhỏ để xoá an toàn số lượng lớn.
async function commitInChunks(operations, chunkSize = 450) {
  for (let i = 0; i < operations.length; i += chunkSize) {
    const batch = writeBatch(db);
    operations.slice(i, i + chunkSize).forEach((addToBatch) => addToBatch(batch));
    await batch.commit();
  }
}

async function deleteAllWorkOrders(button) {
  if (!requirePermission("deleteAllWorkOrders", "Tài khoản của bạn chưa được cấp quyền xóa toàn bộ Phiếu công việc.")) return;

  if (isWorkOrderDeletionLocked()) {
    toast("Chức năng Xóa Phiếu và Xóa toàn bộ Phiếu đang bị khóa trong Cài đặt.", "error");
    return;
  }

  if (!state.adminTaskServerReady || !state.adminWorkOrdersServerReady) {
    toast("Danh sách đầy đủ còn đang tải. Vui lòng thử xóa toàn bộ lại sau ít giây.", "info");
    return;
  }

  const hasAnyWorkData = Boolean(
    state.tasks.length
    || state.workOrders.length
    || state.hotelDailyReports.length
    || state.hotelDailyBudgets.length
    || state.notifications.length
  );

  if (!hasAnyWorkData) {
    toast("Không có dữ liệu phiếu công việc nào để xoá.", "info");
    return;
  }

  const ticketCount = new Set([
    ...state.tasks.map((task) => task.workOrderId || "legacy"),
    ...state.workOrders.map((wo) => wo.id)
  ]).size;
  const photoCount = getTaskPhotoStoragePaths(state.tasks).length;

  const confirmed = await requestDestructiveConfirmation({
    title: "Xóa toàn bộ Phiếu công việc?",
    message: `Bạn có thực sự muốn xóa TOÀN BỘ ${ticketCount} Phiếu công việc cùng ${state.tasks.length} công việc bên trong không?`,
    details: `Hệ thống sẽ giữ nguyên toàn bộ Lịch sử giao việc. Báo cáo Hotel, thống kê liên quan, thông báo cũ và ${photoCount} ảnh báo cáo trên Firebase Storage sẽ bị xóa. Hành động này không thể hoàn tác.`,
    confirmLabel: "Xóa toàn bộ"
  });

  if (!confirmed) return;

  setButtonLoading(button, true, "Đang xoá toàn bộ...");

  try {
    await deleteTaskPhotosFromStorage(state.tasks);

    const operations = [];

    state.tasks.forEach((task) => {
      operations.push((batch) => batch.delete(doc(db, "tasks", task.id)));
    });

    // Xoá theo state.workOrders (thay vì suy từ tasks) để không bỏ sót các phiếu
    // nháp chưa có công việc nào bên trong.
    state.workOrders.forEach((workOrder) => {
      operations.push((batch) => batch.delete(doc(db, "workOrders", workOrder.id)));
    });

    // Lịch sử giao việc là dữ liệu lưu trữ độc lập và chỉ được xóa bằng
    // hai nút chuyên dụng: Xóa từng dòng hoặc Xóa hết lịch sử.
    operations.push(...await getCollectionDeleteOperations("hotelDailyReports"));
    operations.push(...await getCollectionDeleteOperations("hotelDailyBudgets"));
    operations.push(...await getCollectionDeleteOperations("notifications"));

    await commitInChunks(operations);

    state.adminHotelReportDrafts = {};
    state.adminHotelReportHygiene = "pending";
    state.adminHotelEndPetCount = "";

    toast("Đã xoá toàn bộ phiếu, báo cáo, thống kê, thông báo và hình ảnh liên quan. Lịch sử giao việc được giữ nguyên.", "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không xoá được toàn bộ phiếu.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}


function isMobileManagementViewport() {
  return window.matchMedia?.("(max-width: 768px)")?.matches === true;
}

// Popup Bộ lọc được bọc trong một modal root toàn màn hình. Khi mở trên mobile,
// root được đưa trực tiếp vào <body> để không chịu ảnh hưởng của sticky, transform
// hoặc backdrop-filter ở bất kỳ phần tử tổ tiên nào. Việc căn giữa do flexbox xử lý.
const adminMobileFilterPortal = {
  initialized: false,
  rootAnchor: null
};

function initializeAdminMobileFilterPortal() {
  if (adminMobileFilterPortal.initialized) return;

  const root = els.adminMobileFilterModalRoot;
  if (!root || !root.parentNode) return;

  adminMobileFilterPortal.rootAnchor = document.createComment("admin-mobile-filter-modal-root-anchor");
  root.parentNode.insertBefore(adminMobileFilterPortal.rootAnchor, root);
  adminMobileFilterPortal.initialized = true;
}

function portalAdminMobileFilterToBody() {
  initializeAdminMobileFilterPortal();
  const root = els.adminMobileFilterModalRoot;
  if (root && root.parentNode !== document.body) {
    document.body.appendChild(root);
  }
}

function restoreAdminMobileFilterFromBody() {
  const root = els.adminMobileFilterModalRoot;
  const anchor = adminMobileFilterPortal.rootAnchor;
  if (root && anchor?.parentNode) {
    anchor.parentNode.insertBefore(root, anchor.nextSibling);
  }
}

function syncMobileSheetBodyLock() {
  const hasOpenSheet = Boolean(
    state.adminMobileFilterSheetOpen
    || state.employeeMobileFilterSheetOpen
    || els.adminEmployeeStatusDetailSheet?.classList.contains("is-open")
  );
  document.body.classList.toggle("mobile-sheet-open", hasOpenSheet && isMobileManagementViewport());
}

function hasVisibleTaskPanelMenuAction() {
  return [
    els.deleteAllWorkOrdersBtn,
    els.openWorkOrderSettingsBtn,
    els.openGoogleCalendarImportMobileBtn,
    els.openScheduledWorkOrderBtn
  ]
    .some((button) => button && !button.classList.contains("hidden"));
}

function setMobileTaskPanelMenuOpen(open) {
  const canShow = hasVisibleTaskPanelMenuAction();
  const shouldOpen = Boolean(open && canShow && isMobileManagementViewport());

  els.mobileTaskPanelMenu?.classList.toggle("is-open", shouldOpen);
  els.mobileTaskPanelMenu?.setAttribute("aria-hidden", String(!shouldOpen));
  els.mobileTaskPanelMenuBtn?.setAttribute("aria-expanded", String(shouldOpen));
}

function updateMobileTaskPanelMenuAvailability() {
  if (!els.mobileTaskPanelMenuBtn) return;
  const canShow = hasVisibleTaskPanelMenuAction();
  els.mobileTaskPanelMenuBtn.classList.toggle("hidden", !canShow);
  if (!canShow) setMobileTaskPanelMenuOpen(false);
}

function setAdminMobileFilterSheetOpen(open) {
  const shouldOpen = Boolean(open && isMobileManagementViewport());
  const root = els.adminMobileFilterModalRoot;

  if (shouldOpen) {
    portalAdminMobileFilterToBody();
  }

  state.adminMobileFilterSheetOpen = shouldOpen;
  root?.classList.toggle("is-open", shouldOpen);
  root?.setAttribute("aria-hidden", String(!shouldOpen));
  els.adminMobileFilterSheet?.classList.toggle("is-open", shouldOpen);

  if (els.adminMobileFilterSheet) {
    if (isMobileManagementViewport()) {
      els.adminMobileFilterSheet.setAttribute("role", "dialog");
      els.adminMobileFilterSheet.setAttribute("aria-modal", "true");
      els.adminMobileFilterSheet.setAttribute("aria-hidden", String(!shouldOpen));
    } else {
      els.adminMobileFilterSheet.setAttribute("role", "group");
      els.adminMobileFilterSheet.removeAttribute("aria-modal");
      els.adminMobileFilterSheet.removeAttribute("aria-hidden");
    }
  }

  els.adminMobileFilterOpenBtn?.setAttribute("aria-expanded", String(shouldOpen));

  if (els.adminMobileFilterBackdrop) {
    els.adminMobileFilterBackdrop.classList.toggle("hidden", !shouldOpen);
    if (shouldOpen) {
      requestAnimationFrame(() => {
        els.adminMobileFilterBackdrop?.classList.add("is-open");
      });
    } else {
      els.adminMobileFilterBackdrop.classList.remove("is-open");
    }
  }

  syncMobileSheetBodyLock();

  if (shouldOpen) {
    // Luôn bắt đầu từ đầu nội dung để tiêu đề Popup không bao giờ bị khuất.
    if (els.adminMobileFilterSheet) els.adminMobileFilterSheet.scrollTop = 0;
  } else {
    // Chờ hiệu ứng đóng xong rồi đưa modal root về đúng vị trí desktop ban đầu.
    window.setTimeout(() => {
      if (!state.adminMobileFilterSheetOpen) restoreAdminMobileFilterFromBody();
    }, 220);
  }
}

function getSelectOptionText(selectEl, fallback = "") {
  return selectEl?.selectedOptions?.[0]?.textContent?.trim() || fallback;
}

function getAdminActiveMobileFilterDescriptors() {
  const filters = [];

  if (state.adminStatusFilter !== "all") {
    filters.push({
      key: "status",
      label: getSelectOptionText(els.adminStatusFilter, "Trạng thái")
    });
  }

  if (state.adminStatusFilter === "completed" && state.adminCompletedTypeFilter !== "all") {
    filters.push({
      key: "completedType",
      label: getSelectOptionText(els.adminCompletedTypeFilter, "Nhóm hoàn thành")
    });
  }

  if (state.adminEmployeeFilter !== "all") {
    filters.push({
      key: "employee",
      label: getSelectOptionText(els.adminEmployeeFilter, "Nhân viên")
    });
  }

  const dateFilter = state.adminDateFilter || { mode: "all" };
  if (dateFilter.mode !== "all") {
    let label = getSelectOptionText(els.adminDateMode, "Thời gian");

    if (dateFilter.mode === "single" && dateFilter.single) {
      label = formatDateOnly(dateFilter.single);
    } else if (dateFilter.mode === "range") {
      if (dateFilter.from && dateFilter.to) {
        label = `${formatDateOnly(dateFilter.from)} – ${formatDateOnly(dateFilter.to)}`;
      } else if (dateFilter.from) {
        label = `Từ ${formatDateOnly(dateFilter.from)}`;
      } else if (dateFilter.to) {
        label = `Đến ${formatDateOnly(dateFilter.to)}`;
      }
    }

    filters.push({ key: "date", label });
  }

  return filters;
}

function updateAdminMobileFilterUI() {
  const filters = getAdminActiveMobileFilterDescriptors();

  if (els.adminMobileFilterCount) {
    els.adminMobileFilterCount.textContent = String(filters.length);
    els.adminMobileFilterCount.classList.toggle("hidden", filters.length === 0);
  }

  if (els.adminActiveFilterChips) {
    els.adminActiveFilterChips.innerHTML = filters
      .map((filter) => `
        <span class="mobile-active-filter-chip">
          <span title="${escapeHtml(filter.label)}">${escapeHtml(filter.label)}</span>
          <button type="button" data-clear-mobile-filter="${escapeHtml(filter.key)}" aria-label="Bỏ lọc ${escapeHtml(filter.label)}">×</button>
        </span>
      `)
      .join("");
  }
}

function getAdminMobileResultScopeLabel() {
  const filter = state.adminDateFilter || { mode: "all" };

  if (filter.mode === "today") return formatDateOnly(todayInputValue());
  if (filter.mode === "yesterday") return formatDateOnly(yesterdayInputValue());
  if (filter.mode === "current_month") return "Tháng này";
  if (filter.mode === "previous_month") return "Tháng trước";
  if (filter.mode === "single") return filter.single ? formatDateOnly(filter.single) : "Ngày cụ thể";
  if (filter.mode === "range") {
    if (filter.from && filter.to) return `${formatDateOnly(filter.from)} – ${formatDateOnly(filter.to)}`;
    if (filter.from) return `Từ ${formatDateOnly(filter.from)}`;
    if (filter.to) return `Đến ${formatDateOnly(filter.to)}`;
    return "Khoảng ngày";
  }

  return "Toàn thời gian";
}

function updateAdminMobileResultSummary(groupCount = 0) {
  if (!els.adminMobileResultSummary) return;
  const count = Math.max(0, Number(groupCount || 0));
  const itemLabel = state.adminStatusFilter === "assignment_history"
    ? "lịch sử giao việc"
    : state.adminStatusFilter === "all" && (state.workAssignmentHistory || []).length
      ? "mục"
      : "Phiếu công việc";
  els.adminMobileResultSummary.textContent = `▣ ${getAdminMobileResultScopeLabel()} • ${count} ${itemLabel}`;
}

function resetAdminMobileFilters() {
  state.adminStatusFilter = "all";
  state.adminCompletedTypeFilter = "all";
  state.adminEmployeeFilter = "all";
  state.adminDateFilter = {
    mode: "today",
    single: todayInputValue(),
    from: "",
    to: ""
  };

  if (els.adminStatusFilter) els.adminStatusFilter.value = "all";
  if (els.adminCompletedTypeFilter) els.adminCompletedTypeFilter.value = "all";
  if (els.adminEmployeeFilter) els.adminEmployeeFilter.value = "all";
  if (els.adminDateMode) els.adminDateMode.value = "today";
  if (els.adminSingleDate) els.adminSingleDate.value = todayInputValue();
  if (els.adminDateFrom) els.adminDateFrom.value = "";
  if (els.adminDateTo) els.adminDateTo.value = "";

  updateCompletedTypeFilterVisibility("admin");
  refreshDateFilterVisibility("admin");
  renderAdminTasks();
  renderAdminWorkOrderSuggestions();
}

function clearAdminMobileFilter(key) {
  if (key === "status") {
    state.adminStatusFilter = "all";
    state.adminCompletedTypeFilter = "all";
    if (els.adminStatusFilter) els.adminStatusFilter.value = "all";
    if (els.adminCompletedTypeFilter) els.adminCompletedTypeFilter.value = "all";
  } else if (key === "completedType") {
    state.adminCompletedTypeFilter = "all";
    if (els.adminCompletedTypeFilter) els.adminCompletedTypeFilter.value = "all";
  } else if (key === "employee") {
    state.adminEmployeeFilter = "all";
    if (els.adminEmployeeFilter) els.adminEmployeeFilter.value = "all";
  } else if (key === "date") {
    state.adminDateFilter = { mode: "all", single: "", from: "", to: "" };
    if (els.adminDateMode) els.adminDateMode.value = "all";
    if (els.adminSingleDate) els.adminSingleDate.value = "";
    if (els.adminDateFrom) els.adminDateFrom.value = "";
    if (els.adminDateTo) els.adminDateTo.value = "";
  }

  updateCompletedTypeFilterVisibility("admin");
  refreshDateFilterVisibility("admin");
  renderAdminTasks();
  renderAdminWorkOrderSuggestions();
}

function getEmployeeInitials(employee) {
  const name = getEmployeeSummaryName(employee).trim();
  if (!name) return "NV";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "NV";
}

function setEmployeeStatusDetailSheetOpen(open, type = "free") {
  // Dùng chung cửa sổ danh sách nhân viên cho cả desktop và mobile.
  // Mobile hiển thị dạng bottom sheet, desktop hiển thị popup giữa màn hình.
  const shouldOpen = Boolean(open);

  if (shouldOpen) {
    const config = getEmployeeStatusGroupConfig(type);
    const employees = state.adminEmployeeStatusGroups?.[type] || [];

    if (els.adminEmployeeStatusDetailTitle) {
      els.adminEmployeeStatusDetailTitle.textContent = `${config.detailTitle} (${employees.length})`;
    }

    if (els.adminEmployeeStatusDetailList) {
      els.adminEmployeeStatusDetailList.innerHTML = employees.length
        ? employees.map((employee) => `
            <div class="mobile-status-detail-person">
              <span class="mobile-status-detail-avatar">${escapeHtml(getEmployeeInitials(employee))}</span>
              <span title="${escapeHtml(getEmployeeSummaryName(employee))}">${escapeHtml(getEmployeeSummaryName(employee))}</span>
            </div>
          `).join("")
        : '<div class="mobile-status-detail-empty">Không có nhân viên trong nhóm này.</div>';
    }
  }

  els.adminEmployeeStatusDetailSheet?.classList.toggle("is-open", shouldOpen);
  els.adminEmployeeStatusDetailSheet?.setAttribute("aria-hidden", String(!shouldOpen));

  if (els.adminEmployeeStatusDetailBackdrop) {
    els.adminEmployeeStatusDetailBackdrop.classList.toggle("hidden", !shouldOpen);
    requestAnimationFrame(() => {
      els.adminEmployeeStatusDetailBackdrop?.classList.toggle("is-open", shouldOpen);
    });
  }

  document.body.classList.toggle(
    "employee-status-dialog-open",
    shouldOpen && !isMobileManagementViewport()
  );

  syncMobileSheetBodyLock();
}

// =========================
// Xác thực & Popup Cài đặt Phiếu công việc
// =========================
function clearWorkOrderSettingsAuthorization() {
  state.workOrderSettingsAuthorizationToken = "";
  state.workOrderSettingsAuthorizationExpiresAt = 0;
}

function hasValidWorkOrderSettingsAuthorization() {
  return Boolean(
    state.workOrderSettingsAuthorizationToken
    && Number(state.workOrderSettingsAuthorizationExpiresAt) > Date.now() + 3000
  );
}

function setWorkOrderSettingsPasswordError(message = "") {
  if (!els.workOrderSettingsPasswordError) return;
  els.workOrderSettingsPasswordError.textContent = message;
  els.workOrderSettingsPasswordError.classList.toggle("hidden", !message);
}

function openWorkOrderSettingsPasswordModal() {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được thay đổi Cài đặt Phiếu công việc.", "error");
    return;
  }

  clearWorkOrderSettingsAuthorization();
  setWorkOrderSettingsPasswordError("");

  if (els.workOrderSettingsPasswordInput) {
    els.workOrderSettingsPasswordInput.value = "";
    els.workOrderSettingsPasswordInput.type = "password";
  }
  if (els.toggleWorkOrderSettingsPasswordBtn) {
    els.toggleWorkOrderSettingsPasswordBtn.textContent = "Hiện";
    els.toggleWorkOrderSettingsPasswordBtn.setAttribute("aria-pressed", "false");
  }

  els.workOrderSettingsPasswordModal?.classList.remove("hidden");
  els.workOrderSettingsPasswordModal?.setAttribute("aria-hidden", "false");
  document.body.classList.add("work-order-settings-password-open");
  setMobileTaskPanelMenuOpen(false);

  requestAnimationFrame(() => {
    els.workOrderSettingsPasswordInput?.focus({ preventScroll: true });
  });
}

function closeWorkOrderSettingsPasswordModal({ preserveAuthorization = false } = {}) {
  els.workOrderSettingsPasswordModal?.classList.add("hidden");
  els.workOrderSettingsPasswordModal?.setAttribute("aria-hidden", "true");
  document.body.classList.remove("work-order-settings-password-open");
  setWorkOrderSettingsPasswordError("");

  if (els.workOrderSettingsPasswordInput) {
    els.workOrderSettingsPasswordInput.value = "";
    els.workOrderSettingsPasswordInput.type = "password";
  }

  if (!preserveAuthorization) clearWorkOrderSettingsAuthorization();
}

function getSettingsPasswordErrorMessage(error) {
  const code = String(error?.code || "");
  if (code.includes("resource-exhausted")) {
    return "Bạn đã nhập sai quá nhiều lần. Vui lòng chờ vài phút rồi thử lại.";
  }
  if (code.includes("unauthenticated")) {
    return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
  }
  if (code.includes("permission-denied")) {
    return "Mật khẩu không đúng hoặc tài khoản không có quyền Admin.";
  }
  if (code.includes("invalid-argument")) {
    return "Vui lòng nhập mật khẩu Cài đặt.";
  }
  if (code.includes("unavailable") || code.includes("deadline-exceeded")) {
    return "Không kết nối được máy chủ xác thực. Vui lòng kiểm tra mạng và thử lại.";
  }
  return "Không xác thực được mật khẩu Cài đặt. Vui lòng thử lại.";
}

function syncWorkOrderSettingsLimitControls() {
  const enabled = els.enableMaxExtendMinutes?.checked === true;
  els.maxExtendMinutesOptions?.classList.toggle("is-disabled", !enabled);
  els.maxExtendMinutesOptions?.querySelectorAll('input[name="maxExtendMinutes"]').forEach((input) => {
    input.disabled = !enabled;
  });
}

function getCurrentFreeEmployeesForWorkSupervisionSettings() {
  if (!state.adminUsersSnapshotReady || !state.adminTaskDataReady) return [];
  const cached = Array.isArray(state.adminEmployeeStatusGroups?.free)
    ? state.adminEmployeeStatusGroups.free
    : [];
  if (cached.length || !Array.isArray(state.employees)) return [...cached];

  const workingEmployees = state.employees.filter(isEmployeeWorking);
  const busyUids = new Set();
  state.tasks.forEach((task) => {
    if (isTaskBlockingEmployeeForSummary(task)) {
      busyUids.add(String(task.assignedToUid || "").trim());
    }
  });
  return workingEmployees.filter((employee) => !busyUids.has(employee.uid));
}

function getSelectedWorkSupervisionExcludedEmployeeUids() {
  if (!els.workSupervisionExcludedEmployeeList) return [];
  return [...els.workSupervisionExcludedEmployeeList.querySelectorAll('input[data-work-supervision-excluded-uid]:checked')]
    .map((input) => String(input.value || "").trim())
    .filter(Boolean);
}

function populateWorkSupervisionExcludedEmployeeOptions(settings = getWorkOrderControlSettings()) {
  const list = els.workSupervisionExcludedEmployeeList;
  if (!list) return;
  if (!state.adminUsersSnapshotReady || !state.adminTaskDataReady) {
    list.innerHTML = '<p class="work-supervision-excluded-empty">Đang tải trạng thái nhân viên...</p>';
    delete list.dataset.initialized;
    return;
  }

  const checkedBeforeRender = getSelectedWorkSupervisionExcludedEmployeeUids();
  const hasRenderedBefore = list.dataset.initialized === "true";
  const selectedUids = hasRenderedBefore
    ? checkedBeforeRender
    : [...(settings.workSupervisionExcludedEmployeeUids || [])];
  const selectedSet = new Set(selectedUids);
  const freeEmployees = getCurrentFreeEmployeesForWorkSupervisionSettings()
    .slice()
    .sort((a, b) => getEmployeeSummaryName(a).localeCompare(getEmployeeSummaryName(b), "vi"));
  const optionEmployees = [...freeEmployees];

  selectedUids.forEach((uid) => {
    if (optionEmployees.some((employee) => employee.uid === uid)) return;
    const storedEmployee = state.employees.find((employee) => employee.uid === uid);
    optionEmployees.push(storedEmployee || {
      uid,
      name: settings.workSupervisionExcludedEmployeeNames?.[uid] || "Nhân viên đã chọn"
    });
  });

  optionEmployees.sort((a, b) => getEmployeeSummaryName(a).localeCompare(getEmployeeSummaryName(b), "vi"));

  if (!optionEmployees.length) {
    list.innerHTML = '<p class="work-supervision-excluded-empty">Hiện chưa có nhân viên nào thuộc nhóm chưa được giao việc.</p>';
    list.dataset.initialized = "true";
    return;
  }

  const freeUidSet = new Set(freeEmployees.map((employee) => employee.uid));
  list.innerHTML = optionEmployees.map((employee) => {
    const uid = String(employee.uid || "").trim();
    const isChecked = selectedSet.has(uid);
    const unavailableSuffix = freeUidSet.has(uid) ? "" : " · hiện không thuộc nhóm chưa có việc";
    return `
      <label class="work-supervision-excluded-option${isChecked ? " is-selected" : ""}">
        <input
          type="checkbox"
          value="${escapeHtml(uid)}"
          data-work-supervision-excluded-uid
          ${isChecked ? "checked" : ""}
        />
        <span class="work-supervision-excluded-check" aria-hidden="true">✓</span>
        <span class="work-supervision-excluded-name">${escapeHtml(getEmployeeSummaryName(employee))}</span>
        ${unavailableSuffix ? `<small>${escapeHtml(unavailableSuffix.replace(/^ · /, ""))}</small>` : ""}
      </label>
    `;
  }).join("");
  list.dataset.initialized = "true";
}

function syncWorkSupervisionSettingControls() {
  const enabled = els.enableWorkSupervision?.checked === true;
  els.workSupervisionSettingControls?.classList.toggle("is-disabled", !enabled);
  if (els.workSupervisionCountdownMinutes) els.workSupervisionCountdownMinutes.disabled = !enabled;
  if (els.workSupervisionLunchCreditMinutes) els.workSupervisionLunchCreditMinutes.disabled = !enabled;
  els.workSupervisionExcludedEmployeeList?.querySelectorAll('input[data-work-supervision-excluded-uid]').forEach((input) => {
    input.disabled = !enabled;
    input.closest('.work-supervision-excluded-option')?.classList.toggle('is-selected', input.checked);
  });

  const minutes = Math.min(30, Math.max(1, Math.trunc(Number(els.workSupervisionCountdownMinutes?.value || 5))));
  const lunchCreditMinutes = Math.min(30, Math.max(0, Math.trunc(Number(els.workSupervisionLunchCreditMinutes?.value || 0))));
  if (els.workSupervisionSettingHelp) {
    const selectedUids = getSelectedWorkSupervisionExcludedEmployeeUids();
    const selectedNames = selectedUids.map((uid) => {
      const input = els.workSupervisionExcludedEmployeeList?.querySelector(`input[data-work-supervision-excluded-uid][value="${CSS.escape(uid)}"]`);
      return input?.closest('.work-supervision-excluded-option')?.querySelector('.work-supervision-excluded-name')?.textContent?.trim() || uid;
    });
    els.workSupervisionSettingHelp.textContent = selectedNames.length
      ? `Mỗi nhân viên có một bộ đếm riêng kéo dài ${minutes} phút. Khi hết giờ, Phiếu nghỉ trưa được cộng sẵn ${lunchCreditMinutes} phút. Đã miễn giám sát ${selectedNames.length} nhân viên: ${selectedNames.join(", ")}.`
      : `Mỗi nhân viên thuộc diện giám sát có một bộ đếm riêng kéo dài ${minutes} phút. Khi hết giờ, Phiếu nghỉ trưa được cộng sẵn ${lunchCreditMinutes} phút. Trang Admin thấy toàn bộ bộ đếm; mỗi nhân viên chỉ thấy bộ đếm của chính mình.`;
  }
}

function populateManualLunchControls() {
  const now = localDateTimeInputValues();
  if (!els.manualLunchDate.value) els.manualLunchDate.value = now.date;
  els.manualLunchDate.max = now.date;
  if (!els.manualLunchTime.value) els.manualLunchTime.value = now.time.slice(0, 5);
  const selected = new Set([...els.manualLunchEmployees.querySelectorAll("input:checked")].map((input) => input.value));
  const employees = state.employees.filter((employee) => employee.role === "employee")
    .slice().sort((a, b) => getEmployeeSummaryName(a).localeCompare(getEmployeeSummaryName(b), "vi"));
  els.manualLunchEmployees.innerHTML = employees.map((employee) => `
    <label><input type="checkbox" value="${escapeHtml(employee.uid)}" ${selected.has(employee.uid) ? "checked" : ""} />
      <span>${escapeHtml(getEmployeeSummaryName(employee))}</span></label>`).join("")
    || '<p class="work-order-setting-help">Đang tải danh sách nhân viên. Hãy mở lại Cài đặt sau khi đồng bộ xong.</p>';
  [els.manualLunchPickHour, els.manualLunchPickMinute].forEach((select, index) => {
    select.innerHTML = Array.from({ length: index === 0 ? 24 : 60 }, (_, value) =>
      `<option value="${String(value).padStart(2, "0")}">${String(value).padStart(2, "0")}</option>`).join("");
  });
  syncManualLunchTimePicker();
}

function syncManualLunchTimePicker() {
  const value = normalize24HourTimeValue(els.manualLunchTime.value);
  if (!value) return;
  els.manualLunchPickHour.value = value.slice(0, 2);
  els.manualLunchPickMinute.value = value.slice(3, 5);
}

els.manualLunchTime?.addEventListener("change", () => {
  const value = normalize24HourTimeValue(els.manualLunchTime.value);
  if (value) els.manualLunchTime.value = value.slice(0, 5);
  syncManualLunchTimePicker();
});
els.manualLunchTimePicker?.addEventListener("toggle", () => {
  if (els.manualLunchTimePicker.open) syncManualLunchTimePicker();
});
els.manualLunchApplyTime?.addEventListener("click", () => {
  els.manualLunchTime.value = `${els.manualLunchPickHour.value}:${els.manualLunchPickMinute.value}`;
  els.manualLunchTimePicker.open = false;
});

// Reuse the same request ID after a network failure: the server may have
// committed even when the response was lost. Changing inputs starts a new request.
let manualLunchAttempt = null;
els.manualLunchForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (els.createManualLunchBtn.disabled) return;
  const result = els.manualLunchResult;
  result.textContent = "";
  if (!isAdminProfile() || !hasValidWorkOrderSettingsAuthorization()) {
    result.textContent = "Phiên Cài đặt đã hết hạn. Hãy đóng và mở lại Cài đặt để xác thực.";
    return;
  }
  const employeeUids = [...els.manualLunchEmployees.querySelectorAll("input:checked")].map((input) => input.value).sort();
  const date = els.manualLunchDate.value;
  const time = els.manualLunchTime.value.trim();
  const hours = Number(els.manualLunchHours.value), minutesPart = Number(els.manualLunchMinutes.value);
  const minutes = hours * 60 + minutesPart;
  const atMs = Date.parse(`${date}T${time}:00+07:00`);
  if (!employeeUids.length) { result.textContent = "Hãy chọn ít nhất một nhân viên."; return; }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !Number.isFinite(atMs) || atMs > Date.now()) {
    result.textContent = "Hãy chọn ngày giờ hiện tại hoặc quá khứ, theo định dạng 24 giờ HH:mm."; return;
  }
  if (!Number.isInteger(hours) || !Number.isInteger(minutesPart) || hours < 0 || minutesPart < 0
    || minutesPart > 59 || minutes <= 0 || minutes > 168 * 60) {
    result.textContent = "Thời gian nghỉ trưa phải lớn hơn 0 và tối đa 168 giờ; phút từ 00 đến 59."; return;
  }
  const payload = { date, time, minutes, employeeUids };
  const signature = JSON.stringify(payload);
  if (manualLunchAttempt?.signature !== signature) manualLunchAttempt = { signature, requestId: crypto.randomUUID() };
  setButtonLoading(els.createManualLunchBtn, true, "Đang tạo Phiếu...");
  try {
    const response = await createCompletedLunchBreaksCallable({ ...payload, requestId: manualLunchAttempt.requestId,
      authorizationToken: state.workOrderSettingsAuthorizationToken });
    result.textContent = `Đã tạo ${response.data.createdCount} Phiếu nghỉ trưa đã hoàn thành, mỗi Phiếu ${formatMinutes(minutes)}. Không gửi thông báo cho nhân viên.`;
    manualLunchAttempt = null;
    els.manualLunchEmployees.querySelectorAll("input").forEach((input) => { input.checked = false; });
  } catch (error) {
    console.error("Không tạo được Phiếu nghỉ trưa đã hoàn thành:", error);
    result.textContent = error?.message || "Không tạo được Phiếu. Hãy thử lại.";
  } finally {
    setButtonLoading(els.createManualLunchBtn, false);
  }
});

function openWorkOrderSettingsModal() {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được thay đổi Cài đặt Phiếu công việc.", "error");
    return;
  }

  if (!hasValidWorkOrderSettingsAuthorization()) {
    openWorkOrderSettingsPasswordModal();
    return;
  }

  const settings = getWorkOrderControlSettings();
  const hasLimit = Boolean(settings.maxExtendMinutes);
  if (els.enableMaxExtendMinutes) els.enableMaxExtendMinutes.checked = hasLimit;
  if (els.preventWorkOrderDeletion) {
    els.preventWorkOrderDeletion.checked = settings.preventWorkOrderDeletion;
  }
  if (els.preventDispatchedPhotoRequirementEditing) {
    els.preventDispatchedPhotoRequirementEditing.checked = settings.preventDispatchedPhotoRequirementEditing;
  }
  if (els.hideEndTaskButton) {
    els.hideEndTaskButton.checked = settings.hideEndTaskButton;
  }
  if (els.allowOverdueTimeExtension) {
    els.allowOverdueTimeExtension.checked = settings.allowOverdueTimeExtension;
  }
  if (els.allowEditCompletedTaskActualTime) {
    els.allowEditCompletedTaskActualTime.checked = settings.allowEditCompletedTaskActualTime;
  }
  if (els.allowAdminHotelTimeEditing) {
    els.allowAdminHotelTimeEditing.checked = settings.allowAdminHotelTimeEditing;
  }
  if (els.allowEditDeleteLockedSchedules) {
    els.allowEditDeleteLockedSchedules.checked = settings.allowEditDeleteLockedSchedules;
  }
  if (els.allowDeleteArchivedSchedules) {
    els.allowDeleteArchivedSchedules.checked = settings.allowDeleteArchivedSchedules;
  }
  if (els.enableWorkSupervision) {
    els.enableWorkSupervision.checked = settings.workSupervisionEnabled;
  }
  if (els.workSupervisionCountdownMinutes) {
    els.workSupervisionCountdownMinutes.value = String(settings.workSupervisionCountdownMinutes || 5);
  }
  if (els.workSupervisionLunchCreditMinutes) {
    els.workSupervisionLunchCreditMinutes.value = String(
      Number.isInteger(Number(settings.workSupervisionLunchCreditMinutes))
        ? Number(settings.workSupervisionLunchCreditMinutes)
        : Number(settings.workSupervisionCountdownMinutes || 5)
    );
  }
  if (els.workSupervisionExcludedEmployeeList) {
    delete els.workSupervisionExcludedEmployeeList.dataset.initialized;
  }
  populateWorkSupervisionExcludedEmployeeOptions(settings);

  const selectedValue = String(settings.maxExtendMinutes || 20);
  els.maxExtendMinutesOptions?.querySelectorAll('input[name="maxExtendMinutes"]').forEach((input) => {
    input.checked = input.value === selectedValue;
  });

  syncWorkOrderSettingsLimitControls();
  syncWorkSupervisionSettingControls();
  populateManualLunchControls();
  els.workOrderSettingsModal?.classList.remove("hidden");
  els.workOrderSettingsModal?.setAttribute("aria-hidden", "false");
  document.body.classList.add("work-order-settings-open");
  setMobileTaskPanelMenuOpen(false);
}

function closeWorkOrderSettingsModal({ keepAuthorization = false } = {}) {
  els.workOrderSettingsModal?.classList.add("hidden");
  els.workOrderSettingsModal?.setAttribute("aria-hidden", "true");
  document.body.classList.remove("work-order-settings-open");
  if (!keepAuthorization) clearWorkOrderSettingsAuthorization();
}

els.toggleWorkOrderSettingsPasswordBtn?.addEventListener("click", () => {
  const input = els.workOrderSettingsPasswordInput;
  if (!input) return;
  const shouldShow = input.type === "password";
  input.type = shouldShow ? "text" : "password";
  els.toggleWorkOrderSettingsPasswordBtn.textContent = shouldShow ? "Ẩn" : "Hiện";
  els.toggleWorkOrderSettingsPasswordBtn.setAttribute("aria-pressed", String(shouldShow));
  input.focus({ preventScroll: true });
});

els.workOrderSettingsPasswordForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!isAdminProfile()) {
    setWorkOrderSettingsPasswordError("Chỉ Admin được mở Cài đặt Phiếu công việc.");
    return;
  }

  const password = String(els.workOrderSettingsPasswordInput?.value || "");
  if (!password) {
    setWorkOrderSettingsPasswordError("Vui lòng nhập mật khẩu Cài đặt.");
    els.workOrderSettingsPasswordInput?.focus({ preventScroll: true });
    return;
  }

  setWorkOrderSettingsPasswordError("");
  setButtonLoading(els.verifyWorkOrderSettingsPasswordBtn, true, "Đang xác thực...");

  try {
    const result = await verifyWorkOrderSettingsPasswordCallable({ password });
    const data = result?.data || {};

    if (!data.authorized || !data.authorizationToken) {
      throw new Error("settings-authorization-failed");
    }

    state.workOrderSettingsAuthorizationToken = String(data.authorizationToken);
    state.workOrderSettingsAuthorizationExpiresAt = Number(data.expiresAt || 0);

    closeWorkOrderSettingsPasswordModal({ preserveAuthorization: true });
    openWorkOrderSettingsModal();
  } catch (error) {
    console.error("Không xác thực được mật khẩu Cài đặt:", error);
    clearWorkOrderSettingsAuthorization();
    setWorkOrderSettingsPasswordError(getSettingsPasswordErrorMessage(error));
    if (els.workOrderSettingsPasswordInput) {
      els.workOrderSettingsPasswordInput.value = "";
      els.workOrderSettingsPasswordInput.focus({ preventScroll: true });
    }
  } finally {
    setButtonLoading(els.verifyWorkOrderSettingsPasswordBtn, false);
  }
});

els.enableMaxExtendMinutes?.addEventListener("change", syncWorkOrderSettingsLimitControls);
els.enableWorkSupervision?.addEventListener("change", syncWorkSupervisionSettingControls);
els.workSupervisionCountdownMinutes?.addEventListener("input", syncWorkSupervisionSettingControls);
els.workSupervisionLunchCreditMinutes?.addEventListener("input", syncWorkSupervisionSettingControls);
els.workSupervisionExcludedEmployeeList?.addEventListener("change", (event) => {
  if (!event.target?.matches('input[data-work-supervision-excluded-uid]')) return;

  // Giữ nguyên vị trí cuộn khi nội dung trợ giúp thay đổi sau mỗi lần tích chọn.
  // Tránh Safari/Chrome mobile tự neo vào checkbox rồi tạo vùng trắng hoặc làm mất phần đầu modal.
  const settingsScroll = els.workOrderSettingsModal?.querySelector('.work-order-settings-scroll');
  const settingsScrollTop = Number(settingsScroll?.scrollTop || 0);
  const employeeListScrollTop = Number(els.workSupervisionExcludedEmployeeList?.scrollTop || 0);

  syncWorkSupervisionSettingControls();

  window.requestAnimationFrame(() => {
    if (settingsScroll) settingsScroll.scrollTop = settingsScrollTop;
    if (els.workSupervisionExcludedEmployeeList) {
      els.workSupervisionExcludedEmployeeList.scrollTop = employeeListScrollTop;
    }
  });
});
els.openWorkOrderSettingsBtn?.addEventListener("click", openWorkOrderSettingsPasswordModal);

document.querySelectorAll("[data-close-work-order-settings-password]").forEach((button) => {
  button.addEventListener("click", () => closeWorkOrderSettingsPasswordModal());
});

document.querySelectorAll("[data-close-work-order-settings]").forEach((button) => {
  button.addEventListener("click", () => closeWorkOrderSettingsModal());
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;

  if (!els.workOrderSettingsPasswordModal?.classList.contains("hidden")) {
    event.preventDefault();
    closeWorkOrderSettingsPasswordModal();
    return;
  }

  if (!els.workOrderSettingsModal?.classList.contains("hidden")) {
    event.preventDefault();
    closeWorkOrderSettingsModal();
  }
});

els.workOrderSettingsForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!isAdminProfile()) {
    toast("Chỉ Admin được lưu Cài đặt Phiếu công việc.", "error");
    return;
  }

  if (!hasValidWorkOrderSettingsAuthorization()) {
    closeWorkOrderSettingsModal();
    toast("Phiên xác thực Cài đặt đã hết hạn. Vui lòng nhập lại mật khẩu.", "error");
    openWorkOrderSettingsPasswordModal();
    return;
  }

  const limitEnabled = els.enableMaxExtendMinutes?.checked === true;
  const selectedLimit = Number(
    els.maxExtendMinutesOptions?.querySelector('input[name="maxExtendMinutes"]:checked')?.value
  );

  if (limitEnabled && !WORK_ORDER_EXTENSION_LIMIT_OPTIONS.includes(selectedLimit)) {
    toast("Vui lòng chọn giới hạn 10, 20 hoặc 30 phút.", "error");
    return;
  }

  const supervisionEnabled = els.enableWorkSupervision?.checked === true;
  const supervisionCountdownMinutes = Number(els.workSupervisionCountdownMinutes?.value || 5);
  const supervisionLunchCreditMinutes = Number(els.workSupervisionLunchCreditMinutes?.value || 0);
  if (
    supervisionEnabled
    && (!Number.isInteger(supervisionCountdownMinutes)
      || supervisionCountdownMinutes < 1
      || supervisionCountdownMinutes > 30)
  ) {
    toast("Thời gian Giám sát công việc phải là số nguyên từ 1 đến 30 phút.", "error");
    els.workSupervisionCountdownMinutes?.focus({ preventScroll: true });
    return;
  }
  if (
    supervisionEnabled
    && (!Number.isInteger(supervisionLunchCreditMinutes)
      || supervisionLunchCreditMinutes < 0
      || supervisionLunchCreditMinutes > 30)
  ) {
    toast("Số phút cộng sẵn vào Phiếu nghỉ trưa phải là số nguyên từ 0 đến 30 phút.", "error");
    els.workSupervisionLunchCreditMinutes?.focus({ preventScroll: true });
    return;
  }

  setButtonLoading(els.saveWorkOrderSettingsBtn, true, "Đang lưu...");

  try {
    const result = await saveWorkOrderControlSettingsCallable({
      authorizationToken: state.workOrderSettingsAuthorizationToken,
      maxExtendMinutes: limitEnabled ? selectedLimit : null,
      preventWorkOrderDeletion: els.preventWorkOrderDeletion?.checked === true,
      preventDispatchedPhotoRequirementEditing: els.preventDispatchedPhotoRequirementEditing?.checked === true,
      hideEndTaskButton: els.hideEndTaskButton?.checked === true,
      allowOverdueTimeExtension: els.allowOverdueTimeExtension?.checked === true,
      allowEditCompletedTaskActualTime: els.allowEditCompletedTaskActualTime?.checked === true,
      allowAdminHotelTimeEditing: els.allowAdminHotelTimeEditing?.checked === true,
      allowEditDeleteLockedSchedules: els.allowEditDeleteLockedSchedules?.checked === true,
      allowDeleteArchivedSchedules: els.allowDeleteArchivedSchedules?.checked === true,
      workSupervisionEnabled: supervisionEnabled,
      workSupervisionCountdownMinutes: supervisionCountdownMinutes,
      workSupervisionLunchCreditMinutes: supervisionLunchCreditMinutes,
      workSupervisionExcludedEmployeeUids: getSelectedWorkSupervisionExcludedEmployeeUids()
    });

    const savedSettings = normalizeWorkOrderControlSettings(result?.data?.settings || {});
    state.workOrderControlSettings = savedSettings;
    state.workOrderControlSettingsReady = true;
    applyManagementPermissionUI();
    renderAdminTasks();

    closeWorkOrderSettingsModal();
    toast("Đã lưu Cài đặt Phiếu công việc.", "success");
    const removedCount = Number(result?.data?.removedInvalidExcludedEmployeeCount || 0);
    if (removedCount > 0) {
      toast(`Đã bỏ ${removedCount} tài khoản không còn hợp lệ khỏi danh sách nhân viên miễn giám sát.`, "info");
    }
  } catch (error) {
    console.error("Không lưu được Cài đặt:", error);
    const code = String(error?.code || "");
    if (code.includes("unauthenticated") || code.includes("permission-denied")) {
      closeWorkOrderSettingsModal();
      toast("Phiên xác thực Cài đặt không còn hợp lệ. Vui lòng nhập lại mật khẩu.", "error");
      openWorkOrderSettingsPasswordModal();
    } else if (code.includes("invalid-argument") || code.includes("failed-precondition")) {
      toast(error?.message || "Dữ liệu Cài đặt không hợp lệ. Vui lòng kiểm tra lại.", "error");
    } else {
      toast("Không lưu được Cài đặt. Vui lòng kiểm tra kết nối và Cloud Functions.", "error");
    }
  } finally {
    setButtonLoading(els.saveWorkOrderSettingsBtn, false);
  }
});


const employeeMobileFilterPortal = { initialized: false, rootAnchor: null };

function initializeEmployeeMobileFilterPortal() {
  if (employeeMobileFilterPortal.initialized) return;
  const root = els.employeeMobileFilterModalRoot;
  if (!root || !root.parentNode) return;
  employeeMobileFilterPortal.rootAnchor = document.createComment("employee-mobile-filter-modal-root-anchor");
  root.parentNode.insertBefore(employeeMobileFilterPortal.rootAnchor, root);
  employeeMobileFilterPortal.initialized = true;
}

function portalEmployeeMobileFilterToBody() {
  initializeEmployeeMobileFilterPortal();
  const root = els.employeeMobileFilterModalRoot;
  if (root && root.parentNode !== document.body) document.body.appendChild(root);
}

function restoreEmployeeMobileFilterFromBody() {
  const root = els.employeeMobileFilterModalRoot;
  const anchor = employeeMobileFilterPortal.rootAnchor;
  if (root && anchor?.parentNode) anchor.parentNode.insertBefore(root, anchor.nextSibling);
}

function setEmployeeMobileFilterSheetOpen(open) {
  const shouldOpen = Boolean(open && isMobileManagementViewport());
  if (shouldOpen) portalEmployeeMobileFilterToBody();
  state.employeeMobileFilterSheetOpen = shouldOpen;
  const root = els.employeeMobileFilterModalRoot;
  root?.classList.toggle("is-open", shouldOpen);
  root?.setAttribute("aria-hidden", String(!shouldOpen));
  els.employeeMobileFilterSheet?.classList.toggle("is-open", shouldOpen);
  if (els.employeeMobileFilterSheet) {
    if (isMobileManagementViewport()) {
      els.employeeMobileFilterSheet.setAttribute("role", "dialog");
      els.employeeMobileFilterSheet.setAttribute("aria-modal", "true");
      els.employeeMobileFilterSheet.setAttribute("aria-hidden", String(!shouldOpen));
    } else {
      els.employeeMobileFilterSheet.setAttribute("role", "group");
      els.employeeMobileFilterSheet.removeAttribute("aria-modal");
      els.employeeMobileFilterSheet.removeAttribute("aria-hidden");
    }
  }
  els.employeeMobileFilterOpenBtn?.setAttribute("aria-expanded", String(shouldOpen));
  if (els.employeeMobileFilterBackdrop) {
    els.employeeMobileFilterBackdrop.classList.toggle("hidden", !shouldOpen);
    if (shouldOpen) requestAnimationFrame(() => els.employeeMobileFilterBackdrop?.classList.add("is-open"));
    else els.employeeMobileFilterBackdrop.classList.remove("is-open");
  }
  syncMobileSheetBodyLock();
  if (shouldOpen && els.employeeMobileFilterSheet) els.employeeMobileFilterSheet.scrollTop = 0;
  if (!shouldOpen) window.setTimeout(() => {
    if (!state.employeeMobileFilterSheetOpen) restoreEmployeeMobileFilterFromBody();
  }, 220);
}

function getEmployeeActiveMobileFilterDescriptors() {
  const filters = [];
  if (state.employeeStatusFilter !== "all") filters.push({ key: "status", label: getSelectOptionText(els.employeeStatusFilter, "Trạng thái") });
  if (state.employeeStatusFilter === "completed" && state.employeeCompletedTypeFilter !== "all") {
    filters.push({ key: "completedType", label: getSelectOptionText(els.employeeCompletedTypeFilter, "Nhóm hoàn thành") });
  }
  const dateFilter = state.employeeDateFilter || { mode: "all" };
  if (dateFilter.mode !== "all") {
    let label = getSelectOptionText(els.employeeDateMode, "Thời gian");
    if (dateFilter.mode === "single" && dateFilter.single) label = formatDateOnly(dateFilter.single);
    else if (dateFilter.mode === "range") {
      if (dateFilter.from && dateFilter.to) label = `${formatDateOnly(dateFilter.from)} – ${formatDateOnly(dateFilter.to)}`;
      else if (dateFilter.from) label = `Từ ${formatDateOnly(dateFilter.from)}`;
      else if (dateFilter.to) label = `Đến ${formatDateOnly(dateFilter.to)}`;
    }
    filters.push({ key: "date", label });
  }
  return filters;
}

function updateEmployeeMobileFilterUI() {
  const filters = getEmployeeActiveMobileFilterDescriptors();
  if (els.employeeMobileFilterCount) {
    els.employeeMobileFilterCount.textContent = String(filters.length);
    els.employeeMobileFilterCount.classList.toggle("hidden", filters.length === 0);
  }
  if (els.employeeActiveFilterChips) {
    els.employeeActiveFilterChips.innerHTML = filters.map((filter) => `
      <span class="mobile-active-filter-chip"><span title="${escapeHtml(filter.label)}">${escapeHtml(filter.label)}</span>
      <button type="button" data-clear-employee-mobile-filter="${escapeHtml(filter.key)}" aria-label="Bỏ lọc ${escapeHtml(filter.label)}">×</button></span>`).join("");
  }
}

function getEmployeeMobileResultScopeLabel() {
  const filter = state.employeeDateFilter || { mode: "all" };
  if (filter.mode === "today") return formatDateOnly(todayInputValue());
  if (filter.mode === "yesterday") return formatDateOnly(yesterdayInputValue());
  if (filter.mode === "current_month") return "Tháng này";
  if (filter.mode === "previous_month") return "Tháng trước";
  if (filter.mode === "single") return filter.single ? formatDateOnly(filter.single) : "Ngày cụ thể";
  if (filter.mode === "range") {
    if (filter.from && filter.to) return `${formatDateOnly(filter.from)} – ${formatDateOnly(filter.to)}`;
    if (filter.from) return `Từ ${formatDateOnly(filter.from)}`;
    if (filter.to) return `Đến ${formatDateOnly(filter.to)}`;
    return "Khoảng ngày";
  }
  return "Toàn thời gian";
}

function updateEmployeeMobileResultSummary(groupCount = 0) {
  if (!els.employeeMobileResultSummary) return;
  els.employeeMobileResultSummary.textContent = `▣ ${getEmployeeMobileResultScopeLabel()} • ${Math.max(0, Number(groupCount || 0))} Phiếu công việc`;
}

function resetEmployeeMobileFilters() {
  state.employeeStatusFilter = "all";
  state.employeeCompletedTypeFilter = "all";
  state.employeeDateFilter = { mode: "today", single: todayInputValue(), from: "", to: "" };
  if (els.employeeStatusFilter) els.employeeStatusFilter.value = "all";
  if (els.employeeCompletedTypeFilter) els.employeeCompletedTypeFilter.value = "all";
  if (els.employeeDateMode) els.employeeDateMode.value = "today";
  if (els.employeeSingleDate) els.employeeSingleDate.value = todayInputValue();
  if (els.employeeDateFrom) els.employeeDateFrom.value = "";
  if (els.employeeDateTo) els.employeeDateTo.value = "";
  updateCompletedTypeFilterVisibility("employee");
  refreshDateFilterVisibility("employee");
  renderEmployeeTasks();
  renderEmployeeWorkOrderSuggestions();
}

function clearEmployeeMobileFilter(key) {
  if (key === "status") {
    state.employeeStatusFilter = "all";
    state.employeeCompletedTypeFilter = "all";
    if (els.employeeStatusFilter) els.employeeStatusFilter.value = "all";
    if (els.employeeCompletedTypeFilter) els.employeeCompletedTypeFilter.value = "all";
  } else if (key === "completedType") {
    state.employeeCompletedTypeFilter = "all";
    if (els.employeeCompletedTypeFilter) els.employeeCompletedTypeFilter.value = "all";
  } else if (key === "date") {
    state.employeeDateFilter = { mode: "all", single: "", from: "", to: "" };
    if (els.employeeDateMode) els.employeeDateMode.value = "all";
    if (els.employeeSingleDate) els.employeeSingleDate.value = "";
    if (els.employeeDateFrom) els.employeeDateFrom.value = "";
    if (els.employeeDateTo) els.employeeDateTo.value = "";
  }
  updateCompletedTypeFilterVisibility("employee");
  refreshDateFilterVisibility("employee");
  renderEmployeeTasks();
  renderEmployeeWorkOrderSuggestions();
}

function getEmployeeSearchScopedTasks() {
  let tasks = state.tasks
    .filter((task) => isTaskInDateFilter(task, state.employeeDateFilter))
    .map((task) => ({ ...task, displayStatus: getDisplayStatus(task) }));
  if (state.employeeStatusFilter !== "all") tasks = tasks.filter((task) => taskMatchesStatusFilter(task, state.employeeStatusFilter));
  if (state.employeeStatusFilter === "completed" && state.employeeCompletedTypeFilter !== "all") {
    tasks = tasks.filter((task) => getCompletedTaskGroup(task) === state.employeeCompletedTypeFilter);
  }
  return tasks;
}

function getEmployeeWorkOrderSearchResults(queryText = state.employeeWorkOrderSearch) {
  const queryValue = normalizeSearchText(queryText);
  if (!queryValue) return [];
  return sortTicketGroupsForDisplay(groupTasksByWorkOrder(getEmployeeSearchScopedTasks()))
    .map((group) => ({ ...group, searchScore: getWorkOrderSearchScore(group.name, queryValue) }))
    .filter((group) => Number.isFinite(group.searchScore))
    .sort((a, b) => a.searchScore - b.searchScore || b.createdAtMs - a.createdAtMs || a.name.localeCompare(b.name, "vi"));
}

function hideEmployeeWorkOrderSuggestions() {
  if (!els.employeeWorkOrderSuggestions) return;
  els.employeeWorkOrderSuggestions.classList.add("hidden");
  els.employeeWorkOrderSuggestions.innerHTML = "";
  els.employeeWorkOrderSearch?.setAttribute("aria-expanded", "false");
  state.employeeWorkOrderSuggestionIndex = -1;
}

function updateEmployeeWorkOrderSuggestionActiveState() {
  const options = Array.from(els.employeeWorkOrderSuggestions?.querySelectorAll?.("[data-employee-work-order-search-value]") || []);
  options.forEach((option, index) => {
    const active = index === state.employeeWorkOrderSuggestionIndex;
    option.classList.toggle("is-active", active);
    option.setAttribute("aria-selected", active ? "true" : "false");
    if (active) option.scrollIntoView({ block: "nearest" });
  });
}

function renderEmployeeWorkOrderSuggestions() {
  const box = els.employeeWorkOrderSuggestions;
  const input = els.employeeWorkOrderSearch;
  if (!box || !input) return;
  const queryText = input.value.trim();
  state.employeeWorkOrderSearch = queryText;
  els.employeeClearWorkOrderSearch?.classList.toggle("hidden", !queryText);
  if (!queryText || document.activeElement !== input) return hideEmployeeWorkOrderSuggestions();
  const unique = new Map();
  getEmployeeWorkOrderSearchResults(queryText).forEach((item) => {
    const key = normalizeSearchText(item.name);
    const current = unique.get(key);
    if (current) { current.ticketCount += 1; current.taskCount += Number(item.totalTaskCount || item.tasks?.length || 0); }
    else unique.set(key, { ...item, ticketCount: 1, taskCount: Number(item.totalTaskCount || item.tasks?.length || 0) });
  });
  const suggestions = Array.from(unique.values()).slice(0, 8);
  state.employeeWorkOrderSuggestionIndex = suggestions.length ? 0 : -1;
  box.classList.remove("hidden");
  input.setAttribute("aria-expanded", "true");
  if (!suggestions.length) {
    box.innerHTML = '<div class="admin-work-order-suggestion-empty">Không tìm thấy tên Phiếu công việc gần giống theo bộ lọc hiện tại.</div>';
    return;
  }
  box.innerHTML = suggestions.map((item, index) => `
    <button class="admin-work-order-suggestion${index === 0 ? " is-active" : ""}" type="button" role="option"
      aria-selected="${index === 0 ? "true" : "false"}" data-employee-work-order-search-value="${escapeHtml(item.name)}">
      <strong>${escapeHtml(item.name)}</strong><span>${item.ticketCount > 1 ? `${item.ticketCount} phiếu • ` : ""}${item.taskCount} công việc</span>
    </button>`).join("");
}

function setEmployeeWorkOrderSearch(value) {
  const next = String(value || "").trim();
  state.employeeWorkOrderSearch = next;
  state.employeeWorkOrderSuggestionIndex = -1;
  if (els.employeeWorkOrderSearch) els.employeeWorkOrderSearch.value = next;
  els.employeeClearWorkOrderSearch?.classList.toggle("hidden", !next);
  hideEmployeeWorkOrderSuggestions();
  renderEmployeeTasks();
}

function bindEmployeeWorkOrderSearch() {
  const input = els.employeeWorkOrderSearch;
  const box = els.employeeWorkOrderSuggestions;
  if (!input || !box) return;
  const handle = () => {
    state.employeeWorkOrderSearch = input.value.trim();
    state.employeeWorkOrderSuggestionIndex = -1;
    renderEmployeeTasks();
    renderEmployeeWorkOrderSuggestions();
  };
  input.addEventListener("input", handle);
  input.addEventListener("search", handle);
  input.addEventListener("focus", renderEmployeeWorkOrderSuggestions);
  input.addEventListener("keydown", (event) => {
    const options = Array.from(box.querySelectorAll("[data-employee-work-order-search-value]"));
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!options.length) return renderEmployeeWorkOrderSuggestions();
      event.preventDefault();
      const dir = event.key === "ArrowDown" ? 1 : -1;
      const current = state.employeeWorkOrderSuggestionIndex < 0 ? 0 : state.employeeWorkOrderSuggestionIndex;
      state.employeeWorkOrderSuggestionIndex = (current + dir + options.length) % options.length;
      updateEmployeeWorkOrderSuggestionActiveState();
    } else if (event.key === "Enter" && options.length) {
      event.preventDefault();
      const selected = options[state.employeeWorkOrderSuggestionIndex >= 0 ? state.employeeWorkOrderSuggestionIndex : 0];
      if (selected) setEmployeeWorkOrderSearch(selected.dataset.employeeWorkOrderSearchValue || "");
    } else if (event.key === "Escape") hideEmployeeWorkOrderSuggestions();
  });
  box.addEventListener("pointerdown", (event) => event.preventDefault());
  box.addEventListener("click", (event) => {
    const option = event.target.closest("[data-employee-work-order-search-value]");
    if (!option) return;
    setEmployeeWorkOrderSearch(option.dataset.employeeWorkOrderSearchValue || "");
    input.focus();
  });
  els.employeeClearWorkOrderSearch?.addEventListener("click", () => { setEmployeeWorkOrderSearch(""); input.focus(); });
  document.addEventListener("pointerdown", (event) => {
    if (!event.target.closest(".employee-work-order-search")) hideEmployeeWorkOrderSuggestions();
  });
}

function renderEmployeeWorkOrderSearchSummary(resultCount = 0) {
  const el = els.employeeWorkOrderSearchSummary;
  if (!el) return;
  const query = String(state.employeeWorkOrderSearch || "").trim();
  els.employeeClearWorkOrderSearch?.classList.toggle("hidden", !query);
  if (!query) { el.classList.add("hidden"); el.textContent = ""; return; }
  el.classList.remove("hidden");
  el.textContent = `Đang tìm trong công việc của bạn: ${resultCount} kết quả gần giống “${query}”.`;
}

function setupMobileAdminCompactControls() {
  try {
    state.mobileEmployeeStatusExpanded = localStorage.getItem("quanlynhansu-mobile-employee-status") !== "collapsed";
  } catch (_) {
    state.mobileEmployeeStatusExpanded = true;
  }
  applyMobileEmployeeStatusExpanded();

  els.adminMobileEmployeeStatusToggle?.addEventListener("click", () => {
    state.mobileEmployeeStatusExpanded = !state.mobileEmployeeStatusExpanded;
    try {
      localStorage.setItem(
        "quanlynhansu-mobile-employee-status",
        state.mobileEmployeeStatusExpanded ? "expanded" : "collapsed"
      );
    } catch (_) {
      // LocalStorage có thể bị chặn ở chế độ riêng tư; giao diện vẫn hoạt động trong phiên hiện tại.
    }
    applyMobileEmployeeStatusExpanded();
  });

  els.adminEmployeeStatusSummary?.addEventListener("click", (event) => {
    const card = event.target.closest("[data-employee-status-type]");
    if (!card) return;
    setEmployeeStatusDetailSheetOpen(true, card.dataset.employeeStatusType || "free");
  });

  els.mobileTaskPanelMenuBtn?.addEventListener("click", (event) => {
    event.stopPropagation();
    setMobileTaskPanelMenuOpen(!els.mobileTaskPanelMenu?.classList.contains("is-open"));
  });

  els.mobileTaskPanelMenu?.addEventListener("click", (event) => event.stopPropagation());
  document.addEventListener("click", () => setMobileTaskPanelMenuOpen(false));

  els.adminMobileFilterOpenBtn?.addEventListener("click", () => setAdminMobileFilterSheetOpen(true));
  els.adminMobileFilterCloseBtn?.addEventListener("click", () => setAdminMobileFilterSheetOpen(false));
  els.adminMobileFilterBackdrop?.addEventListener("click", () => setAdminMobileFilterSheetOpen(false));
  els.adminMobileFilterModalRoot?.addEventListener("click", (event) => {
    if (event.target === els.adminMobileFilterModalRoot) setAdminMobileFilterSheetOpen(false);
  });
  els.adminMobileFilterApplyBtn?.addEventListener("click", () => setAdminMobileFilterSheetOpen(false));
  els.adminMobileFilterResetBtn?.addEventListener("click", resetAdminMobileFilters);

  els.employeeMobileFilterOpenBtn?.addEventListener("click", () => setEmployeeMobileFilterSheetOpen(true));
  els.employeeMobileFilterCloseBtn?.addEventListener("click", () => setEmployeeMobileFilterSheetOpen(false));
  els.employeeMobileFilterBackdrop?.addEventListener("click", () => setEmployeeMobileFilterSheetOpen(false));
  els.employeeMobileFilterModalRoot?.addEventListener("click", (event) => {
    if (event.target === els.employeeMobileFilterModalRoot) setEmployeeMobileFilterSheetOpen(false);
  });
  els.employeeMobileFilterApplyBtn?.addEventListener("click", () => setEmployeeMobileFilterSheetOpen(false));
  els.employeeMobileFilterResetBtn?.addEventListener("click", resetEmployeeMobileFilters);
  els.employeeActiveFilterChips?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-clear-employee-mobile-filter]");
    if (!button) return;
    clearEmployeeMobileFilter(button.dataset.clearEmployeeMobileFilter || "");
  });

  els.adminActiveFilterChips?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-clear-mobile-filter]");
    if (!button) return;
    clearAdminMobileFilter(button.dataset.clearMobileFilter || "");
  });

  els.adminEmployeeStatusDetailCloseBtn?.addEventListener("click", () => setEmployeeStatusDetailSheetOpen(false));
  els.adminEmployeeStatusDetailBackdrop?.addEventListener("click", () => setEmployeeStatusDetailSheetOpen(false));

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    setMobileTaskPanelMenuOpen(false);
    setAdminMobileFilterSheetOpen(false);
    setEmployeeMobileFilterSheetOpen(false);
    setEmployeeStatusDetailSheetOpen(false);
    closeWorkOrderSettingsModal();
  });

  window.addEventListener("resize", () => {
    if (!isMobileManagementViewport()) {
      setMobileTaskPanelMenuOpen(false);
      setAdminMobileFilterSheetOpen(false);
    }

    // Nếu cửa sổ danh sách nhân viên đang mở, giữ nguyên và để CSS
    // tự chuyển giữa popup desktop và bottom sheet mobile.
    if (els.adminEmployeeStatusDetailSheet?.classList.contains("is-open")) {
      document.body.classList.toggle(
        "employee-status-dialog-open",
        !isMobileManagementViewport()
      );
      syncMobileSheetBodyLock();
    }
  });

  updateMobileTaskPanelMenuAvailability();
  updateAdminMobileFilterUI();
}

setupMobileAdminCompactControls();

els.deleteAllWorkOrdersBtn?.addEventListener("click", () => {
  setMobileTaskPanelMenuOpen(false);
  deleteAllWorkOrders(els.deleteAllWorkOrdersBtn);
});

els.adminStatusFilter.addEventListener("change", (event) => {
  state.adminStatusFilter = event.target.value;

  if (state.adminStatusFilter !== "completed") {
    state.adminCompletedTypeFilter = "all";
  }

  renderAdminTasks();
  renderAdminWorkOrderSuggestions();
});

document.querySelectorAll("[data-dashboard-stat-filter]").forEach((card) => {
  card.addEventListener("click", () => {
    const statusFilter = card.dataset.dashboardStatFilter || "all";
    if (!els.adminStatusFilter) return;

    state.adminCompletedTypeFilter = "all";
    if (els.adminCompletedTypeFilter) els.adminCompletedTypeFilter.value = "all";
    els.adminStatusFilter.value = statusFilter;
    els.adminStatusFilter.dispatchEvent(new Event("change", { bubbles: true }));

    requestAnimationFrame(() => {
      document.querySelector("#adminView .task-panel")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    });
  });
});

function setupFloatingCreateTaskVisibility() {
  const primaryButton = els.openTaskModalBtn;
  const floatingButton = els.floatingCreateTaskBtn;
  if (!primaryButton || !floatingButton || !("IntersectionObserver" in window)) return;

  const observer = new IntersectionObserver((entries) => {
    const primaryVisible = entries.some((entry) => entry.isIntersecting);
    floatingButton.classList.toggle("is-near-primary-action", primaryVisible);
  }, {
    threshold: 0.25
  });

  observer.observe(primaryButton);
}

setupFloatingCreateTaskVisibility();

els.adminCompletedTypeFilter?.addEventListener("change", (event) => {
  state.adminCompletedTypeFilter = event.target.value;
  renderAdminTasks();
  renderAdminWorkOrderSuggestions();
});

els.adminCompletedTypeReport?.addEventListener("change", (event) => {
  const target = event.target;

  // Chỉ lưu tạm lựa chọn trên form. Báo cáo Hotel chỉ được chốt/lưu khi Admin bấm nút OK.
  if (target?.matches?.("[data-admin-hotel-hygiene]")) {
    updateAdminHotelReportDraft({ hygiene: target.value || "pending" });
  }

  if (target?.matches?.("[data-admin-hotel-end-pet-count]")) {
    updateAdminHotelReportDraft({ endPetCount: target.value });
  }
});

els.adminCompletedTypeReport?.addEventListener("input", (event) => {
  const target = event.target;

  // Chỉ lưu tạm số lượng bé trên form. Không tự hiển thị thông báo và không tự lưu báo cáo.
  if (target?.matches?.("[data-admin-hotel-end-pet-count]")) {
    updateAdminHotelReportDraft({ endPetCount: target.value });
  }
});

els.adminCompletedTypeReport?.addEventListener("click", async (event) => {
  const target = event.target;

  if (!target?.matches?.("[data-admin-hotel-report-ok]")) return;
  if (!requirePermission("manageHotelReports", "Tài khoản của bạn chưa được cấp quyền lưu Tổng kết Hotel.")) return;

  const dateKey = getAdminHotelReportDateKey();

  if (!dateKey) {
    toast("Vui lòng chọn Hôm nay, Hôm qua hoặc Chọn 1 ngày trước khi lưu tổng kết Hotel.", "error");
    return;
  }

  if (dateKey > todayInputValue()) {
    toast("Chỉ có thể lưu tổng kết Hotel cho hôm nay hoặc một ngày trong quá khứ.", "error");
    return;
  }

  const reportBox = els.adminCompletedTypeReport;
  const hygieneEl = reportBox?.querySelector?.("[data-admin-hotel-hygiene]");
  const petCountEl = reportBox?.querySelector?.("[data-admin-hotel-end-pet-count]");
  const endPetCountValue = petCountEl?.value || "";

  if (!normalizeHotelPetCount(endPetCountValue)) {
    toast("Vui lòng nhập số lượng bé ở hotel cuối ngày trước khi bấm OK.", "error");
    petCountEl?.focus?.();
    return;
  }

  updateAdminHotelReportDraft({
    hygiene: hygieneEl?.value || "pending",
    endPetCount: endPetCountValue
  });

  const button = target;
  setButtonLoading(button, true, "Đang lưu...");

  try {
    await saveAdminHotelDailyReport();
    renderAdminTasks();
    toast(`Đã lưu tổng kết Hotel ngày ${formatDateOnly(dateKey)}.`, "success");
  } catch (error) {
    console.error(error);
    toast("Không lưu được tổng kết Hotel trong ngày. Kiểm tra Firestore Rules hotelDailyReports.", "error");
  } finally {
    setButtonLoading(button, false);
  }
});

els.employeeStatusFilter?.addEventListener("change", (event) => {
  state.employeeStatusFilter = event.target.value;

  if (state.employeeStatusFilter !== "completed") {
    state.employeeCompletedTypeFilter = "all";
  }

  renderEmployeeTasks();
});

els.employeeCompletedTypeFilter?.addEventListener("change", (event) => {
  state.employeeCompletedTypeFilter = event.target.value;
  renderEmployeeTasks();
});

els.adminEmployeeFilter.addEventListener("change", (event) => {
  state.adminEmployeeFilter = event.target.value;
  renderAdminTasks();
});

async function repairApprovedTasksByAdmin() {
  if (!isAdminProfile()) return;
  const repairs = state.tasks
    .filter((task) => task.approvedAt && task.status !== "completed")
    .slice(0, 10)
    .map((task) => repairApprovedTaskIfNeeded(task.id));
  if (!repairs.length) return;
  try {
    await Promise.all(repairs);
  } catch (error) {
    console.warn("Không thể khôi phục trạng thái Phiếu đã duyệt:", error);
  }
}

async function repairApprovedTaskIfNeeded(taskId) {
  const taskRef = doc(db, "tasks", taskId);
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(taskRef);
    if (!snapshot.exists()) return false;
    const task = snapshot.data();
    if (!task.approvedAt || task.status === "completed") return false;
    transaction.update(taskRef, { status: "completed" });
    return true;
  });
}

async function syncOverdueTasksByAdmin() {
  if (!isAdminProfile()) return;

  const now = new Date();
  const updates = state.tasks
    .filter((task) => ["doing", "hotel", "redo"].includes(task.status))
    .filter((task) => !getBlockingQueuePredecessor(task))
    .filter((task) => {
      const deadline = timestampToDate(task.deadlineAt);
      return deadline && deadline.getTime() < now.getTime();
    })
    .slice(0, 10)
    .map((task) => markTaskOverdueIfStillActive(task.id, now));

  if (updates.length) {
    try {
      await Promise.all(updates);
    } catch (error) {
      console.warn("Không thể tự đồng bộ quá hạn:", error);
    }
  }
}

async function markTaskOverdueIfStillActive(taskId, now = new Date()) {
  const candidate = state.tasks.find((task) => task.id === taskId);
  if (candidate?.assignedToUid) {
    const employeeTasksSnapshot = await getDocsFromServer(query(
      collection(db, "tasks"), where("assignedToUid", "==", candidate.assignedToUid)
    ));
    const employeeTasks = employeeTasksSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    if (getBlockingQueuePredecessor(candidate, employeeTasks)) return false;
  }
  const taskRef = doc(db, "tasks", taskId);
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(taskRef);
    if (!snapshot.exists()) return false;
    const task = snapshot.data();
    const deadline = timestampToDate(task.deadlineAt);
    if (!deadline || deadline.getTime() >= now.getTime()
      || !["doing", "hotel", "redo"].includes(task.status)
      || task.submittedAt || task.approvedAt) return false;
    transaction.update(taskRef, { status: "overdue" });
    return true;
  });
}

// =========================
// Giám sát công việc - bộ đếm realtime theo Cài đặt
// =========================
function setupWorkSupervisionListener() {
  if (isAdminProfile()) {
    return onSnapshot(
      collection(db, "workSupervision"),
      (snapshot) => {
        state.workSupervisionStates = snapshot.docs
          .filter((item) => item.id !== "current")
          .map((item) => ({ id: item.id, ...item.data() }))
          .filter((item) => item.scope === "employee" && String(item.employeeUid || item.id || "").trim())
          .map((item) => ({
            ...item,
            employeeUid: String(item.employeeUid || item.id || "").trim(),
            employeeName: String(item.employeeName || "Nhân viên").trim() || "Nhân viên"
          }));
        state.workSupervisionState = null;
        renderWorkSupervisionCountdown();
      },
      (error) => {
        console.error("Không đọc được trạng thái Giám sát công việc:", error);
        state.workSupervisionStates = [];
        renderWorkSupervisionCountdown();
        toast("Không đọc được các bộ đếm Giám sát công việc. Hãy deploy Firestore Rules mới.", "error");
      }
    );
  }

  if (state.profile?.role === "employee" && state.user?.uid) {
    return onSnapshot(
      doc(db, "workSupervision", state.user.uid),
      (snapshot) => {
        state.workSupervisionState = snapshot.exists()
          ? { id: snapshot.id, ...snapshot.data() }
          : null;
        state.workSupervisionStates = [];
        renderWorkSupervisionCountdown();
      },
      (error) => {
        console.error("Không đọc được bộ đếm Giám sát của nhân viên:", error);
        state.workSupervisionState = null;
        renderWorkSupervisionCountdown();
        toast("Không đọc được bộ đếm Giám sát công việc của bạn. Hãy deploy Firestore Rules mới.", "error");
      }
    );
  }

  return () => undefined;
}

function formatWorkSupervisionCountdown(ms) {
  const safeMs = Math.max(0, Number(ms || 0));
  const totalSeconds = Math.ceil(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function resetWorkSupervisionEmployeeNotificationState() {
  if (state.workSupervisionEmployeeNotificationTimer) {
    window.clearInterval(state.workSupervisionEmployeeNotificationTimer);
  }
  state.workSupervisionEmployeeNotificationTimer = null;
  state.workSupervisionEmployeeNotificationCycleId = "";
  state.workSupervisionEmployeeNotificationSlot = -1;
}

function getWorkSupervisionEmployeeReminderContext() {
  // Phiếu lên lịch có thông báo/bộ đếm riêng theo thời gian Admin đặt. Không phát nhắc lại
  // theo chu kỳ 15 giây của Giám sát công việc chung.
  if (getCurrentEmployeeScheduledGroupCountdownState()) return null;

  const data = state.workSupervisionState || {};
  const cycleId = String(data.cycleId || "").trim();
  const currentUid = String(state.user?.uid || "").trim();
  const employeeUid = String(data.employeeUid || data.id || "").trim();
  const endsAt = timestampToDate(data.endsAt);
  const active = data.active === true && data.status === "counting";

  if (
    !active
    || !cycleId
    || !currentUid
    || state.profile?.role !== "employee"
    || employeeUid !== currentUid
    || !endsAt
  ) {
    return null;
  }

  const countdownMinutes = Math.min(30, Math.max(1, Math.trunc(Number(
    data.countdownMinutes || getWorkOrderControlSettings().workSupervisionCountdownMinutes || 5
  ))));
  const startedAt = timestampToDate(data.startedAt);
  const fallbackStartedAtMs = endsAt.getTime() - countdownMinutes * 60 * 1000;
  const startedAtMs = startedAt?.getTime() || fallbackStartedAtMs;
  const remainingMs = endsAt.getTime() - Date.now();

  if (remainingMs <= 0) return null;

  const lunchCreditMinutes = Math.min(30, Math.max(0, Math.trunc(Number(
    data.lunchCreditMinutes ?? getWorkOrderControlSettings().workSupervisionLunchCreditMinutes ?? countdownMinutes
  ))));

  return {
    data,
    cycleId,
    employeeUid,
    countdownMinutes,
    lunchCreditMinutes,
    startedAtMs,
    remainingMs
  };
}

function showWorkSupervisionEmployeeReminder(context) {
  if (!context || context.remainingMs <= 0) return;
  const remainingText = formatWorkSupervisionCountdown(context.remainingMs);
  toast(
    `Bạn đang được Giám sát công việc. Bộ đếm riêng của bạn còn ${remainingText}. Nếu hết thời gian mà vẫn chưa nhận việc mới, hệ thống sẽ tạo Phiếu nghỉ trưa tự động và cộng sẵn ${context.lunchCreditMinutes} phút theo Cài đặt.`,
    "warning"
  );
}

function runWorkSupervisionEmployeeReminderTick() {
  const context = getWorkSupervisionEmployeeReminderContext();
  if (!context) {
    resetWorkSupervisionEmployeeNotificationState();
    return;
  }

  if (state.workSupervisionEmployeeNotificationCycleId !== context.cycleId) {
    state.workSupervisionEmployeeNotificationCycleId = context.cycleId;
    state.workSupervisionEmployeeNotificationSlot = 0;
  }

  const elapsedMs = Math.max(0, Date.now() - context.startedAtMs);
  const notificationSlot = Math.floor(elapsedMs / 15000);
  if (notificationSlot < 1 || notificationSlot <= state.workSupervisionEmployeeNotificationSlot) return;

  state.workSupervisionEmployeeNotificationSlot = notificationSlot;
  showWorkSupervisionEmployeeReminder(context);
}

function ensureWorkSupervisionEmployeeReminderTimer() {
  const context = getWorkSupervisionEmployeeReminderContext();
  if (!context) {
    resetWorkSupervisionEmployeeNotificationState();
    return;
  }

  if (state.workSupervisionEmployeeNotificationCycleId !== context.cycleId) {
    if (state.workSupervisionEmployeeNotificationTimer) {
      window.clearInterval(state.workSupervisionEmployeeNotificationTimer);
      state.workSupervisionEmployeeNotificationTimer = null;
    }
    state.workSupervisionEmployeeNotificationCycleId = context.cycleId;
    state.workSupervisionEmployeeNotificationSlot = 0;
  }

  runWorkSupervisionEmployeeReminderTick();
  if (state.workSupervisionEmployeeNotificationTimer) return;

  state.workSupervisionEmployeeNotificationTimer = window.setInterval(
    runWorkSupervisionEmployeeReminderTick,
    1000
  );
}

function notifyWorkSupervisionEmployeeEvery15Seconds() {
  ensureWorkSupervisionEmployeeReminderTimer();
}

async function requestWorkSupervisionProcessing(data = {}) {
  const cycleId = String(data.cycleId || "").trim();
  const employeeUid = String(data.employeeUid || data.id || "").trim();
  if (!cycleId || !employeeUid || state.workSupervisionProcessRequestedCycleIds.has(cycleId)) return;

  state.workSupervisionProcessRequestedCycleIds.add(cycleId);
  try {
    const response = await processWorkSupervisionNowCallable({ cycleId, employeeUid });
    if (response?.data?.processed !== true) {
      window.setTimeout(() => {
        state.workSupervisionProcessRequestedCycleIds.delete(cycleId);
      }, 3000);
    }
  } catch (error) {
    console.warn("Chưa xử lý được mốc hết giờ Giám sát công việc:", error);
    window.setTimeout(() => {
      state.workSupervisionProcessRequestedCycleIds.delete(cycleId);
    }, 10000);
  }
}

function hasGeneralUnassignedWorkForSupervision() {
  const today = todayInputValue();
  return state.tasks.some((task) => (
    task?.scheduledWorkOrder !== true
    && (
      (task.status === "draft" && getTaskDateValue(task) === today)
      || task.status === "waiting_assignee"
    )
  ));
}

function isEmployeeEligibleForScheduledCountdown(employee, workOrder) {
  if (!employee?.uid || !isEmployeeWorking(employee)
    || String(employee.employeeGroupId || "") !== String(workOrder?.scheduledEmployeeGroupId || "")) return false;
  const startedFor = workOrder?.scheduledCountdownEmployeeUids;
  if (Array.isArray(startedFor) && !startedFor.includes(employee.uid)) return false;
  return !employeeHasBlockingTaskForScheduledAssignment(employee.uid, workOrder.id);
}

function getActiveScheduledGroupCountdownStates() {
  const scheduledWorkOrders = state.workOrders
    .filter((workOrder) => (
      workOrder?.scheduledWorkOrder === true
      && workOrder?.status === "draft"
      && workOrder?.scheduledGroupAssignmentPending === true
      && workOrder?.scheduledEmployeeGroupId
      && timestampToDate(workOrder?.scheduledAssignmentDeadlineAt)
    ))
    .sort((left, right) => (
      (timestampToDate(left.scheduledAssignmentDeadlineAt)?.getTime() || Number.MAX_SAFE_INTEGER)
      - (timestampToDate(right.scheduledAssignmentDeadlineAt)?.getTime() || Number.MAX_SAFE_INTEGER)
    ));

  return scheduledWorkOrders.flatMap((workOrder) => {
    const groupName = String(workOrder.scheduledEmployeeGroupName || "Nhóm nhân viên");
    return state.employees
      .filter((employee) => isEmployeeEligibleForScheduledCountdown(employee, workOrder))
      .map((employee) => ({
        kind: "scheduled_group",
        id: "scheduled:" + workOrder.id + ":" + employee.uid,
        cycleId: String(workOrder.scheduleId || workOrder.id),
        employeeUid: employee.uid,
        employeeName: getEmployeeSummaryName(employee),
        groupId: String(workOrder.scheduledEmployeeGroupId || ""),
        groupName,
        workOrderId: workOrder.id,
        workOrderName: String(workOrder.name || "Phiếu lên lịch"),
        countdownMinutes: normalizeScheduledCountdownMinutes(workOrder.scheduledAssignmentCountdownMinutes),
        endsAt: workOrder.scheduledAssignmentDeadlineAt,
        active: true,
        status: "counting"
      }));
  });
}

function getCurrentEmployeeScheduledGroupCountdownState() {
  if (
    state.profile?.role !== "employee"
    || !state.user?.uid
    || !isEmployeeWorking(state.profile)
    || !state.profile?.employeeGroupId
  ) return null;

  const groupId = String(state.profile.employeeGroupId || "");
  const workOrder = state.workOrders
    .filter((item) => (
      item?.scheduledWorkOrder === true
      && item?.status === "draft"
      && item?.scheduledGroupAssignmentPending === true
      && String(item.scheduledEmployeeGroupId || "") === groupId
      && timestampToDate(item.scheduledAssignmentDeadlineAt)
      && isEmployeeEligibleForScheduledCountdown({ ...state.profile, uid: state.user.uid }, item)
    ))
    .sort((left, right) => (
      (timestampToDate(left.scheduledAssignmentDeadlineAt)?.getTime() || Number.MAX_SAFE_INTEGER)
      - (timestampToDate(right.scheduledAssignmentDeadlineAt)?.getTime() || Number.MAX_SAFE_INTEGER)
    ))[0];

  if (!workOrder) return null;
  return {
    kind: "scheduled_group",
    cycleId: String(workOrder.scheduleId || workOrder.id),
    employeeUid: state.user.uid,
    employeeName: getEmployeeSummaryName(state.profile),
    groupId,
    groupName: String(workOrder.scheduledEmployeeGroupName || state.profile.employeeGroupName || "Nhóm nhân viên"),
    workOrderId: workOrder.id,
    workOrderName: String(workOrder.name || "Phiếu lên lịch"),
    countdownMinutes: normalizeScheduledCountdownMinutes(workOrder.scheduledAssignmentCountdownMinutes),
    endsAt: workOrder.scheduledAssignmentDeadlineAt,
    active: true,
    status: "counting"
  };
}

function getActiveAdminWorkSupervisionStates() {
  return (Array.isArray(state.workSupervisionStates) ? state.workSupervisionStates : [])
    .filter((item) => item?.active === true && item?.status === "counting")
    .sort((a, b) => {
      const aEnd = timestampToDate(a.endsAt)?.getTime() || Number.MAX_SAFE_INTEGER;
      const bEnd = timestampToDate(b.endsAt)?.getTime() || Number.MAX_SAFE_INTEGER;
      if (aEnd !== bEnd) return aEnd - bEnd;
      return String(a.employeeName || "").localeCompare(String(b.employeeName || ""), "vi");
    });
}

function renderWorkSupervisionCountdown() {
  // Phiếu thường dùng state Giám sát do máy chủ tạo. Phiếu “Lên lịch” dùng
  // chính mốc đếm ngược và nhóm đã lưu trên workOrder, không dùng bộ đếm chung.
  const regularStates = hasGeneralUnassignedWorkForSupervision()
    ? getActiveAdminWorkSupervisionStates()
    : [];
  const scheduledStates = getActiveScheduledGroupCountdownStates();
  const scheduledEmployeeCount = new Set(scheduledStates.map((item) => item.employeeUid)).size;
  const adminStates = [...scheduledStates, ...regularStates].sort((left, right) => {
    const leftEnd = timestampToDate(left.endsAt)?.getTime() || Number.MAX_SAFE_INTEGER;
    const rightEnd = timestampToDate(right.endsAt)?.getTime() || Number.MAX_SAFE_INTEGER;
    return leftEnd - rightEnd
      || String(left.employeeName || "").localeCompare(String(right.employeeName || ""), "vi");
  });
  const showAdmin = isAdminProfile() && adminStates.length > 0;
  els.adminWorkSupervisionBanner?.classList.toggle("hidden", !showAdmin);

  if (showAdmin) {
    let waitingCount = 0;
    adminStates.forEach((item) => {
      const endsAt = timestampToDate(item.endsAt);
      const remainingMs = endsAt ? endsAt.getTime() - Date.now() : 0;
      if (remainingMs <= 0) {
        waitingCount += 1;
        if (item.kind !== "scheduled_group") void requestWorkSupervisionProcessing(item);
      }
    });

    if (els.adminWorkSupervisionMessage) {
      if (scheduledStates.length && !regularStates.length) {
        const groupNames = [...new Set(scheduledStates.map((item) => item.groupName).filter(Boolean))];
        const countdownValues = [...new Set(scheduledStates.map((item) => item.countdownMinutes))];
        const countdownText = countdownValues.length === 1
          ? `${countdownValues[0]} phút`
          : "theo thời gian Admin đã đặt";
        els.adminWorkSupervisionMessage.textContent = waitingCount > 0
          ? `${scheduledEmployeeCount} nhân viên đúng nhóm đang chờ nhận Phiếu lên lịch; ${waitingCount} bộ đếm đã hết và đang chờ giao Phiếu.`
          : `${scheduledEmployeeCount} nhân viên thuộc ${groupNames.join(", ")} đang đếm ngược ${countdownText}. Nhân viên nhóm khác không tham gia bộ đếm này.`;
      } else {
        els.adminWorkSupervisionMessage.textContent = waitingCount > 0
          ? `${adminStates.length} nhân viên đang có bộ đếm riêng; ${waitingCount} bộ đếm đã hết và đang được máy chủ xử lý.`
          : `${adminStates.length} nhân viên đang được giám sát bằng các bộ đếm riêng. Nhân viên nào nhận việc mới thì chỉ bộ đếm của người đó dừng.`;
      }
    }

    if (els.adminWorkSupervisionCountdown) {
      els.adminWorkSupervisionCountdown.innerHTML = adminStates.map((item) => {
        const endsAt = timestampToDate(item.endsAt);
        const remainingMs = endsAt ? endsAt.getTime() - Date.now() : 0;
        const waitingForServer = remainingMs <= 0;
        const employeeLabel = item.kind === "scheduled_group"
          ? `${item.employeeName || "Nhân viên"} • ${item.groupName || "Nhóm nhân viên"}`
          : (item.employeeName || "Nhân viên");
        return `
          <span class="work-supervision-countdown-item${waitingForServer ? " is-waiting" : ""}">
            <span class="work-supervision-countdown-employee">${escapeHtml(employeeLabel)}</span>
            <strong>${waitingForServer ? "00:00" : formatWorkSupervisionCountdown(remainingMs)}</strong>
          </span>
        `;
      }).join("");
    }
  } else if (els.adminWorkSupervisionCountdown) {
    els.adminWorkSupervisionCountdown.innerHTML = "";
  }

  const scheduledEmployeeState = getCurrentEmployeeScheduledGroupCountdownState();
  const data = scheduledEmployeeState || state.workSupervisionState || {};
  const isScheduledEmployeeCountdown = data.kind === "scheduled_group";
  const active = data.active === true && data.status === "counting";
  const currentUid = String(state.user?.uid || "").trim();
  const employeeUid = String(data.employeeUid || data.id || "").trim();
  const endsAt = timestampToDate(data.endsAt);
  const remainingMs = endsAt ? endsAt.getTime() - Date.now() : 0;
  const waitingForServer = active && remainingMs <= 0;
  const employeeIncluded = active
    && state.profile?.role === "employee"
    && currentUid
    && employeeUid === currentUid;

  els.employeeWorkSupervisionBanner?.classList.toggle("hidden", !employeeIncluded);
  if (employeeIncluded) {
    const countdownMinutes = isScheduledEmployeeCountdown
      ? 10
      : Math.min(30, Math.max(1, Math.trunc(Number(
        data.countdownMinutes || getWorkOrderControlSettings().workSupervisionCountdownMinutes || 5
      ))));
    const lunchCreditMinutes = Math.min(30, Math.max(0, Math.trunc(Number(
      data.lunchCreditMinutes ?? getWorkOrderControlSettings().workSupervisionLunchCreditMinutes ?? countdownMinutes
    ))));
    if (els.employeeWorkSupervisionCountdown) {
      els.employeeWorkSupervisionCountdown.textContent = waitingForServer
        ? "00:00"
        : formatWorkSupervisionCountdown(remainingMs);
    }
    if (els.employeeWorkSupervisionMessage) {
      if (isScheduledEmployeeCountdown) {
        const scheduledCountdownMinutes = normalizeScheduledCountdownMinutes(data.countdownMinutes);
        els.employeeWorkSupervisionMessage.textContent = waitingForServer
          ? `Bộ đếm ${scheduledCountdownMinutes} phút của Phiếu “${data.workOrderName}” dành cho nhóm ${data.groupName} đã hết. Hệ thống đang chờ Admin giao Phiếu.`
          : `Bạn thuộc nhóm ${data.groupName} được chọn cho Phiếu lên lịch “${data.workOrderName}”. Nhân viên ngoài nhóm không tham gia bộ đếm ${scheduledCountdownMinutes} phút này.`;
      } else {
        els.employeeWorkSupervisionMessage.textContent = waitingForServer
          ? `Bộ đếm riêng ${countdownMinutes} phút của bạn đã hết. Hệ thống đang kiểm tra và tạo Phiếu nghỉ trưa tự động, cộng sẵn ${lunchCreditMinutes} phút theo Cài đặt.`
          : `Đây là bộ đếm riêng của bạn. Nếu hết ${countdownMinutes} phút mà bạn vẫn chưa nhận công việc mới, hệ thống sẽ tự tạo Phiếu nghỉ trưa và cộng sẵn ${lunchCreditMinutes} phút theo Cài đặt.`;
      }
    }

    if (waitingForServer) {
      resetWorkSupervisionEmployeeNotificationState();
      if (!isScheduledEmployeeCountdown) void requestWorkSupervisionProcessing(data);
    } else if (isScheduledEmployeeCountdown) {
      resetWorkSupervisionEmployeeNotificationState();
    } else {
      notifyWorkSupervisionEmployeeEvery15Seconds();
    }
  } else {
    resetWorkSupervisionEmployeeNotificationState();
  }
}

setInterval(renderWorkSupervisionCountdown, 1000);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    ensureWorkSupervisionEmployeeReminderTimer();
  }
});
window.addEventListener("focus", ensureWorkSupervisionEmployeeReminderTimer);

// =========================
// Employee dashboard
// =========================
function setupEmployeeDashboard() {
  const bootUid = state.user?.uid;
  const bootGeneration = authBootGeneration;
  beginDashboardSync(["tasks", "profile"]);
  els.adminView.classList.add("hidden");
  els.workTemplateView?.classList.add("hidden");
  els.employeeManagerView?.classList.add("hidden");
  els.photoReportView?.classList.add("hidden");
  els.employeeView.classList.remove("hidden");
  renderEmployeeEmploymentStatusBanner();

  const unsubOwnProfile = onSnapshot(
    doc(db, "users", state.user.uid),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (state.user?.uid !== bootUid || bootGeneration !== authBootGeneration) return;
      dashboardSyncRecovery?.received("profile", snapshot.metadata);
      if (snapshot.exists()) {
        state.profile = { id: snapshot.id, ...snapshot.data() };
        if (!snapshot.metadata.fromCache) saveStartupProfile(bootUid, state.profile);
        renderEmployeeEmploymentStatusBanner();
        renderWorkSupervisionCountdown();
      }
    },
    handleSnapshotError
  );

  // Chỉ query task của chính nhân viên đang đăng nhập.
  // Sort thực hiện ở client để tránh yêu cầu tạo composite index.
  const ownTasksQuery = query(
    collection(db, "tasks"),
    where("assignedToUid", "==", state.user.uid)
  );

  const unsubTasks = onSnapshot(
    ownTasksQuery,
    { includeMetadataChanges: true },
    (snapshot) => {
      if (state.user?.uid !== bootUid || bootGeneration !== authBootGeneration) return;
      dashboardSyncRecovery?.received("tasks", snapshot.metadata);
      state.tasks = snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }))
        // Nhân viên không bao giờ thấy công việc còn ở trạng thái nháp (chưa giao việc).
        .filter((task) => task.status !== "draft")
        .sort((a, b) => {
          const bDate = timestampToDate(b.createdAt)?.getTime() || 0;
          const aDate = timestampToDate(a.createdAt)?.getTime() || 0;
          return bDate - aDate;
        });

      renderEmployeeEmploymentStatusBanner();
      renderEmployeeTasks();
      renderWorkSupervisionCountdown();
    },
    handleSnapshotError
  );

  // Nhân viên cũng cần đọc collection workOrders để hiển thị đúng tổng số công việc trong phiếu.
  // Ví dụ Admin thấy "Spa5 - 2 công việc" thì Nhân viên cũng phải thấy đúng "Spa5 - 2 công việc",
  // dù nhân viên đó chỉ được giao 1 công việc bên trong phiếu.
  const employeeWorkOrdersQuery = query(collection(db, "workOrders"), orderBy("createdAt", "desc"));

  const unsubEmployeeWorkOrders = subscribeProgressively({
    listen: onSnapshot,
    primaryQueries: [query(employeeWorkOrdersQuery, limit(100))],
    fullQuery: employeeWorkOrdersQuery,
    next: (snapshot) => {
      if (state.user?.uid !== bootUid || bootGeneration !== authBootGeneration) return;
      state.workOrders = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      state.workOrderById = new Map(state.workOrders.map((workOrder) => [workOrder.id, workOrder]));
      // Bất kỳ thay đổi nào ở Phiếu công việc (tạo mới, giao việc hoặc xoá phiếu)
      // đều có thể làm số lượng "Chưa giao việc" thay đổi. Xoá cache để lần
      // render kế tiếp lấy lại con số chính xác từ máy chủ theo bộ lọc ngày.
      state.employeeUnassignedTaskCountCache.clear();
      state.employeeUnassignedTaskCountPendingKey = "";
      state.employeeUnassignedTaskCountRequestSerial += 1;
      renderEmployeeTasks();
      renderWorkSupervisionCountdown();
    },
    error: (error) => {
      console.error(error);
      toast("Không đọc được thông tin phiếu công việc. Cần cập nhật Firestore Rules cho collection workOrders.", "error");
    }
  });

  const unsubHotelDailyBudgets = onSnapshot(
    collection(db, "hotelDailyBudgets"),
    (snapshot) => {
      state.hotelDailyBudgets = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      renderEmployeeTasks();
    },
    handleSnapshotError
  );

  const unsubWorkSupervision = setupWorkSupervisionListener();
  state.unsubs.push(
    unsubOwnProfile,
    unsubTasks,
    unsubEmployeeWorkOrders,
    unsubHotelDailyBudgets,
    unsubWorkSupervision
  );
}

// =========================
// Render tasks
// =========================
function getAdminBaseFilteredTasks(computedTasks) {
  return computedTasks
    .filter((task) => isTaskInDateFilter(task, state.adminDateFilter))
    .filter((task) => state.adminEmployeeFilter === "all" || task.assignedToUid === state.adminEmployeeFilter);
}

function getCompletedTaskGroup(task) {
  if (isLunchBreakTask(task)) return "lunch_break";
  if (isHotelTask(task)) return "hotel";
  if (isShipTask(task)) return "ship";
  return "normal";
}

function getCompletedTaskActualMinutes(task) {
  const hotelActualSeconds = Number(task.hotelActualSeconds || 0);
  if (isHotelTask(task) && hotelActualSeconds > 0) return hotelActualSeconds / 60;

  const storedMinutes = Number(task.actualMinutes || 0);

  if (storedMinutes > 0) return storedMinutes;

  const completedAt = timestampToDate(task.approvedAt) || timestampToDate(task.submittedAt);

  if (!completedAt) return 0;

  try {
    return calculateResultAt(task, completedAt).actualMinutes;
  } catch (error) {
    return 0;
  }
}

function getCompletedTypeFilterLabel(value) {
  const labels = {
    normal: "Công việc bình thường",
    lunch_break: "Đã nghỉ trưa",
    hotel: "Hotel đã làm",
    ship: "Đã Ship - CV khác"
  };

  return labels[value] || "";
}

function getCompletedReportTitle(filterValue) {
  if (filterValue === "normal") {
    return "Báo cáo tổng kết các task Công việc bình thường đã hoàn thành";
  }

  if (filterValue === "lunch_break") {
    return "Báo cáo tổng thời gian các task Nghỉ trưa đã hoàn thành";
  }

  if (filterValue === "ship") {
    return "Báo cáo tổng thời gian các task Ship đã hoàn thành";
  }

  return "Báo cáo tổng thời gian các task Hotel đã hoàn thành";
}

function hasTaskTimeExtensions(task) {
  const extensions = Array.isArray(task.timeExtensions) ? task.timeExtensions : [];

  return Number(task.timeExtensionTotalMinutes || 0) > 0
    || Number(task.timeExtensionCount || 0) > 0
    || extensions.some((item) => Number(item?.minutes || 0) > 0);
}

function shouldCountExtendedTaskAsOnTime(task, actualMinutes, deadlineMinutes) {
  return hasTaskTimeExtensions(task)
    && Number(actualMinutes || 0) > 0
    && Number(deadlineMinutes || 0) > 0
    && Number(actualMinutes || 0) <= Number(deadlineMinutes || 0);
}

function getCompletedNormalTaskStats(task) {
  const deadlineMinutes = Number(task.deadlineMinutes || 0);
  const rawActualMinutes = Number(task.actualMinutes || 0) > 0
    ? Number(task.actualMinutes || 0)
    : getCompletedTaskActualMinutes(task);

  // Nếu task đã được ghi nhận là đúng thời gian, báo cáo năng lực tổng hợp cũng phải tính là 100%.
  // Trường hợp thường gặp: Admin đã “Thêm giờ”, nhân viên hoàn thành trước hạn mới.
  // Khi đó resultType của task là on_time, nên không được cộng thành năng lực >100% theo thời gian thực tế ngắn hơn hạn mới.
  const isStoredOnTime = task.resultType === "on_time";
  const isExtendedOnTime = shouldCountExtendedTaskAsOnTime(task, rawActualMinutes, deadlineMinutes);
  const actualMinutes = (isStoredOnTime || isExtendedOnTime)
    ? deadlineMinutes
    : rawActualMinutes;

  return {
    deadlineMinutes: Math.max(0, deadlineMinutes),
    actualMinutes: Math.max(0, actualMinutes)
  };
}

function formatNormalCompletedSummary(name, stats) {
  const actualMinutes = Number(stats.actualMinutes || 0);
  const deadlineMinutes = Number(stats.deadlineMinutes || 0);

  if (deadlineMinutes <= 0) {
    return `${name}: chưa đủ dữ liệu để tính năng lực làm so với quy định`;
  }

  const differencePercent = Number(((Math.abs(deadlineMinutes - actualMinutes) / deadlineMinutes) * 100).toFixed(1));
  let capacityPercent = 100;

  if (actualMinutes < deadlineMinutes) {
    capacityPercent = 100 + differencePercent;
  } else if (actualMinutes > deadlineMinutes) {
    capacityPercent = 100 - differencePercent;
  }

  capacityPercent = Math.max(0, Number(capacityPercent.toFixed(1)));

  return `${name}: năng lực làm đạt ${capacityPercent}% so với năng lực quy định`;
}

function getHotelHygieneStatusText(value) {
  if (value === "pass") return "Vệ sinh đạt";
  if (value === "fail") return "Vệ sinh không đạt";
  return "Chưa đánh giá";
}

function getAdminHotelReportDateKey() {
  const filter = state.adminDateFilter || {};

  // Tổng kết Hotel là báo cáo theo từng ngày. Cho phép Admin lưu cho hôm nay,
  // hôm qua hoặc một ngày cụ thể trong quá khứ nếu trước đó bị quên chưa lưu.
  if (filter.mode === "today") return todayInputValue();
  if (filter.mode === "yesterday") return yesterdayInputValue();
  if (filter.mode === "single") return filter.single || "";

  // Các bộ lọc nhiều ngày như Toàn thời gian/Tháng/Khoảng ngày không xác định
  // được duy nhất một ngày để làm mã tài liệu hotelDailyReports.
  return "";
}

function getSavedHotelDailyReport(dateKey) {
  if (!dateKey) return null;
  return state.hotelDailyReports.find((report) => report.id === dateKey || report.date === dateKey) || null;
}

function getAdminHotelReportDraft(dateKey = getAdminHotelReportDateKey()) {
  const saved = getSavedHotelDailyReport(dateKey);
  const draft = dateKey ? state.adminHotelReportDrafts[dateKey] : null;

  return {
    hygiene: draft?.hygiene ?? saved?.hygiene ?? state.adminHotelReportHygiene ?? "pending",
    endPetCount: draft?.endPetCount ?? (
      saved?.endPetCount ? String(saved.endPetCount) : (state.adminHotelEndPetCount ?? "")
    )
  };
}

function updateAdminHotelReportDraft(partial) {
  const dateKey = getAdminHotelReportDateKey();
  if (!dateKey) return;

  const current = getAdminHotelReportDraft(dateKey);
  state.adminHotelReportDrafts[dateKey] = {
    ...current,
    ...partial
  };
}

function getAdminCompletedHotelTasksForCurrentDate() {
  return state.tasks
    .map((task) => ({
      ...task,
      displayStatus: getDisplayStatus(task)
    }))
    .filter((task) => isTaskInDateFilter(task, state.adminDateFilter))
    .filter((task) => task.displayStatus === "completed")
    .filter((task) => getCompletedTaskGroup(task) === "hotel");
}

function buildAdminHotelDailyReportPayload() {
  const dateKey = getAdminHotelReportDateKey();
  const draft = getAdminHotelReportDraft(dateKey);
  const hygieneValue = draft.hygiene || "pending";
  const endPetCountRaw = draft.endPetCount ?? "";
  const endPetCount = normalizeHotelPetCount(endPetCountRaw);
  const allowedMinutes = endPetCount ? calculateHotelAllowedMinutes(endPetCount) : 0;
  const allCompletedHotelTasks = getAdminCompletedHotelTasksForCurrentDate();
  const totalsByEmployee = new Map();

  allCompletedHotelTasks.forEach((task) => {
    const employeeName = getEmployeeDisplayNameByUid(task.assignedToUid, task.assignedToName);
    const key = task.assignedToUid || employeeName;
    const current = totalsByEmployee.get(key) || {
      uid: task.assignedToUid || "",
      name: employeeName,
      minutes: 0
    };

    current.minutes += getCompletedTaskActualMinutes(task);
    totalsByEmployee.set(key, current);
  });

  const employeeTotals = Array.from(totalsByEmployee.values())
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));

  const totalActualMinutes = employeeTotals.reduce((sum, item) => sum + Number(item.minutes || 0), 0);

  const timeStatusText = getHotelReportTimeStatusText(
    { endPetCount },
    totalActualMinutes
  );

  return {
    dateKey,
    hygiene: hygieneValue,
    hygieneText: getHotelHygieneStatusText(hygieneValue),
    endPetCountRaw,
    endPetCount,
    allowedMinutes,
    totalActualMinutes,
    timeStatusText,
    employeeTotals
  };
}

let saveAdminHotelDailyReportTimer = null;

function scheduleSaveAdminHotelDailyReport() {
  clearTimeout(saveAdminHotelDailyReportTimer);
  saveAdminHotelDailyReportTimer = setTimeout(() => {
    saveAdminHotelDailyReport().catch((error) => {
      console.error(error);
      toast("Không lưu được tổng kết Hotel trong ngày. Kiểm tra Firestore Rules hotelDailyReports.", "error");
    });
  }, 500);
}

async function saveAdminHotelDailyReport() {
  if (!hasPermission("manageHotelReports")) return;

  const payload = buildAdminHotelDailyReportPayload();
  if (!payload.dateKey) return;

  const reportData = {
    id: payload.dateKey,
    date: payload.dateKey,
    hygiene: payload.hygiene,
    hygieneText: payload.hygieneText,
    endPetCount: Number(payload.endPetCount || 0),
    allowedMinutes: Number(payload.allowedMinutes || 0),
    hotelSecondsPerPet: HOTEL_SECONDS_PER_PET,
    hotelTimeRule: "pet_count_x_4m30s",
    totalActualMinutes: Number(payload.totalActualMinutes || 0),
    timeStatusText: payload.timeStatusText,
    employeeTotals: payload.employeeTotals.map((item) => ({
      uid: item.uid || "",
      name: item.name || "",
      minutes: Number(item.minutes || 0)
    })),
    updatedByUid: state.user?.uid || "",
    updatedByName: state.profile?.name || state.user?.email || "Admin"
  };

  await setDoc(doc(db, "hotelDailyReports", payload.dateKey), {
    ...reportData,
    updatedAt: serverTimestamp()
  }, { merge: true });

  state.hotelDailyReports = [
    ...state.hotelDailyReports.filter((report) => report.id !== payload.dateKey && report.date !== payload.dateKey),
    {
      ...reportData,
      updatedAt: new Date()
    }
  ];

  return reportData;
}

function renderAdminHotelReportControls() {
  const canManageHotelReport = hasPermission("manageHotelReports");
  const disabledAttribute = canManageHotelReport ? "" : " disabled";
  const dateKey = getAdminHotelReportDateKey();
  const saved = getSavedHotelDailyReport(dateKey);
  const draft = getAdminHotelReportDraft(dateKey);
  const hygieneValue = draft.hygiene || "pending";
  const endPetCountRaw = draft.endPetCount ?? "";
  const savedEndPetCount = normalizeHotelPetCount(saved?.endPetCount);
  const savedAllowedMinutes = savedEndPetCount ? calculateHotelAllowedMinutes(savedEndPetCount) : 0;
  const savedTimeStatusText = saved
    ? getHotelReportTimeStatusText(saved, Number(saved?.totalActualMinutes || 0))
    : "Chưa lưu kết quả Hotel";
  const savedHygieneText = saved?.hygieneText || getHotelHygieneStatusText(saved?.hygiene || "pending");

  return `
    <label class="hotel-report-control">
      <span>Vệ sinh</span>
      <select data-admin-hotel-hygiene${disabledAttribute}>
        <option value="pending" ${hygieneValue === "pending" ? "selected" : ""}>Chưa đánh giá</option>
        <option value="pass" ${hygieneValue === "pass" ? "selected" : ""}>Đạt</option>
        <option value="fail" ${hygieneValue === "fail" ? "selected" : ""}>Không đạt</option>
      </select>
    </label>
    <label class="hotel-report-control hotel-report-pet-control">
      <span>Số lượng bé ở hotel khi cho ăn và vệ sinh</span>
      <input data-admin-hotel-end-pet-count type="number" min="1" max="500" step="1" value="${escapeHtml(endPetCountRaw)}" placeholder="Nhập số bé"${disabledAttribute} />
    </label>
    <button type="button" class="hotel-report-ok-btn" data-admin-hotel-report-ok${disabledAttribute}>OK</button>
    ${canManageHotelReport ? "" : '<span class="small-note">Chỉ xem • Chưa được cấp quyền lưu Tổng kết Hotel</span>'}
    <span class="hotel-report-hygiene-status">${escapeHtml(savedHygieneText)}</span>
    <span class="hotel-report-end-time">Thời gian quy định: ${savedEndPetCount ? escapeHtml(formatHotelDuration(savedAllowedMinutes)) : "--"}</span>
    <span class="hotel-report-time-status">${escapeHtml(savedTimeStatusText)}</span>
  `;
}

function renderCompletedTypeReport(tasks, scope = "admin") {
  const statusFilter = state[`${scope}StatusFilter`];
  const completedTypeFilter = state[`${scope}CompletedTypeFilter`];
  const reportEl = els[`${scope}CompletedTypeReport`];

  if (!reportEl) return;

  const shouldShowReport =
    statusFilter === "completed" &&
    ["normal", "lunch_break", "hotel", "ship"].includes(completedTypeFilter);

  if (!shouldShowReport) {
    reportEl.classList.add("hidden");
    reportEl.innerHTML = "";
    return;
  }

  if (completedTypeFilter === "normal") {
    const totalsByEmployee = new Map();

    tasks.forEach((task) => {
      const employeeName = getEmployeeDisplayNameByUid(task.assignedToUid, task.assignedToName);
      const current = totalsByEmployee.get(employeeName) || { actualMinutes: 0, deadlineMinutes: 0 };
      const taskStats = getCompletedNormalTaskStats(task);

      totalsByEmployee.set(employeeName, {
        actualMinutes: current.actualMinutes + taskStats.actualMinutes,
        deadlineMinutes: current.deadlineMinutes + taskStats.deadlineMinutes
      });
    });

    const rows = Array.from(totalsByEmployee.entries())
      .sort((a, b) => a[0].localeCompare(b[0], "vi"))
      .map(([name, stats]) => `<span>${escapeHtml(formatNormalCompletedSummary(name, stats))}</span>`)
      .join("");

    reportEl.classList.remove("hidden");
    reportEl.innerHTML = `
      <strong>${escapeHtml(getCompletedReportTitle(completedTypeFilter))}</strong>
      ${rows || "<span>Chưa có dữ liệu phù hợp</span>"}
    `;
    return;
  }

  const totalsByEmployee = new Map();

  tasks.forEach((task) => {
    const employeeName = getEmployeeDisplayNameByUid(task.assignedToUid, task.assignedToName);
    const current = totalsByEmployee.get(employeeName) || 0;
    totalsByEmployee.set(employeeName, current + getCompletedTaskActualMinutes(task));
  });

  const rows = Array.from(totalsByEmployee.entries())
    .sort((a, b) => a[0].localeCompare(b[0], "vi"))
    .map(([name, minutes]) => `<span>${escapeHtml(name)}: ${escapeHtml(formatMinutes(minutes))}</span>`)
    .join("");

  const adminHotelControls = scope === "admin" && completedTypeFilter === "hotel"
    ? renderAdminHotelReportControls()
    : "";

  reportEl.classList.remove("hidden");
  reportEl.innerHTML = `
    <strong>${escapeHtml(getCompletedReportTitle(completedTypeFilter))}</strong>
    ${adminHotelControls}
    ${rows || "<span>Chưa có dữ liệu phù hợp</span>"}
  `;
}

function updateCompletedTypeFilterVisibility(scope = "admin") {
  const statusFilter = state[`${scope}StatusFilter`];
  const completedTypeFilterEl = els[`${scope}CompletedTypeFilter`];

  if (!completedTypeFilterEl) return;

  const show = statusFilter === "completed";
  completedTypeFilterEl.classList.toggle("hidden", !show);

  if (scope === "admin") {
    document.querySelector(".mobile-completed-filter-label")?.classList.toggle("hidden", !show);
  }

  if (show) {
    completedTypeFilterEl.value = state[`${scope}CompletedTypeFilter`];
  } else {
    completedTypeFilterEl.value = "all";
    state[`${scope}CompletedTypeFilter`] = "all";
  }
}

function taskMatchesStatusFilter(task, statusFilter) {
  if (statusFilter === "all") return true;

  if (statusFilter === "completed") {
    return task.displayStatus === "completed";
  }

  if (statusFilter === "hotel") {
    return isActiveHotelTaskForEmployeeSummary(task);
  }

  if (statusFilter === "ship") {
    const displayStatus = task.displayStatus || getDisplayStatus(task);
    return isShipTask(task) && !["draft", "waiting_assignee", "queued", "submitted", "completed", "overdue"].includes(displayStatus);
  }

  return task.displayStatus === statusFilter || task.status === statusFilter;
}


function getEmployeeSummaryName(employee) {
  return employee?.name || employee?.email || "Chưa đặt tên";
}

function isActiveHotelTaskForEmployeeSummary(task) {
  if (!task?.assignedToUid || !isHotelTask(task)) return false;

  const displayStatus = task.displayStatus || getDisplayStatus(task);

  // Task Hotel vẫn phải được tính là “đang làm hotel” kể cả khi đã gần hết giờ
  // hoặc quá hạn. Chỉ loại những trạng thái chưa bắt đầu/đã xong/đang chờ duyệt.
  return ![
    "draft",
    "waiting_assignee",
    "queued",
    "submitted",
    "completed"
  ].includes(displayStatus);
}

function isActiveShipTaskForEmployeeSummary(task) {
  if (!task?.assignedToUid || !isShipTask(task)) return false;

  const displayStatus = task.displayStatus || getDisplayStatus(task);

  // Chỉ tính những công việc đang thực sự ở trạng thái "Đang ship".
  // Không tính Phiếu chưa giao, đang chờ đến lượt, chờ duyệt, đã xong hoặc quá hạn.
  return ![
    "draft",
    "waiting_assignee",
    "queued",
    "submitted",
    "completed",
    "overdue"
  ].includes(displayStatus);
}

function isTaskBlockingEmployeeForSummary(task) {
  if (!task?.assignedToUid) return false;

  const displayStatus = task.displayStatus || getDisplayStatus(task);

  // Nhân viên đang “Chờ đến lượt” vẫn được xem là chưa được giao việc
  // trong phần tổng kết nhân viên, vì task đó chưa bắt đầu chiếm thời gian làm thực tế.
  if (isActiveHotelTaskForEmployeeSummary(task)) return true;

  // Công việc Ship đang hoạt động cũng đồng nghĩa nhân viên đã được giao việc.
  // Giữ nguyên quy tắc: Ship chưa bắt đầu (queued), chờ duyệt, hoàn thành hoặc quá hạn
  // không được tính là "Đang ship" theo ô thống kê chuyên biệt.
  if (isActiveShipTaskForEmployeeSummary(task)) return true;

  return [
    "doing",
    "near_due",
    "overdue",
    "redo",
    "lunch_break"
  ].includes(displayStatus);
}

function renderEmployeeStatusNameChips(employees) {
  if (!employees.length) {
    return '<span class="employee-status-empty">Không có</span>';
  }

  const chips = employees
    .map((employee) => `<span class="employee-status-chip">${escapeHtml(getEmployeeSummaryName(employee))}</span>`)
    .join("");
  const overflowCount = Math.max(0, employees.length - 3);
  const moreChip = overflowCount
    ? `<span class="employee-status-more" aria-hidden="true">+${overflowCount}</span>`
    : "";

  return `${chips}${moreChip}`;
}

function getEmployeeStatusGroupConfig(type) {
  const configs = {
    free: {
      cardClass: "is-free",
      icon: "♙",
      longLabel: "Tổng số bạn nhân viên đang chưa được giao việc:",
      shortLabel: "Chưa có việc",
      detailTitle: "Nhân viên chưa được giao việc"
    },
    assigned: {
      cardClass: "is-assigned",
      icon: "♟",
      longLabel: "Tổng số bạn nhân viên đã được giao việc:",
      shortLabel: "Đã có việc",
      detailTitle: "Nhân viên đã được giao việc"
    },
    hotel: {
      cardClass: "is-hotel",
      icon: "▤",
      longLabel: "Tổng số bạn nhân viên đang làm hotel:",
      shortLabel: "Hotel",
      detailTitle: "Nhân viên đang làm Hotel"
    },
    ship: {
      cardClass: "is-ship",
      icon: "🚚",
      longLabel: "Tổng số bạn nhân viên Đang ship:",
      shortLabel: "Đang ship",
      detailTitle: "Nhân viên đang ship"
    },
    lunch: {
      cardClass: "is-lunch",
      icon: "☕",
      longLabel: "Tổng số bạn nhân viên đang nghỉ trưa:",
      shortLabel: "Nghỉ trưa",
      detailTitle: "Nhân viên đang nghỉ trưa"
    },
    off: {
      cardClass: "is-off",
      icon: "◷",
      longLabel: "Tổng số bạn nhân viên Đang Off:",
      shortLabel: "Đang Off",
      detailTitle: "Nhân viên Đang Off"
    }
  };

  return configs[type] || configs.free;
}

function renderEmployeeStatusCard(type, employees, loading = false) {
  const config = getEmployeeStatusGroupConfig(type);
  const count = employees.length;
  const countLabel = loading ? "…" : String(count);

  return `
    <button class="employee-status-card ${config.cardClass}" type="button" data-employee-status-type="${escapeHtml(type)}" aria-label="${escapeHtml(config.detailTitle)}: ${loading ? "Đang tải" : count}" ${loading ? "disabled aria-busy=\"true\"" : ""}>
      <span class="employee-status-card-icon" aria-hidden="true">${config.icon}</span>
      <strong>
        <span class="employee-status-long-label">${escapeHtml(config.longLabel)}</span>
        <span class="employee-status-short-label">${escapeHtml(config.shortLabel)}</span>
        <span class="employee-status-count">${countLabel}</span>
      </strong>
      <div class="employee-status-names">${loading ? '<span class="employee-status-empty">Đang đồng bộ...</span>' : renderEmployeeStatusNameChips(employees)}</div>
    </button>
  `;
}

function updateMobileEmployeeStatusOverview() {
  if (!els.adminMobileEmployeeStatusOverview) return;

  const groups = state.adminEmployeeStatusGroups || {};
  const freeCount = groups.free?.length || 0;
  const assignedCount = groups.assigned?.length || 0;
  const hotelCount = groups.hotel?.length || 0;
  const shipCount = groups.ship?.length || 0;
  const lunchCount = groups.lunch?.length || 0;
  const offCount = groups.off?.length || 0;

  const taskCount = (count) => state.adminTaskDataReady && state.adminUsersSnapshotReady ? count : "…";
  const offLabel = state.adminUsersSnapshotReady ? offCount : "…";
  els.adminMobileEmployeeStatusOverview.textContent = `Chưa ${taskCount(freeCount)} • Đã ${taskCount(assignedCount)} • Hotel ${taskCount(hotelCount)} • Ship ${taskCount(shipCount)} • Nghỉ ${taskCount(lunchCount)} • Off ${offLabel}`;
}

function applyMobileEmployeeStatusExpanded() {
  const expanded = state.mobileEmployeeStatusExpanded !== false;
  els.adminMobileEmployeeStatusToggle?.setAttribute("aria-expanded", String(expanded));
  els.adminEmployeeStatusSummary?.classList.toggle("is-mobile-collapsed", !expanded);
}

function renderAdminEmployeeStatusSummary(computedTasks = []) {
  const summaryEl = els.adminEmployeeStatusSummary;
  if (!summaryEl) return;

  const allEmployees = [...state.employees].sort((a, b) => getEmployeeSummaryName(a).localeCompare(getEmployeeSummaryName(b), "vi"));
  const offEmployees = allEmployees.filter((employee) => !isEmployeeWorking(employee));
  const employees = allEmployees.filter(isEmployeeWorking);
  const busyEmployeeUids = new Set();
  const hotelEmployeeUids = new Set();
  const shipEmployeeUids = new Set();
  const lunchEmployeeUids = new Set();

  computedTasks.forEach((task) => {
    if (!task?.assignedToUid) return;

    const displayStatus = task.displayStatus || getDisplayStatus(task);

    if (isTaskBlockingEmployeeForSummary(task)) {
      busyEmployeeUids.add(task.assignedToUid);
    }

    if (isActiveHotelTaskForEmployeeSummary(task)) {
      hotelEmployeeUids.add(task.assignedToUid);
    }

    if (isActiveShipTaskForEmployeeSummary(task)) {
      shipEmployeeUids.add(task.assignedToUid);
    }

    if (displayStatus === "lunch_break") {
      lunchEmployeeUids.add(task.assignedToUid);
    }
  });

  const freeEmployees = employees.filter((employee) => !busyEmployeeUids.has(employee.uid));
  const assignedEmployees = employees.filter((employee) => busyEmployeeUids.has(employee.uid));
  const hotelEmployees = employees.filter((employee) => hotelEmployeeUids.has(employee.uid));
  const shipEmployees = employees.filter((employee) => shipEmployeeUids.has(employee.uid));
  const lunchEmployees = employees.filter((employee) => lunchEmployeeUids.has(employee.uid));

  state.adminEmployeeStatusGroups = {
    free: freeEmployees,
    assigned: assignedEmployees,
    hotel: hotelEmployees,
    ship: shipEmployees,
    lunch: lunchEmployees,
    off: offEmployees
  };

  summaryEl.classList.remove("hidden");
  const taskGroupsLoading = !state.adminUsersSnapshotReady || !state.adminTaskDataReady;
  summaryEl.innerHTML = [
    renderEmployeeStatusCard("free", freeEmployees, taskGroupsLoading),
    renderEmployeeStatusCard("assigned", assignedEmployees, taskGroupsLoading),
    renderEmployeeStatusCard("hotel", hotelEmployees, taskGroupsLoading),
    renderEmployeeStatusCard("ship", shipEmployees, taskGroupsLoading),
    renderEmployeeStatusCard("lunch", lunchEmployees, taskGroupsLoading),
    renderEmployeeStatusCard("off", offEmployees, !state.adminUsersSnapshotReady)
  ].join("");

  updateMobileEmployeeStatusOverview();
  applyMobileEmployeeStatusExpanded();

  if (!els.workOrderSettingsModal?.classList.contains("hidden")) {
    populateWorkSupervisionExcludedEmployeeOptions();
    syncWorkSupervisionSettingControls();
  }
}

function getAdminWorkOrderSearchDateScopeLabel() {
  const filter = state.adminDateFilter || { mode: "all" };

  if (filter.mode === "today") return `hôm nay (${formatDateOnly(todayInputValue())})`;
  if (filter.mode === "yesterday") return `hôm qua (${formatDateOnly(yesterdayInputValue())})`;

  if (filter.mode === "current_month") {
    const range = getMonthDateRange(0);
    return `trong tháng này (${formatDateOnly(range.from)} đến ${formatDateOnly(range.to)})`;
  }

  if (filter.mode === "previous_month") {
    const range = getMonthDateRange(-1);
    return `trong tháng trước (${formatDateOnly(range.from)} đến ${formatDateOnly(range.to)})`;
  }

  if (filter.mode === "single") {
    return filter.single ? `trong ngày ${formatDateOnly(filter.single)}` : "trong ngày đang chọn";
  }

  if (filter.mode === "range") {
    if (filter.from && filter.to) {
      return `từ ${formatDateOnly(filter.from)} đến ${formatDateOnly(filter.to)}`;
    }
    if (filter.from) return `từ ${formatDateOnly(filter.from)} trở đi`;
    if (filter.to) return `đến ${formatDateOnly(filter.to)}`;
    return "trong khoảng thời gian đang chọn";
  }

  return "trong toàn thời gian";
}

function getAdminWorkOrderSearchStatusScopeLabel() {
  const statusLabels = {
    all: "tất cả trạng thái",
    assignment_history: "Lịch sử giao việc",
    draft: "Chưa giao việc",
    waiting_assignee: "Chờ chọn người",
    lunch_break: "Nghỉ trưa",
    hotel: "Hotel",
    ship: "Đang Ship - CV khác",
    doing: "Đang làm",
    near_due: "Gần hết giờ",
    overdue: "Quá hạn",
    submitted: "Chờ xác nhận",
    completed: "Đã hoàn thành",
    redo: "Yêu cầu làm lại"
  };

  const statusLabel = statusLabels[state.adminStatusFilter] || "tất cả trạng thái";

  if (
    state.adminStatusFilter === "completed"
    && state.adminCompletedTypeFilter !== "all"
  ) {
    return `${statusLabel} • ${getCompletedTypeFilterLabel(state.adminCompletedTypeFilter)}`;
  }

  return statusLabel;
}

function getAdminWorkOrderSearchScopeLabel() {
  return `${getAdminWorkOrderSearchStatusScopeLabel()}, ${getAdminWorkOrderSearchDateScopeLabel()}`;
}

function renderAdminWorkOrderSearchSummary(resultCount = 0) {
  const summaryEl = els.adminWorkOrderSearchSummary;
  if (!summaryEl) return;

  const queryText = String(state.adminWorkOrderSearch || "").trim();
  els.adminClearWorkOrderSearch?.classList.toggle("hidden", !queryText);

  if (!queryText) {
    summaryEl.classList.add("hidden");
    summaryEl.textContent = "";
    return;
  }

  summaryEl.classList.remove("hidden");
  summaryEl.textContent = `Đang tìm Phiếu công việc và Lịch sử giao việc theo ${getAdminWorkOrderSearchScopeLabel()}: ${resultCount} kết quả gần giống “${queryText}”.`;
}

function getAdminSearchedTicketGroups(computedTasks) {
  const queryText = String(state.adminWorkOrderSearch || "").trim();
  if (!queryText) return [];

  // Bắt buộc kết hợp tìm kiếm với bộ lọc thời gian, trạng thái chính
  // và bộ lọc loại công việc đã hoàn thành hiện tại.
  const scopedGroups = groupTasksByWorkOrder(
    getAdminWorkOrderSearchScopedTasks(computedTasks)
  );
  const emptyDraftGroups = shouldIncludeEmptyDraftGroupsInAdminSearch()
    ? getAdminEmptyDraftGroupsInDateFilter()
    : [];
  const groupsWithEmptyDrafts = sortTicketGroupsForDisplay([
    ...scopedGroups,
    ...emptyDraftGroups
  ]);

  return groupsWithEmptyDrafts
    .map((group) => ({
      ...group,
      statusPriority: getAdminSearchGroupStatusPriority(group),
      searchScore: getWorkOrderSearchScore(group.name, queryText)
    }))
    .filter((group) => Number.isFinite(group.searchScore))
    .sort((a, b) => (
      a.statusPriority - b.statusPriority
      || a.searchScore - b.searchScore
      || b.createdAtMs - a.createdAtMs
      || a.name.localeCompare(b.name, "vi")
    ));
}

function getAssignmentHistoryAssignedDate(history) {
  return timestampToDate(history?.assignedAt)
    || timestampToDate(history?.countdownEndedAt)
    || timestampToDate(history?.countdownStartedAt);
}

function getAssignmentHistoryWorkOrderCreatedDate(history) {
  const workOrderId = String(history?.workOrderId || "").trim();
  const currentWorkOrderCreatedDate = timestampToDate(getWorkOrderMeta(workOrderId)?.createdAt);

  if (currentWorkOrderCreatedDate) return currentWorkOrderCreatedDate;

  const historyTaskIds = new Set(
    Array.isArray(history?.taskIds)
      ? history.taskIds.map((id) => String(id || "").trim()).filter(Boolean)
      : []
  );
  const taskCreatedDates = (state.tasks || [])
    .filter((task) => (
      (workOrderId && String(task?.workOrderId || "") === workOrderId)
      || historyTaskIds.has(String(task?.id || ""))
    ))
    .map((task) => timestampToDate(task?.createdAt))
    .filter(Boolean)
    .sort((a, b) => a.getTime() - b.getTime());

  if (taskCreatedDates.length) return taskCreatedDates[0];

  return timestampToDate(history?.workOrderCreatedAt)
    || getAssignmentHistoryAssignedDate(history);
}

function isAssignmentHistoryInDateFilter(history, filter = state.adminDateFilter) {
  const assignedDate = getAssignmentHistoryAssignedDate(history);
  if (!assignedDate) return filter?.mode === "all";

  return isTaskInDateFilter(
    { taskDate: toLocalDateInputValue(assignedDate) },
    filter
  );
}

function getFilteredWorkAssignmentHistory(searchQuery = state.adminWorkOrderSearch) {
  if (!["all", "assignment_history"].includes(state.adminStatusFilter)) return [];

  const normalizedQuery = String(searchQuery || "").trim();

  return (state.workAssignmentHistory || [])
    .filter((history) => isAssignmentHistoryInDateFilter(history, state.adminDateFilter))
    .filter((history) => (
      state.adminEmployeeFilter === "all"
      || (Array.isArray(history.assignedEmployeeUids)
        && history.assignedEmployeeUids.includes(state.adminEmployeeFilter))
    ))
    .filter((history) => (
      !normalizedQuery
      || Number.isFinite(getWorkOrderSearchScore(history.workOrderName || "", normalizedQuery))
    ))
    .sort((a, b) => (
      (getAssignmentHistoryAssignedDate(b)?.getTime() || 0)
      - (getAssignmentHistoryAssignedDate(a)?.getTime() || 0)
    ));
}


function getInvalidTaskHistoryCompletedDate(history) {
  return timestampToDate(history?.completedAt);
}

function isInvalidTaskHistoryInDateFilter(history, filter = state.adminDateFilter) {
  const completedDate = getInvalidTaskHistoryCompletedDate(history);
  if (!completedDate) return filter?.mode === "all";

  return isTaskInDateFilter(
    { taskDate: toLocalDateInputValue(completedDate) },
    filter
  );
}

function getFilteredInvalidTaskHistory(searchQuery = state.adminWorkOrderSearch) {
  // Công việc không hợp lệ là một nhánh của các công việc đã hoàn thành.
  if (!["all", "completed"].includes(state.adminStatusFilter)) return [];

  const normalizedQuery = String(searchQuery || "").trim();

  return (state.invalidTaskHistory || [])
    .filter((history) => !history?.convertedAt)
    .filter((history) => isInvalidTaskHistoryInDateFilter(history, state.adminDateFilter))
    .filter((history) => (
      state.adminEmployeeFilter === "all"
      || String(history.employeeUid || "") === state.adminEmployeeFilter
    ))
    .filter((history) => (
      state.adminStatusFilter !== "completed"
      || state.adminCompletedTypeFilter === "all"
      || String(history.completedType || "normal") === state.adminCompletedTypeFilter
    ))
    .filter((history) => {
      if (!normalizedQuery) return true;
      return Number.isFinite(getWorkOrderSearchScore(history.workOrderName || "", normalizedQuery))
        || Number.isFinite(getWorkOrderSearchScore(history.taskName || "", normalizedQuery));
    })
    .sort((a, b) => (
      (getInvalidTaskHistoryCompletedDate(b)?.getTime() || 0)
      - (getInvalidTaskHistoryCompletedDate(a)?.getTime() || 0)
    ));
}

function renderInvalidTaskHistory(historyItems = []) {
  if (!historyItems.length) return "";

  const isExpanded = Boolean(state.invalidTaskHistoryExpanded);
  const rows = historyItems.map((history, historyIndex) => {
    const taskName = String(history.taskName || "Công việc").trim() || "Công việc";
    const workOrderName = String(history.workOrderName || "Phiếu công việc").trim() || "Phiếu công việc";
    const employeeName = String(history.employeeName || "Nhân viên").trim() || "Nhân viên";
    const actualMinutes = Math.max(0, Number(history.actualMinutes || 0));
    const deadlineMinutes = Math.max(0, Number(history.deadlineMinutes || 0));
    const differenceMinutes = Math.max(0, Number(history.differenceMinutes || 0));
    const differencePercent = Math.max(0, Number(history.differencePercent || 0));
    const completedDate = getInvalidTaskHistoryCompletedDate(history);
    const completedText = completedDate
      ? `${formatDateOnly(toLocalDateInputValue(completedDate))} ${formatTimeWithSeconds(completedDate)}`
      : "--/--/---- --:--:--";
    const lineText = `${taskName} • Phiếu: ${workOrderName} • Nhân viên: ${employeeName} • Thời gian thực tế: ${formatMinutes(actualMinutes)} / Quy định: ${formatMinutes(deadlineMinutes)} • Nhanh hơn ${formatMinutes(differenceMinutes)} (${formatPercent(differencePercent)}%) • Hoàn thành: ${completedText}`;

    const convertDisabled = !isAdminProfile() || isWorkOrderDeletionLocked() || !history.id || !history.taskId;
    const convertTitle = isWorkOrderDeletionLocked()
      ? "Chức năng xóa Phiếu/công việc đang bị khóa trong Cài đặt."
      : "Xóa công việc gốc và chuyển thời gian thực tế thành một Phiếu nghỉ trưa đã hoàn thành.";

    return `
      <article class="invalid-task-history-row${historyIndex >= 2 && !isExpanded ? " is-compact-hidden" : ""}" data-invalid-task-history-id="${escapeHtml(history.id || "")}">
        <div class="invalid-task-history-row-content">
          <span class="invalid-task-history-badge">Không hợp lệ</span>
          <strong>${escapeHtml(lineText)}</strong>
        </div>
        <button
          class="invalid-task-history-convert-btn"
          data-action="convert-invalid-task-history"
          data-invalid-task-history-id="${escapeHtml(history.id || "")}"
          type="button"
          title="${escapeHtml(convertTitle)}"
          ${convertDisabled ? "disabled" : ""}
        >Chuyển</button>
      </article>
    `;
  }).join("");

  const expandButton = historyItems.length > 2
    ? `<button class="invalid-task-history-expand-btn" data-action="toggle-invalid-task-history-expanded" type="button" aria-expanded="${isExpanded ? "true" : "false"}">${isExpanded ? "Thu gọn còn 2 dòng mới nhất" : `Xem toàn bộ ${historyItems.length} dòng công việc không hợp lệ`}</button>`
    : "";

  return `
    <section class="invalid-task-history-section" aria-label="Lịch sử công việc không hợp lệ">
      <div class="invalid-task-history-title">
        <strong>Lịch sử công việc không hợp lệ</strong>
        <span>${historyItems.length} công việc</span>
      </div>
      <div class="invalid-task-history-list">${rows}</div>
      ${expandButton ? `<div class="invalid-task-history-expand-wrap">${expandButton}</div>` : ""}
    </section>
  `;
}

async function convertInvalidTaskHistoryToLunchBreak(historyId, button) {
  if (!isAdminProfile()) {
    toast("Chỉ Admin mới có thể chuyển công việc không hợp lệ thành Phiếu nghỉ trưa.", "error");
    return;
  }

  if (isWorkOrderDeletionLocked()) {
    toast("Chức năng xóa Phiếu/công việc đang bị khóa trong Cài đặt.", "error");
    return;
  }

  const safeHistoryId = String(historyId || "").trim();
  if (!safeHistoryId) return;

  const history = (state.invalidTaskHistory || []).find((item) => item.id === safeHistoryId);
  if (!history) {
    toast("Không tìm thấy dòng Lịch sử công việc không hợp lệ này.", "error");
    return;
  }

  const taskName = String(history.taskName || "Công việc").trim() || "Công việc";
  const workOrderName = String(history.workOrderName || "Phiếu công việc").trim() || "Phiếu công việc";
  const employeeName = String(history.employeeName || "Nhân viên").trim() || "Nhân viên";
  const actualMinutes = Math.max(0, Number(history.actualMinutes || 0));

  const confirmed = await requestDestructiveConfirmation({
    title: "Chuyển thành Phiếu nghỉ trưa?",
    message: `Công việc “${taskName}” trong Phiếu “${workOrderName}” của ${employeeName} sẽ bị xóa và được chuyển thành một Phiếu nghỉ trưa đã hoàn thành.`,
    details: `Thời gian nghỉ trưa đã hoàn thành sẽ được ghi đúng bằng thời gian thực tế ${formatMinutes(actualMinutes)} trên dòng lịch sử này. Nếu đây là công việc cuối cùng trong Phiếu gốc thì Phiếu gốc cũng sẽ bị xóa.`,
    confirmLabel: "Chuyển"
  });

  if (!confirmed) return;

  setButtonLoading(button, true, "Đang chuyển...");
  try {
    const response = await convertInvalidTaskHistoryToLunchBreakCallable({ historyId: safeHistoryId });
    const result = response?.data || {};
    const convertedMinutes = Math.max(0, Number(result.actualMinutes ?? actualMinutes));
    toast(
      `Đã chuyển “${taskName}” thành Phiếu nghỉ trưa của ${employeeName}, thời gian hoàn thành ${formatMinutes(convertedMinutes)}.`,
      "success"
    );
  } catch (error) {
    console.error(error);
    toast(error?.message || "Không chuyển được công việc thành Phiếu nghỉ trưa.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

async function deleteWorkAssignmentHistoryItem(historyId, button) {
  if (!isAdminProfile()) {
    toast("Chỉ Admin mới có thể xóa Lịch sử giao việc.", "error");
    return;
  }

  if (isWorkOrderDeletionLocked()) {
    toast("Chức năng xóa Phiếu công việc và Lịch sử giao việc đang bị khóa trong Cài đặt.", "error");
    return;
  }

  const safeHistoryId = String(historyId || "").trim();
  if (!safeHistoryId) return;

  const history = (state.workAssignmentHistory || []).find((item) => item.id === safeHistoryId);
  const historyLabel = String(history?.workOrderName || "dòng Lịch sử giao việc này").trim();
  const confirmed = await requestDestructiveConfirmation({
    title: "Xóa Lịch sử giao việc?",
    message: `Bạn có thực sự muốn xóa lịch sử giao việc của Phiếu “${historyLabel}” không?`,
    details: "Chỉ dòng lịch sử này bị xóa. Phiếu công việc và công việc liên quan vẫn được giữ nguyên.",
    confirmLabel: "Xóa lịch sử"
  });

  if (!confirmed) return;

  setButtonLoading(button, true, "Đang xóa...");

  try {
    await deleteWorkAssignmentHistoryItemCallable({ historyId: safeHistoryId });
    toast("Đã xóa một dòng Lịch sử giao việc.", "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không xóa được Lịch sử giao việc.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

async function deleteAllWorkAssignmentHistory(button) {
  if (!isAdminProfile()) {
    toast("Chỉ Admin mới có thể xóa toàn bộ Lịch sử giao việc.", "error");
    return;
  }

  if (isWorkOrderDeletionLocked()) {
    toast("Chức năng xóa Phiếu công việc và Lịch sử giao việc đang bị khóa trong Cài đặt.", "error");
    return;
  }

  const historyCount = Number((state.workAssignmentHistory || []).length || 0);
  if (!historyCount) {
    toast("Không có Lịch sử giao việc nào để xóa.", "info");
    return;
  }

  const confirmed = await requestDestructiveConfirmation({
    title: "Xóa hết Lịch sử giao việc?",
    message: `Bạn có thực sự muốn xóa toàn bộ ${historyCount} dòng Lịch sử giao việc không?`,
    details: "Các Phiếu công việc và công việc liên quan vẫn được giữ nguyên. Hành động này không thể hoàn tác.",
    confirmLabel: "Xóa hết lịch sử"
  });

  if (!confirmed) return;

  setButtonLoading(button, true, "Đang xóa hết...");

  try {
    const response = await deleteAllWorkAssignmentHistoryCallable({});
    const deletedCount = Number(response?.data?.deletedCount || historyCount);
    toast(`Đã xóa toàn bộ ${deletedCount} dòng Lịch sử giao việc.`, "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không xóa được toàn bộ Lịch sử giao việc.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

function getAssignmentHistoryTaskAssignments(history) {
  const storedAssignments = Array.isArray(history?.taskAssignments)
    ? history.taskAssignments
      .map((item) => ({
        taskId: String(item?.taskId || "").trim(),
        taskName: String(item?.taskName || item?.title || "").trim(),
        employeeUid: String(item?.employeeUid || item?.assignedToUid || "").trim(),
        employeeName: String(item?.employeeName || item?.assignedToName || "").trim()
      }))
      .filter((item) => item.taskName)
    : [];

  if (storedAssignments.length) return storedAssignments;

  const workOrderId = String(history?.workOrderId || "").trim();
  const historyTaskIds = new Set(
    Array.isArray(history?.taskIds)
      ? history.taskIds.map((id) => String(id || "").trim()).filter(Boolean)
      : []
  );

  return (state.tasks || [])
    .filter((task) => (
      (workOrderId && String(task?.workOrderId || "") === workOrderId)
      || historyTaskIds.has(String(task?.id || ""))
    ))
    .map((task) => ({
      taskId: String(task?.id || "").trim(),
      taskName: String(task?.title || "").trim(),
      employeeUid: String(task?.assignedToUid || "").trim(),
      employeeName: String(task?.assignedToName || "").trim()
    }))
    .filter((item) => item.taskName);
}

function getAssignmentHistoryTaskText(history) {
  const assignments = getAssignmentHistoryTaskAssignments(history);

  if (assignments.length) {
    const groupsByEmployee = new Map();

    assignments.forEach((item) => {
      const employeeKey = item.employeeUid || item.employeeName || "__unknown__";
      const current = groupsByEmployee.get(employeeKey) || {
        employeeName: item.employeeName || "Nhân viên",
        taskNames: []
      };

      if (!current.taskNames.includes(item.taskName)) current.taskNames.push(item.taskName);
      groupsByEmployee.set(employeeKey, current);
    });

    const groups = Array.from(groupsByEmployee.values());
    if (groups.length === 1) return groups[0].taskNames.join(", ");

    return groups
      .map((group) => `${group.taskNames.join(", ")} (${group.employeeName})`)
      .join("; ");
  }

  const storedTaskNames = Array.isArray(history?.taskNames)
    ? Array.from(new Set(history.taskNames.map((name) => String(name || "").trim()).filter(Boolean)))
    : [];

  return storedTaskNames.length ? storedTaskNames.join(", ") : "--";
}

function formatWorkSupervisionElapsedSeconds(value) {
  const totalSeconds = Math.max(0, Math.floor(Number(value || 0)));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [];
  if (hours) parts.push(`${hours} giờ`);
  if (minutes) parts.push(`${minutes} phút`);
  if (seconds || !parts.length) parts.push(`${seconds} giây`);
  return parts.join(" ");
}

function renderWorkAssignmentHistory(historyItems = []) {
  if (!historyItems.length) return "";

  const canDeleteHistory = isAdminProfile() && !isWorkOrderDeletionLocked();
  const isHistoryExpanded = Boolean(state.workAssignmentHistoryExpanded);
  // Ở mọi chế độ xem, Lịch sử giao việc mặc định chỉ hiện hai dòng mới nhất.
  // Admin dùng nút riêng ngay dưới danh sách để mở toàn bộ hoặc thu gọn lại.
  const rows = historyItems.map((history, historyIndex) => {
    const workOrderCreatedDate = getAssignmentHistoryWorkOrderCreatedDate(history);
    const assignedDate = getAssignmentHistoryAssignedDate(history);
    const createdDateText = workOrderCreatedDate
      ? formatDateOnly(toLocalDateInputValue(workOrderCreatedDate))
      : "--/--/----";
    const createdTimeText = formatTimeWithSeconds(workOrderCreatedDate) || "--:--:--";
    const assignedTimeText = formatTimeWithSeconds(assignedDate) || "--:--:--";
    const employeeNames = Array.isArray(history.assignedEmployeeNames)
      ? history.assignedEmployeeNames.filter(Boolean)
      : [];
    const employeeText = employeeNames.length > 1
      ? `cho các nhân viên: ${employeeNames.join(", ")}`
      : `cho nhân viên: ${employeeNames[0] || "--"}`;
    const taskText = getAssignmentHistoryTaskText(history);
    const historyType = String(history?.historyType || "");
    const isCountdownStarted = historyType === "work_supervision_countdown_started";
    const isCountdownEnded = historyType === "work_supervision_countdown_ended";
    const historySource = String(history?.source || "");
    const historyWorkOrderId = String(history?.workOrderId || "");
    const isHotelOvertimeLunch = history?.autoCreatedByHotelOvertime === true
      || historySource === "hotel_overtime_auto_lunch"
      || historyWorkOrderId.startsWith("hotelOvertimeLunch_");
    const isShipOvertimeLunch = history?.autoCreatedByShipOvertime === true
      || historySource === "ship_overtime_auto_lunch"
      || historyWorkOrderId.startsWith("shipOvertimeLunch_");
    const isAutomaticSupervisionLunch = !isHotelOvertimeLunch && !isShipOvertimeLunch && (
      history?.autoCreatedByWorkSupervision === true
      || historyType === "automatic_lunch_break"
      || historySource === "work_supervision_auto_lunch"
      || historyWorkOrderId.startsWith("supervisionLunch_")
    );
    const isAutomaticLunch = isAutomaticSupervisionLunch || isHotelOvertimeLunch || isShipOvertimeLunch;
    const isGreenSupervisionHistory = isAutomaticLunch || isCountdownStarted || isCountdownEnded;
    const supervisionEmployeeName = String(
      history?.workSupervisionEmployeeName
      || history?.assignedEmployeeNames?.[0]
      || "Nhân viên"
    ).trim() || "Nhân viên";
    const countdownMinutes = Math.max(1, Number(history?.countdownMinutes || 0));
    const elapsedText = formatWorkSupervisionElapsedSeconds(history?.elapsedSeconds);

    let lineText;
    let historyBadgeText;
    if (isCountdownStarted) {
      lineText = `Giám sát công việc - ${createdDateText} - ${assignedTimeText} - bắt đầu đếm ngược ${countdownMinutes} phút cho nhân viên: ${supervisionEmployeeName}`;
      historyBadgeText = "Bắt đầu giám sát";
    } else if (isCountdownEnded) {
      lineText = `Giám sát công việc - ${createdDateText} - ${assignedTimeText} - kết thúc đếm ngược cho nhân viên: ${supervisionEmployeeName} - đã đếm ngược ${elapsedText}`;
      historyBadgeText = "Kết thúc giám sát";
    } else if (isAutomaticSupervisionLunch) {
      lineText = `${history.workOrderName || "Phiếu nghỉ trưa tự động"} - ${createdDateText} - ${createdTimeText} - Giám sát công việc đã tạo Phiếu nghỉ trưa tự động lúc: ${assignedTimeText} ${employeeText}`;
      historyBadgeText = "Nghỉ trưa tự động";
    } else if (isHotelOvertimeLunch) {
      lineText = `${history.workOrderName || "Phiếu nghỉ trưa tự động"} - ${createdDateText} - ${createdTimeText} - Hệ thống đã tạo Phiếu nghỉ trưa do Hotel quá giờ lúc: ${assignedTimeText} ${employeeText}`;
      historyBadgeText = "Nghỉ bù Hotel";
    } else if (isShipOvertimeLunch) {
      lineText = `${history.workOrderName || "Phiếu nghỉ trưa tự động"} - ${createdDateText} - ${createdTimeText} - Hệ thống đã tạo Phiếu nghỉ trưa do Ship quá giờ lúc: ${assignedTimeText} ${employeeText}`;
      historyBadgeText = "Nghỉ bù Ship";
    } else {
      lineText = `${history.workOrderName || "Phiếu công việc"} - ${createdDateText} - ${createdTimeText} - đã giao việc: ${taskText} lúc: ${assignedTimeText} ${employeeText}`;
      historyBadgeText = "Lịch sử giao việc";
    }
    const deleteButton = canDeleteHistory
      ? `<button class="work-assignment-history-delete-btn" data-action="delete-assignment-history" data-assignment-history-id="${escapeHtml(history.id || "")}" type="button" aria-label="Xóa dòng Lịch sử giao việc này" title="Xóa dòng Lịch sử giao việc này">🗑 Xóa</button>`
      : "";

    return `
      <article class="work-assignment-history-row${isGreenSupervisionHistory ? " is-work-supervision-history" : ""}${historyIndex >= 2 && !isHistoryExpanded ? " is-compact-hidden" : ""}" data-assignment-history-id="${escapeHtml(history.id || "")}">
        <div class="work-assignment-history-row-content">
          <span class="work-assignment-history-badge">${escapeHtml(historyBadgeText)}</span>
          <strong>${escapeHtml(lineText)}</strong>
        </div>
        ${deleteButton}
      </article>
    `;
  }).join("");

  const deleteAllButton = canDeleteHistory
    ? `<button class="work-assignment-history-delete-all-btn" data-action="delete-all-assignment-history" type="button">🗑 Xóa hết lịch sử</button>`
    : "";
  const expandButton = historyItems.length > 2
    ? `<button class="work-assignment-history-expand-btn" data-action="toggle-assignment-history-expanded" type="button" aria-expanded="${isHistoryExpanded ? "true" : "false"}">${isHistoryExpanded ? "Thu gọn còn 2 dòng mới nhất" : `Xem toàn bộ ${historyItems.length} dòng lịch sử công việc`}</button>`
    : "";

  return `
    <section class="work-assignment-history-section" aria-label="Lịch sử giao việc">
      <div class="work-assignment-history-title">
        <strong>Lịch sử giao việc</strong>
        <div class="work-assignment-history-title-actions">
          <span>${historyItems.length} dòng lịch sử</span>
          ${deleteAllButton}
        </div>
      </div>
      <div class="work-assignment-history-list">${rows}</div>
      ${expandButton ? `<div class="work-assignment-history-expand-wrap">${expandButton}</div>` : ""}
    </section>
  `;
}

function renderAdminTasks() {
  const computed = state.tasks.map((task) => ({
    ...task,
    displayStatus: getDisplayStatus(task)
  }));

  renderAdminEmployeeStatusSummary(computed);
  updateAdminMobileFilterUI();

  const baseFiltered = getAdminBaseFilteredTasks(computed);

  const stats = {
    draft: baseFiltered.filter((task) => task.displayStatus === "draft").length,
    doing: baseFiltered.filter((task) => (
      task.displayStatus === "doing" ||
      task.displayStatus === "lunch_break" ||
      task.displayStatus === "near_due" ||
      task.displayStatus === "redo"
    )).length,
    hotel: baseFiltered.filter((task) => isActiveHotelTaskForEmployeeSummary(task)).length,
    completed: baseFiltered.filter((task) => task.displayStatus === "completed").length
  };

  const displayCount = (count) => state.adminTaskDataReady
    && (state.adminTaskServerReady || state.adminDateFilter.mode === "today") ? count : "…";
  if (els.statDraft) els.statDraft.textContent = displayCount(stats.draft);
  if (els.statDoing) els.statDoing.textContent = displayCount(stats.doing);
  if (els.statHotel) els.statHotel.textContent = displayCount(stats.hotel);
  if (els.statCompleted) els.statCompleted.textContent = displayCount(stats.completed);

  let filtered = baseFiltered;

  if (state.adminStatusFilter !== "all") {
    filtered = filtered.filter((task) => taskMatchesStatusFilter(task, state.adminStatusFilter));
  }

  updateCompletedTypeFilterVisibility("admin");

  if (state.adminStatusFilter === "completed" && state.adminCompletedTypeFilter !== "all") {
    filtered = filtered.filter((task) => getCompletedTaskGroup(task) === state.adminCompletedTypeFilter);
  }

  renderCompletedTypeReport(filtered);
  refreshDateFilterVisibility("admin");

  const searchQuery = String(state.adminWorkOrderSearch || "").trim();

  if (searchQuery) {
    // Tìm kiếm tên Phiếu công việc bắt buộc theo bộ lọc thời gian,
    // trạng thái và nhóm công việc đã hoàn thành hiện tại.
    const searchedGroups = getAdminSearchedTicketGroups(computed);
    const searchedHistory = getFilteredWorkAssignmentHistory(searchQuery);
    const searchedInvalidHistory = getFilteredInvalidTaskHistory(searchQuery);
    const resultCount = searchedGroups.length + searchedHistory.length + searchedInvalidHistory.length;
    renderAdminWorkOrderSearchSummary(resultCount);
    els.adminCompletedTypeReport?.classList.add("hidden");

    if (!resultCount) {
      updateAdminMobileResultSummary(0);
      els.adminTaskList.innerHTML = !state.adminTaskServerReady
        ? "Đang đồng bộ công việc từ Firebase..."
        : `Không tìm thấy Phiếu công việc hoặc Lịch sử giao việc có tên gần giống “${escapeHtml(searchQuery)}” theo ${escapeHtml(getAdminWorkOrderSearchScopeLabel())}.`;
      els.adminTaskList.classList.add("empty");
      return;
    }

    updateAdminMobileResultSummary(resultCount);
    els.adminTaskList.classList.remove("empty");
    els.adminTaskList.innerHTML = [
      renderWorkAssignmentHistory(searchedHistory),
      renderInvalidTaskHistory(searchedInvalidHistory),
      searchedGroups.map((group) => renderTicketGroup(group)).join("")
    ].join("");

    updateCountdowns();
    refreshPhotoReportPageIfOpen();
    return;
  }

  renderAdminWorkOrderSearchSummary(0);

  // Chỉ chèn thêm phiếu nháp trống (0 công việc) khi không có bộ lọc nào khác đang áp dụng,
  // vì các phiếu này chưa có nhân viên/ngày để so khớp với bộ lọc.
  const showEmptyDrafts =
    (state.adminStatusFilter === "all" || state.adminStatusFilter === "draft") &&
    state.adminEmployeeFilter === "all" &&
    state.adminDateFilter.mode === "all";

  const groups = withEmptyDraftGroups(groupTasksByWorkOrder(filtered), showEmptyDrafts);
  const assignmentHistory = getFilteredWorkAssignmentHistory();
  const invalidTaskHistory = getFilteredInvalidTaskHistory();
  const totalVisibleItems = groups.length + assignmentHistory.length + invalidTaskHistory.length;

  if (!totalVisibleItems) {
    updateAdminMobileResultSummary(0);
    els.adminTaskList.innerHTML = !state.adminTaskServerReady
      ? "Đang đồng bộ công việc từ Firebase..."
      : state.adminStatusFilter === "assignment_history"
        ? "Không có Lịch sử giao việc phù hợp bộ lọc."
        : "Không có công việc phù hợp bộ lọc.";
    els.adminTaskList.classList.add("empty");
    return;
  }

  updateAdminMobileResultSummary(totalVisibleItems);
  els.adminTaskList.classList.remove("empty");

  els.adminTaskList.innerHTML = [
    renderWorkAssignmentHistory(assignmentHistory),
    renderInvalidTaskHistory(invalidTaskHistory),
    groups.map((group) => renderTicketGroup(group)).join("")
  ].join("");

  updateCountdowns();
  refreshPhotoReportPageIfOpen();
}

function getWorkOrderMeta(workOrderId) {
  if (!workOrderId || workOrderId === "legacy") return null;
  return state.workOrderById.get(workOrderId) || null;
}

function getWorkOrderTotalTaskCount(workOrderId, tasksInGroup) {
  const workOrder = getWorkOrderMeta(workOrderId);
  const countFromWorkOrder = Number(workOrder?.taskCount || 0);

  if (countFromWorkOrder > 0) return countFromWorkOrder;

  const countFromTask = Math.max(
    0,
    ...tasksInGroup.map((task) => Number(task.workOrderTaskCount || 0))
  );

  return countFromTask > 0 ? countFromTask : tasksInGroup.length;
}

// Gom các công việc thuộc cùng 1 phiếu (workOrder) lại với nhau.
function groupTasksByWorkOrder(tasks) {
  const groups = [];
  const groupByKey = new Map();

  tasks.forEach((task) => {
    const key = task.workOrderId || "legacy";
    const workOrder = getWorkOrderMeta(key);

    if (!groupByKey.has(key)) {
      const group = {
        key,
        name: workOrder?.name || task.workOrderName || "Công việc lẻ (giao trước khi có Phiếu)",
        tasks: [],
        totalTaskCount: Number(workOrder?.taskCount || task.workOrderTaskCount || 0),
        createdAtMs: timestampToDate(workOrder?.createdAt)?.getTime() || timestampToDate(task.createdAt)?.getTime() || 0
      };
      groupByKey.set(key, group);
      groups.push(group);
    }

    const group = groupByKey.get(key);
    group.tasks.push(task);
    group.totalTaskCount = getWorkOrderTotalTaskCount(key, group.tasks);
  });

  groups.forEach((group) => {
    group.tasks.sort((a, b) => Number(a.rowIndex ?? 0) - Number(b.rowIndex ?? 0));
  });

  return groups;
}

// Thêm các phiếu nháp CHƯA có công việc nào (0 dòng) vào danh sách hiển thị — nếu chỉ dựa
// vào tasks thì những phiếu này sẽ không xuất hiện ở đâu cả (vì chưa có task nào tham chiếu tới).
function sortTicketGroupsForDisplay(groups) {
  return groups.sort((a, b) => {
    // Khi Admin xem "Tất cả trạng thái", sắp xếp Phiếu công việc theo đúng
    // thứ tự xử lý ưu tiên. Việc sắp xếp này được thực hiện sau khi đã áp dụng
    // bộ lọc ngày và nhân viên, nên vẫn giữ nguyên khi Admin chọn từng nhân viên:
    // Chưa giao việc → Chờ Admin xác nhận → Quá hạn → Chờ chọn người
    // → Đang làm → Gần hết giờ → Yêu cầu làm lại → Hoàn thành.
    //
    // Một Phiếu có nhiều công việc ở các trạng thái khác nhau sẽ nhận mức ưu tiên
    // cao nhất trong số các công việc còn hiển thị của Phiếu đó. Ví dụ Phiếu có
    // một công việc Đang làm và một công việc Hoàn thành vẫn nằm trong nhóm Đang làm.
    const statusPriorityDifference = (
      getAdminSearchGroupStatusPriority(a) - getAdminSearchGroupStatusPriority(b)
    );

    if (statusPriorityDifference !== 0) return statusPriorityDifference;

    // Các Phiếu cùng mức ưu tiên tiếp tục hiển thị Phiếu tạo gần đây trước.
    return (
      Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0)
      || String(a.name || "").localeCompare(String(b.name || ""), "vi")
    );
  });
}

function withEmptyDraftGroups(groups, showEmptyDrafts) {
  if (!showEmptyDrafts) return sortTicketGroupsForDisplay(groups);

  const coveredWorkOrderIds = new Set(state.tasks.map((task) => task.workOrderId).filter(Boolean));

  const emptyDraftGroups = state.workOrders
    .filter((wo) => wo.status === "draft" && !coveredWorkOrderIds.has(wo.id))
    .map((wo) => ({
      key: wo.id,
      name: wo.name,
      tasks: [],
      totalTaskCount: Number(wo.taskCount || 0),
      createdAtMs: timestampToDate(wo.createdAt)?.getTime() || 0
    }));

  return sortTicketGroupsForDisplay([...groups, ...emptyDraftGroups]);
}

function renderTicketGroup(group, mode = "admin") {
  const isDraft = !group.tasks.length || group.tasks.every((task) => task.status === "draft");
  const hasSubmittedTask = mode === "admin" && group.tasks.some((task) => task.status === "submitted");
  const workOrder = getWorkOrderMeta(group.key);
  const isScheduledGroupPending = Boolean(
    workOrder?.scheduledWorkOrder === true
    && workOrder?.status === "draft"
    && workOrder?.scheduledGroupAssignmentPending === true
  );
  const scheduledAssignmentDeadlineMs = timestampToDate(workOrder?.scheduledAssignmentDeadlineAt)?.getTime() || 0;
  const scheduledWaitingForAvailableEmployee = Boolean(
    workOrder?.scheduledAssignmentWaitingForAvailableEmployee === true
    || !scheduledAssignmentDeadlineMs
    || !state.employees.some((employee) => isEmployeeEligibleForScheduledCountdown(employee, workOrder))
  );
  const scheduledAssignmentCountdownMinutes = normalizeScheduledCountdownMinutes(
    workOrder?.scheduledAssignmentCountdownMinutes
  );
  // Admin có thể thấy toàn bộ task trong phiếu, nhưng Nhân viên chỉ đọc được task của chính mình.
  // Vì vậy tiêu đề phiếu phải dùng tổng số công việc lưu ở workOrders.taskCount, không dùng số task đang hiển thị.
  const taskCount = Number(group.totalTaskCount || group.tasks.length || 0);
  const createdTimeText = formatTimeWithSeconds(group.createdAtMs);
  const ticketTitle = `${group.name}${createdTimeText ? ` • ${createdTimeText}` : ""} - ${taskCount} công việc`;
  const ticketTitleHtml = isScheduledGroupPending && workOrder?.scheduleId && mode === "admin"
    ? `<button class="scheduled-ticket-source-link" data-action="open-scheduled-source" data-work-order-id="${escapeHtml(group.key)}" type="button" title="Xem lịch đã tạo ra Phiếu này">${escapeHtml(ticketTitle)}</button>`
    : escapeHtml(ticketTitle);
  const actionButtons = [];

  if (mode === "admin" && isDraft) {
    if (isScheduledGroupPending && group.tasks.length) {
      const cachedSchedule = state.scheduledWorkOrders.find((item) => item.id === workOrder?.scheduleId);
      const scheduleOriginallyEditable = workOrder?.scheduledEditDeletePolicy !== "locked"
        && cachedSchedule?.editDeletePolicy !== "locked";
      if (isAdminProfile() && (scheduleOriginallyEditable || canOverrideLockedScheduledWorkOrder())) {
        actionButtons.push(`<button class="btn ghost small" data-action="edit-scheduled-draft" data-work-order-id="${escapeHtml(group.key)}" type="button">✏️ Chỉnh sửa</button>`);
        if (workOrder?.scheduleId) {
          actionButtons.push(`<button class="btn ghost small" data-action="reschedule-scheduled-draft" data-work-order-id="${escapeHtml(group.key)}" type="button">🗓 Dời lịch</button>`);
          if (scheduleOriginallyEditable) {
            actionButtons.push(`<button class="btn secondary small" data-action="open-scheduled-arrival-choice" data-work-order-id="${escapeHtml(group.key)}" type="button" aria-haspopup="dialog" aria-controls="scheduledArrivalModal">📦 Đã mang đến</button>`);
          }
        }
      }
      actionButtons.push(`<button class="btn schedule-work-order-btn small" data-action="open-scheduled-group-assignment" data-work-order-id="${escapeHtml(group.key)}" type="button">👤 Giao cho nhóm</button>`);
    } else if (hasPermission("editWorkOrder")) {
      actionButtons.push(`<button class="btn ghost small" data-action="edit-work-order" data-work-order-id="${escapeHtml(group.key)}" type="button">✏️ Sửa phiếu</button>`);
    }

    if (!isScheduledGroupPending && group.tasks.length && hasPermission("dispatchWorkOrder")) {
      actionButtons.push(`<button class="btn secondary small" data-action="dispatch-work-order" data-work-order-id="${escapeHtml(group.key)}" type="button">🚀 Giao việc</button>`);
    }
  }

  if (mode === "admin" && hasPermission("deleteWorkOrder") && !isWorkOrderDeletionLocked()) {
    actionButtons.push(`<button class="btn danger small" data-action="delete-work-order" data-work-order-id="${escapeHtml(group.key)}" type="button">🗑 Xoá phiếu</button>`);
  }

  const headerActions = actionButtons.length ? `<div class="ticket-actions">${actionButtons.join("")}</div>` : "";

  const ticketClasses = [
    "ticket-group",
    isDraft ? "is-draft-ticket" : "",
    isScheduledGroupPending ? "is-scheduled-group-ticket" : "",
    hasSubmittedTask ? "is-awaiting-admin-confirmation" : ""
  ].filter(Boolean).join(" ");

  return `
    <section class="${ticketClasses}" data-work-order-id="${escapeHtml(group.key)}">
      <div class="ticket-group-toolbar">
        <div class="ticket-group-header">
          <div>
            <span class="ticket-badge ${isDraft ? "is-draft-badge" : ""}">${isDraft ? "Chưa giao việc" : "Phiếu công việc"}</span>
            <h4 title="${escapeHtml(ticketTitle)}">${ticketTitleHtml}</h4>
            ${hasSubmittedTask ? '<span class="admin-confirm-attention-badge">Chờ xác nhận hoàn thành</span>' : ""}
            ${isScheduledGroupPending ? `
              <div class="scheduled-group-ticket-status">
                <span>🗓 Nhóm: ${escapeHtml(workOrder?.scheduledEmployeeGroupName || "Nhân viên")}</span>
                ${scheduledWaitingForAvailableEmployee ? `
                  <span class="scheduled-group-countdown is-waiting-availability">Đang chờ nhân viên trống trong nhóm</span>
                ` : `
                  <span class="scheduled-group-countdown" data-scheduled-assignment-deadline-ms="${scheduledAssignmentDeadlineMs}" data-scheduled-assignment-countdown-minutes="${scheduledAssignmentCountdownMinutes}" data-scheduled-assignment-countdown>
                    ${scheduledAssignmentDeadlineMs > Date.now() ? `Còn ${formatCountdown(scheduledAssignmentDeadlineMs - Date.now())}` : `Đã hết ${scheduledAssignmentCountdownMinutes} phút - chờ giao việc`}
                  </span>
                `}
              </div>
            ` : ""}
          </div>
        </div>
        ${headerActions}
      </div>
      <div class="ticket-tasks">
        ${group.tasks.map((task) => renderTaskCard(task, mode)).join("")}
      </div>
    </section>
  `;
}


function getEmployeeUnassignedDateScope(filter = state.employeeDateFilter) {
  const safeFilter = filter || { mode: "all", single: "", from: "", to: "" };

  if (safeFilter.mode === "today") {
    const date = todayInputValue();
    return { from: date, to: date };
  }

  if (safeFilter.mode === "yesterday") {
    const date = yesterdayInputValue();
    return { from: date, to: date };
  }

  if (safeFilter.mode === "current_month" || safeFilter.mode === "previous_month") {
    const range = getMonthDateRange(safeFilter.mode === "current_month" ? 0 : -1);
    return { from: range.from, to: range.to };
  }

  if (safeFilter.mode === "single") {
    const date = String(safeFilter.single || "").trim();
    return date ? { from: date, to: date } : { from: "", to: "" };
  }

  if (safeFilter.mode === "range") {
    return {
      from: String(safeFilter.from || "").trim(),
      to: String(safeFilter.to || "").trim()
    };
  }

  return { from: "", to: "" };
}

function getEmployeeUnassignedDateScopeKey(scope = getEmployeeUnassignedDateScope()) {
  return `${scope.from || "*"}|${scope.to || "*"}`;
}

function updateEmployeeUnassignedTaskCountDisplay(value, options = {}) {
  const text = String(value);

  if (els.employeeUnassignedWorkOrderCount) {
    els.employeeUnassignedWorkOrderCount.textContent = text;
  }

  if (els.employeeUnassignedWorkOrderCard) {
    const ariaLabel = options.loading
      ? "Đang tải số lượng công việc chưa giao theo bộ lọc ngày"
      : `Hiện còn ${text} công việc chưa được giao trong thời gian đang chọn`;
    els.employeeUnassignedWorkOrderCard.setAttribute("aria-label", ariaLabel);
  }

  // Dòng hướng dẫn ngay dưới trạng thái làm việc phụ thuộc trực tiếp vào
  // số "Chưa giao việc" của phạm vi ngày đang chọn. Cập nhật lại ngay khi
  // số đếm thay đổi để nhân viên không phải tải lại trang.
  renderEmployeeEmploymentStatusBanner();
}

async function refreshEmployeeUnassignedTaskCount() {
  if (!state.user?.uid || state.profile?.role !== "employee") return;

  const scope = getEmployeeUnassignedDateScope();
  const cacheKey = getEmployeeUnassignedDateScopeKey(scope);
  const cachedCount = state.employeeUnassignedTaskCountCache.get(cacheKey);

  if (Number.isFinite(cachedCount)) {
    updateEmployeeUnassignedTaskCountDisplay(cachedCount);
    return;
  }

  if (state.employeeUnassignedTaskCountPendingKey === cacheKey) return;

  const requestSerial = ++state.employeeUnassignedTaskCountRequestSerial;
  state.employeeUnassignedTaskCountPendingKey = cacheKey;
  updateEmployeeUnassignedTaskCountDisplay("…", { loading: true });

  try {
    const result = await getEmployeeUnassignedTaskCountCallable({ dateScope: scope });
    const count = Math.max(0, Number(result?.data?.count || 0));
    state.employeeUnassignedTaskCountCache.set(cacheKey, count);
    state.employeeUnassignedTaskCountWarningShown = false;

    const currentKey = getEmployeeUnassignedDateScopeKey();
    if (requestSerial === state.employeeUnassignedTaskCountRequestSerial && currentKey === cacheKey) {
      updateEmployeeUnassignedTaskCountDisplay(count);
    }
  } catch (error) {
    console.error("EMPLOYEE UNASSIGNED TASK COUNT ERROR:", error);

    const currentKey = getEmployeeUnassignedDateScopeKey();
    if (requestSerial === state.employeeUnassignedTaskCountRequestSerial && currentKey === cacheKey) {
      updateEmployeeUnassignedTaskCountDisplay("--");
    }

    if (!state.employeeUnassignedTaskCountWarningShown) {
      state.employeeUnassignedTaskCountWarningShown = true;
      toast("Chưa đồng bộ được số Chưa giao việc theo bộ lọc ngày. Hệ thống sẽ thử lại khi dữ liệu thay đổi.", "error");
    }
  } finally {
    if (state.employeeUnassignedTaskCountPendingKey === cacheKey) {
      state.employeeUnassignedTaskCountPendingKey = "";
    }
  }
}

function renderEmployeeUnassignedWorkOrderSummary() {
  const scope = getEmployeeUnassignedDateScope();
  const cacheKey = getEmployeeUnassignedDateScopeKey(scope);
  const cachedCount = state.employeeUnassignedTaskCountCache.get(cacheKey);

  if (Number.isFinite(cachedCount)) {
    updateEmployeeUnassignedTaskCountDisplay(cachedCount);
  } else {
    updateEmployeeUnassignedTaskCountDisplay("…", { loading: true });
  }

  void refreshEmployeeUnassignedTaskCount();
}

function renderEmployeeTasks() {
  renderEmployeeUnassignedWorkOrderSummary();

  let filtered = state.tasks
    .filter((task) => isTaskInDateFilter(task, state.employeeDateFilter))
    .map((task) => ({
      ...task,
      displayStatus: getDisplayStatus(task)
    }));

  updateEmployeeMobileFilterUI();

  if (state.employeeStatusFilter !== "all") {
    filtered = filtered.filter((task) => taskMatchesStatusFilter(task, state.employeeStatusFilter));
  }

  updateCompletedTypeFilterVisibility("employee");

  if (state.employeeStatusFilter === "completed" && state.employeeCompletedTypeFilter !== "all") {
    filtered = filtered.filter((task) => getCompletedTaskGroup(task) === state.employeeCompletedTypeFilter);
  }

  renderCompletedTypeReport(filtered, "employee");
  refreshDateFilterVisibility("employee");

  const searchQuery = String(state.employeeWorkOrderSearch || "").trim();
  if (searchQuery) {
    const groups = getEmployeeWorkOrderSearchResults(searchQuery);
    renderEmployeeWorkOrderSearchSummary(groups.length);
    updateEmployeeMobileResultSummary(groups.length);
    els.employeeCompletedTypeReport?.classList.add("hidden");
    if (!groups.length) {
      els.employeeTaskList.innerHTML = `Không tìm thấy Phiếu công việc có tên gần giống “${escapeHtml(searchQuery)}” theo bộ lọc hiện tại.`;
      els.employeeTaskList.classList.add("empty");
      return;
    }
    els.employeeTaskList.classList.remove("empty");
    els.employeeTaskList.innerHTML = groups.map((group) => renderTicketGroup(group, "employee")).join("");
    updateCountdowns();
    refreshPhotoReportPageIfOpen();
    return;
  }

  renderEmployeeWorkOrderSearchSummary(0);

  if (!filtered.length) {
    updateEmployeeMobileResultSummary(0);
    els.employeeTaskList.innerHTML = "Không có công việc phù hợp bộ lọc.";
    els.employeeTaskList.classList.add("empty");
    return;
  }

  els.employeeTaskList.classList.remove("empty");

  const employeeGroups = sortTicketGroupsForDisplay(groupTasksByWorkOrder(filtered));
  updateEmployeeMobileResultSummary(employeeGroups.length);

  // Tài khoản Nhân viên cũng dùng cùng thứ tự ưu tiên như Admin/Giám sát.
  // Đặc biệt khi chọn "Tất cả trạng thái", Phiếu quá hạn luôn nằm trên
  // Phiếu đang làm, nhưng vẫn ở dưới Phiếu chưa giao việc/chờ xác nhận.
  els.employeeTaskList.innerHTML = employeeGroups
    .map((group) => renderTicketGroup(group, "employee"))
    .join("");

  updateCountdowns();
  refreshPhotoReportPageIfOpen();
}

function canAdminReassignTask(task, mode, displayStatus = null) {
  if (mode !== "admin" || !hasPermission("reassignTasks")) return false;
  if (!task?.id) return false;
  // Phiếu sinh từ Lên lịch được giao cố định cho đúng nhân viên mà Admin đã
  // chọn trong nhóm. Sau khi giao, chỉ hiển thị tên và không cho đổi/cho nghỉ.
  if (task.scheduledWorkOrder === true) return false;
  if (isScheduledGroupLockedLunchTask(task)) return false;

  const visibleStatus = displayStatus || getDisplayStatus(task);

  return (
    ["waiting_assignee", "doing", "lunch_break", "hotel", "near_due", "queued", "overdue", "redo"].includes(visibleStatus)
    && ["waiting_assignee", "doing", "lunch_break", "hotel", "redo", "overdue"].includes(task.status)
  );
}

function getEmployeeDisplayNameByUid(uid, fallbackName = "") {
  if (!uid) return fallbackName || "Chờ chọn người";
  const employee = state.employees.find((item) => item.uid === uid);
  return fallbackName || employee?.name || employee?.email || "--";
}

// Phiếu Nghỉ trưa được Giám sát công việc tự tạo luôn gắn với đúng một nhân viên
// ngay từ lúc tạo. Không hiển thị lại ô “Nhân viên” trong thẻ công việc để tránh
// trường hợp sau khi task từng được đưa về “Chờ chọn người” giao diện hiển thị
// thông tin gây hiểu nhầm, trong khi tên nhân viên đã có ngay trên tên Phiếu.
function isAutoWorkSupervisionLunchTask(task) {
  if (!task || !isLunchBreakTask(task)) return false;

  return task.autoCreatedByWorkSupervision === true
    || Boolean(task.workSupervisionCycleId)
    || String(task.workOrderId || "").startsWith("supervisionLunch_")
    || String(task.id || "").startsWith("supervisionLunch_");
}

function isScheduledGroupLockedLunchTask(task) {
  if (!task || !isLunchBreakTask(task)) return false;

  return task.autoCreatedByScheduledGroupTimeout === true
    || task.preventEmployeeCompletion === true
    || Boolean(task.sourceScheduledWorkOrderId)
    || String(task.workOrderId || "").startsWith("scheduledGroupLunch_")
    || String(task.id || "").startsWith("scheduledGroupLunch_");
}

function isEmployeeCompletionLockedLunchTask(task) {
  return isAutoWorkSupervisionLunchTask(task) || isScheduledGroupLockedLunchTask(task);
}

function getDraftTasksForSupervisionLunchAssignment() {
  const draftWorkOrderIds = new Set(
    state.workOrders
      .filter((workOrder) => workOrder.status === "draft")
      .map((workOrder) => workOrder.id)
  );

  return state.tasks
    .filter((task) => task.status === "draft" && draftWorkOrderIds.has(task.workOrderId))
    .sort((left, right) => {
      const leftWorkOrder = getWorkOrderMeta(left.workOrderId);
      const rightWorkOrder = getWorkOrderMeta(right.workOrderId);
      const createdDifference = (timestampToDate(leftWorkOrder?.createdAt)?.getTime() || 0)
        - (timestampToDate(rightWorkOrder?.createdAt)?.getTime() || 0);
      return createdDifference || Number(left.rowIndex || 0) - Number(right.rowIndex || 0);
    });
}

function renderSupervisionLunchDraftTaskPicker(task, mode) {
  if (mode !== "admin" || !isAdminProfile()) return "";
  if (!isAutoWorkSupervisionLunchTask(task) || task.status !== "lunch_break") return "";

  const draftTasks = getDraftTasksForSupervisionLunchAssignment();
  const employeeName = getEmployeeDisplayNameByUid(task.assignedToUid, task.assignedToName);
  const rows = draftTasks.map((draftTask) => {
    const workOrder = getWorkOrderMeta(draftTask.workOrderId);
    const isReady = Boolean(
      String(draftTask.title || "").trim()
      && getTaskDateValue(draftTask)
      && Number(draftTask.deadlineMinutes || 0) > 0
    );
    return `
      <button
        class="supervision-lunch-draft-task-item"
        type="button"
        data-action="assign-draft-task-from-supervision-lunch"
        data-lunch-task-id="${escapeHtml(task.id)}"
        data-source-task-id="${escapeHtml(draftTask.id)}"
        ${isReady ? "" : "disabled"}
        title="${isReady ? `Giao ngay cho ${escapeHtml(employeeName)} và kết thúc nghỉ trưa` : "Công việc đang thiếu tên, ngày giao hoặc thời gian"}"
      >
        <span class="supervision-lunch-draft-task-copy">
          <strong>${escapeHtml(draftTask.title || "(Chưa đặt tên công việc)")}</strong>
          <small>Phiếu: ${escapeHtml(workOrder?.name || draftTask.workOrderName || "Phiếu chưa giao việc")}</small>
        </span>
        <span class="supervision-lunch-draft-task-meta">
          <small>${escapeHtml(formatDateOnly(getTaskDateValue(draftTask)))}</small>
          <strong>${formatMinutes(draftTask.deadlineMinutes)}</strong>
        </span>
        <span class="supervision-lunch-draft-task-assign">${isReady ? "Giao việc" : "Thiếu thông tin"}</span>
      </button>
    `;
  }).join("");

  return `
    <section class="supervision-lunch-draft-task-picker">
      <div class="supervision-lunch-draft-task-head">
        <div>
          <strong>Danh sách công việc</strong>
          <span>Chọn một công việc Chưa giao việc để giao ngay cho ${escapeHtml(employeeName)} và tự động kết thúc Phiếu nghỉ trưa này.</span>
        </div>
        <span class="supervision-lunch-draft-task-count">${draftTasks.length} công việc</span>
      </div>
      <div class="supervision-lunch-draft-task-list">
        ${rows || '<div class="supervision-lunch-draft-task-empty">Hiện không có công việc nào thuộc Phiếu Chưa giao việc.</div>'}
      </div>
    </section>
  `;
}

function getHotelPetCount(task) {
  const count = normalizeHotelPetCount(task?.hotelPetCount);
  return count || (isHotelTask(task) ? HOTEL_BASE_PET_COUNT : 0);
}

function getTaskHotelAllowedMinutes(task) {
  const storedMinutes = Number(task?.hotelAllowedMinutes || 0);
  if (Number.isFinite(storedMinutes) && storedMinutes > 0) return storedMinutes;

  const fromPetCount = calculateHotelAllowedMinutes(getHotelPetCount(task));
  return fromPetCount || Number(task?.deadlineMinutes || 0);
}

function getHotelRemainingSecondsForTask(task) {
  const dailyBudget = getHotelDailyBudget(getTaskDateValue(task));
  if (dailyBudget) return dailyBudget.remainingSeconds;

  const totalAllowedSeconds = Math.max(0, Math.round(getTaskHotelAllowedMinutes(task) * 60));
  const taskDate = getTaskDateValue(task);
  const consumedSeconds = state.tasks
    .filter((item) => isHotelTask(item) && item.status === "completed" && getTaskDateValue(item) === taskDate)
    .reduce((sum, item) => {
      const exactSeconds = Number(item.hotelActualSeconds || 0);
      return sum + (exactSeconds > 0 ? exactSeconds : Math.round(Number(item.actualMinutes || 0) * 60));
    }, 0);

  return Math.max(0, totalAllowedSeconds - consumedSeconds);
}

function renderHotelInfoBox(task) {
  if (!isHotelTask(task)) return "";

  const petCount = getHotelPetCount(task);
  const remainingSeconds = getHotelRemainingSecondsForTask(task);

  return `
    <div class="hotel-info-box">
      <strong>
        Thời gian quy định dọn dẹp chuồng, vệ sinh chung, rửa chén, nấu cơm cho mỗi bé là <span class="hotel-highlight">4 phút 30 giây</span>.
      </strong>
      <span>Số lượng bé Hotel: <strong>${petCount} bé</strong>.</span>
      <span>Thời gian còn lại làm Hotel: <strong class="hotel-highlight">${escapeHtml(formatHotelDuration(remainingSeconds / 60))}</strong>.</span>
    </div>
  `;
}

function renderAssignedEmployeeMetaBox(task, mode, displayStatus) {
  if (isAutoWorkSupervisionLunchTask(task)) return "";

  const employeeName = getEmployeeDisplayNameByUid(task.assignedToUid, task.assignedToName);

  if (!canAdminReassignTask(task, mode, displayStatus)) {
    return `
      <div class="meta-box">
        <span>Nhân viên</span>
        <strong>${escapeHtml(employeeName)}</strong>
      </div>
    `;
  }

  return `
    <div
      class="meta-box assignee-change-box"
      data-action="open-reassign-employee"
      data-task-id="${escapeHtml(task.id)}"
      role="button"
      tabindex="0"
      title="Bấm vào ô này để đổi nhân viên phụ trách"
    >
      <span>Nhân viên</span>
      <strong>${escapeHtml(employeeName)}</strong>
    </div>
  `;
}

function isUnfinishedAssignedTask(task) {
  return Boolean(task?.assignedToUid) && !["draft", "waiting_assignee", "completed"].includes(task.status);
}

function employeeHasUnfinishedTask(employeeUid, ignoredTaskId = "") {
  return state.tasks.some((task) => (
    task.id !== ignoredTaskId
    && task.assignedToUid === employeeUid
    && isUnfinishedAssignedTask(task)
  ));
}

// Nhân viên chỉ đang Nghỉ trưa vẫn được phép nhận việc mới; Phiếu Nghỉ trưa sẽ
// được tự động kết thúc ngay lúc giao. Các công việc chưa hoàn thành khác vẫn chặn.
function employeeHasUnfinishedNonLunchTask(employeeUid, ignoredTaskId = "") {
  return state.tasks.some((task) => (
    task.id !== ignoredTaskId
    && task.assignedToUid === employeeUid
    && isUnfinishedAssignedTask(task)
    && !(isLunchBreakTask(task) && task.status === "lunch_break")
  ));
}

function employeeHasBlockingTaskForScheduledAssignment(employeeUid, scheduledWorkOrderId = "") {
  return state.tasks.some((task) => {
    if (task.assignedToUid !== employeeUid || !isUnfinishedAssignedTask(task)) return false;
    return !(
      task.autoCreatedByScheduledGroupTimeout === true
      && String(task.sourceScheduledWorkOrderId || "") === String(scheduledWorkOrderId || "")
    );
  });
}

function getAvailableReplacementEmployees(task) {
  return state.employees.filter((employee) => (
    employee.uid
    && isEmployeeWorking(employee)
    && employee.uid !== task.assignedToUid
    && !employeeHasUnfinishedNonLunchTask(employee.uid, task.id)
  ));
}


function isDesktopViewport() {
  return window.matchMedia("(min-width: 769px)").matches;
}

function isTaskExpandedOnDesktop(task) {
  const override = state.desktopTaskDetailOverrides.get(task?.id);
  return typeof override === "boolean" ? override : false;
}

function readSavedDesktopTaskViewMode() {
  try {
    return localStorage.getItem("quanlynhansuDesktopTaskViewMode") === "detail"
      ? "detail"
      : "compact";
  } catch (error) {
    return "compact";
  }
}

function applyDesktopTaskViewMode(mode = state.desktopTaskViewMode) {
  state.desktopTaskViewMode = mode === "detail" ? "detail" : "compact";

  document.documentElement.classList.toggle(
    "desktop-task-detail-mode",
    state.desktopTaskViewMode === "detail"
  );

  els.desktopCompactViewBtn?.classList.toggle("is-active", state.desktopTaskViewMode === "compact");
  els.desktopDetailedViewBtn?.classList.toggle("is-active", state.desktopTaskViewMode === "detail");
  els.desktopCompactViewBtn?.setAttribute("aria-pressed", String(state.desktopTaskViewMode === "compact"));
  els.desktopDetailedViewBtn?.setAttribute("aria-pressed", String(state.desktopTaskViewMode === "detail"));

  try {
    localStorage.setItem("quanlynhansuDesktopTaskViewMode", state.desktopTaskViewMode);
  } catch (error) {
    // Trình duyệt có thể chặn localStorage ở chế độ riêng tư; giao diện vẫn hoạt động.
  }

  updateTaskDetailToggleLabels();
}

function updateTaskDetailToggleLabels() {
  const desktop = isDesktopViewport();
  document.querySelectorAll('[data-action="toggle-task-mobile-details"]').forEach((button) => {
    const card = button.closest("[data-task-card]");
    if (!card) return;

    const expanded = desktop
      ? (state.desktopTaskViewMode === "detail" || card.classList.contains("is-desktop-expanded"))
      : card.classList.contains("is-mobile-expanded");
    const label = button.querySelector("[data-mobile-toggle-label]");

    button.setAttribute("aria-expanded", String(expanded));
    if (label) label.textContent = expanded ? "Thu gọn" : "Chi tiết";
  });
}

function shouldExpandTaskOnMobileByDefault() {
  // Trên iPhone/iOS và Android, mọi Phiếu công việc luôn khởi tạo ở
  // chế độ thu gọn để tiết kiệm không gian hiển thị. Người dùng vẫn có
  // thể bấm “Chi tiết” để mở riêng Phiếu cần xem.
  return false;
}

function isTaskExpandedOnMobile(task, displayStatus = null) {
  const override = state.mobileTaskDetailOverrides.get(task?.id);

  if (typeof override === "boolean") return override;

  return shouldExpandTaskOnMobileByDefault(task, displayStatus);
}

function toggleTaskMobileDetails(button) {
  const card = button?.closest?.("[data-task-card]");
  if (!card) return;

  const taskId = button.dataset.taskId || card.dataset.taskId;
  const desktop = isDesktopViewport();
  const className = desktop ? "is-desktop-expanded" : "is-mobile-expanded";
  const nextExpanded = !card.classList.contains(className);

  card.classList.toggle(className, nextExpanded);

  if (taskId) {
    if (desktop) {
      state.desktopTaskDetailOverrides.set(taskId, nextExpanded);
    } else {
      state.mobileTaskDetailOverrides.set(taskId, nextExpanded);
    }
  }

  updateTaskDetailToggleLabels();
}

function renderDesktopTaskSummary(task, mode, employeeName, initialCountdownText) {
  const hideAssignee = isAutoWorkSupervisionLunchTask(task);
  const photoState = getTaskPhotoCompletionState(task);
  const photoText = photoState.required
    ? `${photoState.validCount}/${photoState.requiredCount} hợp lệ${photoState.invalidCount ? ` • ${photoState.invalidCount} không hợp lệ` : ""}`
    : `${photoState.totalCount} hình`;

  return `
    <div class="task-desktop-summary ${hideAssignee ? "is-auto-supervision-lunch" : ""}" aria-label="Tóm tắt công việc trên desktop">
      ${hideAssignee ? "" : `
      <div class="task-desktop-summary-item is-employee">
        <span>Nhân viên</span>
        <strong title="${escapeHtml(employeeName)}">${escapeHtml(employeeName)}</strong>
      </div>`}
      <div class="task-desktop-summary-item is-date">
        <span>Ngày giao</span>
        <strong title="${escapeHtml(formatDateOnly(getTaskDateValue(task)))}">${escapeHtml(formatDateOnly(getTaskDateValue(task)))}</strong>
      </div>
      <div class="task-desktop-summary-item is-countdown">
        <span>Đếm ngược</span>
        <strong data-countdown title="${escapeHtml(initialCountdownText)}">${initialCountdownText}</strong>
      </div>
      <div class="task-desktop-summary-item is-duration">
        <span>Quy định</span>
        <strong title="${escapeHtml(formatMinutes(task.deadlineMinutes))}">${formatMinutes(task.deadlineMinutes)}</strong>
      </div>
      <div class="task-desktop-summary-item is-photos">
        <span>Ảnh báo cáo</span>
        <strong title="${escapeHtml(photoText)}">${escapeHtml(photoText)}</strong>
      </div>
    </div>
  `;
}

function renderDesktopTaskQuickActions(task, mode) {
  const buttons = [];
  const workPhotoCount = getTaskWorkPhotos(task).length;
  const photoCount = getTaskPhotoCount(task);
  const canViewPhotos = photoCount > 0 && (mode === "admin" || mode === "employee");
  const canEditPhotoRequirement = canEditTaskPhotoRequirement(task, mode);

  // Ảnh CV là ảnh hướng dẫn/mẫu của công việc, vì vậy mọi tài khoản có thể
  // nhìn thấy công việc đều được mở xem ngay cả khi thẻ đang Thu gọn trên desktop.
  if (workPhotoCount > 0) {
    buttons.push(`
      <button class="btn ghost small task-desktop-work-photo-action" data-action="view-work-photos" data-task-id="${escapeHtml(task.id)}" type="button">
        Ảnh CV (${workPhotoCount})
      </button>
    `);
  }

  if (canViewPhotos) {
    buttons.push(`
      <button class="btn ghost small" data-action="view-task-photos" data-task-id="${escapeHtml(task.id)}" type="button">
        Ảnh (${photoCount})
      </button>
    `);
  }

  if (canEditPhotoRequirement) {
    buttons.push(`
      <button class="btn ghost small" data-action="edit-photo-requirement" data-task-id="${escapeHtml(task.id)}" type="button">
        Chỉnh ảnh
      </button>
    `);
  }

  if (!buttons.length) return "";
  return `<div class="task-desktop-quick-actions">${buttons.join("")}</div>`;
}

function renderTaskCard(task, mode) {
  const displayStatus = task.displayStatus || getDisplayStatus(task);
  const deadlineDate = timestampToDate(task.deadlineAt);
  const deadlineMs = deadlineDate?.getTime() || 0;
  const queueStartDate = timestampToDate(task.queueStartAt);
  const queueStartMs = queueStartDate?.getTime() || 0;
  const remainingPauseMs = Number(task.remainingMsAtPause || 0);
  const dispatchedText = task.status === "waiting_assignee" && !task.dispatchedAt
    ? "--"
    : formatDateTime(task.dispatchedAt || task.createdAt);

  const canEmployeeSubmit =
    mode === "employee" &&
    !isEmployeeCompletionLockedLunchTask(task) &&
    ["doing", "lunch_break", "hotel", "redo", "overdue"].includes(task.status) &&
    task.status !== "completed" &&
    task.status !== "submitted" &&
    displayStatus !== "queued";

  const canAdminReview =
    mode === "admin" &&
    hasPermission("reviewTasks") &&
    task.status === "submitted";

  const attentionClass = mode === "admin" && task.status === "submitted"
    ? "is-awaiting-admin-confirmation"
    : "";

  const mobileExpanded = isTaskExpandedOnMobile(task, displayStatus);
  const desktopExpanded = isTaskExpandedOnDesktop(task);
  const mobileExpandedClass = mobileExpanded ? "is-mobile-expanded" : "";
  const desktopExpandedClass = desktopExpanded ? "is-desktop-expanded" : "";
  const activeExpanded = isDesktopViewport()
    ? (state.desktopTaskViewMode === "detail" || desktopExpanded)
    : mobileExpanded;
  const mobileToggleText = activeExpanded ? "Thu gọn" : "Chi tiết";
  const mobileDetailsId = `task-mobile-details-${String(task.id || "task").replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  const employeeName = getEmployeeDisplayNameByUid(task.assignedToUid, task.assignedToName);
  const hideAutoSupervisionLunchAssignee = isAutoWorkSupervisionLunchTask(task);
  const initialCountdownText = getInitialCountdownText(task);
  const mobilePhotoState = getTaskPhotoCompletionState(task);
  const mobilePhotoCount = mobilePhotoState.totalCount;
  const canViewMobilePhotos = mobilePhotoCount > 0 && (mode === "admin" || mode === "employee");
  const mobilePhotoQuickAction = canViewMobilePhotos
    ? `
      <button
        class="task-mobile-photo-action ${mobilePhotoState.invalidCount > 0 ? "has-invalid-photos" : ""}"
        data-action="view-task-photos"
        data-task-id="${escapeHtml(task.id)}"
        type="button"
      >
        Xem hình (${mobilePhotoCount}${mobilePhotoState.invalidCount > 0 ? ` • ${mobilePhotoState.invalidCount} không hợp lệ` : ""})
      </button>
    `
    : "";

  const mobileWorkPhotoCount = getTaskWorkPhotos(task).length;
  const mobileWorkPhotoQuickAction = mobileWorkPhotoCount > 0
    ? `
      <button
        class="task-mobile-photo-action task-mobile-work-photo-action"
        data-action="view-work-photos"
        data-task-id="${escapeHtml(task.id)}"
        type="button"
      >
        Ảnh CV (${mobileWorkPhotoCount})
      </button>
    `
    : "";

  const photoCompletionState = getTaskPhotoCompletionState(task);
  const taskActions = renderTaskActions(task, {
    canEmployeeSubmit,
    canAdminReview,
    // Luôn render hai nút quản trị vào DOM khi đủ quyền; CSS sẽ chỉ hiện chúng
    // lúc thẻ công việc đang mở Chi tiết. Cách này giúp nút xuất hiện ngay khi
    // người dùng bấm “Chi tiết” mà không cần render lại toàn bộ danh sách.
    canAdminDeleteTask: mode === "admin" && isAdminProfile() && !isWorkOrderDeletionLocked(),
    canAdminEndTask: canAdminEndAssignedTask(task, mode),
    canAdminExtendTime: canAdminExtendTaskTime(task, mode),
    canEmployeeUploadPhotos: canEmployeeUploadTaskPhotos(task, mode, displayStatus),
    showDisabledAutoSupervisionLunchSubmit: mode === "employee"
      && isEmployeeCompletionLockedLunchTask(task)
      && task.status === "lunch_break",
    disabledAutomaticLunchMessage: isScheduledGroupLockedLunchTask(task)
      ? "Chờ Admin giao Phiếu lên lịch cho một nhân viên trong nhóm"
      : "Chờ Admin chọn công việc tiếp theo",
    submitPhotoReady: photoCompletionState.ready,
    submitPhotoBlockedReason: getTaskPhotoCompletionBlockedMessage(task),
    submitInvalidPhotoCount: photoCompletionState.required && !photoCompletionState.ready
      ? photoCompletionState.invalidCount
      : 0
  });

  return `
    <article class="task-card ${taskCardClass(displayStatus)} ${attentionClass} ${mobileExpandedClass} ${desktopExpandedClass}" data-task-card data-task-id="${escapeHtml(task.id)}" data-work-order-id="${escapeHtml(task.workOrderId || "legacy")}" data-deadline-ms="${deadlineMs}" data-deadline-minutes="${Number(task.deadlineMinutes || 0)}" data-queue-start-ms="${queueStartMs}" data-remaining-pause-ms="${remainingPauseMs}" data-raw-status="${escapeHtml(task.status)}" data-display-status="${escapeHtml(displayStatus)}">
      <div class="task-top">
        <div class="task-heading-copy">
          <h4 class="task-title" title="${escapeHtml(task.title) || "Chưa cho công việc"}">${escapeHtml(task.title) || "Chưa cho công việc"}</h4>
          <p class="task-desc" title="${escapeHtml(task.description)}">${escapeHtml(task.description)}</p>
        </div>
        <span class="status-pill status-${displayStatus}">${statusLabel(displayStatus)}</span>
      </div>

      <div class="task-mobile-summary ${hideAutoSupervisionLunchAssignee ? "is-auto-supervision-lunch" : ""}" aria-label="Tóm tắt công việc">
        ${hideAutoSupervisionLunchAssignee ? "" : `
        <div class="task-mobile-summary-item">
          <span>Nhân viên</span>
          <strong>${escapeHtml(employeeName)}</strong>
        </div>`}
        <div class="task-mobile-summary-item is-countdown">
          <span>Đếm ngược</span>
          <strong data-countdown>${initialCountdownText}</strong>
        </div>
        <div class="task-mobile-summary-item">
          <span>Hạn lúc</span>
          <strong>${formatDateTime(task.deadlineAt)}</strong>
        </div>
        ${mobileWorkPhotoQuickAction}
        ${mobilePhotoQuickAction}
      </div>

      ${renderDesktopTaskSummary(task, mode, employeeName, initialCountdownText)}

      <div class="task-compact-actions">
        ${renderDesktopTaskQuickActions(task, mode)}
        ${taskActions}
        <button
          class="task-mobile-details-toggle"
          type="button"
          data-action="toggle-task-mobile-details"
          data-task-id="${escapeHtml(task.id)}"
          aria-expanded="${activeExpanded ? "true" : "false"}"
          aria-controls="${escapeHtml(mobileDetailsId)}"
        >
          <span data-mobile-toggle-label>${mobileToggleText}</span>
          <span class="task-mobile-toggle-icon" aria-hidden="true">⌄</span>
        </button>
      </div>

      <div class="task-mobile-details" id="${escapeHtml(mobileDetailsId)}">
        <div class="task-meta task-meta-primary ${hideAutoSupervisionLunchAssignee ? "is-auto-supervision-lunch" : ""}">
          ${renderAssignedEmployeeMetaBox(task, mode, displayStatus)}
          <div class="meta-box">
            <span>Ngày giao</span>
            <strong>${escapeHtml(formatDateOnly(getTaskDateValue(task)))}</strong>
          </div>
          <div class="meta-box">
            <span>Thời gian quy định</span>
            <strong>${formatMinutes(task.deadlineMinutes)}</strong>
          </div>
          <div class="meta-box">
            <span>Đếm ngược</span>
            <strong class="countdown-text" data-countdown>${initialCountdownText}</strong>
          </div>
        </div>

        <div class="task-meta task-meta-secondary">
          <div class="meta-box">
            <span>Giao lúc</span>
            <strong>${dispatchedText}</strong>
          </div>
          <div class="meta-box">
            <span>Hạn lúc</span>
            <strong>${formatDateTime(task.deadlineAt)}</strong>
          </div>
          <div class="meta-box">
            <span>Báo hoàn thành</span>
            <strong>${formatDateTime(task.submittedAt)}</strong>
          </div>
          <div class="meta-box">
            <span>Admin duyệt</span>
            <strong>${formatDateTime(task.approvedAt)}</strong>
          </div>
        </div>

        ${renderSupervisionLunchDraftTaskPicker(task, mode)}
        ${renderWorkPhotoBox(task, mode)}
        ${renderPhotoReportBox(task, mode)}
        ${renderPhotoRequirementHistoryBox(task)}
        ${renderRedoRequestHistoryBox(task)}
        ${renderHotelInfoBox(task)}
        ${renderTimeExtensionBox(task)}
        ${renderAssigneeHistoryBox(task)}
        ${renderWorkSupervisionLunchCreditBox(task)}
        ${renderLunchBreakHistoryBox(task)}
        ${renderResultBox(task)}
      </div>
    </article>
  `;
}

function getInitialCountdownText(task) {
  if (task.status === "draft") return "Chưa giao việc";
  if (task.status === "waiting_assignee") {
    const remainingMs = Number(task.remainingMsAtPause || 0);
    return remainingMs > 0
      ? `Tạm dừng - còn ${formatCountdown(remainingMs)}`
      : `Chờ chọn người - chưa bắt đầu`;
  }
  if (task.status === "completed") return "Đã hoàn thành";

  if (getBlockingQueuePredecessor(task)) return "Chờ công việc trước hoàn thành";
  const queueStart = timestampToDate(task.queueStartAt);
  if (queueStart && Date.now() < queueStart.getTime()) {
    return `Chờ đến lượt (bắt đầu ${formatDateTime(task.queueStartAt)})`;
  }

  const deadline = timestampToDate(task.deadlineAt);

  if (!deadline) return "--";

  const ms = deadline.getTime() - Date.now();

  return ms >= 0
    ? `Còn ${formatCountdown(ms)}`
    : `Quá hạn ${formatCountdown(ms)}`;
}

function renderAssigneeHistoryBox(task) {
  const history = Array.isArray(task.assigneeChangeHistory)
    ? task.assigneeChangeHistory
    : [];

  if (!history.length) return "";

  const rows = history
    .slice()
    .sort((a, b) => (timestampToDate(b.changedAt)?.getTime() || 0) - (timestampToDate(a.changedAt)?.getTime() || 0))
    .map((item, index) => {
      const fromName = item.fromName || "Nhân viên cũ";
      const toName = item.toName || "Nhân viên mới";
      const changedBy = item.changedByName || "Admin";
      const changedAt = formatFullDateTime(item.changedAt);
      let modeText = item.restartedFromQueue
        ? "Bắt đầu lại thời gian như công việc mới"
        : "Giữ nguyên thời gian đang chạy";

      if (item.action === "wait_assignee") {
        modeText = item.remainingMsAtPause
          ? `Tạm dừng thời gian, còn ${formatCountdown(Number(item.remainingMsAtPause || 0))}`
          : "Chuyển về Chờ chọn người";
      }

      if (item.action === "assign_from_waiting") {
        modeText = item.remainingMsAtPause
          ? `Tiếp tục tính giờ từ ${formatCountdown(Number(item.remainingMsAtPause || 0))}`
          : "Bắt đầu tính giờ đủ thời gian quy định";
      }

      return `
        <li>
          <strong>Lần ${history.length - index}: ${escapeHtml(fromName)} → ${escapeHtml(toName)}</strong>
          <span>${escapeHtml(changedAt)} • ${escapeHtml(changedBy)} • ${escapeHtml(modeText)}</span>
        </li>
      `;
    })
    .join("");

  return `
    <div class="extension-box assignee-history-box">
      <div class="extension-box-head">
        <strong>Lịch sử thay đổi nhân viên</strong>
        <span>${history.length} lần thay đổi</span>
      </div>
      <ul class="extension-list">${rows}</ul>
    </div>
  `;
}

function getLunchBreakActualMinutes(task) {
  const storedMinutes = Number(task.actualMinutes);
  if (Number.isFinite(storedMinutes) && storedMinutes >= 0
    && (storedMinutes > 0 || task.actualMinutesManuallyEdited === true)) return storedMinutes;

  const completedAt = timestampToDate(task.approvedAt) || timestampToDate(task.submittedAt);

  if (!completedAt) return 0;

  try {
    return calculateResultAt(task, completedAt).actualMinutes;
  } catch (error) {
    return 0;
  }
}

function renderWorkSupervisionLunchCreditBox(task) {
  const initialMinutes = Math.max(0, Number(task?.workSupervisionInitialMinutes || 0));
  if (!isLunchBreakTask(task) || initialMinutes <= 0) return "";

  return `
    <div class="work-supervision-lunch-credit-box">
      <strong>⏱ Đã cộng sẵn ${initialMinutes} phút nghỉ</strong>
      <span>${task.status === "completed"
        ? `Tổng thời gian nghỉ thực tế đã bao gồm ${initialMinutes} phút do Admin cài đặt cộng thêm.`
        : `Khi bấm “Hoàn thành” hoặc khi Admin kết thúc Phiếu, hệ thống sẽ cộng thêm ${initialMinutes} phút do Admin cài đặt vào tổng thời gian nghỉ.`}</span>
    </div>
  `;
}

function renderLunchBreakHistoryBox(task) {
  if (!isLunchBreakTask(task) || task.status !== "completed") return "";

  const employeeName = getEmployeeDisplayNameByUid(task.assignedToUid, task.assignedToName);
  const actualMinutes = getLunchBreakActualMinutes(task);
  const finishedAt = formatFullDateTime(task.approvedAt || task.submittedAt);
  const editAction = canEditCompletedTaskActualTime(task)
    ? `<button class="btn primary small completed-actual-time-edit-btn" type="button" data-action="edit-completed-actual-time" data-task-id="${escapeHtml(task.id)}">Sửa thời gian thực tế</button>`
    : "";
  const historyNote = task.actualMinutesManuallyEdited === true
    ? ""
    : task.autoCreatedByShipOvertime === true
      ? "Phiếu được hệ thống tự tạo và hoàn thành đúng bằng thời gian làm Ship quá quy định."
      : task.autoCreatedByHotelOvertime === true
        ? "Phiếu được hệ thống tự tạo và hoàn thành đúng bằng thời gian làm Hotel quá quy định."
        : task.autoCreatedByHotelMissingPhotos === true
          ? "Phiếu được hệ thống tự tạo và hoàn thành bằng tổng thời gian thực tế của các Phiếu Hotel vì chưa đăng đủ ảnh bắt buộc trong ngày."
          : "Thời gian tính từ lúc bắt đầu nghỉ trưa đến khi hoàn thành.";

  return `
    <div class="extension-box lunch-break-history-box">
      <div class="extension-box-head">
        <strong>Lịch sử nghỉ trưa</strong>
        <span>${escapeHtml(finishedAt)}</span>
        ${editAction}
      </div>
      <ul class="extension-list">
        <li>
          <strong>${escapeHtml(employeeName)} đã nghỉ trưa được ${escapeHtml(formatMinutes(actualMinutes))}</strong>
          ${historyNote ? `<span>${escapeHtml(historyNote)}</span>` : ""}
        </li>
      </ul>
    </div>
  `;
}

function renderPhotoReportBox(task, mode) {
  const photoState = getTaskPhotoCompletionState(task);
  const photoCount = photoState.totalCount;
  if (isHotelTask(task)) {
    const dailyBudget = getHotelDailyBudget(getTaskDateValue(task));
    const petCount = dailyBudget?.petCount || getHotelPetCount(task);
    const totalRequiredPhotoCount = dailyBudget?.totalRequiredPhotoCount
      || Math.max(0, Number(task.hotelTotalRequiredPhotoCount || (petCount + 10)));
    const uploadedPhotoCount = dailyBudget?.uploadedPhotoCount ?? state.tasks
      .filter((item) => isHotelTask(item) && getTaskDateValue(item) === getTaskDateValue(task))
      .reduce((sum, item) => sum + getTaskValidPhotoCount(item), 0);
    const remainingPhotoCount = Math.max(0, totalRequiredPhotoCount - uploadedPhotoCount);
    const canView = photoCount > 0 && (mode === "admin" || mode === "employee");
    const instruction = task.hotelPhotoInstruction
      || `Chụp 10 hình ảnh không gian trong phòng, hành lang, ban công khu vực chó mèo Hotel; chụp ${petCount} chuồng các bé đang ở.`;

    return `
      <div class="photo-report-box hotel-photo-report-box ${remainingPhotoCount > 0 ? "is-missing" : ""} ${photoState.invalidCount > 0 ? "has-invalid-photos" : ""}">
        <div>
          <strong>Bắt buộc đăng hình Hotel</strong>
          <span>Đã đăng tổng ${uploadedPhotoCount}/${totalRequiredPhotoCount} ảnh hợp lệ trong ngày • còn thiếu ${remainingPhotoCount} ảnh.</span>
          <small class="photo-report-hint">${escapeHtml(instruction)} Tổng bắt buộc ${totalRequiredPhotoCount} hình; số lượng này bị khóa và không ai được chỉnh sửa.</small>
          ${photoState.invalidCount > 0 ? `<small class="photo-report-invalid-note">⚠ ${photoState.invalidCount} ảnh trong Phiếu này không hợp lệ và không được tính vào tổng ảnh Hotel.</small>` : ""}
        </div>
        ${canView ? `
          <div class="photo-report-actions">
            <button class="btn ghost small" data-action="view-task-photos" data-task-id="${escapeHtml(task.id)}" type="button">
              Xem hình (${photoCount})
            </button>
          </div>
        ` : ""}
      </div>
    `;
  }

  const required = photoState.required;
  const requiredCount = photoState.requiredCount;
  const enough = photoState.ready;
  const summary = required
    ? `Bắt buộc ${requiredCount} ảnh hợp lệ • đã đăng ${photoCount} ảnh (${photoState.validCount} hợp lệ, ${photoState.invalidCount} không hợp lệ)`
    : `Không bắt buộc đăng hình • đã đăng ${photoCount} hình`;

  let statusText = "Nhân viên có thể hoàn thành mà không cần đăng hình";
  if (photoState.invalidCount > 0) {
    statusText = required
      ? `Có ${photoState.invalidCount} ảnh báo cáo không hợp lệ. Hãy xóa hoặc thay ảnh này trước khi hoàn thành.`
      : `Có ${photoState.invalidCount} ảnh báo cáo không hợp lệ; công việc này không bắt buộc ảnh.`;
  } else if (required) {
    statusText = photoState.enoughValidPhotos
      ? "Đã đủ ảnh báo cáo hợp lệ"
      : `Còn thiếu ${Math.max(0, requiredCount - photoState.validCount)} ảnh hợp lệ`;
  }

  const canView = photoCount > 0 && (mode === "admin" || mode === "employee");
  const editableByAdmin = canEditTaskPhotoRequirement(task, mode);
  const editingLockedAfterDispatch = mode === "admin"
    && hasPermission("managePhotoRequirements")
    && task.status !== "completed"
    && task.scheduledWorkOrder !== true
    && isDispatchedPhotoRequirementEditingLocked(task);
  const editingLockedBySchedule = mode === "admin"
    && hasPermission("managePhotoRequirements")
    && task.scheduledWorkOrder === true;
  const titleText = editableByAdmin
    ? "Admin bấm để chỉnh số lượng ảnh báo cáo bắt buộc"
    : "";

  return `
    <div
      class="photo-report-box ${required && !enough ? "is-missing" : ""} ${photoState.invalidCount > 0 ? "has-invalid-photos" : ""} ${editableByAdmin ? "is-admin-editable" : ""}"
      ${editableByAdmin ? `data-action="edit-photo-requirement" data-task-id="${escapeHtml(task.id)}" role="button" tabindex="0" title="${escapeHtml(titleText)}"` : ""}
    >
      <div>
        <strong>Ảnh báo cáo</strong>
        <span>${escapeHtml(summary)} • ${escapeHtml(statusText)}</span>
        ${required && photoState.invalidCount > 0 ? `<small class="photo-report-invalid-note">⚠ ${photoState.invalidCount} ảnh không hợp lệ không được tính vào số lượng bắt buộc và đang khóa nút “Hoàn thành”.</small>` : ""}
        ${editableByAdmin ? `<small class="photo-report-hint">Admin bấm vào ô này hoặc nút “Chỉnh số ảnh” để sửa số lượng ảnh bắt buộc.</small>` : ""}
        ${editingLockedBySchedule ? `<small class="photo-report-hint">🔒 Số ảnh báo cáo được khóa vì Phiếu được tạo tự động từ Lên lịch.</small>` : ""}
        ${editingLockedAfterDispatch ? `<small class="photo-report-hint">🔒 Số ảnh báo cáo đã bị khóa sau khi Phiếu được giao.</small>` : ""}
      </div>
      ${(editableByAdmin || canView) ? `
        <div class="photo-report-actions">
          ${editableByAdmin ? `
            <button class="btn secondary small photo-requirement-edit-btn" data-action="edit-photo-requirement" data-task-id="${escapeHtml(task.id)}" type="button">
              Chỉnh số ảnh
            </button>
          ` : ""}
          ${canView ? `
            <button class="btn ghost small" data-action="view-task-photos" data-task-id="${escapeHtml(task.id)}" type="button">
              Xem hình (${photoCount})
            </button>
          ` : ""}
        </div>
      ` : ""}
    </div>
  `;
}

function closePhotoRequirementEditor(editorEl, resolveValue, value = null) {
  if (!editorEl) return;
  editorEl.remove();
  if (typeof resolveValue === "function") resolveValue(value);
}

function openPhotoRequirementEditor({ task, currentRequired, currentCount, photoCount }) {
  return new Promise((resolve) => {
    document.querySelector(".photo-requirement-editor-backdrop")?.remove();

    const editorEl = document.createElement("div");
    editorEl.className = "photo-requirement-editor-backdrop";
    editorEl.innerHTML = `
      <div class="photo-requirement-editor-card" role="dialog" aria-modal="true" aria-label="Chỉnh số lượng ảnh báo cáo">
        <button class="photo-requirement-editor-close" type="button" data-photo-requirement-close aria-label="Đóng">×</button>
        <span class="photo-requirement-editor-eyebrow">Ảnh báo cáo</span>
        <h2>Chỉnh số lượng ảnh bắt buộc</h2>
        <p class="photo-requirement-editor-desc">
          Task: <strong>${escapeHtml(task.title || "Công việc")}</strong><br>
          Hiện tại: <strong>${escapeHtml(currentRequired ? `${currentCount} hình` : "không bắt buộc đăng hình")}</strong> • Nhân viên đã đăng: <strong>${photoCount} hình</strong>
        </p>
        <label class="photo-requirement-editor-label">
          Số lượng ảnh bắt buộc mới
          <input id="photoRequirementEditInput" type="number" min="0" max="100" step="1" value="${escapeHtml(String(currentRequired ? currentCount : 0))}" inputmode="numeric" />
        </label>
        <small class="photo-requirement-editor-note">Nhập <strong>0</strong> nếu muốn tắt bắt buộc đăng hình. Số lượng hợp lệ từ 0 đến 100.</small>
        <div class="photo-requirement-editor-actions">
          <button class="btn ghost" type="button" data-photo-requirement-close>Hủy</button>
          <button class="btn primary" type="button" data-photo-requirement-save>Lưu cập nhật</button>
        </div>
      </div>
    `;

    document.body.appendChild(editorEl);

    const inputEl = editorEl.querySelector("#photoRequirementEditInput");
    const saveBtn = editorEl.querySelector("[data-photo-requirement-save]");

    const close = (value = null) => closePhotoRequirementEditor(editorEl, resolve, value);

    editorEl.querySelectorAll("[data-photo-requirement-close]").forEach((button) => {
      button.addEventListener("click", () => close(null));
    });

    editorEl.addEventListener("click", (event) => {
      if (event.target === editorEl) close(null);
    });

    editorEl.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close(null);
      }
      if (event.key === "Enter") {
        event.preventDefault();
        saveBtn?.click();
      }
    });

    saveBtn?.addEventListener("click", () => {
      const nextCount = Number(String(inputEl?.value || "").trim());

      if (!Number.isInteger(nextCount) || nextCount < 0 || nextCount > 100) {
        showToast("Số lượng ảnh phải là số nguyên từ 0 đến 100.");
        inputEl?.focus();
        return;
      }

      close(nextCount);
    });

    setTimeout(() => {
      inputEl?.focus();
      inputEl?.select();
    }, 30);
  });
}

async function editTaskPhotoRequirement(taskId) {
  if (!hasPermission("managePhotoRequirements")) {
    showToast("Tài khoản của bạn chưa được cấp quyền chỉnh số lượng ảnh báo cáo.");
    return;
  }

  const task = state.tasks.find((item) => item.id === taskId);

  if (!task) {
    showToast("Không tìm thấy task công việc cần chỉnh ảnh báo cáo.");
    return;
  }

  if (task.status === "completed") {
    showToast("Task đã hoàn thành, không cần chỉnh số lượng ảnh báo cáo nữa.");
    return;
  }

  if (task.scheduledWorkOrder === true) {
    showToast("Phiếu được tạo tự động từ Lên lịch nên số lượng ảnh báo cáo đã bị khóa.");
    return;
  }

  if (isDispatchedPhotoRequirementEditingLocked(task)) {
    showToast("Cài đặt hiện tại không cho chỉnh số ảnh báo cáo sau khi Phiếu đã được giao.");
    return;
  }

  const currentRequired = taskRequiresPhotos(task);
  const currentCount = getTaskRequiredPhotoCount(task);
  const photoCount = getTaskPhotoCount(task);
  const nextCount = await openPhotoRequirementEditor({
    task,
    currentRequired,
    currentCount,
    photoCount
  });

  if (nextCount === null || nextCount === undefined) return;

  const nextRequired = nextCount > 0;

  const previousRequired = currentRequired;
  const previousCount = currentRequired ? currentCount : 0;
  const appliedCount = nextRequired ? nextCount : 0;
  const changedAt = Timestamp.now();
  const historyRecord = {
    previousRequired,
    previousCount,
    nextRequired,
    nextCount: appliedCount,
    changedAt,
    changedByUid: state.user?.uid || "",
    changedByName: state.profile?.name || state.user?.email || "Admin"
  };

  await updateDoc(doc(db, "tasks", task.id), {
    photoRequired: nextRequired,
    requiredPhotoCount: appliedCount,
    photoRequirementHistory: arrayUnion(historyRecord),
    photoRequirementChangeCount: increment(1),
    lastPhotoRequirementChangedAt: changedAt,
    lastPhotoRequirementChangedByUid: historyRecord.changedByUid,
    lastPhotoRequirementChangedByName: historyRecord.changedByName
  });

  showToast(
    nextRequired
      ? `Đã cập nhật yêu cầu ảnh báo cáo thành ${nextCount} hình.`
      : "Đã tắt bắt buộc đăng hình cho task này."
  );
}

function renderPhotoRequirementHistoryBox(task) {
  const history = Array.isArray(task?.photoRequirementHistory)
    ? task.photoRequirementHistory.filter((item) => item && typeof item === "object")
    : [];
  const count = Number(task?.photoRequirementChangeCount || history.length || 0);

  if (!count && !history.length) return "";

  const rows = history
    .slice()
    .sort((a, b) => (timestampToDate(b.changedAt)?.getTime() || 0) - (timestampToDate(a.changedAt)?.getTime() || 0))
    .map((item, index) => {
      const previousText = item.previousRequired
        ? `${Number(item.previousCount || 0)} hình`
        : "Không bắt buộc";
      const nextText = item.nextRequired
        ? `${Number(item.nextCount || 0)} hình`
        : "Không bắt buộc";
      return `
        <li>
          <strong>Lần ${history.length - index}: ${escapeHtml(previousText)} → ${escapeHtml(nextText)}</strong>
          <span>${formatDateTime(item.changedAt)} • ${escapeHtml(item.changedByName || "Admin")}</span>
        </li>
      `;
    })
    .join("");

  return `
    <div class="extension-box photo-requirement-history-box">
      <div class="extension-box-head">
        <strong>Đã điều chỉnh số ảnh ${count} lần</strong>
        <span>Lịch sử yêu cầu ảnh báo cáo</span>
      </div>
      ${rows ? `<ul class="extension-list">${rows}</ul>` : ""}
    </div>
  `;
}

function renderRedoRequestHistoryBox(task) {
  const history = Array.isArray(task?.redoRequestHistory)
    ? task.redoRequestHistory.filter((item) => item && typeof item === "object")
    : [];
  const count = Number(task?.redoRequestCount || history.length || 0);

  if (!count && !history.length) return "";

  const rows = history
    .slice()
    .sort((a, b) => (timestampToDate(b.requestedAt)?.getTime() || 0) - (timestampToDate(a.requestedAt)?.getTime() || 0))
    .map((item, index) => `
      <li>
        <strong>Lần ${history.length - index}: Yêu cầu làm lại</strong>
        <span>${formatDateTime(item.requestedAt)} • ${escapeHtml(item.requestedByName || "Admin")}</span>
      </li>
    `)
    .join("");

  return `
    <div class="extension-box redo-history-box">
      <div class="extension-box-head">
        <strong>Đã yêu cầu làm lại ${count} lần</strong>
        <span>Lịch sử yêu cầu làm lại</span>
      </div>
      ${rows ? `<ul class="extension-list">${rows}</ul>` : ""}
    </div>
  `;
}

function canEditCompletedTaskActualTime(task) {
  if (!isAdminProfile() || task?.status !== "completed") return false;
  if (isHotelTask(task)) return isAdminHotelTimeEditingAllowed();
  return isCompletedTaskActualTimeEditAllowed();
}

function renderResultBox(task) {
  if (isLunchBreakTask(task)) return "";
  if (task.status !== "completed") return "";

  if (isHotelTask(task)) {
    const employeeName = getEmployeeDisplayNameByUid(task.assignedToUid, task.assignedToName);
    const actualMinutes = Number(task.hotelActualSeconds || 0) > 0
      ? Number(task.hotelActualSeconds) / 60
      : Number(task.actualMinutes || 0);
    const editAction = canEditCompletedTaskActualTime(task)
      ? `
        <button class="btn primary small completed-actual-time-edit-btn" type="button" data-action="edit-completed-actual-time" data-task-id="${escapeHtml(task.id)}">
          Sửa thời gian thực tế
        </button>
      `
      : "";
    return `
      <div class="result-box hotel-result-box completed-result-box">
        <div class="completed-result-copy">
          <strong>${escapeHtml(employeeName)} làm hotel được ${escapeHtml(formatHotelDuration(actualMinutes))}</strong>
          <span>Thời gian quy định: ${escapeHtml(formatHotelDuration(Number(task.deadlineMinutes || 0)))}</span>
        </div>
        ${editAction}
      </div>
    `;
  }

  const displayResult = normalizeTaskResultForDisplay(task);
  let summary = "Hoàn thành đúng thời gian quy định.";
  let className = "result-box";

  if (displayResult.resultType === "faster") {
    summary = `Nhanh hơn ${displayResult.differenceMinutes} phút (${formatPercent(displayResult.differencePercent)}%).`;
  } else if (displayResult.resultType === "slower") {
    summary = `Chậm hơn ${displayResult.differenceMinutes} phút (${formatPercent(displayResult.differencePercent)}%).`;
    className = "result-box slower";
  }

  const editAction = canEditCompletedTaskActualTime(task)
    ? `
      <button class="btn primary small completed-actual-time-edit-btn" type="button" data-action="edit-completed-actual-time" data-task-id="${escapeHtml(task.id)}">
        Sửa thời gian thực tế
      </button>
    `
    : "";

  return `
    <div class="${className} completed-result-box">
      <div class="completed-result-copy">
        <strong>Kết quả: ${summary}</strong>
        <span>Thời gian thực tế: ${formatMinutes(displayResult.actualMinutes)} • Thời gian quy định: ${formatMinutes(displayResult.deadlineMinutes)}</span>
      </div>
      ${editAction}
    </div>
  `;
}

function normalizeTaskResultForDisplay(task) {
  const deadlineMinutes = Number(task.deadlineMinutes || 0);
  const actualMinutes = Number(task.actualMinutes || 0);

  if (shouldCountExtendedTaskAsOnTime(task, actualMinutes, deadlineMinutes)) {
    return {
      actualMinutes,
      deadlineMinutes,
      resultType: "on_time",
      differenceMinutes: 0,
      differencePercent: 0
    };
  }

  const resultType = task.resultType || "on_time";
  const differenceMinutes = Number(task.differenceMinutes || 0);

  return {
    actualMinutes,
    deadlineMinutes,
    resultType,
    differenceMinutes,
    differencePercent: calculateResultDifferencePercent(resultType, differenceMinutes, deadlineMinutes, actualMinutes)
  };
}

function canAdminEndAssignedTask(task, mode) {
  if (
    mode !== "admin"
    || !hasPermission("reviewTasks")
    || !task?.assignedToUid
    || isEndTaskButtonHidden()
  ) return false;
  if (isScheduledGroupLockedLunchTask(task)) return false;

  // Admin được chủ động kết thúc mọi công việc đã giao đang còn chạy.
  // Không hiện nút cho Phiếu nháp, Chờ chọn người, Chờ xác nhận hoặc Đã hoàn thành.
  // Công việc đang "Chờ đến lượt" vẫn có raw status là doing nên cũng có thể được
  // Admin kết thúc; khi đó thời gian thực tế chưa chạy sẽ được tính là 0 phút.
  return ["doing", "lunch_break", "hotel", "redo", "overdue"].includes(task.status);
}

function isTaskOverdueForTimeExtension(task, nowMs = Date.now()) {
  if (!task) return false;
  if (task.status === "overdue") return true;

  const deadline = timestampToDate(task.deadlineAt);
  return Boolean(deadline && deadline.getTime() <= nowMs);
}

function canAdminExtendTaskTime(task, mode) {
  if (mode !== "admin" || !hasPermission("extendTaskTime") || !task) return false;
  if (isHotelTask(task) && (!isAdminProfile() || !isAdminHotelTimeEditingAllowed())) return false;

  const isOverdue = isTaskOverdueForTimeExtension(task);
  if (isOverdue && !isOverdueTimeExtensionAllowed()) return false;

  return ["doing", "hotel", "redo", "overdue"].includes(task.status);
}

function canEmployeeUploadTaskPhotos(task, mode, displayStatus = null) {
  if (mode !== "employee") return false;
  if (!task?.id || task.assignedToUid !== state.user?.uid) return false;
  const visibleStatus = displayStatus || getDisplayStatus(task);
  return ["doing", "ship", "lunch_break", "hotel", "redo", "overdue", "near_due"].includes(visibleStatus)
    && ["doing", "lunch_break", "hotel", "redo", "overdue"].includes(task.status);
}

function renderTimeExtensionBox(task) {
  const extensions = Array.isArray(task.timeExtensions) ? task.timeExtensions : [];
  const count = Number(task.timeExtensionCount || extensions.length || 0);

  if (!count && !extensions.length) return "";

  const totalMinutes = Number(task.timeExtensionTotalMinutes || extensions.reduce((sum, item) => sum + Number(item.minutes || 0), 0));

  const rows = extensions
    .slice()
    .sort((a, b) => (timestampToDate(b.addedAt)?.getTime() || 0) - (timestampToDate(a.addedAt)?.getTime() || 0))
    .map((item, index) => `
      <li>
        <strong>Lần ${extensions.length - index}: +${Number(item.minutes || 0)} phút</strong>
        <span>${escapeHtml(item.reason || "Không ghi mục đích")} • ${formatDateTime(item.addedAt)} • ${escapeHtml(item.addedByName || "Admin")}</span>
      </li>
    `)
    .join("");

  return `
    <div class="extension-box">
      <div class="extension-box-head">
        <strong>Đã thêm giờ ${count} lần</strong>
        <span>Tổng cộng +${totalMinutes} phút</span>
      </div>
      ${rows ? `<ul class="extension-list">${rows}</ul>` : ""}
    </div>
  `;
}

function renderTaskActions(task, permissions) {
  const buttons = [];

  if (permissions.canAdminDeleteTask) {
    buttons.push(`
      <button class="btn danger small task-detail-only-action" data-action="delete-single-task" data-task-id="${escapeHtml(task.id)}" type="button" title="Xóa riêng công việc này, vẫn giữ Phiếu công việc">
        🗑 Xóa CV
      </button>
    `);
  }

  if (permissions.canAdminExtendTime) {
    buttons.push(`
      <button class="btn ghost" data-action="open-extend-time" data-task-id="${escapeHtml(task.id)}">
        + Thêm giờ
      </button>
    `);
  }

  if (permissions.canEmployeeUploadPhotos) {
    buttons.push(`
      <button class="btn secondary" data-action="upload-task-photos" data-task-id="${escapeHtml(task.id)}">
        Đăng hình
      </button>
    `);
  }

  if (permissions.showDisabledAutoSupervisionLunchSubmit) {
    const lockedMessage = permissions.disabledAutomaticLunchMessage || "Chờ Admin giao công việc";
    buttons.push(`
      <button class="btn primary" type="button" disabled title="${escapeHtml(lockedMessage)}">
        Hoàn thành
      </button>
      <span class="task-photo-block-message">${escapeHtml(lockedMessage)}</span>
    `);
  }

  if (permissions.canEmployeeSubmit) {
    const disabled = permissions.submitPhotoReady ? "" : " disabled";
    const blockedReason = permissions.submitPhotoBlockedReason || "Cần đăng đủ số lượng ảnh hợp lệ theo quy định trước khi hoàn thành";
    const title = permissions.submitPhotoReady ? "" : ` title="${escapeHtml(blockedReason)}"`;

    buttons.push(`
      <button class="btn primary" data-action="submit-task" data-task-id="${escapeHtml(task.id)}"${disabled}${title}>
        Hoàn thành
      </button>
      ${Number(permissions.submitInvalidPhotoCount || 0) > 0
        ? `<span class="task-photo-block-message">⚠ ${Number(permissions.submitInvalidPhotoCount || 0)} ảnh không hợp lệ</span>`
        : ""}
    `);
  }

  if (permissions.canAdminEndTask) {
    buttons.push(`
      <button class="btn primary task-detail-only-action" data-action="end-assigned-task" data-task-id="${escapeHtml(task.id)}">
        Kết thúc
      </button>
    `);
  }

  if (permissions.canAdminReview) {
    buttons.push(`
      <button class="btn secondary" data-action="approve-task" data-task-id="${escapeHtml(task.id)}">
        Xác nhận hoàn thành
      </button>
    `);

    buttons.push(`
      <button class="btn warning" data-action="redo-task" data-task-id="${escapeHtml(task.id)}">
        Yêu cầu làm lại
      </button>
    `);
  }

  if (!buttons.length) return "";

  return `<div class="task-actions">${buttons.join("")}</div>`;
}

els.desktopCompactViewBtn?.addEventListener("click", () => applyDesktopTaskViewMode("compact"));
els.desktopDetailedViewBtn?.addEventListener("click", () => applyDesktopTaskViewMode("detail"));

state.desktopTaskViewMode = readSavedDesktopTaskViewMode();
applyDesktopTaskViewMode(state.desktopTaskViewMode);

window.addEventListener("resize", () => {
  window.clearTimeout(window.__taskDetailLabelResizeTimer);
  window.__taskDetailLabelResizeTimer = window.setTimeout(updateTaskDetailToggleLabels, 120);
});

// Bắt riêng thao tác bấm vào toàn bộ ô “Ảnh báo cáo” của Admin.
// Dùng capture để tránh bị các listener khác nuốt sự kiện trên desktop/mobile.
document.addEventListener("click", async (event) => {
  const targetEl = event.target instanceof Element ? event.target : event.target?.parentElement;
  const photoRequirementTarget = targetEl?.closest?.('[data-action="edit-photo-requirement"]');

  if (!photoRequirementTarget) return;
  if (targetEl?.closest?.('[data-action="view-task-photos"]')) return;

  event.preventDefault();
  event.stopPropagation();
  event.__photoRequirementHandled = true;
  await editTaskPhotoRequirement(photoRequirementTarget.dataset.taskId);
}, true);

// Event delegation cho các nút trong task card, ticket-group và notification list.
document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");

  if (!button) return;

  const action = button.dataset.action;
  const taskId = button.dataset.taskId;

  if (action === "toggle-task-mobile-details") {
    toggleTaskMobileDetails(button);
    return;
  }

  if (action === "open-extend-time") {
    openExtendTimeModal(taskId);
  }

  if (action === "open-reassign-employee") {
    openReassignEmployeeModal(taskId);
  }

  if (action === "open-scheduled-group-assignment") {
    openScheduledGroupAssignmentModal(button.dataset.workOrderId);
  }

  if (action === "upload-task-photos") {
    await openPhotoUploadPicker(taskId, button);
  }

  if (action === "view-task-photos") {
    openPhotoReportPage(taskId);
  }

  if (action === "view-work-photos") {
    openWorkPhotoManager({ taskId });
  }

  if (action === "upload-task-work-photos") {
    await openTaskWorkPhotoUploadPicker(taskId, button);
  }

  if (action === "edit-photo-requirement") {
    if (event.__photoRequirementHandled) return;
    event.preventDefault();
    await editTaskPhotoRequirement(taskId);
  }

  if (action === "submit-task") {
    await submitTask(taskId, button);
  }

  if (action === "assign-draft-task-from-supervision-lunch") {
    await assignDraftTaskFromSupervisionLunch(
      button.dataset.lunchTaskId,
      button.dataset.sourceTaskId,
      button
    );
  }

  if (action === "approve-task") {
    await approveTask(taskId, button);
  }

  if (action === "end-assigned-task") {
    await endAssignedTask(taskId, button);
  }

  if (action === "edit-completed-actual-time") {
    openCompletedActualTimeEditModal(taskId);
  }

  if (action === "redo-task") {
    await requestRedo(taskId, button);
  }

  if (action === "mark-notification-read") {
    await markNotificationRead(button.dataset.notificationId);
  }

  if (action === "open-notification-target") {
    await openNotificationTarget(button.dataset.notificationId);
  }

  if (action === "edit-work-order") {
    openEditWorkOrderModal(button.dataset.workOrderId);
  }

  if (action === "edit-scheduled-draft") {
    await openScheduledDraftEditor(button.dataset.workOrderId, button);
  }

  if (action === "open-scheduled-source") {
    await openScheduledWorkOrderListFromTicket(button.dataset.workOrderId, button);
  }

  if (action === "open-scheduled-arrival-choice") {
    openScheduledArrivalChoice(button.dataset.workOrderId, button);
  }

  if (action === "reschedule-scheduled-draft") {
    await openScheduledWorkOrderEditorFromTicket(button.dataset.workOrderId, button);
  }

  if (action === "dispatch-work-order") {
    await dispatchWorkOrder(button.dataset.workOrderId, button);
  }

  if (action === "delete-work-order") {
    await deleteWorkOrder(button.dataset.workOrderId, button);
  }

  if (action === "delete-single-task") {
    await deleteSingleTask(taskId, button);
  }

  if (action === "delete-assignment-history") {
    await deleteWorkAssignmentHistoryItem(button.dataset.assignmentHistoryId, button);
  }

  if (action === "delete-all-assignment-history") {
    await deleteAllWorkAssignmentHistory(button);
  }

  if (action === "toggle-assignment-history-expanded") {
    state.workAssignmentHistoryExpanded = !state.workAssignmentHistoryExpanded;
    renderAdminTasks();
  }

  if (action === "toggle-invalid-task-history-expanded") {
    state.invalidTaskHistoryExpanded = !state.invalidTaskHistoryExpanded;
    renderAdminTasks();
  }

  if (action === "convert-invalid-task-history") {
    await convertInvalidTaskHistoryToLunchBreak(button.dataset.invalidTaskHistoryId, button);
  }
});

document.addEventListener("keydown", async (event) => {
  if (!["Enter", " "].includes(event.key)) return;

  const reassignTarget = event.target.closest('[data-action="open-reassign-employee"]');
  if (reassignTarget) {
    event.preventDefault();
    openReassignEmployeeModal(reassignTarget.dataset.taskId);
    return;
  }

  const notificationTarget = event.target.closest('[data-action="open-notification-target"]');
  if (notificationTarget) {
    event.preventDefault();
    await openNotificationTarget(notificationTarget.dataset.notificationId);
    return;
  }

  const keyTargetEl = event.target instanceof Element ? event.target : event.target?.parentElement;
  const photoRequirementTarget = keyTargetEl?.closest?.('[data-action="edit-photo-requirement"]');
  if (photoRequirementTarget) {
    event.preventDefault();
    await editTaskPhotoRequirement(photoRequirementTarget.dataset.taskId);
  }
});



// =========================
// Ảnh công việc (Ảnh CV)
// =========================
function getTaskWorkPhotos(task) {
  return Array.isArray(task?.workPhotos) ? task.workPhotos.filter((item) => item?.url) : [];
}

function syncTaskRowWorkPhotoButtons(row) {
  if (!row) return;
  const rowId = row.dataset.rowId || "";
  const count = (taskRowWorkPhotos.get(rowId) || []).length;
  const button = row.querySelector('[data-action="view-work-photos"]');
  if (!button) return;
  button.textContent = `Ảnh CV (${count})`;
  button.classList.toggle("hidden", count === 0);
}

function getWorkPhotoManagerSource() {
  if (state.workPhotoManagerRowId) {
    return {
      type: "row",
      id: state.workPhotoManagerRowId,
      photos: (taskRowWorkPhotos.get(state.workPhotoManagerRowId) || []).slice(),
      title: "Ảnh công việc đang chuẩn bị"
    };
  }
  const task = state.tasks.find((item) => item.id === state.workPhotoManagerTaskId);
  return {
    type: "task",
    id: task?.id || "",
    task,
    photos: getTaskWorkPhotos(task).slice(),
    title: task?.title || "Ảnh công việc"
  };
}

function closeWorkPhotoManager() {
  document.querySelector(".work-photo-manager-backdrop")?.remove();
  state.workPhotoManagerRowId = null;
  state.workPhotoManagerTaskId = null;
  state.workPhotoManagerSelectedKeys = new Set();
}

async function deleteWorkPhotoFiles(photos) {
  for (const photo of photos) {
    const path = getStoragePathFromPhoto(photo);
    if (!path) continue;
    try { await deleteObject(storageRef(storage, path)); } catch (error) {
      if (error?.code !== "storage/object-not-found") console.warn("Không xóa được ảnh CV", error);
    }
  }
}

async function saveWorkPhotoManagerPhotos(source, nextPhotos) {
  if (source.type === "row") {
    taskRowWorkPhotos.set(source.id, nextPhotos);
    const row = els.taskRowsContainer.querySelector(`[data-row-id="${getSafeSelectorValue(source.id)}"]`);
    syncTaskRowWorkPhotoButtons(row);
    return;
  }
  if (!source.task) return;
  await updateDoc(doc(db, "tasks", source.task.id), {
    workPhotos: nextPhotos,
    workPhotoCount: nextPhotos.length,
    lastWorkPhotoUploadedAt: getLatestUploadedAtFromPhotos(nextPhotos)
  });
}

function renderWorkPhotoManager() {
  const source = getWorkPhotoManagerSource();
  const photos = source.photos;
  const selected = state.workPhotoManagerSelectedKeys;
  const isManager = isManagementProfile();
  const old = document.querySelector(".work-photo-manager-backdrop");
  old?.remove();
  const el = document.createElement("div");
  el.className = "work-photo-manager-backdrop";
  el.innerHTML = `
    <section class="work-photo-manager-card" role="dialog" aria-modal="true" aria-label="Quản lý ảnh công việc">
      <header class="work-photo-manager-head">
        <div><span class="work-photo-manager-eyebrow">ẢNH CÔNG VIỆC</span><h3>${escapeHtml(source.title)}</h3><p>${photos.length} ảnh đã đăng</p></div>
        <button type="button" class="icon-btn" data-work-photo-close aria-label="Đóng">×</button>
      </header>
      <div class="work-photo-manager-toolbar ${isManager ? "" : "is-view-only"}">
        <strong>${isManager ? `Đã chọn ${selected.size}/${photos.length} ảnh` : `${photos.length} ảnh công việc`}</strong>
        ${isManager ? `<div>
          <button class="btn ghost small" type="button" data-work-photo-select-all>Chọn tất cả</button>
          <button class="btn ghost small" type="button" data-work-photo-clear>Bỏ chọn</button>
          <button class="btn primary small" type="button" data-work-photo-download ${selected.size ? "" : "disabled"}>Tải đã chọn</button>
          <button class="btn secondary small" type="button" data-work-photo-share ${selected.size ? "" : "disabled"}>Chia sẻ</button>
          <button class="btn danger small" type="button" data-work-photo-delete ${selected.size ? "" : "disabled"}>Xóa ảnh</button>
        </div>` : ""}
      </div>
      <div class="work-photo-manager-grid ${photos.length ? "" : "empty-box"}">
        ${photos.length ? photos.map((photo,index)=>{
          const key=getPhotoStableKey(photo,index); const checked=selected.has(key);
          return `<article class="work-photo-manager-item ${checked?"is-selected":""}">
            <button type="button" class="work-photo-open" data-work-photo-index="${index}">
              <img src="${escapeHtml(photo.url)}" alt="Ảnh công việc ${index+1}" loading="lazy" />
              <strong>${escapeHtml(photo.name || `Ảnh ${index+1}`)}</strong>
              <span>${formatFullDateTime(photo.uploadedAt)} • ${formatFileSize(photo.size)}</span>
            </button>
            ${isManager ? `<label class="work-photo-select"><input type="checkbox" data-work-photo-key="${escapeHtml(key)}" ${checked?"checked":""}/><span>✓</span></label>` : ""}
          </article>`;
        }).join("") : "Chưa có ảnh công việc."}
      </div>
    </section>`;
  document.body.appendChild(el);
  el.querySelectorAll("[data-work-photo-close]").forEach(btn=>btn.addEventListener("click",closeWorkPhotoManager));
  el.addEventListener("click", async (event)=>{
    if (event.target === el) { closeWorkPhotoManager(); return; }
    const open=event.target.closest("[data-work-photo-index]");
    if (open) { state.photoViewerPhotos=photos; openPhotoViewer(Number(open.dataset.workPhotoIndex)); return; }
    if (event.target.closest("[data-work-photo-select-all]")) {
      state.workPhotoManagerSelectedKeys=new Set(photos.map((p,i)=>getPhotoStableKey(p,i))); renderWorkPhotoManager(); return;
    }
    if (event.target.closest("[data-work-photo-clear]")) { state.workPhotoManagerSelectedKeys=new Set(); renderWorkPhotoManager(); return; }
    const selectedPhotos=photos.filter((p,i)=>state.workPhotoManagerSelectedKeys.has(getPhotoStableKey(p,i)));
    const downloadBtn=event.target.closest("[data-work-photo-download]");
    if (downloadBtn) {
      if (selectedPhotos.length===1) {
        const blob=await getPhotoBlobForZip(selectedPhotos[0]); downloadBlobFile(blob,getSinglePhotoDownloadName(selectedPhotos[0]));
      } else if (selectedPhotos.length>1) {
        setButtonLoading(downloadBtn,true,"Đang tạo ZIP...");
        try { const result=await createPhotoReportZipBlob({id:source.id,title:source.title,workOrderName:"Ảnh CV"},selectedPhotos); downloadBlobFile(result.zipBlob,result.fileName); }
        finally { setButtonLoading(downloadBtn,false); }
      }
      return;
    }
    const shareBtn=event.target.closest("[data-work-photo-share]");
    if (shareBtn) { await sharePhotoReportCollection({task:{id:`work-${source.id}`,title:source.title,workOrderName:"Ảnh CV"},photos:selectedPhotos,button:shareBtn,cacheScope:"work-selected",emptyMessage:"Vui lòng chọn ảnh CV để chia sẻ."}); return; }
    const deleteBtn=event.target.closest("[data-work-photo-delete]");
    if (deleteBtn) {
      if (!selectedPhotos.length || !window.confirm(`Xóa vĩnh viễn ${selectedPhotos.length} ảnh CV đã chọn?`)) return;
      setButtonLoading(deleteBtn,true,"Đang xóa...");
      try {
        await deleteWorkPhotoFiles(selectedPhotos);
        const keys=new Set(selectedPhotos.map((p,i)=>getPhotoStableKey(p,i)));
        const next=photos.filter((p,i)=>!state.workPhotoManagerSelectedKeys.has(getPhotoStableKey(p,i)));
        await saveWorkPhotoManagerPhotos(source,next);
        state.workPhotoManagerSelectedKeys=new Set();
        toast(`Đã xóa ${selectedPhotos.length} ảnh CV.`,"success"); renderWorkPhotoManager();
      } catch(error) { console.error(error); toast(error.message||"Không xóa được ảnh CV.","error"); setButtonLoading(deleteBtn,false); }
    }
  });
  el.addEventListener("change",event=>{
    const checkbox=event.target.closest("[data-work-photo-key]"); if(!checkbox)return;
    const next=new Set(state.workPhotoManagerSelectedKeys); checkbox.checked?next.add(checkbox.dataset.workPhotoKey):next.delete(checkbox.dataset.workPhotoKey);
    state.workPhotoManagerSelectedKeys=next; renderWorkPhotoManager();
  });
}

function openWorkPhotoManager({ rowId = null, taskId = null } = {}) {
  state.workPhotoManagerRowId = rowId || null;
  state.workPhotoManagerTaskId = taskId || null;
  state.workPhotoManagerSelectedKeys = new Set();
  renderWorkPhotoManager();
}

async function openWorkPhotoUploadPicker(rowId, button) {
  const row = els.taskRowsContainer.querySelector(`[data-row-id="${getSafeSelectorValue(rowId)}"]`);
  if (!row) return;
  const input=document.createElement("input"); input.type="file"; input.accept="image/*"; input.multiple=true; input.hidden=true; document.body.appendChild(input);
  input.addEventListener("change",async()=>{
    const files=Array.from(input.files||[]); input.remove();
    const error=validateSelectedPhotoFiles(files); if(error){toast(error,"error");return;}
    setButtonLoading(button,true,"Đang đăng...");
    try {
      const current=(taskRowWorkPhotos.get(rowId)||[]).slice();
      for(let i=0;i<files.length;i+=1){
        if(button) button.textContent=`Đang đăng ${i+1}/${files.length}...`;
        const item=await optimizePhotoFileForUpload(files[i]); const file=item.file;
        const id=makeId("work-photo"); const safe=sanitizeStorageFileName(file.name||item.originalName);
        const path=`task-work-photos/${state.user.uid}/${rowId}/${Date.now()}-${id}-${safe}`; const ref=storageRef(storage,path);
        await uploadBytes(ref,file,{contentType:file.type||"image/jpeg",customMetadata:{uploadedByUid:state.user.uid,kind:"work-instruction"}});
        const url=await getDownloadURL(ref); const now=Timestamp.fromDate(new Date());
        current.push({id,name:file.name||safe,originalName:item.originalName||file.name||safe,url,storagePath:path,contentType:file.type||"image/jpeg",size:Number(file.size||0),originalSize:Number(item.originalSize||file.size||0),optimized:Boolean(item.optimized),width:Number(item.width||0),height:Number(item.height||0),uploadedAt:now,uploadedByUid:state.user.uid,uploadedByName:state.profile?.name||state.user.email||"Admin"});
      }
      taskRowWorkPhotos.set(rowId,current); syncTaskRowWorkPhotoButtons(row); toast(`Đã đăng thành công ${files.length} ảnh CV.`,"success");
    }catch(error){console.error(error);toast(error.message||"Không đăng được ảnh CV.","error");}
    finally{setButtonLoading(button,false);}
  });
  input.click();
}

async function openTaskWorkPhotoUploadPicker(taskId, button) {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được phép đăng thêm Ảnh CV sau khi Phiếu đã được tạo.", "error");
    return;
  }

  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) {
    toast("Không tìm thấy công việc để đăng Ảnh CV.", "error");
    return;
  }

  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.multiple = true;
  input.hidden = true;
  document.body.appendChild(input);

  input.addEventListener("change", async () => {
    const files = Array.from(input.files || []);
    input.remove();
    if (!files.length) return;

    const error = validateSelectedPhotoFiles(files);
    if (error) {
      toast(error, "error");
      return;
    }

    setButtonLoading(button, true, "Đang đăng...");
    try {
      const current = getTaskWorkPhotos(task).slice();
      if (current.length + files.length > 100) {
        throw new Error(`Mỗi công việc chỉ được lưu tối đa 100 Ảnh CV. Hiện đã có ${current.length} ảnh.`);
      }

      for (let index = 0; index < files.length; index += 1) {
        if (button) button.textContent = `Đang đăng ${index + 1}/${files.length}...`;
        const item = await optimizePhotoFileForUpload(files[index]);
        const file = item.file;
        const id = makeId("work-photo");
        const safeName = sanitizeStorageFileName(file.name || item.originalName);
        const path = `task-work-photos/${state.user.uid}/${taskId}/${Date.now()}-${id}-${safeName}`;
        const ref = storageRef(storage, path);

        await uploadBytes(ref, file, {
          contentType: file.type || "image/jpeg",
          customMetadata: {
            uploadedByUid: state.user.uid,
            kind: "work-instruction",
            taskId
          }
        });

        const url = await getDownloadURL(ref);
        current.push({
          id,
          name: file.name || safeName,
          originalName: item.originalName || file.name || safeName,
          url,
          storagePath: path,
          contentType: file.type || "image/jpeg",
          size: Number(file.size || 0),
          originalSize: Number(item.originalSize || file.size || 0),
          optimized: Boolean(item.optimized),
          width: Number(item.width || 0),
          height: Number(item.height || 0),
          uploadedAt: Timestamp.fromDate(new Date()),
          uploadedByUid: state.user.uid,
          uploadedByName: state.profile?.name || state.user.email || "Admin"
        });
      }

      await updateDoc(doc(db, "tasks", taskId), {
        workPhotos: current,
        workPhotoCount: current.length,
        lastWorkPhotoUploadedAt: getLatestUploadedAtFromPhotos(current)
      });

      toast(`Đã đăng thêm thành công ${files.length} Ảnh CV.`, "success");
    } catch (uploadError) {
      console.error(uploadError);
      toast(uploadError.message || "Không đăng thêm được Ảnh CV.", "error");
    } finally {
      setButtonLoading(button, false);
    }
  }, { once: true });

  input.click();
}

function renderWorkPhotoBox(task, mode) {
  const count = getTaskWorkPhotos(task).length;
  const canUploadMore = isAdminProfile();
  if (!count && !canUploadMore) return "";

  return `<div class="work-photo-box">
    <div>
      <strong>Ảnh công việc</strong>
      <span>${count ? `${count} ảnh hướng dẫn/mẫu` : "Chưa có ảnh hướng dẫn/mẫu"}</span>
    </div>
    <div class="work-photo-box-actions">
      ${canUploadMore ? `<button class="btn success small work-photo-upload-more-btn" type="button" data-action="upload-task-work-photos" data-task-id="${escapeHtml(task.id)}"><span class="work-photo-label-desktop">+ Đăng thêm ảnh CV</span><span class="work-photo-label-mobile">+ Đăng ảnh CV</span></button>` : ""}
      ${count ? `<button class="btn ghost small work-photo-view-saved-btn" type="button" data-action="view-work-photos" data-task-id="${escapeHtml(task.id)}">Ảnh CV (${count})</button>` : ""}
    </div>
  </div>`;
}

// =========================
// Ảnh báo cáo công việc
// =========================
function resetPreparedPhotoShare() {
  state.photoShareFile = null;
  state.photoShareTaskId = null;
  state.photoShareFileName = "";
  state.photoShareCacheKey = "";
}

function getPhotoStableKey(photo, index = 0) {
  const uploadedAt = timestampToDate(photo?.uploadedAt)?.getTime() || "";
  return String(
    photo?.id
    || getStoragePathFromPhoto(photo)
    || photo?.url
    || `${photo?.name || "photo"}|${photo?.size || 0}|${uploadedAt}|${index}`
  );
}

function getSortedTaskPhotos(task) {
  return getTaskPhotos(task)
    .slice()
    .sort((a, b) => (timestampToDate(b.uploadedAt)?.getTime() || 0) - (timestampToDate(a.uploadedAt)?.getTime() || 0));
}

function getImageGalleryEntries() {
  const workOrderNames = new Map(state.workOrders.map((workOrder) => [workOrder.id, workOrder.name]));
  return (state.imageGalleryTasks || state.tasks).flatMap((task) => [
    ...getTaskPhotos(task).map((photo, index) => ({ task, photo, kind: "report", photoKey: getPhotoStableKey(photo, index) })),
    ...getTaskWorkPhotos(task).map((photo, index) => ({ task, photo, kind: "work", photoKey: getPhotoStableKey(photo, index) }))
  ]).map((entry) => {
    const uploadedAt = timestampToDate(entry.photo.uploadedAt);
    const workOrderName = getImageGalleryWorkOrderName(entry.task, workOrderNames);
    return {
      ...entry,
      key: JSON.stringify([entry.task.id, entry.kind, entry.photoKey]),
      uploadedAt,
      dateKey: toLocalDateInputValue(uploadedAt),
      uploaderName: getImageGalleryUploader(entry.photo),
      uploaderKey: getImageGalleryUploaderKey(entry.photo),
      workOrderName,
      workOrderKey: normalizeImageGalleryFilterName(workOrderName)
    };
  }).sort((left, right) => (right.uploadedAt?.getTime() || 0) - (left.uploadedAt?.getTime() || 0));
}

function getImageGalleryUploader(photo) {
  if (photo?.uploadedByName) return String(photo.uploadedByName);
  const uid = String(photo?.uploadedByUid || "");
  if (!uid) return "Không rõ người đăng";
  if (uid === state.user?.uid) return state.profile?.name || state.user?.email || uid;
  const account = [...state.employees, ...state.supervisors].find((item) => item.uid === uid || item.id === uid);
  return account?.name || account?.email || uid;
}

function normalizeImageGalleryFilterName(value) {
  return String(value || "").trim().replace(/\s+/g, " ").toLocaleLowerCase("vi-VN");
}

function getImageGalleryUploaderKey(photo) {
  const uid = String(photo?.uploadedByUid || "").trim();
  return uid ? `uid:${uid}` : `name:${normalizeImageGalleryFilterName(getImageGalleryUploader(photo))}`;
}

function getImageGalleryWorkOrderName(task, workOrderNames) {
  return String(workOrderNames.get(task?.workOrderId) || task?.workOrderName || "Phiếu công việc").trim()
    || "Phiếu công việc";
}

function syncImageGalleryFilterOptions(select, defaultLabel, options, selectedValue) {
  if (!select) return selectedValue;
  const optionMap = new Map();
  for (const { key, label } of options) {
    if (!optionMap.has(key)) optionMap.set(key, label);
  }
  const nextValue = selectedValue === "all" || optionMap.has(selectedValue) ? selectedValue : "all";
  const sorted = [...optionMap].sort((left, right) => left[1].localeCompare(right[1], "vi"));
  const html = `<option value="all">${escapeHtml(defaultLabel)}</option>`
    + sorted.map(([key, label]) => `<option value="${escapeHtml(key)}">${escapeHtml(label)}</option>`).join("");
  if (select.innerHTML !== html) select.innerHTML = html;
  select.value = nextValue;
  return nextValue;
}

function isImageGalleryEntryInDateFilter(entry) {
  const { mode, single, from, to } = state.imageGalleryDateFilter;
  if (mode === "all") return true;
  if (!entry.dateKey) return false;
  if (mode === "today") return entry.dateKey === todayInputValue();
  if (mode === "yesterday") return entry.dateKey === yesterdayInputValue();
  if (mode === "current_month") {
    const { from, to } = getMonthDateRange(0);
    return entry.dateKey >= from && entry.dateKey <= to;
  }
  if (mode === "previous_month") {
    const { from, to } = getMonthDateRange(-1);
    return entry.dateKey >= from && entry.dateKey <= to;
  }
  if (mode === "single") return Boolean(single) && entry.dateKey === single;
  if (mode === "range") return (!from || entry.dateKey >= from) && (!to || entry.dateKey <= to);
  return true;
}

function isImageGalleryEntryInCombinedFilter(entry) {
  return isImageGalleryEntryInDateFilter(entry)
    && (state.imageGalleryUploaderFilter === "all" || entry.uploaderKey === state.imageGalleryUploaderFilter)
    && (state.imageGalleryWorkOrderFilter === "all" || entry.workOrderKey === state.imageGalleryWorkOrderFilter);
}

function syncImageGalleryDateControls() {
  const mode = state.imageGalleryDateFilter.mode;
  els.imageGallerySingleDateField?.classList.toggle("hidden", mode !== "single");
  els.imageGalleryDateFromField?.classList.toggle("hidden", mode !== "range");
  els.imageGalleryDateToField?.classList.toggle("hidden", mode !== "range");
}

function renderImageGallery() {
  if (!els.imageGalleryGrid || !isAdminProfile()) return;
  syncImageGalleryDateControls();
  const allEntries = getImageGalleryEntries();
  const invalidRange = state.imageGalleryDateFilter.mode === "range"
    && state.imageGalleryDateFilter.from && state.imageGalleryDateFilter.to
    && state.imageGalleryDateFilter.from > state.imageGalleryDateFilter.to;
  const waitingForSingleDate = state.imageGalleryDateFilter.mode === "single"
    && !state.imageGalleryDateFilter.single;
  const dateEntries = invalidRange ? [] : allEntries.filter(isImageGalleryEntryInDateFilter);
  state.imageGalleryUploaderFilter = syncImageGalleryFilterOptions(
    els.imageGalleryUploaderFilter, "Tất cả người đăng",
    dateEntries.map((entry) => ({ key: entry.uploaderKey, label: entry.uploaderName })),
    state.imageGalleryUploaderFilter
  );
  state.imageGalleryWorkOrderFilter = syncImageGalleryFilterOptions(
    els.imageGalleryWorkOrderFilter, "Tất cả Phiếu công việc",
    dateEntries.map((entry) => ({ key: entry.workOrderKey, label: entry.workOrderName })),
    state.imageGalleryWorkOrderFilter
  );
  const validKeys = new Set(allEntries.map((entry) => entry.key));
  for (const key of state.imageGallerySelectedKeys) {
    if (!validKeys.has(key)) state.imageGallerySelectedKeys.delete(key);
  }
  const entries = dateEntries.filter(isImageGalleryEntryInCombinedFilter);
  state.imageGalleryEntries = entries;

  if (els.imageGallerySummary) {
    els.imageGallerySummary.textContent = invalidRange
      ? "Khoảng ngày không hợp lệ: ngày bắt đầu phải trước hoặc bằng ngày kết thúc."
      : waitingForSingleDate
        ? "Vui lòng chọn ngày để xem hình ảnh."
        : `${entries.length} ảnh đang hiển thị • ${state.imageGallerySelectedKeys.size} ảnh đã chọn (gồm cả bộ lọc khác)`;
  }
  if (els.imageGallerySelectAllBtn) {
    els.imageGallerySelectAllBtn.disabled = state.imageGalleryDeleting || state.imageGalleryDownloading || !entries.length
      || entries.every((entry) => state.imageGallerySelectedKeys.has(entry.key));
  }
  if (els.imageGalleryClearBtn) {
    els.imageGalleryClearBtn.disabled = state.imageGalleryDeleting || state.imageGalleryDownloading || !state.imageGallerySelectedKeys.size;
  }
  if (els.imageGalleryDownloadBtn) {
    els.imageGalleryDownloadBtn.disabled = state.imageGalleryDeleting || state.imageGalleryDownloading || !state.imageGallerySelectedKeys.size;
  }
  if (els.imageGalleryDeleteBtn) {
    els.imageGalleryDeleteBtn.disabled = state.imageGalleryDeleting || state.imageGalleryDownloading || !state.imageGallerySelectedKeys.size;
  }

  els.imageGalleryGrid.classList.toggle("empty-box", !entries.length);
  els.imageGalleryGrid.innerHTML = entries.length
    ? entries.map((entry, index) => {
      const { task, photo, kind, key } = entry;
      const selected = state.imageGallerySelectedKeys.has(key);
      const kindLabel = kind === "report" ? "Ảnh báo cáo" : "Ảnh công việc";
      const uploader = entry.uploaderName;
      return `<article class="image-gallery-card ${selected ? "is-selected" : ""}" data-gallery-key="${escapeHtml(key)}">
        <button class="image-gallery-card-open" type="button" data-gallery-index="${index}" aria-label="Xem ${escapeHtml(kindLabel)} của ${escapeHtml(uploader)} trong Phiếu ${escapeHtml(entry.workOrderName)}">
          <img src="${escapeHtml(photo.url)}" alt="${escapeHtml(kindLabel)}: ${escapeHtml(photo.name || task.title || "Hình ảnh")}" loading="lazy" />
          <span class="image-gallery-card-info">
            <strong>${escapeHtml(kindLabel)} · ${escapeHtml(photo.name || `Ảnh ${index + 1}`)}</strong>
            <span>Người đăng: ${escapeHtml(uploader)}</span>
            <span>Công việc: ${escapeHtml(task.title || "Không tên")}</span>
            <span>Phiếu: ${escapeHtml(entry.workOrderName)}</span>
            <span>Đăng lúc: ${escapeHtml(entry.uploadedAt ? formatFullDateTime(photo.uploadedAt) : "Không rõ")}</span>
          </span>
        </button>
        <label class="image-gallery-card-select"><input type="checkbox" data-gallery-select-key="${escapeHtml(key)}" ${selected ? "checked" : ""} ${state.imageGalleryDeleting || state.imageGalleryDownloading ? "disabled" : ""} aria-label="Chọn ${escapeHtml(kindLabel)} ${escapeHtml(photo.name || String(index + 1))}" /><span>Chọn</span></label>
      </article>`;
    }).join("")
    : (invalidRange ? "Vui lòng chọn lại khoảng ngày hợp lệ."
      : waitingForSingleDate ? "Chọn một ngày để lọc hình ảnh."
        : "Không có hình ảnh trong thời gian đã chọn.");
}

function renderImageGalleryIfOpen() {
  if (els.imageGalleryView && !els.imageGalleryView.classList.contains("hidden")) renderImageGallery();
}

function stopImageGalleryListener() {
  state.imageGalleryUnsub?.();
  state.imageGalleryUnsub = null;
  state.imageGalleryTasks = null;
}

function openImageGalleryPage() {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được mở trang Hình ảnh.", "error");
    return;
  }
  cancelAdminAutoScrollToSubmittedTask();
  setMobileTaskPanelMenuOpen(false);
  state.imageGalleryReturnScrollY = window.scrollY || 0;
  state.imageGalleryDateFilter = { mode: "today", single: "", from: "", to: "" };
  state.imageGalleryUploaderFilter = "all";
  state.imageGalleryWorkOrderFilter = "all";
  state.imageGallerySelectedKeys.clear();
  stopImageGalleryListener();
  if (els.imageGalleryDateMode) els.imageGalleryDateMode.value = "today";
  if (els.imageGalleryUploaderFilter) els.imageGalleryUploaderFilter.value = "all";
  if (els.imageGalleryWorkOrderFilter) els.imageGalleryWorkOrderFilter.value = "all";
  if (els.imageGallerySingleDate) els.imageGallerySingleDate.value = "";
  if (els.imageGalleryDateFrom) els.imageGalleryDateFrom.value = "";
  if (els.imageGalleryDateTo) els.imageGalleryDateTo.value = "";
  els.adminView?.classList.add("hidden");
  els.workTemplateView?.classList.add("hidden");
  els.employeeManagerView?.classList.add("hidden");
  els.photoReportView?.classList.add("hidden");
  els.imageGalleryView?.classList.remove("hidden");
  renderImageGallery();
  // Query không orderBy để cả Phiếu cũ chưa có createdAt vẫn được đưa vào thư viện.
  state.imageGalleryUnsub = onSnapshot(collection(db, "tasks"), (snapshot) => {
    state.imageGalleryTasks = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    renderImageGalleryIfOpen();
  }, (error) => {
    console.error("Không tải được toàn bộ ảnh trong thư viện:", error);
    toast("Không tải được toàn bộ Phiếu công việc để hiển thị hình ảnh.", "error");
  });
  window.scrollTo({ top: 0, behavior: "auto" });
}

function backFromImageGalleryPage() {
  closePhotoViewer({ restoreFocus: false });
  stopImageGalleryListener();
  els.imageGalleryView?.classList.add("hidden");
  els.adminView?.classList.remove("hidden");
  state.imageGallerySelectedKeys.clear();
  state.imageGalleryEntries = [];
  window.scrollTo({ top: state.imageGalleryReturnScrollY || 0, behavior: "auto" });
}

async function deleteSelectedImageGalleryPhotos() {
  if (!isAdminProfile() || state.imageGalleryDeleting || state.imageGalleryDownloading) return;
  const selected = getImageGalleryEntries()
    .filter((entry) => state.imageGallerySelectedKeys.has(entry.key));
  if (!selected.length) {
    toast("Vui lòng chọn ít nhất một ảnh còn tồn tại.", "error");
    return;
  }
  const confirmed = window.confirm(
    `Xóa vĩnh viễn ${selected.length} hình ảnh đã chọn?\n\n`
    + "Hình sẽ bị xóa khỏi Firebase Firestore và Firebase Storage. Nếu cùng một tệp ảnh công việc được dùng ở nhiều Phiếu hoặc lịch lặp lại, tất cả bản tham chiếu đến tệp đó cũng bị xóa. Không thể hoàn tác."
  );
  if (!confirmed) return;

  state.imageGalleryDeleting = true;
  setButtonLoading(els.imageGalleryDeleteBtn, true, "Đang xóa...");
  let deleted = 0;
  let failed = 0;
  try {
    // Không giới hạn số ảnh được chọn. Chia nhỏ lệnh gửi lên máy chủ để tránh giới hạn payload và timeout.
    for (let offset = 0; offset < selected.length; offset += 40) {
      const chunk = selected.slice(offset, offset + 40);
      if (els.imageGalleryDeleteBtn) {
        els.imageGalleryDeleteBtn.textContent = `Đang xóa ${offset + 1}-${Math.min(offset + chunk.length, selected.length)}/${selected.length}...`;
      }
      const response = await deleteGalleryPhotosCallable({ items: chunk.map((entry) => ({
        taskId: entry.task.id,
        kind: entry.kind,
        photoKey: entry.photoKey
      })) });
      const result = response.data || {};
      for (const key of [...(result.deletedKeys || []), ...(result.missingKeys || [])]) {
        state.imageGallerySelectedKeys.delete(key);
      }
      deleted += Number(result.deletedCount || 0);
      failed += Number(result.failedCount || 0);
    }
    toast(failed
      ? `Đã xóa ${deleted} ảnh. ${failed} ảnh chưa xóa được; hãy chọn và thử lại.`
      : `Đã xóa vĩnh viễn ${deleted} ảnh khỏi Phiếu và Firebase Storage.`, failed ? "warning" : "success");
  } catch (error) {
    console.error("Không xóa được ảnh trong thư viện:", error);
    toast(`${deleted} ảnh đã xóa. ${error.message || "Có lỗi khi xóa các ảnh còn lại."}`, "error");
  } finally {
    state.imageGalleryDeleting = false;
    setButtonLoading(els.imageGalleryDeleteBtn, false);
    renderImageGalleryIfOpen();
  }
}

async function downloadSelectedImageGalleryPhotos() {
  if (!isAdminProfile() || state.imageGalleryDeleting || state.imageGalleryDownloading) return;
  const selected = getImageGalleryEntries()
    .filter((entry) => state.imageGallerySelectedKeys.has(entry.key));
  if (!selected.length) {
    toast("Vui lòng chọn ít nhất một ảnh còn tồn tại để tải.", "error");
    return;
  }

  state.imageGalleryDownloading = true;
  const button = els.imageGalleryDownloadBtn;
  const label = button?.querySelector(".image-gallery-download-label");
  button?.setAttribute("aria-busy", "true");
  if (label) label.textContent = "Đang chuẩn bị...";
  renderImageGalleryIfOpen();
  try {
    const result = await createPhotoReportZipBlob(null, selected.map((entry) => entry.photo), (message) => {
      if (label) label.textContent = message;
    }, "hinh-anh-da-chon");
    downloadBlobFile(result.zipBlob, result.fileName);
    toast(
      `Đã tạo ZIP với ${result.successCount}/${result.totalCount} ảnh đã chọn.`,
      result.failedPhotos.length ? "warning" : "success"
    );
  } catch (error) {
    console.error("Không tải được ảnh đã chọn trong thư viện:", error);
    toast(error.message || "Không tạo được ZIP ảnh đã chọn.", "error");
  } finally {
    state.imageGalleryDownloading = false;
    button?.removeAttribute("aria-busy");
    if (label) label.textContent = "Tải";
    renderImageGalleryIfOpen();
  }
}

els.openImageGalleryBtn?.addEventListener("click", openImageGalleryPage);
els.backFromImageGalleryBtn?.addEventListener("click", backFromImageGalleryPage);
els.imageGalleryDateMode?.addEventListener("change", (event) => {
  state.imageGalleryDateFilter.mode = event.target.value;
  renderImageGallery();
});
els.imageGalleryUploaderFilter?.addEventListener("change", (event) => {
  state.imageGalleryUploaderFilter = event.target.value;
  renderImageGallery();
});
els.imageGalleryWorkOrderFilter?.addEventListener("change", (event) => {
  state.imageGalleryWorkOrderFilter = event.target.value;
  renderImageGallery();
});
[
  ["imageGallerySingleDate", "single"],
  ["imageGalleryDateFrom", "from"],
  ["imageGalleryDateTo", "to"]
].forEach(([elementKey, filterKey]) => {
  els[elementKey]?.addEventListener("change", (event) => {
    state.imageGalleryDateFilter[filterKey] = event.target.value;
    renderImageGallery();
  });
});
els.imageGallerySelectAllBtn?.addEventListener("click", () => {
  for (const entry of state.imageGalleryEntries || []) state.imageGallerySelectedKeys.add(entry.key);
  renderImageGallery();
});
els.imageGalleryClearBtn?.addEventListener("click", () => {
  state.imageGallerySelectedKeys.clear();
  renderImageGallery();
});
els.imageGalleryDownloadBtn?.addEventListener("click", downloadSelectedImageGalleryPhotos);
els.imageGalleryDeleteBtn?.addEventListener("click", deleteSelectedImageGalleryPhotos);
els.imageGalleryGrid?.addEventListener("change", (event) => {
  const checkbox = event.target instanceof HTMLInputElement
    ? event.target.closest("[data-gallery-select-key]") : null;
  if (!checkbox || state.imageGalleryDeleting || state.imageGalleryDownloading) return;
  if (checkbox.checked) state.imageGallerySelectedKeys.add(checkbox.dataset.gallerySelectKey);
  else state.imageGallerySelectedKeys.delete(checkbox.dataset.gallerySelectKey);
  renderImageGallery();
});
els.imageGalleryGrid?.addEventListener("click", (event) => {
  const button = event.target instanceof Element ? event.target.closest("[data-gallery-index]") : null;
  if (!button) return;
  const entries = state.imageGalleryEntries || [];
  state.photoViewerPhotos = entries.map((entry) => ({
    ...entry.photo,
    galleryKind: entry.kind === "report" ? "Ảnh báo cáo" : "Ảnh công việc",
    galleryTaskTitle: entry.task.title || "Không tên",
    galleryWorkOrderName: entry.workOrderName,
    uploadedByName: entry.uploaderName
  }));
  openPhotoViewer(Number(button.dataset.galleryIndex));
});

function syncPhotoReportSelection(photos = []) {
  const validKeys = new Set(photos.map((photo, index) => getPhotoStableKey(photo, index)));

  Array.from(state.photoReportSelectedKeys).forEach((key) => {
    if (!validKeys.has(key)) state.photoReportSelectedKeys.delete(key);
  });
}

function getSelectedPhotoReportPhotos(task) {
  const photos = getSortedTaskPhotos(task);
  return photos.filter((photo, index) => state.photoReportSelectedKeys.has(getPhotoStableKey(photo, index)));
}

function getPhotoShareCacheKey(task, photos, scope = "all") {
  const keys = photos
    .map((photo, index) => getPhotoStableKey(photo, index))
    .sort();

  return `${task?.id || "task"}::${scope}::${keys.join("|")}`;
}

function updatePhotoSelectionToolbar(task, photos = getSortedTaskPhotos(task)) {
  if (!els.photoSelectionToolbar) return;

  const isManager = isManagementProfile();
  const selectedPhotos = isManager ? getSelectedPhotoReportPhotos(task) : [];
  const selectedCount = selectedPhotos.length;
  const totalCount = photos.length;
  const canManage = isManager && totalCount > 0;
  const canDeletePhotos = hasPermission("deleteReportPhotos");

  els.photoSelectionToolbar.classList.toggle("hidden", !canManage);

  if (els.photoSelectionCount) {
    els.photoSelectionCount.textContent = selectedCount
      ? `Đã chọn ${selectedCount}/${totalCount} ảnh`
      : `Chưa chọn ảnh • Có ${totalCount} ảnh`;
  }

  if (els.photoSelectAllBtn) {
    els.photoSelectAllBtn.disabled = !canManage || selectedCount === totalCount;
  }

  if (els.photoClearSelectionBtn) {
    els.photoClearSelectionBtn.disabled = selectedCount === 0;
  }

  if (els.downloadSelectedPhotosBtn) {
    els.downloadSelectedPhotosBtn.disabled = selectedCount === 0;
  }

  if (els.shareSelectedPhotosBtn) {
    els.shareSelectedPhotosBtn.disabled = selectedCount === 0;
  }

  if (els.deleteSelectedPhotosBtn) {
    els.deleteSelectedPhotosBtn.classList.toggle("hidden", !canDeletePhotos);
    els.deleteSelectedPhotosBtn.disabled = !canDeletePhotos || selectedCount === 0;
  }
}

function setPhotoReportSelection(keys) {
  state.photoReportSelectedKeys = new Set(keys);
  resetPreparedPhotoShare();

  els.photoReportGrid?.querySelectorAll("[data-photo-key]").forEach((card) => {
    const key = String(card.dataset.photoKey || "");
    const checked = state.photoReportSelectedKeys.has(key);
    card.classList.toggle("is-selected", checked);

    const checkbox = card.querySelector("[data-photo-select-key]");
    if (checkbox) checkbox.checked = checked;

    const label = card.querySelector(".photo-report-select");
    label?.classList.toggle("is-checked", checked);
  });

  const task = state.tasks.find((item) => item.id === state.photoReportTaskId);
  updatePhotoSelectionToolbar(task);
}

function clearPhotoReportSelection() {
  setPhotoReportSelection([]);
}

function hideMainContentForPhotoReport() {
  els.adminView?.classList.add("hidden");
  els.employeeView?.classList.add("hidden");
  els.workTemplateView?.classList.add("hidden");
  els.employeeManagerView?.classList.add("hidden");
}

function closePhotoReportModal() {
  backFromPhotoReportPage();
}

function getPhotoReportReturnButton(taskId) {
  if (!taskId) return null;

  const safeTaskId = getSafeSelectorValue(taskId);
  return document.querySelector(
    `[data-action="view-task-photos"][data-task-id="${safeTaskId}"]`
  );
}

function restorePhotoReportOrigin(taskId, savedScrollY) {
  const fallbackScrollY = Math.max(0, Number(savedScrollY) || 0);

  // Khôi phục ngay đúng vị trí cuộn trước khi mở trang ảnh.
  window.scrollTo({ top: fallbackScrollY, left: 0, behavior: "auto" });

  // Chờ dashboard hiện lại và trình duyệt hoàn tất bố cục. Nếu dữ liệu vừa
  // cập nhật làm vị trí thay đổi, ưu tiên đưa đúng nút “Xem hình” trở lại màn hình.
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      const returnButton = getPhotoReportReturnButton(taskId);
      const returnCard = returnButton?.closest?.("[data-task-card]");
      const returnTarget = returnCard || returnButton;

      if (!returnTarget) {
        window.scrollTo({ top: fallbackScrollY, left: 0, behavior: "auto" });
        return;
      }

      const rect = returnTarget.getBoundingClientRect();
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
      const isVisible = rect.bottom > 0 && rect.top < viewportHeight;

      if (!isVisible) {
        returnTarget.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
      }

      returnCard?.classList.add("notification-jump-highlight");
      window.setTimeout(() => {
        returnCard?.classList.remove("notification-jump-highlight");
      }, 2200);

      returnButton?.focus?.({ preventScroll: true });
    });
  });
}

function backFromPhotoReportPage() {
  const returnView = state.photoReportReturnView;
  const returnTaskId = state.photoReportReturnTaskId || state.photoReportTaskId;
  const returnScrollY = state.photoReportReturnScrollY;

  closePhotoViewer({ restoreFocus: false });
  clearPhotoReportSelection();
  state.photoReportTaskId = null;
  state.photoViewerPhotos = [];
  state.photoViewerIndex = -1;
  if (els.photoReportGrid) els.photoReportGrid.innerHTML = "";
  resetPreparedPhotoShare();
  els.photoSelectionToolbar?.classList.add("hidden");
  els.downloadPhotoZipBtn?.classList.add("hidden");
  if (els.downloadPhotoZipBtn) els.downloadPhotoZipBtn.disabled = false;
  els.sharePhotoReportBtn?.classList.add("hidden");
  if (els.sharePhotoReportBtn) els.sharePhotoReportBtn.disabled = false;
  els.photoReportView?.classList.add("hidden");
  els.photoReportModal?.classList.add("hidden");

  if (returnView === "employee") {
    els.employeeView?.classList.remove("hidden");
  } else {
    els.adminView?.classList.remove("hidden");
  }

  state.photoReportReturnView = null;
  state.photoReportReturnTaskId = null;
  state.photoReportReturnScrollY = 0;

  restorePhotoReportOrigin(returnTaskId, returnScrollY);
}

$$('[data-close-photo-modal]').forEach((button) => {
  button.addEventListener("click", closePhotoReportModal);
});

els.backFromPhotoReportBtn?.addEventListener("click", backFromPhotoReportPage);
els.downloadPhotoZipBtn?.addEventListener("click", async () => {
  await downloadCurrentPhotoReportZip();
});

els.sharePhotoReportBtn?.addEventListener("click", async () => {
  await shareCurrentPhotoReport();
});

els.photoSelectAllBtn?.addEventListener("click", () => {
  const task = state.tasks.find((item) => item.id === state.photoReportTaskId);
  const photos = getSortedTaskPhotos(task);
  setPhotoReportSelection(photos.map((photo, index) => getPhotoStableKey(photo, index)));
});

els.photoClearSelectionBtn?.addEventListener("click", clearPhotoReportSelection);

els.downloadSelectedPhotosBtn?.addEventListener("click", async () => {
  await downloadSelectedPhotoReportPhotos();
});

els.shareSelectedPhotosBtn?.addEventListener("click", async () => {
  await shareSelectedPhotoReportPhotos();
});

els.deleteSelectedPhotosBtn?.addEventListener("click", async () => {
  await deleteSelectedPhotoReportPhotos();
});

// Trình xem ảnh toàn màn hình (Lightbox/Gallery)
let photoViewerPreviousFocus = null;
let photoViewerTouchStart = null;
let photoViewerPendingSlideDirection = 0;
let photoViewerTransitionLocked = false;
let photoViewerTransitionTimer = null;
let photoViewerViewportRefreshTimer = null;

const PHOTO_VIEWER_ENTER_NEXT_CLASS = "is-entering-next";
const PHOTO_VIEWER_ENTER_PREVIOUS_CLASS = "is-entering-previous";
const PHOTO_VIEWER_GHOST_CLASS = "photo-viewer-image-ghost";
const PHOTO_VIEWER_TRANSITION_MS = 320;

function isPhotoViewerOpen() {
  return Boolean(els.photoViewer && !els.photoViewer.classList.contains("hidden"));
}

function getCurrentPhotoViewerPhoto() {
  return state.photoViewerPhotos[state.photoViewerIndex] || null;
}

function shouldReducePhotoViewerMotion() {
  return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}

function removePhotoViewerGhosts() {
  els.photoViewerStage
    ?.querySelectorAll(`.${PHOTO_VIEWER_GHOST_CLASS}`)
    .forEach((ghost) => ghost.remove());
}

function clearPhotoViewerIncomingClasses() {
  els.photoViewerImage?.classList.remove(
    PHOTO_VIEWER_ENTER_NEXT_CLASS,
    PHOTO_VIEWER_ENTER_PREVIOUS_CLASS
  );
}

function unlockPhotoViewerTransition() {
  if (photoViewerTransitionTimer) {
    window.clearTimeout(photoViewerTransitionTimer);
    photoViewerTransitionTimer = null;
  }

  photoViewerTransitionLocked = false;
  clearPhotoViewerIncomingClasses();
  removePhotoViewerGhosts();
}

function resetPhotoViewerTransition() {
  photoViewerPendingSlideDirection = 0;
  unlockPhotoViewerTransition();
}

function refreshPhotoViewerAfterViewportChange() {
  if (!isPhotoViewerOpen()) return;

  if (photoViewerViewportRefreshTimer) {
    window.clearTimeout(photoViewerViewportRefreshTimer);
  }

  photoViewerViewportRefreshTimer = window.setTimeout(() => {
    photoViewerViewportRefreshTimer = null;
    photoViewerTouchStart = null;
    resetPhotoViewerTransition();

    // Buộc trình duyệt tính lại kích thước vùng ảnh sau khi xoay màn hình.
    // Hữu ích với Safari iOS và một số WebView Android có Visual Viewport cập nhật chậm.
    if (els.photoViewerStage) {
      void els.photoViewerStage.offsetHeight;
    }
  }, 80);
}

function createPhotoViewerOutgoingGhost(direction) {
  const image = els.photoViewerImage;
  const wrap = image?.parentElement;

  if (!image || !wrap || !image.currentSrc || !image.complete || !image.naturalWidth) return;

  removePhotoViewerGhosts();

  const imageRect = image.getBoundingClientRect();
  const wrapRect = wrap.getBoundingClientRect();
  if (!imageRect.width || !imageRect.height) return;

  const ghost = image.cloneNode(false);
  ghost.removeAttribute("id");
  ghost.removeAttribute("aria-describedby");
  ghost.classList.remove(PHOTO_VIEWER_ENTER_NEXT_CLASS, PHOTO_VIEWER_ENTER_PREVIOUS_CLASS);
  ghost.classList.add(
    PHOTO_VIEWER_GHOST_CLASS,
    direction > 0 ? "is-leaving-next" : "is-leaving-previous"
  );
  ghost.setAttribute("aria-hidden", "true");

  Object.assign(ghost.style, {
    left: `${imageRect.left - wrapRect.left}px`,
    top: `${imageRect.top - wrapRect.top}px`,
    width: `${imageRect.width}px`,
    height: `${imageRect.height}px`
  });

  wrap.appendChild(ghost);
  ghost.addEventListener("animationend", () => ghost.remove(), { once: true });
  window.setTimeout(() => ghost.remove(), PHOTO_VIEWER_TRANSITION_MS + 180);
}

function runPhotoViewerIncomingAnimation(direction) {
  const image = els.photoViewerImage;
  if (!image || !direction || shouldReducePhotoViewerMotion()) {
    unlockPhotoViewerTransition();
    return;
  }

  clearPhotoViewerIncomingClasses();
  // Buộc trình duyệt ghi nhận trạng thái ban đầu trước khi thêm animation mới.
  void image.offsetWidth;

  const animationClass = direction > 0
    ? PHOTO_VIEWER_ENTER_NEXT_CLASS
    : PHOTO_VIEWER_ENTER_PREVIOUS_CLASS;

  image.classList.add(animationClass);
  image.addEventListener("animationend", unlockPhotoViewerTransition, { once: true });

  photoViewerTransitionTimer = window.setTimeout(
    unlockPhotoViewerTransition,
    PHOTO_VIEWER_TRANSITION_MS + 180
  );
}

function preloadPhotoViewerNeighbors() {
  const neighborIndexes = [state.photoViewerIndex - 1, state.photoViewerIndex + 1];

  neighborIndexes.forEach((index) => {
    const photo = state.photoViewerPhotos[index];
    if (!photo?.url) return;
    const image = new Image();
    image.src = photo.url;
  });
}

function updatePhotoViewerContent(options = {}) {
  const { slideDirection = 0 } = options;
  const photo = getCurrentPhotoViewerPhoto();
  const total = state.photoViewerPhotos.length;

  if (!photo || !total) {
    closePhotoViewer();
    return;
  }

  const displayName = photo.name || `Ảnh ${state.photoViewerIndex + 1}`;
  const uploader = photo.uploadedByName || "Nhân viên";
  const uploadedAt = formatFullDateTime(photo.uploadedAt);
  const sizeText = formatFileSize(photo.size);
  els.photoViewer?.classList.toggle("is-gallery-photo", Boolean(photo.galleryKind));

  if (els.photoViewerCounter) {
    els.photoViewerCounter.textContent = `Ảnh ${state.photoViewerIndex + 1} / ${total}`;
  }

  if (els.photoViewerName) {
    els.photoViewerName.textContent = displayName;
  }

  const invalidPhoto = isInvalidReportPhoto(photo);
  const capturedAtText = photo.capturedAt ? formatFullDateTime(photo.capturedAt) : "";

  if (els.photoViewerMeta) {
    const captureText = capturedAtText ? ` • Chụp lúc ${capturedAtText}` : "";
    els.photoViewerMeta.textContent = photo.galleryKind
      ? `Người đăng: ${uploader} • Mục: ${photo.galleryKind} • Công việc: ${photo.galleryTaskTitle} • Phiếu: ${photo.galleryWorkOrderName} • Đăng lúc: ${uploadedAt} • ${sizeText}${captureText}`
      : `${uploader} • ${uploadedAt} • ${sizeText}${captureText}`;
  }

  els.photoViewerStage?.classList.toggle("is-pre-assignment-photo", invalidPhoto);

  if (els.photoViewerOpenOriginal) {
    els.photoViewerOpenOriginal.href = photo.url;
    els.photoViewerOpenOriginal.setAttribute("aria-label", `Mở ảnh gốc ${displayName} trong tab mới`);
  }

  if (els.photoViewerImage) {
    clearPhotoViewerIncomingClasses();
    photoViewerPendingSlideDirection = slideDirection;
    els.photoViewerStage?.classList.add("is-loading");
    els.photoViewerImage.removeAttribute("src");
    els.photoViewerImage.alt = displayName;
    els.photoViewerImage.src = photo.url;
  }

  if (els.photoViewerPrevBtn) {
    const isFirst = state.photoViewerIndex <= 0;
    els.photoViewerPrevBtn.disabled = isFirst;
    els.photoViewerPrevBtn.setAttribute("aria-disabled", String(isFirst));
  }

  if (els.photoViewerNextBtn) {
    const isLast = state.photoViewerIndex >= total - 1;
    els.photoViewerNextBtn.disabled = isLast;
    els.photoViewerNextBtn.setAttribute("aria-disabled", String(isLast));
  }

  preloadPhotoViewerNeighbors();
}

function navigatePhotoViewerTo(targetIndex, direction = 0) {
  const nextIndex = Number(targetIndex);
  const total = state.photoViewerPhotos.length;

  if (!Number.isInteger(nextIndex) || nextIndex < 0 || nextIndex >= total) return;
  if (nextIndex === state.photoViewerIndex || photoViewerTransitionLocked) return;

  const resolvedDirection = direction || (nextIndex > state.photoViewerIndex ? 1 : -1);
  const useAnimation = !shouldReducePhotoViewerMotion();

  if (useAnimation) {
    photoViewerTransitionLocked = true;
    createPhotoViewerOutgoingGhost(resolvedDirection);
  } else {
    resetPhotoViewerTransition();
  }

  state.photoViewerIndex = nextIndex;
  updatePhotoViewerContent({ slideDirection: useAnimation ? resolvedDirection : 0 });
}

function openPhotoViewer(index) {
  const nextIndex = Number(index);
  if (!Number.isInteger(nextIndex) || nextIndex < 0 || nextIndex >= state.photoViewerPhotos.length) return;

  if (!isPhotoViewerOpen()) {
    photoViewerPreviousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }

  resetPhotoViewerTransition();
  state.photoViewerIndex = nextIndex;
  els.photoViewer?.classList.remove("hidden");
  els.photoViewer?.setAttribute("aria-hidden", "false");
  document.documentElement.classList.add("photo-viewer-open");
  document.body.classList.add("photo-viewer-open");
  updatePhotoViewerContent();

  window.requestAnimationFrame(() => {
    els.photoViewerCloseBtn?.focus({ preventScroll: true });
  });
}

function closePhotoViewer(options = {}) {
  const { restoreFocus = true } = options;
  if (!els.photoViewer) return;

  const wasOpen = isPhotoViewerOpen();
  els.photoViewer.classList.add("hidden");
  els.photoViewer.classList.remove("is-gallery-photo");
  els.photoViewer.setAttribute("aria-hidden", "true");
  document.documentElement.classList.remove("photo-viewer-open");
  document.body.classList.remove("photo-viewer-open");
  els.photoViewerStage?.classList.remove("is-loading");
  els.photoViewerImage?.removeAttribute("src");
  photoViewerTouchStart = null;

  if (photoViewerViewportRefreshTimer) {
    window.clearTimeout(photoViewerViewportRefreshTimer);
    photoViewerViewportRefreshTimer = null;
  }

  resetPhotoViewerTransition();

  if (wasOpen && restoreFocus && photoViewerPreviousFocus?.isConnected) {
    photoViewerPreviousFocus.focus({ preventScroll: true });
  }

  photoViewerPreviousFocus = null;
}

function showPreviousPhotoViewerImage() {
  navigatePhotoViewerTo(state.photoViewerIndex - 1, -1);
}

function showNextPhotoViewerImage() {
  navigatePhotoViewerTo(state.photoViewerIndex + 1, 1);
}

els.photoReportGrid?.addEventListener("click", (event) => {
  const target = event.target instanceof Element
    ? event.target.closest("[data-photo-viewer-index]")
    : null;
  if (!target) return;

  event.preventDefault();
  openPhotoViewer(Number(target.dataset.photoViewerIndex));
});

els.photoReportGrid?.addEventListener("change", (event) => {
  const checkbox = event.target instanceof HTMLInputElement
    ? event.target.closest("[data-photo-select-key]")
    : null;

  if (!checkbox || !isManagementProfile()) return;

  const key = String(checkbox.dataset.photoSelectKey || "");
  if (!key) return;

  const nextKeys = new Set(state.photoReportSelectedKeys);
  if (checkbox.checked) {
    nextKeys.add(key);
  } else {
    nextKeys.delete(key);
  }

  setPhotoReportSelection(nextKeys);
});

els.photoViewerPrevBtn?.addEventListener("click", showPreviousPhotoViewerImage);
els.photoViewerNextBtn?.addEventListener("click", showNextPhotoViewerImage);

$$('[data-close-photo-viewer]').forEach((button) => {
  button.addEventListener("click", () => closePhotoViewer());
});

els.photoViewerImage?.addEventListener("load", () => {
  els.photoViewerStage?.classList.remove("is-loading");

  const direction = photoViewerPendingSlideDirection;
  photoViewerPendingSlideDirection = 0;

  if (direction) {
    window.requestAnimationFrame(() => runPhotoViewerIncomingAnimation(direction));
  } else {
    unlockPhotoViewerTransition();
  }
});

els.photoViewerImage?.addEventListener("error", () => {
  els.photoViewerStage?.classList.remove("is-loading");
  resetPhotoViewerTransition();
  toast("Không tải được ảnh này. Bạn có thể bấm “Mở ảnh gốc” để thử lại.", "error");
});

els.photoViewerStage?.addEventListener("touchstart", (event) => {
  if (event.touches.length !== 1 || photoViewerTransitionLocked) {
    photoViewerTouchStart = null;
    return;
  }

  const touch = event.touches[0];
  photoViewerTouchStart = {
    x: touch.clientX,
    y: touch.clientY,
    time: Date.now()
  };
}, { passive: true });

els.photoViewerStage?.addEventListener("touchend", (event) => {
  if (!photoViewerTouchStart || event.changedTouches.length !== 1) return;

  const touch = event.changedTouches[0];
  const deltaX = touch.clientX - photoViewerTouchStart.x;
  const deltaY = touch.clientY - photoViewerTouchStart.y;
  const elapsed = Date.now() - photoViewerTouchStart.time;
  photoViewerTouchStart = null;

  const isHorizontalSwipe = Math.abs(deltaX) >= 48
    && Math.abs(deltaX) > Math.abs(deltaY) * 1.2
    && elapsed <= 900;

  if (!isHorizontalSwipe) return;
  if (deltaX < 0) {
    showNextPhotoViewerImage();
  } else {
    showPreviousPhotoViewerImage();
  }
}, { passive: true });

els.photoViewerStage?.addEventListener("touchcancel", () => {
  photoViewerTouchStart = null;
}, { passive: true });

window.addEventListener("resize", refreshPhotoViewerAfterViewportChange, { passive: true });
window.addEventListener("orientationchange", refreshPhotoViewerAfterViewportChange, { passive: true });
window.visualViewport?.addEventListener("resize", refreshPhotoViewerAfterViewportChange, { passive: true });

document.addEventListener("keydown", (event) => {
  if (!isPhotoViewerOpen()) return;

  if (event.key === "Escape") {
    event.preventDefault();
    closePhotoViewer();
    return;
  }

  if (event.key === "ArrowLeft") {
    event.preventDefault();
    showPreviousPhotoViewerImage();
    return;
  }

  if (event.key === "ArrowRight") {
    event.preventDefault();
    showNextPhotoViewerImage();
    return;
  }

  if (event.key === "Home") {
    event.preventDefault();
    navigatePhotoViewerTo(0, -1);
    return;
  }

  if (event.key === "End") {
    event.preventDefault();
    navigatePhotoViewerTo(Math.max(0, state.photoViewerPhotos.length - 1), 1);
  }
});

const PHOTO_ZIP_DOWNLOAD_TIMEOUT_MS = 20000;
const PHOTO_ZIP_FAST_PARALLEL_LIMIT = 6;

function withPhotoDownloadTimeout(promise, timeoutMs, message) {
  let timeoutId;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = window.setTimeout(() => {
      reject(new Error(message || "Tải ảnh quá lâu, hệ thống sẽ thử cách khác."));
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    window.clearTimeout(timeoutId);
  });
}

function assertUsablePhotoBlob(blob) {
  if (!(blob instanceof Blob)) {
    throw new Error("Dữ liệu tải về không phải file ảnh.");
  }

  if (Number(blob.size || 0) <= 0) {
    throw new Error("File ảnh tải về bị rỗng.");
  }

  return blob;
}

function extractDownloadTokenFromUrl(url) {
  try {
    return new URL(String(url || "")).searchParams.get("token") || "";
  } catch (_) {
    return "";
  }
}

function ensureFirebaseMediaUrl(url) {
  if (!url) return "";

  try {
    const parsed = new URL(String(url));

    // Link Firebase Storage chuẩn cần alt=media để trả về nội dung ảnh thay vì metadata.
    if (parsed.hostname.includes("firebasestorage.googleapis.com") && !parsed.searchParams.has("alt")) {
      parsed.searchParams.set("alt", "media");
    }

    return parsed.toString();
  } catch (_) {
    return String(url || "");
  }
}

function getStorageBucketName() {
  return firebaseConfig.storageBucket || app?.options?.storageBucket || "";
}

function buildFirebaseStorageMediaUrl(storagePath, token = "") {
  const bucket = getStorageBucketName();
  if (!bucket || !storagePath) return "";

  const url = new URL(`https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket)}/o/${encodeURIComponent(storagePath)}`);
  url.searchParams.set("alt", "media");
  if (token) url.searchParams.set("token", token);
  return url.toString();
}

async function fetchPhotoBlobByUrl(url, options = {}) {
  const finalUrl = ensureFirebaseMediaUrl(url);
  if (!finalUrl) throw new Error("Ảnh không có link tải.");

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), PHOTO_ZIP_DOWNLOAD_TIMEOUT_MS);

  try {
    const response = await fetch(finalUrl, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      cache: "no-store",
      redirect: "follow",
      signal: controller.signal,
      headers: options.headers || undefined
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const blob = assertUsablePhotoBlob(await response.blob());
    const type = String(blob.type || "").toLowerCase();
    if (type && !type.startsWith("image/") && !type.includes("octet-stream")) {
      console.warn("File tải về không có content-type ảnh:", type);
    }
    return blob;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function xhrPhotoBlobByUrl(url) {
  const finalUrl = ensureFirebaseMediaUrl(url);
  if (!finalUrl) throw new Error("Ảnh không có link tải.");

  return await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", finalUrl, true);
    xhr.responseType = "blob";
    xhr.timeout = PHOTO_ZIP_DOWNLOAD_TIMEOUT_MS;
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(assertUsablePhotoBlob(xhr.response));
        } catch (error) {
          reject(error);
        }
      } else {
        reject(new Error(`XHR HTTP ${xhr.status}`));
      }
    };
    xhr.onerror = () => reject(new Error("XHR bị trình duyệt chặn hoặc lỗi mạng."));
    xhr.ontimeout = () => reject(new Error("XHR tải ảnh quá lâu."));
    xhr.send();
  });
}

async function imageElementToBlobByUrl(url) {
  const finalUrl = ensureFirebaseMediaUrl(url);
  if (!finalUrl) throw new Error("Ảnh không có link tải.");

  return await new Promise((resolve, reject) => {
    const img = new Image();
    const timeoutId = window.setTimeout(() => {
      img.onload = null;
      img.onerror = null;
      reject(new Error("Image tải ảnh quá lâu."));
    }, PHOTO_ZIP_DOWNLOAD_TIMEOUT_MS);

    img.crossOrigin = "anonymous";
    img.referrerPolicy = "no-referrer";
    img.onload = () => {
      try {
        window.clearTimeout(timeoutId);
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx || !canvas.width || !canvas.height) {
          throw new Error("Không tạo được canvas ảnh.");
        }
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((blob) => {
          try {
            resolve(assertUsablePhotoBlob(blob));
          } catch (error) {
            reject(error);
          }
        }, "image/jpeg", 0.95);
      } catch (error) {
        reject(error);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timeoutId);
      reject(new Error("Image không tải được ảnh."));
    };
    img.src = finalUrl;
  });
}


async function getPhotoBlobByStorageGetBytes(storagePath) {
  if (!storagePath) throw new Error("Ảnh không có storagePath.");

  const bytes = await withPhotoDownloadTimeout(
    getBytes(storageRef(storage, storagePath), 50 * 1024 * 1024),
    PHOTO_ZIP_DOWNLOAD_TIMEOUT_MS,
    "Firebase Storage getBytes tải ảnh quá lâu."
  );

  if (!bytes || !bytes.byteLength) {
    throw new Error("Firebase Storage getBytes trả về dữ liệu rỗng.");
  }

  return assertUsablePhotoBlob(new Blob([bytes], { type: "image/jpeg" }));
}

async function getPhotoBlobByStorageSdk(storagePath) {
  if (!storagePath) throw new Error("Ảnh không có storagePath.");

  return assertUsablePhotoBlob(await withPhotoDownloadTimeout(
    getBlob(storageRef(storage, storagePath)),
    PHOTO_ZIP_DOWNLOAD_TIMEOUT_MS,
    "Firebase Storage SDK tải ảnh quá lâu."
  ));
}

async function getFreshPhotoUrlFromStorage(storagePath) {
  if (!storagePath) throw new Error("Ảnh không có storagePath.");

  return await withPhotoDownloadTimeout(
    getDownloadURL(storageRef(storage, storagePath)),
    PHOTO_ZIP_DOWNLOAD_TIMEOUT_MS,
    "Không lấy được link ảnh mới từ Firebase Storage."
  );
}

async function getCurrentFirebaseIdToken() {
  try {
    return await withPhotoDownloadTimeout(
      auth.currentUser?.getIdToken?.() || Promise.resolve(""),
      8000,
      "Không lấy được token đăng nhập để tải ảnh."
    );
  } catch (error) {
    console.warn("Không lấy được Firebase ID token", error);
    return "";
  }
}

async function firstSuccessfulPhotoDownload(attempts) {
  const errors = [];

  for (const attempt of attempts) {
    try {
      const blob = await attempt.run();
      return assertUsablePhotoBlob(blob);
    } catch (error) {
      const message = `${attempt.name}: ${error?.message || String(error)}`;
      errors.push(message);
      console.warn("Một cách tải ảnh bị lỗi, thử cách tiếp theo:", message, error);
    }
  }

  throw new Error(errors.join(" | ") || "Không tải được ảnh.");
}

async function getPhotoBlobForZip(photo) {
  const storagePath = getStoragePathFromPhoto(photo);
  const url = ensureFirebaseMediaUrl(String(photo?.url || ""));
  const token = extractDownloadTokenFromUrl(url);
  const mediaUrlFromPath = storagePath ? buildFirebaseStorageMediaUrl(storagePath, token) : "";
  const errors = [];

  const tryDownload = async (label, runner) => {
    try {
      return assertUsablePhotoBlob(await runner());
    } catch (error) {
      const message = `${label}: ${error?.message || String(error)}`;
      errors.push(message);
      console.warn("Một cách tải ảnh bị lỗi, thử cách tiếp theo:", message, error);
      return null;
    }
  };

  // Sau khi bucket đã cấu hình CORS, cách nhanh nhất là tải trực tiếp URL đã lưu.
  // Chỉ khi URL lỗi mới thử các cách dự phòng để không làm chậm toàn bộ quá trình tạo ZIP.
  if (url) {
    const blob = await tryDownload("URL ảnh đã lưu", () => fetchPhotoBlobByUrl(url));
    if (blob) return blob;
  }

  if (mediaUrlFromPath && mediaUrlFromPath !== url) {
    const blob = await tryDownload("URL tạo từ storagePath", () => fetchPhotoBlobByUrl(mediaUrlFromPath));
    if (blob) return blob;
  }

  if (storagePath) {
    const bytesBlob = await tryDownload("Firebase Storage SDK getBytes", () => getPhotoBlobByStorageGetBytes(storagePath));
    if (bytesBlob) return bytesBlob;

    const sdkBlob = await tryDownload("Firebase Storage SDK getBlob", () => getPhotoBlobByStorageSdk(storagePath));
    if (sdkBlob) return sdkBlob;

    const freshUrl = await getFreshPhotoUrlFromStorage(storagePath).catch((error) => {
      errors.push(`Không lấy được URL mới: ${error?.message || String(error)}`);
      return "";
    });

    if (freshUrl && freshUrl !== url && freshUrl !== mediaUrlFromPath) {
      const blob = await tryDownload("URL mới từ Firebase", () => fetchPhotoBlobByUrl(freshUrl));
      if (blob) return blob;

      const xhrBlob = await tryDownload("URL mới từ Firebase bằng XHR", () => xhrPhotoBlobByUrl(freshUrl));
      if (xhrBlob) return xhrBlob;
    }
  }

  throw new Error(errors.join(" | ") || "Không tải được ảnh.");
}
function getPhotoReportZipMeta(task, zipBaseName = "") {
  const folderName = sanitizeStorageFileName(zipBaseName || `anh-bao-cao-${task?.title || task?.id || "cong-viec"}`);
  const fileName = sanitizeStorageFileName(`${folderName}-${new Date().toISOString().slice(0, 10)}.zip`);
  return { folderName, fileName };
}

async function createPhotoReportZipBlob(task, photos, onProgress = null, zipBaseName = "") {
  const JSZip = await loadJsZipWhenNeeded();
  const zip = new JSZip();
  const { folderName, fileName } = getPhotoReportZipMeta(task, zipBaseName);
  const folder = zip.folder(folderName) || zip;
  const usedNames = new Set();
  const failedPhotos = [];
  const downloadedFiles = new Array(photos.length);
  let nextIndex = 0;
  let finishedCount = 0;
  let successCount = 0;
  const parallelLimit = Math.max(1, Math.min(PHOTO_ZIP_FAST_PARALLEL_LIMIT, photos.length));

  const updateProgress = (message) => {
    if (typeof onProgress === "function") onProgress(message);
  };

  const worker = async () => {
    while (nextIndex < photos.length) {
      const index = nextIndex;
      nextIndex += 1;
      const photo = photos[index];

      try {
        const blob = await getPhotoBlobForZip(photo);
        const photoName = photo.name || `anh-bao-cao-${index + 1}.jpg`;
        const fileNameInZip = makeUniqueZipFileName(usedNames, `${String(index + 1).padStart(2, "0")}-${photoName}`);
        downloadedFiles[index] = { fileName: fileNameInZip, blob };
        successCount += 1;
      } catch (error) {
        console.error("Không tải được ảnh để nén ZIP", photo, error);
        failedPhotos.push(`${photo.name || `Ảnh ${index + 1}`}: ${error?.message || "Không rõ lỗi"}`);
      } finally {
        finishedCount += 1;
        updateProgress(`Đang tải ${finishedCount}/${photos.length}...`);
        await new Promise((resolve) => window.requestAnimationFrame(resolve));
      }
    }
  };

  updateProgress(`Đang tải 0/${photos.length}...`);
  await Promise.all(Array.from({ length: parallelLimit }, () => worker()));

  if (!successCount) {
    throw new Error("Không tải được ảnh nào để tạo file ZIP. Hãy kiểm tra CORS của bucket và Storage Rules.");
  }

  downloadedFiles.forEach((file) => {
    if (!file) return;
    // Ảnh JPG/PNG đã được nén sẵn, dùng STORE để gom file nhanh hơn thay vì nén lại.
    folder.file(file.fileName, file.blob, { binary: true, compression: "STORE" });
  });

  if (failedPhotos.length) {
    folder.file("anh-khong-tai-duoc.txt", failedPhotos.join("\n"), { compression: "STORE" });
  }

  updateProgress("Đang tạo ZIP 0%...");
  const zipBlob = await zip.generateAsync(
    { type: "blob", compression: "STORE", streamFiles: true },
    (metadata) => {
      updateProgress(`Đang tạo ZIP ${Math.round(metadata.percent || 0)}%...`);
    }
  );

  return {
    zipBlob,
    fileName,
    successCount,
    totalCount: photos.length,
    failedPhotos
  };
}

async function downloadCurrentPhotoReportZip() {
  if (!isManagementProfile()) {
    toast("Tài khoản này không được tải toàn bộ ảnh báo cáo.", "error");
    return;
  }

  const task = state.tasks.find((item) => item.id === state.photoReportTaskId);
  const photos = getTaskPhotos(task);

  if (!task || !photos.length) {
    toast("Không có ảnh báo cáo để tải.", "error");
    return;
  }

  const button = els.downloadPhotoZipBtn;
  setButtonLoading(button, true, "Đang chuẩn bị...");

  try {
    const result = await createPhotoReportZipBlob(task, photos, (message) => {
      if (button) button.textContent = message;
    });

    downloadBlobFile(result.zipBlob, result.fileName);
    toast(`Đã tạo file ZIP với ${result.successCount}/${result.totalCount} hình.`, result.failedPhotos.length ? "warning" : "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không tạo được file ZIP ảnh báo cáo.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

function getSinglePhotoDownloadName(photo, index = 0) {
  const rawName = sanitizeStorageFileName(photo?.name || `anh-bao-cao-${index + 1}.jpg`);
  if (/\.[a-zA-Z0-9]{2,5}$/.test(rawName)) return rawName;

  const type = String(photo?.contentType || "").toLowerCase();
  if (type.includes("png")) return `${rawName}.png`;
  if (type.includes("webp")) return `${rawName}.webp`;
  if (type.includes("heic") || type.includes("heif")) return `${rawName}.heic`;
  return `${rawName}.jpg`;
}

async function downloadSelectedPhotoReportPhotos() {
  if (!isManagementProfile()) {
    toast("Tài khoản này không được tải các ảnh đã chọn.", "error");
    return;
  }

  const task = state.tasks.find((item) => item.id === state.photoReportTaskId);
  const photos = getSelectedPhotoReportPhotos(task);

  if (!task || !photos.length) {
    toast("Vui lòng chọn ít nhất một ảnh để tải.", "error");
    return;
  }

  const button = els.downloadSelectedPhotosBtn;
  setButtonLoading(button, true, "Đang chuẩn bị...");

  try {
    if (photos.length === 1) {
      const blob = await getPhotoBlobForZip(photos[0]);
      downloadBlobFile(blob, getSinglePhotoDownloadName(photos[0]));
      toast("Đã tải ảnh được chọn.", "success");
      return;
    }

    const result = await createPhotoReportZipBlob(task, photos, (message) => {
      if (button) button.textContent = message;
    });

    downloadBlobFile(result.zipBlob, result.fileName);
    toast(
      `Đã tải ${result.successCount}/${result.totalCount} ảnh được chọn trong file ZIP.`,
      result.failedPhotos.length ? "warning" : "success"
    );
  } catch (error) {
    console.error(error);
    toast(error.message || "Không tải được các ảnh đã chọn.", "error");
  } finally {
    setButtonLoading(button, false);
    updatePhotoSelectionToolbar(task);
  }
}

function getLatestUploadedAtFromPhotos(photos = []) {
  return photos.reduce((latest, photo) => {
    const currentMs = timestampToDate(photo?.uploadedAt)?.getTime() || 0;
    const latestMs = timestampToDate(latest)?.getTime() || 0;
    return currentMs > latestMs ? photo.uploadedAt : latest;
  }, null);
}

async function deleteSelectedPhotoReportPhotos() {
  if (!requirePermission("deleteReportPhotos", "Tài khoản của bạn chưa được cấp quyền xóa ảnh báo cáo.")) return;

  const task = state.tasks.find((item) => item.id === state.photoReportTaskId);
  const selectedPhotos = getSelectedPhotoReportPhotos(task);

  if (!task || !selectedPhotos.length) {
    toast("Vui lòng chọn ít nhất một ảnh để xóa.", "error");
    return;
  }

  const confirmed = window.confirm(
    `Bạn có chắc chắn muốn xóa vĩnh viễn ${selectedPhotos.length} ảnh đã chọn?\n\n`
    + "Ảnh sẽ bị xóa khỏi Phiếu công việc và xóa luôn trên Firebase Storage. Hành động này không thể hoàn tác."
  );

  if (!confirmed) return;

  const button = els.deleteSelectedPhotosBtn;
  setButtonLoading(button, true, "Đang xóa...");

  try {
    const taskRef = doc(db, "tasks", task.id);
    const latestSnapshot = await getDoc(taskRef);

    if (!latestSnapshot.exists()) {
      throw new Error("Công việc không còn tồn tại.");
    }

    const latestTask = latestSnapshot.data() || {};
    const latestPhotos = Array.isArray(latestTask.photos)
      ? latestTask.photos.filter((photo) => photo?.url)
      : [];
    const selectedKeys = new Set(state.photoReportSelectedKeys);
    const targets = latestPhotos
      .map((photo, index) => ({
        photo,
        key: getPhotoStableKey(photo, index)
      }))
      .filter((item) => selectedKeys.has(item.key));

    if (!targets.length) {
      clearPhotoReportSelection();
      toast("Các ảnh đã chọn không còn tồn tại. Danh sách đã được cập nhật.", "warning");
      return;
    }

    const deletedKeys = new Set();
    const failedPhotos = [];

    for (let index = 0; index < targets.length; index += 1) {
      const { photo, key } = targets[index];
      const path = getStoragePathFromPhoto(photo);

      if (!path) {
        failedPhotos.push({
          photo,
          error: new Error("Không xác định được đường dẫn ảnh trên Firebase Storage.")
        });
        continue;
      }

      if (button) button.textContent = `Đang xóa ${index + 1}/${targets.length}...`;

      try {
        await deleteObject(storageRef(storage, path));
        deletedKeys.add(key);
      } catch (error) {
        if (isStorageObjectNotFound(error)) {
          // File đã không còn trên Storage: vẫn xóa dữ liệu tham chiếu trong Firestore.
          deletedKeys.add(key);
        } else {
          console.error("Không xóa được ảnh báo cáo trên Storage", photo, error);
          failedPhotos.push({ photo, error });
        }
      }
    }

    if (!deletedKeys.size) {
      throw new Error(
        failedPhotos[0]?.error?.message
        || "Không xóa được ảnh nào trên Firebase Storage."
      );
    }

    const remainingPhotos = latestPhotos.filter(
      (photo, index) => !deletedKeys.has(getPhotoStableKey(photo, index))
    );

    await updateDoc(taskRef, {
      photos: remainingPhotos,
      photoCount: remainingPhotos.length,
      lastPhotoUploadedAt: getLatestUploadedAtFromPhotos(remainingPhotos)
    });

    task.photos = remainingPhotos;
    task.photoCount = remainingPhotos.length;
    task.lastPhotoUploadedAt = getLatestUploadedAtFromPhotos(remainingPhotos);

    const nextSelection = new Set(state.photoReportSelectedKeys);
    deletedKeys.forEach((key) => nextSelection.delete(key));
    state.photoReportSelectedKeys = nextSelection;
    resetPreparedPhotoShare();
    renderPhotoReportPageContent(task);

    if (failedPhotos.length) {
      toast(
        `Đã xóa ${deletedKeys.size} ảnh. Còn ${failedPhotos.length} ảnh chưa xóa được trên Storage, vui lòng thử lại.`,
        "warning"
      );
    } else {
      toast(`Đã xóa vĩnh viễn ${deletedKeys.size} ảnh khỏi Phiếu và Firebase Storage.`, "success");
    }
  } catch (error) {
    console.error(error);
    toast(error.message || "Không xóa được các ảnh đã chọn.", "error");
  } finally {
    setButtonLoading(button, false);
    const currentTask = state.tasks.find((item) => item.id === state.photoReportTaskId);
    updatePhotoSelectionToolbar(currentTask);
  }
}

function isSharePermissionDeniedError(error) {
  const name = String(error?.name || "").toLowerCase();
  const message = String(error?.message || error || "").toLowerCase();
  return name.includes("notallowed")
    || name.includes("security")
    || message.includes("permission denied")
    || message.includes("not allowed")
    || message.includes("permissions policy")
    || message.includes("disallowed");
}

function getPreparedShareFileLabel(file) {
  return String(file?.type || "").toLowerCase().includes("zip") ? "file ZIP" : "ảnh";
}

async function sharePreparedPhotoZipFile(file, task, photos) {
  const safeFileName = file?.name || makePhotoZipFileName(task || {}, photos || []);
  const shareTitle = `Ảnh báo cáo - ${task?.title || "Công việc"}`;
  const shareText = `${task?.title || "Công việc"} • ${photos.length} hình báo cáo`;
  const firstPhotoUrl = photos.find((photo) => photo?.url)?.url || window.location.href;

  const downloadInsteadOfShare = () => {
    downloadBlobFile(file, safeFileName);
    return "download";
  };

  if (!navigator.share) {
    return downloadInsteadOfShare();
  }

  const fileShareData = {
    title: shareTitle,
    text: shareText,
    files: [file]
  };

  const canTryFileShare = Boolean(navigator.canShare && navigator.canShare(fileShareData));
  if (canTryFileShare) {
    try {
      await navigator.share(fileShareData);
      return "file";
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      console.warn("Không chia sẻ được file đã chuẩn bị, sẽ thử chia sẻ link hoặc tải xuống.", error);
      if (isSharePermissionDeniedError(error)) {
        return downloadInsteadOfShare();
      }
    }
  }

  try {
    await navigator.share({
      title: shareTitle,
      text: `${shareText}
${firstPhotoUrl}`,
      url: firstPhotoUrl
    });
    return "link";
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    console.warn("Không chia sẻ được link ảnh, sẽ tải file đã chuẩn bị xuống để gửi thủ công.", error);
    return downloadInsteadOfShare();
  }
}

async function sharePhotoReportCollection({
  task,
  photos,
  button,
  cacheScope = "all",
  emptyMessage = "Không có ảnh báo cáo để chia sẻ."
}) {
  if (!task || !photos.length) {
    toast(emptyMessage, "error");
    return;
  }

  const cacheKey = getPhotoShareCacheKey(task, photos, cacheScope);

  const notifyShareMode = (mode, file) => {
    const fileLabel = getPreparedShareFileLabel(file);
    if (mode === "file") {
      toast(`Đã mở bảng chia sẻ ${fileLabel}.`, "success");
    } else if (mode === "link") {
      toast(`Thiết bị không chia sẻ được ${fileLabel}, đã mở chia sẻ link ảnh.`, "warning");
    } else if (mode === "download") {
      toast(`Trình duyệt không cho chia sẻ trực tiếp. Đã tải ${fileLabel} để bạn gửi thủ công.`, "warning");
    }
  };

  // Nếu file đúng với bộ ảnh hiện tại đã được chuẩn bị sẵn, lần bấm này sẽ mở
  // bảng chia sẻ ngay. Cách này tránh lỗi mất quyền thao tác người dùng trên iOS/Android.
  if (
    state.photoShareFile
    && state.photoShareTaskId === task.id
    && state.photoShareCacheKey === cacheKey
  ) {
    setButtonLoading(button, true, "Đang mở chia sẻ...");

    try {
      const mode = await sharePreparedPhotoZipFile(state.photoShareFile, task, photos);
      notifyShareMode(mode, state.photoShareFile);
    } catch (error) {
      console.error(error);
      if (error?.name !== "AbortError") {
        toast(error.message || "Không mở được bảng chia sẻ.", "error");
      }
    } finally {
      setButtonLoading(button, false);
      updatePhotoSelectionToolbar(task);
    }

    return;
  }

  resetPreparedPhotoShare();
  setButtonLoading(button, true, "Đang chuẩn bị...");

  try {
    let file;

    // Khi chỉ chọn 1 ảnh, chia sẻ trực tiếp file ảnh để Zalo/ứng dụng khác
    // nhận đúng hình. Từ 2 ảnh trở lên sẽ gom thành ZIP để giữ đủ toàn bộ ảnh.
    if (cacheScope === "selected" && photos.length === 1) {
      if (button) button.textContent = "Đang tải ảnh...";
      const photoBlob = await getPhotoBlobForZip(photos[0]);
      file = new File(
        [photoBlob],
        getSinglePhotoDownloadName(photos[0]),
        { type: photoBlob.type || photos[0]?.contentType || "image/jpeg" }
      );
    } else {
      const result = await createPhotoReportZipBlob(task, photos, (message) => {
        if (button) button.textContent = message;
      });
      file = new File([result.zipBlob], result.fileName, { type: "application/zip" });
    }

    state.photoShareFile = file;
    state.photoShareTaskId = task.id;
    state.photoShareFileName = file.name;
    state.photoShareCacheKey = cacheKey;

    try {
      const mode = await sharePreparedPhotoZipFile(file, task, photos);
      notifyShareMode(mode, file);
    } catch (shareError) {
      console.error(shareError);
      if (shareError?.name === "AbortError") return;

      const fileLabel = getPreparedShareFileLabel(file);
      // Một số trình duyệt mobile chỉ cho mở bảng chia sẻ ở lần bấm tiếp theo,
      // sau khi file đã được chuẩn bị hoàn tất.
      toast(`Đã chuẩn bị xong ${fileLabel}. Bấm nút Chia sẻ thêm một lần nữa để mở Zalo hoặc ứng dụng khác.`, "warning");
    }
  } catch (error) {
    console.error(error);
    resetPreparedPhotoShare();
    toast(error.message || "Không chuẩn bị được file chia sẻ.", "error");
  } finally {
    setButtonLoading(button, false);
    updatePhotoSelectionToolbar(task);
  }
}

async function shareCurrentPhotoReport() {
  const task = state.tasks.find((item) => item.id === state.photoReportTaskId);
  const photos = getSortedTaskPhotos(task);

  await sharePhotoReportCollection({
    task,
    photos,
    button: els.sharePhotoReportBtn,
    cacheScope: "all",
    emptyMessage: "Không có ảnh báo cáo để chia sẻ."
  });
}

async function shareSelectedPhotoReportPhotos() {
  if (!isManagementProfile()) {
    toast("Tài khoản này không được chia sẻ các ảnh đã chọn.", "error");
    return;
  }

  const task = state.tasks.find((item) => item.id === state.photoReportTaskId);
  const photos = getSelectedPhotoReportPhotos(task);

  await sharePhotoReportCollection({
    task,
    photos,
    button: els.shareSelectedPhotosBtn,
    cacheScope: "selected",
    emptyMessage: "Vui lòng chọn ít nhất một ảnh để chia sẻ."
  });
}

function renderPhotoReportPageContent(task) {
  if (!task) return;

  const photos = getSortedTaskPhotos(task);
  syncPhotoReportSelection(photos);

  state.photoViewerPhotos = photos;
  if (isPhotoViewerOpen()) {
    if (!photos.length) {
      closePhotoViewer();
    } else {
      state.photoViewerIndex = Math.min(Math.max(0, state.photoViewerIndex), photos.length - 1);
      updatePhotoViewerContent();
    }
  }

  if (els.photoReportTaskTitle) {
    els.photoReportTaskTitle.textContent = task.title || "Công việc";
  }

  if (els.photoReportSummary) {
    const employeeName = task.assignedToName || getEmployeeDisplayNameByUid(task.assignedToUid, "Nhân viên");
    const photoState = getTaskPhotoCompletionState(task);
    const hotelBudget = isHotelTask(task) ? getHotelDailyBudget(getTaskDateValue(task)) : null;
    const hotelTotalRequired = hotelBudget?.totalRequiredPhotoCount
      || Number(task.hotelTotalRequiredPhotoCount || 0);
    const hotelUploaded = hotelBudget?.uploadedPhotoCount ?? state.tasks
      .filter((item) => isHotelTask(item) && getTaskDateValue(item) === getTaskDateValue(task))
      .reduce((sum, item) => sum + getTaskValidPhotoCount(item), 0);
    const requirementText = isHotelTask(task)
      ? `${hotelUploaded}/${hotelTotalRequired} ảnh Hotel hợp lệ trong ngày`
      : photoState.required
        ? `${photoState.validCount}/${photoState.requiredCount} ảnh hợp lệ`
        : "Không bắt buộc";
    const hotelPhotoReady = isHotelTask(task) && hotelTotalRequired > 0 && hotelUploaded >= hotelTotalRequired;
    const statusText = photoState.invalidCount > 0
      ? `${photoState.invalidCount} ảnh không hợp lệ`
      : isHotelTask(task)
        ? (hotelPhotoReady ? "Đã đủ ảnh Hotel" : `Còn thiếu ${Math.max(0, hotelTotalRequired - hotelUploaded)} ảnh Hotel`)
        : (photoState.required
          ? (photoState.ready ? "Đã đủ ảnh" : "Còn thiếu ảnh")
          : "Ảnh tự chọn");
    const statusClass = photoState.invalidCount > 0
      ? "is-danger"
      : isHotelTask(task)
        ? (hotelPhotoReady ? "is-success" : "is-warning")
        : (photoState.required
          ? (photoState.ready ? "is-success" : "is-warning")
          : "is-neutral");

    els.photoReportSummary.innerHTML = `
      <span class="photo-report-meta-chip">👤 ${escapeHtml(employeeName)}</span>
      <span class="photo-report-meta-chip">📸 ${photos.length} ảnh đã đăng</span>
      <span class="photo-report-meta-chip ${statusClass}">${escapeHtml(statusText)} · ${escapeHtml(requirementText)}</span>
    `;
  }

  if (els.photoReportGrid) {
    const isManager = isManagementProfile();

    els.photoReportGrid.classList.toggle("empty-box", photos.length === 0);
    els.photoReportGrid.innerHTML = photos.length
      ? photos.map((photo, index) => {
        const photoKey = getPhotoStableKey(photo, index);
        const selected = isManager && state.photoReportSelectedKeys.has(photoKey);
        const displayName = photo.name || `Ảnh ${index + 1}`;
        const invalidPhoto = isInvalidReportPhoto(photo);
        const invalidReason = getInvalidReportPhotoReason(photo);

        return `
          <article
            class="photo-report-item ${selected ? "is-selected" : ""} ${invalidPhoto ? "is-pre-assignment-photo" : ""}"
            data-photo-key="${escapeHtml(photoKey)}"
          >
            <button
              class="photo-report-open"
              type="button"
              data-photo-viewer-index="${index}"
              aria-label="Xem ${escapeHtml(displayName)}"
            >
              <span class="photo-report-image-wrap">
                <img src="${escapeHtml(photo.url)}" alt="Ảnh báo cáo ${index + 1}" loading="lazy" />
                ${invalidPhoto ? `<span class="photo-capture-warning">Ảnh không hợp lệ<br>${escapeHtml(invalidReason)}</span>` : ""}
              </span>
              <div>
                <strong>${escapeHtml(displayName)}</strong>
                <span>${escapeHtml(photo.uploadedByName || "Nhân viên")} • ${formatFullDateTime(photo.uploadedAt)} • ${formatFileSize(photo.size)}</span>
              </div>
            </button>

            ${isManager ? `
              <label
                class="photo-report-select ${selected ? "is-checked" : ""}"
                title="${selected ? "Bỏ chọn ảnh" : "Chọn ảnh"}"
              >
                <input
                  type="checkbox"
                  data-photo-select-key="${escapeHtml(photoKey)}"
                  aria-label="${selected ? "Bỏ chọn" : "Chọn"} ${escapeHtml(displayName)}"
                  ${selected ? "checked" : ""}
                />
                <span class="photo-report-select-mark" aria-hidden="true">✓</span>
              </label>
            ` : ""}
          </article>
        `;
      }).join("")
      : `Chưa có hình báo cáo.`;
  }

  updatePhotoSelectionToolbar(task, photos);

  if (els.downloadPhotoZipBtn) {
    const canDownload = isManagementProfile() && photos.length > 0;
    els.downloadPhotoZipBtn.classList.toggle("hidden", !canDownload);
    els.downloadPhotoZipBtn.disabled = !canDownload;
  }

  if (els.sharePhotoReportBtn) {
    const canShare = Boolean(navigator.share) && photos.length > 0;
    els.sharePhotoReportBtn.classList.toggle("hidden", !canShare);
    els.sharePhotoReportBtn.disabled = !canShare;
    if (!canShare) {
      resetPreparedPhotoShare();
    }
  }
}

function refreshPhotoReportPageIfOpen() {
  if (!state.photoReportTaskId || els.photoReportView?.classList.contains("hidden")) return;
  const task = state.tasks.find((item) => item.id === state.photoReportTaskId);
  if (!task) return;
  renderPhotoReportPageContent(task);
}

function openPhotoReportPage(taskId) {
  const task = state.tasks.find((item) => item.id === taskId);

  if (!task) {
    toast("Không tìm thấy công việc cần xem hình.", "error");
    return;
  }

  state.photoReportTaskId = taskId;
  state.photoReportSelectedKeys = new Set();
  resetPreparedPhotoShare();
  state.photoReportReturnView = isManagementProfile() ? "admin" : "employee";
  state.photoReportReturnTaskId = taskId;
  state.photoReportReturnScrollY = window.scrollY
    || document.documentElement.scrollTop
    || document.body.scrollTop
    || 0;

  hideMainContentForPhotoReport();
  renderPhotoReportPageContent(task);
  els.photoReportView?.classList.remove("hidden");
  els.photoReportModal?.classList.add("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openPhotoReportModal(taskId) {
  openPhotoReportPage(taskId);
}

function validateSelectedPhotoFiles(files) {
  if (!files.length) return "Vui lòng chọn ít nhất 1 hình.";
  if (files.length > 30) return "Mỗi lần chỉ nên đăng tối đa 30 hình để tránh lỗi mạng.";

  const maxSize = 10 * 1024 * 1024;
  const invalidType = files.find((file) => !String(file.type || "").startsWith("image/"));
  if (invalidType) return `File “${invalidType.name}” không phải là hình ảnh.`;

  const tooLarge = files.find((file) => Number(file.size || 0) > maxSize);
  if (tooLarge) return `File “${tooLarge.name}” lớn hơn 10MB. Vui lòng chọn hình nhẹ hơn.`;

  return null;
}

async function cleanupUncommittedReportPhotos(photos = []) {
  const uniquePaths = Array.from(new Set(
    photos.map((photo) => String(photo?.storagePath || "").trim()).filter(Boolean)
  ));

  await Promise.allSettled(
    uniquePaths.map((path) => deleteObject(storageRef(storage, path)))
  );
}

function isPhoneCameraDevice() {
  return navigator.userAgentData?.mobile === true
    || /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent || "");
}

async function captureReportPhotosFromCamera() {
  if (document.querySelector(".report-camera-overlay")) return [];
  if (!isPhoneCameraDevice()) {
    throw new Error("Ảnh báo cáo phải được chụp trực tiếp bằng camera điện thoại.");
  }
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new Error("Không mở được camera. Hãy dùng HTTPS và cấp quyền camera cho trình duyệt điện thoại.");
  }

  return new Promise((resolve, reject) => {
    const overlay = document.createElement("div");
    overlay.className = "report-camera-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Chụp ảnh báo cáo");
    overlay.innerHTML = `
      <div class="report-camera-card">
        <div class="report-camera-header">
          <strong>Chụp ảnh báo cáo</strong>
          <button class="report-camera-cancel" type="button" aria-label="Hủy chụp ảnh">Hủy ✕</button>
        </div>
        <div class="report-camera-content">
          <video class="report-camera-preview" autoplay muted playsinline aria-label="Hình ảnh trực tiếp từ camera"></video>
          <p>Chụp liên tiếp tối đa 30 ảnh bằng camera điện thoại, rồi đăng tất cả cùng lúc. Không chọn ảnh từ thư viện.</p>
          <p class="report-camera-error" role="alert" hidden></p>
          <div class="report-camera-review">
            <strong class="report-camera-count">Chưa có ảnh</strong>
            <div class="report-camera-captures" aria-label="Ảnh báo cáo đã chụp"></div>
          </div>
        </div>
        <div class="report-camera-actions">
          <button class="report-camera-shoot" type="button" disabled>📸 Chụp ảnh</button>
          <button class="report-camera-submit" type="button" disabled>Đăng 0 ảnh</button>
        </div>
      </div>
    `;

    const video = overlay.querySelector("video");
    const shootButton = overlay.querySelector(".report-camera-shoot");
    const submitButton = overlay.querySelector(".report-camera-submit");
    const captures = overlay.querySelector(".report-camera-captures");
    const count = overlay.querySelector(".report-camera-count");
    const errorMessage = overlay.querySelector(".report-camera-error");
    const previousOverflow = document.body.style.overflow;
    const capturedPhotos = [];
    let stream = null;
    let finished = false;
    let cameraReady = false;
    let capturing = false;
    let captureSequence = 0;

    const close = (files = [], error = null) => {
      if (finished) return;
      finished = true;
      stream?.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
      overlay.remove();
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      if (error) reject(error);
      else resolve(files);
    };
    const updateControls = () => {
      const total = capturedPhotos.length;
      count.textContent = total ? `Đã chụp ${total}/30 ảnh` : "Chưa có ảnh";
      submitButton.textContent = `Đăng ${total} ảnh`;
      submitButton.disabled = capturing || total === 0;
      shootButton.disabled = !cameraReady || capturing || total >= 30;
    };
    const renderCaptures = () => {
      captures.replaceChildren();
      capturedPhotos.forEach((photo, index) => {
        const item = document.createElement("div");
        item.className = "report-camera-capture";
        const image = document.createElement("img");
        image.src = photo.preview;
        image.alt = `Ảnh đã chụp ${index + 1}`;
        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.textContent = "✕";
        removeButton.setAttribute("aria-label", `Bỏ ảnh đã chụp ${index + 1}`);
        removeButton.addEventListener("click", () => {
          capturedPhotos.splice(index, 1);
          renderCaptures();
        });
        item.append(image, removeButton);
        captures.appendChild(item);
      });
      updateControls();
    };
    const showCaptureError = () => {
      errorMessage.textContent = "Không chụp được ảnh. Vui lòng thử lại.";
      errorMessage.hidden = false;
      capturing = false;
      updateControls();
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") close();
    };

    overlay.querySelectorAll(".report-camera-cancel").forEach((button) => {
      button.addEventListener("click", () => close());
    });
    submitButton.addEventListener("click", () => {
      if (!capturing && capturedPhotos.length) close(capturedPhotos.map((photo) => photo.file));
    });
    shootButton.addEventListener("click", () => {
      if (finished || capturing || capturedPhotos.length >= 30 || !video.videoWidth || !video.videoHeight) return;
      capturing = true;
      errorMessage.hidden = true;
      updateControls();
      try {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, PHOTO_UPLOAD_MAX_DIMENSION / Math.max(video.videoWidth, video.videoHeight));
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Không tạo được ảnh từ camera.");
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const previewCanvas = document.createElement("canvas");
        previewCanvas.width = 120;
        previewCanvas.height = 120;
        const previewContext = previewCanvas.getContext("2d");
        if (!previewContext) throw new Error("Không tạo được ảnh xem trước.");
        const crop = Math.min(canvas.width, canvas.height);
        previewContext.drawImage(canvas, (canvas.width - crop) / 2, (canvas.height - crop) / 2, crop, crop, 0, 0, 120, 120);
        const preview = previewCanvas.toDataURL("image/jpeg", 0.6);
        canvas.toBlob((blob) => {
          if (finished) return;
          if (!blob) return showCaptureError();
          const capturedAt = Date.now();
          captureSequence += 1;
          const file = new File([blob], `bao-cao-${capturedAt}-${captureSequence}.jpg`, {
            type: "image/jpeg",
            lastModified: capturedAt
          });
          capturedPhotos.push({ file, preview });
          capturing = false;
          renderCaptures();
        }, "image/jpeg", PHOTO_UPLOAD_JPEG_QUALITY);
      } catch (error) {
        showCaptureError();
      }
    });

    document.body.appendChild(overlay);
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    overlay.querySelector(".report-camera-cancel")?.focus();

    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" } } })
      .then(async (cameraStream) => {
        if (finished) {
          cameraStream.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = cameraStream;
        video.srcObject = cameraStream;
        await video.play();
        if (!finished) {
          cameraReady = true;
          updateControls();
        }
      })
      .catch((error) => {
        if (finished) return;
        console.error("Không mở được camera báo cáo:", error);
        close([], new Error("Không mở được camera. Hãy cấp quyền camera cho trình duyệt rồi thử lại."));
      });
  });
}

async function openPhotoUploadPicker(taskId, button) {
  const task = state.tasks.find((item) => item.id === taskId);

  if (!task) {
    toast("Không tìm thấy công việc cần đăng hình.", "error");
    return;
  }

  if (!canEmployeeUploadTaskPhotos(task, "employee", getDisplayStatus(task))) {
    toast("Chỉ nhân viên đang phụ trách mới được đăng hình cho công việc đang làm.", "error");
    return;
  }

  let files;
  try {
    files = await captureReportPhotosFromCamera();
  } catch (error) {
    toast(error.message || "Không mở được camera điện thoại.", "error");
    return;
  }
  if (!files.length) return;

    const validationError = validateSelectedPhotoFiles(files);
    if (validationError) {
      toast(validationError, "error");
      return;
    }

    setButtonLoading(button, true, "Đang kiểm tra ảnh trùng...");

    const uploadedPhotos = [];
    let committedPhotoIds = new Set();

    try {
      const now = new Date();
      const optimizedResults = [];
      const duplicateFiles = [];
      const knownFingerprints = await getExistingReportPhotoFingerprints(task, button);

      for (let index = 0; index < files.length; index += 1) {
        const originalFile = files[index];
        if (button) button.textContent = `Đang kiểm tra ảnh ${index + 1}/${files.length}...`;

        const fingerprint = await createReportPhotoFingerprint(originalFile);
        const duplicateFingerprint = findMatchingReportPhotoFingerprint(fingerprint, knownFingerprints);

        if (duplicateFingerprint) {
          duplicateFiles.push(originalFile);
          continue;
        }

        knownFingerprints.push(fingerprint);
        const captureInfo = {
          date: new Date(originalFile.lastModified),
          source: "in_app_camera"
        };
        if (button) button.textContent = `Đang tối ưu ${index + 1}/${files.length}...`;
        const optimizedItem = await optimizePhotoFileForUpload(originalFile);

        optimizedResults.push({
          ...optimizedItem,
          ...fingerprint,
          capturedAtDate: captureInfo.date,
          captureTimeSource: captureInfo.source,
          capturedBeforeAssignment: isPhotoCapturedBeforeTaskAssignment(captureInfo.date, task)
        });
      }

      if (!optimizedResults.length) {
        toast(
          `Không có hình mới để đăng. Hệ thống đã bỏ qua ${duplicateFiles.length} hình trùng lặp; vui lòng chọn hình khác.`,
          "warning"
        );
        return;
      }

      const optimizationSummary = getOptimizationSummary(optimizedResults);

      for (let index = 0; index < optimizedResults.length; index += 1) {
        const item = optimizedResults[index];
        const file = item.file;
        if (button) button.textContent = `Đang đăng ${index + 1}/${optimizedResults.length}...`;

        const photoId = makeId("photo");
        const safeName = sanitizeStorageFileName(file.name || item.originalName);
        const path = `task-photos/${task.id}/${Date.now()}-${photoId}-${safeName}`;
        const fileRef = storageRef(storage, path);

        await uploadBytes(fileRef, file, {
          contentType: file.type || "image/jpeg",
          customMetadata: {
            taskId: task.id,
            uploadedByUid: state.user.uid,
            optimized: item.optimized ? "true" : "false",
            originalName: item.originalName || file.name || safeName,
            originalSize: String(item.originalSize || file.size || 0),
            capturedAt: item.capturedAtDate?.toISOString?.() || "",
            captureTimeSource: item.captureTimeSource || "unavailable",
            capturedBeforeAssignment: item.capturedBeforeAssignment ? "true" : "false",
            contentHash: item.contentHash || "",
            contentHashAlgorithm: item.contentHashAlgorithm || REPORT_PHOTO_CONTENT_HASH_ALGORITHM,
            visualHash: item.visualHash || "",
            visualHashAlgorithm: item.visualHashAlgorithm || REPORT_PHOTO_VISUAL_HASH_ALGORITHM,
            aspectRatio: String(item.aspectRatio || 0)
          }
        });

        const url = await getDownloadURL(fileRef);

        uploadedPhotos.push({
          id: photoId,
          name: file.name || safeName,
          originalName: item.originalName || file.name || safeName,
          url,
          storagePath: path,
          contentType: file.type || "image/jpeg",
          size: Number(file.size || 0),
          originalSize: Number(item.originalSize || file.size || 0),
          optimized: Boolean(item.optimized),
          width: Number(item.width || 0),
          height: Number(item.height || 0),
          contentHash: item.contentHash || "",
          contentHashAlgorithm: item.contentHashAlgorithm || REPORT_PHOTO_CONTENT_HASH_ALGORITHM,
          visualHash: item.visualHash || "",
          visualHashAlgorithm: item.visualHashAlgorithm || REPORT_PHOTO_VISUAL_HASH_ALGORITHM,
          aspectRatio: Number(item.aspectRatio || 0),
          uploadedAt: Timestamp.fromDate(now),
          capturedAt: item.capturedAtDate ? Timestamp.fromDate(item.capturedAtDate) : null,
          captureTimeSource: item.captureTimeSource || "unavailable",
          capturedBeforeAssignment: Boolean(item.capturedBeforeAssignment),
          assignmentAtSnapshot: getTaskAssignmentDate(task) ? Timestamp.fromDate(getTaskAssignmentDate(task)) : null,
          uploadedByUid: state.user.uid,
          uploadedByName: state.profile?.name || state.profile?.email || "Nhân viên"
        });
      }

      const taskRef = doc(db, "tasks", task.id);
      let transactionResult = { committedPhotos: [], duplicatePhotos: [] };

      await runTransaction(db, async (transaction) => {
        const latestTaskSnap = await transaction.get(taskRef);
        if (!latestTaskSnap.exists()) throw new Error("Không tìm thấy công việc cần đăng hình.");

        const latestTask = { id: latestTaskSnap.id, ...latestTaskSnap.data() };
        if (latestTask.assignedToUid !== state.user.uid) {
          throw new Error("Bạn không còn là nhân viên phụ trách công việc này.");
        }

        const latestPhotos = getTaskPhotos(latestTask);
        const latestFingerprints = latestPhotos
          .map((photo) => getStoredReportPhotoFingerprint(photo))
          .filter((fingerprint) => fingerprint.contentHash || fingerprint.visualHash);
        const committedPhotos = [];
        const duplicatePhotos = [];

        uploadedPhotos.forEach((photo) => {
          const fingerprint = getStoredReportPhotoFingerprint(photo);
          if (findMatchingReportPhotoFingerprint(fingerprint, latestFingerprints)) {
            duplicatePhotos.push(photo);
            return;
          }

          latestFingerprints.push(fingerprint);
          committedPhotos.push(photo);
        });

        if (committedPhotos.length) {
          const nextPhotos = [...latestPhotos, ...committedPhotos];
          transaction.update(taskRef, {
            photos: nextPhotos,
            photoCount: nextPhotos.length,
            lastPhotoUploadedAt: serverTimestamp()
          });
        }

        transactionResult = { committedPhotos, duplicatePhotos };
      });

      committedPhotoIds = new Set(transactionResult.committedPhotos.map((photo) => photo.id));
      await cleanupUncommittedReportPhotos(transactionResult.duplicatePhotos);

      const duplicateCount = duplicateFiles.length + transactionResult.duplicatePhotos.length;
      const committedPhotos = transactionResult.committedPhotos;

      if (!committedPhotos.length) {
        toast(
          `Không có hình mới được đăng. Hệ thống đã bỏ qua ${duplicateCount} hình trùng lặp; vui lòng chọn ${duplicateCount} hình khác.`,
          "warning"
        );
        return;
      }

      const savedText = optimizationSummary.savedBytes > 0
        ? ` Đã tối ưu giảm khoảng ${formatFileSize(optimizationSummary.savedBytes)}.`
        : "";
      const preAssignmentCount = committedPhotos.filter((photo) => photo.capturedBeforeAssignment).length;
      const invalidText = preAssignmentCount > 0
        ? ` Có ${preAssignmentCount} ảnh không hợp lệ cần xử lý hoặc đăng lại trước khi bấm Hoàn thành.`
        : "";
      const duplicateText = duplicateCount > 0
        ? ` Đã bỏ qua ${duplicateCount} hình trùng lặp và không tải chúng lên; hãy chọn ${duplicateCount} hình khác nếu vẫn chưa đủ số lượng.`
        : "";
      const toastType = preAssignmentCount > 0 || duplicateCount > 0 ? "warning" : "success";

      toast(
        `Đã đăng thành công ${committedPhotos.length} hình.${savedText}${invalidText}${duplicateText}`,
        toastType
      );
    } catch (error) {
      const uncommittedPhotos = uploadedPhotos.filter((photo) => !committedPhotoIds.has(photo.id));
      await cleanupUncommittedReportPhotos(uncommittedPhotos);
      console.error(error);
      toast(error.message || "Không đăng được hình. Kiểm tra Firebase Storage Rules hoặc kết nối mạng.", "error");
    } finally {
      setButtonLoading(button, false);
    }
}

// =========================
// Giao Phiếu lên lịch cho đúng một nhân viên trong Nhóm đã chọn
// =========================
function getScheduledGroupAssignmentCandidates(workOrder) {
  const groupId = String(workOrder?.scheduledEmployeeGroupId || "");
  return state.employees
    .filter((employee) => (
      employee.uid
      && employee.employeeGroupId === groupId
      && isEmployeeWorking(employee)
      && !employeeHasBlockingTaskForScheduledAssignment(employee.uid, workOrder?.id)
    ))
    .sort((left, right) => (left.name || left.email || "").localeCompare(
      right.name || right.email || "",
      "vi"
    ));
}

function closeScheduledGroupAssignmentModal() {
  state.scheduledAssignmentWorkOrderId = "";
  els.scheduledGroupAssignmentForm?.reset();
  els.scheduledGroupAssignmentModal?.classList.add("hidden");
}

function openScheduledGroupAssignmentModal(workOrderId) {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được giao Phiếu lên lịch.", "error");
    return;
  }

  const workOrder = getWorkOrderMeta(workOrderId);
  if (
    !workOrder
    || workOrder.scheduledWorkOrder !== true
    || workOrder.status !== "draft"
    || workOrder.scheduledGroupAssignmentPending !== true
  ) {
    toast("Phiếu lên lịch này không còn chờ giao.", "error");
    return;
  }

  if (state.tasks.some((task) => task.workOrderId === workOrderId && !String(task.title || "").trim())) {
    toast("Phiếu chưa có tên công việc. Bấm Chỉnh sửa để điền tên trước khi giao cho nhóm.", "error");
    return;
  }

  const candidates = getScheduledGroupAssignmentCandidates(workOrder);
  state.scheduledAssignmentWorkOrderId = workOrder.id;
  if (els.scheduledGroupAssignmentSummary) {
    els.scheduledGroupAssignmentSummary.textContent =
      "Phiếu “" + (workOrder.name || "Phiếu công việc") + "” • Nhóm "
      + (workOrder.scheduledEmployeeGroupName || "Nhân viên");
  }
  if (els.scheduledGroupEmployeeSelect) {
    els.scheduledGroupEmployeeSelect.innerHTML = [
      '<option value="">Chọn nhân viên</option>',
      ...candidates.map((employee) => (
        '<option value="' + escapeHtml(employee.uid) + '">'
        + escapeHtml(employee.name || employee.email || "Nhân viên")
        + (employee.email ? " - " + escapeHtml(employee.email) : "")
        + "</option>"
      ))
    ].join("");
    els.scheduledGroupEmployeeSelect.disabled = !candidates.length;
  }
  if (els.scheduledGroupAssignmentHelp) {
    els.scheduledGroupAssignmentHelp.textContent = candidates.length
      ? "Chọn đúng một nhân viên đang làm trong nhóm. Toàn bộ công việc trong Phiếu sẽ được giao cho người này."
      : "Hiện không có nhân viên đang làm trong nhóm và sẵn sàng nhận việc.";
  }
  if (els.confirmScheduledGroupAssignmentBtn) {
    els.confirmScheduledGroupAssignmentBtn.disabled = !candidates.length;
  }
  els.scheduledGroupAssignmentModal?.classList.remove("hidden");
}

$$("[data-close-scheduled-group-assignment]").forEach((button) => {
  button.addEventListener("click", closeScheduledGroupAssignmentModal);
});

els.scheduledGroupAssignmentForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const workOrderId = state.scheduledAssignmentWorkOrderId;
  const employeeUid = els.scheduledGroupEmployeeSelect?.value || "";
  const button = els.confirmScheduledGroupAssignmentBtn;

  setButtonLoading(button, true, "Đang giao Phiếu...");
  try {
    if (!workOrderId) throw new Error("Không tìm thấy Phiếu lên lịch cần giao.");
    if (!employeeUid) throw new Error("Vui lòng chọn một nhân viên trong nhóm.");

    const result = await assignScheduledWorkOrderToGroupEmployeeCallable({
      workOrderId,
      employeeUid
    });
    closeScheduledGroupAssignmentModal();
    toast(
      "Đã giao Phiếu cho " + (result?.data?.employeeName || "nhân viên")
      + " và kết thúc các Phiếu nghỉ trưa chờ giao việc của nhóm.",
      "success"
    );
  } catch (error) {
    console.error(error);
    toast(error?.message || "Không thể giao Phiếu lên lịch.", "error");
  } finally {
    setButtonLoading(button, false);
  }
});

// =========================
// Đổi nhân viên phụ trách task
// =========================
function renderReassignEmployeeOptions(taskId) {
  if (!els.reassignEmployeeSelect || !els.confirmReassignEmployeeBtn) return;

  const task = state.tasks.find((item) => item.id === taskId);

  if (!task) {
    els.reassignEmployeeSelect.innerHTML = `<option value="">Không tìm thấy công việc</option>`;
    els.confirmReassignEmployeeBtn.disabled = true;
    return;
  }

  const candidates = getAvailableReplacementEmployees(task);
  const releaseOption = task.assignedToUid
    ? `<option value="__WAITING_ASSIGNEE__">Chờ chọn người (cho nhân viên hiện tại nghỉ)</option>`
    : "";

  if (!candidates.length && !releaseOption) {
    els.reassignEmployeeSelect.innerHTML = `<option value="">Không có nhân viên chưa được giao việc</option>`;
    els.confirmReassignEmployeeBtn.disabled = true;
    return;
  }

  els.reassignEmployeeSelect.innerHTML = `
    <option value="">Chọn thao tác</option>
    ${releaseOption}
    ${candidates.map((employee) => `
      <option value="${escapeHtml(employee.uid)}">${escapeHtml(employee.name)} - ${escapeHtml(employee.email || "")}</option>
    `).join("")}
  `;
  els.confirmReassignEmployeeBtn.disabled = false;
}

function openReassignEmployeeModal(taskId) {
  if (!requirePermission("reassignTasks", "Tài khoản của bạn chưa được cấp quyền đổi nhân viên phụ trách.")) return;

  const task = state.tasks.find((item) => item.id === taskId);

  if (!task) {
    toast("Không tìm thấy công việc cần đổi nhân viên.", "error");
    return;
  }

  if (task.scheduledWorkOrder === true) {
    toast("Phiếu được tạo tự động từ Lên lịch nên nhân viên phụ trách đã bị khóa.", "error");
    return;
  }

  const displayStatus = getDisplayStatus(task);

  if (!canAdminReassignTask(task, "admin", displayStatus)) {
    toast("Chỉ đổi nhân viên cho công việc đang làm, đang chờ đến lượt, quá hạn, yêu cầu làm lại hoặc đang chờ chọn người.", "error");
    return;
  }

  state.reassignTaskId = taskId;
  els.reassignTaskTitle.textContent = task.title || "Công việc";

  if (els.reassignCurrentEmployee) {
    els.reassignCurrentEmployee.value = getEmployeeDisplayNameByUid(task.assignedToUid, task.assignedToName);
  }

  renderReassignEmployeeOptions(taskId);
  els.reassignEmployeeModal?.classList.remove("hidden");
}

function closeReassignEmployeeModal() {
  state.reassignTaskId = null;
  els.reassignEmployeeForm?.reset();
  els.reassignEmployeeModal?.classList.add("hidden");
}

$$('[data-close-reassign-modal]').forEach((button) => {
  button.addEventListener("click", closeReassignEmployeeModal);
});

els.reassignEmployeeForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!requirePermission("reassignTasks", "Tài khoản của bạn chưa được cấp quyền đổi nhân viên phụ trách.")) return;

  const taskId = state.reassignTaskId;
  const task = state.tasks.find((item) => item.id === taskId);
  const selectedValue = els.reassignEmployeeSelect?.value || "";
  const releaseToWaiting = selectedValue === "__WAITING_ASSIGNEE__";
  const newEmployee = releaseToWaiting
    ? null
    : state.employees.find((employee) => employee.uid === selectedValue);

  try {
    if (!task) throw new Error("Không tìm thấy công việc cần cập nhật nhân viên.");
    if (task.scheduledWorkOrder === true) {
      throw new Error("Phiếu được tạo tự động từ Lên lịch nên không thể đổi hoặc cho nhân viên nghỉ.");
    }
    if (!selectedValue) throw new Error("Vui lòng chọn nhân viên thay thế hoặc chọn Chờ chọn người.");

    const displayStatus = getDisplayStatus(task);
    const isWaitingAssignee = task.status === "waiting_assignee" || displayStatus === "waiting_assignee";

    if (releaseToWaiting) {
      if (!task.assignedToUid) {
        throw new Error("Công việc này đang ở trạng thái Chờ chọn người.");
      }
    } else {
      if (!newEmployee) throw new Error("Vui lòng chọn nhân viên thay thế hợp lệ.");
      if (!isEmployeeWorking(newEmployee)) {
        renderReassignEmployeeOptions(task.id);
        throw new Error("Nhân viên này đang ở trạng thái Đang Off và không thể nhận công việc. Vui lòng chọn nhân viên khác.");
      }
      if (employeeHasUnfinishedNonLunchTask(newEmployee.uid, task.id)) {
        throw new Error("Nhân viên này đang có công việc chưa hoàn thành. Vui lòng chọn nhân viên chưa được giao việc.");
      }

      const lunchAssignmentError = validateLunchBreakAssignment(task, newEmployee.uid);
      if (lunchAssignmentError) throw new Error(lunchAssignmentError);

      if (isHotelTask(task)) {
        await assertNoOtherActiveHotelTask([task.id]);
      }
    }

    setButtonLoading(els.confirmReassignEmployeeBtn, true, releaseToWaiting ? "Đang tạm dừng..." : "Đang đổi...");

    const now = new Date();

    if (!releaseToWaiting && newEmployee?.uid && !isLunchBreakTask(task)) {
      await completeActiveLunchBreaksBeforeNewAssignment([newEmployee.uid], now);
    }

    const oldEmployeeUid = task.assignedToUid || "";
    const oldEmployeeName = getEmployeeDisplayNameByUid(oldEmployeeUid, task.assignedToName);
    const accumulatedWorkedMs = Number(task.accumulatedWorkedMs || 0);
    const queueStartDate = timestampToDate(task.queueStartAt);
    const deadlineDate = timestampToDate(task.deadlineAt);
    const deadlineMs = Math.max(0, Number(task.deadlineMinutes || 0) * 60 * 1000);

    if (releaseToWaiting) {
      const hasStarted = queueStartDate && now.getTime() >= queueStartDate.getTime();
      const workedThisRunMs = hasStarted
        ? Math.max(0, now.getTime() - queueStartDate.getTime())
        : 0;
      const nextAccumulatedWorkedMs = accumulatedWorkedMs + workedThisRunMs;
      const remainingMsAtPause = hasStarted && deadlineDate
        ? Math.max(0, deadlineDate.getTime() - now.getTime())
        : Math.max(0, deadlineMs - nextAccumulatedWorkedMs);

      await updateDoc(doc(db, "tasks", task.id), {
        assignedToUid: "",
        assignedToName: "",
        status: "waiting_assignee",
        pauseStartedAt: serverTimestamp(),
        remainingMsAtPause,
        accumulatedWorkedMs: nextAccumulatedWorkedMs,
        queueStartAt: null,
        deadlineAt: null,
        assigneeChangeHistory: arrayUnion({
          action: "wait_assignee",
          fromUid: oldEmployeeUid,
          fromName: oldEmployeeName,
          toUid: "",
          toName: "Chờ chọn người",
          changedAt: Timestamp.fromDate(now),
          changedByUid: state.user.uid,
          changedByName: state.profile.name || state.profile.email || "Admin",
          remainingMsAtPause,
          accumulatedWorkedMs: nextAccumulatedWorkedMs
        })
      });

      await createNotifications([
        {
          recipientUid: oldEmployeeUid,
          type: "task_reassigned_removed",
          title: "Công việc đã tạm chuyển về Chờ chọn người",
          message: `Công việc “${task.title}” đã được Admin cho tạm dừng để chờ chọn nhân viên. Thời gian còn lại được giữ nguyên.`,
          taskId: task.id,
          taskTitle: task.title
        },
        {
          recipientUid: state.user.uid,
          type: "task_reassigned_admin",
          title: "Đã cho nhân viên nghỉ khỏi công việc",
          message: `Bạn đã chuyển công việc “${task.title}” từ ${oldEmployeeName} về trạng thái Chờ chọn người.`,
          taskId: task.id,
          taskTitle: task.title
        }
      ]);

      closeReassignEmployeeModal();
      toast(`Đã chuyển công việc về trạng thái Chờ chọn người. ${oldEmployeeName} có thể nhận việc khác.`, "success");
      return;
    }

    const newEmployeeName = newEmployee.name || newEmployee.email || "Nhân viên mới";
    const wasQueued = displayStatus === "queued";
    const hasPausedRemainingValue = task.remainingMsAtPause !== null && task.remainingMsAtPause !== undefined;
    const remainingFromPauseMs = Number(task.remainingMsAtPause || 0);
    const resumeMs = isWaitingAssignee
      ? (hasPausedRemainingValue ? remainingFromPauseMs : deadlineMs)
      : deadlineMs;

    const updateData = {
      assignedToUid: newEmployee.uid,
      assignedToName: newEmployeeName,
      assigneeChangeHistory: arrayUnion({
        action: isWaitingAssignee ? "assign_from_waiting" : "reassign",
        fromUid: oldEmployeeUid,
        fromName: oldEmployeeName,
        toUid: newEmployee.uid,
        toName: newEmployeeName,
        changedAt: Timestamp.fromDate(now),
        changedByUid: state.user.uid,
        changedByName: state.profile.name || state.profile.email || "Admin",
        restartedFromQueue: wasQueued,
        remainingMsAtPause: isWaitingAssignee ? resumeMs : null,
        accumulatedWorkedMs
      })
    };

    if (isWaitingAssignee || wasQueued) {
      updateData.status = getActiveTaskStatusFromFlags(task);
      updateData.dispatchedAt = serverTimestamp();
      updateData.queueStartAt = Timestamp.fromDate(now);
      updateData.deadlineAt = Timestamp.fromDate(new Date(now.getTime() + resumeMs));
      updateData.pauseStartedAt = null;
      updateData.remainingMsAtPause = null;
      updateData.accumulatedWorkedMs = accumulatedWorkedMs;
    }

    if (isWaitingAssignee) {
      const assignmentBatch = writeBatch(db);
      assignmentBatch.update(doc(db, "tasks", task.id), updateData);

      const workOrderMeta = getWorkOrderMeta(task.workOrderId);
      addWorkAssignmentHistoryToBatch(assignmentBatch, {
        workOrderId: task.workOrderId || "legacy",
        workOrderName: workOrderMeta?.name || task.workOrderName || "Phiếu công việc",
        workOrderCreatedAt: workOrderMeta?.createdAt || task.createdAt || Timestamp.fromDate(now),
        recipients: [{ uid: newEmployee.uid, name: newEmployeeName }],
        taskIds: [task.id],
        taskAssignments: [{
          taskId: task.id,
          taskName: task.title || "",
          employeeUid: newEmployee.uid,
          employeeName: newEmployeeName
        }],
        taskCount: Number(workOrderMeta?.taskCount || task.workOrderTaskCount || 1),
        source: "assigned_from_waiting"
      });

      await assignmentBatch.commit();
    } else {
      await updateDoc(doc(db, "tasks", task.id), updateData);
    }

    const startMessage = isWaitingAssignee
      ? `Công việc bắt đầu tính giờ từ bây giờ với thời gian còn lại ${formatMinutes(Math.ceil(resumeMs / 60000))}.`
      : wasQueued
        ? "Công việc này đã được bắt đầu lại thời gian như một công việc mới."
        : "Thời gian đếm ngược, hạn hoàn thành và các lần thêm giờ trước đó được giữ nguyên.";

    const notifications = [
      {
        recipientUid: newEmployee.uid,
        type: "task_reassigned",
        title: "Bạn được chuyển giao công việc",
        message: `${state.profile.name || "Admin"} đã giao công việc “${task.title}” cho bạn. ${startMessage}`,
        taskId: task.id,
        taskTitle: task.title
      },
      {
        recipientUid: state.user.uid,
        type: "task_reassigned_admin",
        title: "Đã cập nhật nhân viên phụ trách",
        message: `Bạn đã cập nhật công việc “${task.title}” từ ${oldEmployeeName} sang ${newEmployeeName}.`,
        taskId: task.id,
        taskTitle: task.title
      }
    ];

    if (oldEmployeeUid) {
      notifications.splice(1, 0, {
        recipientUid: oldEmployeeUid,
        type: "task_reassigned_removed",
        title: "Công việc đã được chuyển sang nhân viên khác",
        message: `Công việc “${task.title}” đã được Admin chuyển sang ${newEmployeeName}.`,
        taskId: task.id,
        taskTitle: task.title
      });
    }

    await createNotifications(notifications);

    closeReassignEmployeeModal();
    toast(`Đã cập nhật nhân viên phụ trách sang ${newEmployeeName}.`, "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không cập nhật được nhân viên phụ trách.", "error");
  } finally {
    setButtonLoading(els.confirmReassignEmployeeBtn, false);
  }
});


// Không dùng mục đích mặc định của hệ thống.
// Danh sách mục đích thêm giờ chỉ gồm các mục do Admin tự tạo trong Firestore.
function getAllTimeExtensionReasons() {
  const customReasons = (state.timeExtensionReasons || []).map((reason) => reason.name).filter(Boolean);
  return Array.from(new Set(customReasons));
}

function renderExtendReasonOptions(selectedValue = "") {
  if (!els.extendReasonSelect) return;

  const options = getAllTimeExtensionReasons()
    .map((reason) => `<option value="${escapeHtml(reason)}" ${reason === selectedValue ? "selected" : ""}>${escapeHtml(reason)}</option>`)
    .join("");

  els.extendReasonSelect.innerHTML = `<option value="">Chọn mục đích thêm giờ</option>${options}`;
  renderCustomExtendReasonList();
}

function setExtendReasonListExpanded(expanded) {
  state.extendReasonListExpanded = Boolean(expanded);

  const list = els.extendReasonList;
  const toggle = els.extendReasonListToggle;

  if (!list) return;

  list.classList.toggle("is-expanded", state.extendReasonListExpanded);

  const extraItems = Array.from(list.querySelectorAll(".reason-item-extra"));

  extraItems.forEach((item) => {
    const isHidden = !state.extendReasonListExpanded;
    item.setAttribute("aria-hidden", String(isHidden));

    item.querySelectorAll("button, input, select, textarea, a[href]").forEach((control) => {
      if (isHidden) {
        control.setAttribute("tabindex", "-1");
      } else {
        control.removeAttribute("tabindex");
      }
    });
  });

  if (toggle) {
    toggle.setAttribute("aria-expanded", String(state.extendReasonListExpanded));
    toggle.innerHTML = state.extendReasonListExpanded
      ? 'Thu gọn <span aria-hidden="true">⌃</span>'
      : 'Chi tiết <span aria-hidden="true">⌄</span>';
  }
}

function renderCustomExtendReasonList() {
  if (!els.extendReasonList) return;

  const customReasons = state.timeExtensionReasons || [];

  if (els.extendReasonCount) {
    els.extendReasonCount.textContent = `${customReasons.length} mục đích`;
  }

  if (els.extendReasonListToggle) {
    els.extendReasonListToggle.hidden = customReasons.length <= 1;
  }

  if (!customReasons.length) {
    els.extendReasonList.innerHTML = `<p class="small-note">Chưa có mục đích nào do Admin tự tạo.</p>`;
    setExtendReasonListExpanded(false);
    return;
  }

  els.extendReasonList.innerHTML = customReasons
    .map((reason, index) => `
      <div class="reason-item${index > 0 ? " reason-item-extra" : ""}"${index > 0 ? ' aria-hidden="true"' : ""}>
        <span>${escapeHtml(reason.name || "Không tên")}</span>
        <button class="btn danger tiny" type="button" data-delete-extend-reason-id="${escapeHtml(reason.id)}" data-delete-extend-reason-name="${escapeHtml(reason.name || "")}">
          Xoá
        </button>
      </div>
    `)
    .join("");

  setExtendReasonListExpanded(state.extendReasonListExpanded && customReasons.length > 1);
}

function updateExtendTimeLimitUI(task = null) {
  if (!els.extendMinutes || !els.extendTimeLimitNote) return;

  const activeTask = task || state.tasks.find((item) => item.id === state.extendTimeTaskId);
  const maxMinutes = getConfiguredMaxExtendMinutes();

  if (!maxMinutes) {
    els.extendMinutes.max = "1440";
    els.extendTimeLimitNote.textContent = "Cài đặt hiện không giới hạn tổng số phút được thêm cho mỗi công việc.";
    els.extendTimeLimitNote.classList.remove("is-limited", "is-exhausted");
    return;
  }

  const usedMinutes = activeTask ? getTaskExtensionTotalMinutes(activeTask) : 0;
  const remainingMinutes = Math.max(0, maxMinutes - usedMinutes);
  els.extendMinutes.max = String(Math.max(1, remainingMinutes));
  els.extendTimeLimitNote.textContent = remainingMinutes > 0
    ? `Cài đặt giới hạn tối đa ${maxMinutes} phút cho mỗi công việc. Đã dùng ${usedMinutes} phút, còn được thêm ${remainingMinutes} phút.`
    : `Công việc này đã dùng đủ giới hạn ${maxMinutes} phút và không thể thêm giờ tiếp.`;
  els.extendTimeLimitNote.classList.add("is-limited");
  els.extendTimeLimitNote.classList.toggle("is-exhausted", remainingMinutes <= 0);
}

function openExtendTimeModal(taskId) {
  if (!requirePermission("extendTaskTime", "Tài khoản của bạn chưa được cấp quyền thêm giờ công việc.")) return;

  const task = state.tasks.find((item) => item.id === taskId);

  if (!task) {
    toast("Không tìm thấy công việc cần thêm giờ.", "error");
    return;
  }

  if (isHotelTask(task)) {
    if (!isAdminProfile() || !isAdminHotelTimeEditingAllowed()) {
      toast("Hãy bật “Admin có quyền chỉnh/thêm giờ cho phiếu Hotel” trong Cài đặt Phiếu công việc trước.", "error");
      return;
    }
  }

  if (isTaskOverdueForTimeExtension(task) && !isOverdueTimeExtensionAllowed()) {
    toast("Quá hạn thời gian không thể thêm giờ", "error");
    return;
  }

  if (!canAdminExtendTaskTime(task, "admin")) {
    toast("Chỉ có thể thêm giờ cho công việc đang làm hoặc đang yêu cầu làm lại.", "error");
    return;
  }

  const remainingMinutes = getRemainingExtendMinutes(task);
  if (remainingMinutes !== null && remainingMinutes <= 0) {
    toast(`Công việc này đã dùng đủ giới hạn ${getConfiguredMaxExtendMinutes()} phút.`, "error");
    return;
  }

  state.extendTimeTaskId = taskId;
  els.extendTimeTaskTitle.textContent = task.title || "Công việc";
  els.extendMinutes.value = String(remainingMinutes === null ? 15 : Math.min(15, remainingMinutes));
  updateExtendTimeLimitUI(task);
  els.newExtendReason.value = "";
  state.extendReasonListExpanded = false;
  renderExtendReasonOptions();
  els.extendTimeModal.classList.remove("hidden");
}

function closeExtendTimeModal() {
  state.extendTimeTaskId = null;
  els.extendTimeModal?.classList.add("hidden");
}

$$("[data-close-extend-modal]").forEach((button) => {
  button.addEventListener("click", closeExtendTimeModal);
});

els.addExtendReasonBtn?.addEventListener("click", async () => {
  if (!requirePermission("extendTaskTime", "Tài khoản của bạn chưa được cấp quyền quản lý mục đích thêm giờ.")) return;

  const name = els.newExtendReason.value.trim();

  if (!name) {
    toast("Vui lòng nhập mục đích thêm giờ.", "error");
    return;
  }

  const existing = getAllTimeExtensionReasons().some((reason) => reason.toLowerCase() === name.toLowerCase());

  if (existing) {
    els.extendReasonSelect.value = getAllTimeExtensionReasons().find((reason) => reason.toLowerCase() === name.toLowerCase()) || name;
    els.newExtendReason.value = "";
    toast("Mục đích này đã có trong danh sách.", "info");
    return;
  }

  setButtonLoading(els.addExtendReasonBtn, true, "Đang thêm...");

  try {
    const reasonRef = doc(collection(db, "timeExtensionReasons"));
    await setDoc(reasonRef, {
      id: reasonRef.id,
      name,
      active: true,
      createdByUid: state.user.uid,
      createdByName: state.profile.name || state.user.email,
      createdAt: serverTimestamp()
    });

    els.newExtendReason.value = "";
    renderExtendReasonOptions(name);
    els.extendReasonSelect.value = name;
    toast("Đã thêm mục đích thêm giờ vào danh sách.", "success");
  } catch (error) {
    console.error(error);
    toast("Không thêm được mục đích. Kiểm tra Firestore Rules timeExtensionReasons.", "error");
  } finally {
    setButtonLoading(els.addExtendReasonBtn, false);
  }
});

els.extendReasonListToggle?.addEventListener("click", () => {
  setExtendReasonListExpanded(!state.extendReasonListExpanded);
});

els.extendReasonList?.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-delete-extend-reason-id]");

  if (!button || !hasPermission("extendTaskTime")) return;

  const reasonId = button.dataset.deleteExtendReasonId;
  const reasonName = button.dataset.deleteExtendReasonName || "mục đích này";

  if (!reasonId) return;

  const confirmed = confirm(`Bạn có chắc muốn xoá mục đích thêm giờ “${reasonName}” không?`);

  if (!confirmed) return;

  setButtonLoading(button, true, "Đang xoá...");

  try {
    await deleteDoc(doc(db, "timeExtensionReasons", reasonId));

    if (els.extendReasonSelect.value === reasonName) {
      els.extendReasonSelect.value = "";
    }

    toast(`Đã xoá mục đích thêm giờ “${reasonName}”.`, "success");
  } catch (error) {
    console.error(error);
    toast("Không xoá được mục đích thêm giờ. Kiểm tra Firestore Rules timeExtensionReasons.", "error");
  } finally {
    setButtonLoading(button, false);
  }
});

async function ensureCustomTimeExtensionReason(name) {
  const cleanName = String(name || "").trim();

  if (!cleanName || !hasPermission("extendTaskTime")) return;

  const existed = (state.timeExtensionReasons || []).some((reason) =>
    String(reason.name || "").trim().toLowerCase() === cleanName.toLowerCase()
  );

  if (existed) return;

  const reasonRef = doc(collection(db, "timeExtensionReasons"));

  await setDoc(reasonRef, {
    id: reasonRef.id,
    name: cleanName,
    active: true,
    createdByUid: state.user.uid,
    createdByName: state.profile.name || state.user.email,
    createdAt: serverTimestamp()
  });
}

els.extendTimeForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!requirePermission("extendTaskTime", "Tài khoản của bạn chưa được cấp quyền thêm giờ công việc.")) return;

  const taskId = state.extendTimeTaskId;
  const minutes = Number(els.extendMinutes.value || 0);
  const typedReason = els.newExtendReason.value.trim();
  const selectedReason = els.extendReasonSelect.value;
  const reason = selectedReason || typedReason;

  if (!taskId) {
    toast("Không xác định được công việc cần thêm giờ.", "error");
    return;
  }

  if (!Number.isFinite(minutes) || minutes <= 0) {
    toast("Số phút thêm phải lớn hơn 0.", "error");
    return;
  }

  const currentTask = state.tasks.find((item) => item.id === taskId);
  const isHotel = isHotelTask(currentTask);
  if (isHotel && (!isAdminProfile() || !isAdminHotelTimeEditingAllowed())) {
    toast("Quyền chỉnh/thêm giờ Phiếu Hotel đang tắt.", "error");
    return;
  }
  const remainingBeforeSubmit = currentTask ? getRemainingExtendMinutes(currentTask) : null;
  if (remainingBeforeSubmit !== null && minutes > remainingBeforeSubmit) {
    toast(`Chỉ còn được thêm tối đa ${remainingBeforeSubmit} phút cho công việc này.`, "error");
    return;
  }

  if (!reason) {
    toast("Vui lòng chọn hoặc nhập mục đích thêm giờ. Nếu chưa có mục đích, Admin có thể tự tạo trong ô bên trên.", "error");
    return;
  }

  setButtonLoading(els.confirmExtendTimeBtn, true, "Đang cộng giờ...");

  try {
    // Nếu Admin nhập mục đích mới rồi bấm OK, tự lưu mục đích đó vào danh sách để lần sau chọn lại được.
    await ensureCustomTimeExtensionReason(reason);
    let updatedTask = null;
    if (isHotel) {
      const response = await extendHotelTaskTimeCallable({ taskId, minutes, reason });
      const updatedHotelTask = response.data?.task || {};
      updatedTask = {
        ...currentTask,
        deadlineMinutes: Number(updatedHotelTask.newDeadlineMinutes || currentTask.deadlineMinutes || 0),
        status: updatedHotelTask.status || currentTask.status
      };
    } else {
      const taskRef = doc(db, "tasks", taskId);
      await runTransaction(db, async (transaction) => {
      const taskSnap = await transaction.get(taskRef);

      if (!taskSnap.exists()) {
        throw new Error("Không tìm thấy công việc.");
      }

      const task = { id: taskSnap.id, ...taskSnap.data() };

      if (isTaskOverdueForTimeExtension(task) && !isOverdueTimeExtensionAllowed()) {
        throw new Error("Quá hạn thời gian không thể thêm giờ");
      }

      if (!canAdminExtendTaskTime(task, "admin")) {
        throw new Error("Chỉ có thể thêm giờ cho công việc đang làm hoặc đang yêu cầu làm lại.");
      }

      const configuredMaxMinutes = getConfiguredMaxExtendMinutes();
      const usedExtensionMinutes = getTaskExtensionTotalMinutes(task);
      if (configuredMaxMinutes && usedExtensionMinutes + minutes > configuredMaxMinutes) {
        const remaining = Math.max(0, configuredMaxMinutes - usedExtensionMinutes);
        throw new Error(`Cài đặt chỉ cho phép thêm tối đa ${configuredMaxMinutes} phút cho mỗi công việc. Công việc này còn ${remaining} phút.`);
      }

      const oldDeadlineMinutes = Number(task.deadlineMinutes || 0);
      const oldDeadlineDate = timestampToDate(task.deadlineAt) || new Date();
      const newDeadlineMinutes = oldDeadlineMinutes + minutes;
      const newDeadlineDate = new Date(oldDeadlineDate.getTime() + minutes * 60 * 1000);
      const now = new Date();
      const oldExtensions = Array.isArray(task.timeExtensions) ? task.timeExtensions : [];
      const extensionRecord = {
        minutes,
        reason,
        addedByUid: state.user.uid,
        addedByName: state.profile.name || state.user.email || "Admin",
        addedAt: Timestamp.fromDate(now)
      };
      const newStatus = task.status === "overdue" && newDeadlineDate.getTime() > now.getTime()
        ? "doing"
        : task.status;

      transaction.update(taskRef, {
        deadlineMinutes: newDeadlineMinutes,
        deadlineAt: Timestamp.fromDate(newDeadlineDate),
        status: newStatus,
        timeExtensionCount: oldExtensions.length + 1,
        timeExtensionTotalMinutes: Number(task.timeExtensionTotalMinutes || 0) + minutes,
        timeExtensions: [...oldExtensions, extensionRecord],
        lastTimeExtendedAt: Timestamp.fromDate(now),
        lastTimeExtendedByUid: state.user.uid,
        lastTimeExtendedByName: state.profile.name || state.user.email || "Admin"
      });

      updatedTask = {
        ...task,
        deadlineMinutes: newDeadlineMinutes,
        deadlineAt: Timestamp.fromDate(newDeadlineDate),
        status: newStatus
      };
      });
    }

    if (updatedTask?.assignedToUid) {
      await createNotifications([
        {
          recipientUid: updatedTask.assignedToUid,
          type: "task_time_extended",
          title: "Công việc được thêm giờ",
          message: `Admin đã thêm ${minutes} phút cho “${updatedTask.title}”. Mục đích: ${reason}.`,
          taskId,
          taskTitle: updatedTask.title
        },
        {
          recipientUid: state.user.uid,
          type: "task_time_extended_admin",
          title: "Đã thêm giờ công việc",
          message: `Bạn đã thêm ${minutes} phút cho “${updatedTask.title}”. Mục đích: ${reason}.`,
          taskId,
          taskTitle: updatedTask.title
        }
      ]);
    }

    closeExtendTimeModal();
    toast(`Đã cộng thêm ${minutes} phút vào công việc.`, "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không thêm giờ được cho công việc.", "error");
  } finally {
    setButtonLoading(els.confirmExtendTimeBtn, false);
  }
});

async function assignDraftTaskFromSupervisionLunch(lunchTaskId, sourceTaskId, button) {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được chọn và giao công việc từ Phiếu nghỉ trưa tự động.", "error");
    return;
  }
  if (!lunchTaskId || !sourceTaskId) return;

  setButtonLoading(button, true, "Đang giao...");
  try {
    const response = await assignDraftTaskFromSupervisionLunchCallable({
      lunchTaskId,
      sourceTaskId
    });
    const result = response.data || {};
    toast(
      `Đã giao “${result.sourceTaskTitle || "công việc"}” cho ${result.employeeName || "nhân viên"} và kết thúc Phiếu nghỉ trưa.`,
      "success"
    );
  } catch (error) {
    console.error(error);
    toast(error.message || "Không giao được công việc từ Phiếu nghỉ trưa tự động.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

async function submitTask(taskId, button) {
  setButtonLoading(button, true, "Đang gửi...");

  try {
    const taskRef = doc(db, "tasks", taskId);
    const taskSnap = await getDoc(taskRef);
    const task = taskSnap.exists()
      ? { id: taskSnap.id, ...taskSnap.data() }
      : state.tasks.find((item) => item.id === taskId);

    if (!task || task.assignedToUid !== state.user.uid) {
      throw new Error("Bạn không có quyền hoàn thành công việc này.");
    }

    const employeeTasksSnapshot = await getDocsFromServer(query(
      collection(db, "tasks"), where("assignedToUid", "==", state.user.uid)
    ));
    const freshEmployeeTasks = employeeTasksSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    if (getBlockingQueuePredecessor(task, freshEmployeeTasks)
      || (timestampToDate(task.queueStartAt)?.getTime() || 0) > Date.now()) {
      throw new Error("Hãy hoàn thành công việc trước khi bắt đầu hoặc gửi công việc này.");
    }

    if (isEmployeeCompletionLockedLunchTask(task)) {
      throw new Error(
        isScheduledGroupLockedLunchTask(task)
          ? "Phiếu nghỉ trưa này chỉ kết thúc khi Admin giao Phiếu lên lịch cho một nhân viên trong nhóm."
          : "Phiếu nghỉ trưa tự động do Giám sát tạo chỉ kết thúc khi Admin giao một công việc Chưa giao việc cho bạn."
      );
    }

    const photoBlockedMessage = getTaskPhotoCompletionBlockedMessage(task);
    if (photoBlockedMessage) {
      throw new Error(photoBlockedMessage);
    }

    await updateDoc(taskRef, {
      status: "submitted",
      submittedAt: serverTimestamp()
    });

    await createNotifications([
      {
        recipientUid: task.assignedByUid,
        type: "task_submitted",
        title: "Nhân viên báo hoàn thành",
        message: `${state.profile.name || "Nhân viên"} đã báo hoàn thành: ${task.title}. Vui lòng kiểm tra và xác nhận.`,
        taskId,
        taskTitle: task.title
      }
    ]);

    toast("Đã gửi báo hoàn thành. Vui lòng chờ Admin xác nhận.", "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không gửi được trạng thái hoàn thành.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

async function approveTask(taskId, button) {
  if (!requirePermission("reviewTasks", "Tài khoản của bạn chưa được cấp quyền duyệt kết quả công việc.")) return;
  setButtonLoading(button, true, "Đang xác nhận...");

  try {
    // Tính kết quả tại thời điểm Admin bấm duyệt, không lấy thời điểm nhân viên bấm "Hoàn thành".
    // Như vậy khi task đang ở trạng thái "Chờ Admin xác nhận", đồng hồ vẫn chạy bình thường
    // cho đến lúc Admin duyệt và kết quả nhanh/chậm phản ánh đúng thời gian duyệt thực tế.
    const approvedDate = new Date();
    // Phiếu Ship và Phiếu nghỉ trưa tự động của “Giám sát công việc” chốt thời gian
    // tại lúc nhân viên bấm “Hoàn thành”, không cộng thời gian chờ Admin duyệt.
    // Với Phiếu nghỉ trưa Giám sát, accumulatedWorkedMs vẫn chứa phần phút Admin
    // đã cài đặt cộng sẵn (kể cả khi phần cộng sẵn là 0 phút).
    const taskRef = doc(db, "tasks", taskId);
    let task;
    let result;
    await runTransaction(db, async (transaction) => {
      const taskSnap = await transaction.get(taskRef);
      if (!taskSnap.exists()) throw new Error("Không tìm thấy công việc.");
      task = { id: taskSnap.id, ...taskSnap.data() };
      if (task.status !== "submitted") {
        throw new Error("Công việc chưa ở trạng thái chờ xác nhận.");
      }
      const resultCalculatedAt = (
        isShipTask(task)
        || (isLunchBreakTask(task) && task.autoCreatedByWorkSupervision === true)
      )
        ? (timestampToDate(task.submittedAt) || approvedDate)
        : approvedDate;
      result = calculateResultAt(task, resultCalculatedAt);
      transaction.update(taskRef, {
        status: "completed",
        approvedAt: Timestamp.fromDate(approvedDate),
        actualMinutes: result.actualMinutes,
        resultType: result.resultType,
        differenceMinutes: result.differenceMinutes,
        differencePercent: result.differencePercent
      });
    });

    // Dừng ngay công việc vừa xử lý khỏi danh sách chờ phát chuông.
    // Nếu vẫn còn công việc khác chờ xác nhận, âm báo tiếp tục phát.
    markTaskReviewDecisionLocally(taskId, "completed");

    const resultText = taskResultShortText(result);

    await createNotifications([
      {
        recipientUid: task.assignedToUid,
        type: "task_approved",
        title: "Công việc đã được Admin xác nhận",
        message: `Công việc “${task.title}” đã hoàn thành. Kết quả: ${resultText}.`,
        taskId,
        taskTitle: task.title
      },
      {
        recipientUid: state.user.uid,
        type: "task_approved_admin",
        title: "Đã xác nhận hoàn thành",
        message: `Bạn đã xác nhận “${task.title}” của ${task.assignedToName}. Kết quả: ${resultText}.`,
        taskId,
        taskTitle: task.title
      }
    ]);

    toast("Đã xác nhận hoàn thành, tính kết quả và gửi thông báo.", "success");
  } catch (error) {
    console.error(error);
    toast(error.message || "Không xác nhận được công việc.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

async function endAssignedTask(taskId, button) {
  if (!requirePermission("reviewTasks", "Tài khoản của bạn chưa được cấp quyền chủ động kết thúc công việc.")) return;

  if (isEndTaskButtonHidden()) {
    toast("Cài đặt hiện tại không cho hiển thị hoặc sử dụng nút Kết thúc trong Phiếu công việc.", "error");
    return;
  }

  setButtonLoading(button, true, "Đang kết thúc...");

  try {
    const taskSnap = await getDoc(doc(db, "tasks", taskId));

    if (!taskSnap.exists()) {
      throw new Error("Không tìm thấy công việc.");
    }

    const task = {
      id: taskSnap.id,
      ...taskSnap.data()
    };

    if (isScheduledGroupLockedLunchTask(task)) {
      throw new Error("Phiếu nghỉ trưa này chỉ kết thúc khi Phiếu lên lịch được giao cho một nhân viên trong nhóm.");
    }

    if (!task.assignedToUid) {
      throw new Error("Công việc này chưa được giao cho nhân viên.");
    }

    if (!["doing", "lunch_break", "hotel", "redo", "overdue"].includes(task.status)) {
      throw new Error("Chỉ có thể kết thúc trực tiếp công việc đã giao đang còn thực hiện.");
    }

    const endedAt = new Date();
    const endedTimestamp = Timestamp.fromDate(endedAt);
    const result = calculateResultAt(task, endedAt);
    const endedByUid = state.user?.uid || "";
    const endedByName = state.profile?.name || state.profile?.email || "Admin";

    await updateDoc(doc(db, "tasks", taskId), {
      status: "completed",
      submittedAt: endedTimestamp,
      approvedAt: endedTimestamp,
      actualMinutes: result.actualMinutes,
      resultType: result.resultType,
      differenceMinutes: result.differenceMinutes,
      differencePercent: result.differencePercent,
      adminEndedAt: endedTimestamp,
      adminEndedByUid: endedByUid,
      adminEndedByName: endedByName
    });

    // Bảo đảm task không còn nằm trong danh sách phát âm báo chờ Admin duyệt.
    markTaskReviewDecisionLocally(taskId, "completed");

    // Nếu nhân viên có các công việc đang chờ đến lượt phía sau, kéo lại mốc bắt đầu
    // ngay sau thời điểm Admin chủ động kết thúc công việc hiện tại.
    await reflowQueuedTasksForEmployee(task.assignedToUid, taskId, endedAt);

    const employeeName = getEmployeeDisplayNameByUid(task.assignedToUid, task.assignedToName);
    const isLunchBreak = isLunchBreakTask(task);
    const resultText = taskResultShortText(result);

    const notifications = [
      {
        recipientUid: state.user.uid,
        type: isLunchBreak ? "task_approved_admin" : "task_admin_ended_admin",
        title: isLunchBreak ? "Đã kết thúc nghỉ trưa" : "Đã chủ động kết thúc công việc",
        message: isLunchBreak
          ? `Bạn đã kết thúc phiếu Nghỉ trưa “${task.title}” của ${employeeName}. Thời gian nghỉ: ${result.actualMinutes} phút.`
          : `Bạn đã kết thúc “${task.title}” của ${employeeName}. Kết quả: ${resultText}.`,
        taskId,
        taskTitle: task.title
      }
    ];

    if (task.assignedToUid) {
      notifications.unshift({
        recipientUid: task.assignedToUid,
        type: isLunchBreak ? "task_approved" : "task_admin_ended",
        title: isLunchBreak ? "Phiếu Nghỉ trưa đã kết thúc" : "Công việc đã được Admin kết thúc",
        message: isLunchBreak
          ? `Admin đã kết thúc phiếu Nghỉ trưa “${task.title}”. Bạn đã nghỉ trưa được ${result.actualMinutes} phút.`
          : `Admin đã chủ động kết thúc công việc “${task.title}”. Kết quả: ${resultText}.`,
        taskId,
        taskTitle: task.title
      });
    }

    await createNotifications(notifications);

    toast(
      isLunchBreak
        ? "Đã kết thúc phiếu Nghỉ trưa và chuyển sang trạng thái Đã hoàn thành."
        : "Đã chủ động kết thúc công việc, tính kết quả và chuyển sang Đã hoàn thành.",
      "success"
    );
  } catch (error) {
    console.error(error);
    toast(error.message || "Không kết thúc được công việc.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

function formatPercent(value) {
  const numberValue = Number(value || 0);

  if (!Number.isFinite(numberValue)) return "0";

  return Number.isInteger(numberValue)
    ? String(numberValue)
    : String(Number(numberValue.toFixed(1)));
}

function calculateResultDifferencePercent(resultType, differenceMinutes, deadlineMinutes, actualMinutes) {
  const diff = Number(differenceMinutes || 0);
  const deadline = Number(deadlineMinutes || 0);
  const actual = Number(actualMinutes || 0);

  if (!diff || resultType === "on_time") return 0;

  // Với công việc làm chậm, phần trăm hiển thị phải tính theo tổng thời gian thực tế,
  // để trường hợp quy định 4 phút nhưng làm 8 phút sẽ hiển thị chậm hơn 4 phút (50%),
  // không còn nhảy thành 100% gây hiểu nhầm.
  const baseMinutes = resultType === "slower" ? actual : deadline;

  if (baseMinutes <= 0) return 0;

  return Number(((diff / baseMinutes) * 100).toFixed(1));
}

function taskResultShortText(result) {
  const percent = formatPercent(result.differencePercent);

  if (result.resultType === "faster") return `nhanh hơn ${result.differenceMinutes} phút (${percent}%)`;
  if (result.resultType === "slower") return `chậm hơn ${result.differenceMinutes} phút (${percent}%)`;
  return "đúng thời gian";
}

async function requestRedo(taskId, button) {
  if (!requirePermission("reviewTasks", "Tài khoản của bạn chưa được cấp quyền yêu cầu làm lại.")) return;
  setButtonLoading(button, true, "Đang cập nhật...");

  try {
    const visibleTask = state.tasks.find((item) => item.id === taskId);
    const requestedAt = Timestamp.now();
    const requestedByUid = state.user?.uid || "";
    const requestedByName = state.profile?.name || state.user?.email || "Admin";

    if (isHotelTask(visibleTask)) {
      await assertNoOtherActiveHotelTask([taskId]);
    }

    const taskRef = doc(db, "tasks", taskId);
    let task;
    await runTransaction(db, async (transaction) => {
      const taskSnap = await transaction.get(taskRef);
      if (!taskSnap.exists()) throw new Error("Không tìm thấy công việc.");
      task = { id: taskSnap.id, ...taskSnap.data() };
      if (task.status !== "submitted") {
        throw new Error("Công việc không còn ở trạng thái chờ xác nhận.");
      }
      transaction.update(taskRef, {
        status: "redo",
        submittedAt: null,
        redoRequestHistory: arrayUnion({
          requestedAt,
          requestedByUid,
          requestedByName,
          previousStatus: task.status
        }),
        redoRequestCount: increment(1),
        lastRedoRequestedAt: requestedAt,
        lastRedoRequestedByUid: requestedByUid,
        lastRedoRequestedByName: requestedByName
      });
    });

    // Dừng ngay công việc vừa bị yêu cầu làm lại khỏi danh sách chờ phát chuông.
    // Nếu còn công việc khác chờ xác nhận, chuông vẫn tiếp tục.
    markTaskReviewDecisionLocally(taskId, "redo");

    if (task) {
      await createNotifications([
        {
          recipientUid: task.assignedToUid,
          type: "task_redo",
          title: "Admin yêu cầu làm lại",
          message: `Công việc “${task.title}” cần làm lại. Vui lòng kiểm tra lại yêu cầu.`,
          taskId,
          taskTitle: task.title
        }
      ]);
    }

    toast("Đã yêu cầu nhân viên làm lại và lưu lịch sử.", "success");
  } catch (error) {
    console.error(error);
    toast("Không cập nhật được yêu cầu làm lại.", "error");
  } finally {
    setButtonLoading(button, false);
  }
}

function closeCompletedActualTimeEditModal() {
  state.editingCompletedTaskActualTimeId = null;
  els.actualTimeEditModal?.classList.add("hidden");
  els.actualTimeEditModal?.setAttribute("aria-hidden", "true");
  document.body.classList.remove("completed-actual-time-edit-open");
}

function getCompletedActualTimeEditInputMinutes() {
  const hours = Number(els.actualTimeEditHours?.value || 0);
  const minutes = Number(els.actualTimeEditMinutes?.value || 0);
  const task = state.tasks.find((item) => item.id === state.editingCompletedTaskActualTimeId);
  const seconds = isHotelTask(task) || isLunchBreakTask(task)
    ? Number(els.actualTimeEditSeconds?.value || 0) : 0;
  if (!Number.isInteger(hours) || hours < 0 || hours > 168) return null;
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 59) return null;
  if (!Number.isInteger(seconds) || seconds < 0 || seconds > 59) return null;
  const totalSeconds = (hours * 3600) + (minutes * 60) + seconds;
  return totalSeconds <= 168 * 3600 ? totalSeconds / 60 : null;
}

function updateCompletedActualTimeEditPreview() {
  if (!els.actualTimeEditPreview) return;
  const task = state.tasks.find((item) => item.id === state.editingCompletedTaskActualTimeId);
  const totalMinutes = getCompletedActualTimeEditInputMinutes();
  if (!task || totalMinutes === null) {
    els.actualTimeEditPreview.textContent = "Vui lòng nhập thời gian hợp lệ.";
    els.actualTimeEditPreview.classList.add("is-error");
    return;
  }

  try {
    if (isHotelTask(task)) {
      const actualSeconds = Math.round(totalMinutes * 60);
      const deadlineSeconds = Math.max(0, Math.round(Number(task.deadlineMinutes || 0) * 60));
      const overtimeSeconds = Math.max(0, actualSeconds - deadlineSeconds);
      els.actualTimeEditPreview.textContent = overtimeSeconds > 0
        ? `Thời gian Hotel mới: ${formatHotelDuration(actualSeconds / 60)}. Làm quá quy định ${formatHotelDuration(overtimeSeconds / 60)}; Phiếu nghỉ trưa bù sẽ được cập nhật tương ứng.`
        : `Thời gian Hotel mới: ${formatHotelDuration(actualSeconds / 60)} / quy định ${formatHotelDuration(deadlineSeconds / 60)}. Thời gian Hotel còn lại trong ngày sẽ được tính lại.`;
      els.actualTimeEditPreview.classList.remove("is-error");
      return;
    }

    if (isLunchBreakTask(task)) {
      els.actualTimeEditPreview.textContent = `Thời gian nghỉ trưa thực tế mới: ${formatMinutes(totalMinutes)}. Thời điểm báo hoàn thành và Admin duyệt sẽ không đổi.`;
      els.actualTimeEditPreview.classList.remove("is-error");
      return;
    }

    const result = calculateResultFromActualMinutes(task, totalMinutes);
    const resultText = taskResultShortText(result);
    els.actualTimeEditPreview.textContent = `Kết quả mới dự kiến: ${resultText}. Thời gian thực tế ${formatMinutes(totalMinutes)} / quy định ${formatMinutes(task.deadlineMinutes)}.`;
    els.actualTimeEditPreview.classList.remove("is-error");
  } catch (error) {
    els.actualTimeEditPreview.textContent = error.message || "Không tính được kết quả mới.";
    els.actualTimeEditPreview.classList.add("is-error");
  }
}

function openCompletedActualTimeEditModal(taskId) {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được sửa thời gian thực tế của công việc đã hoàn thành.", "error");
    return;
  }
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task || task.status !== "completed") {
    toast("Chỉ có thể sửa công việc đã hoàn thành.", "error");
    return;
  }
  if (isHotelTask(task) && !isAdminHotelTimeEditingAllowed()) {
    toast("Hãy bật “Admin có quyền chỉnh/thêm giờ cho phiếu Hotel” trong Cài đặt Phiếu công việc trước.", "error");
    return;
  }
  if (!isHotelTask(task) && !isCompletedTaskActualTimeEditAllowed()) {
    toast("Hãy bật “Sửa phiếu công việc đã hoàn thành” trong Cài đặt Phiếu công việc trước.", "error");
    return;
  }

  const storedHotelSeconds = Number(task.hotelActualSeconds || 0);
  const currentActualSeconds = isHotelTask(task)
    ? Math.max(0, Math.round(
      storedHotelSeconds > 0 || task.hotelActualSecondsManuallyEdited === true
        ? storedHotelSeconds
        : Number(task.actualMinutes || 0) * 60
    ))
    : isLunchBreakTask(task)
      ? Math.max(0, Math.round(getLunchBreakActualMinutes(task) * 60))
      : Math.max(0, Math.trunc(Number(task.actualMinutes || 0))) * 60;
  const currentActualMinutes = currentActualSeconds / 60;
  state.editingCompletedTaskActualTimeId = task.id;
  if (els.actualTimeEditTaskTitle) els.actualTimeEditTaskTitle.textContent = task.title || "Công việc";
  if (els.actualTimeEditWorkOrderName) els.actualTimeEditWorkOrderName.textContent = `Phiếu: ${task.workOrderName || "Phiếu công việc"}`;
  if (els.actualTimeEditCurrentValue) {
    els.actualTimeEditCurrentValue.textContent = isHotelTask(task)
      ? formatHotelDuration(currentActualMinutes)
      : formatMinutes(currentActualMinutes);
  }
  if (els.actualTimeEditDeadlineValue) {
    els.actualTimeEditDeadlineValue.textContent = isHotelTask(task)
      ? formatHotelDuration(task.deadlineMinutes)
      : formatMinutes(task.deadlineMinutes);
  }
  if (els.actualTimeEditHours) els.actualTimeEditHours.value = String(Math.floor(currentActualSeconds / 3600));
  if (els.actualTimeEditMinutes) els.actualTimeEditMinutes.value = String(Math.floor((currentActualSeconds % 3600) / 60));
  if (els.actualTimeEditSeconds) els.actualTimeEditSeconds.value = String(currentActualSeconds % 60);
  els.actualTimeEditSecondsField?.classList.toggle("hidden", !(isHotelTask(task) || isLunchBreakTask(task)));
  updateCompletedActualTimeEditPreview();

  els.actualTimeEditModal?.classList.remove("hidden");
  els.actualTimeEditModal?.setAttribute("aria-hidden", "false");
  document.body.classList.add("completed-actual-time-edit-open");
  requestAnimationFrame(() => els.actualTimeEditHours?.focus({ preventScroll: true }));
}

async function saveCompletedActualTimeEdit(event) {
  event.preventDefault();
  if (!isAdminProfile()) {
    toast("Chỉ Admin được sửa thời gian thực tế.", "error");
    return;
  }
  const taskId = state.editingCompletedTaskActualTimeId;
  const totalMinutes = getCompletedActualTimeEditInputMinutes();
  if (!taskId || totalMinutes === null) {
    toast("Thời gian thực tế không hợp lệ. Hãy nhập từ 0 đến 168 giờ 00 phút.", "error");
    return;
  }

  setButtonLoading(els.saveActualTimeEditBtn, true, "Đang lưu...");
  try {
    const taskRef = doc(db, "tasks", taskId);
    const taskSnap = await getDoc(taskRef);
    if (!taskSnap.exists()) throw new Error("Không tìm thấy công việc.");
    const task = { id: taskSnap.id, ...taskSnap.data() };

    if (task.status !== "completed") throw new Error("Công việc này không còn ở trạng thái Đã hoàn thành.");
    if (isLunchBreakTask(task)) {
      if (!isCompletedTaskActualTimeEditAllowed()) {
        throw new Error("Chế độ sửa Phiếu công việc đã hoàn thành đang tắt.");
      }
      const actualSeconds = Math.round(totalMinutes * 60);
      await editCompletedLunchActualTimeCallable({ taskId, actualSeconds });
      closeCompletedActualTimeEditModal();
      toast(`Đã sửa thời gian nghỉ trưa thực tế thành ${formatMinutes(actualSeconds / 60)}.`, "success");
      return;
    }
    if (isHotelTask(task)) {
      if (!isAdminHotelTimeEditingAllowed()) {
        throw new Error("Quyền chỉnh thời gian Phiếu Hotel đang tắt.");
      }
      const actualSeconds = Math.round(totalMinutes * 60);
      await editCompletedHotelActualTimeCallable({ taskId, actualSeconds });
      closeCompletedActualTimeEditModal();
      toast(`Đã sửa thời gian Hotel thực tế thành ${formatHotelDuration(actualSeconds / 60)} và cập nhật lại hạn mức trong ngày.`, "success");
      return;
    }
    if (!isCompletedTaskActualTimeEditAllowed()) {
      throw new Error("Chế độ sửa Phiếu công việc đã hoàn thành đang tắt.");
    }

    const oldActualMinutes = Math.max(0, Math.trunc(Number(task.actualMinutes || 0)));
    const result = calculateResultFromActualMinutes(task, totalMinutes);
    const editedAt = Timestamp.now();
    const editedByUid = state.user?.uid || "";
    const editedByName = state.profile?.name || state.profile?.email || state.user?.email || "Admin";
    const updatePayload = {
      actualMinutes: result.actualMinutes,
      resultType: result.resultType,
      differenceMinutes: result.differenceMinutes,
      differencePercent: result.differencePercent,
      actualMinutesManuallyEdited: true,
      actualMinutesEditedAt: editedAt,
      actualMinutesEditedByUid: editedByUid,
      actualMinutesEditedByName: editedByName,
      actualMinutesEditCount: increment(1),
      actualMinutesEditHistory: arrayUnion({
        editedAt,
        editedByUid,
        editedByName,
        fromMinutes: oldActualMinutes,
        toMinutes: result.actualMinutes,
        resultType: result.resultType,
        differenceMinutes: result.differenceMinutes,
        differencePercent: result.differencePercent
      })
    };

    if (!Number.isFinite(Number(task.actualMinutesOriginal))) {
      updatePayload.actualMinutesOriginal = oldActualMinutes;
    }

    await updateDoc(taskRef, updatePayload);
    closeCompletedActualTimeEditModal();
    toast(`Đã sửa thời gian thực tế thành ${formatMinutes(result.actualMinutes)}. Kết quả mới: ${taskResultShortText(result)}.`, "success");
  } catch (error) {
    console.error("Không sửa được thời gian thực tế:", error);
    toast(error.message || "Không sửa được thời gian thực tế.", "error");
  } finally {
    setButtonLoading(els.saveActualTimeEditBtn, false);
  }
}

els.actualTimeEditHours?.addEventListener("input", updateCompletedActualTimeEditPreview);
els.actualTimeEditMinutes?.addEventListener("input", updateCompletedActualTimeEditPreview);
els.actualTimeEditSeconds?.addEventListener("input", updateCompletedActualTimeEditPreview);
els.actualTimeEditForm?.addEventListener("submit", saveCompletedActualTimeEdit);
document.querySelectorAll("[data-close-actual-time-edit]").forEach((button) => {
  button.addEventListener("click", closeCompletedActualTimeEditModal);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !els.actualTimeEditModal?.classList.contains("hidden")) {
    event.preventDefault();
    closeCompletedActualTimeEditModal();
  }
});

function calculateResult(task) {
  const completedAt = timestampToDate(task.approvedAt) || timestampToDate(task.submittedAt);

  if (!completedAt) {
    throw new Error("Thiếu thời gian hoàn thành.");
  }

  return calculateResultAt(task, completedAt);
}

function calculateResultAt(task, completedAt) {
  const activeStartAt = timestampToDate(task.queueStartAt) || timestampToDate(task.dispatchedAt) || timestampToDate(task.createdAt);

  if (!activeStartAt || !(completedAt instanceof Date)) {
    throw new Error("Thiếu thời gian bắt đầu hoặc thời gian hoàn thành.");
  }

  const accumulatedWorkedMs = Number(task.accumulatedWorkedMs || 0);
  const actualMs = accumulatedWorkedMs + Math.max(0, completedAt.getTime() - activeStartAt.getTime());
  const actualMinutes = Math.max(0, Math.ceil(actualMs / 60000));

  return calculateResultFromActualMinutes(task, actualMinutes);
}

function calculateResultFromActualMinutes(task, actualMinutesInput) {
  const actualMinutes = Math.max(0, Math.trunc(Number(actualMinutesInput || 0)));
  const deadlineMinutes = Number(task.deadlineMinutes || 0);

  if (deadlineMinutes <= 0) {
    throw new Error("Thời gian quy định không hợp lệ.");
  }

  let resultType = "on_time";

  // Nếu task đã được Admin “Thêm giờ”, thời gian quy định mới là tổng thời gian sau khi cộng thêm.
  // Nhân viên hoàn thành trong hoặc trước hạn mới sẽ được ghi nhận là đúng giờ,
  // không tính là nhanh hơn theo mốc thời gian cũ trước khi được thêm giờ.
  if (actualMinutes > deadlineMinutes) {
    resultType = "slower";
  } else if (actualMinutes < deadlineMinutes && !hasTaskTimeExtensions(task)) {
    resultType = "faster";
  }

  const differenceMinutes = resultType === "on_time"
    ? 0
    : Math.abs(deadlineMinutes - actualMinutes);
  const differencePercent = calculateResultDifferencePercent(resultType, differenceMinutes, deadlineMinutes, actualMinutes);

  return {
    actualMinutes,
    resultType,
    differenceMinutes,
    differencePercent
  };
}

// Cập nhật đồng hồ đếm ngược mỗi giây mà không cần đọc lại database.
setInterval(updateCountdowns, 1000);

function updateCountdowns() {
  const queuePredecessors = getQueuePredecessorsByTaskId();
  $$("[data-scheduled-assignment-deadline-ms]").forEach((countdown) => {
    const deadlineMs = Number(countdown.dataset.scheduledAssignmentDeadlineMs || 0);
    const countdownMinutes = normalizeScheduledCountdownMinutes(
      countdown.dataset.scheduledAssignmentCountdownMinutes
    );
    const remainingMs = deadlineMs - Date.now();
    countdown.textContent = remainingMs > 0
      ? "Còn " + formatCountdown(remainingMs) + " để giao Phiếu"
      : `Đã hết ${countdownMinutes} phút - chờ giao việc`;
    countdown.classList.toggle("is-expired", remainingMs <= 0);
  });

  $$('[data-task-card]').forEach((card) => {
    const rawStatus = card.dataset.rawStatus;
    const countdowns = Array.from(card.querySelectorAll('[data-countdown]'));

    if (!countdowns.length) return;

    const setCountdownText = (text) => {
      countdowns.forEach((countdown) => {
        countdown.textContent = text;
      });
    };

    if (rawStatus === "draft") {
      setCountdownText("Chưa giao việc");
      return;
    }

    if (rawStatus === "waiting_assignee") {
      const remainingPauseMs = Number(card.dataset.remainingPauseMs || 0);
      setCountdownText(remainingPauseMs > 0
        ? `Tạm dừng - còn ${formatCountdown(remainingPauseMs)}`
        : "Chờ chọn người - chưa bắt đầu");
      card.classList.remove("is-overdue", "is-near-due", "is-queued");
      return;
    }

    if (rawStatus === "completed") {
      setCountdownText("Đã hoàn thành");
      return;
    }

    const queueStartMs = Number(card.dataset.queueStartMs || 0);
    const predecessor = queuePredecessors.get(card.dataset.taskId);

    if (predecessor || (queueStartMs && Date.now() < queueStartMs)) {
      setCountdownText(predecessor
        ? "Chờ công việc trước hoàn thành"
        : `Chờ đến lượt (bắt đầu ${formatDateTime(new Date(queueStartMs))})`);
      card.classList.add("is-queued");
      card.classList.remove("is-overdue", "is-near-due");
      return;
    }

    card.classList.remove("is-queued");

    const deadlineMs = Number(card.dataset.deadlineMs || 0);

    if (!deadlineMs) {
      setCountdownText("--");
      return;
    }

    const remainingMs = deadlineMs - Date.now();

    setCountdownText(remainingMs >= 0
      ? `Còn ${formatCountdown(remainingMs)}`
      : `Quá hạn ${formatCountdown(remainingMs)}`);

    card.classList.toggle("is-overdue", remainingMs <= 0 && rawStatus !== "completed");

    const deadlineMinutes = Number(card.dataset.deadlineMinutes || 0);
    const nearThreshold = Math.min(
      15 * 60 * 1000,
      Math.max(1, deadlineMinutes) * 60 * 1000 * 0.2
    );

    card.classList.toggle(
      "is-near-due",
      remainingMs > 0 && remainingMs <= nearThreshold
    );
  });
}

function getFriendlyFirebaseError(error) {
  const code = error?.code || "";

  const messages = {
    "auth/email-already-in-use": "Email này đã được dùng cho tài khoản khác.",
    "auth/invalid-email": "Email không hợp lệ.",
    "auth/weak-password": "Mật khẩu quá yếu, cần ít nhất 6 ký tự.",
    "permission-denied": "Bạn không có quyền ghi dữ liệu. Kiểm tra Firestore Rules."
  };

  return messages[code] || error.message || "Có lỗi xảy ra.";
}


// =========================
// Nạp sự kiện Google Calendar thành Phiếu công việc nháp
// Calendar ID và API Key được lưu phía máy chủ qua Cloud Function.
// API Key không được trả ngược về frontend; khi đã lưu, Admin có thể để trống ô API Key.
// =========================
let googleCalendarPreviewState = null;

function getLocalIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addLocalDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function getGoogleCalendarSuggestedRange(mode) {
  const now = new Date();
  if (mode === "today") {
    const day = getLocalIsoDate(now);
    return { from: day, to: day };
  }
  if (mode === "week") {
    const day = now.getDay() || 7;
    const monday = addLocalDays(now, 1 - day);
    return { from: getLocalIsoDate(monday), to: getLocalIsoDate(addLocalDays(monday, 6)) };
  }
  if (mode === "month") {
    return {
      from: getLocalIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)),
      to: getLocalIsoDate(new Date(now.getFullYear(), now.getMonth() + 1, 0))
    };
  }
  return {
    from: els.googleCalendarFromDate?.value || getLocalIsoDate(now),
    to: els.googleCalendarToDate?.value || getLocalIsoDate(now)
  };
}

function syncGoogleCalendarRangeUI() {
  const mode = els.googleCalendarRangeMode?.value || "today";
  const isCustom = mode === "custom";
  els.googleCalendarCustomRange?.classList.toggle("hidden", !isCustom);
  if (!isCustom) {
    const range = getGoogleCalendarSuggestedRange(mode);
    if (els.googleCalendarFromDate) els.googleCalendarFromDate.value = range.from;
    if (els.googleCalendarToDate) els.googleCalendarToDate.value = range.to;
  }
}

function setGoogleCalendarSavedStatus({ hasApiKey = false, calendarId = "" } = {}) {
  const status = els.googleCalendarSavedStatus;
  if (!status) return;
  if (calendarId || hasApiKey) {
    status.textContent = hasApiKey
      ? "Đã lưu Calendar ID và API Key. Chỉ nhập lại khi muốn thay đổi."
      : "Đã lưu Calendar ID. Hãy nhập API Key để hoàn tất cấu hình.";
    status.classList.add("is-saved");
  } else {
    status.textContent = "Chưa có cấu hình đã lưu.";
    status.classList.remove("is-saved");
  }
}

function setGoogleCalendarPrimaryButtonLabel(label = "Xuất lịch") {
  if (!els.syncGoogleCalendarBtn) return;
  els.syncGoogleCalendarBtn.textContent = label;
  els.syncGoogleCalendarBtn.dataset.originalText = label;
}

function resetGoogleCalendarPreview() {
  googleCalendarPreviewState = null;
  els.googleCalendarSetupSection?.classList.remove("hidden");
  els.googleCalendarPreviewSection?.classList.add("hidden");
  if (els.googleCalendarPreviewList) els.googleCalendarPreviewList.innerHTML = "";
  if (els.googleCalendarPreviewSummary) els.googleCalendarPreviewSummary.textContent = "";
  if (els.googleCalendarSelectAll) {
    els.googleCalendarSelectAll.checked = false;
    els.googleCalendarSelectAll.indeterminate = false;
  }
  if (els.googleCalendarSelectedCount) els.googleCalendarSelectedCount.textContent = "Đã chọn 0 phiếu";
  if (els.googleCalendarSecondaryBtn) els.googleCalendarSecondaryBtn.textContent = "Hủy";
  setGoogleCalendarPrimaryButtonLabel("Xuất lịch");
}

function getGoogleCalendarPreviewCheckboxes() {
  return Array.from(
    els.googleCalendarPreviewList?.querySelectorAll('input[type="checkbox"][data-calendar-selection-id]:not(:disabled)') || []
  );
}

function getSelectedGoogleCalendarEventIds() {
  return getGoogleCalendarPreviewCheckboxes()
    .filter((checkbox) => checkbox.checked)
    .map((checkbox) => String(checkbox.dataset.calendarSelectionId || ""))
    .filter(Boolean);
}

function updateGoogleCalendarPreviewSelectionUI({ preserveScroll = true } = {}) {
  const scroller = els.googleCalendarImportModal?.querySelector(".google-calendar-import-scroll");
  const previousScrollTop = preserveScroll && scroller ? scroller.scrollTop : null;
  const checkboxes = getGoogleCalendarPreviewCheckboxes();
  const selectedCount = checkboxes.filter((checkbox) => checkbox.checked).length;

  checkboxes.forEach((checkbox) => {
    checkbox.closest(".google-calendar-preview-item")?.classList.toggle("is-selected", checkbox.checked);
  });

  if (els.googleCalendarSelectedCount) {
    els.googleCalendarSelectedCount.textContent = `Đã chọn ${selectedCount}/${checkboxes.length} phiếu`;
  }
  if (els.googleCalendarSelectAll) {
    els.googleCalendarSelectAll.checked = checkboxes.length > 0 && selectedCount === checkboxes.length;
    els.googleCalendarSelectAll.indeterminate = selectedCount > 0 && selectedCount < checkboxes.length;
    els.googleCalendarSelectAll.disabled = checkboxes.length === 0;
  }
  setGoogleCalendarPrimaryButtonLabel(selectedCount > 0 ? `Xuất lịch (${selectedCount})` : "Xuất lịch");

  // Một số Safari/Chrome mobile có thể tự cuộn sai vị trí khi checkbox đổi trạng thái.
  // Giữ nguyên vị trí hiện tại để Admin có thể tiếp tục chọn các Phiếu kế tiếp.
  if (scroller && previousScrollTop !== null) {
    scroller.scrollTop = previousScrollTop;
    window.requestAnimationFrame(() => {
      scroller.scrollTop = previousScrollTop;
    });
  }
}

function formatCalendarPreviewDateTime(value, allDay = false) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "Không có thời gian";
  if (allDay) {
    return new Intl.DateTimeFormat("vi-VN", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    }).format(date);
  }
  return new Intl.DateTimeFormat("vi-VN", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function renderGoogleCalendarPreview(result = {}) {
  const items = Array.isArray(result.items) ? result.items : [];
  const selectableCount = items.filter((item) => item?.selectable).length;
  const existingCount = items.filter((item) => item?.wasImported).length;
  const disabledCount = items.filter((item) => !item?.selectable).length;

  if (els.googleCalendarPreviewSummary) {
    els.googleCalendarPreviewSummary.textContent = [
      `${items.length} sự kiện trong khoảng đã chọn`,
      `${selectableCount} phiếu có thể xuất`,
      existingCount ? `${existingCount} phiếu đã từng nạp` : "",
      disabledCount ? `${disabledCount} sự kiện không thể chọn` : ""
    ].filter(Boolean).join(" • ");
  }

  if (els.googleCalendarPreviewList) {
    if (!items.length) {
      els.googleCalendarPreviewList.innerHTML = `
        <div class="google-calendar-preview-empty">
          Không có sự kiện Google Calendar nào trong khoảng thời gian đã chọn.
        </div>`;
    } else {
      els.googleCalendarPreviewList.innerHTML = items.map((item, index) => {
        const selectable = Boolean(item?.selectable);
        const selectionId = escapeHtml(item?.selectionId || "");
        const workOrderName = escapeHtml(item?.workOrderName || "Phiếu chưa đặt tên");
        const summary = escapeHtml(item?.summary || "(Sự kiện không có tựa đề)");
        const location = escapeHtml(item?.location || "");
        const description = escapeHtml(item?.description || "");
        const startLabel = escapeHtml(formatCalendarPreviewDateTime(item?.startAt, item?.allDay));
        const endLabel = item?.endAt && !item?.allDay
          ? escapeHtml(formatCalendarPreviewDateTime(item.endAt, item?.allDay))
          : "";
        const statusLabel = escapeHtml(item?.statusLabel || "Chưa nạp");
        const statusClass = escapeHtml(item?.statusClass || "is-new");
        const checkboxId = `googleCalendarPreviewItem_${index}`;
        return `
          <article class="google-calendar-preview-item ${selectable ? "" : "is-disabled"}">
            <div class="google-calendar-preview-check">
              <input
                id="${checkboxId}"
                type="checkbox"
                data-calendar-selection-id="${selectionId}"
                aria-label="Chọn Phiếu ${workOrderName}"
                ${selectable ? "" : "disabled"}
              />
            </div>
            <div class="google-calendar-preview-content">
              <div class="google-calendar-preview-title-row">
                <strong>${workOrderName}</strong>
                <span class="google-calendar-preview-status ${statusClass}">${statusLabel}</span>
              </div>
              <div class="google-calendar-preview-task">${summary}</div>
              <div class="google-calendar-preview-meta">
                <span>🗓 ${startLabel}${endLabel ? ` → ${endLabel}` : ""}</span>
                ${location ? `<span>📍 ${location}</span>` : ""}
              </div>
              ${description ? `<div class="google-calendar-preview-description">${description}</div>` : ""}
            </div>
          </article>`;
      }).join("");
    }
  }

  els.googleCalendarSetupSection?.classList.add("hidden");
  els.googleCalendarPreviewSection?.classList.remove("hidden");
  if (els.googleCalendarSecondaryBtn) els.googleCalendarSecondaryBtn.textContent = "Quay lại";
  updateGoogleCalendarPreviewSelectionUI();
}

async function loadGoogleCalendarImportSettings() {
  setGoogleCalendarSavedStatus();
  try {
    const response = await getGoogleCalendarImportSettingsCallable({});
    const settings = response?.data || {};
    if (els.googleCalendarIdInput) {
      els.googleCalendarIdInput.value = String(settings.calendarId || "");
    }
    if (els.googleCalendarApiKeyInput) {
      els.googleCalendarApiKeyInput.value = "";
      els.googleCalendarApiKeyInput.placeholder = settings.hasApiKey
        ? "Đã lưu API Key — để trống nếu không thay đổi"
        : "Nhập API Key";
    }
    setGoogleCalendarSavedStatus(settings);
  } catch (error) {
    console.error("Không thể tải cấu hình Google Calendar:", error);
    setGoogleCalendarSavedStatus();
  }
}

function closeGoogleCalendarImportModal() {
  els.googleCalendarImportModal?.classList.add("hidden");
  document.body.classList.remove("google-calendar-import-open");
  if (els.googleCalendarApiKeyInput) els.googleCalendarApiKeyInput.value = "";
  resetGoogleCalendarPreview();
}

function openGoogleCalendarImportModal() {
  if (!isAdminProfile()) {
    toast("Chỉ Admin được phép Nạp lịch Google Calendar.", "error");
    return;
  }

  const modal = els.googleCalendarImportModal;
  if (!modal) {
    toast("Không tìm thấy cửa sổ Nạp lịch. Vui lòng tải lại trang.", "error");
    return;
  }

  // Đưa modal trực tiếp vào body để tránh bị che/chặn bởi menu, transform,
  // overflow hoặc stacking context trên Safari iOS và Chrome Android.
  if (modal.parentNode !== document.body) document.body.appendChild(modal);

  resetGoogleCalendarPreview();
  if (els.googleCalendarRangeMode) els.googleCalendarRangeMode.value = "today";
  syncGoogleCalendarRangeUI();
  setMobileTaskPanelMenuOpen(false);
  modal.classList.remove("hidden");
  document.body.classList.add("google-calendar-import-open");
  loadGoogleCalendarImportSettings().finally(() => {
    window.setTimeout(() => els.googleCalendarIdInput?.focus({ preventScroll: true }), 120);
  });
}

els.openGoogleCalendarImportBtn?.addEventListener("click", (event) => {
  event.preventDefault();
  event.stopPropagation();
  openGoogleCalendarImportModal();
});
els.openGoogleCalendarImportMobileBtn?.addEventListener("click", (event) => {
  event.preventDefault();
  event.stopPropagation();
  setMobileTaskPanelMenuOpen(false);
  // Chờ menu hoàn tất ẩn trước khi mở modal, tránh Safari iOS giữ lớp bấm cũ.
  window.setTimeout(openGoogleCalendarImportModal, 0);
});
els.googleCalendarRangeMode?.addEventListener("change", syncGoogleCalendarRangeUI);
els.googleCalendarSecondaryBtn?.addEventListener("click", () => {
  if (googleCalendarPreviewState) {
    resetGoogleCalendarPreview();
    window.setTimeout(() => els.googleCalendarRangeMode?.focus({ preventScroll: true }), 50);
    return;
  }
  closeGoogleCalendarImportModal();
});
els.googleCalendarSelectAll?.addEventListener("change", () => {
  const shouldCheck = Boolean(els.googleCalendarSelectAll?.checked);
  getGoogleCalendarPreviewCheckboxes().forEach((checkbox) => {
    checkbox.checked = shouldCheck;
  });
  updateGoogleCalendarPreviewSelectionUI();
});
els.googleCalendarPreviewList?.addEventListener("change", (event) => {
  if (event.target.matches('input[type="checkbox"][data-calendar-selection-id]')) {
    updateGoogleCalendarPreviewSelectionUI();
  }
});
els.googleCalendarPreviewList?.addEventListener("click", (event) => {
  if (event.target.closest('input[type="checkbox"]')) return;
  const item = event.target.closest(".google-calendar-preview-item");
  const checkbox = item?.querySelector('input[type="checkbox"][data-calendar-selection-id]:not(:disabled)');
  if (!checkbox) return;
  event.preventDefault();
  checkbox.checked = !checkbox.checked;
  checkbox.dispatchEvent(new Event("change", { bubbles: true }));
});
function handleGoogleCalendarImportClose(event) {
  // iOS Chrome/Safari đôi lúc đặt lớp cuộn của modal lên một compositing layer riêng.
  // Bắt trực tiếp cả touchend lẫn click trên nút X để thao tác đóng không phụ thuộc
  // vào event delegation/bubbling của lớp scroll. preventDefault ở touchend cũng
  // ngăn iOS phát thêm click "xuyên" xuống giao diện sau khi modal đã đóng.
  event?.preventDefault?.();
  event?.stopPropagation?.();
  closeGoogleCalendarImportModal();
}

els.googleCalendarImportCloseBtn?.addEventListener("touchend", handleGoogleCalendarImportClose, { passive: false });
els.googleCalendarImportCloseBtn?.addEventListener("click", handleGoogleCalendarImportClose);

els.googleCalendarImportModal?.addEventListener("click", (event) => {
  if (event.target.matches("[data-close-google-calendar-import], .google-calendar-import-backdrop")) {
    handleGoogleCalendarImportClose(event);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !els.googleCalendarImportModal?.classList.contains("hidden")) {
    closeGoogleCalendarImportModal();
  }
});

els.googleCalendarImportForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!isAdminProfile()) {
    toast("Chỉ Admin được phép Nạp lịch Google Calendar.", "error");
    return;
  }

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Ho_Chi_Minh";

  if (!googleCalendarPreviewState) {
    const calendarId = String(els.googleCalendarIdInput?.value || "").trim();
    const apiKey = String(els.googleCalendarApiKeyInput?.value || "").trim();
    const mode = els.googleCalendarRangeMode?.value || "today";
    const range = getGoogleCalendarSuggestedRange(mode);

    // Có thể để trống khi Cloud Function đã lưu cấu hình từ lần trước.
    // Nếu nhập giá trị mới, Cloud Function sẽ cập nhật cấu hình mới nhất trong Firestore.
    if (!range.from || !range.to || range.from > range.to) {
      toast("Khoảng ngày nạp lịch không hợp lệ.", "error");
      return;
    }

    setButtonLoading(els.syncGoogleCalendarBtn, true, "Đang lấy danh sách...");
    try {
      const response = await previewGoogleCalendarEventsCallable({
        calendarId,
        apiKey,
        fromDate: range.from,
        toDate: range.to,
        timeZone
      });
      const result = response?.data || {};
      googleCalendarPreviewState = {
        calendarId: String(result.calendarId || calendarId || ""),
        fromDate: range.from,
        toDate: range.to,
        timeZone
      };
      // API Key đã được lưu mã hóa phía máy chủ ở bước xem trước.
      if (els.googleCalendarApiKeyInput) els.googleCalendarApiKeyInput.value = "";
      renderGoogleCalendarPreview(result);
      window.setTimeout(() => els.googleCalendarPreviewSection?.scrollIntoView({ block: "start" }), 30);
    } catch (error) {
      console.error("Google Calendar preview failed:", error);
      const message = String(error?.message || "Không thể lấy danh sách Google Calendar.")
        .replace(/^FirebaseError:\s*/i, "");
      toast(message, "error", 9000);
    } finally {
      setButtonLoading(els.syncGoogleCalendarBtn, false);
      if (googleCalendarPreviewState) updateGoogleCalendarPreviewSelectionUI();
    }
    return;
  }

  const selectedEventIds = getSelectedGoogleCalendarEventIds();
  if (!selectedEventIds.length) {
    toast("Hãy chọn ít nhất một Phiếu cần xuất lịch.", "error");
    return;
  }

  setButtonLoading(els.syncGoogleCalendarBtn, true, "Đang xuất lịch...");
  try {
    const response = await importGoogleCalendarEventsCallable({
      calendarId: googleCalendarPreviewState.calendarId,
      fromDate: googleCalendarPreviewState.fromDate,
      toDate: googleCalendarPreviewState.toDate,
      timeZone: googleCalendarPreviewState.timeZone,
      selectedEventIds
    });
    const result = response?.data || {};
    closeGoogleCalendarImportModal();
    toast(
      `Xuất lịch hoàn tất: ${Number(result.created || 0)} Phiếu mới, ${Number(result.updated || 0)} Phiếu cập nhật, ${Number(result.cancelled || 0)} Phiếu được đánh dấu khách hủy, ${Number(result.skipped || 0)} sự kiện bỏ qua.`,
      "success",
      8500
    );
  } catch (error) {
    console.error("Google Calendar import failed:", error);
    const message = String(error?.message || "Không thể xuất lịch Google Calendar.")
      .replace(/^FirebaseError:\s*/i, "");
    toast(message, "error", 9000);
  } finally {
    setButtonLoading(els.syncGoogleCalendarBtn, false);
    if (googleCalendarPreviewState) updateGoogleCalendarPreviewSelectionUI();
  }
});
