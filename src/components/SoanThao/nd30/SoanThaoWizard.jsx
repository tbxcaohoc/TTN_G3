import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import {
  buildDefaultDraftForDocType,
  loadSavedNd30Draft,
  runFullReport,
  saveNd30Draft,
} from "../../../api/nd30";
import { useQemsStore } from "../../../store/useQemsStore";
import StepChoose from "./StepChoose";
import StepCompose from "./StepCompose";
import StepResult from "./StepResult";
import StepReview from "./StepReview";

const WIZARD_STEPS = [
  { id: "choose", numberLabel: "①", label: "Chọn văn bản" },
  { id: "compose", numberLabel: "②", label: "Soạn nội dung" },
  { id: "review", numberLabel: "③", label: "Soát lỗi" },
  { id: "result", numberLabel: "④", label: "Kết quả" },
];

function formatClockHHMM(iso) {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "00:00";
  }
}

/**
 * @param {Object} props
 * @param {Record<string, any>} props.evidence
 * @param {() => void} [props.onCreated]
 * @param {(version: any, format: "docx" | "pdf") => void} [props.onDownload]
 * @param {(version: any) => void} [props.onPreview]
 * @param {(version?: any) => void} [props.onOpenEditor]
 * @param {(version: any) => void} [props.onSubmitForApproval]
 */
export default function SoanThaoWizard({
  evidence,
  onCreated,
  onDownload,
  onPreview,
  onOpenEditor,
  onSubmitForApproval,
}) {
  const addToast = useQemsStore((s) => s.addToast);

  const [step, setStep] = useState("choose");
  const [draft, setDraft] = useState(() =>
    buildDefaultDraftForDocType("QD", evidence)
  );
  const [report, setReport] = useState(null);
  const [resultVersion, setResultVersion] = useState(null);
  const [lastSavedAt, setLastSavedAt] = useState("");
  const [savingDraft, setSavingDraft] = useState(false);

  const hasUserEditedRef = useRef(false);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  // Khôi phục nháp khi chuyển mã minh chứng
  useEffect(() => {
    const saved = loadSavedNd30Draft(evidence?.id);
    if (saved?.draft) {
      setDraft(saved.draft);
      setLastSavedAt(saved.savedAt ? formatClockHHMM(saved.savedAt) : "");
    } else {
      setDraft(buildDefaultDraftForDocType("QD", evidence));
      setLastSavedAt("");
    }
    setReport(null);
    setResultVersion(null);
    setStep("choose");
    hasUserEditedRef.current = false;
  }, [evidence?.id]);

  const performSaveDraft = useCallback(
    async ({ showToast = false } = {}) => {
      if (!evidence?.id) return;
      setSavingDraft(true);
      try {
        const res = await saveNd30Draft({
          evidenceId: evidence.id,
          draft: draftRef.current,
        });
        setLastSavedAt(formatClockHHMM(res.savedAt));
        if (showToast) {
          addToast({
            type: "success",
            title: "Đã lưu nháp văn bản",
            message: `Lưu nháp thành công lúc ${formatClockHHMM(res.savedAt)}.`,
          });
        }
      } finally {
        setSavingDraft(false);
      }
    },
    [evidence?.id, addToast]
  );

  // Tự lưu nháp sau 3 giây không gõ
  useEffect(() => {
    if (!hasUserEditedRef.current || step === "choose") return undefined;
    const timer = window.setTimeout(() => {
      performSaveDraft({ showToast: false });
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [draft, step, performSaveDraft]);

  // Phím tắt Ctrl+S lưu nháp
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        performSaveDraft({ showToast: true });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [performSaveDraft]);

  const handleDraftChange = useCallback((updater) => {
    hasUserEditedRef.current = true;
    setDraft((prev) => (typeof updater === "function" ? updater(prev) : updater));
  }, []);

  const handleSelectDocType = (docTypeCode) => {
    hasUserEditedRef.current = true;
    setDraft(buildDefaultDraftForDocType(docTypeCode, evidence));
    setReport(null);
    setResultVersion(null);
    setStep("compose");
  };

  const handleImportedDraft = (importedDraft) => {
    hasUserEditedRef.current = true;
    setDraft(importedDraft);
    setReport(null);
    setResultVersion(null);
    setStep("compose");
  };

  const handleGoToReview = async () => {
    setStep("review");
    try {
      const res = await runFullReport({
        evidenceId: evidence?.id || "ev-draft",
        draft: draftRef.current,
      });
      setReport(res);
    } catch {
      // Lỗi hiển thị trong StepReview nếu user bấm lại
    }
  };

  const currentIdx = WIZARD_STEPS.findIndex((s) => s.id === step);

  return (
    <div className="space-y-4">
      {/* Thanh bước cố định phía trên */}
      <nav
        aria-label="Các bước soạn thảo văn bản Nghị định 30"
        className="sticky top-0 z-20 rounded-xl border border-[var(--qems-border)] bg-[var(--qems-bg-surface)]/95 backdrop-blur px-3 py-2 shadow-sm"
      >
        <ol className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {WIZARD_STEPS.map((item, idx) => {
            const isActive = item.id === step;
            const isCompleted = idx < currentIdx;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setStep(item.id)}
                  aria-current={isActive ? "step" : undefined}
                  className={`w-full px-3 py-2 rounded-lg border text-left text-xs font-semibold flex items-center gap-2 transition-colors ${
                    isActive
                      ? "border-[var(--qems-accent)] bg-[var(--qems-accent-soft)] text-[var(--qems-accent)]"
                      : isCompleted
                      ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] hover:opacity-90"
                      : "border-[var(--qems-border)] bg-[var(--qems-bg-subtle)] text-[var(--qems-text-muted)] hover:text-[var(--qems-text-primary)]"
                  }`}
                >
                  <span className="shrink-0 font-mono">
                    {isCompleted ? <Check className="w-3.5 h-3.5" /> : item.numberLabel}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Nội dung từng bước */}
      {step === "choose" && (
        <StepChoose
          evidence={evidence}
          selectedDocType={draft.docType}
          onSelectDocType={handleSelectDocType}
          onImportedDraft={handleImportedDraft}
        />
      )}

      {step === "compose" && (
        <StepCompose
          draft={draft}
          onChangeDraft={handleDraftChange}
          lastSavedAt={lastSavedAt}
          savingDraft={savingDraft}
          onManualSaveDraft={() => performSaveDraft({ showToast: true })}
          onNextReview={handleGoToReview}
        />
      )}

      {step === "review" && (
        <StepReview
          evidence={evidence}
          draft={draft}
          report={report}
          onReportChange={setReport}
          onDraftChange={handleDraftChange}
          onAutoFixedVersion={(ver) => {
            setResultVersion(ver);
            onCreated?.();
          }}
          onBackCompose={() => setStep("compose")}
          onNextResult={() => setStep("result")}
        />
      )}

      {step === "result" && (
        <StepResult
          evidence={evidence}
          draft={draft}
          report={report}
          resultVersion={resultVersion}
          onResultReady={(ver, rep) => {
            if (ver) setResultVersion(ver);
            if (rep) setReport(rep);
          }}
          onCreated={onCreated}
          onDownload={onDownload}
          onPreview={onPreview}
          onOpenEditor={onOpenEditor}
          onSubmitForApproval={onSubmitForApproval}
          onBackReview={() => setStep("review")}
        />
      )}
    </div>
  );
}
