import React, { useEffect } from "react";
import { GitCompare, X } from "lucide-react";
import StatusBadge from "../common/StatusBadge";

function formatBytes(bytes) {
  if (!bytes) return "0 B";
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

export default function CompareDrawer({ open, evidenceCode, comparison, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const onEsc = () => onClose?.();
    window.addEventListener("qems:escape", onEsc);
    return () => window.removeEventListener("qems:escape", onEsc);
  }, [open, onClose]);

  if (!open || !comparison) return null;

  const { older, newer, leftRows, rightRows } = comparison;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-[#1F2937]/40"
      role="dialog"
      aria-modal="true"
      aria-label="So sánh hai phiên bản minh chứng"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-white h-full shadow-2xl border-l border-[#E5E9F0] flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5E9F0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#EAF1FF] text-[#2563EB] flex items-center justify-center">
              <GitCompare className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1F2937]">
                So sánh phiên bản —{" "}
                <span className="font-mono text-[#2563EB]">{evidenceCode}</span>
              </h3>
              <p className="text-xs text-[#6B7280]">
                Đối chiếu <span className="font-mono font-semibold">v{older.versionNo}</span>{" "}
                với <span className="font-mono font-semibold">v{newer.versionNo}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng so sánh"
            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#1F2937] hover:bg-[#F5F7FA]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nội dung cuộn */}
        <div className="flex-1 overflow-y-auto qems-scroll p-5 space-y-5">
          {/* Metadata song song */}
          <div className="border border-[#E5E9F0] rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F5F7FA] border-b border-[#E5E9F0]">
                  <th className="py-2.5 px-3 w-40 font-semibold text-[#6B7280]">Thuộc tính</th>
                  <th className="py-2.5 px-3 font-semibold text-[#1F2937]">
                    Bản cũ — <span className="font-mono text-[#DC2626]">v{older.versionNo}</span>
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-[#1F2937]">
                    Bản mới — <span className="font-mono text-[#16A34A]">v{newer.versionNo}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9F0]">
                <tr>
                  <td className="py-2 px-3 text-[#6B7280]">Trạng thái</td>
                  <td className="py-2 px-3"><StatusBadge status={older.status} /></td>
                  <td className="py-2 px-3"><StatusBadge status={newer.status} /></td>
                </tr>
                <tr>
                  <td className="py-2 px-3 text-[#6B7280]">Người tạo</td>
                  <td className="py-2 px-3 font-medium text-[#1F2937]">{older.createdBy}</td>
                  <td className="py-2 px-3 font-medium text-[#1F2937]">{newer.createdBy}</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 text-[#6B7280]">Thời điểm</td>
                  <td className="py-2 px-3 tabular-nums">{formatDateTime(older.createdAt)}</td>
                  <td className="py-2 px-3 tabular-nums">{formatDateTime(newer.createdAt)}</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 text-[#6B7280]">Kích thước</td>
                  <td className="py-2 px-3 font-mono">{formatBytes(older.sizeBytes)}</td>
                  <td className="py-2 px-3 font-mono">{formatBytes(newer.sizeBytes)}</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 text-[#6B7280]">SHA-256</td>
                  <td className="py-2 px-3 font-mono text-[11px] text-[#4B5563]">
                    {older.sha256?.slice(0, 20)}…
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] text-[#4B5563]">
                    {newer.sha256?.slice(0, 20)}…
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Khác biệt nội dung 2 cột */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <h4 className="font-semibold text-[#1F2937]">Khác biệt nội dung văn bản</h4>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#FEE2E2] border border-[#FECACA]" />
                  Đoạn xóa (bản cũ)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#DCFCE7] border border-[#BBF7D0]" />
                  Đoạn thêm (bản mới)
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#E5E9F0] overflow-hidden">
                <div className="px-3 py-2 bg-[#F5F7FA] border-b border-[#E5E9F0] text-xs font-mono font-semibold text-[#374151]">
                  v{older.versionNo} · {older.fileName}
                </div>
                <div className="p-3 space-y-1.5 text-xs leading-relaxed">
                  {leftRows.map((row, idx) => (
                    <div
                      key={idx}
                      className={`px-2.5 py-1.5 rounded-md ${
                        row.kind === "removed"
                          ? "bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA]"
                          : "bg-white text-[#374151]"
                      }`}
                    >
                      {row.kind === "removed" && (
                        <span className="font-mono font-bold mr-1.5">-</span>
                      )}
                      {row.text}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E9F0] overflow-hidden">
                <div className="px-3 py-2 bg-[#F5F7FA] border-b border-[#E5E9F0] text-xs font-mono font-semibold text-[#374151]">
                  v{newer.versionNo} · {newer.fileName}
                </div>
                <div className="p-3 space-y-1.5 text-xs leading-relaxed">
                  {rightRows.map((row, idx) => (
                    <div
                      key={idx}
                      className={`px-2.5 py-1.5 rounded-md ${
                        row.kind === "added"
                          ? "bg-[#DCFCE7] text-[#166534] border border-[#BBF7D0]"
                          : "bg-white text-[#374151]"
                      }`}
                    >
                      {row.kind === "added" && (
                        <span className="font-mono font-bold mr-1.5">+</span>
                      )}
                      {row.text}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
