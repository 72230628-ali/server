const express = require("express");
const db = require("../db");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id, name, size_pattern AS sizePattern, custom_sizes AS customSizes FROM categories ORDER BY name ASC"
    );
    res.json(rows);
  } catch (err) {
    console.error("Error getting categories:", err);
    res.status(500).json({ message: "Server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    let { name, sizePattern, customSizes } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Name is required" });
    }

    const allowed = ["TSHIRT", "PANTS", "SHOES", "CUSTOM"];
    if (!sizePattern || !allowed.includes(sizePattern)) {
      sizePattern = "TSHIRT";
    }

    if (sizePattern !== "CUSTOM") {
      customSizes = null;
    } else if (customSizes) {
      customSizes = customSizes
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .join(",");
    }

    const cleanName = name.trim();

    const [result] = await db.query(
      "INSERT INTO categories (name, size_pattern, custom_sizes) VALUES (?, ?, ?)",
      [cleanName, sizePattern, customSizes]
    );

    res.status(201).json({
      id: result.insertId,
      name: cleanName,
      sizePattern,
      customSizes,
    });
  } catch (err) {
    console.error("Error adding category:", err);

    if (err.code === "ER_DUP_ENTRY") {
      return res.status(400).json({ message: "Category already exists" });
    }

    res.status(500).json({ message: "Server error" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    let { name, sizePattern, customSizes } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Name is required" });
    }

    const allowed = ["TSHIRT", "PANTS", "SHOES", "CUSTOM"];
    if (!sizePattern || !allowed.includes(sizePattern)) {
      sizePattern = "TSHIRT";
    }

    if (sizePattern !== "CUSTOM") {
      customSizes = null;
    } else if (customSizes) {
      customSizes = customSizes
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .join(",");
    }

    const cleanName = name.trim();

    const [oldRows] = await db.query(
      "SELECT name FROM categories WHERE id = ?",
      [id]
    );
    if (oldRows.length === 0) {
      return res.status(404).json({ message: "Category not found" });
    }
    const oldName = oldRows[0].name;

    const [result] = await db.query(
      "UPDATE categories SET name = ?, size_pattern = ?, custom_sizes = ? WHERE id = ?",
      [cleanName, sizePattern, customSizes, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Category not found" });
    }

    if (oldName !== cleanName) {
      await db.query("UPDATE products SET category = ? WHERE category = ?", [
        cleanName,
        oldName,
      ]);
    }

    res.json({
      id,
      name: cleanName,
      sizePattern,
      customSizes,
    });
  } catch (err) {
    console.error("Error updating category:", err);

    if (err.code === "ER_DUP_ENTRY") {
      return res.status(400).json({ message: "Category name already exists" });
    }

    res.status(500).json({ message: "Server error" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const [prodRows] = await db.query(
      "SELECT COUNT(*) AS count FROM products WHERE category = (SELECT name FROM categories WHERE id = ?)",
      [id]
    );

    if (prodRows[0].count > 0) {
      return res.status(400).json({
        message:
          "Cannot delete category that is used by products. Change or delete those products first.",
      });
    }

    const [result] = await db.query("DELETE FROM categories WHERE id = ?", [
      id,
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Category not found" });
    }

    res.json({ message: "Category deleted" });
  } catch (err) {
    console.error("Error deleting category:", err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
