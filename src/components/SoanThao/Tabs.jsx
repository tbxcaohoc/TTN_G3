import React from "react";
import { Edit3, FilePlus2, History, Upload } from "lucide-react";

export const SOAN_THAO_TABS = [
  { id: "template", label: "Tạo từ mẫu", icon: FilePlus2 },
  { id: "editor", label: "Biên tập", icon: Edit3 },
  { id: "upload", label: "Tải lên từ ngoài", icon: Upload },
  { id: "history", label: "Lịch sử phiên bản", icon: History },
];

export default function Tabs({ activeTab, onChange, versionCount = 0 }) {
  return (
    <div
      className="border-b border-[#E5E9F0] flex items-center gap-1 overflow-x-auto"
      role="tablist"
      aria-label="Các chức năng soạn thảo minh chứng"
    >
      {SOAN_THAO_TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
              isActive
                ? "border-[#2563EB] text-[#2563EB]"
                : "border-transparent text-[#6B7280] hover:text-[#1F2937]"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
            {tab.id === "history" && (
              <span className="font-mono text-[11px] px-1.5 py-0.2 rounded bg-[#F5F7FA] border border-[#E5E9F0] text-[#6B7280]">
                {versionCount}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
