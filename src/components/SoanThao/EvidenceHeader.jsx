import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  FileText,
  MoreHorizontal,
  PanelRightOpen,
  RefreshCw,
  Send,
  Star,
  User,
} from "lucide-react";
import { useAuthStore } from "../../store/useAuthStore";
import { useQemsStore } from "../../store/useQemsStore";
import { useSelectionStore } from "../../store/useSelectionStore";
import StatusBadge from "../common/StatusBadge";

function formatDueDate(isoDate) {
  if (!isoDate) return { text: "Chưa đặt hạn", overdue: false };
  const due = new Date(`${isoDate}T23:59:59`);
  const now = new Date("2026-12-17T12:00:00");
  const overdue = due.getTime() < now.getTime();
  const text = new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(due);
  return { text, overdue };
}

export default function EvidenceHeader({
  evidence,
  metaDrawerOpen,
  onToggleMetaDrawer,
  onSubmitForApproval,
  onReplaceEvidence,
  onDownload,
  onPreviewLatest,
}) {
  const navigate = useNavigate();
  const currentRole = useAuthStore((s) => s.currentRole);
  const can = useAuthStore((s) => s.can);
  const addToast = useQemsStore((s) => s.addToast);
  const setStandardExpanded = useSelectionStore((s) => s.setStandardExpanded);
  const setCriterionExpanded = useSelectionStore((s) => s.setCriterionExpanded);
  const setSearchInput = useSelectionStore((s) => s.setSearchInput);

  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const menuWrapRef = useRef(null);

  useEffect(() => {
    const closeMenus = (e) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target)) {
        setDownloadMenuOpen(false);
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", closeMenus);
    return () => document.removeEventListener("mousedown", closeMenus);
  }, []);

  if (!evidence) return null;

  const latestVersion = evidence.versions?.[0] || null;
  const currentVersion = evidence.versions?.find(
    (v) => v.id === evidence.currentVersionId
  );

  const dueInfo = formatDueDate(evidence.dueDate);
  const missingPrimaryLink =
    Boolean(evidence.requirement?.isMandatory) && !evidence.hasPrimaryLink;

  // Quyền & lý do vô hiệu hóa có tooltip rõ ràng
  const canSubmitRole = can("submit");
  const canReplaceRole = can("replace");
  const canDownloadRole = can("download");

  let submitDisabledReason = "";
  if (!canSubmitRole) {
    submitDisabledReason = `Vai trò "${currentRole.label}" không có quyền gửi phê duyệt.`;
  } else if (missingPrimaryLink) {
    submitDisabledReason =
      "Yêu cầu bắt buộc chưa có liên kết chính (is_primary). Hãy gắn liên kết chính trước khi gửi duyệt.";
  } else if (!latestVersion) {
    submitDisabledReason = "Minh chứng chưa có tập tin phiên bản nào để gửi duyệt.";
  } else if (latestVersion.status !== "DRAFT") {
    submitDisabledReason = "Chỉ được gửi duyệt khi phiên bản mới nhất đang ở trạng thái Đang soạn.";
  }

  let replaceDisabledReason = "";
  if (!canReplaceRole) {
    replaceDisabledReason = `Vai trò "${currentRole.label}" không có quyền thay thế hồ sơ hiện hành.`;
  } else if (!latestVersion) {
    replaceDisabledReason = "Chưa có phiên bản tập tin để thực hiện thay thế hồ sơ.";
  }

  let downloadDisabledReason = "";
  if (!canDownloadRole) {
    downloadDisabledReason = `Vai trò "${currentRole.label}" không có quyền tải xuống.`;
  } else if (!latestVersion) {
    downloadDisabledReason = "Minh chứng chưa có tập tin để tải xuống.";
  }

  const handleBreadcrumbStandard = () => {
    setStandardExpanded(evidence.standardId, true);
    setSearchInput(evidence.standardCode);
    addToast({
      type: "info",
      title: `Đang lọc theo ${evidence.standardCode}`,
      message: "Cây minh chứng bên trái đã mở nhánh tiêu chuẩn tương ứng.",
    });
  };

  const handleBreadcrumbCriterion = () => {
    setStandardExpanded(evidence.standardId, true);
    setCriterionExpanded(evidence.criterionId, true);
    setSearchInput(evidence.criterionCode);
    addToast({
      type: "info",
      title: `Đang lọc theo Tiêu chí ${evidence.criterionCode}`,
      message: "Cây minh chứng bên trái đã mở nhánh tiêu chí tương ứng.",
    });
  };

  const handleBreadcrumbCode = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(evidence.code).catch(() => {});
    }
    setSearchInput("");
    addToast({
      type: "info",
      title: `Mã minh chứng ${evidence.code}`,
      message: "Đã sao chép Mã MC vào bộ nhớ tạm.",
    });
  };

  return (
    <section className="rounded-xl border border-[#E5E9F0] bg-[#F5F7FA]/65 p-4 space-y-3">
      {/* Hàng 1: Breadcrumb bấm được + Thanh hành động */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Đường dẫn minh chứng"
          className="flex items-center gap-1 text-xs text-[#6B7280] flex-wrap"
        >
          <button
            type="button"
            onClick={handleBreadcrumbStandard}
            className="font-medium hover:text-[#2563EB] hover:underline"
          >
            {evidence.standardCode || "TC 1"}
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-[#9CA3AF]" />
          <button
            type="button"
            onClick={handleBreadcrumbCriterion}
            className="font-medium hover:text-[#2563EB] hover:underline"
          >
            Tiêu chí {evidence.criterionCode}
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-[#9CA3AF]" />
          <button
            type="button"
            onClick={handleBreadcrumbCode}
            title="Nhấn để sao chép Mã minh chứng"
            className="font-mono font-bold text-[#2563EB] bg-[#EAF1FF] px-2 py-0.5 rounded hover:bg-[#DBEAFE] transition-colors"
          >
            {evidence.code}
          </button>
        </nav>

        {/* Thanh hành động theo vai trò */}
        <div ref={menuWrapRef} className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={Boolean(submitDisabledReason)}
            title={submitDisabledReason || "Gửi phiên bản đang soạn lên phê duyệt"}
            onClick={() => onSubmitForApproval?.(latestVersion)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] disabled:bg-[#CBD5E1] disabled:text-[#64748B] disabled:cursor-not-allowed transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            Gửi duyệt
          </button>

          <button
            type="button"
            disabled={Boolean(replaceDisabledReason)}
            title={replaceDisabledReason || "Thay thế hồ sơ hiện hành bằng phiên bản mới"}
            onClick={() => onReplaceEvidence?.(latestVersion)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1F2937] bg-white border border-[#E5E9F0] rounded-lg hover:bg-[#F5F7FA] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#6B7280]" />
            Thay thế hồ sơ
          </button>

          {/* Tải xuống dropdown */}
          <div className="relative">
            <button
              type="button"
              disabled={Boolean(downloadDisabledReason)}
              title={downloadDisabledReason || "Tải xuống bản Word hoặc PDF"}
              onClick={() => {
                setDownloadMenuOpen((v) => !v);
                setMoreMenuOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1F2937] bg-white border border-[#E5E9F0] rounded-lg hover:bg-[#F5F7FA] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#6B7280]" />
              Tải xuống
              <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
            </button>
            {downloadMenuOpen && latestVersion && (
              <div className="absolute right-0 mt-1.5 w-44 bg-white border border-[#E5E9F0] rounded-xl shadow-lg py-1 z-30">
                <button
                  type="button"
                  onClick={() => {
                    setDownloadMenuOpen(false);
                    onDownload?.(latestVersion, "docx");
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#1F2937] hover:bg-[#EAF1FF] hover:text-[#2563EB] flex items-center gap-2"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Tải bản Word (.docx)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDownloadMenuOpen(false);
                    onDownload?.(latestVersion, "pdf");
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#1F2937] hover:bg-[#EAF1FF] hover:text-[#2563EB] flex items-center gap-2"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Tải bản PDF (.pdf)
                </button>
              </div>
            )}
          </div>

          {/* ⋯ Thêm */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen((v) => !v);
                setDownloadMenuOpen(false);
              }}
              title="Thao tác bổ sung"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1F2937] bg-white border border-[#E5E9F0] rounded-lg hover:bg-[#F5F7FA] transition-colors"
            >
              <MoreHorizontal className="w-4 h-4 text-[#6B7280]" />
              <span>Thêm</span>
            </button>

            {moreMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-56 bg-white border border-[#E5E9F0] rounded-xl shadow-lg py-1 z-30">
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onToggleMetaDrawer?.();
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#1F2937] hover:bg-[#EAF1FF] hover:text-[#2563EB] flex items-center gap-2"
                >
                  <PanelRightOpen className="w-3.5 h-3.5" />
                  {metaDrawerOpen
                    ? "Ẩn ngăn chi tiết yêu cầu"
                    : "Mở ngăn chi tiết yêu cầu"}
                </button>
                {latestVersion && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      onPreviewLatest?.(latestVersion);
                    }}
                    className="w-full px-3 py-2 text-left text-xs text-[#1F2937] hover:bg-[#EAF1FF] hover:text-[#2563EB] flex items-center gap-2"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Xem trước bản mới nhất
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    navigate("/phe-duyet-log");
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-[#1F2937] hover:bg-[#EAF1FF] hover:text-[#2563EB] flex items-center gap-2"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Đi tới Phê duyệt &amp; Log
                </button>
              </div>
            )}
          </div>

          {/* Nút bật/tắt nhanh ngăn kéo chi tiết */}
          <button
            type="button"
            onClick={onToggleMetaDrawer}
            title={metaDrawerOpen ? "Đóng ngăn chi tiết minh chứng" : "Mở ngăn chi tiết minh chứng"}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              metaDrawerOpen
                ? "bg-[#EAF1FF] text-[#2563EB] border-[#BFDBFE]"
                : "bg-white text-[#6B7280] border-[#E5E9F0] hover:bg-[#F5F7FA] hover:text-[#1F2937]"
            }`}
          >
            <PanelRightOpen className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Chi tiết</span>
          </button>
        </div>
      </div>

      {/* Hàng 2: Tên minh chứng & thông tin phụ */}
      <div className="space-y-1.5">
        <div className="flex items-start gap-2.5 flex-wrap">
          <h2 className="text-[15px] font-bold text-[#1F2937] leading-snug">
            {evidence.title}
          </h2>
          <StatusBadge status={evidence.status} />
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B7280]">
          <span className="inline-flex items-center gap-1">
            <User className="w-3.5 h-3.5 text-[#9CA3AF]" />
            Phụ trách:{" "}
            <strong className="font-medium text-[#1F2937]">{evidence.assigneeName}</strong>
          </span>

          <span
            className={`inline-flex items-center gap-1 tabular-nums ${
              dueInfo.overdue ? "text-[#DC2626] font-semibold" : "text-[#6B7280]"
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            Hạn nộp: {dueInfo.text}
            {dueInfo.overdue && " (Quá hạn)"}
          </span>

          {currentVersion && (
            <span className="inline-flex items-center gap-1 text-[#15803D] font-medium">
              <Star className="w-3.5 h-3.5 fill-[#16A34A] text-[#16A34A]" />
              Phiên bản hiện hành:{" "}
              <strong className="font-mono">v{currentVersion.versionNo}</strong>
            </span>
          )}
        </div>
      </div>

      {/* Cảnh báo vàng khi thiếu liên kết chính (is_primary) */}
      {missingPrimaryLink && (
        <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-[#92400E]">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
            <span>
              <strong>Yêu cầu minh chứng bắt buộc chưa có liên kết chính (is_primary).</strong>{" "}
              Nút <em>Gửi duyệt</em> tạm thời bị vô hiệu cho tới khi gắn liên kết chính.
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleMetaDrawer}
            className="shrink-0 px-2.5 py-1 rounded-md bg-white border border-[#FDE68A] text-[#B45309] font-semibold hover:bg-[#FEF3C7]"
          >
            Gắn liên kết
          </button>
        </div>
      )}

      {/* Cảnh báo đỏ khi bị trả lại */}
      {evidence.status === "REJECTED" && evidence.rejectReason && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#991B1B]">
          <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
          <div>
            <strong>Hồ sơ bị trả lại:</strong> {evidence.rejectReason}
          </div>
        </div>
      )}
    </section>
  );
}
