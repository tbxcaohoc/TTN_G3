import React, { useState } from "react";
import {
  Download,
  Eye,
  GitCompare,
  GitCommitHorizontal,
  RotateCcw,
  Star,
  Table2,
} from "lucide-react";
import { compareVersions, restoreVersion } from "../../api/evidenceService";
import { useAuthStore } from "../../store/useAuthStore";
import { useQemsStore } from "../../store/useQemsStore";
import { EmptyState } from "../common/ListStates";
import StatusBadge from "../common/StatusBadge";
import CompareDrawer from "./CompareDrawer";

const SOURCE_LABELS = {
  TEMPLATE: "Từ mẫu",
  EDITOR: "Biên tập",
  UPLOAD: "Tải lên",
  RESTORE: "Khôi phục",
};

function formatSize(bytes) {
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

export default function VersionHistory({
  evidence,
  onPreview,
  onDownload,
  onRestored,
  onSwitchToTemplate,
}) {
  const currentRole = useAuthStore((s) => s.currentRole);
  const can = useAuthStore((s) => s.can);
  const addToast = useQemsStore((s) => s.addToast);
  const openConfirm = useQemsStore((s) => s.openConfirm);

  const canRestore = can("restore");

  const [viewMode, setViewMode] = useState("table"); // "table" | "timeline"
  const [selectedIds, setSelectedIds] = useState([]);
  const [comparing, setComparing] = useState(false);
  const [comparisonResult, setComparisonResult] = useState(null);

  const versions = evidence.versions || [];

  const toggleSelectForCompare = (verId) => {
    setSelectedIds((prev) => {
      if (prev.includes(verId)) return prev.filter((id) => id !== verId);
      if (prev.length >= 2) return [prev[1], verId];
      return [...prev, verId];
    });
  };

  const handleOpenCompare = async () => {
    if (selectedIds.length !== 2) return;
    setComparing(true);
    try {
      const result = await compareVersions({
        evidenceId: evidence.id,
        versionAId: selectedIds[0],
        versionBId: selectedIds[1],
      });
      setComparisonResult(result);
    } catch (err) {
      addToast({
        type: "error",
        title: "Không thể so sánh phiên bản",
        message: err?.message || "Vui lòng chọn 2 phiên bản hợp lệ.",
      });
    } finally {
      setComparing(false);
    }
  };

  const handleRestoreClick = (ver) => {
    openConfirm({
      title: `Khôi phục từ phiên bản v${ver.versionNo}?`,
      description: `Hệ thống sẽ tạo phiên bản mới (Đang soạn) sao chép nội dung từ v${ver.versionNo} mà không ghi đè lịch sử và không đổi bản hiện hành.`,
      confirmLabel: "Xác nhận khôi phục",
      tone: "primary",
      onConfirm: async () => {
        const { version } = await restoreVersion({
          evidenceId: evidence.id,
          sourceVersionId: ver.id,
          actorName: currentRole.userName,
        });
        addToast({
          type: "success",
          title: "Khôi phục thành công",
          message: `Đã tạo phiên bản mới v${version.versionNo} từ v${ver.versionNo}.`,
        });
        onRestored?.();
      },
    });
  };

  if (versions.length === 0) {
    return (
      <EmptyState
        title="Chưa có phiên bản nào"
        description="Hãy tạo văn bản từ mẫu hoặc tải lên từ ngoài để khởi tạo lịch sử phiên bản."
        actionLabel="Tạo từ mẫu ngay"
        onAction={onSwitchToTemplate}
      />
    );
  }

  return (
    <div className="space-y-3">
      {/* Thanh điều khiển: Chuyển Bảng / Timeline + Nút So sánh */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
              viewMode === "table"
                ? "bg-white text-[#2563EB] shadow-xs"
                : "text-[#6B7280] hover:text-[#1F2937]"
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            Dạng bảng
          </button>
          <button
            type="button"
            onClick={() => setViewMode("timeline")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
              viewMode === "timeline"
                ? "bg-white text-[#2563EB] shadow-xs"
                : "text-[#6B7280] hover:text-[#1F2937]"
            }`}
          >
            <GitCommitHorizontal className="w-3.5 h-3.5" />
            Dòng thời gian
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[#6B7280]">
            Đã chọn so sánh:{" "}
            <strong className="font-mono text-[#1F2937]">{selectedIds.length}/2</strong>
          </span>
          <button
            type="button"
            disabled={selectedIds.length !== 2 || comparing}
            title={
              selectedIds.length !== 2
                ? "Chọn đúng 2 phiên bản để mở bảng so sánh song song"
                : "Mở so sánh 2 phiên bản"
            }
            onClick={handleOpenCompare}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] disabled:bg-[#CBD5E1] disabled:text-[#64748B] disabled:cursor-not-allowed transition-colors"
          >
            <GitCompare className="w-3.5 h-3.5" />
            {comparing ? "Đang đối chiếu..." : "So sánh"}
          </button>
        </div>
      </div>

      {/* Dạng bảng */}
      {viewMode === "table" ? (
        <div className="overflow-x-auto border border-[#E5E9F0] rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F5F7FA] border-b border-[#E5E9F0] text-xs font-semibold text-[#6B7280]">
                <th className="py-2.5 px-3 w-9 text-center">So sánh</th>
                <th className="py-2.5 px-3">Phiên bản</th>
                <th className="py-2.5 px-3">Ngôn ngữ</th>
                <th className="py-2.5 px-3">Nguồn</th>
                <th className="py-2.5 px-3">Người tạo</th>
                <th className="py-2.5 px-3">Thời điểm</th>
                <th className="py-2.5 px-3">Kích thước</th>
                <th className="py-2.5 px-3">Trạng thái</th>
                <th className="py-2.5 px-3 text-center">Hiện hành</th>
                <th className="py-2.5 px-3 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0] text-xs">
              {versions.map((ver) => {
                const isCurrent = evidence.currentVersionId === ver.id;
                const isChecked = selectedIds.includes(ver.id);
                return (
                  <tr
                    key={ver.id}
                    className={`transition-colors ${
                      isChecked ? "bg-[#EAF1FF]/40" : "hover:bg-[#F5F7FA]/60"
                    }`}
                  >
                    <td className="py-3 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelectForCompare(ver.id)}
                        aria-label={`Chọn phiên bản v${ver.versionNo} để so sánh`}
                        className="rounded border-[#CBD5E1] text-[#2563EB] cursor-pointer"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-mono font-bold text-[#1F2937]">
                        v{ver.versionNo}
                      </span>
                      <p className="text-[11px] text-[#6B7280] truncate max-w-[160px]">
                        {ver.fileName}
                      </p>
                    </td>
                    <td className="py-3 px-3 font-mono uppercase text-[#374151]">
                      {ver.languageCode}
                    </td>
                    <td className="py-3 px-3 text-[#374151]">
                      {SOURCE_LABELS[ver.source] || ver.source}
                    </td>
                    <td className="py-3 px-3 font-medium text-[#1F2937] whitespace-nowrap">
                      {ver.createdBy}
                    </td>
                    <td className="py-3 px-3 text-[#6B7280] tabular-nums whitespace-nowrap">
                      {formatDateTime(ver.createdAt)}
                    </td>
                    <td className="py-3 px-3 font-mono text-[#4B5563] whitespace-nowrap">
                      {formatSize(ver.sizeBytes)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusBadge status={ver.status} />
                    </td>
                    <td className="py-3 px-3 text-center">
                      {isCurrent ? (
                        <span
                          title="Phiên bản hiện hành đang sử dụng"
                          className="inline-flex items-center justify-center"
                        >
                          <Star className="w-4 h-4 fill-[#D97706] text-[#D97706]" />
                        </span>
                      ) : (
                        <span className="text-[#CBD5E1]">—</span>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onPreview?.(ver)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[#1F2937] bg-white border border-[#E5E9F0] hover:bg-[#EAF1FF] hover:text-[#2563EB]"
                        >
                          <Eye className="w-3 h-3" />
                          Xem
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownload?.(ver, "docx")}
                          title="Tải bản Word"
                          className="px-2 py-1 rounded-md text-[#1F2937] bg-white border border-[#E5E9F0] hover:bg-[#F5F7FA]"
                        >
                          DOCX
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownload?.(ver, "pdf")}
                          title="Tải bản PDF"
                          className="px-2 py-1 rounded-md text-[#1F2937] bg-white border border-[#E5E9F0] hover:bg-[#F5F7FA]"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          disabled={!canRestore}
                          title={
                            !canRestore
                              ? `Vai trò "${currentRole.label}" không có quyền khôi phục phiên bản.`
                              : `Khôi phục từ v${ver.versionNo} thành bản nháp mới`
                          }
                          onClick={() => handleRestoreClick(ver)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[#1F2937] bg-white border border-[#E5E9F0] hover:bg-[#F5F7FA] disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Khôi phục
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* Dạng dòng thời gian dọc */
        <ol className="relative border-l-2 border-[#E5E9F0] ml-3 pl-5 space-y-4 py-1">
          {versions.map((ver) => {
            const isCurrent = evidence.currentVersionId === ver.id;
            const isChecked = selectedIds.includes(ver.id);
            return (
              <li key={ver.id} className="relative">
                <span
                  className={`absolute -left-[27px] top-3 w-3 h-3 rounded-full border-2 border-white ${
                    isCurrent ? "bg-[#D97706]" : "bg-[#2563EB]"
                  }`}
                />
                <div
                  className={`rounded-xl border p-3.5 transition-colors ${
                    isChecked
                      ? "border-[#2563EB] bg-[#EAF1FF]/35"
                      : "border-[#E5E9F0] bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelectForCompare(ver.id)}
                        aria-label={`Chọn v${ver.versionNo} để so sánh`}
                        className="rounded border-[#CBD5E1]"
                      />
                      <span className="font-mono text-xs font-bold text-[#1F2937]">
                        v{ver.versionNo}
                      </span>
                      <StatusBadge status={ver.status} />
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#F5F7FA] border border-[#E5E9F0] text-[#4B5563]">
                        {SOURCE_LABELS[ver.source] || ver.source} ·{" "}
                        {ver.languageCode.toUpperCase()}
                      </span>
                      {isCurrent && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309]">
                          <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706]" />
                          Bản hiện hành
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#6B7280] tabular-nums">
                      {formatDateTime(ver.createdAt)} · {formatSize(ver.sizeBytes)}
                    </span>
                  </div>

                  <p className="text-xs text-[#374151] mt-2">
                    <strong className="font-medium">{ver.createdBy}</strong> —{" "}
                    {ver.changeNote || ver.fileName}
                  </p>

                  <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onPreview?.(ver)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md bg-white border border-[#E5E9F0] hover:bg-[#EAF1FF] hover:text-[#2563EB]"
                    >
                      <Eye className="w-3 h-3" />
                      Xem PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownload?.(ver, "docx")}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md bg-white border border-[#E5E9F0] hover:bg-[#F5F7FA]"
                    >
                      <Download className="w-3 h-3" />
                      Word
                    </button>
                    <button
                      type="button"
                      disabled={!canRestore}
                      title={
                        !canRestore
                          ? `Vai trò "${currentRole.label}" không có quyền khôi phục.`
                          : "Khôi phục phiên bản này"
                      }
                      onClick={() => handleRestoreClick(ver)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md bg-white border border-[#E5E9F0] hover:bg-[#F5F7FA] disabled:opacity-45"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Khôi phục
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <CompareDrawer
        open={Boolean(comparisonResult)}
        evidenceCode={evidence.code}
        comparison={comparisonResult}
        onClose={() => setComparisonResult(null)}
      />
    </div>
  );
}
