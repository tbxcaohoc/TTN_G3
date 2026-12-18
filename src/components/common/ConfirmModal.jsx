import React, { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { useQemsStore } from "../../store/useQemsStore";

export default function ConfirmModal() {
  const dialog = useQemsStore((s) => s.confirmDialog);
  const closeConfirm = useQemsStore((s) => s.closeConfirm);
  const [inputVal, setInputVal] = useState("");
  const [inputError, setInputError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setInputVal("");
    setInputError("");
    setSubmitting(false);
  }, [dialog]);

  if (!dialog) return null;

  const isDanger = dialog.tone !== "primary";

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (dialog.requireReason && !inputVal.trim()) {
      setInputError(dialog.reasonError || "Vui lòng nhập lý do bắt buộc.");
      return;
    }
    setSubmitting(true);
    try {
      if (typeof dialog.onConfirm === "function") {
        await dialog.onConfirm(inputVal.trim());
      }
      closeConfirm();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2937]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qems-confirm-title"
      onClick={closeConfirm}
    >
      <form
        onSubmit={handleConfirm}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-[12px] border border-[#E5E9F0] shadow-xl overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                isDanger ? "bg-[#FEE2E2] text-[#DC2626]" : "bg-[#EAF1FF] text-[#2563EB]"
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 id="qems-confirm-title" className="text-base font-semibold text-[#1F2937]">
                {dialog.title}
              </h3>
              <p className="text-sm text-[#6B7280] mt-1 leading-relaxed">
                {dialog.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeConfirm}
            aria-label="Đóng hộp thoại"
            className="p-1 text-[#6B7280] hover:text-[#1F2937] rounded-lg hover:bg-[#F5F7FA]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {dialog.requireReason && (
          <div className="px-5 pb-3">
            <label className="block text-xs font-medium text-[#1F2937] mb-1.5">
              {dialog.reasonLabel || "Lý do thực hiện"} <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              rows={3}
              value={inputVal}
              onChange={(e) => {
                setInputVal(e.target.value);
                if (inputError) setInputError("");
              }}
              placeholder={dialog.reasonPlaceholder || "Nhập lý do cụ thể..."}
              className="w-full px-3 py-2 text-sm border border-[#E5E9F0] rounded-lg text-[#1F2937] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              autoFocus
            />
            {inputError && <p className="text-xs text-[#DC2626] mt-1">{inputError}</p>}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-[#F5F7FA] border-t border-[#E5E9F0]">
          <button
            type="button"
            onClick={closeConfirm}
            disabled={submitting}
            className="px-4 py-2 text-xs font-medium text-[#1F2937] bg-white border border-[#E5E9F0] rounded-lg hover:bg-[#F5F7FA] disabled:opacity-50 transition-colors"
          >
            Hủy bỏ
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={`px-4 py-2 text-xs font-semibold text-white rounded-lg disabled:opacity-50 transition-colors ${
              isDanger
                ? "bg-[#DC2626] hover:bg-[#B91C1C]"
                : "bg-[#2563EB] hover:bg-[#1D4ED8]"
            }`}
          >
            {submitting ? "Đang xử lý..." : dialog.confirmLabel || "Xác nhận"}
          </button>
        </div>
      </form>
    </div>
  );
}
