import React, { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Trash2,
  Upload,
} from "lucide-react";
import { uploadExternalFile } from "../../api/evidenceService";
import { useAuthStore } from "../../store/useAuthStore";
import { useQemsStore } from "../../store/useQemsStore";

const MAX_BYTES = 50 * 1024 * 1024; // 50 MB

function formatSize(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function UploadExternal({ evidence, onUploaded }) {
  const currentRole = useAuthStore((s) => s.currentRole);
  const can = useAuthStore((s) => s.can);
  const addToast = useQemsStore((s) => s.addToast);

  const canUpload = can("upload");

  const [isDragging, setIsDragging] = useState(false);
  const [queue, setQueue] = useState([]);
  const [validationError, setValidationError] = useState("");
  const [duplicateWarning, setDuplicateWarning] = useState("");
  const [languageCode, setLanguageCode] = useState("vi");
  const [changeNote, setChangeNote] = useState("");
  const [uploading, setUploading] = useState(false);

  const validateAndEnqueue = (fileMeta) => {
    setValidationError("");
    setDuplicateWarning("");
    const name = fileMeta.name || "";
    const lower = name.toLowerCase();

    if (lower.endsWith(".docm")) {
      setValidationError(
        `Tệp "${name}" bị từ chối: không cho phép tập tin chứa macro (.docm).`
      );
      return;
    }
    if (!lower.endsWith(".docx") && !lower.endsWith(".pdf")) {
      setValidationError(
        `Định dạng "${name}" không hợp lệ. Chỉ chấp nhận tệp .docx hoặc .pdf.`
      );
      return;
    }
    if ((fileMeta.size || 0) > MAX_BYTES) {
      setValidationError(
        `Tệp "${name}" (${formatSize(fileMeta.size)}) vượt quá giới hạn tối đa 50 MB.`
      );
      return;
    }

    setQueue((prev) => [
      ...prev,
      {
        id: `q-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
        name,
        size: fileMeta.size || 245760,
        forcedSha256: fileMeta.forcedSha256 || null,
        progress: 0,
        status: "pending", // pending | uploading | done | error
      },
    ]);
  };

  const handleFilesSelected = (fileList) => {
    Array.from(fileList || []).forEach((file) => {
      validateAndEnqueue({ name: file.name, size: file.size });
    });
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (!canUpload) return;
    handleFilesSelected(e.dataTransfer.files);
  };

  const handleUploadAll = async (e) => {
    e.preventDefault();
    if (!canUpload || queue.length === 0) return;

    setUploading(true);
    setDuplicateWarning("");
    const pendingItems = queue.filter((item) => item.status !== "done");

    try {
      for (const item of pendingItems) {
        setQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, status: "uploading", progress: 45 } : q))
        );

        const res = await uploadExternalFile({
          evidenceId: evidence.id,
          fileName: item.name,
          fileSize: item.size,
          forcedSha256: item.forcedSha256,
          languageCode,
          changeNote,
          actorName: currentRole.userName,
        });

        setQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, status: "done", progress: 100 } : q))
        );

        if (res.duplicateOfVersionNo) {
          const warnMsg = `Tệp trùng với phiên bản v${res.duplicateOfVersionNo} (trùng mã băm SHA-256). Hệ thống vẫn lưu thành phiên bản mới v${res.version.versionNo}.`;
          setDuplicateWarning(warnMsg);
          addToast({
            type: "info",
            title: `Cảnh báo trùng với v${res.duplicateOfVersionNo}`,
            message: `Tệp vẫn được lưu thành phiên bản v${res.version.versionNo}.`,
          });
        } else {
          addToast({
            type: "success",
            title: "Tải lên thành công",
            message: `Đã lưu ${item.name} thành phiên bản v${res.version.versionNo} (${languageCode.toUpperCase()}).`,
          });
        }
      }
      setChangeNote("");
      onUploaded?.();
    } catch (err) {
      setValidationError(err?.message || "Lỗi tải lên tập tin.");
      addToast({
        type: "error",
        title: "Tải lên thất bại",
        message: err?.message || "Vui lòng thử lại.",
      });
    } finally {
      setUploading(false);
    }
  };

  const latestVer = evidence.versions?.[0] || null;

  return (
    <form onSubmit={handleUploadAll} className="space-y-4">
      {/* Vùng kéo-thả .docx/.pdf */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (canUpload) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
          isDragging
            ? "border-[#2563EB] bg-[#EAF1FF]/50"
            : "border-[#CBD5E1] bg-[#F5F7FA]/60"
        }`}
      >
        <div className="w-11 h-11 rounded-xl bg-[#EAF1FF] text-[#2563EB] flex items-center justify-center mx-auto mb-2.5">
          <Upload className="w-5 h-5" />
        </div>
        <p className="text-sm font-semibold text-[#1F2937]">
          Kéo-thả tập tin .docx hoặc .pdf vào đây (tối đa 50 MB)
        </p>
        <p className="text-xs text-[#6B7280] mt-1">
          Từ chối định dạng chứa macro (.docm) và tự động đối chiếu trùng SHA-256.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <label
            title={
              !canUpload
                ? `Vai trò "${currentRole.label}" không có quyền tải lên tập tin.`
                : "Chọn tệp .docx hoặc .pdf từ máy"
            }
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
              canUpload
                ? "text-white bg-[#2563EB] hover:bg-[#1D4ED8] cursor-pointer"
                : "bg-[#CBD5E1] text-[#64748B] cursor-not-allowed"
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Chọn tệp từ máy
            <input
              type="file"
              accept=".docx,.pdf,.docm"
              multiple
              disabled={!canUpload}
              className="hidden"
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = "";
              }}
            />
          </label>

          <button
            type="button"
            disabled={!canUpload}
            onClick={() =>
              validateAndEnqueue({
                name: `${evidence.code}_scan_co_dau.pdf`,
                size: 1458200,
              })
            }
            className="px-3 py-2 text-xs font-medium text-[#1F2937] bg-white border border-[#E5E9F0] rounded-lg hover:bg-[#F5F7FA] disabled:opacity-50"
          >
            + Tệp PDF mẫu
          </button>

          {latestVer && (
            <button
              type="button"
              disabled={!canUpload}
              onClick={() =>
                validateAndEnqueue({
                  name: `${evidence.code}_ban_sao_trung.pdf`,
                  size: latestVer.sizeBytes,
                  forcedSha256: latestVer.sha256,
                })
              }
              className="px-3 py-2 text-xs font-medium text-[#B45309] bg-[#FEF3C7] border border-[#FDE68A] rounded-lg hover:bg-[#FDE68A]/70 disabled:opacity-50"
            >
              + Tệp trùng SHA256 (v{latestVer.versionNo})
            </button>
          )}

          <button
            type="button"
            disabled={!canUpload}
            onClick={() =>
              validateAndEnqueue({
                name: "ho_so_qua_lon.pdf",
                size: 62 * 1024 * 1024,
              })
            }
            className="px-3 py-2 text-xs font-medium text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-lg hover:bg-[#FEE2E2] disabled:opacity-50"
          >
            + Thử tệp 62 MB
          </button>
        </div>
      </div>

      {/* Lỗi định dạng / dung lượng */}
      {validationError && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#991B1B]">
          <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Cảnh báo trùng SHA-256 */}
      {duplicateWarning && (
        <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#92400E]">
          <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
          <span>{duplicateWarning}</span>
        </div>
      )}

      {/* Danh sách file chờ + thanh tiến trình */}
      {queue.length > 0 && (
        <div className="rounded-xl border border-[#E5E9F0] divide-y divide-[#E5E9F0] bg-white">
          {queue.map((item) => (
            <div key={item.id} className="p-3 flex items-center gap-3 text-xs">
              <FileText className="w-4 h-4 text-[#2563EB] shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-medium text-[#1F2937] truncate">
                    {item.name}
                  </span>
                  <span className="text-[#6B7280] tabular-nums shrink-0">
                    {formatSize(item.size)}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full bg-[#E5E9F0] rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      item.status === "done" ? "bg-[#16A34A]" : "bg-[#2563EB]"
                    }`}
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
              </div>
              {item.status === "done" ? (
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
              ) : (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => setQueue((prev) => prev.filter((q) => q.id !== item.id))}
                  aria-label="Xóa khỏi hàng chờ"
                  className="p-1 text-[#6B7280] hover:text-[#DC2626]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Ngôn ngữ + Ghi chú + Nút Tải lên */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">
            Ngôn ngữ tập tin
          </label>
          <select
            value={languageCode}
            onChange={(e) => setLanguageCode(e.target.value)}
            className="w-full h-9 px-3 text-xs bg-white border border-[#E5E9F0] rounded-lg focus:outline-none focus:border-[#2563EB]"
          >
            <option value="vi">Tiếng Việt (mặc định)</option>
            <option value="en">Tiếng Anh (bản dịch)</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-[#374151] mb-1">
            Ghi chú phiên bản
          </label>
          <input
            type="text"
            value={changeNote}
            onChange={(e) => setChangeNote(e.target.value)}
            placeholder="Ví dụ: Bản scan PDF có chữ ký và dấu đỏ của Hiệu trưởng..."
            className="w-full h-9 px-3 text-xs border border-[#E5E9F0] rounded-lg focus:outline-none focus:border-[#2563EB]"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={
            !canUpload ||
            uploading ||
            queue.filter((q) => q.status !== "done").length === 0
          }
          title={
            !canUpload
              ? `Vai trò "${currentRole.label}" không có quyền tải lên tập tin ngoài.`
              : "Tải tập tin trong hàng chờ lên hệ thống"
          }
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] disabled:bg-[#CBD5E1] disabled:text-[#64748B] disabled:cursor-not-allowed transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          {uploading ? "Đang tải lên..." : "Tải lên"}
        </button>
      </div>
    </form>
  );
}
