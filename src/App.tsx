import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./layouts/AppShell";
import PheDuyetLogPage from "./pages/PheDuyetLogPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import SoanThaoDichPage from "./pages/SoanThaoDichPage";

export default function App() {
  return (
    <BrowserRouter>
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
          <Route path="/phan-quyen" element={<PlaceholderPage title="Phân quyền" />} />
          <Route path="*" element={<Navigate to="/soan-thao-dich" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
