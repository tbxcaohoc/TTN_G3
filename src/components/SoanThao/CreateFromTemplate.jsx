import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileCode2,
  Loader2,
  X,
} from "lucide-react";
import {
  applyInstitutionProfileToForm,
  fetchTemplates,
  generateFromTemplate,
  isRequestCanceled,
} from "../../api/evidenceService";
import { CONTEXT_DATA } from "../../mock/context";
import { useAuthStore } from "../../store/useAuthStore";
import { useContextStore } from "../../store/useContextStore";
import { useQemsStore } from "../../store/useQemsStore";
import { SkeletonRows } from "../common/ListStates";
import InstitutionProfileDrawer from "./InstitutionProfileDrawer";

function formatDate(iso) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", { dateStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function CreateFromTemplate({
  evidence,
  onCreated,
  onDownload,
  onOpenEditor,
}) {
  const programId = useContextStore((s) => s.programId);
  const currentRole = useAuthStore((s) => s.currentRole);
  const can = useAuthStore((s) => s.can);
  const addToast = useQemsStore((s) => s.addToast);

  const canGenerate = can("generate");
  const programName = useMemo(
    () => CONTEXT_DATA.programs.find((p) => p.id === programId)?.name || "CNTT Ứng dụng",
    [programId]
  );

  const [templates, setTemplates] = useState([]);
  const [loadingTpl, setLoadingTpl] = useState(true);
  const [selectedTplId, setSelectedTplId] = useState("tpl-01");
  const [previewTpl, setPreviewTpl] = useState(null);
  const [handbookOpen, setHandbookOpen] = useState(false);

  const [form, setForm] = useState({
    docType: "QD",
    evidenceCode: evidence.code,
    title: evidence.title,
    programName,
    criterionCode: evidence.criterionCode,
    issuedDate: "2026-12-17",
    assigneeName: evidence.assigneeName,
    decisionNo: "",
    signerName: "",
    coQuanChuQuan: "",
    coQuanBanHanh: "",
    diaDanh: "",
    diaChiCoQuan: "",
    chucVuKy: "",
    quyenHanKy: "",
    noiNhan: "",
  });

  const [simulatePdfError, setSimulatePdfError] = useState(false);
  const [stage, setStage] = useState(""); // "" | "DOCX" | "PDF"
  const [genError, setGenError] = useState("");
  const [resultVersion, setResultVersion] = useState(null);

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      evidenceCode: evidence.code,
      title: evidence.title,
      programName,
      criterionCode: evidence.criterionCode,
      assigneeName: evidence.assigneeName,
    }));
    setResultVersion(null);
    setGenError("");
  }, [evidence.id, evidence.code, evidence.title, evidence.criterionCode, evidence.assigneeName, programName]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingTpl(true);
    fetchTemplates({ signal: controller.signal })
      .then((list) => {
        if (controller.signal.aborted) return;
        setTemplates(list);
        if (list[0]) setSelectedTplId(list[0].id);
      })
      .catch((err) => {
        if (isRequestCanceled(err)) return;
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingTpl(false);
      });
    return () => {
      controller.abort();
    };
  }, []);

  const selectedTemplate =
    templates.find((t) => t.id === selectedTplId) || templates[0] || null;

  const renderedPreview = useMemo(() => {
    if (!selectedTemplate?.templateBody) return "";
    const baseText = selectedTemplate.templateBody
      .replaceAll("{{ decision_no }}", form.decisionNo || "...")
      .replaceAll("{{ evidence_code }}", form.evidenceCode || "...")
      .replaceAll("{{ title }}", form.title || "...")
      .replaceAll("{{ program_name }}", form.programName || "...")
      .replaceAll("{{ criterion_code }}", form.criterionCode || "...")
      .replaceAll("{{ issued_date }}", form.issuedDate || "...")
      .replaceAll("{{ assignee_name }}", form.assigneeName || "...")
      .replaceAll("{{ signer_name }}", form.signerName || "...");
    const headerExtras = [
      form.coQuanChuQuan ? `Cơ quan chủ quản: ${form.coQuanChuQuan}` : "",
      form.coQuanBanHanh ? `Cơ quan ban hành: ${form.coQuanBanHanh}` : "",
      form.diaDanh ? `Địa danh: ${form.diaDanh}` : "",
      form.noiNhan ? `Nơi nhận:\n${form.noiNhan}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    return headerExtras ? `${headerExtras}\n\n${baseText}` : baseText;
  }, [selectedTemplate, form]);

  const handleApplyProfile = ({ profile, selectedSigner, nextNumber, docType }) => {
    setForm((prev) => {
      const { nextForm, appliedFields } = applyInstitutionProfileToForm(
        { ...prev, docType: docType || prev.docType },
        profile,
        {
          docType: docType || prev.docType,
          signer: selectedSigner,
          nextNumber,
        }
      );
      addToast({
        type: "info",
        title: "Áp dụng Sổ tay cơ quan",
        message:
          appliedFields.length > 0
            ? `Đã điền vào trường trống: ${appliedFields.join(", ")}.`
            : "Các trường đều đã có dữ liệu — không ghi đè giá trị đã nhập.",
      });
      return nextForm;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canGenerate || !selectedTemplate) return;
    setGenError("");
    setResultVersion(null);
    setStage("DOCX");
    try {
      const { version } = await generateFromTemplate({
        evidenceId: evidence.id,
        requirementId: evidence.requirementId || evidence.requirement?.id || evidence.id,
        templateId: selectedTemplate.id,
        context: form,
        actorName: currentRole.userName,
        simulatePdfError,
        onStage: (s) => setStage(s),
      });
      setResultVersion(version);
      addToast({
        type: "success",
        title: "Tạo Word + PDF thành công",
        message: `Đã sinh phiên bản v${version.versionNo} (${version.fileName}).`,
      });
      onCreated?.();
    } catch (err) {
      const msg = err?.message || "Lỗi chuyển đổi PDF — không tạo phiên bản mới.";
      setGenError(msg);
      addToast({
        type: "error",
        title: "Sinh tài liệu thất bại",
        message: msg,
      });
    } finally {
      setStage("");
    }
  };

  if (loadingTpl) return <SkeletonRows rows={4} />;

  return (
    <div className="space-y-5">
      {/* Bước 1: Chọn biểu mẫu APPROVED */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-[var(--qems-text-primary)] uppercase tracking-wider">
            Bước 1 · Chọn biểu mẫu đã duyệt (APPROVED)
          </h3>
          <span className="text-xs text-[var(--qems-text-muted)]">{templates.length} biểu mẫu khả dụng</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {templates.map((tpl) => {
            const active = tpl.id === selectedTplId;
            return (
              <div
                key={tpl.id}
                onClick={() => setSelectedTplId(tpl.id)}
                className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  active
                    ? "border-[var(--qems-accent)] bg-[var(--qems-accent-soft)] ring-1 ring-[var(--qems-accent)]/20"
                    : "border-[var(--qems-border)] bg-[var(--qems-bg-surface)] hover:border-[var(--qems-border-strong)]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[var(--qems-accent)]">
                        {tpl.code}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]">
                        {tpl.status}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[var(--qems-text-primary)] mt-1 leading-snug">
                      {tpl.name}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewTpl(tpl);
                    }}
                    className="shrink-0 inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[var(--qems-text-primary)] bg-[var(--qems-bg-surface)] border border-[var(--qems-border)] rounded-md hover:bg-[var(--qems-bg-hover)]"
                  >
                    <Eye className="w-3 h-3" />
                    Xem mẫu
                  </button>
                </div>
                <p className="text-[11px] text-[var(--qems-text-muted)] mt-2 tabular-nums">
                  Cập nhật: {formatDate(tpl.updatedAt)} · Yêu cầu: {tpl.requirementCode}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bước 2: Form điền ngữ cảnh + Xem trước thay thế placeholder */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-[var(--qems-text-primary)] uppercase tracking-wider">
            Bước 2 · Điền ngữ cảnh &amp; xem trước placeholder
          </h3>
          <button
            type="button"
            onClick={() => setHandbookOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--qems-accent)] bg-[var(--qems-accent-soft)] border border-[var(--qems-accent)]/25 rounded-lg hover:opacity-90 transition-opacity"
          >
            <Building2 className="w-3.5 h-3.5" />
            Sổ tay cơ quan
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--qems-text-secondary)] mb-1">
                Tiêu đề minh chứng <span className="font-mono text-[var(--qems-text-muted)]">{"{{ title }}"}</span>
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                className="w-full h-9 px-3 text-xs bg-[var(--qems-bg-surface)] text-[var(--qems-text-primary)] border border-[var(--qems-border)] rounded-lg focus:outline-none focus:border-[var(--qems-accent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--qems-text-secondary)] mb-1">
                Mã MC <span className="font-mono text-[var(--qems-text-muted)]">{"{{ evidence_code }}"}</span>
              </label>
              <input
                type="text"
                required
                value={form.evidenceCode}
                onChange={(e) => setForm((p) => ({ ...p, evidenceCode: e.target.value }))}
                className="w-full h-9 px-3 font-mono text-xs bg-[var(--qems-bg-surface)] text-[var(--qems-text-primary)] border border-[var(--qems-border)] rounded-lg focus:outline-none focus:border-[var(--qems-accent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--qems-text-secondary)] mb-1">
                Ngày ban hành <span className="font-mono text-[var(--qems-text-muted)]">{"{{ issued_date }}"}</span>
              </label>
              <input
                type="date"
                required
                value={form.issuedDate}
                onChange={(e) => setForm((p) => ({ ...p, issuedDate: e.target.value }))}
                className="w-full h-9 px-3 text-xs bg-[var(--qems-bg-surface)] text-[var(--qems-text-primary)] border border-[var(--qems-border)] rounded-lg focus:outline-none focus:border-[var(--qems-accent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--qems-text-secondary)] mb-1">
                Người phụ trách <span className="font-mono text-[var(--qems-text-muted)]">{"{{ assignee_name }}"}</span>
              </label>
              <input
                type="text"
                required
                value={form.assigneeName}
                onChange={(e) => setForm((p) => ({ ...p, assigneeName: e.target.value }))}
                className="w-full h-9 px-3 text-xs bg-[var(--qems-bg-surface)] text-[var(--qems-text-primary)] border border-[var(--qems-border)] rounded-lg focus:outline-none focus:border-[var(--qems-accent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--qems-text-secondary)] mb-1">
                Chương trình <span className="font-mono text-[var(--qems-text-muted)]">{"{{ program_name }}"}</span>
              </label>
              <input
                type="text"
                required
                value={form.programName}
                onChange={(e) => setForm((p) => ({ ...p, programName: e.target.value }))}
                className="w-full h-9 px-3 text-xs bg-[var(--qems-bg-surface)] text-[var(--qems-text-primary)] border border-[var(--qems-border)] rounded-lg focus:outline-none focus:border-[var(--qems-accent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--qems-text-secondary)] mb-1">
                Số văn bản <span className="font-mono text-[var(--qems-text-muted)]">{"{{ decision_no }}"}</span>
              </label>
              <input
                type="text"
                value={form.decisionNo}
                onChange={(e) => setForm((p) => ({ ...p, decisionNo: e.target.value }))}
                className="w-full h-9 px-3 text-xs bg-[var(--qems-bg-surface)] text-[var(--qems-text-primary)] border border-[var(--qems-border)] rounded-lg focus:outline-none focus:border-[var(--qems-accent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--qems-text-secondary)] mb-1">
                Người ký <span className="font-mono text-[var(--qems-text-muted)]">{"{{ signer_name }}"}</span>
              </label>
              <input
                type="text"
                value={form.signerName}
                onChange={(e) => setForm((p) => ({ ...p, signerName: e.target.value }))}
                placeholder="Chọn từ Sổ tay cơ quan hoặc nhập tay"
                className="w-full h-9 px-3 text-xs bg-[var(--qems-bg-surface)] text-[var(--qems-text-primary)] border border-[var(--qems-border)] rounded-lg focus:outline-none focus:border-[var(--qems-accent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--qems-text-secondary)] mb-1">
                Cơ quan ban hành
              </label>
              <input
                type="text"
                value={form.coQuanBanHanh}
                onChange={(e) => setForm((p) => ({ ...p, coQuanBanHanh: e.target.value }))}
                placeholder="Tự điền từ Sổ tay cơ quan"
                className="w-full h-9 px-3 text-xs bg-[var(--qems-bg-surface)] text-[var(--qems-text-primary)] border border-[var(--qems-border)] rounded-lg focus:outline-none focus:border-[var(--qems-accent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--qems-text-secondary)] mb-1">
                Địa danh
              </label>
              <input
                type="text"
                value={form.diaDanh}
                onChange={(e) => setForm((p) => ({ ...p, diaDanh: e.target.value }))}
                placeholder="Ví dụ: TP. Hồ Chí Minh"
                className="w-full h-9 px-3 text-xs bg-[var(--qems-bg-surface)] text-[var(--qems-text-primary)] border border-[var(--qems-border)] rounded-lg focus:outline-none focus:border-[var(--qems-accent)]"
              />
            </div>
          </div>

          {/* Xem trước nhanh placeholder đã thay giá trị */}
          <div className="lg:col-span-5 rounded-xl border border-[var(--qems-border)] bg-[var(--qems-bg-subtle)] flex flex-col overflow-hidden">
            <div className="px-3 py-2 bg-[var(--qems-bg-surface)] border-b border-[var(--qems-border)] text-[11px] font-semibold text-[var(--qems-text-secondary)]">
              Xem trước nội dung sau khi thay placeholder
            </div>
            <pre className="p-3.5 text-xs leading-relaxed text-[var(--qems-text-primary)] whitespace-pre-wrap font-sans flex-1 overflow-y-auto max-h-60 qems-scroll">
              {renderedPreview}
            </pre>
          </div>
        </div>

        {/* Bước 3: Tiến trình & Nút tạo Word + PDF */}
        <div className="pt-2 border-t border-[var(--qems-border)] flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-[var(--qems-text-muted)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={simulatePdfError}
              onChange={(e) => setSimulatePdfError(e.target.checked)}
              className="rounded border-[#CBD5E1] text-[#2563EB]"
            />
            Giả lập lỗi chuyển PDF (không tạo phiên bản)
          </label>

          <button
            type="submit"
            disabled={!canGenerate || Boolean(stage)}
            title={
              !canGenerate
                ? `Vai trò "${currentRole.label}" không có quyền tạo minh chứng từ mẫu.`
                : "Render tệp DOCX và chuyển PDF bằng LibreOffice"
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] disabled:bg-[#CBD5E1] disabled:text-[#64748B] disabled:cursor-not-allowed transition-colors"
          >
            {stage ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileCode2 className="w-4 h-4" />
            )}
            {stage === "DOCX"
              ? "Đang tạo DOCX..."
              : stage === "PDF"
              ? "Đang chuyển PDF..."
              : "Tạo Word + PDF"}
          </button>
        </div>

        {/* Thanh tiến trình 2 bước */}
        {stage && (
          <div className="rounded-lg border border-[#BFDBFE] bg-[#EAF1FF]/60 p-3 flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB]">
              {stage === "DOCX" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
              )}
              1. Đang tạo DOCX (docxtpl)
            </span>
            <span className="text-[#9CA3AF]">→</span>
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                stage === "PDF" ? "text-[#2563EB]" : "text-[#9CA3AF]"
              }`}
            >
              {stage === "PDF" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              2. Đang chuyển PDF (LibreOffice)
            </span>
          </div>
        )}

        {/* Thông báo lỗi chuyển PDF */}
        {genError && (
          <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 flex items-start gap-2.5 text-xs text-[#991B1B]">
            <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Không thể hoàn tất sinh tài liệu</p>
              <p className="mt-0.5">{genError}</p>
            </div>
          </div>
        )}

        {/* Thẻ kết quả */}
        {resultVersion && (
          <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#15803D]">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div>
                <p className="font-semibold">
                  Đã tạo thành công phiên bản{" "}
                  <span className="font-mono">v{resultVersion.versionNo}</span>
                </p>
                <p className="text-[11px] text-[#166534] font-mono">
                  {resultVersion.fileName} · SHA-256: {resultVersion.sha256.slice(0, 14)}…
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => onDownload?.(resultVersion, "docx")}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#1F2937] bg-white border border-[#E5E9F0] rounded-lg hover:bg-[#F5F7FA]"
              >
                <Download className="w-3.5 h-3.5" />
                Tải Word
              </button>
              <button
                type="button"
                onClick={() => onDownload?.(resultVersion, "pdf")}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#1F2937] bg-white border border-[#E5E9F0] rounded-lg hover:bg-[#F5F7FA]"
              >
                <Download className="w-3.5 h-3.5" />
                Tải PDF
              </button>
              <button
                type="button"
                onClick={() => onOpenEditor?.(resultVersion)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8]"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Mở để biên tập
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Modal xem biểu mẫu gốc */}
      {previewTpl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setPreviewTpl(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-[var(--qems-bg-surface)] rounded-[12px] border border-[var(--qems-border)] shadow-xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-[var(--qems-border)] flex items-center justify-between">
              <div>
                <p className="text-xs font-mono font-bold text-[var(--qems-accent)]">{previewTpl.code}</p>
                <p className="text-sm font-semibold text-[var(--qems-text-primary)]">{previewTpl.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTpl(null)}
                className="p-1 text-[var(--qems-text-muted)] hover:text-[var(--qems-text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="p-4 text-xs leading-relaxed text-[var(--qems-text-secondary)] whitespace-pre-wrap font-mono bg-[var(--qems-bg-subtle)]">
              {previewTpl.templateBody}
            </pre>
          </div>
        </div>
      )}

      <InstitutionProfileDrawer
        open={handbookOpen}
        onClose={() => setHandbookOpen(false)}
        programId={programId}
        docType={form.docType}
        issuedYear={
          form.issuedDate ? Number(form.issuedDate.slice(0, 4)) || undefined : undefined
        }
        onApply={handleApplyProfile}
      />
    </div>
  );
}
