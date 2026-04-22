// src/pages/Dashboard.jsx
import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  ClipboardList,
  Truck,
  LayoutDashboard,
  Shirt,
  X,
  ChevronDown,
  Printer
} from "lucide-react";
import BillPrint from "../components/BillPrint";

const API_URL = "http://localhost:8080/api";

const SERVICE_COLUMN_MAP = {
  WashAndDry: "Wash & Dry",
  After5Days: "Dry Clean (5 Days)",
  After3Days: "Dry Clean (3 Days)",
  AfterOneDay: "Dry Clean (1 Day)",
  DryExpress: "Dry Clean (Express)",
  Ironing: "Ironing",
  PressingExpress: "Pressing (Express)",
  PressingNormal: "Pressing (Normal)",
};

const formatDateToYYYYMMDD = (date) => {
  if (!date) return "";
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function Dashboard() {
  /* Refactored Dashboard with Edit Fix and Better UX */
  const navigate = useNavigate();
  const location = useLocation();
  const userRole = localStorage.getItem("userRole") || "worker";

  // Dashboard Stats
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    pendingOrders: 0,
    deliveredOrders: 0,
    revenueToday: "0.00",
    pendingPayments: "0.00",
    chartData: { labels: [], data: [] },
  });

  // Add/Edit Order Form States
  const [showModal, setShowModal] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState(null); // Track Edit Mode
  const [form, setForm] = useState({ customerName: "", teleNo: "", address: "" });
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [dueDate, setDueDate] = useState("");
  const [billData, setBillData] = useState(null);
  const billRef = useRef();

  // Item Selection States
  const [type, setType] = useState(""); // Gents/Ladies/Common
  const [availableItems, setAvailableItems] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItems, setSelectedItems] = useState([]);
  const [advance, setAdvance] = useState(0);

  // Item Config Modal State
  const [configItem, setConfigItem] = useState(null); // Item being configured
  const [configValues, setConfigValues] = useState({
    service: "",
    color: "",
    quantity: 1,
    weight: "",
    price: 0
  });

  const handleInput = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // Handle New Order Navigation
  useEffect(() => {
    if (location.state?.openNewOrder) {
      resetForm();
      setShowModal(true);
      // Default: 3 days from now
      const d = new Date();
      d.setDate(d.getDate() + 3);
      setDueDate(d.toISOString().split("T")[0]);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state?.openNewOrder]);

  // Handle Edit Order Navigation
  useEffect(() => {
    if (location.state?.editOrder) {
      if (userRole === 'worker') {
        navigate(location.pathname, { replace: true, state: {} });
        return;
      }
      const order = location.state.editOrder;
      setEditingOrderId(order.BillNo || order.bill_no); // Set ID for Update
      setForm({
        customerName: order.CustomerName || order.customerName || order.Name || "",
        teleNo: order.Telephone || order.telephone || "",
        address: order.Address || order.address || "",
      });
      setSelectedDate(new Date(order.Date || order.date));
      setDueDate(order.DeliveryTime || order.deliveryTime || "");

      const items = (order.Items || order.items || []).map((item) => ({
        name: item.item || item.name || item.Items || "Unknown",
        quantity: item.quantity,
        service: Object.keys(SERVICE_COLUMN_MAP).find(
          (key) => SERVICE_COLUMN_MAP[key] === item.service
        ) || item.service,
        serviceName: item.service,
        pricePerUnit: item.quantity ? ((item.price || item.InitialWeightPrice || 0) / item.quantity) : 0,
        color: item.color || "None",
      }));
      setSelectedItems(items);
      setAdvance(order.Advance || 0);
      if (items.length > 0 && (order.Items?.[0]?.type || order.items?.[0]?.type)) {
        setType(order.Items?.[0]?.type || order.items?.[0]?.type);
      }
      setShowModal(true);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state?.editOrder]);

  // Fetch items
  useEffect(() => {
    if (!type) {
      setAvailableItems([]);
      return;
    }
    const fetchItems = async () => {
      try {
        const res = await axios.get(`${API_URL}/items/${type.toLowerCase()}`, { withCredentials: true });
        setAvailableItems(res.data);
      } catch (err) {
        console.error("Error fetching items:", err);
      }
    };
    fetchItems();
  }, [type]);

  // Fetch Dashboard Data
  const fetchDashboardData = async () => {
    try {
      const res = await axios.get(`${API_URL}/orders`, { withCredentials: true });
      const orders = res.data;
      const today = new Date().toISOString().split("T")[0];

      const pending = orders.filter((o) => {
        const s = (o.Status || o.status || "").toLowerCase();
        return !o.is_delivered && !o.isDelivered && s !== 'delivered';
      });
      const delivered = orders.filter((o) => {
        const s = (o.Status || o.status || "").toLowerCase();
        return o.is_delivered || o.isDelivered || s === 'delivered';
      });

      let revenueToday = 0;
      const revenueByDate = {};

      delivered.forEach((order) => {
        const deliveredDate = order.actualDeliveryDate || order.actual_delivery_date || order.Date || order.date;
        const currentPayment = parseFloat(order.customerPayment || order.customer_payment || 0);
        const currentBalance = parseFloat(order.Balance || order.balance || 0);

        if ((currentPayment > 0 || currentBalance === 0) && deliveredDate === today) {
          revenueToday += currentPayment;
        }
        if (deliveredDate) {
          revenueByDate[deliveredDate] =
            (revenueByDate[deliveredDate] || 0) + currentPayment;
        }
      });

      const sortedDates = Object.keys(revenueByDate).sort();
      setStats({
        pendingOrders: pending.length,
        deliveredOrders: delivered.length,
        revenueToday: revenueToday.toFixed(2),
        pendingPayments: pending.reduce((sum, o) => sum + (parseFloat(o.Balance || o.balance || 0)), 0).toFixed(2),
        chartData: { labels: sortedDates.map((d) => new Date(d).toLocaleDateString()), data: sortedDates.map((d) => revenueByDate[d]) },
      });
    } catch (err) {
      // Ignored
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Chart
  useEffect(() => {
    if (stats.chartData.labels.length === 0) return;
    const ctx = document.getElementById("revenueChart");
    if (!ctx) return;
    if (window.myRevenueChart) window.myRevenueChart.destroy();
    if (!window.Chart) {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/chart.js";
      script.async = true;
      script.onload = () => initChart();
      document.body.appendChild(script);
    } else {
      initChart();
    }
    function initChart() {
      window.myRevenueChart = new window.Chart(ctx.getContext("2d"), {
        type: "line",
        data: {
          labels: stats.chartData.labels,
          datasets: [{
            label: "Daily Revenue (Rs.)",
            data: stats.chartData.data,
            borderColor: "rgb(79, 70, 229)",
            backgroundColor: "rgba(79, 70, 229, 0.1)",
            fill: true,
            tension: 0.3,
          }],
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } },
      });
    }
    return () => { if (window.myRevenueChart) window.myRevenueChart.destroy(); window.myRevenueChart = null; };
  }, [stats.chartData]);

  // --- Logic for Item Configuration ---
  const openItemConfig = (item) => {
    setConfigItem(item);
    setConfigValues({
      service: "",
      color: "",
      quantity: 1,
      weight: "",
      price: 0
    });
  };

  const addItemToOrder = () => {
    if (!configItem) return;

    // Validation
    if (type === 'Common' && !configValues.weight) {
      alert("Please enter weight.");
      return;
    }
    if (type !== 'Common' && !configValues.service) {
      alert("Please select a service.");
      return;
    }

    let finalPrice = 0;
    let displayName = configItem.Items;
    let serviceKey = configValues.service;
    let serviceLabel = SERVICE_COLUMN_MAP[configValues.service] || configValues.service;

    if (type === 'Common') {
      const w = parseFloat(configValues.weight);
      finalPrice = (configItem.InitialWeightPrice || 0) + ((Math.max(0, w - (configItem.InitialWeight || 0))) * (configItem.ExtraWeightPrice || 0));
      displayName = `${configItem.Items} (${w}kg)`;
      serviceKey = "Weight";
      serviceLabel = "Weight Based";
    } else {
      finalPrice = configItem[configValues.service];
    }

    if (!finalPrice) {
      alert("Price not available for this selection.");
      return;
    }

    setSelectedItems(prev => [
      ...prev,
      {
        name: displayName,
        quantity: configValues.quantity,
        service: serviceKey,
        serviceName: serviceLabel,
        pricePerUnit: finalPrice,
        color: configValues.color || "None",
      }
    ]);
    setConfigItem(null); // Close modal
  };

  const handlePrintBill = () => {
    if (billRef.current) {
      window.print();
    }
  };

  const handleSaveOrder = async () => {
    if (userRole === 'worker') {
      alert("Workers are not authorized to place or modify orders.");
      return;
    }

    if (!form.customerName || selectedItems.length === 0) {
      alert("Required fields missing.");
      return;
    }
    const itemsToSave = selectedItems.map((i) => ({
      item: i.name,
      type: type,
      service: i.serviceName,
      quantity: i.quantity,
      price: i.pricePerUnit * i.quantity,
      color: i.color || "None",
      isReady: false,
      isDelivered: false
    }));

    const total = selectedItems.reduce((sum, i) => sum + i.pricePerUnit * i.quantity, 0);
    const balance = total - advance;

    const payload = {
      Date: formatDateToYYYYMMDD(selectedDate),
      CustomerName: form.customerName,
      Telephone: form.teleNo,
      Address: form.address,
      ServiceType: "Multiple",
      Items: itemsToSave,
      Advance: advance,
      Balance: balance,
      Status: 'processing',
      DeliveryTime: dueDate,
      isDelivered: false,
      customerPayment: 0,
      actualDeliveryDate: null
    };

    try {
      if (editingOrderId) {
        // UPDATE (PUT)
        await axios.put(`${API_URL}/orders/${editingOrderId}`, payload, { withCredentials: true });
        alert("Order Updated Successfully!");
      } else {
        // CREATE (POST)
        const res = await axios.post(`${API_URL}/orders`, payload, { withCredentials: true });
        // Prepare Bill Data
        setBillData({
          form: { customerName: form.customerName, teleNo: form.teleNo, address: form.address },
          selectedDate,
          selectedItems,
          type: type || 'General',
          advance,
          balance,
          total,
          dueDate
        });

        // Short delay to allow state update then print
        setTimeout(() => {
          handlePrintBill();
        }, 500);

        alert("Order Created Successfully! Printing Bill...");
      }
      setShowModal(false);
      resetForm();
      fetchDashboardData();
    } catch (err) {
      console.error(err);
      alert("Error saving order.");
    }
  };

  const resetForm = () => {
    setForm({ customerName: "", teleNo: "", address: "" });
    setSelectedDate(new Date());
    setDueDate("");
    setType("");
    setSelectedItems([]);
    setAdvance(0);
    setEditingOrderId(null);
    setSearchQuery("");
    setBillData(null);
  };

  const filteredItems = availableItems.filter(i =>
    i.Items.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-slate-800">Dashboard</h2>
          <p className="text-slate-500">Welcome back, Administrator.</p>
        </div>
        {userRole !== 'worker' && (
          <button
            onClick={() => {
              resetForm();
              setShowModal(true);
              const d = new Date(); d.setDate(d.getDate() + 3); setDueDate(d.toISOString().split('T')[0]);
            }}
            className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-xl shadow-lg shadow-purple-200 flex items-center gap-2 font-semibold transition-transform hover:scale-105 active:scale-95"
          >
            <div className="bg-white/20 p-1 rounded-md"><Plus size={20} /></div>
            <span>New Instant Order</span>
          </button>
        )}
      </header>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatsCard icon={<ClipboardList size={30} />} label="Pending Orders" value={stats.pendingOrders} color="yellow" onClick={() => navigate("/Order")} />
        {userRole !== 'worker' && (
          <>
            <StatsCard icon={<Truck size={30} />} label="Delivered Orders" value={stats.deliveredOrders} color="green" onClick={() => navigate("/OrderDelivery")} />
            <StatsCard icon={<Shirt size={30} />} label="Pending Payments" value={`Rs. ${stats.pendingPayments}`} color="red" />
            <StatsCard icon={<LayoutDashboard size={30} />} label="Revenue Today" value={`Rs. ${stats.revenueToday}`} color="blue" />
          </>
        )}
      </div>

      {userRole !== 'worker' && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <div className="h-80 w-full relative"><canvas id="revenueChart"></canvas></div>
        </div>
      )}

      {/* Main Order Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-7xl h-[95vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                {editingOrderId ? "Edit Order" : "Create New Order"}
                {editingOrderId && <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-1 rounded-full">{editingOrderId}</span>}
              </h2>
              <button onClick={() => setShowModal(false)} className="bg-gray-200 hover:bg-red-100 hover:text-red-600 p-2 rounded-full transition-colors">
                <X size={24} />
              </button>
            </div>

            <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">

              {/* Left Side: Order Details & Selection (8 cols) */}
              <div className="lg:col-span-8 flex flex-col h-full overflow-hidden border-r border-gray-100">

                {/* 1. Details Toolbar */}
                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5 border-b border-gray-100 bg-white z-10">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Customer Name</label>
                    <input type="text" name="customerName" placeholder="Ex: John Doe" value={form.customerName} onChange={handleInput} className="input-field w-full" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Phone Number</label>
                    <input type="tel" name="teleNo" placeholder="Ex: 0771234567" value={form.teleNo} onChange={handleInput} className="input-field w-full" pattern="[0-9]*" />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Delivery Address</label>
                    <input type="text" name="address" placeholder="Ex: No. 123, Street Name, City" value={form.address} onChange={handleInput} className="input-field w-full" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Order Date</label>
                    <input type="date" className="input-field w-full" value={formatDateToYYYYMMDD(selectedDate)} onChange={(e) => setSelectedDate(new Date(e.target.value))} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1 text-blue-600">Due Date</label>
                    <input type="date" className="input-field w-full border-blue-200 text-blue-700 font-bold" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                  </div>
                </div>

                {/* 2. Item Selector */}
                <div className="flex-1 flex flex-col overflow-hidden bg-slate-50">
                  {/* Tabs & Search */}
                  <div className="p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="flex bg-white p-1 rounded-lg shadow-sm border border-gray-200">
                      {['Gents', 'Ladies', 'Common'].map(t => (
                        <button key={t} onClick={() => { setType(t); setSearchQuery(""); }}
                          className={`px-6 py-2 rounded-md font-medium text-sm transition-all ${type === t ? 'bg-slate-800 text-white shadow' : 'text-gray-500 hover:bg-gray-50'}`}>
                          {t}
                        </button>
                      ))}
                    </div>
                    <div className="relative w-full md:w-64">
                      <input type="text" placeholder="Search items..." className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                        value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                      <svg className="absolute left-3 top-2.5 text-gray-400" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
                    </div>
                  </div>

                  {/* Wrapper for Grid */}
                  <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                    {!type ? (
                      <div className="h-full flex flex-col items-center justify-center text-gray-400">
                        <Shirt size={64} className="mb-4 opacity-20" />
                        <p>Select a category to view items</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {filteredItems.map(item => (
                          <button key={item.id} onClick={() => openItemConfig(item)}
                            className="flex flex-col items-center justify-center p-6 bg-white border border-gray-200 rounded-xl hover:shadow-lg hover:border-blue-500 hover:scale-105 transition-all group text-center"
                          >
                            <div className="w-12 h-12 mb-3 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                              <Shirt size={24} />
                            </div>
                            <span className="font-semibold text-slate-700">{item.Items}</span>
                          </button>
                        ))}
                        {filteredItems.length === 0 && <p className="col-span-full text-center text-gray-500 mt-10">No items found.</p>}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Side: Order Summary (4 cols) */}
              <div className="lg:col-span-4 bg-white flex flex-col h-full border-l border-gray-200 shadow-xl">
                <div className="p-5 border-b border-gray-100 bg-gray-50">
                  <h3 className="font-bold text-lg text-slate-800">Current Order</h3>
                  <p className="text-sm text-gray-500">{selectedItems.length} items</p>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                  {selectedItems.length === 0 ? (
                    <div className="text-center py-10 text-gray-400 text-sm">Cart is empty</div>
                  ) : (
                    selectedItems.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center p-3 bg-white border border-gray-100 rounded-lg shadow-sm hover:border-red-200 group">
                        <div>
                          <p className="font-medium text-slate-700">{item.item || item.name || item.Items || "Unknown Item"}</p>
                          <p className="text-xs text-gray-500">{item.serviceName} • Qty: {item.quantity} • {item.color}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-slate-700">Rs. {(item.pricePerUnit * item.quantity).toFixed(2)}</p>
                          <button onClick={() => setSelectedItems(prev => prev.filter((_, i) => i !== idx))}
                            className="text-xs text-red-500 opacity-0 group-hover:opacity-100 hover:underline">Remove</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-5 bg-gray-50 border-t border-gray-200 space-y-3">
                  <div className="flex justify-between text-sm"><span>Total</span> <span>Rs. {selectedItems.reduce((acc, i) => acc + (i.pricePerUnit * i.quantity), 0).toFixed(2)}</span></div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">Advance</span>
                    <input type="number" min="0" step="0.01" className="w-24 text-right p-1 border rounded" value={advance} onChange={e => setAdvance(parseFloat(e.target.value) || 0)} />
                  </div>
                  <div className="flex justify-between font-bold text-xl text-blue-700 pt-2 border-t border-gray-200">
                    <span>To Pay</span>
                    <span>Rs. {(selectedItems.reduce((acc, i) => acc + (i.pricePerUnit * i.quantity), 0) - advance).toFixed(2)}</span>
                  </div>
                  <button onClick={handleSaveOrder} disabled={loading}
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-lg font-bold shadow-lg mt-2 transition-all">
                    {editingOrderId ? "Update Order" : "Confirm Order"}
                  </button>
                </div>
              </div>
            </div>

            {/* Item Configuration Overlay/Modal */}
            {configItem && (
              <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
                <div className="bg-white rounded-2xl shadow-2xl p-6 w-96 transform transition-all scale-100">
                  <h3 className="text-xl font-bold text-slate-800 mb-4">{configItem.Items}</h3>

                  <div className="space-y-4">
                    {/* Service Selection */}
                    {type !== 'Common' && (
                      <div>
                        <label className="text-xs font-bold text-gray-500 uppercase">Service Type</label>
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          {Object.entries(SERVICE_COLUMN_MAP).map(([key, label]) => {
                            if (!configItem[key]) return null;
                            return (
                              <button key={key} onClick={() => setConfigValues({ ...configValues, service: key })}
                                className={`text-xs p-2 rounded border text-center ${configValues.service === key ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
                                {label} - {configItem[key]}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {/* Weight for Common */}
                    {type === 'Common' && (
                      <div>
                        <label className="text-xs font-bold text-gray-500 uppercase">Weight (Kg)</label>
                        <input type="number" min="0" step="0.1" className="input-field mt-1" autoFocus placeholder="Total Weight" value={configValues.weight} onChange={e => setConfigValues({ ...configValues, weight: e.target.value })} />
                        <p className="text-xs text-gray-400 mt-1">Min: {configItem.InitialWeight}kg (Rs. {configItem.InitialWeightPrice}) + {configItem.ExtraWeightPrice}/kg extra</p>
                      </div>
                    )}

                    {/* Color Selection */}
                    <div>
                      <label className="text-xs font-bold text-gray-500 uppercase">Color</label>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {['White', 'Black', 'Blue', 'Red', 'Green'].map(c => (
                          <button key={c} onClick={() => setConfigValues({ ...configValues, color: c })}
                            className={`w-6 h-6 rounded-full border-2 ${configValues.color === c ? 'border-slate-800 scale-110' : 'border-gray-200'}`}
                            style={{ backgroundColor: c.toLowerCase() }} title={c} />
                        ))}
                        <input type="text" placeholder="Other" className="text-xs border rounded px-2 py-1 w-20" value={configValues.color} onChange={e => setConfigValues({ ...configValues, color: e.target.value })} />
                      </div>
                    </div>

                    {/* Quantity - Hide for Weighted Items (Common) */}
                    {type !== 'Common' && (
                      <div>
                        <label className="text-xs font-bold text-gray-500 uppercase">Quantity</label>
                        <div className="flex items-center gap-4 mt-1">
                          <button onClick={() => setConfigValues(p => ({ ...p, quantity: Math.max(1, p.quantity - 1) }))} className="w-8 h-8 rounded bg-gray-100 hover:bg-gray-200 font-bold">-</button>
                          <span className="font-bold text-lg w-8 text-center">{configValues.quantity}</span>
                          <button onClick={() => setConfigValues(p => ({ ...p, quantity: p.quantity + 1 }))} className="w-8 h-8 rounded bg-gray-100 hover:bg-gray-200 font-bold">+</button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2 mt-6">
                    <button onClick={() => setConfigItem(null)} className="flex-1 py-2 text-gray-600 font-medium hover:bg-gray-100 rounded-lg">Cancel</button>
                    <button onClick={addItemToOrder} className="flex-1 py-2 bg-blue-600 text-white font-bold rounded-lg shadow hover:bg-blue-700">Add Item</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Hidden Bill Component for Printing */}
      <div className="hidden print:block">
        <BillPrint ref={billRef} billData={billData} />
      </div>
    </div>
  );
}

function StatsCard({ icon, label, value, color, onClick }) {
  const colors = {
    yellow: "bg-yellow-50 text-yellow-700",
    green: "bg-green-50 text-green-700",
    red: "bg-red-50 text-red-700",
    blue: "bg-blue-50 text-blue-700",
  };

  return (
    <div
      onClick={onClick}
      className={`p-6 rounded-2xl flex items-start justify-between cursor-pointer hover:shadow-md transition-shadow ${colors[color]} ${!onClick && 'cursor-default'}`}
    >
      <div>
        <p className="text-sm font-medium opacity-80 mb-1">{label}</p>
        <div className="text-3xl font-bold">{value}</div>
      </div>
      <div className="p-3 bg-white/50 rounded-xl">{icon}</div>
    </div>
  );
}

// Add simple CSS helper for input fields
const Plus = ({ size }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
);