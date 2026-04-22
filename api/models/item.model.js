const db = require("../database/database.js");

// Helper to map frontend keys to DB columns if needed, 
// but we will try to align them closer in the controller.

exports.create = (itemData, result) => {
  const sql = `INSERT INTO items (
    name, category, 
    wash_dry, dry_clean_5d, dry_clean_3d, dry_clean_1d, dry_clean_express,
    ironing, press_express, press_normal,
    initial_weight, initial_price, extra_weight_price
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

  const params = [
    itemData.name,
    itemData.category,
    itemData.wash_dry || 0,
    itemData.dry_clean_5d || 0,
    itemData.dry_clean_3d || 0,
    itemData.dry_clean_1d || 0,
    itemData.dry_clean_express || 0,
    itemData.ironing || 0,
    itemData.press_express || 0,
    itemData.press_normal || 0,
    itemData.initial_weight || 0,
    itemData.initial_price || 0,
    itemData.extra_weight_price || 0
  ];

  db.run(sql, params, function (err) {
    if (err) {
      console.error("Error creating item:", err.message);
      result(err, null);
      return;
    }
    result(null, { id: this.lastID, ...itemData });
  });
};

exports.findAllByCategory = (category, result) => {
  // STRICT separation: Only return items matching the exact category
  // If category is 'all' (internal use only perhaps), return all.
  let sql = "SELECT * FROM items";
  let params = [];

  if (category && category !== 'all') {
    sql += " WHERE category = ?";
    params.push(category);
  }

  db.all(sql, params, (err, rows) => {
    if (err) {
      console.error("Error finding items:", err.message);
      result(err, null);
      return;
    }
    result(null, rows);
  });
};

exports.update = (id, itemData, result) => {
  const sql = `UPDATE items SET 
    name = ?, category = ?,
    wash_dry = ?, dry_clean_5d = ?, dry_clean_3d = ?, dry_clean_1d = ?, dry_clean_express = ?,
    ironing = ?, press_express = ?, press_normal = ?,
    initial_weight = ?, initial_price = ?, extra_weight_price = ?
    WHERE id = ?`;

  const params = [
    itemData.name,
    itemData.category,
    itemData.wash_dry || 0,
    itemData.dry_clean_5d || 0,
    itemData.dry_clean_3d || 0,
    itemData.dry_clean_1d || 0,
    itemData.dry_clean_express || 0,
    itemData.ironing || 0,
    itemData.press_express || 0,
    itemData.press_normal || 0,
    itemData.initial_weight || 0,
    itemData.initial_price || 0,
    itemData.extra_weight_price || 0,
    id
  ];

  db.run(sql, params, function (err) {
    if (err) {
      console.error("Error updating item:", err.message);
      result(err, null);
      return;
    }
    if (this.changes === 0) {
      result({ kind: "not_found" }, null);
      return;
    }
    result(null, { id: id, ...itemData });
  });
};

exports.remove = (id, result) => {
  const sql = "DELETE FROM items WHERE id = ?";
  db.run(sql, [id], function (err) {
    if (err) {
      console.error("Error deleting item:", err.message);
      result(err, null);
      return;
    }
    if (this.changes === 0) {
      result({ kind: "not_found" }, null);
      return;
    }
    result(null, { message: "Item deleted successfully" });
  });
};
