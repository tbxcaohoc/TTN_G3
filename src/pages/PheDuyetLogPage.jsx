import React from "react";
import { useSearchParams } from "react-router-dom";
import { ClipboardCheck, History } from "lucide-react";
import ApprovalLogTable from "../components/PheDuyet/ApprovalLogTable";
import AuditLogTable from "../components/PheDuyet/AuditLogTable";

export default function PheDuyetLogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "logs" ? "logs" : "queue";

  const setTab = (tab) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="space-y-4">
      <div
        className="border-b border-[#E5E9F0] flex items-center gap-1"
        role="tablist"
        aria-label="Phê duyệt và Nhật ký"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "queue"}
          onClick={() => setTab("queue")}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === "queue"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#6B7280] hover:text-[#1F2937]"
          }`}
        >
          <ClipboardCheck className="w-3.5 h-3.5" />
          Hàng chờ duyệt
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "logs"}
          onClick={() => setTab("logs")}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === "logs"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#6B7280] hover:text-[#1F2937]"
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Nhật ký
        </button>
      </div>

      {activeTab === "queue" ? <ApprovalLogTable /> : <AuditLogTable />}
    </div>
  );
}
