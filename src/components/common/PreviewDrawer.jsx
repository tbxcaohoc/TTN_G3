import React, { useEffect } from "react";
import { Download, FileText, Hash, User, X } from "lucide-react";
import StatusBadge from "./StatusBadge";

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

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

export function triggerBlobDownload(filename, textContent) {
  const blob = new Blob([textContent], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function PreviewDrawer({ open, evidence, version, onClose, onDownload }) {
  useEffect(() => {
    if (!open) return undefined;
    const handleEsc = () => onClose?.();
    window.addEventListener("qems:escape", handleEsc);
    return () => window.removeEventListener("qems:escape", handleEsc);
  }, [open, onClose]);

  if (!open || !version || !evidence) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-[#1F2937]/35"
      role="dialog"
      aria-modal="true"
      aria-label="Xem trước tập tin minh chứng"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-[#E5E9F0] flex flex-col"
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-[#E5E9F0] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-sm font-bold text-[#2563EB]">
                {evidence.code}
              </span>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#F5F7FA] border border-[#E5E9F0] text-[#1F2937]">
                v{version.versionNo} · {(version.languageCode || "vi").toUpperCase()}
              </span>
              <StatusBadge status={version.status} />
            </div>
            <p className="text-sm font-semibold text-[#1F2937] mt-1 truncate">
              {version.fileName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng khung xem trước"
            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#1F2937] hover:bg-[#F5F7FA]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Metadata bar */}
        <div className="px-5 py-3 bg-[#F5F7FA] border-b border-[#E5E9F0] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-[#6B7280] block">Người tạo</span>
            <span className="font-medium text-[#1F2937] inline-flex items-center gap-1 mt-0.5">
              <User className="w-3 h-3 text-[#6B7280]" />
              {version.createdBy}
            </span>
          </div>
          <div>
            <span className="text-[#6B7280] block">Thời điểm</span>
            <span className="font-medium text-[#1F2937] tabular-nums block mt-0.5">
              {formatDateTime(version.createdAt)}
            </span>
          </div>
          <div>
            <span className="text-[#6B7280] block">Dung lượng</span>
            <span className="font-mono font-medium text-[#1F2937] block mt-0.5">
              {formatBytes(version.sizeBytes)}
            </span>
          </div>
          <div>
            <span className="text-[#6B7280] block">SHA-256</span>
            <span
              className="font-mono text-[11px] text-[#374151] inline-flex items-center gap-1 mt-0.5 truncate max-w-full"
              title={version.sha256}
            >
              <Hash className="w-3 h-3 text-[#6B7280] shrink-0" />
              {version.sha256?.slice(0, 12)}…
            </span>
          </div>
        </div>

        {/* Document Preview Surface */}
        <div className="flex-1 overflow-y-auto qems-scroll p-6 bg-[#F5F7FA]">
          <div className="bg-white border border-[#E5E9F0] rounded-lg shadow-sm p-8 min-h-[420px]">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#E5E9F0]">
              <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                <FileText className="w-4 h-4 text-[#2563EB]" />
                <span>Bản xem trước PDF trực tuyến (LibreOffice Cache)</span>
              </div>
              <span className="font-mono text-xs text-[#6B7280]">
                {evidence.code}_v{version.versionNo}
              </span>
            </div>

            <div className="whitespace-pre-wrap text-sm leading-7 text-[#1F2937]">
              {version.contentPreview ||
                `Tài liệu minh chứng ${evidence.code} — ${evidence.title}`}
            </div>

            {version.changeNote && (
              <div className="mt-8 pt-4 border-t border-dashed border-[#E5E9F0] text-xs text-[#6B7280]">
                <span className="font-semibold text-[#374151]">Ghi chú phiên bản: </span>
                {version.changeNote}
              </div>
            )}
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-[#E5E9F0] flex items-center justify-between gap-3">
          <span className="text-xs text-[#6B7280]">
            Nhấn <kbd className="font-mono px-1.5 py-0.5 rounded bg-[#F5F7FA] border border-[#E5E9F0]">Esc</kbd> để đóng
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onDownload?.(version, "docx")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1F2937] bg-white border border-[#E5E9F0] rounded-lg hover:bg-[#F5F7FA] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Tải DOCX
            </button>
            <button
              type="button"
              onClick={() => onDownload?.(version, "pdf")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Tải PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
