const express = require("express");
const router = express.Router();
const controller = require("../controllers/auth.controller.js");

const { checkRole } = require("../middleware/auth.middleware.js");

// POST /api/auth/login
router.post("/login", controller.login);

// POST /api/auth/register
// Protected: Only existing Admins can create new users
router.post("/register", checkRole(['admin']), controller.register);

// GET /api/auth/users
// Protected: Only Admins can view user list
router.get("/users", checkRole(['admin']), controller.getAllUsers);

// PUT /api/auth/users/role
// Protected: Only Admins can update user roles
router.put("/users/role", checkRole(['admin']), controller.updateUserRole);

module.exports = router;
