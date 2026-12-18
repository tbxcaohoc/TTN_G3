import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Download,
  Search,
  X,
} from "lucide-react";
import { fetchAuditLogs } from "../../api/evidenceService";
import { useQemsStore } from "../../store/useQemsStore";
import { EmptyState, ErrorState, SkeletonRows } from "../common/ListStates";

const PAGE_SIZE = 20;

const ACTION_OPTIONS = [
  { value: "ALL", label: "Tất cả thao tác" },
  { value: "GENERATE_FROM_TEMPLATE", label: "GENERATE_FROM_TEMPLATE — Tạo từ mẫu" },
  { value: "UPLOAD_EVIDENCE", label: "UPLOAD_EVIDENCE — Tải lên ngoài" },
  { value: "EDIT_SAVE", label: "EDIT_SAVE — Lưu biên tập" },
  { value: "SUBMIT", label: "SUBMIT — Gửi duyệt" },
  { value: "APPROVE", label: "APPROVE — Phê duyệt" },
  { value: "REJECT", label: "REJECT — Trả lại" },
  { value: "REPLACE", label: "REPLACE — Thay thế hồ sơ" },
  { value: "DOWNLOAD", label: "DOWNLOAD — Tải xuống" },
];

const ACTION_BADGE_CLASS = {
  GENERATE_FROM_TEMPLATE: "bg-[#EAF1FF] text-[#1D4ED8] border-[#BFDBFE]",
  UPLOAD_EVIDENCE: "bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE]",
  EDIT_SAVE: "bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]",
  SUBMIT: "bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]",
  APPROVE: "bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]",
  REJECT: "bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]",
  REPLACE: "bg-[#F3E8FF] text-[#7E22CE] border-[#E9D5FF]",
  DOWNLOAD: "bg-[#F3F4F6] text-[#374151] border-[#D1D5DB]",
};

function formatDateTime(iso) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      dateStyle: "short",
      timeStyle: "medium",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function escapeCsv(val) {
  const str = String(val ?? "");
  return `"${str.replace(/"/g, '""')}"`;
}

export default function AuditLogTable() {
  const dataVersion = useQemsStore((s) => s.dataVersion);
  const addToast = useQemsStore((s) => s.addToast);

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAuditLogs();
      setLogs(data);
    } catch (err) {
      setError(err?.message || "Không thể tải nhật ký kiểm toán.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs, dataVersion]);

  useEffect(() => {
    if (!selectedLog) return undefined;
    const onEsc = () => setSelectedLog(null);
    window.addEventListener("qems:escape", onEsc);
    return () => window.removeEventListener("qems:escape", onEsc);
  }, [selectedLog]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (actionFilter !== "ALL" && log.action !== actionFilter) return false;
      if (!q) return true;
      return (
        (log.evidenceCode || "").toLowerCase().includes(q) ||
        (log.actorName || "").toLowerCase().includes(q) ||
        (log.action || "").toLowerCase().includes(q) ||
        (log.actionLabel || "").toLowerCase().includes(q)
      );
    });
  }, [logs, search, actionFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageLogs = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  useEffect(() => {
    setPage(1);
  }, [search, actionFilter]);

  const handleExportCsv = () => {
    const headers = [
      "Thời điểm",
      "Người thực hiện",
      "Thao tác",
      "Mô tả thao tác",
      "Mã MC",
      "Phiên bản",
      "old_values",
      "new_values",
    ];
    const lines = [
      headers.map(escapeCsv).join(","),
      ...filtered.map((item) => {
        const verNo =
          item.versionNo || item.newValues?.version_no || item.newValues?.new_version_no || "";
        return [
          formatDateTime(item.createdAt),
          item.actorName,
          item.action,
          item.actionLabel,
          item.evidenceCode,
          verNo ? `v${verNo}` : "",
          JSON.stringify(item.oldValues || {}),
          JSON.stringify(item.newValues || {}),
        ]
          .map(escapeCsv)
          .join(",");
      }),
    ];
    // Thêm BOM UTF-8 để Excel mở tiếng Việt có dấu chuẩn
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `QEMS_NhatKyKiemToan_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    addToast({
      type: "success",
      title: "Đã xuất tệp CSV",
      message: `Xuất thành công ${filtered.length} dòng nhật ký kiểm toán.`,
    });
  };

  return (
    <div className="space-y-3.5">
      {/* Thanh lọc & Xuất CSV */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm Mã MC, người thực hiện..."
              className="w-full h-9 pl-8 pr-3 text-xs bg-[#F5F7FA] border border-[#E5E9F0] rounded-lg focus:outline-none focus:bg-white focus:border-[#2563EB]"
            />
          </div>

          <select
            aria-label="Lọc theo mã thao tác"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="h-9 px-3 text-xs bg-white border border-[#E5E9F0] rounded-lg focus:outline-none focus:border-[#2563EB]"
          >
            {ACTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          disabled={filtered.length === 0}
          onClick={handleExportCsv}
          className="h-9 inline-flex items-center gap-1.5 px-3.5 text-xs font-semibold text-[#1F2937] bg-white border border-[#E5E9F0] rounded-lg hover:bg-[#EAF1FF] hover:text-[#2563EB] hover:border-[#BFDBFE] disabled:opacity-45 transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Xuất CSV ({filtered.length})
        </button>
      </div>

      {/* Bảng Nhật ký */}
      {loading ? (
        <SkeletonRows rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadLogs} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Không có dòng nhật ký phù hợp"
          description="Thử chọn lại loại thao tác hoặc xóa từ khóa tìm kiếm."
          actionLabel="Đặt lại bộ lọc"
          onAction={() => {
            setSearch("");
            setActionFilter("ALL");
          }}
        />
      ) : (
        <>
          <div className="overflow-x-auto border border-[#E5E9F0] rounded-xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F5F7FA] border-b border-[#E5E9F0] text-xs font-semibold text-[#6B7280]">
                  <th className="py-2.5 px-3 whitespace-nowrap">Thời điểm</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Người thực hiện</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Thao tác</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Đối tượng (Mã MC · Phiên bản)</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Thay đổi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9F0] text-xs">
                {pageLogs.map((log) => {
                  const badgeStyle =
                    ACTION_BADGE_CLASS[log.action] ||
                    "bg-[#F3F4F6] text-[#374151] border-[#E5E7EB]";
                  const verNo =
                    log.versionNo ||
                    log.newValues?.version_no ||
                    log.newValues?.new_version_no ||
                    null;

                  return (
                    <tr key={log.id} className="hover:bg-[#F5F7FA]/70 transition-colors">
                      <td className="py-2.5 px-3 text-[#6B7280] tabular-nums whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#1F2937] whitespace-nowrap">
                        {log.actorName}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold border ${badgeStyle}`}
                        >
                          {log.action}
                        </span>
                        <span className="ml-2 text-[#6B7280]">{log.actionLabel}</span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="font-mono font-bold text-[#2563EB]">
                          {log.evidenceCode}
                        </span>
                        {verNo && (
                          <span className="ml-1.5 font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#F5F7FA] border border-[#E5E9F0] text-[#374151]">
                            v{verNo}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-[#1F2937] bg-white border border-[#E5E9F0] hover:bg-[#EAF1FF] hover:text-[#2563EB]"
                        >
                          <Code2 className="w-3.5 h-3.5" />
                          Xem thay đổi
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-[#6B7280]">
              <span className="tabular-nums">
                Trang <strong className="text-[#1F2937]">{safePage}</strong> / {totalPages} (
                {filtered.length} bản ghi)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-[#E5E9F0] bg-white disabled:opacity-45"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Trước
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-[#E5E9F0] bg-white disabled:opacity-45"
                >
                  Sau
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal so sánh JSON old_values / new_values gọn */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2937]/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="So sánh old_values và new_values"
          onClick={() => setSelectedLog(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-[12px] border border-[#E5E9F0] shadow-xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#E5E9F0] flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#2563EB]">
                    {selectedLog.action}
                  </span>
                  <span className="text-xs text-[#6B7280]">·</span>
                  <span className="font-mono text-xs font-semibold text-[#1F2937]">
                    {selectedLog.evidenceCode}
                  </span>
                </div>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  {selectedLog.actorName} · {formatDateTime(selectedLog.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                aria-label="Đóng khung JSON"
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#1F2937] hover:bg-[#F5F7FA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#F5F7FA]">
              <div className="rounded-xl border border-[#FECACA] bg-white overflow-hidden">
                <div className="px-3 py-2 bg-[#FEF2F2] border-b border-[#FECACA] text-xs font-mono font-semibold text-[#B91C1C]">
                  old_values
                </div>
                <pre className="p-3 text-xs font-mono text-[#374151] overflow-x-auto leading-relaxed">
                  {JSON.stringify(selectedLog.oldValues || {}, null, 2)}
                </pre>
              </div>

              <div className="rounded-xl border border-[#BBF7D0] bg-white overflow-hidden">
                <div className="px-3 py-2 bg-[#F0FDF4] border-b border-[#BBF7D0] text-xs font-mono font-semibold text-[#15803D]">
                  new_values
                </div>
                <pre className="p-3 text-xs font-mono text-[#374151] overflow-x-auto leading-relaxed">
                  {JSON.stringify(selectedLog.newValues || {}, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
