import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Register from "./pages/Register";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ItemRegistration from "./pages/ItemRegistration";
import Order from "./pages/Order";
import OrderDelivery from "./pages/OrderDelivery";
import Users from "./pages/Users";
import MainLayout from "./layouts/MainLayout";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Protected Routes (Wrapped in MainLayout) */}
        <Route element={<MainLayout />}>
          <Route path="/Dashboard" element={<Dashboard />} />
          <Route path="/ItemRegistration" element={<ItemRegistration />} />
          <Route path="/Order" element={<Order />} />
          <Route path="/OrderDelivery" element={<OrderDelivery />} />
          <Route path="/Users" element={<Users />} />
        </Route>

        {/* Catch all - Redirect to Login */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
