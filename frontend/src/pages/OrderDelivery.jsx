// src/pages/OrderDelivery.jsx
import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import JsBarcode from "jsbarcode";
import {
  Search,
  CheckCircle,
  Truck,
  ReceiptText,
  Pencil,
  Trash2,
  XCircle,
  Save,
  RefreshCcw,
  ListOrdered,
  Loader,
  Clock,
  Printer,
  Phone,
  MapPin,
  CreditCard,
  Banknote,
  Globe
} from "lucide-react";
import axios from "axios";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const API_URL = "http://localhost:8080/api";

export default function OrderDelivery() {
  const navigate = useNavigate();
  const userRole = localStorage.getItem("userRole");

  useEffect(() => {
    if (userRole === 'worker') {
      navigate("/Dashboard");
    }
  }, [userRole, navigate]);
  const [billNoInput, setBillNoInput] = useState("");
  const [foundOrder, setFoundOrder] = useState(null);
  const [deliveryDate, setDeliveryDate] = useState("");
  const [customerPayment, setCustomerPayment] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash"); // Default to Cash
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [itemsDeliveryState, setItemsDeliveryState] = useState([]); // Track checked items

  // Dashboard Stats
  const [dueStats, setDueStats] = useState({ today: 0, tomorrow: 0, overdue: 0 });

  // Delivered Orders Table
  const [deliveredOrders, setDeliveredOrders] = useState([]);
  const [filteredDeliveredOrders, setFilteredDeliveredOrders] = useState([]);
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);

  // Monthly Report States
  const currentDate = new Date();
  const [reportMonth, setReportMonth] = useState(currentDate.getMonth() + 1); // 1-12
  const [reportYear, setReportYear] = useState(currentDate.getFullYear());

  useEffect(() => {
    fetchDeliveredOrders();
    fetchDueStats();
  }, []);

  const fetchDueStats = async () => {
    try {
      const res = await axios.get(`${API_URL}/orders`, { withCredentials: true });
      const orders = res.data;
      const today = new Date().toISOString().split("T")[0];
      const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];

      let todayCount = 0;
      let tomorrowCount = 0;
      let overdueCount = 0;

      orders.forEach(o => {
        if (o.Status === 'delivered' || o.isDelivered) return;

        // Check Delivery Date (assuming o.expectedDeliveryDate or just o.Date + standard time)
        // If system doesn't have expected date, we might assume 3 days from o.Date or similar. 
        // For now, let's look for explicit DeliveryTime or logic? 
        // User didn't specify logic, so I'll check against o.Date if no DeliveryTime.
        // Actually, item registration has "After3Days" etc. 
        // Let's assume there is logic or use Date for now or default +3 days.
        // WAIT: Dashboard.jsx saves `Date` (creation date). 
        // Let's assume standard 3 day turnaround if not specified.
        const orderDate = new Date(o.Date);
        const deliverBy = new Date(orderDate);
        // Defaulting to 3 days for logic if no field found
        // Or if DeliveryTime is a date string.
        deliverBy.setDate(deliverBy.getDate() + 3);

        const dStr = deliverBy.toISOString().split("T")[0];

        if (dStr === today) todayCount++;
        else if (dStr === tomorrow) tomorrowCount++;
        else if (dStr < today) overdueCount++;
      });
      setDueStats({ today: todayCount, tomorrow: tomorrowCount, overdue: overdueCount });

    } catch (err) {
      console.error("Stats error", err);
    }
  };

  const getStatus = (order) => {
    const items = Array.isArray(order.items || order.Items) ? (order.items || order.Items) : [];
    if (items.length === 0) return order.Status || "pending";

    const totalItems = items.length;
    const readyCount = items.filter(i => i.isReady).length;
    const deliveredCount = items.filter(i => i.isDelivered).length;

    // 1. All items are delivered
    if (deliveredCount === totalItems && totalItems > 0) return "delivered";

    // 2. If some items are NOT ready yet, it's still being processed
    if (readyCount < totalItems) {
      return readyCount > 0 ? "partial completed" : "pending";
    }

    // 3. All items are ready, but only some are delivered
    if (deliveredCount > 0) return "partial delivered";

    // 4. All items are ready, none delivered
    return "completed";
  };

  const fetchDeliveredOrders = async () => {
    setLoadingOrders(true);
    try {
      const res = await axios.get(`${API_URL}/orders`, { withCredentials: true });
      const delivered = res.data.filter(o => o.isDelivered || o.Status?.toLowerCase() === 'delivered');

      // Normalize data
      const normalized = delivered.map(o => {
        // Use PascalCase as source of truth
        const advance = parseFloat(o.Advance || o.advance) || 0;
        const customerPayment = parseFloat(o.customerPayment) || 0;
        const balance = parseFloat(o.Balance || o.balance) || 0;
        const total = advance + customerPayment + balance;

        return {
          BillNo: o.BillNo || o.bill_no,
          CustomerName: o.CustomerName || o.customerName || o.Name || "Unknown",
          Telephone: o.Telephone || o.telephone || "",
          Date: o.Date || o.date,
          actualDeliveryDate: o.actualDeliveryDate || o.Date || o.date,
          customerPayment: customerPayment,
          Advance: advance,
          Total: total,
          Balance: balance,
          PaidAmount: advance + customerPayment,
          isDelivered: !!o.isDelivered,
          Items: Array.isArray(o.Items || o.items) ? (o.Items || o.items) : [],
          PaymentMethod: o.PaymentMethod || o.payment_method || "N/A"
        };
      });
      setDeliveredOrders(normalized);
      setFilteredDeliveredOrders(normalized);
    } catch (err) {
      console.error("Error fetching delivered orders:", err);
    } finally {
      setLoadingOrders(false);
    }
  };

  // Filter Effect
  useEffect(() => {
    if (!dateRange.start && !dateRange.end) {
      setFilteredDeliveredOrders(deliveredOrders);
      return;
    }
    const start = dateRange.start ? new Date(dateRange.start) : new Date('1900-01-01');
    const end = dateRange.end ? new Date(dateRange.end) : new Date('2100-01-01');

    const filtered = deliveredOrders.filter(o => {
      const d = new Date(o.actualDeliveryDate);
      return d >= start && d <= end;
    });
    setFilteredDeliveredOrders(filtered);
  }, [dateRange, deliveredOrders]);

  // --- Process Delivery Section ---

  const handleSearchOrder = async () => {
    if (!billNoInput.trim()) {
      alert("Please enter a Bill Number.");
      return;
    }
    setLoadingSearch(true);
    setFoundOrder(null);
    try {
      const res = await axios.get(`${API_URL}/orders/${billNoInput.trim()}`, { withCredentials: true });
      if (res.data) {
        const o = res.data;
        const total = (o.Balance || o.balance || 0) + (o.Advance || o.advance || 0);
        const items = Array.isArray(o.Items || o.items) ? (o.Items || o.items) : [];
        setFoundOrder({
          BillNo: o.BillNo || o.bill_no,
          CustomerName: o.CustomerName || o.customerName || o.Name || "Unknown",
          Telephone: o.Telephone || o.telephone || "",
          Address: o.Address || o.address || "",
          Date: o.Date || o.date,
          ServiceType: o.ServiceType || o.serviceType || "Multiple",
          DeliveryTime: o.DeliveryTime || o.deliveryTime || "",
          Items: items,
          Advance: o.Advance || o.advance,
          Total: total,
          Balance: o.Balance || o.balance,
          isDelivered: !!o.isDelivered,
          actualDeliveryDate: o.actualDeliveryDate,
          customerPayment: o.customerPayment,
          PaymentMethod: o.PaymentMethod || o.payment_method || "Cash"
        });
        // Initialize item check states
        const initialItemStates = items.map(i => ({
          ...i,
          isDelivered: i.isDelivered || false // Default to false if not present
        }));
        setItemsDeliveryState(initialItemStates);

        setDeliveryDate(new Date().toISOString().substring(0, 10));
        setCustomerPayment("");
        setPaymentMethod(o.PaymentMethod || "Cash");
      } else {
        alert("Order not found.");
      }
    } catch (err) {
      console.error("Error searching order:", err);
      alert("Order not found or error occurred.");
    } finally {
      setLoadingSearch(false);
    }
  };

  const handleProcessDelivery = async () => {
    if (!foundOrder) return;
    if (!deliveryDate) {
      alert("Please select a delivery date.");
      return;
    }

    const payment = parseFloat(customerPayment);

    // Calculate new status using the shared logic
    const newStatus = getStatus({ ...foundOrder, items: itemsDeliveryState });
    const allDelivered = itemsDeliveryState.every(i => i.isDelivered);

    try {
      const payload = {
        ...foundOrder,
        Status: newStatus,
        isDelivered: allDelivered,
        actualDeliveryDate: allDelivered ? deliveryDate : (foundOrder.actualDeliveryDate || null),
        customerPayment: isNaN(payment) ? (foundOrder.customerPayment || 0) : (foundOrder.customerPayment || 0) + payment,
        Items: itemsDeliveryState, // Save updated item states
        PaymentMethod: paymentMethod
      };

      // We use the same update endpoint
      await axios.put(`${API_URL}/orders/${foundOrder.BillNo}`, payload, { withCredentials: true });

      alert(`Order updated! Status: ${newStatus}`);
      setFoundOrder(null); // Clear form
      setBillNoInput("");
      setCustomerPayment("");
      setItemsDeliveryState([]);
      fetchDeliveredOrders(); // Refresh delivered table
      if (window.location.pathname !== "/Order") {
        if (window.refreshOrders) window.refreshOrders();
      }

      // Auto-print updated bill on delivery
      generateBill(payload);
    } catch (err) {
      console.error("Error processing delivery:", err);
      alert("Error updating order.");
    }
  };

  const toggleItemReady = (index) => {
    const newItems = [...itemsDeliveryState];
    const isNowReady = !newItems[index].isReady;
    newItems[index] = {
      ...newItems[index],
      isReady: isNowReady,
      readyAt: isNowReady ? new Date().toISOString() : null
    };
    setItemsDeliveryState(newItems);
  };

  const toggleItemDelivery = (index) => {
    const newItems = [...itemsDeliveryState];
    const isNowDelivered = !newItems[index].isDelivered;
    newItems[index] = {
      ...newItems[index],
      isDelivered: isNowDelivered,
      // If delivering, auto-mark as Ready if it wasn't
      isReady: isNowDelivered ? true : newItems[index].isReady,
      deliveredAt: isNowDelivered ? new Date().toISOString() : null
    };
    setItemsDeliveryState(newItems);
  };

  const generateBill = (order) => {
    // Set up document - A4 Portrait
    const doc = new jsPDF({ orientation: 'portrait', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 10;

    // --- Header Section ---
    doc.setFont("helvetica", "bold");
    doc.setFontSize(26);
    doc.text("GAMMA LAUNDRY", margin, 20);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("& DRYCLEANING CENTER", margin + 2, 26);

    // Address (Right Aligned)
    doc.setFontSize(9);
    const addressX = pageWidth - margin;
    doc.text("No. 440, Kandy Road, Meepitiya, Kegalle.", addressX, 20, { align: "right" });
    doc.text("TEL: 035 3 128 633 - 075 58 17 251", addressX, 25, { align: "right" });

    // Poya Day Box
    doc.setFillColor(40, 40, 40);
    const poyaBoxWidth = 50;
    const poyaBoxX = pageWidth - margin - poyaBoxWidth;
    doc.rect(poyaBoxX, 29, poyaBoxWidth, 8, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.text("Shop will be closed on poya day", poyaBoxX + (poyaBoxWidth / 2), 32, { align: "center" });
    doc.text("and the day After poya day.", poyaBoxX + (poyaBoxWidth / 2), 35, { align: "center" });
    doc.setTextColor(0, 0, 0);

    // Bill No Box
    const billBoxY = 40;
    doc.setDrawColor(0);
    doc.roundedRect(poyaBoxX, billBoxY, poyaBoxWidth, 7, 2, 2);
    doc.setFontSize(9);
    doc.text("Bill No:", poyaBoxX + 2, billBoxY + 5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(`${order.BillNo}`, poyaBoxX + 20, billBoxY + 5);

    // Working Hours Strip
    const stripY = 50;
    doc.setFillColor(230, 230, 230);
    doc.rect(margin, stripY, pageWidth - (margin * 2), 6, "F");
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text("Working Weekdays & Saturday 8.00 am to 6.00 pm Sunday 9.00 am to 5.00 pm", pageWidth / 2, stripY + 4, { align: "center" });

    // --- Middle Section: Customer Details (Left) vs Service Grid (Right) ---
    const midSectionY = stripY + 12;
    const rightColStart = 135;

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

    // 2. Customer Details (Left Side)
    const formWidthEnd = rightColStart - 5;

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");

    const lineSpacing = 7;
    let currentY = midSectionY + 2;

    // Row 1: Date & Name
    doc.text("Date:", margin, currentY);
    doc.text(`${order.Date || ''}`, margin + 20, currentY);
    doc.line(margin + 20, currentY + 1, margin + 55, currentY + 1);

    doc.text("Name:", margin + 60, currentY);
    let safeName = order.CustomerName || "";
    if (safeName.length > 25) safeName = safeName.substring(0, 25) + "...";
    doc.text(`${safeName}`, margin + 72, currentY);
    doc.line(margin + 72, currentY + 1, formWidthEnd, currentY + 1);

    currentY += lineSpacing;

    // Row 2: Delivery Date & Time
    doc.text("Delivery Date:", margin, currentY);
    doc.text(`${order.DeliveryTime || order.actualDeliveryDate || ''}`, margin + 22, currentY);
    doc.line(margin + 22, currentY + 1, margin + 65, currentY + 1);

    doc.text("Time:", margin + 70, currentY);
    doc.line(margin + 80, currentY + 1, formWidthEnd, currentY + 1);

    currentY += lineSpacing;

    // Row 3: Telephone & Address
    doc.text("Tel. No.:", margin, currentY);
    doc.text(`${order.Telephone || ''}`, margin + 15, currentY);
    doc.line(margin + 15, currentY + 1, formWidthEnd, currentY + 1);

    if (order.Address) {
      currentY += lineSpacing;
      doc.text("Address:", margin, currentY);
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
      theme: 'grid',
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
      }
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

    const totalVal = (parseFloat(order.Balance || 0) + parseFloat(order.Advance || 0)).toFixed(2);
    const advVal = parseFloat(order.Advance || 0).toFixed(2);
    const balVal = parseFloat(order.Balance || 0).toFixed(2);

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
      JsBarcode(canvas, String(order.BillNo), {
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

    // Conditions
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

    doc.setFont("helvetica", "italic");
    const footerText = "The garment/linen would be handed over to person who produces this receipt.";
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

  // --- Table Actions ---

  const handleEdit = (order) => {
    setEditingOrder({ ...order });
    setIsEditModalOpen(true);
  };

  const handleCancelEdit = () => {
    setIsEditModalOpen(false);
    setEditingOrder(null);
  };

  const handleEditInputChange = (e) => {
    const { name, value } = e.target;
    setEditingOrder((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveEdit = async () => {
    try {
      // Ensure numeric values
      const payload = {
        ...editingOrder,
        customerPayment: parseFloat(editingOrder.customerPayment || 0),
        Balance: parseFloat(editingOrder.Balance || 0),
        Advance: parseFloat(editingOrder.Advance || 0)
      };

      await axios.put(`${API_URL}/orders/${editingOrder.BillNo}`, payload, { withCredentials: true });

      alert("Order updated successfully.");
      setIsEditModalOpen(false);
      setEditingOrder(null);
      fetchDeliveredOrders();
    } catch (err) {
      console.error("Error saving edit:", err);
      alert("Error updating order.");
    }
  };

  const handleDelete = async (billNo) => {
    if (!window.confirm("Are you sure?")) return;
    try {
      await axios.delete(`${API_URL}/orders/${billNo}`, { withCredentials: true });
      fetchDeliveredOrders();
      if (foundOrder && foundOrder.BillNo === billNo) {
        setFoundOrder(null);
      }
    } catch (err) {
      console.error(err);
      alert("Error deleting.");
    }
  };

  const markPending = async (billNo) => {
    if (!window.confirm("Mark this order as Pending (Not Delivered)?")) return;
    try {
      // Get current order data first ideally, but here we just flip status
      // We need to send full object for the PUT usually in this specific backend imp:
      const res = await axios.get(`${API_URL}/orders/${billNo}`, { withCredentials: true });
      const original = res.data;

      const payload = {
        ...original,
        Status: 'processing', // or 'complete'
        isDelivered: false,
        actualDeliveryDate: null,
        customerPayment: null
      };

      await axios.put(`${API_URL}/orders/${billNo}`, payload, { withCredentials: true });
      alert("Order marked as Pending.");
      fetchDeliveredOrders();
      if (foundOrder && foundOrder.BillNo === billNo) setFoundOrder(null);
    } catch (err) {
      console.error(err);
      alert("Error updating status.");
    }
  };

  // Generate Monthly Report
  const generateMonthlyReport = () => {
    // Filter orders for the selected month/year
    const monthOrders = deliveredOrders.filter(order => {
      const orderDate = new Date(order.actualDeliveryDate);
      return orderDate.getMonth() + 1 === reportMonth && orderDate.getFullYear() === reportYear;
    });

    if (monthOrders.length === 0) {
      alert(`No orders found for ${getMonthName(reportMonth)} ${reportYear}`);
      return;
    }

    const doc = new jsPDF();

    // Header
    doc.setFontSize(22);
    doc.setTextColor(20, 40, 80);
    doc.text("GAMMA LAUNDRY", 105, 15, null, null, "center");
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(`Monthly Performance Report: ${getMonthName(reportMonth)} ${reportYear}`, 105, 25, null, null, "center");

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100);
    doc.text(`Report Generation Date: ${new Date().toLocaleDateString()}`, 105, 32, null, null, "center");
    doc.line(10, 38, 200, 38);

    // Summary Statistics
    const totalOrders = monthOrders.length;
    const totalRevenue = monthOrders.reduce((sum, o) => sum + (parseFloat(o.Total) || 0), 0);
    const totalCollected = monthOrders.reduce((sum, o) => sum + (parseFloat(o.PaidAmount) || 0), 0);
    const totalOutstanding = monthOrders.reduce((sum, o) => sum + (parseFloat(o.Balance) || 0), 0);
    const totalAdvance = monthOrders.reduce((sum, o) => sum + (parseFloat(o.Advance) || 0), 0);

    doc.setTextColor(0);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Business Performance Summary", 14, 48);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`Total Orders Delivered:`, 14, 56);
    doc.text(`${totalOrders}`, 70, 56);

    doc.text(`Total Revenue (Gross):`, 14, 62);
    doc.text(`Rs. ${totalRevenue.toFixed(2)}`, 70, 62);

    doc.text(`Total Advance Collected:`, 14, 68);
    doc.text(`Rs. ${totalAdvance.toFixed(2)}`, 70, 68);

    doc.text(`Total Collection (Net):`, 14, 74);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0, 128, 0);
    doc.text(`Rs. ${totalCollected.toFixed(2)}`, 70, 74);
    doc.setTextColor(0);

    doc.setFont("helvetica", "normal");
    doc.text(`Total Outstanding (Due):`, 14, 80);
    doc.setTextColor(200, 0, 0);
    doc.text(`Rs. ${totalOutstanding.toFixed(2)}`, 70, 80);
    doc.setTextColor(0);

    // Orders Table
    const tableData = monthOrders.map(order => [
      order.BillNo,
      order.CustomerName,
      order.PaymentMethod || "N/A",
      order.actualDeliveryDate,
      `Rs. ${order.Advance.toFixed(2)}`,
      `Rs. ${order.PaidAmount.toFixed(2)}`,
      `Rs. ${order.Total.toFixed(2)}`,
      `Rs. ${order.Balance.toFixed(2)}`
    ]);

    autoTable(doc, {
      startY: 90,
      head: [['Bill No', 'Customer', 'Method', 'Delivery', 'Advance', 'Paid', 'Total', 'Balance']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [41, 128, 185], fontSize: 9 },
      bodyStyles: { fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 20 },
        1: { cellWidth: 40 },
        2: { cellWidth: 15 },
        3: { cellWidth: 25, halign: 'right' },
        4: { cellWidth: 20, halign: 'right' },
        5: { cellWidth: 20, halign: 'right' },
        6: { cellWidth: 20, halign: 'right' },
        7: { cellWidth: 20, halign: 'right' }
      }
    });

    const finalY = doc.lastAutoTable.finalY + 20;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.text("End of report. All figures are based on delivered orders only.", 105, finalY, { align: "center" });

    // Hardware Print Support
    const pdfData = doc.output('bloburl');
    const printWindow = window.open(pdfData, '_blank');
    if (printWindow) {
      printWindow.onload = () => {
        printWindow.print();
      };
    } else {
      doc.save(`Monthly_Report_${getMonthName(reportMonth)}_${reportYear}.pdf`);
    }
  };

  // Helper function to get month name
  const getMonthName = (month) => {
    const months = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];
    return months[month - 1];
  };


  return (
    <div className="max-w-7xl mx-auto">
      <h2 className="text-3xl font-bold text-slate-800 mb-8 w-full text-center md:text-left">
        Delivery Management
      </h2>

      {/* Process Section */}
      <div className="mb-8 p-8 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl shadow-sm border border-blue-100">
        <h2 className="text-xl font-bold text-blue-800 mb-6 flex items-center gap-3">
          <span>Process New Delivery</span>
        </h2>

        {/* Due Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-4 rounded-xl border border-red-100 shadow-sm flex justify-between items-center">
            <div>
              <p className="text-gray-500 text-sm">Overdue / Old</p>
              <h3 className="text-2xl font-bold text-red-600">{dueStats.overdue}</h3>
            </div>
            <div className="p-2 bg-red-50 rounded-lg text-red-500"><Clock size={24} /></div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-blue-100 shadow-sm flex justify-between items-center">
            <div>
              <p className="text-gray-500 text-sm">Due Today</p>
              <h3 className="text-2xl font-bold text-blue-600">{dueStats.today}</h3>
            </div>
            <div className="p-2 bg-blue-50 rounded-lg text-blue-500"><ListOrdered size={24} /></div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-indigo-100 shadow-sm flex justify-between items-center">
            <div>
              <p className="text-gray-500 text-sm">Due Tomorrow</p>
              <h3 className="text-2xl font-bold text-indigo-600">{dueStats.tomorrow}</h3>
            </div>
            <div className="p-2 bg-indigo-50 rounded-lg text-indigo-500"><Truck size={24} /></div>
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <input
            type="text"
            value={billNoInput}
            onChange={(e) => setBillNoInput(e.target.value)}
            placeholder="Enter Bill Number (e.g. 1001)"
            className="flex-1 p-3 rounded-lg border border-blue-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <button
            onClick={handleSearchOrder}
            disabled={loadingSearch}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center gap-2 justify-center"
          >
            {loadingSearch ? <Loader className="animate-spin" size={20} /> : <Search size={20} />}
            <span>Find Order</span>
          </button>
        </div>

        {foundOrder && (
          <div className="space-y-4">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-indigo-100 animate-in fade-in slide-in-from-top-4">
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-lg font-bold text-indigo-900 flex items-center gap-2">
                  <ReceiptText size={20} />
                  Job #{foundOrder.BillNo}
                </h3>
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${foundOrder.isDelivered ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                  {foundOrder.isDelivered ? 'Delivered' : 'Pending'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 text-sm text-gray-600 mb-6">
                <p><strong>Customer:</strong> {foundOrder.CustomerName}</p>
                <p><strong>Contact:</strong> {foundOrder.Telephone}</p>
                <p><strong>Order Date:</strong> {foundOrder.Date}</p>
                <p><strong>Service:</strong> {foundOrder.ServiceType}</p>
                <p><strong>Total Amount:</strong> <span className="text-gray-900 font-bold">Rs. {foundOrder.Total}</span></p>
                <p><strong>Balance Due:</strong> <span className="text-red-600 font-bold">Rs. {foundOrder.Balance}</span></p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-indigo-100 border-t border-gray-100 pt-6 space-y-6">
              {/* Items List for Partial Delivery */}
              <div className="mb-6">
                <h4 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                  <ListOrdered size={18} /> Select Items to Deliver
                </h4>
                <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                  {itemsDeliveryState.length === 0 ? (
                    <p className="text-gray-400 italic">No items in this order.</p>
                  ) : (
                    <>
                      <div className="flex items-center mb-2">
                        <input
                          type="checkbox"
                          checked={itemsDeliveryState.every(i => i.isDelivered)}
                          onChange={e => {
                            const checked = e.target.checked;
                            setItemsDeliveryState(itemsDeliveryState.map(i => ({
                              ...i,
                              isDelivered: checked,
                              // If delivering everything, everything must be ready
                              isReady: checked ? true : i.isReady
                            })));
                          }}
                          className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500 border-gray-300"
                        />
                        <span className="ml-2 text-sm font-medium">Select All</span>
                      </div>
                      <ul className="space-y-2">
                        {itemsDeliveryState.map((item, idx) => (
                          <li key={idx} className={`flex items-center justify-between p-3 rounded-md border text-sm ${item.isDelivered ? 'bg-green-50 border-green-200' : 'bg-white border-gray-200'}`}>
                            <div className="flex items-center gap-3">
                              <input
                                type="checkbox"
                                checked={item.isDelivered || false}
                                disabled={!item.isReady && !item.isDelivered}
                                onChange={() => toggleItemDelivery(idx)}
                                className={`w-5 h-5 rounded text-blue-600 focus:ring-blue-500 border-gray-300 ${!item.isReady && !item.isDelivered ? 'cursor-not-allowed opacity-50' : ''}`}
                              />
                              <div>
                                <span className={`font-medium ${item.isDelivered ? 'text-green-800' : 'text-gray-700'}`}>{item.item || item.name || item.Items || "Unknown Item"}</span>
                                <div className="flex items-center gap-2 mt-1">
                                  <button
                                    onClick={() => toggleItemReady(idx)}
                                    disabled={item.isDelivered}
                                    className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase transition-colors ${item.isReady
                                      ? 'bg-blue-100 text-blue-700 hover:bg-yellow-100 hover:text-yellow-700'
                                      : 'bg-gray-100 text-gray-500 hover:bg-blue-600 hover:text-white'}`}
                                  >
                                    {item.isReady ? '✓ Ready' : 'Mark Ready'}
                                  </button>
                                  {item.isDelivered && <span className="text-[9px] px-1.5 py-0.5 bg-green-100 text-green-700 font-bold rounded uppercase">Delivered</span>}
                                </div>
                                {item.color && item.color !== 'None' && <span className="text-xs text-gray-500 ml-2">({item.color})</span>}
                                <div className="text-xs text-gray-400 mt-0.5">{item.service || item.serviceName}</div>
                                <div className="text-xs text-blue-700 font-semibold">Price: Rs. {item.price || item.InitialWeightPrice || 0}</div>
                              </div>
                            </div>
                            {item.isDelivered && <span className="text-xs font-bold text-green-600 px-2 py-1 bg-green-100 rounded-full">Ready/Delivered</span>}
                          </li>
                        ))}
                      </ul>
                      <div className="mt-4 text-right text-lg font-bold text-blue-800">
                        Total for Selected Items: Rs. {
                          (() => {
                            const selectedTotal = itemsDeliveryState
                              .filter(i => i.isDelivered)
                              .reduce((sum, i) => sum + (parseFloat(i.price || i.InitialWeightPrice || 0) * (i.quantity || 1)), 0);
                            const advance = parseFloat(foundOrder?.advance || 0);
                            return selectedTotal > advance ? (selectedTotal - advance).toFixed(2) : '0.00';
                          })()
                        }
                        <span className="block text-xs text-gray-500 font-normal">(Advance subtracted)</span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Delivery Date</label>
                  <input
                    type="date"
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                  <div className="mt-2 text-green-700 font-semibold">
                    Advance Paid: Rs. {foundOrder?.advance || 0}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Collect Payment (Rs.)</label>
                  <input
                    type="number"
                    value={customerPayment}
                    onChange={(e) => setCustomerPayment(e.target.value)}
                    placeholder="Amount receiving now"
                    className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                  <div className="mt-2 text-blue-700 font-semibold">
                    Balance to Give Customer: Rs. {
                      (() => {
                        const selectedTotal = itemsDeliveryState
                          .filter(i => i.isDelivered)
                          .reduce((sum, i) => sum + (parseFloat(i.price || i.InitialWeightPrice || 0) * (i.quantity || 1)), 0);
                        const advance = parseFloat(foundOrder?.Advance || 0);
                        const payment = parseFloat(customerPayment) || 0;
                        const due = selectedTotal - advance;
                        const balance = payment - (due > 0 ? due : 0);
                        return balance > 0 ? balance : 0;
                      })()
                    }
                  </div>
                </div>
              </div>

              {/* Payment Method Selection */}
              <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-100 flex flex-col md:flex-row items-center gap-4">
                <span className="text-sm font-bold text-indigo-900 uppercase tracking-wider">Payment Method:</span>
                <div className="flex gap-2">
                  {["Cash", "Card", "Online"].map(method => (
                    <button
                      key={method}
                      onClick={() => setPaymentMethod(method)}
                      className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${paymentMethod === method ? 'bg-indigo-600 text-white shadow-md scale-105' : 'bg-white text-indigo-600 border border-indigo-200 hover:bg-indigo-100'}`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={handleProcessDelivery}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
              >
                <CheckCircle size={20} />
                Update Order Status
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Table Section */}
      <div className="bg-white shadow-lg rounded-2xl overflow-hidden border border-gray-100">
        <div className="px-6 py-5 border-b border-gray-100 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-gray-50/50">
          <div className="flex items-center gap-4">
            <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <CheckCircle size={20} className="text-green-600" />
              Delivered Orders History
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">Filter Date:</span>
              <input
                type="date"
                className="text-xs border rounded p-1"
                value={dateRange.start}
                onChange={e => setDateRange({ ...dateRange, start: e.target.value })}
              />
              <span className="text-gray-400">-</span>
              <input
                type="date"
                className="text-xs border rounded p-1"
                value={dateRange.end}
                onChange={e => setDateRange({ ...dateRange, end: e.target.value })}
              />
            </div>
          </div>

          {/* Monthly Report Selector */}
          <div className="flex items-center gap-3 bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-sm">
            <span className="text-sm font-medium text-gray-700">Monthly Report:</span>
            <select
              value={reportMonth}
              onChange={(e) => setReportMonth(parseInt(e.target.value))}
              className="text-sm border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value={1}>January</option>
              <option value={2}>February</option>
              <option value={3}>March</option>
              <option value={4}>April</option>
              <option value={5}>May</option>
              <option value={6}>June</option>
              <option value={7}>July</option>
              <option value={8}>August</option>
              <option value={9}>September</option>
              <option value={10}>October</option>
              <option value={11}>November</option>
              <option value={12}>December</option>
            </select>
            <input
              type="number"
              value={reportYear}
              onChange={(e) => setReportYear(parseInt(e.target.value))}
              min="2020"
              max="2099"
              className="text-sm border border-gray-300 rounded px-2 py-1 w-20 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              onClick={generateMonthlyReport}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-1.5 rounded-lg flex items-center gap-2 font-medium transition-colors shadow-sm"
              title="Generate Monthly Report"
            >
              <Printer size={16} />
              <span>Generate</span>
            </button>
          </div>
        </div>

        {loadingOrders ? (
          <div className="p-12 text-center text-gray-500">Loading history...</div>
        ) : filteredDeliveredOrders.length === 0 ? (
          <div className="p-12 text-center text-gray-500">No delivered orders yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Bill No</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Customer</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Phone</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Method</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Items Summary</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Delivered On</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Advance</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Paid</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Total</th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredDeliveredOrders.map((order) => (
                  <tr key={order.BillNo} className="hover:bg-gray-50">
                    <td className="px-6 py-4 font-medium text-gray-900">#{order.BillNo}</td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900">{order.CustomerName}</div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {order.Telephone || "N/A"}
                    </td>
                    <td className="px-6 py-4 text-sm font-bold text-gray-500">
                      <div className="flex flex-col gap-1">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] uppercase font-bold tracking-wider w-fit ${order.PaymentMethod === 'Cash' ? 'bg-green-100 text-green-700' : order.PaymentMethod === 'Card' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
                          {order.PaymentMethod}
                        </span>
                        {order.ServiceType && (
                          <span className={`px-2 py-0.5 rounded-md text-[9px] uppercase font-bold tracking-tighter w-fit border ${order.ServiceType.toLowerCase().includes('dry') ? 'bg-orange-50 text-orange-600 border-orange-200' : order.ServiceType.toLowerCase().includes('wash') ? 'bg-blue-50 text-blue-600 border-blue-200' : 'bg-gray-50 text-gray-600 border-gray-200'}`}>
                            {order.ServiceType}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs text-gray-500 flex flex-wrap gap-1">
                        {order.Items && order.Items.length > 0 ? (
                          order.Items.slice(0, 2).map((item, i) => (
                            <span key={i} className="bg-gray-100 px-1.5 py-0.5 rounded border border-gray-200">
                              {item.item || item.name || item.Items || "Item"} ({item.quantity})
                            </span>
                          ))
                        ) : "-"}
                        {order.Items && order.Items.length > 2 && <span className="text-gray-400">+{order.Items.length - 2} more</span>}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">{order.actualDeliveryDate}</td>
                    <td className="px-6 py-4 text-sm text-blue-600 font-medium">Rs. {order.Advance || 0}</td>
                    <td className="px-6 py-4 text-sm text-green-600 font-medium">Rs. {order.PaidAmount || 0}</td>
                    <td className="px-6 py-4 text-sm text-gray-900 font-bold">Rs. {order.Total}</td>
                    <td className="px-6 py-4 text-right flex justify-end gap-2">
                      <button onClick={() => generateBill(order)} className="text-gray-500 hover:text-blue-600 p-1.5 hover:bg-blue-50 rounded-lg transition-colors" title="Print Bill"><Printer size={18} /></button>
                      <button onClick={() => handleEdit(order)} className="text-blue-600 hover:text-blue-800 p-1.5 hover:bg-blue-50 rounded-lg transition-colors" title="Edit"><Pencil size={18} /></button>
                      <button onClick={() => markPending(order.BillNo)} className="text-orange-500 hover:text-orange-700 p-1.5 hover:bg-orange-50 rounded-lg transition-colors" title="Mark Pending"><RefreshCcw size={18} /></button>
                      <button onClick={() => handleDelete(order.BillNo)} className="text-red-500 hover:text-red-700 p-1.5 hover:bg-red-50 rounded-lg transition-colors" title="Delete"><Trash2 size={18} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {/* Edit Order Modal */}
      {
        isEditModalOpen && editingOrder && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-200">
              <div className="bg-indigo-600 px-6 py-4 flex justify-between items-center text-white">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <Pencil size={20} />
                  Edit Order #{editingOrder.BillNo}
                </h3>
                <button onClick={handleCancelEdit} className="text-white/80 hover:text-white transition-colors">
                  <XCircle size={24} />
                </button>
              </div>

              <div className="p-6 max-h-[80vh] overflow-y-auto">
                {/* Customer Info Section */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Customer Name</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"><ReceiptText size={16} /></span>
                      <input
                        type="text"
                        name="CustomerName"
                        value={editingOrder.CustomerName}
                        onChange={handleEditInputChange}
                        className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Phone Number</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"><Phone size={16} /></span>
                      <input
                        type="text"
                        name="Telephone"
                        value={editingOrder.Telephone}
                        onChange={handleEditInputChange}
                        className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all text-sm"
                      />
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Delivery Address</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"><MapPin size={16} /></span>
                      <input
                        type="text"
                        name="Address"
                        value={editingOrder.Address || ""}
                        onChange={handleEditInputChange}
                        className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Items Summary (Read Only in this view) */}
                <div className="mb-6 p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <h4 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
                    <ListOrdered size={16} /> Items in Order
                  </h4>
                  <div className="space-y-2">
                    {editingOrder.Items && editingOrder.Items.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center text-xs bg-white p-2 rounded border border-gray-100 italic">
                        <span>{item.item || item.name || item.Items} {item.color && `(${item.color})`} x {item.quantity}</span>
                        <span className="font-bold text-indigo-600">Rs. {(parseFloat(item.price || item.InitialWeightPrice || 0) * (item.quantity || 1)).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Payment Section */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 bg-indigo-50/50 rounded-xl border border-indigo-100 mb-6">
                  <div>
                    <label className="block text-xs font-bold text-indigo-900 uppercase tracking-wider mb-2">Payment Method</label>
                    <div className="flex gap-2">
                      {["Cash", "Card", "Online"].map(method => (
                        <button
                          key={method}
                          onClick={() => setEditingOrder(prev => ({ ...prev, PaymentMethod: method }))}
                          className={`flex-1 flex flex-col items-center gap-1 py-2 rounded-lg border transition-all text-[10px] font-bold ${editingOrder.PaymentMethod === method ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg scale-105' : 'bg-white text-indigo-600 border-indigo-100 hover:bg-indigo-50'}`}
                        >
                          {method === 'Cash' && <Banknote size={16} />}
                          {method === 'Card' && <CreditCard size={16} />}
                          {method === 'Online' && <Globe size={16} />}
                          {method}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Order Total:</span>
                      <span className="font-bold text-gray-900">Rs. {parseFloat(editingOrder.Total || 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Advance Paid:</span>
                      <span className="font-bold text-blue-600">Rs. {parseFloat(editingOrder.Advance || 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center pt-2 border-t border-indigo-100">
                      <span className="text-sm font-bold text-gray-700">Paid Amount:</span>
                      <div className="relative w-32">
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs">Rs.</span>
                        <input
                          type="number"
                          name="PaidAmount"
                          value={editingOrder.PaidAmount || 0}
                          onChange={(e) => {
                            const paid = parseFloat(e.target.value) || 0;
                            const total = parseFloat(editingOrder.Total || 0);
                            const advance = parseFloat(editingOrder.Advance || 0);
                            const coll = paid - advance;
                            setEditingOrder(prev => ({
                              ...prev,
                              PaidAmount: paid,
                              customerPayment: coll,
                              Balance: total - paid
                            }));
                          }}
                          className="w-full pl-8 pr-2 py-1 bg-white border border-gray-300 rounded focus:ring-2 focus:ring-indigo-500 text-sm font-bold text-right"
                        />
                      </div>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500 font-medium">New Balance:</span>
                      <span className={`font-bold ${editingOrder.Balance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                        Rs. {Math.max(0, parseFloat(editingOrder.Balance || 0)).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 bg-gray-50 flex gap-3">
                <button
                  onClick={handleCancelEdit}
                  className="flex-1 py-3 px-4 bg-white border border-gray-200 text-gray-600 rounded-xl font-bold hover:bg-gray-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveEdit}
                  className="flex-[2] py-3 px-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
                >
                  <Save size={20} />
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        )
      }
    </div >
  );
}