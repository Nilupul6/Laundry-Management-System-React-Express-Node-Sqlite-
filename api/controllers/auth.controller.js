const User = require("../models/user.model.js");
const bcrypt = require("bcryptjs");

// --- Admin Registration / User Creation ---
// Only admins should be able to call this (middleware will handle protection).
exports.register = (req, res) => {
  const { username, password, role } = req.body;
  if (!username || !password) {
    return res
      .status(400)
      .send({ message: "Username and password are required." });
  }

  // Basic validation for role
  const validRoles = ['admin', 'cashier', 'worker'];
  const userRole = validRoles.includes(role) ? role : 'worker'; // Default to worker if invalid/missing

  const hashedPassword = bcrypt.hashSync(password, 10);

  User.create(username, hashedPassword, userRole, (err, user) => {
    if (err) {
      res.status(500).send({ message: err.message || "Error creating user." });
    } else {
      res
        .status(201)
        .send({ message: `User created successfully with role: ${userRole}!`, userId: user.id });
    }
  });
};

// --- Admin Login (Session-Based) ---
exports.login = (req, res) => {
  const { username, password } = req.body;

  User.findByUsername(username, (err, user) => {
    if (err) {
      return res.status(500).send({ message: err.message });
    }
    if (!user) {
      return res.status(404).send({ message: "User not found." });
    }

    // Compare submitted password with stored hash
    const passwordIsValid = bcrypt.compareSync(password, user.password);
    if (!passwordIsValid) {
      return res.status(401).send({
        message: "Invalid Password!",
      });
    }

    // *** THIS IS THE KEY CHANGE ***
    // Store the user's ID and ROLE in the session to log them in
    req.session.userId = user.id;
    req.session.role = user.role;

    // Send a success response (no token needed)
    res.status(200).send({
      id: user.id,
      username: user.username,
      role: user.role,
      message: "Login successful, session created.",
    });
  });
};

// --- Admin Logout (Session-Based) ---
exports.logout = (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res
        .status(500)
        .send({ message: "Could not log out, please try again." });
    }

    // Clear the cookie from the client
    res.clearCookie("connect.sid");
    res.status(200).send({ message: "Logout successful." });
  });
};

// --- Get All Users (Admin Only) ---
exports.getAllUsers = (req, res) => {
  User.findAll((err, users) => {
    if (err) {
      res.status(500).send({ message: err.message || "Error retrieving users." });
    } else {
      res.send(users);
    }
  });
};

// --- Update User Role (Admin Only) ---
exports.updateUserRole = (req, res) => {
  const { userId, role } = req.body;

  // Validate role
  const validRoles = ['admin', 'cashier', 'worker'];
  if (!validRoles.includes(role)) {
    return res.status(400).send({ message: "Invalid role specified." });
  }

  User.updateRole(userId, role, (err, result) => {
    if (err) {
      res.status(500).send({ message: err.message || "Error updating user role." });
    } else if (result.changes === 0) {
      res.status(404).send({ message: "User not found." });
    } else {
      res.send({ message: "User role updated successfully." });
    }
  });
};
