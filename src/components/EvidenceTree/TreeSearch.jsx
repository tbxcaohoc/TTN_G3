import React, { useEffect } from "react";
import { Search, X } from "lucide-react";

export const QUICK_FILTER_CHIPS = [
  { key: "ALL", label: "Tất cả" },
  { key: "DRAFT", label: "Đang soạn" },
  { key: "SUBMITTED", label: "Chờ duyệt" },
  { key: "APPROVED", label: "Đã duyệt" },
  { key: "REJECTED", label: "Bị trả lại" },
  { key: "EMPTY", label: "Chưa có hồ sơ" },
];

export default function TreeSearch({
  searchInputRef,
  value,
  onChange,
  onDebouncedChange,
  statusFilter,
  onStatusFilterChange,
}) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDebouncedChange?.(value);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [value, onDebouncedChange]);

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={searchInputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Tìm nhanh mã / tên..."
          aria-label="Tìm nhanh mã hoặc tên minh chứng"
          className="w-full h-8 pl-8 pr-7 text-xs text-[#1F2937] bg-[#F5F7FA] border border-[#E5E9F0] rounded-lg placeholder:text-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 transition-colors"
        />
        {value ? (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Xóa từ khóa tìm kiếm"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1F2937]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <kbd className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[#9CA3AF] bg-white border border-[#E5E9F0] rounded px-1">
            /
          </kbd>
        )}
      </div>

      {/* Lọc nhanh theo trạng thái */}
      <div className="flex flex-wrap gap-1" role="group" aria-label="Lọc nhanh trạng thái minh chứng">
        {QUICK_FILTER_CHIPS.map((chip) => {
          const active = statusFilter === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() => onStatusFilterChange(chip.key)}
              className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors ${
                active
                  ? "bg-[#EAF1FF] text-[#2563EB] border-[#BFDBFE]"
                  : "bg-white text-[#6B7280] border-[#E5E9F0] hover:bg-[#F5F7FA] hover:text-[#1F2937]"
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
