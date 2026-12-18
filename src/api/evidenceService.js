import { apiClient, USE_MOCK_API } from "./client";
import { CONTEXT_DATA } from "../mock/context";
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_EVIDENCES,
  MOCK_TEMPLATES,
} from "../mock/evidenceData";
import {
  findTreeEvidenceById,
  getEvidenceTreeForSet,
} from "../mock/evidenceTree";

const ENRICHED_TEMPLATES = MOCK_TEMPLATES.map((tpl, idx) => ({
  ...tpl,
  updatedAt: [
    "2026-12-01T09:00:00+07:00",
    "2026-11-24T14:30:00+07:00",
    "2026-12-05T10:15:00+07:00",
    "2026-11-18T16:00:00+07:00",
  ][idx % 4],
  extraFields: [
    { key: "decisionNo", label: "Số quyết định / văn bản", defaultValue: `10${idx + 1}/QĐ-ĐHCNTT` },
    { key: "signerName", label: "Người ký ban hành", defaultValue: "GS.TS Nguyễn Văn Hiệu" },
  ],
  templateBody:
    "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc\n\nSố: {{ decision_no }}\nMã minh chứng: {{ evidence_code }}\n\n{{ title }}\n\nChương trình đào tạo: {{ program_name }}\nTiêu chí đánh giá: Tiêu chí {{ criterion_code }}\nNgày ban hành: {{ issued_date }}\nNgười phụ trách tổng hợp: {{ assignee_name }}\nNgười ký ban hành: {{ signer_name }}\n\nNội dung chính: Hồ sơ minh chứng phục vụ đánh giá chất lượng chương trình đào tạo theo Thông tư 04/2025/TT-BGDĐT và tiêu chuẩn AUN-QA v4.0.",
}));

function buildDefaultMetadata(ev) {
  const stdNum = String(ev.criterionCode || "1.1").split(".")[0] || "1";
  const isOverdue = ev.id === "ev-1" || ev.id === "ev-4" || ev.status === "REJECTED";
  const missingPrimary = ev.id === "ev-8" || ev.id === "ev-5";
  return {
    standardId: `std-H-${stdNum}`,
    standardCode: `TC ${stdNum}`,
    criterionId: `crit-H-${stdNum}-${String(ev.criterionCode || "1.1").split(".")[1] || "1"}`,
    dueDate: isOverdue ? "2026-12-10" : "2026-12-30",
    hasPrimaryLink: !missingPrimary,
    requirement: {
      code: ev.requirementCode || `YC-${ev.criterionCode || "1.1"}`,
      description: `Cung cấp văn bản ban hành chính thức, biên bản rà soát và minh chứng thực thi cho Tiêu chí ${ev.criterionCode || "1.1"} theo Thông tư 04/2025.`,
      isMandatory: ev.isMandatory !== false,
    },
    links: [
      {
        id: `lnk-${ev.id}-1`,
        requirementCode: ev.requirementCode || `YC-${ev.criterionCode || "1.1"}`,
        targetLabel: `Tiêu chí ${ev.criterionCode || "1.1"} — Yêu cầu chính`,
        isPrimary: !missingPrimary,
      },
      {
        id: `lnk-${ev.id}-2`,
        requirementCode: `YC-TH-${stdNum}`,
        targetLabel: `Hồ sơ dùng chung Tiêu chuẩn ${stdNum}`,
        isPrimary: false,
      },
    ],
    aunMapping: {
      code: `AUN ${ev.criterionCode || "1.1"}`,
      title: `AUN-QA v4.0 Criterion ${ev.criterionCode || "1.1"} — Quality Assurance Alignment`,
      level: "Tương thích trực tiếp",
    },
    remoteLock:
      ev.id === "ev-2"
        ? {
            editorName: "Trần Quốc Bảo",
            startedAt: "2026-12-17T09:42:00+07:00",
          }
        : null,
    submittedAt: ev.updatedAt || "2026-12-16T10:30:00+07:00",
    approvalHistory: [
      {
        id: `ah-${ev.id}-1`,
        action: "SUBMIT",
        actionLabel: "Gửi phê duyệt",
        actorName: ev.assigneeName,
        createdAt: ev.updatedAt || "2026-12-15T09:00:00+07:00",
        versionNo: ev.versions?.[0]?.versionNo || 1,
        note: "Hoàn thiện hồ sơ minh chứng và gửi tổ kiểm định xem xét.",
      },
      ...(ev.status === "APPROVED"
        ? [
            {
              id: `ah-${ev.id}-2`,
              action: "APPROVE",
              actionLabel: "Phê duyệt phiên bản",
              actorName: "PGS.TS Lê Minh Hoàng",
              createdAt: ev.updatedAt || "2026-12-16T14:20:00+07:00",
              versionNo: ev.versions?.[0]?.versionNo || 1,
              note: "Hồ sơ đầy đủ chữ ký, thống nhất đặt làm bản hiện hành.",
            },
          ]
        : []),
      ...(ev.status === "REJECTED"
        ? [
            {
              id: `ah-${ev.id}-2`,
              action: "REJECT",
              actionLabel: "Trả lại hồ sơ",
              actorName: "PGS.TS Lê Minh Hoàng",
              createdAt: ev.updatedAt || "2026-12-15T15:22:00+07:00",
              versionNo: ev.versions?.[0]?.versionNo || 1,
              note: ev.rejectReason || "Cần bổ sung bảng đối chiếu tín chỉ tự chọn.",
            },
          ]
        : []),
    ],
  };
}

let mockEvidences = structuredClone(INITIAL_EVIDENCES).map((ev) => ({
  ...ev,
  ...buildDefaultMetadata(ev),
}));

const EXTRA_INITIAL_LOGS = [
  {
    id: "log-seed-1",
    action: "APPROVE",
    actionLabel: "Phê duyệt phiên bản",
    evidenceCode: "H1.01.02.01",
    versionNo: 1,
    actorName: "PGS.TS Lê Minh Hoàng",
    createdAt: "2026-12-14T11:20:00+07:00",
    oldValues: { status: "SUBMITTED", version_no: 1, current_version_id: null },
    newValues: { status: "APPROVED", version_no: 1, current_version_id: "ver-3-1" },
  },
  {
    id: "log-seed-2",
    action: "REJECT",
    actionLabel: "Trả lại hồ sơ",
    evidenceCode: "H2.02.01.01",
    versionNo: 1,
    actorName: "PGS.TS Lê Minh Hoàng",
    createdAt: "2026-12-15T15:22:00+07:00",
    oldValues: { status: "SUBMITTED", version_no: 1 },
    newValues: {
      status: "REJECTED",
      version_no: 1,
      reason: "Thiếu bảng đối chiếu tín chỉ tự chọn ở trang 14 và chưa cập nhật bản dịch tiếng Anh.",
    },
  },
  {
    id: "log-seed-3",
    action: "SUBMIT",
    actionLabel: "Gửi phê duyệt",
    evidenceCode: "H1.01.01.02",
    versionNo: 1,
    actorName: "Trần Quốc Bảo",
    createdAt: "2026-12-16T16:45:00+07:00",
    oldValues: { status: "DRAFT", version_no: 1 },
    newValues: { status: "SUBMITTED", version_no: 1 },
  },
  {
    id: "log-seed-4",
    action: "EDIT_SAVE",
    actionLabel: "Lưu phiên bản từ biên tập",
    evidenceCode: "H1.01.01.01",
    versionNo: 2,
    actorName: "Nguyễn Minh Anh",
    createdAt: "2026-12-17T09:15:00+07:00",
    oldValues: { base_version_no: 1, status: "APPROVED" },
    newValues: { version_no: 2, status: "DRAFT", source: "EDITOR" },
  },
  {
    id: "log-seed-5",
    action: "GENERATE_FROM_TEMPLATE",
    actionLabel: "Tạo Word + PDF từ mẫu",
    evidenceCode: "H5.05.01.01",
    versionNo: 1,
    actorName: "Lê Thị Kim Ngân",
    createdAt: "2026-12-17T08:10:00+07:00",
    oldValues: { previous_version_no: null },
    newValues: { version_no: 1, template_code: "BM-MC-04", status: "DRAFT" },
  },
  {
    id: "log-seed-6",
    action: "UPLOAD_EVIDENCE",
    actionLabel: "Tải lên tập tin ngoài",
    evidenceCode: "H8.08.01.01",
    versionNo: 1,
    actorName: "Vũ Hoàng Nam",
    createdAt: "2026-12-17T07:45:00+07:00",
    oldValues: { previous_version_no: null },
    newValues: { version_no: 1, file_name: "H8.08.01.01_v1.docx", language_code: "vi" },
  },
  {
    id: "log-seed-7",
    action: "DOWNLOAD",
    actionLabel: "Tải xuống tập tin",
    evidenceCode: "H4.04.01.01",
    versionNo: 1,
    actorName: "ThS. Trần Thu Trang",
    createdAt: "2026-12-16T13:10:00+07:00",
    oldValues: {},
    newValues: { version_no: 1, format: "pdf", file_name: "H4.04.01.01_v1.pdf" },
  },
  {
    id: "log-seed-8",
    action: "REPLACE",
    actionLabel: "Thay thế hồ sơ hiện hành",
    evidenceCode: "H6.06.01.01",
    versionNo: 1,
    actorName: "Quản trị hệ thống",
    createdAt: "2026-12-12T10:35:00+07:00",
    oldValues: { old_version_no: 0, status: "SUPERSEDED" },
    newValues: { new_version_no: 1, status: "APPROVED", reason: "Cập nhật danh sách giảng viên HK1 2026-2027" },
  },
];

let mockAuditLogs = structuredClone(EXTRA_INITIAL_LOGS);
let mockActiveSessions = {};

const delay = (ms = 160) => new Promise((resolve) => setTimeout(resolve, ms));

export function computePseudoSha256(seed) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16).padStart(8, "0").repeat(8).slice(0, 64);
}

function appendAudit(entry) {
  mockAuditLogs = [
    {
      id: `log-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      ...entry,
    },
    ...mockAuditLogs,
  ];
}

export async function fetchContextHierarchy() {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.get("/context/hierarchy/");
    return data;
  }
  await delay(60);
  return CONTEXT_DATA;
}

function ensureMockEvidence(treeNode, standardSetId = "ssv-moet-2025", programId = "prg-cntt-ud") {
  let existing = mockEvidences.find((ev) => ev.id === treeNode.id);
  if (existing) return existing;

  const hasInitialFile = treeNode.status !== "EMPTY";
  const nowIso = new Date().toISOString();
  const verId = `ver-${treeNode.id}-1`;
  const base = {
    id: treeNode.id,
    code: treeNode.code,
    title: treeNode.title,
    programId,
    standardSetId,
    criterionCode: treeNode.criterion_code || "1.1",
    requirementCode: `YC-${treeNode.criterion_code || "1.1"}`,
    isMandatory: true,
    assigneeName: treeNode.assignee_name,
    orgUnitName: "Khoa Công nghệ Thông tin",
    status: treeNode.status,
    updatedAt: nowIso,
    currentVersionId: treeNode.status === "APPROVED" ? verId : null,
    rejectReason:
      treeNode.status === "REJECTED"
        ? "Cần bổ sung minh chứng đối chiếu theo yêu cầu Tiêu chí kiểm định."
        : null,
    versions: hasInitialFile
      ? [
          {
            id: verId,
            versionNo: 1,
            languageCode: "vi",
            status: treeNode.status,
            source: "TEMPLATE",
            fileName: `${treeNode.code}_v1.docx`,
            mimeType:
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            sizeBytes: 184320,
            sha256: computePseudoSha256(`${treeNode.id}:1`),
            createdBy: treeNode.assignee_name,
            createdAt: nowIso,
            changeNote: "Khởi tạo hồ sơ minh chứng",
            contentPreview: `MINH CHỨNG KIỂM ĐỊNH — ${treeNode.code}\nTên minh chứng: ${treeNode.title}\nTiêu chí: ${treeNode.criterion_code || "1.1"}\nNgười phụ trách: ${treeNode.assignee_name}\n\nĐiều 1. Nội dung minh chứng ban hành kèm hồ sơ tự đánh giá.\nĐiều 2. Lưu trữ bản điện tử và bản giấy tại kho Khoa.`,
          },
        ]
      : [],
  };

  const created = {
    ...base,
    ...buildDefaultMetadata(base),
  };
  mockEvidences = [...mockEvidences, created];
  return created;
}

export async function fetchEvidenceTree({ standardSetId, programId, simulateError = false }) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.get("/evidences/tree/", {
      params: { standard_set_version_id: standardSetId, program_id: programId },
    });
    return data;
  }
  await delay(120);
  if (simulateError) {
    throw new Error("Không thể kết nối máy chủ QEMS để tải cây minh chứng.");
  }
  const standards = getEvidenceTreeForSet(standardSetId);
  return standards.map((std) => ({
    ...std,
    criteria: std.criteria.map((crit) => ({
      ...crit,
      evidences: crit.evidences.map((item) => {
        const live = mockEvidences.find((ev) => ev.id === item.id);
        return live
          ? {
              ...item,
              title: live.title,
              assignee_name: live.assigneeName,
              status: live.status,
            }
          : item;
      }),
    })),
  }));
}

export async function fetchEvidences({ standardSetId, programId, status, q, simulateError = false }) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.get("/evidences/", {
      params: {
        standard_set_version_id: standardSetId,
        program_id: programId,
        status: status || undefined,
        q: q || undefined,
      },
    });
    return data.results || data;
  }
  await delay(140);
  if (simulateError) {
    throw new Error("Không thể tải danh sách minh chứng. Vui lòng thử lại.");
  }
  const treeNodes = getEvidenceTreeForSet(standardSetId).flatMap((s) =>
    s.criteria.flatMap((c) => c.evidences)
  );
  let rows = treeNodes.map((node) => ensureMockEvidence(node, standardSetId, programId));
  if (status && status !== "ALL") {
    rows = rows.filter((ev) => ev.status === status);
  }
  if (q && q.trim()) {
    const term = q.trim().toLowerCase();
    rows = rows.filter(
      (ev) =>
        ev.code.toLowerCase().includes(term) ||
        ev.title.toLowerCase().includes(term) ||
        ev.assigneeName.toLowerCase().includes(term)
    );
  }
  return structuredClone(rows);
}

export async function fetchEvidenceById(evidenceId) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.get(`/evidences/${evidenceId}/versions/`);
    return data;
  }
  await delay(90);
  let found = mockEvidences.find((ev) => ev.id === evidenceId);
  if (!found) {
    const node = findTreeEvidenceById(evidenceId);
    if (node) {
      found = ensureMockEvidence(node);
    }
  }
  return found ? structuredClone(found) : null;
}

export async function fetchTemplates() {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.get("/templates/");
    return data;
  }
  await delay(80);
  return structuredClone(ENRICHED_TEMPLATES);
}

export async function setPrimaryLink({ evidenceId, linkId, actorName }) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.post(`/evidences/${evidenceId}/primary-link/`, {
      link_id: linkId,
    });
    return data;
  }
  await delay(180);
  const ev = mockEvidences.find((item) => item.id === evidenceId);
  if (!ev) throw new Error("Không tìm thấy minh chứng.");
  ev.hasPrimaryLink = true;
  ev.links = (ev.links || []).map((lnk, idx) => ({
    ...lnk,
    isPrimary: linkId ? lnk.id === linkId : idx === 0,
  }));
  appendAudit({
    action: "SET_PRIMARY_LINK",
    actionLabel: "Gắn liên kết chính (is_primary)",
    evidenceCode: ev.code,
    actorName,
    oldValues: { has_primary_link: false },
    newValues: { has_primary_link: true },
  });
  return structuredClone(ev);
}

export async function generateFromTemplate({
  evidenceId,
  templateId,
  context,
  actorName,
  simulatePdfError = false,
  onStage,
}) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.post("/generate/", {
      requirement_id: context.requirementId,
      context,
    });
    return data;
  }
  const ev = mockEvidences.find((item) => item.id === evidenceId);
  if (!ev) throw new Error("Không tìm thấy minh chứng để sinh từ mẫu.");
  const tpl = ENRICHED_TEMPLATES.find((t) => t.id === templateId) || ENRICHED_TEMPLATES[0];

  onStage?.("DOCX");
  await delay(650);

  onStage?.("PDF");
  await delay(700);
  if (simulatePdfError) {
    appendAudit({
      action: "GENERATE_PDF_FAILED",
      actionLabel: "Lỗi chuyển PDF (LibreOffice)",
      evidenceCode: ev.code,
      actorName,
      oldValues: { template_code: tpl.code },
      newValues: { error: "LibreOffice headless conversion failed", version_created: false },
    });
    throw new Error(
      "Chuyển đổi PDF thất bại (LibreOffice headless gặp lỗi). Không tạo phiên bản mới."
    );
  }

  const nextNo = (ev.versions[0]?.versionNo || 0) + 1;
  const nowIso = new Date().toISOString();
  const renderedText = tpl.templateBody
    .replaceAll("{{ decision_no }}", context.decisionNo || "101/QĐ-ĐHCNTT")
    .replaceAll("{{ evidence_code }}", context.evidenceCode || ev.code)
    .replaceAll("{{ title }}", context.title || ev.title)
    .replaceAll("{{ program_name }}", context.programName || "CNTT Ứng dụng")
    .replaceAll("{{ criterion_code }}", context.criterionCode || ev.criterionCode)
    .replaceAll("{{ issued_date }}", context.issuedDate || nowIso.slice(0, 10))
    .replaceAll("{{ assignee_name }}", context.assigneeName || ev.assigneeName)
    .replaceAll("{{ signer_name }}", context.signerName || "GS.TS Nguyễn Văn Hiệu");

  const newVer = {
    id: `ver-${ev.id}-${nextNo}-${Date.now()}`,
    versionNo: nextNo,
    languageCode: "vi",
    status: "DRAFT",
    source: "TEMPLATE",
    fileName: `${context.evidenceCode || ev.code}_v${nextNo}.docx`,
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    sizeBytes: 174200 + nextNo * 4096,
    sha256: computePseudoSha256(`${ev.id}:${nextNo}:${renderedText}`),
    createdBy: actorName,
    createdAt: nowIso,
    changeNote: `Sinh DOCX + PDF từ mẫu ${tpl.code}`,
    contentPreview: renderedText,
  };
  ev.versions = [newVer, ...ev.versions];
  ev.status = "DRAFT";
  ev.updatedAt = nowIso;

  appendAudit({
    action: "GENERATE_FROM_TEMPLATE",
    actionLabel: "Tạo Word + PDF từ mẫu",
    evidenceCode: ev.code,
    actorName,
    oldValues: { previous_version_no: nextNo > 1 ? nextNo - 1 : null },
    newValues: { version_no: nextNo, template_code: tpl.code, status: "DRAFT" },
  });
  return { evidence: structuredClone(ev), version: newVer };
}

export async function uploadExternalFile({
  evidenceId,
  fileName,
  fileSize,
  forcedSha256,
  languageCode,
  changeNote,
  actorName,
}) {
  if (!USE_MOCK_API) {
    const form = new FormData();
    form.append("language_code", languageCode);
    form.append("change_note", changeNote);
    const { data } = await apiClient.post(`/evidences/${evidenceId}/upload/`, form);
    return data;
  }
  await delay(420);
  const lower = (fileName || "").toLowerCase();
  if (lower.endsWith(".docm")) {
    throw new Error("Hệ thống từ chối tập tin chứa macro (.docm) theo chính sách bảo mật.");
  }
  if (!lower.endsWith(".docx") && !lower.endsWith(".pdf")) {
    throw new Error("Chỉ chấp nhận định dạng tập tin .docx hoặc .pdf.");
  }
  if (fileSize > 50 * 1024 * 1024) {
    throw new Error("Dung lượng tập tin vượt quá giới hạn tối đa 50 MB.");
  }
  const ev = mockEvidences.find((item) => item.id === evidenceId);
  if (!ev) throw new Error("Không tìm thấy minh chứng đích.");

  const sha256 =
    forcedSha256 || computePseudoSha256(`${fileName}:${fileSize}:${Date.now()}`);
  const duplicateVer = ev.versions.find((v) => v.sha256 === sha256) || null;

  const nextNo = (ev.versions[0]?.versionNo || 0) + 1;
  const nowIso = new Date().toISOString();
  const isPdf = lower.endsWith(".pdf");
  const newVer = {
    id: `ver-${ev.id}-${nextNo}-${Date.now()}`,
    versionNo: nextNo,
    languageCode: languageCode || "vi",
    status: "DRAFT",
    source: "UPLOAD",
    fileName,
    mimeType: isPdf
      ? "application/pdf"
      : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    sizeBytes: fileSize || 204800,
    sha256,
    createdBy: actorName,
    createdAt: nowIso,
    changeNote: changeNote || `Tải lên tập tin ngoài (${fileName})`,
    contentPreview: `Tập tin tải lên ngoài: ${fileName}\nNgôn ngữ: ${(languageCode || "vi").toUpperCase()}\nSHA-256: ${sha256}\nGhi chú: ${changeNote || "Không có"}`,
  };
  ev.versions = [newVer, ...ev.versions];
  if (ev.status === "EMPTY" || ev.status === "REJECTED") {
    ev.status = "DRAFT";
  }
  ev.updatedAt = nowIso;

  appendAudit({
    action: "UPLOAD_EVIDENCE",
    actionLabel: "Tải lên tập tin ngoài",
    evidenceCode: ev.code,
    actorName,
    oldValues: { previous_version_no: nextNo > 1 ? nextNo - 1 : null },
    newValues: {
      version_no: nextNo,
      file_name: fileName,
      language_code: newVer.languageCode,
      duplicate_of: duplicateVer ? `v${duplicateVer.versionNo}` : null,
    },
  });
  return {
    evidence: structuredClone(ev),
    version: newVer,
    duplicateOfVersionNo: duplicateVer ? duplicateVer.versionNo : null,
  };
}

export async function toggleRemoteEditLock({ evidenceId, editorName = "Trần Quốc Bảo" }) {
  await delay(120);
  const ev = mockEvidences.find((item) => item.id === evidenceId);
  if (!ev) throw new Error("Không tìm thấy minh chứng.");
  ev.remoteLock = ev.remoteLock
    ? null
    : {
        editorName,
        startedAt: new Date().toISOString(),
      };
  return structuredClone(ev);
}

export async function openEditSession({ evidenceId, versionId, actorName }) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.post(`/evidence-versions/${versionId}/edit-sessions/`);
    return data;
  }
  await delay(160);
  const ev = mockEvidences.find((item) => item.id === evidenceId);
  if (ev?.remoteLock && ev.remoteLock.editorName !== actorName) {
    throw new Error(`Đang được ${ev.remoteLock.editorName} chỉnh sửa (HTTP 409).`);
  }
  const existing = mockActiveSessions[versionId];
  if (existing && existing.editorName !== actorName) {
    throw new Error(`Đang được ${existing.editorName} chỉnh sửa (HTTP 409).`);
  }
  const session = {
    id: `sess-${Date.now()}`,
    evidenceId,
    versionId,
    editorName: actorName,
    status: "OPENED",
    startedAt: new Date().toISOString(),
  };
  mockActiveSessions[versionId] = session;
  appendAudit({
    action: "OPEN_EDIT_SESSION",
    actionLabel: "Mở phiên biên tập OnlyOffice",
    evidenceCode: ev?.code || evidenceId,
    actorName,
    oldValues: {},
    newValues: { session_status: "OPENED", version_id: versionId },
  });
  return session;
}

export async function saveEditorVersion({
  evidenceId,
  baseVersionId,
  contentText,
  changeNote,
  actorName,
  simulateError = false,
}) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.post(`/onlyoffice/callback/${baseVersionId}/`, {
      status: 2,
      contentText,
    });
    return data;
  }
  // Độ trễ xác nhận kho lưu trữ 1,5 giây theo yêu cầu
  await delay(1500);

  if (simulateError) {
    throw new Error(
      "Máy chủ lưu trữ không phản hồi xác nhận SHA-256 (HTTP 502). Dữ liệu chưa được lưu vào kho."
    );
  }

  const ev = mockEvidences.find((item) => item.id === evidenceId);
  if (!ev) throw new Error("Không tìm thấy minh chứng.");
  const nextNo = (ev.versions[0]?.versionNo || 0) + 1;
  const nowIso = new Date().toISOString();
  const newVer = {
    id: `ver-${ev.id}-${nextNo}-${Date.now()}`,
    versionNo: nextNo,
    languageCode: "vi",
    status: "DRAFT",
    source: "EDITOR",
    fileName: `${ev.code}_v${nextNo}.docx`,
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    sizeBytes: Math.max(120000, contentText.length * 420),
    sha256: computePseudoSha256(`${contentText}:${nowIso}`),
    createdBy: actorName,
    createdAt: nowIso,
    changeNote: changeNote || "Lưu phiên bản mới từ trình biên tập OnlyOffice",
    contentPreview: contentText,
  };
  ev.versions = [newVer, ...ev.versions];
  ev.status = "DRAFT";
  ev.updatedAt = nowIso;
  delete mockActiveSessions[baseVersionId];

  appendAudit({
    action: "EDIT_SAVE",
    actionLabel: "Lưu phiên bản từ biên tập",
    evidenceCode: ev.code,
    versionNo: nextNo,
    actorName,
    oldValues: { base_version_id: baseVersionId },
    newValues: { version_no: nextNo, status: "DRAFT" },
  });
  return { evidence: structuredClone(ev), version: newVer };
}

export async function abortEditSession({ evidenceCode, versionId, actorName }) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.post(`/edit-sessions/${versionId}/abort/`);
    return data;
  }
  await delay(150);
  delete mockActiveSessions[versionId];
  appendAudit({
    action: "ABORT_EDIT_SESSION",
    actionLabel: "Đóng không lưu (ABORTED)",
    evidenceCode,
    actorName,
    oldValues: { session_status: "OPENED" },
    newValues: { session_status: "ABORTED" },
  });
  return { status: "ABORTED" };
}

export async function restoreVersion({ evidenceId, sourceVersionId, actorName }) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.post(`/evidence-versions/${sourceVersionId}/restore/`);
    return data;
  }
  await delay(200);
  const ev = mockEvidences.find((item) => item.id === evidenceId);
  if (!ev) throw new Error("Không tìm thấy minh chứng.");
  const src = ev.versions.find((v) => v.id === sourceVersionId);
  if (!src) throw new Error("Không tìm thấy phiên bản nguồn.");
  const nextNo = (ev.versions[0]?.versionNo || 0) + 1;
  const nowIso = new Date().toISOString();
  const restored = {
    ...src,
    id: `ver-${ev.id}-${nextNo}-${Date.now()}`,
    versionNo: nextNo,
    status: "DRAFT",
    source: "RESTORE",
    createdBy: actorName,
    createdAt: nowIso,
    changeNote: `Khôi phục từ phiên bản v${src.versionNo}`,
  };
  ev.versions = [restored, ...ev.versions];
  ev.status = "DRAFT";
  ev.updatedAt = nowIso;

  appendAudit({
    action: "RESTORE_VERSION",
    actionLabel: "Khôi phục phiên bản",
    evidenceCode: ev.code,
    actorName,
    oldValues: { source_version_no: src.versionNo },
    newValues: { version_no: nextNo, status: "DRAFT", source: "RESTORE" },
  });
  return { evidence: structuredClone(ev), version: restored };
}

export async function compareVersions({ evidenceId, versionAId, versionBId }) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.get("/evidence-versions/compare/", {
      params: { a: versionAId, b: versionBId },
    });
    return data;
  }
  await delay(140);
  const ev = mockEvidences.find((item) => item.id === evidenceId);
  if (!ev) throw new Error("Không tìm thấy minh chứng.");
  const verA = ev.versions.find((v) => v.id === versionAId);
  const verB = ev.versions.find((v) => v.id === versionBId);
  if (!verA || !verB) throw new Error("Cần chọn đủ 2 phiên bản hợp lệ để so sánh.");

  // Sắp xếp bản cũ ở trái (left) và bản mới hơn ở phải (right)
  const [older, newer] = verA.versionNo <= verB.versionNo ? [verA, verB] : [verB, verA];
  const oldLines = (older.contentPreview || "").split("\n").filter((l) => l.trim().length > 0);
  const newLines = (newer.contentPreview || "").split("\n").filter((l) => l.trim().length > 0);

  const oldSet = new Set(oldLines);
  const newSet = new Set(newLines);

  const leftRows = oldLines.map((line) => ({
    text: line,
    kind: newSet.has(line) ? "same" : "removed",
  }));
  const rightRows = newLines.map((line) => ({
    text: line,
    kind: oldSet.has(line) ? "same" : "added",
  }));

  return {
    older: structuredClone(older),
    newer: structuredClone(newer),
    leftRows,
    rightRows,
  };
}

export async function submitForApproval({ evidenceId, versionId, actorName }) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.post(`/evidence-versions/${versionId}/submit/`);
    return data;
  }
  await delay(200);
  const ev = mockEvidences.find((item) => item.id === evidenceId);
  if (!ev) throw new Error("Không tìm thấy minh chứng.");
  if (ev.requirement?.isMandatory && !ev.hasPrimaryLink) {
    throw new Error("Yêu cầu bắt buộc chưa có liên kết chính (is_primary).");
  }
  const ver = ev.versions.find((v) => v.id === versionId) || ev.versions[0];
  if (!ver) throw new Error("Minh chứng chưa có tập tin để gửi phê duyệt.");
  if (ver.status !== "DRAFT") {
    throw new Error("Chỉ được gửi duyệt phiên bản ở trạng thái Đang soạn.");
  }
  ver.status = "SUBMITTED";
  ev.status = "SUBMITTED";
  ev.submittedAt = new Date().toISOString();
  ev.updatedAt = ev.submittedAt;
  ev.approvalHistory = [
    {
      id: `ah-${Date.now()}`,
      action: "SUBMIT",
      actionLabel: "Gửi phê duyệt",
      actorName,
      createdAt: ev.submittedAt,
      versionNo: ver.versionNo,
      note: "Gửi phiên bản lên hàng chờ phê duyệt.",
    },
    ...(ev.approvalHistory || []),
  ];

  appendAudit({
    action: "SUBMIT",
    actionLabel: "Gửi phê duyệt",
    evidenceCode: ev.code,
    versionNo: ver.versionNo,
    actorName,
    oldValues: { status: "DRAFT", version_no: ver.versionNo },
    newValues: { status: "SUBMITTED", version_no: ver.versionNo },
  });
  return structuredClone(ev);
}

export async function approveEvidence({ evidenceId, versionId, actorName }) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.post(`/approval-events/${versionId}/approve/`);
    return data;
  }
  await delay(180);
  const ev = mockEvidences.find((item) => item.id === evidenceId);
  if (!ev) throw new Error("Không tìm thấy minh chứng.");
  const ver = ev.versions.find((v) => v.id === versionId) || ev.versions[0];
  if (!ver) throw new Error("Không tìm thấy phiên bản cần duyệt.");
  const prevCurrent = ev.currentVersionId;
  const nowIso = new Date().toISOString();
  ev.versions = ev.versions.map((v) => {
    if (v.id === ver.id) return { ...v, status: "APPROVED" };
    if (v.status === "APPROVED" && v.languageCode === ver.languageCode) {
      return { ...v, status: "SUPERSEDED" };
    }
    return v;
  });
  ev.currentVersionId = ver.id;
  ev.status = "APPROVED";
  ev.rejectReason = null;
  ev.updatedAt = nowIso;
  ev.approvalHistory = [
    {
      id: `ah-${Date.now()}-${Math.random().toString(16).slice(2, 5)}`,
      action: "APPROVE",
      actionLabel: "Phê duyệt phiên bản",
      actorName,
      createdAt: nowIso,
      versionNo: ver.versionNo,
      note: `Đã phê duyệt v${ver.versionNo} làm bản hiện hành.`,
    },
    ...(ev.approvalHistory || []),
  ];

  appendAudit({
    action: "APPROVE",
    actionLabel: "Phê duyệt phiên bản",
    evidenceCode: ev.code,
    versionNo: ver.versionNo,
    actorName,
    oldValues: { status: "SUBMITTED", current_version_id: prevCurrent },
    newValues: { status: "APPROVED", current_version_id: ver.id, version_no: ver.versionNo },
  });
  return structuredClone(ev);
}

export async function batchApproveEvidences({ items, actorName }) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.post("/approval-events/batch-approve/", { items });
    return data;
  }
  await delay(260);
  const approved = [];
  for (const item of items) {
    const ev = mockEvidences.find((e) => e.id === item.evidenceId);
    if (!ev || ev.status !== "SUBMITTED") continue;
    const res = await approveEvidence({
      evidenceId: item.evidenceId,
      versionId: item.versionId,
      actorName,
    });
    approved.push(res);
  }
  return { count: approved.length, results: approved };
}

export async function rejectEvidence({ evidenceId, versionId, reason, actorName }) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.post(`/approval-events/${versionId}/reject/`, { reason });
    return data;
  }
  await delay(180);
  if (!reason || !reason.trim()) {
    throw new Error("Bắt buộc phải nhập lý do trả lại hồ sơ.");
  }
  const ev = mockEvidences.find((item) => item.id === evidenceId);
  if (!ev) throw new Error("Không tìm thấy minh chứng.");
  const ver = ev.versions.find((v) => v.id === versionId) || ev.versions[0];
  const nowIso = new Date().toISOString();
  if (ver) ver.status = "REJECTED";
  ev.status = "REJECTED";
  ev.rejectReason = reason.trim();
  ev.updatedAt = nowIso;
  ev.approvalHistory = [
    {
      id: `ah-${Date.now()}`,
      action: "REJECT",
      actionLabel: "Trả lại hồ sơ",
      actorName,
      createdAt: nowIso,
      versionNo: ver?.versionNo || 1,
      note: reason.trim(),
    },
    ...(ev.approvalHistory || []),
  ];

  appendAudit({
    action: "REJECT",
    actionLabel: "Trả lại hồ sơ",
    evidenceCode: ev.code,
    versionNo: ver?.versionNo || 1,
    actorName,
    oldValues: { status: "SUBMITTED" },
    newValues: { status: "REJECTED", reason: reason.trim() },
  });
  return structuredClone(ev);
}

export async function replaceEvidence({ evidenceId, newVersionId, reason, actorName }) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.post(`/evidences/${evidenceId}/replace/`, {
      new_version_id: newVersionId,
      reason,
    });
    return data;
  }
  await delay(200);
  const ev = mockEvidences.find((item) => item.id === evidenceId);
  if (!ev) throw new Error("Không tìm thấy minh chứng.");
  const target = ev.versions.find((v) => v.id === newVersionId) || ev.versions[0];
  if (!target) throw new Error("Không tìm thấy phiên bản thay thế.");
  const oldCurrentId = ev.currentVersionId;
  const nowIso = new Date().toISOString();

  ev.versions = ev.versions.map((v) => {
    if (v.id === target.id) return { ...v, status: "APPROVED" };
    if (v.id === oldCurrentId || v.status === "APPROVED") {
      return { ...v, status: "SUPERSEDED" };
    }
    return v;
  });
  ev.currentVersionId = target.id;
  ev.status = "APPROVED";
  ev.updatedAt = nowIso;
  ev.approvalHistory = [
    {
      id: `ah-${Date.now()}`,
      action: "REPLACE",
      actionLabel: "Thay thế hồ sơ hiện hành",
      actorName,
      createdAt: nowIso,
      versionNo: target.versionNo,
      note: reason || `Thay thế bằng v${target.versionNo}`,
    },
    ...(ev.approvalHistory || []),
  ];

  appendAudit({
    action: "REPLACE",
    actionLabel: "Thay thế hồ sơ hiện hành",
    evidenceCode: ev.code,
    versionNo: target.versionNo,
    actorName,
    oldValues: { old_version_id: oldCurrentId },
    newValues: { new_version_id: target.id, version_no: target.versionNo, reason: reason || "" },
  });
  return structuredClone(ev);
}

export async function recordDownloadAudit({ evidenceCode, versionNo, format, actorName }) {
  appendAudit({
    action: "DOWNLOAD",
    actionLabel: "Tải xuống tập tin",
    evidenceCode,
    versionNo,
    actorName,
    oldValues: {},
    newValues: { version_no: versionNo, format, file_name: `${evidenceCode}_v${versionNo}.${format}` },
  });
  return { ok: true };
}

export async function fetchAuditLogs({ evidenceCode, limit, simulateError = false } = {}) {
  if (!USE_MOCK_API) {
    const { data } = await apiClient.get("/audit-logs/", {
      params: { evidence_code: evidenceCode, limit },
    });
    return data;
  }
  await delay(120);
  if (simulateError) {
    throw new Error("Không thể tải nhật ký kiểm toán.");
  }
  let logs = evidenceCode
    ? mockAuditLogs.filter((l) => l.evidenceCode === evidenceCode)
    : mockAuditLogs;
  if (limit) logs = logs.slice(0, limit);
  return structuredClone(logs);
}
