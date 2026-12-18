import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  GitCompare,
  Link2,
  ShieldAlert,
  Star,
  X,
} from "lucide-react";
import { fetchAuditLogs, setPrimaryLink } from "../../api/evidenceService";
import { useAuthStore } from "../../store/useAuthStore";
import { useQemsStore } from "../../store/useQemsStore";
import { SkeletonRows } from "../common/ListStates";

function formatShortTime(iso) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function EvidenceMetaDrawer({ open, evidence, onClose, onUpdated }) {
  const currentRole = useAuthStore((s) => s.currentRole);
  const can = useAuthStore((s) => s.can);
  const addToast = useQemsStore((s) => s.addToast);
  const dataVersion = useQemsStore((s) => s.dataVersion);

  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [settingPrimary, setSettingPrimary] = useState(false);

  useEffect(() => {
    if (!open || !evidence?.code) return;
    let active = true;
    setLoadingLogs(true);
    fetchAuditLogs({ evidenceCode: evidence.code, limit: 5 })
      .then((rows) => {
        if (active) setLogs(rows);
      })
      .finally(() => {
        if (active) setLoadingLogs(false);
      });
    return () => {
      active = false;
    };
  }, [open, evidence?.code, dataVersion]);

  if (!open || !evidence) return null;

  const canEdit = can("edit");

  const handleSetPrimary = async (linkId) => {
    setSettingPrimary(true);
    try {
      await setPrimaryLink({
        evidenceId: evidence.id,
        linkId,
        actorName: currentRole.userName,
      });
      addToast({
        type: "success",
        title: "Đã gắn liên kết chính (is_primary)",
        message: "Yêu cầu bắt buộc đã hợp lệ, bạn có thể gửi phê duyệt.",
      });
      onUpdated?.();
    } catch (err) {
      addToast({
        type: "error",
        title: "Không thể cập nhật liên kết",
        message: err?.message || "Vui lòng thử lại.",
      });
    } finally {
      setSettingPrimary(false);
    }
  };

  return (
    <aside className="w-[310px] shrink-0 border-l border-[#E5E9F0] bg-[#F5F7FA]/45 flex flex-col min-h-0 rounded-r-lg">
      <div className="px-4 py-3 bg-white border-b border-[#E5E9F0] flex items-center justify-between">
        <h3 className="text-xs font-bold text-[#1F2937] uppercase tracking-wider">
          Chi tiết minh chứng
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng ngăn chi tiết"
          className="p-1 rounded-md text-[#6B7280] hover:text-[#1F2937] hover:bg-[#F5F7FA]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto qems-scroll p-4 space-y-4 text-xs">
        {/* 1. Yêu cầu minh chứng */}
        <section className="bg-white rounded-xl border border-[#E5E9F0] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#1F2937] inline-flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-[#2563EB]" />
              Yêu cầu minh chứng
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                evidence.requirement?.isMandatory
                  ? "bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]"
                  : "bg-[#F3F4F6] text-[#4B5563] border-[#E5E7EB]"
              }`}
            >
              {evidence.requirement?.isMandatory ? "Bắt buộc" : "Khuyến nghị"}
            </span>
          </div>
          <p className="font-mono text-[11px] font-semibold text-[#2563EB]">
            {evidence.requirement?.code}
          </p>
          <p className="text-[#4B5563] leading-relaxed">
            {evidence.requirement?.description}
          </p>
        </section>

        {/* 2. Liên kết evidence_link */}
        <section className="bg-white rounded-xl border border-[#E5E9F0] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[#1F2937] inline-flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-[#2563EB]" />
              Liên kết (evidence_link)
            </span>
            <span className="font-mono text-[11px] text-[#6B7280]">
              {evidence.links?.length || 0}
            </span>
          </div>

          <div className="space-y-2">
            {(evidence.links || []).map((lnk) => (
              <div
                key={lnk.id}
                className="p-2.5 rounded-lg border border-[#E5E9F0] bg-[#F5F7FA]/60 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#1F2937]">
                    {lnk.requirementCode}
                  </span>
                  {lnk.isPrimary ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#15803D] bg-[#DCFCE7] px-1.5 py-0.5 rounded">
                      <Star className="w-2.5 h-2.5 fill-[#16A34A]" />
                      Liên kết chính
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canEdit || settingPrimary}
                      title={
                        !canEdit
                          ? `Vai trò "${currentRole.label}" không có quyền gắn liên kết chính.`
                          : "Đặt làm liên kết chính (is_primary)"
                      }
                      onClick={() => handleSetPrimary(lnk.id)}
                      className="text-[11px] font-medium text-[#2563EB] hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Đặt liên kết chính
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#6B7280]">{lnk.targetLabel}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Tiêu chuẩn tương ứng AUN-QA */}
        <section className="bg-white rounded-xl border border-[#E5E9F0] p-3.5 space-y-1.5">
          <span className="font-semibold text-[#1F2937] inline-flex items-center gap-1.5">
            <GitCompare className="w-3.5 h-3.5 text-[#2563EB]" />
            Đối sánh AUN-QA v4.0
          </span>
          <div className="flex items-center justify-between pt-1">
            <span className="font-mono font-bold text-[#2563EB]">
              {evidence.aunMapping?.code}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#15803D]">
              <CheckCircle2 className="w-3 h-3" />
              {evidence.aunMapping?.level}
            </span>
          </div>
          <p className="text-[11px] text-[#4B5563] leading-relaxed">
            {evidence.aunMapping?.title}
          </p>
        </section>

        {/* 4. Nhật ký 5 thao tác gần nhất */}
        <section className="bg-white rounded-xl border border-[#E5E9F0] p-3.5 space-y-2.5">
          <span className="font-semibold text-[#1F2937] inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#2563EB]" />
            5 thao tác gần nhất
          </span>

          {loadingLogs ? (
            <SkeletonRows rows={3} compact />
          ) : logs.length === 0 ? (
            <p className="text-[11px] text-[#6B7280]">
              Chưa có nhật ký nào cho mã {evidence.code}.
            </p>
          ) : (
            <ul className="space-y-2">
              {logs.map((log) => (
                <li
                  key={log.id}
                  className="pl-2.5 border-l-2 border-[#BFDBFE] space-y-0.5"
                >
                  <p className="font-medium text-[#1F2937] leading-tight">
                    {log.actionLabel}
                  </p>
                  <p className="text-[11px] text-[#6B7280] flex items-center justify-between gap-2">
                    <span className="truncate">{log.actorName}</span>
                    <span className="tabular-nums shrink-0">
                      {formatShortTime(log.createdAt)}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </aside>
  );
}
