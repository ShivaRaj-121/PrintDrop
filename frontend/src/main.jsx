import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Customer from "./pages/Customer.jsx";
import { Login, Register } from "./pages/Auth.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Terms from "./pages/Terms.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <Routes>
      <Route path="/s/:slug" element={<Customer />} />
      <Route path="/shop/login" element={<Login />} />
      <Route path="/shop/register" element={<Register />} />
      <Route path="/shop" element={<Dashboard />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="*" element={<Navigate to="/shop" replace />} />
    </Routes>
  </BrowserRouter>
);
