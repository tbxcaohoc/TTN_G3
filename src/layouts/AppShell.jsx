import React, { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { LogIn } from "lucide-react";
import ConfirmModal from "../components/common/ConfirmModal";
import ToastContainer from "../components/common/ToastContainer";
import EvidenceTree from "../components/EvidenceTree/EvidenceTree";
import FunctionMenu, { MENU_ITEMS } from "../components/Sidebar/FunctionMenu";
import ContextBreadcrumb from "../components/Topbar/ContextBreadcrumb";
import UserMenu from "../components/Topbar/UserMenu";
import { CONTEXT_DATA } from "../mock/context";
import { useAuthStore } from "../store/useAuthStore";
import { useContextStore } from "../store/useContextStore";
import { useQemsStore } from "../store/useQemsStore";

const STORAGE_LEFT_KEY = "qems_left_sidebar_collapsed";
const STORAGE_RIGHT_KEY = "qems_right_sidebar_collapsed";

function readBoolStorage(key, fallback = false) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === "true";
  } catch {
    return fallback;
  }
}

export default function AppShell() {
  const location = useLocation();
  const searchInputRef = useRef(null);

  const [leftCollapsed, setLeftCollapsed] = useState(() =>
    readBoolStorage(STORAGE_LEFT_KEY, false)
  );
  const [rightCollapsed, setRightCollapsed] = useState(() =>
    readBoolStorage(STORAGE_RIGHT_KEY, false)
  );

  const standardSetId = useContextStore((s) => s.standardSetId);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const loginAsDefault = useAuthStore((s) => s.loginAsDefault);
  const confirmDialog = useQemsStore((s) => s.confirmDialog);
  const closeConfirm = useQemsStore((s) => s.closeConfirm);

  const toggleLeft = () => {
    setLeftCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_LEFT_KEY, String(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const toggleRight = () => {
    setRightCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_RIGHT_KEY, String(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const activeMenu =
    MENU_ITEMS.find((m) => m.to === location.pathname) ||
    MENU_ITEMS.find((m) => m.to === "/soan-thao-dich");

  const activeStandardSet =
    CONTEXT_DATA.standardSets.find((s) => s.id === standardSetId) ||
    CONTEXT_DATA.standardSets[0];

  // Phím tắt toàn cục: "/" focus ô tìm nhanh, "Esc" đóng modal/drawer
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = e.target?.tagName?.toUpperCase();
      const isEditingField =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        e.target?.isContentEditable;

      if (e.key === "/" && !isEditingField && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (leftCollapsed) {
          toggleLeft();
          window.setTimeout(() => searchInputRef.current?.focus(), 60);
        } else {
          searchInputRef.current?.focus();
        }
      } else if (e.key === "Escape") {
        if (confirmDialog) {
          closeConfirm();
        } else {
          window.dispatchEvent(new CustomEvent("qems:escape"));
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [leftCollapsed, confirmDialog, closeConfirm]);

  if (!isAuthenticated) {
    return (
      <div className="h-screen w-screen bg-[#F5F7FA] flex items-center justify-center p-4 text-[#1F2937]">
        <div className="w-full max-w-sm bg-white rounded-[12px] border border-[#E5E9F0] shadow-sm p-6 text-center space-y-4">
          <div className="w-11 h-11 rounded-xl bg-[#2563EB] text-white font-bold text-lg flex items-center justify-center mx-auto">
            Q
          </div>
          <div>
            <h1 className="text-base font-bold text-[#1F2937]">Đã đăng xuất khỏi QEMS</h1>
            <p className="text-xs text-[#6B7280] mt-1">
              Nhấn nút bên dưới để tiếp tục phiên làm việc quản lý minh chứng kiểm định.
            </p>
          </div>
          <button
            type="button"
            onClick={loginAsDefault}
            className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors"
          >
            <LogIn className="w-4 h-4" />
            Đăng nhập lại (Admin)
          </button>
        </div>
        <ToastContainer />
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#F5F7FA] text-[#1F2937]">
      {/* TOPBAR 56px */}
      <header className="h-14 shrink-0 bg-white border-b border-[#E5E9F0] px-4 flex items-center justify-between gap-3 z-20">
        <div className="flex items-center gap-4 min-w-0">
          <Link
            to="/soan-thao-dich"
            className="flex items-center gap-2 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] rounded-lg"
          >
            <span className="w-8 h-8 rounded-lg bg-[#2563EB] text-white font-bold text-base flex items-center justify-center select-none">
              Q
            </span>
            <span className="text-[17px] font-bold tracking-tight text-[#1F2937]">
              QEMS
            </span>
          </Link>

          <div className="h-5 w-px bg-[#E5E9F0] hidden md:block shrink-0" />

          <ContextBreadcrumb />
        </div>

        <UserMenu />
      </header>

      {/* THÂN 3 CỘT */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* CỘT TRÁI — Cây minh chứng */}
        <EvidenceTree
          searchInputRef={searchInputRef}
          collapsed={leftCollapsed}
          onToggle={toggleLeft}
        />

        {/* CỘT GIỮA — Vùng làm việc chính */}
        <main className="flex-1 min-w-0 overflow-y-auto qems-scroll p-4 md:p-5">
          <div className="bg-white rounded-[12px] border border-[#E5E9F0] shadow-[0_1px_3px_rgba(15,23,42,0.05)] min-h-full flex flex-col">
            <div className="px-5 py-3.5 border-b border-[#E5E9F0] flex items-center justify-between gap-3 flex-wrap">
              <h1 className="text-base font-bold text-[#1F2937] tracking-tight">
                {activeMenu?.label || "Soạn thảo & Dịch"}
              </h1>
              <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-[#EAF1FF] text-[#2563EB] border border-[#BFDBFE]">
                {activeStandardSet?.badgeLabel || "Bộ GD&ĐT (TT 04/2025) -- AUN-QA v4.0"}
              </span>
            </div>

            <div className="flex-1 p-5 flex flex-col min-h-0">
              <Outlet />
            </div>
          </div>
        </main>

        {/* CỘT PHẢI — Menu Chức năng */}
        <FunctionMenu collapsed={rightCollapsed} onToggle={toggleRight} />
      </div>

      <ToastContainer />
      <ConfirmModal />
    </div>
  );
}
