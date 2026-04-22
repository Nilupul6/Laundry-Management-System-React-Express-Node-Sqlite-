const sqlite3 = require("sqlite3").verbose();
const bcrypt = require("bcryptjs");
const path = require("path");

// Connect to or create a database file
const DBSOURCE = path.resolve(__dirname, "../laundry.db");

const db = new sqlite3.Database(DBSOURCE, (err) => {
  if (err) {
    console.error(err.message);
    throw err;
  } else {
    console.log("Connected to the SQLite database.");

    db.serialize(() => {
      // --- 1. User Table (Admin/Staff) ---
      db.run(
        `CREATE TABLE IF NOT EXISTS user (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT UNIQUE,
          password TEXT,
          role TEXT DEFAULT 'worker'
        )`,
        (err) => {
          if (err) {
            console.error("Error creating user table:", err.message);
          } else {
            // --- MIGRATION: Attempt to add 'role' column if it doesn't exist ---
            // This is for existing databases that were created before this update.
            // If the column already exists, this will fail harmlessly.
            const migrationSql = "ALTER TABLE user ADD COLUMN role TEXT DEFAULT 'worker'";
            db.run(migrationSql, (err) => {
              // Ignore error (likely "duplicate column name")
            });

            // --- Default Admin Creation ---
            const defaultAdmin = "admin";
            const defaultPass = "admin123";
            const defaultRole = "admin";

            db.get(
              "SELECT * FROM user WHERE username = ?",
              [defaultAdmin],
              (err, row) => {
                if (!row) {
                  const hash = bcrypt.hashSync(defaultPass, 10);
                  db.run(
                    "INSERT INTO user (username, password, role) VALUES (?, ?, ?)",
                    [defaultAdmin, hash, defaultRole],
                    (err) => {
                      if (!err) console.log("Default admin account created.");
                    }
                  );
                } else {
                  // Ensure existing admin has admin role
                  if (!row.role || row.role !== 'admin') {
                    db.run("UPDATE user SET role = 'admin' WHERE username = ?", [defaultAdmin]);
                  }
                }
              }
            );
          }
        }
      );

      // --- 2. Items Table (Unified) ---
      // Categories: 'gents', 'ladies', 'common'
      db.run(
        `CREATE TABLE IF NOT EXISTS items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          category TEXT NOT NULL,
          
          -- Piece-Based Prices (Gents/Ladies) --
          wash_dry REAL DEFAULT 0,
          dry_clean_5d REAL DEFAULT 0,
          dry_clean_3d REAL DEFAULT 0,
          dry_clean_1d REAL DEFAULT 0,
          dry_clean_express REAL DEFAULT 0,
          ironing REAL DEFAULT 0,
          press_express REAL DEFAULT 0,
          press_normal REAL DEFAULT 0,

          -- Weight-Based Prices (Common) --
          initial_weight REAL DEFAULT 0,
          initial_price REAL DEFAULT 0,
          extra_weight_price REAL DEFAULT 0
        )`,
        (err) => {
          if (err) console.error("Error creating items table:", err.message);
        }
      );

      // --- 3. Orders Table ---
      db.run(
        `CREATE TABLE IF NOT EXISTS orders (
          bill_no TEXT PRIMARY KEY,
          date TEXT,
          customer_name TEXT,
          telephone TEXT,
          address TEXT,
          service_type TEXT,
          delivery_time TEXT,
          items TEXT, -- JSON string
          advance REAL,
          balance REAL,
          status TEXT DEFAULT 'pending', -- pending, partial completed, completed, partial delivered, delivered
          is_delivered BOOLEAN DEFAULT 0,
          actual_delivery_date TEXT,
          customer_payment REAL,
          payment_method TEXT,
          is_deleted BOOLEAN DEFAULT 0
        )`,
        (err) => {
          if (err) {
            console.error("Error creating orders table:", err.message);
          } else {
            // Migration for existing databases
            db.run("ALTER TABLE orders ADD COLUMN payment_method TEXT", (err) => {
              // Ignore error if column already exists
            });
            // Migration for is_deleted
            db.run("ALTER TABLE orders ADD COLUMN is_deleted BOOLEAN DEFAULT 0", (err) => {
              // Ignore error if column already exists
            });
          }
        }
      );

      // --- 4. Counters Table (For Bill Numbers) ---
      db.run(
        `CREATE TABLE IF NOT EXISTS counters (
          name TEXT PRIMARY KEY,
          value INTEGER
        )`,
        (err) => {
          if (err) {
            console.error("Error creating counters table:", err.message);
          } else {
            // Initialize 'billNo' counter if not exists
            db.get("SELECT value FROM counters WHERE name = 'billNo'", (err, row) => {
              if (!row) {
                db.run("INSERT INTO counters (name, value) VALUES ('billNo', 1000)");
              }
            });
          }
        }
      );
    });
  }
});

module.exports = db;
