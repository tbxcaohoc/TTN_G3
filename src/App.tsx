import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./layouts/AppShell";
import ForbiddenPage from "./pages/ForbiddenPage";
import Nd30RulesPage from "./pages/Nd30RulesPage";
import NotFoundPage from "./pages/NotFoundPage";
import PheDuyetLogPage from "./pages/PheDuyetLogPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import SoanThaoDichPage from "./pages/SoanThaoDichPage";
import { useAuthStore } from "./store/useAuthStore";

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const currentRole = useAuthStore((s) => s.currentRole);
  if (currentRole?.id !== "admin") {
    return <ForbiddenPage requiredPermission="Quản trị phân quyền (Admin)" />;
  }
  return <>{children}</>;
}

export default function App() {
  const routerBasename = (import.meta.env.BASE_URL || "/").replace(/\/+$/, "") || "/";

  return (
    <BrowserRouter basename={routerBasename}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/soan-thao-dich" replace />} />
          <Route path="/tong-quan" element={<PlaceholderPage title="Tổng quan" />} />
          <Route path="/danh-muc" element={<PlaceholderPage title="Danh mục minh chứng" />} />
          <Route path="/phan-cong" element={<PlaceholderPage title="Phân công" />} />
          <Route path="/phe-duyet-log" element={<PheDuyetLogPage />} />
          <Route path="/soan-thao-dich" element={<SoanThaoDichPage />} />
          <Route path="/ma-tran-doi-sanh" element={<PlaceholderPage title="Ma trận đối sánh" />} />
          <Route path="/kho-vat-ly" element={<PlaceholderPage title="Kho vật lý" />} />
          <Route path="/nganh-bo-chuan" element={<PlaceholderPage title="Ngành & Bộ chuẩn" />} />
          <Route
            path="/quy-tac-the-thuc"
            element={
              <RequireAdmin>
                <Nd30RulesPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/phan-quyen"
            element={
              <RequireAdmin>
                <PlaceholderPage title="Phân quyền" />
              </RequireAdmin>
            }
          />
          <Route path="/khong-du-quyen" element={<ForbiddenPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
