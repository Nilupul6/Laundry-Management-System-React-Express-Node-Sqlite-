import React, { forwardRef } from "react";

/**
 * BillPrint component renders the bill layout for printing.
 * Receives `billData` prop containing order details.
 */
const BillPrint = forwardRef(({ billData }, ref) => {
  if (!billData) return null;

  const { form, selectedDate, selectedItems, type, advance, balance, total, dueDate } = billData;

  return (
    <div ref={ref} className="p-8 bg-white text-black font-sans max-w-2xl mx-auto" style={{ width: '100%', minHeight: '100vh' }}>
      {/* Header */}
      <div className="text-center border-b-2 border-gray-800 pb-4 mb-6">
        <h1 className="text-4xl font-extrabold tracking-wider uppercase mb-2">Gamma Laundry</h1>
        <p className="text-sm text-gray-600">123 Laundry Street, Colombo | Tel: 011-2345678</p>
        <p className="text-xs text-gray-500 mt-1">Professional Care for Your Clothes</p>
      </div>

      {/* Bill Info Grid */}
      <div className="grid grid-cols-2 gap-x-8 gap-y-2 mb-8 text-sm">
        <div>
          <span className="font-bold text-gray-600 uppercase text-xs">Customer Details:</span>
          <div className="font-bold text-lg">{form.customerName}</div>
          <div>{form.teleNo}</div>
          <div className="text-gray-500">{form.address}</div>
        </div>
        <div className="text-right">
          <div className="flex justify-end gap-2 text-sm">
            <span className="font-bold text-gray-600">Date:</span>
            <span>{selectedDate ? new Date(selectedDate).toLocaleDateString() : 'N/A'}</span>
          </div>
          <div className="flex justify-end gap-2 text-sm">
            <span className="font-bold text-gray-600">Due Date:</span>
            <span className="text-red-600 font-bold">{dueDate || 'N/A'}</span>
          </div>
          <div className="mt-2 text-xs uppercase bg-gray-100 inline-block px-2 py-1 rounded">
            Type: {type || 'General'}
          </div>
        </div>
      </div>

      {/* Items Table */}
      <table className="w-full mb-8 border-collapse">
        <thead>
          <tr className="border-b-2 border-gray-800 text-xs uppercase tracking-wide">
            <th className="py-2 text-left">Item</th>
            <th className="py-2 text-center">Service</th>
            <th className="py-2 text-center">Qty</th>
            <th className="py-2 text-right">Price (Rs.)</th>
          </tr>
        </thead>
        <tbody className="text-sm">
          {selectedItems.map((item, idx) => (
            <tr key={idx} className="border-b border-gray-200">
              <td className="py-2 font-medium">
                {item.name || item.Items || item.item || "Unknown Item"}
                {item.color && item.color !== 'None' && <span className="text-xs text-gray-500 ml-1">({item.color})</span>}
              </td>
              <td className="py-2 text-center text-gray-600">{item.serviceName || item.service || "-"}</td>
              <td className="py-2 text-center">{item.quantity}</td>
              <td className="py-2 text-right font-bold ml-4">
                {((item.pricePerUnit || item.price || 0) * (item.quantity || 1)).toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals Section */}
      <div className="flex justify-end">
        <div className="w-1/2 space-y-2 text-sm">
          <div className="flex justify-between py-1 border-b border-gray-100">
            <span className="text-gray-600">Total Amount</span>
            <span className="font-bold">Rs. {total?.toFixed(2)}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-gray-100 text-gray-600">
            <span>Advance Paid</span>
            <span>- Rs. {advance?.toFixed(2)}</span>
          </div>
          <div className="flex justify-between py-2 text-lg font-bold border-t-2 border-gray-800 mt-2">
            <span>Balance Due</span>
            <span>Rs. {balance?.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-12 text-center text-xs text-gray-400 border-t border-gray-200 pt-4">
        <p>Thank you for choosing Gamma Laundry!</p>
        <p>Please check your items before leaving. Goods once delivered cannot be returned.</p>
      </div>

      {/* CSS for printing - hides everything else */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .print-container, .print-container * {
            visibility: visible;
          }
          .print-container {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
        }
      `}</style>
      <div className="print-container hidden"></div>
    </div>
  );
});

export default BillPrint;
