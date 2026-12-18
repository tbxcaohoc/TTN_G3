import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  History,
  User,
  X,
  XCircle,
} from "lucide-react";
import { recordDownloadAudit } from "../../api/evidenceService";
import { useAuthStore } from "../../store/useAuthStore";
import { useQemsStore } from "../../store/useQemsStore";
import { triggerBlobDownload } from "../common/PreviewDrawer";
import StatusBadge from "../common/StatusBadge";

function formatDateTime(iso) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function ApprovalPreviewDrawer({
  open,
  evidence,
  onClose,
  onApprove,
  onReject,
}) {
  const currentRole = useAuthStore((s) => s.currentRole);
  const can = useAuthStore((s) => s.can);
  const addToast = useQemsStore((s) => s.addToast);
  const bumpDataVersion = useQemsStore((s) => s.bumpDataVersion);

  const [drawerTab, setDrawerTab] = useState("pdf"); // "pdf" | "history"

  useEffect(() => {
    if (!open) return undefined;
    const onEsc = () => onClose?.();
    window.addEventListener("qems:escape", onEsc);
    return () => window.removeEventListener("qems:escape", onEsc);
  }, [open, onClose]);

  useEffect(() => {
    if (open) setDrawerTab("pdf");
  }, [open, evidence?.id]);

  if (!open || !evidence) return null;

  const latestVer = evidence.versions?.[0] || null;
  const canApproveRole = can("approve");
  const canRejectRole = can("reject");
  const isSubmitted = evidence.status === "SUBMITTED";

  const approveDisabledReason = !canApproveRole
    ? `Vai trò "${currentRole.label}" không có quyền phê duyệt hồ sơ.`
    : !isSubmitted
    ? "Chỉ phê duyệt được hồ sơ ở trạng thái Chờ duyệt."
    : "";

  const rejectDisabledReason = !canRejectRole
    ? `Vai trò "${currentRole.label}" không có quyền trả lại hồ sơ.`
    : !isSubmitted
    ? "Chỉ trả lại được hồ sơ ở trạng thái Chờ duyệt."
    : "";

  const handleDownloadPdf = async () => {
    if (!latestVer) return;
    const fileName = `${evidence.code}_v${latestVer.versionNo}.pdf`;
    triggerBlobDownload(
      fileName,
      `${latestVer.contentPreview || evidence.title}\n\nMã MC: ${evidence.code}\nPhiên bản: v${latestVer.versionNo}\nSHA-256: ${latestVer.sha256}`
    );
    await recordDownloadAudit({
      evidenceCode: evidence.code,
      versionNo: latestVer.versionNo,
      format: "pdf",
      actorName: currentRole.userName,
    });
    bumpDataVersion();
    addToast({
      type: "success",
      title: "Đã tải PDF và ghi nhật ký",
      message: `Tệp ${fileName} đã sẵn sàng.`,
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-[#1F2937]/40"
      role="dialog"
      aria-modal="true"
      aria-label="Xem trước PDF và lịch sử duyệt"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-[#E5E9F0] flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5E9F0] flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-sm font-bold text-[#2563EB]">
                {evidence.code}
              </span>
              {latestVer && (
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#F5F7FA] border border-[#E5E9F0] text-[#374151]">
                  v{latestVer.versionNo} · {(latestVer.languageCode || "vi").toUpperCase()}
                </span>
              )}
              <StatusBadge status={evidence.status} />
            </div>
            <p className="text-sm font-semibold text-[#1F2937] leading-snug">
              {evidence.title}
            </p>
            <p className="text-xs text-[#6B7280]">
              Phụ trách: <strong className="text-[#374151]">{evidence.assigneeName}</strong> ·
              Ngày gửi: <span className="tabular-nums">{formatDateTime(evidence.submittedAt)}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng ngăn xem trước"
            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#1F2937] hover:bg-[#F5F7FA]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tabs trong Drawer */}
        <div className="px-5 border-b border-[#E5E9F0] flex items-center gap-1 bg-white">
          <button
            type="button"
            onClick={() => setDrawerTab("pdf")}
            className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              drawerTab === "pdf"
                ? "border-[#2563EB] text-[#2563EB]"
                : "border-transparent text-[#6B7280] hover:text-[#1F2937]"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Xem trước PDF
          </button>
          <button
            type="button"
            onClick={() => setDrawerTab("history")}
            className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              drawerTab === "history"
                ? "border-[#2563EB] text-[#2563EB]"
                : "border-transparent text-[#6B7280] hover:text-[#1F2937]"
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Lịch sử duyệt ({evidence.approvalHistory?.length || 0})
          </button>
        </div>

        {/* Nội dung cuộn */}
        <div className="flex-1 overflow-y-auto qems-scroll p-5 bg-[#F5F7FA]">
          {drawerTab === "pdf" ? (
            latestVer ? (
              <div className="bg-white border border-[#E5E9F0] rounded-xl shadow-xs p-7 min-h-[380px] space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#E5E9F0] text-xs text-[#6B7280]">
                  <span className="font-mono">{latestVer.fileName}</span>
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="inline-flex items-center gap-1 text-[#2563EB] font-medium hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Tải PDF
                  </button>
                </div>
                <div className="whitespace-pre-wrap text-sm leading-7 text-[#1F2937]">
                  {latestVer.contentPreview || evidence.title}
                </div>
                <div className="pt-4 border-t border-dashed border-[#E5E9F0] text-[11px] font-mono text-[#6B7280]">
                  SHA-256: {latestVer.sha256}
                </div>
              </div>
            ) : (
              <div className="bg-white border border-[#E5E9F0] rounded-xl p-8 text-center text-xs text-[#6B7280]">
                Minh chứng này chưa có tệp phiên bản nào để xem trước.
              </div>
            )
          ) : (
            <ol className="relative border-l-2 border-[#BFDBFE] ml-3 pl-5 space-y-3.5">
              {(evidence.approvalHistory || []).length === 0 ? (
                <li className="text-xs text-[#6B7280]">Chưa có sự kiện phê duyệt nào.</li>
              ) : (
                evidence.approvalHistory.map((item) => (
                  <li key={item.id} className="relative">
                    <span
                      className={`absolute -left-[27px] top-2.5 w-3 h-3 rounded-full border-2 border-white ${
                        item.action === "APPROVE"
                          ? "bg-[#16A34A]"
                          : item.action === "REJECT"
                          ? "bg-[#DC2626]"
                          : "bg-[#2563EB]"
                      }`}
                    />
                    <div className="bg-white border border-[#E5E9F0] rounded-xl p-3.5 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#1F2937]">
                          {item.actionLabel}{" "}
                          <span className="font-mono text-[#2563EB]">v{item.versionNo}</span>
                        </span>
                        <span className="text-[11px] text-[#6B7280] inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" />
                          {formatDateTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="text-[#4B5563] inline-flex items-center gap-1">
                        <User className="w-3 h-3 text-[#9CA3AF]" />
                        {item.actorName}
                      </p>
                      {item.note && (
                        <p className="text-[#374151] pt-1 border-t border-[#F5F7FA]">
                          {item.note}
                        </p>
                      )}
                    </div>
                  </li>
                ))
              )}
            </ol>
          )}
        </div>

        {/* Footer hành động */}
        <div className="px-5 py-3.5 bg-white border-t border-[#E5E9F0] flex items-center justify-between gap-3">
          <span className="text-xs text-[#6B7280]">
            Nhấn <kbd className="font-mono px-1.5 py-0.5 rounded bg-[#F5F7FA] border border-[#E5E9F0]">Esc</kbd> để đóng
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={Boolean(rejectDisabledReason)}
              title={rejectDisabledReason || "Trả lại hồ sơ kèm lý do"}
              onClick={() => onReject?.(evidence)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#DC2626] bg-white border border-[#FECACA] rounded-lg hover:bg-[#FEF2F2] disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <XCircle className="w-3.5 h-3.5" />
              Trả lại
            </button>
            <button
              type="button"
              disabled={Boolean(approveDisabledReason)}
              title={approveDisabledReason || "Phê duyệt hồ sơ làm bản hiện hành"}
              onClick={() => onApprove?.(evidence)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#16A34A] rounded-lg hover:bg-[#15803D] disabled:bg-[#CBD5E1] disabled:text-[#64748B] disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Duyệt
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
