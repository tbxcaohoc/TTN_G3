import React from "react";
import { ChevronLeft } from "lucide-react";

export default function TreeToolbar({
  totalCount = 0,
  onExpandAll,
  onCollapseAll,
  onToggleCollapse,
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <h2 className="text-sm font-semibold text-[#1F2937] truncate">
            Cây minh chứng
          </h2>
          <span className="text-[11px] font-mono tabular-nums text-[#6B7280] bg-[#F5F7FA] border border-[#E5E9F0] rounded px-1.5 py-0.5 shrink-0">
            {totalCount}
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Thu gọn Cây minh chứng"
          aria-label="Thu gọn Cây minh chứng"
          className="p-1 rounded-md text-[#6B7280] hover:text-[#1F2937] hover:bg-[#F5F7FA] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onExpandAll}
          className="flex-1 text-xs font-medium text-[#1F2937] bg-[#F5F7FA] hover:bg-[#EAF1FF] hover:text-[#2563EB] border border-[#E5E9F0] rounded-md px-2 py-1 transition-colors"
        >
          ▾ Mở rộng hết
        </button>
        <button
          type="button"
          onClick={onCollapseAll}
          className="flex-1 text-xs font-medium text-[#1F2937] bg-[#F5F7FA] hover:bg-[#EAF1FF] hover:text-[#2563EB] border border-[#E5E9F0] rounded-md px-2 py-1 transition-colors"
        >
          ▸ Thu gọn hết
        </button>
      </div>
    </div>
  );
}
