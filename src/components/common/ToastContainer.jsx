import React from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useQemsStore } from "../../store/useQemsStore";

const TONE = {
  success: {
    icon: CheckCircle2,
    wrap: "border-[#BBF7D0] bg-white text-[#1F2937]",
    iconColor: "text-[#16A34A]",
  },
  warning: {
    icon: AlertTriangle,
    wrap: "border-[#FDE68A] bg-white text-[#1F2937]",
    iconColor: "text-[#D97706]",
  },
  error: {
    icon: XCircle,
    wrap: "border-[#FECACA] bg-white text-[#1F2937]",
    iconColor: "text-[#DC2626]",
  },
  info: {
    icon: Info,
    wrap: "border-[#BFDBFE] bg-white text-[#1F2937]",
    iconColor: "text-[#2563EB]",
  },
};

export default function ToastContainer() {
  const toasts = useQemsStore((s) => s.toasts);
  const dismissToast = useQemsStore((s) => s.dismissToast);

  if (!toasts.length) return null;

  return (
    <div
      className="fixed top-16 right-4 z-50 flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]"
      role="region"
      aria-label="Thông báo hệ thống"
    >
      {toasts.map((toast) => {
        const cfg = TONE[toast.type] || TONE.info;
        const Icon = cfg.icon;
        return (
          <div
            key={toast.id}
            className={`flex items-start gap-2.5 p-3 rounded-[10px] border shadow-md transition-all ${cfg.wrap}`}
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${cfg.iconColor}`} />
            <div className="min-w-0 flex-1">
              {toast.title && (
                <p className="text-xs font-semibold text-[#1F2937]">{toast.title}</p>
              )}
              {toast.message && (
                <p className="text-xs text-[#6B7280] mt-0.5 leading-relaxed">{toast.message}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Đóng thông báo"
              className="p-0.5 text-[#6B7280] hover:text-[#1F2937] rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
