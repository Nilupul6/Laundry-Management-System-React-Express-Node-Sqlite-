const express = require("express");
const router = express.Router();
const controller = require("../controllers/order.controller.js");
const authMiddleware = require("../middleware/auth.middleware.js");

// All order routes are protected and require a valid token
router.use(authMiddleware.isLoggedIn);

// POST /api/orders/
// Create a new order
// POST /api/orders/
// Create a new order
// Protected: Admin and Cashier Only (Worker cannot generate orders)
router.post("/", authMiddleware.checkRole(['admin', 'cashier']), controller.createOrder);

// GET /api/orders/
// Get all ACTIVE orders
router.get("/", controller.getAllOrders);

// GET /api/orders/deleted
// Get all DELETED orders
// Protected: Admin Only (Presumably)
router.get("/deleted", authMiddleware.checkRole(['admin']), controller.getDeletedOrders);

// GET /api/orders/:billNo
// Get a single order by BillNo
router.get("/:billNo", controller.getOrderByBillNo);

// PUT /api/orders/:billNo
// Update an order by BillNo
// PUT /api/orders/:billNo
// Update an order by BillNo
// Protected: All roles can access (Worker only updates status), but authentication required.
// Ideally, logic inside controller should restrict fields based on role.
router.put("/:billNo", authMiddleware.checkRole(['admin', 'cashier', 'worker']), controller.updateOrder);

// DELETE /api/orders/:billNo
// Delete an order by BillNo (Soft delete)
// Protected: Admin Only
router.delete("/:billNo", authMiddleware.checkRole(['admin']), controller.deleteOrder);

// PUT /api/orders/:billNo/restore
// Restore a deleted order
// Protected: Admin Only
router.put("/:billNo/restore", authMiddleware.checkRole(['admin']), controller.restoreOrder);

module.exports = router;
