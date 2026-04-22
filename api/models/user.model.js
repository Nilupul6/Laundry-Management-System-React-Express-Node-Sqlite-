const db = require("../database/database.js");

const User = {};

User.findByUsername = (username, callback) => {
  const sql = "SELECT * FROM user WHERE username = ?";
  db.get(sql, [username], (err, row) => {
    callback(err, row);
  });
};

User.create = (username, hashedPassword, role, callback) => {
  const sql = "INSERT INTO user (username, password, role) VALUES (?, ?, ?)";
  db.run(sql, [username, hashedPassword, role || 'worker'], function (err) {
    callback(err, { id: this.lastID });
  });
};

User.findAll = (callback) => {
  const sql = "SELECT id, username, role FROM user";
  db.all(sql, [], (err, rows) => {
    callback(err, rows);
  });
};

User.updateRole = (userId, newRole, callback) => {
  const sql = "UPDATE user SET role = ? WHERE id = ?";
  db.run(sql, [newRole, userId], function (err) {
    callback(err, { changes: this.changes });
  });
};

module.exports = User;
