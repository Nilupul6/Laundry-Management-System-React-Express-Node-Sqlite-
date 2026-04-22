// src/pages/Order.jsx
import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Search,
  Plus,
  Filter,
  Clock,
  CheckCircle,
  Truck,
  Trash2,
  Printer,
  Edit,
  ChevronDown,
  ChevronUp,
  Package,
  RotateCcw // For Restore
} from "lucide-react";
import JsBarcode from "jsbarcode"; // For Barcode generation

// Define backend URL
const API_URL = "http://localhost:8080/api";

export default function Order() {
  const [orders, setOrders] = useState([]);
  const [filteredOrders, setFilteredOrders] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedRows, setSelectedRows] = useState(new Set());
  const [expandedRow, setExpandedRow] = useState(null); // Track expanded row
  const [showDeleted, setShowDeleted] = useState(false); // Toggle view deleted orders

  // Modal states
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showBillModal, setShowBillModal] = useState(false);
  const [pendingDeliveryOrder, setPendingDeliveryOrder] = useState(null);
  const [pendingItemIndex, setPendingItemIndex] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [completedOrderForBill, setCompletedOrderForBill] = useState(null);

  const navigate = useNavigate();
  const userRole = localStorage.getItem("userRole") || "worker"; // Default to worker for safety

  // 1. Fetch Orders
  useEffect(() => {
    fetchOrders();
  }, [navigate, showDeleted]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const endpoint = showDeleted ? `${API_URL}/orders/deleted` : `${API_URL}/orders`;
      const res = await axios.get(endpoint, {
        withCredentials: true,
      });

      let fetchedOrders = res.data;

      // Filter logic:
      // If SHOWING DELETED: Don't filter by status (show all deleted).
      // If SHOWING ACTIVE: Filter out 'delivered' unless specifically requested (though default filter hides them).
      // The backend returns active or deleted based on endpoint.

      // Additional client-side filtering if needed (e.g., hiding delivered for default view)
      // But let's trust the backend or basic filtering.

      if (!showDeleted) {
        // Filter out Delivered orders from Active view by default to reduce clutter
        fetchedOrders = fetchedOrders.filter(o => !o.isDelivered && (o.Status || '').toLowerCase() !== 'delivered');
      }

      setOrders(normalizeOrders(fetchedOrders));
    } catch (err) {
      if (err.response && err.response.status === 401) {
        navigate("/");
      } else {
        console.error("Error fetching orders:", err);
      }
    } finally {
      setLoading(false);
    }
  };

  const normalizeOrders = (data) => {
    return data.map((o) => ({
      ...o,
      BillNo: o.BillNo || o.bill_no,
      CustomerName: o.CustomerName || o.customerName || o.Name || "Unknown",
      Telephone: o.Telephone || o.telephone || "",
      Address: o.Address || o.address || "",
      Date: o.Date || o.date,
      DeliveryTime: o.DeliveryTime || o.deliveryTime || "",
      Status: getStatus(o),
      Items: Array.isArray(o.Items || o.items) ? (o.Items || o.items) : [],
      Advance: parseFloat(o.Advance || o.advance) || 0,
      Balance: parseFloat(o.Balance || o.balance) || 0,
      customerPayment: parseFloat(o.customerPayment) || 0
    }));
  };

  const getStatus = (order) => {
    const items = Array.isArray(order.Items || order.items) ? (order.Items || order.items) : [];
    if (items.length === 0) return order.Status || "pending";

    const totalItems = items.length;
    const readyCount = items.filter(i => i.isReady).length;
    const deliveredCount = items.filter(i => i.isDelivered).length;

    // 1. All items are delivered
    if (deliveredCount === totalItems && totalItems > 0) return "delivered";

    // 2. If some items are NOT ready yet, it's still being processed
    // This is the most important status for workers.
    if (readyCount < totalItems) {
      return readyCount > 0 ? "partial completed" : "pending";
    }

    // 3. All items are ready, but only some are delivered
    if (deliveredCount > 0) return "partial delivered";

    // 4. All items are ready, none delivered
    return "completed";
  };

  // 2. Filter & Search & Sort
  useEffect(() => {
    let result = orders;

    if (statusFilter !== "all") {
      result = result.filter((o) => getStatus(o) === statusFilter);
    }

    if (dateFilter) {
      result = result.filter((o) => o.Date === dateFilter || o.DeliveryTime === dateFilter);
    }

    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      result = result.filter(
        (o) =>
          String(o.BillNo).toLowerCase().includes(lower) ||
          (o.CustomerName && o.CustomerName.toLowerCase().includes(lower)) ||
          (o.Telephone && o.Telephone.includes(searchTerm))
      );
    }

    // Sort by Due Date (DeliveryTime) Ascending
    result.sort((a, b) => {
      const dateA = new Date(a.DeliveryTime || a.Date);
      const dateB = new Date(b.DeliveryTime || b.Date);
      return dateA - dateB;
    });

    setFilteredOrders(result);
  }, [orders, searchTerm, statusFilter, dateFilter]);

  // 3. Batch Actions
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedRows(new Set(filteredOrders.map((o) => o.BillNo)));
    } else {
      setSelectedRows(new Set());
    }
  };

  const handleSelectRow = (billNo) => {
    const newSelected = new Set(selectedRows);
    if (newSelected.has(billNo)) {
      newSelected.delete(billNo);
    } else {
      newSelected.add(billNo);
    }
    setSelectedRows(newSelected);
  };

  const handleToggleItemReady = async (order, itemIndex) => {
    try {
      const updatedItems = [...order.Items];
      const currentItem = updatedItems[itemIndex];

      // Prevent changing ready status if already delivered
      if (currentItem.isDelivered) {
        return;
      }

      const isNowReady = !currentItem.isReady;

      updatedItems[itemIndex] = {
        ...currentItem,
        isReady: isNowReady,
        readyAt: isNowReady ? new Date().toISOString() : null
      };

      // Recalculate overall status
      const newStatus = getStatus({ ...order, Items: updatedItems });

      const payload = {
        ...order,
        Items: updatedItems,
        Status: newStatus
      };

      await axios.put(`${API_URL}/orders/${order.BillNo}`, payload, { withCredentials: true });
      setOrders(prev => prev.map(o => o.BillNo === order.BillNo ? payload : o));

    } catch (err) {
      console.error("Error updating item readiness:", err);
      alert("Failed to update readiness status");
    }
  };

  const handleToggleItemDelivery = async (order, itemIndex) => {
    try {
      // 1. Calculate proposed new state for items
      const updatedItems = [...order.Items];
      const currentItem = updatedItems[itemIndex];
      const isNowDelivered = !currentItem.isDelivered;

      updatedItems[itemIndex] = {
        ...currentItem,
        isDelivered: isNowDelivered,
        deliveredAt: isNowDelivered ? new Date().toISOString() : null
      };

      // Recalculate overall status
      const newStatus = getStatus({ ...order, Items: updatedItems });
      const allDelivered = updatedItems.every(i => i.isDelivered);

      // 2. Prepare base payload
      let payload = {
        ...order,
        Items: updatedItems,
        Status: newStatus,
        isDelivered: allDelivered,
        actualDeliveryDate: allDelivered ? new Date().toISOString().split("T")[0] : order.actualDeliveryDate
      };

      // 3. Check for Outstanding Balance if completing order
      if (allDelivered && !order.isDelivered && order.Balance > 0) {
        // Open payment modal instead of browser prompt
        setPendingDeliveryOrder(payload);
        setPendingItemIndex(itemIndex);
        setPaymentAmount(order.Balance.toString());
        setShowPaymentModal(true);
        return; // Don't proceed yet - wait for modal
      } else if (allDelivered && !order.isDelivered && order.Balance <= 0) {
        // Already paid fully - proceed directly but ask about bill
        await axios.put(`${API_URL}/orders/${order.BillNo}`, payload, { withCredentials: true });
        setOrders(prev => prev.filter(o => o.BillNo !== order.BillNo));

        // Ask if user wants bill
        setCompletedOrderForBill(payload);
        setShowBillModal(true);
        return;
      }

      // 4. For partial delivery or un-delivering
      await axios.put(`${API_URL}/orders/${order.BillNo}`, payload, { withCredentials: true });
      setOrders(prev => prev.map(o => o.BillNo === order.BillNo ? payload : o));

    } catch (err) {
      console.error("Error updating item status:", err);
      alert("Failed to update status");
    }
  };

  const generateBill = (order) => {
    // Set up document - A4 Portrait as requested
    const doc = new jsPDF({ orientation: 'portrait', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 10;

    // --- Header Section ---
    // Logo / Title (Left)
    doc.setFont("helvetica", "bold");
    doc.setFontSize(26);
    doc.text("GAMMA LAUNDRY", margin, 20);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("& DRYCLEANING CENTER", margin + 2, 26);

    // Address Box (Right Aligned to avoid overlap)
    // Align text to the right margin area
    doc.setFontSize(9);
    const addressX = pageWidth - margin;
    doc.text("No. 440, Kandy Road, Meepitiya, Kegalle.", addressX, 20, { align: "right" });
    doc.text("TEL: 035 3 128 633 - 075 58 17 251", addressX, 25, { align: "right" });

    // "Poya Day" Box (Top Center/Right - slightly left of address block or below)
    // Let's put it below the address block on the right
    doc.setFillColor(40, 40, 40); // Dark gray/black
    const poyaBoxWidth = 50;
    const poyaBoxX = pageWidth - margin - poyaBoxWidth;
    doc.rect(poyaBoxX, 29, poyaBoxWidth, 8, "F"); // Moved down to y=29

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.text("Shop will be closed on poya day", poyaBoxX + (poyaBoxWidth / 2), 32, { align: "center" });
    doc.text("and the day After poya day.", poyaBoxX + (poyaBoxWidth / 2), 35, { align: "center" });
    doc.setTextColor(0, 0, 0);

    // Bill No Box (Below Poya Box)
    const billBoxY = 40;
    doc.setDrawColor(0);
    doc.roundedRect(poyaBoxX, billBoxY, poyaBoxWidth, 7, 2, 2);
    doc.setFontSize(9);
    doc.text("Bill No:", poyaBoxX + 2, billBoxY + 5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(`${order.BillNo}`, poyaBoxX + 20, billBoxY + 5);

    // Working Hours Strip (Full Width below everything header-related)
    const stripY = 50;
    doc.setFillColor(230, 230, 230); // Light gray
    doc.rect(margin, stripY, pageWidth - (margin * 2), 6, "F");
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text("Working Weekdays & Saturday 8.00 am to 6.00 pm Sunday 9.00 am to 5.00 pm", pageWidth / 2, stripY + 4, { align: "center" });


    // --- Middle Section: Customer Details (Left) vs Service Grid (Right) ---
    const midSectionY = stripY + 12; // Start below the strip
    const rightColStart = 135; // Start Service Grid at 135mm padding from left

    // 1. Service Grid (Right Side)
    const services = [
      ["Normal 5 Day", "Wash & Dry", "Spot Removing"],
      ["3 Day", "Dry Only", "Ironing"],
      ["One Day", "Wash Only", "Pressing"],
      ["Express", "Dry Cleaning", ""]
    ];

    const serviceBoxWidth = 22;
    const serviceBoxHeight = 5;
    const serviceType = (order.ServiceType || "").toLowerCase();

    services.forEach((row, rIdx) => {
      row.forEach((label, cIdx) => {
        if (!label) return;
        const x = rightColStart + (cIdx * serviceBoxWidth);
        const y = midSectionY + (rIdx * serviceBoxHeight);

        const isChecked = serviceType.includes(label.toLowerCase());

        doc.rect(x, y, serviceBoxWidth, serviceBoxHeight);
        doc.setFontSize(6);
        doc.setFont("helvetica", isChecked ? "bold" : "normal");
        doc.text(label, x + 1, y + 3.5);
        if (isChecked) {
          doc.setFont("helvetica", "bold");
          doc.text("X", x + serviceBoxWidth - 3, y + 3.5);
        }
      });
    });

    // 2. Customer Details (Left Side) - Constrained width
    const formWidthEnd = rightColStart - 5;

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");

    const lineSpacing = 7;
    let currentY = midSectionY + 2;

    // Row 1: Date & Name
    doc.text("Date:", margin, currentY);
    doc.text(`${order.Date}`, margin + 20, currentY);
    doc.line(margin + 20, currentY + 1, margin + 55, currentY + 1);

    doc.text("Name:", margin + 60, currentY);

    // Safe Name Truncation
    let safeName = order.CustomerName || "";
    if (safeName.length > 25) safeName = safeName.substring(0, 25) + "...";

    doc.text(`${safeName}`, margin + 72, currentY);
    doc.line(margin + 72, currentY + 1, formWidthEnd, currentY + 1);

    currentY += lineSpacing;

    // Row 2: Delivery Date & Time
    doc.text("Delivery Date:", margin, currentY);
    doc.text(`${order.DeliveryTime}`, margin + 22, currentY);
    doc.line(margin + 22, currentY + 1, margin + 65, currentY + 1);

    doc.text("Time:", margin + 70, currentY);
    doc.line(margin + 80, currentY + 1, formWidthEnd, currentY + 1);

    currentY += lineSpacing;

    // Row 3: Telephone & Address
    doc.text("Tel. No.:", margin, currentY);
    doc.text(`${order.Telephone}`, margin + 15, currentY);
    doc.line(margin + 15, currentY + 1, formWidthEnd, currentY + 1);

    if (order.Address) {
      currentY += lineSpacing;
      doc.text("Address:", margin, currentY);
      // Truncate Address
      let safeAddress = order.Address;
      if (safeAddress.length > 50) safeAddress = safeAddress.substring(0, 50) + "...";

      doc.text(`${safeAddress}`, margin + 15, currentY);
      doc.line(margin + 15, currentY + 1, formWidthEnd, currentY + 1);
    }


    // --- Items Table ---
    const tableTop = midSectionY + (services.length * serviceBoxHeight) + 10;

    const tableData = (order.Items || []).map(item => {
      const desc = `${item.service || ""} ${item.color ? "(" + item.color + ")" : ""}`.trim();
      return [
        item.quantity || 1,
        item.item || item.name || "Item",
        desc,
        (item.price || 0).toFixed(2),
        ((item.quantity || 1) * (item.price || 0)).toFixed(2)
      ];
    });

    // Fill to minimum rows
    const MIN_ROWS = 12;
    while (tableData.length < MIN_ROWS) {
      tableData.push(["", "", "", "", ""]);
    }

    autoTable(doc, {
      startY: tableTop,
      head: [['Qty', 'Market', 'Description', 'Unit Price', 'Amount']],
      body: tableData,
      theme: 'plain',
      styles: {
        fontSize: 9,
        cellPadding: 3,
        lineColor: [0, 0, 0],
        lineWidth: 0.1,
        textColor: [0, 0, 0]
      },
      headStyles: {
        fillColor: [30, 30, 30],
        textColor: 255,
        fontStyle: 'bold',
        halign: 'center'
      },
      columnStyles: {
        0: { cellWidth: 15, halign: 'center', valign: 'middle' },
        1: { cellWidth: 40, valign: 'middle' },
        2: { cellWidth: 'auto', valign: 'middle' },
        3: { cellWidth: 30, halign: 'right', valign: 'middle' },
        4: { cellWidth: 30, halign: 'right', valign: 'middle' }
      },
      theme: 'grid'
    });

    let finalY = doc.lastAutoTable.finalY + 5;

    // --- Footer ---

    // Checkboxes (Left Side)
    const checklist = [
      ["Stains", "Colour Faded"],
      ["Burnt Marks", "Missing Buttons"],
      ["Dyes Bleeded", "Torn or Damaged"]
    ];

    const checkWidth = 30;
    const checkHeight = 6;
    let checkY = finalY;

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");

    checklist.forEach((row, rIdx) => {
      row.forEach((label, cIdx) => {
        const x = margin + (cIdx * checkWidth);
        const y = checkY + (rIdx * checkHeight);
        doc.rect(x, y, checkWidth, checkHeight);
        doc.text(label, x + 2, y + 4);
      });
    });

    // Casing / Hanger
    const otherBoxX = margin + (checkWidth * 2) + 5;
    doc.rect(otherBoxX, checkY, 25, checkHeight);
    doc.text("Casing", otherBoxX + 2, checkY + 4);

    doc.rect(otherBoxX, checkY + checkHeight, 25, checkHeight);
    doc.text("Hanger", otherBoxX + 2, checkY + checkHeight + 4);


    // Totals Box (Right Side)
    const totalBoxWidth = 55;
    const totalBoxX = pageWidth - margin - totalBoxWidth;
    let totalY = finalY;

    const totalVal = (parseFloat(order.Balance) + parseFloat(order.Advance)).toFixed(2);
    const advVal = parseFloat(order.Advance).toFixed(2);
    const balVal = parseFloat(order.Balance).toFixed(2);

    // Total
    doc.rect(totalBoxX, totalY, totalBoxWidth, 7);
    doc.setFont("helvetica", "bold");
    doc.text("Total", totalBoxX + 2, totalY + 5);
    doc.setFont("helvetica", "normal");
    doc.text(totalVal, totalBoxX + totalBoxWidth - 2, totalY + 5, { align: "right" });

    // Advanced
    totalY += 7;
    doc.rect(totalBoxX, totalY, totalBoxWidth, 7);
    doc.setFont("helvetica", "bold");
    doc.text("Advanced", totalBoxX + 2, totalY + 5);
    doc.setFont("helvetica", "normal");
    doc.text(advVal, totalBoxX + totalBoxWidth - 2, totalY + 5, { align: "right" });

    // Balance
    totalY += 7;
    doc.rect(totalBoxX, totalY, totalBoxWidth, 7);
    doc.setFont("helvetica", "bold");
    doc.text("Balance", totalBoxX + 2, totalY + 5);
    doc.setFont("helvetica", "normal");
    doc.text(balVal, totalBoxX + totalBoxWidth - 2, totalY + 5, { align: "right" });

    // Barcode (Below Totals)
    const barcodeY = totalY + 12;
    try {
      const canvas = document.createElement("canvas");
      JsBarcode(canvas, order.BillNo, {
        format: "CODE128",
        displayValue: true,
        height: 30,
        width: 1.5,
        margin: 0,
        fontSize: 10
      });
      const barcodeData = canvas.toDataURL("image/png");
      doc.addImage(barcodeData, "PNG", totalBoxX + 2, barcodeY, totalBoxWidth - 4, 15);
    } catch (e) {
      console.error("Barcode error", e);
    }

    // Conditions (Bottom of page - safe spacing)
    // Ensure we start below the barcode and checkboxes
    const barcodeBottomY = barcodeY + 20;
    const checklistBottomY = checkY + (checklist.length * checkHeight) + 5;
    const condStartY = Math.max(barcodeBottomY, checklistBottomY) + 5;

    doc.setFontSize(6);
    doc.setFont("helvetica", "bold");
    doc.text("CONDITIONS:", margin, condStartY);
    doc.setFont("helvetica", "normal");
    doc.text("We are not responsible to shrinkage, colour fading, any items left garments,", margin, condStartY + 3);
    doc.text("late delivery & for garments not claimed within 7 days.", margin, condStartY + 6);

    doc.text("In case of any loss or damage of a garments in processing,", margin + 80, condStartY + 3);
    doc.text("we will be responsible only for a sum not exceeding 5 items.", margin + 80, condStartY + 6);

    // Wrapped Footer Text
    doc.setFont("helvetica", "italic");
    const footerText = "The garment/linen would be handed over to person who produces this receipt.";
    // Center alignment at bottom or safe wrapping
    // Use splitTextToSize to wrap if needed, or just center align below everything

    // Let's center it below the conditions
    doc.text(footerText, pageWidth / 2, condStartY + 12, { align: "center", maxWidth: pageWidth - (margin * 2) });

    // Hardware Printing Support
    const pdfData = doc.output('bloburl');
    const printWindow = window.open(pdfData, '_blank');
    if (printWindow) {
      printWindow.onload = () => {
        printWindow.print();
      };
    } else {
      doc.save(`bill_${order.BillNo}.pdf`);
    }
  };

  const handleRestoreOrder = async (billNo) => {
    if (!window.confirm(`Restore order #${billNo}?`)) return;
    try {
      await axios.put(`${API_URL}/orders/${billNo}/restore`, {}, { withCredentials: true });
      fetchOrders(); // Refresh list to remove it from "Deleted" view
    } catch (err) {
      console.error("Error restoring order:", err);
      alert("Failed to restore order");
    }
  };

  // Payment Modal Handlers
  const handlePaymentConfirm = async () => {
    if (!pendingDeliveryOrder) return;

    const payment = parseFloat(paymentAmount);
    if (isNaN(payment) || payment < 0) {
      alert("Invalid payment amount.");
      return;
    }

    try {
      // Update financial details
      const currentPayment = parseFloat(pendingDeliveryOrder.customerPayment || 0);
      const updatedPayload = {
        ...pendingDeliveryOrder,
        customerPayment: currentPayment + payment,
        Balance: pendingDeliveryOrder.Balance - payment
      };

      // Check if there's still remaining balance
      if (updatedPayload.Balance > 0) {
        if (!window.confirm(`Remaining Balance: Rs. ${updatedPayload.Balance.toFixed(2)}. Proceed to mark as Delivered?`)) {
          return;
        }
      }

      // Send to backend
      await axios.put(`${API_URL}/orders/${pendingDeliveryOrder.BillNo}`, updatedPayload, { withCredentials: true });

      // Update local state
      setOrders(prev => prev.filter(o => o.BillNo !== pendingDeliveryOrder.BillNo));

      // Close payment modal
      setShowPaymentModal(false);
      setPendingDeliveryOrder(null);
      setPendingItemIndex(null);
      setPaymentAmount("");

      // Auto-print updated bill on delivery
      generateBill(updatedPayload);

    } catch (err) {
      console.error("Error processing payment:", err);
      alert("Failed to process payment");
    }
  };

  const handlePaymentCancel = () => {
    setShowPaymentModal(false);
    setPendingDeliveryOrder(null);
    setPendingItemIndex(null);
    setPaymentAmount("");
  };

  // Bill Modal Handlers
  const handleGenerateBill = () => {
    if (completedOrderForBill) {
      generateBill(completedOrderForBill);
    }
    setShowBillModal(false);
    setCompletedOrderForBill(null);
  };

  const handleSkipBill = () => {
    setShowBillModal(false);
    setCompletedOrderForBill(null);
  };

  const handleBatchDelete = async () => {
    if (selectedRows.size === 0) return;
    if (!window.confirm(`Delete ${selectedRows.size} orders?`)) return;

    for (const bill of selectedRows) {
      try {
        await axios.delete(`${API_URL}/orders/${bill}`, { withCredentials: true });
      } catch (err) {
        console.error(err);
      }
    }
    setSelectedRows(new Set());
    await fetchOrders();
  };

  const handleDeleteOrder = async (billNo) => {
    if (!window.confirm("Are you sure you want to delete this order?")) return;
    try {
      await axios.delete(`${API_URL}/orders/${billNo}`, { withCredentials: true });
      fetchOrders();
    } catch (err) {
      console.error(err);
      alert("Failed to delete order");
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-800">Order Management</h2>
          <p className="text-slate-500 mt-1">Track partial deliveries and complete orders</p>
        </div>
        {userRole !== 'worker' && (
          <button
            onClick={() => navigate('/Dashboard', { state: { openNewOrder: true } })}
            className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg flex items-center gap-2 font-medium shadow-sm transition-colors"
          >
            <Plus size={20} />
            <span>New Order</span>
          </button>
        )}
      </div>

      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center xl:flex-row gap-4">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input
            type="text"
            placeholder="Search orders..."
            className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 outline-none"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap gap-2 w-full xl:w-auto">
          <input
            type="date"
            className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:border-blue-500"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:border-blue-500"
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="partial completed">Partial Completed</option>
            <option value="completed">Completed</option>
            <option value="partial delivered">Partial Delivered</option>
            <option value="delivered">Delivered</option>
          </select>
        </div>

        {selectedRows.size > 0 && userRole !== 'worker' && !showDeleted && (
          <button onClick={handleBatchDelete} className="p-2 text-red-600 hover:bg-red-50 rounded-lg" title="Delete Selected">
            <Trash2 size={20} />
          </button>
        )}

        {/* Toggle Deleted View */}
        {userRole === 'admin' && ( // Only Admin sees deleted orders typically
          <button
            onClick={() => setShowDeleted(!showDeleted)}
            className={`p-2 rounded-lg flex items-center gap-2 font-medium transition-colors ${showDeleted ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            title={showDeleted ? "Show Active Orders" : "Show Deleted Orders"}
          >
            <Trash2 size={20} />
            <span className="text-sm">{showDeleted ? "Show Active" : "Bin"}</span>
          </button>
        )}
      </div>

      <div className="bg-white shadow-lg rounded-2xl overflow-hidden border border-gray-100">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-4 w-10">
                  <input type="checkbox" onChange={handleSelectAll} checked={selectedRows.size === filteredOrders.length && filteredOrders.length > 0} className="rounded border-gray-300 text-blue-600" />
                </th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Bill No</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Customer</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Dates</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-4 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Items</th>
                <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredOrders.length === 0 ? (
                <tr><td colSpan="8" className="text-center py-10 text-gray-400">No orders found</td></tr>
              ) : filteredOrders.map((order) => {
                const status = getStatus(order);
                const isExpanded = expandedRow === order.BillNo;
                return (
                  <React.Fragment key={order.BillNo}>
                    <tr className={`hover:bg-blue-50/30 transition-colors cursor-pointer ${isExpanded ? 'bg-blue-50/50' : ''}`} onClick={() => setExpandedRow(isExpanded ? null : order.BillNo)}>
                      <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" checked={selectedRows.has(order.BillNo)} onChange={() => handleSelectRow(order.BillNo)} className="rounded border-gray-300 text-blue-600" />
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap font-medium text-slate-700">#{order.BillNo}</td>
                      <td className="px-4 py-4">
                        <div className="font-medium text-slate-900">{order.CustomerName}</div>
                        <div className="text-xs text-gray-500">{order.Telephone}</div>
                        {order.Address && <div className="text-xs text-gray-500">{order.Address}</div>}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-sm">
                        <div className="flex flex-col">
                          <span className="text-gray-500 text-xs">Ord: {order.Date}</span>
                          <span className={`text-xs font-bold ${new Date(order.DeliveryTime) < new Date() ? 'text-red-500' : 'text-blue-600'}`}>
                            Due: {order.DeliveryTime || 'N/A'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 rounded-full text-xs font-bold capitalize ${status === 'delivered' ? 'bg-gray-100 text-gray-700' :
                          status === 'partial delivered' ? 'bg-indigo-100 text-indigo-700' :
                            status === 'completed' ? 'bg-green-100 text-green-700' :
                              status === 'partial completed' ? 'bg-blue-100 text-blue-700' :
                                'bg-yellow-100 text-yellow-700'
                          }`}>
                          {status}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-right font-medium text-slate-700">
                        Rs. {(order.Balance + order.Advance).toFixed(2)}
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-xs font-medium">
                          {order.Items.length} Items
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-2">
                          {userRole !== 'worker' && !showDeleted && (
                            <>
                              <button onClick={() => handleDeleteOrder(order.BillNo)} className="p-1 hover:bg-gray-100 rounded text-red-500 hover:text-red-700" title="Delete Order"><Trash2 size={16} /></button>
                              <button onClick={() => navigate('/Dashboard', { state: { editOrder: order } })} className="p-1 hover:bg-gray-100 rounded text-gray-500 hover:text-indigo-600" title="Edit Order"><Edit size={16} /></button>
                              <button onClick={() => generateBill(order)} className="p-1 hover:bg-gray-100 rounded text-gray-500 hover:text-blue-600" title="Print Bill"><Printer size={16} /></button>
                            </>
                          )}

                          {/* Restore Button for Deleted Orders */}
                          {showDeleted && (
                            <button onClick={() => handleRestoreOrder(order.BillNo)} className="p-1 hover:bg-green-100 rounded text-green-600 hover:text-green-800" title="Restore Order"><RotateCcw size={16} /></button>
                          )}

                          {isExpanded ? <ChevronUp size={16} className="ml-2 text-gray-400" /> : <ChevronDown size={16} className="ml-2 text-gray-400" />}
                        </div>
                      </td>
                    </tr>

                    {/* Expanded View for Items */}
                    {isExpanded && (
                      <tr>
                        <td colSpan="8" className="bg-gray-50/50 p-4 border-b border-gray-200">
                          <div className="ml-10 bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden max-w-4xl">
                            <div className="bg-gray-50 px-4 py-2 border-b border-gray-200 text-xs font-bold text-gray-500 uppercase flex justify-between">
                              <span>Items Details</span>
                              <span>Status Controls</span>
                            </div>
                            <div className="divide-y divide-gray-100">
                              {order.Items.map((item, idx) => (
                                <div key={idx} className="flex justify-between items-center p-3 hover:bg-gray-50">
                                  <div className="flex items-center gap-3">
                                    <div className={`p-2 rounded-lg ${item.isDelivered ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                                      <Package size={20} />
                                    </div>
                                    <div>
                                      <div className="font-medium text-slate-700 flex items-center gap-2">
                                        {item.item || item.name || item.Items || "Unknown Item"}
                                        {item.quantity > 1 && <span className="text-xs bg-gray-200 px-1.5 py-0.5 rounded text-gray-600">x{item.quantity}</span>}
                                      </div>
                                      <div className="text-xs text-gray-500">
                                        {item.service || item.serviceName} {item.color ? `• ${item.color}` : ''}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-4">
                                    <div className="flex items-center gap-2">
                                      {item.isReady && <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">Ready</span>}
                                      <button
                                        onClick={() => handleToggleItemReady(order, idx)}
                                        disabled={item.isDelivered}
                                        className={`flex items-center gap-1 px-3 py-1.5 rounded text-xs font-bold transition-colors ${item.isDelivered
                                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                          : item.isReady
                                            ? 'bg-gray-100 text-gray-500 hover:bg-yellow-50 hover:text-yellow-600' // Undo
                                            : 'bg-green-600 text-white hover:bg-green-700 shadow-sm'
                                          }`}
                                      >
                                        {item.isReady ? 'Undo Ready' : 'Mark Ready'}
                                      </button>
                                    </div>

                                    {userRole !== 'worker' && (
                                      <div className="flex items-center gap-2 border-l pl-4">
                                        {item.isDelivered && <span className="text-[10px] font-bold text-green-600 bg-green-50 px-1.5 py-0.5 rounded">Delivered</span>}
                                        <button
                                          onClick={() => handleToggleItemDelivery(order, idx)}
                                          disabled={!item.isReady && !item.isDelivered}
                                          className={`flex items-center gap-1 px-3 py-1.5 rounded text-xs font-bold transition-colors ${item.isDelivered
                                            ? 'bg-gray-100 text-gray-500 hover:bg-red-50 hover:text-red-500' // Undo
                                            : !item.isReady ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-blue-600 text-white hover:bg-blue-700 shadow-sm'
                                            }`}
                                        >
                                          {item.isDelivered ? 'Undo Deliver' : 'Deliver'}
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Modal */}
      {showPaymentModal && pendingDeliveryOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-in zoom-in-95">
            <h3 className="text-xl font-bold text-slate-800 mb-4">Collect Payment</h3>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
              <p className="text-sm text-gray-600 mb-1">Order: <span className="font-bold">#{pendingDeliveryOrder.BillNo}</span></p>
              <p className="text-sm text-gray-600 mb-1">Customer: <span className="font-bold">{pendingDeliveryOrder.CustomerName}</span></p>
              <p className="text-lg text-red-600 font-bold mt-2">Outstanding Balance: Rs. {pendingDeliveryOrder.Balance}</p>
            </div>
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">Payment Amount (Rs.)</label>
              <input
                type="number"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-lg font-bold"
                placeholder="Enter amount"
                autoFocus
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={handlePaymentCancel}
                className="flex-1 py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handlePaymentConfirm}
                className="flex-1 py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-lg transition-colors"
              >
                Confirm Payment
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}