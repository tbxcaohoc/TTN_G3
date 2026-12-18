import React from "react";
import { AlertCircle, FolderOpen, RefreshCw } from "lucide-react";

export function SkeletonRows({ rows = 5, compact = false }) {
  return (
    <div className="space-y-2.5 p-3" aria-busy="true" aria-label="Đang tải dữ liệu">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className={`animate-pulse rounded-lg bg-[#E5E9F0]/70 ${
            compact ? "h-8" : "h-11"
          }`}
        />
      ))}
    </div>
  );
}

export function EmptyState({
  title = "Chưa có dữ liệu",
  description = "Không tìm thấy mục nào phù hợp với điều kiện hiện tại.",
  actionLabel,
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-6">
      <div className="w-12 h-12 rounded-xl bg-[#EAF1FF] text-[#2563EB] flex items-center justify-center mb-3">
        <FolderOpen className="w-6 h-6" />
      </div>
      <p className="text-sm font-semibold text-[#1F2937]">{title}</p>
      <p className="text-xs text-[#6B7280] mt-1 max-w-xs">{description}</p>
      {actionLabel && typeof onAction === "function" && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  message = "Đã xảy ra lỗi khi tải dữ liệu.",
  onRetry,
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-6">
      <div className="w-12 h-12 rounded-xl bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center mb-3">
        <AlertCircle className="w-6 h-6" />
      </div>
      <p className="text-sm font-semibold text-[#1F2937]">Không thể tải dữ liệu</p>
      <p className="text-xs text-[#6B7280] mt-1 max-w-xs">{message}</p>
      {typeof onRetry === "function" && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#1F2937] bg-white border border-[#E5E9F0] rounded-lg hover:bg-[#F5F7FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Thử lại
        </button>
      )}
    </div>
  );
}
