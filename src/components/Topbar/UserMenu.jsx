import React from "react";
import { LogOut, UserCircle2 } from "lucide-react";
import { useAuthStore } from "../../store/useAuthStore";
import { useQemsStore } from "../../store/useQemsStore";

export default function UserMenu() {
  const roles = useAuthStore((s) => s.roles);
  const currentRole = useAuthStore((s) => s.currentRole);
  const setRole = useAuthStore((s) => s.setRole);
  const logout = useAuthStore((s) => s.logout);

  const addToast = useQemsStore((s) => s.addToast);
  const openConfirm = useQemsStore((s) => s.openConfirm);

  const handleRoleChange = (e) => {
    const nextId = e.target.value;
    setRole(nextId);
    const matched = roles.find((r) => r.id === nextId);
    if (matched) {
      addToast({
        type: "info",
        title: "Đã chuyển vai trò làm việc",
        message: `${matched.label} — ${matched.userName}`,
      });
    }
  };

  const handleLogoutClick = () => {
    openConfirm({
      title: "Đăng xuất khỏi hệ thống QEMS?",
      description:
        "Phiên làm việc hiện tại sẽ kết thúc. Các phiên biên tập chưa lưu sẽ không được giữ lại.",
      confirmLabel: "Đăng xuất",
      tone: "danger",
      onConfirm: () => {
        logout();
        addToast({
          type: "info",
          title: "Đã đăng xuất",
          message: "Bạn có thể đăng nhập lại bất cứ lúc nào để tiếp tục.",
        });
      },
    });
  };

  return (
    <div className="flex items-center gap-2 shrink-0">
      <div className="relative flex items-center">
        <UserCircle2 className="w-4 h-4 text-[#2563EB] absolute left-2.5 pointer-events-none" />
        <select
          aria-label="Chọn vai trò người dùng"
          title={`Người dùng: ${currentRole.userName}`}
          value={currentRole.id}
          onChange={handleRoleChange}
          className="h-8 pl-8 pr-3 rounded-lg bg-[#EAF1FF] text-[#2563EB] text-xs font-semibold border border-[#BFDBFE] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 cursor-pointer"
        >
          {roles.map((role) => (
            <option key={role.id} value={role.id} className="text-[#1F2937] bg-white">
              {role.label}
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        onClick={handleLogoutClick}
        className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg border border-[#E5E9F0] bg-white text-xs font-medium text-[#1F2937] hover:bg-[#F5F7FA] hover:border-[#CBD5E1] transition-colors"
      >
        <LogOut className="w-3.5 h-3.5 text-[#6B7280]" />
        <span className="hidden sm:inline">Đăng xuất</span>
      </button>
    </div>
  );
}
