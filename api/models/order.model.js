const db = require("../database/database.js");

// --- Helper to get next Bill No ---
const getNextBillNo = (callback) => {
  db.run("BEGIN TRANSACTION");
  db.get("SELECT value FROM counters WHERE name = 'billNo'", (err, row) => {
    if (err) {
      db.run("ROLLBACK");
      return callback(err);
    }
    const nextId = row ? row.value : 1001; // Default start
    db.run("UPDATE counters SET value = value + 1 WHERE name = 'billNo'", (err) => {
      if (err) {
        db.run("ROLLBACK");
        return callback(err);
      }
      db.run("COMMIT");
      callback(null, `B${nextId}`);
    });
  });
};

// --- Create a new order ---
exports.create = (orderData, result) => {
  getNextBillNo((err, billNo) => {
    if (err) {
      console.error("Error generating Bill No:", err.message);
      return result(err, null);
    }

    // Serialize the 'Items' array into a JSON string
    const itemsJson = JSON.stringify(orderData.Items);

    const sql = `INSERT INTO orders (
      bill_no, date, customer_name, telephone, address, 
      service_type, delivery_time, items, advance, balance,
      is_delivered, actual_delivery_date, customer_payment,
      status, payment_method, is_deleted
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`;

    const params = [
      billNo, // Use generated Bill No
      orderData.Date,
      orderData.CustomerName,
      orderData.Telephone,
      orderData.Address,
      orderData.ServiceType,
      orderData.DeliveryTime,
      itemsJson, // Save the stringified JSON
      orderData.Advance,
      orderData.Balance,
      orderData.isDelivered ? 1 : 0, // Boolean to INT
      orderData.actualDeliveryDate,
      orderData.customerPayment,
      orderData.Status || 'pending', // Default status
      orderData.PaymentMethod
    ];

    db.run(sql, params, function (err) {
      if (err) {
        console.error("Error creating order:", err.message);
        result(err, null);
        return;
      }
      result(null, { BillNo: billNo });
    });
  });
};

// --- Find a single order by BillNo ---
exports.findByBillNo = (billNo, result) => {
  const sql = "SELECT * FROM orders WHERE bill_no = ?";
  db.get(sql, [billNo], (err, row) => {
    if (err) {
      console.error("Error finding order:", err.message);
      result(err, null);
      return;
    }
    if (row) {
      // Map back to PascalCase for frontend
      const order = mapRowToOrder(row);
      result(null, order);
    } else {
      result(null, null);
    }
  });
};

// --- Find all ACTIVE orders ---
exports.findAll = (result) => {
  const sql = "SELECT * FROM orders WHERE is_deleted = 0 OR is_deleted IS NULL ORDER BY bill_no DESC";
  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error("Error finding all orders:", err.message);
      result(err, null);
      return;
    }
    const orders = rows.map(mapRowToOrder);
    result(null, orders);
  });
};

// --- Find all DELETED orders ---
exports.findDeleted = (result) => {
  const sql = "SELECT * FROM orders WHERE is_deleted = 1 ORDER BY bill_no DESC";
  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error("Error finding deleted orders:", err.message);
      result(err, null);
      return;
    }
    const orders = rows.map(mapRowToOrder);
    result(null, orders);
  });
};

// --- Update an existing order ---
exports.update = (billNo, orderData, result) => {
  // Serialize the 'Items' array
  const itemsJson = JSON.stringify(orderData.Items);

  const sql = `UPDATE orders SET
    date = ?,
    customer_name = ?,
    telephone = ?,
    address = ?,
    service_type = ?,
    delivery_time = ?,
    items = ?,
    advance = ?,
    balance = ?,
    is_delivered = ?,
    actual_delivery_date = ?,
    customer_payment = ?,
    status = ?,
    payment_method = ?
  WHERE bill_no = ?`;

  const params = [
    orderData.Date,
    orderData.CustomerName,
    orderData.Telephone,
    orderData.Address,
    orderData.ServiceType,
    orderData.DeliveryTime,
    itemsJson,
    orderData.Advance,
    orderData.Balance,
    orderData.isDelivered ? 1 : 0,
    orderData.actualDeliveryDate,
    orderData.customerPayment,
    orderData.Status,
    orderData.PaymentMethod,
    billNo // Last param
  ];

  db.run(sql, params, function (err) {
    if (err) {
      console.error("Error updating order:", err.message);
      result(err, null);
      return;
    }
    if (this.changes === 0) {
      result({ kind: "not_found" }, null);
      return;
    }
    result(null, { message: "Order updated successfully." });
  });
};

// --- Soft Delete an order by BillNo ---
exports.delete = (billNo, result) => {
  const sql = "UPDATE orders SET is_deleted = 1 WHERE bill_no = ?";
  db.run(sql, [billNo], function (err) {
    if (err) {
      console.error("Error deleting order:", err.message);
      result(err, null);
      return;
    }
    if (this.changes === 0) {
      result({ kind: "not_found" }, null);
      return;
    }
    result(null, { message: "Order soft deleted successfully." });
  });
};

// --- Restore a deleted order (Optional, but good practice) ---
exports.restore = (billNo, result) => {
  const sql = "UPDATE orders SET is_deleted = 0 WHERE bill_no = ?";
  db.run(sql, [billNo], function (err) {
    if (err) {
      console.error("Error restoring order:", err.message);
      result(err, null);
      return;
    }
    if (this.changes === 0) {
      result({ kind: "not_found" }, null);
      return;
    }
    result(null, { message: "Order restored successfully." });
  });
};

// Helper function to map DB row (snake_case) to Frontend Object (PascalCase)
function mapRowToOrder(row) {
  return {
    BillNo: row.bill_no,
    Date: row.date,
    CustomerName: row.customer_name,
    Telephone: row.telephone,
    Address: row.address,
    ServiceType: row.service_type,
    DeliveryTime: row.delivery_time,
    Items: JSON.parse(row.items || "[]"),
    Advance: row.advance,
    Balance: row.balance,
    isDelivered: !!row.is_delivered,
    actualDeliveryDate: row.actual_delivery_date,
    customerPayment: row.customer_payment,
    Status: row.status,
    PaymentMethod: row.payment_method,
    isDeleted: !!row.is_deleted
  };
}

module.exports = exports;
