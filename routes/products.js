// routes/products.js
const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const db = require("../db");

const router = express.Router();

// configure multer storage for images
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = path.join(__dirname, "..", "uploads");
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath);
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, uniqueSuffix + ext);
  },
});

const upload = multer({ storage });

router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM products ORDER BY created_at DESC");
    
    const mapped = rows.map((p) => ({
      ...p,
      image: p.image ? `http://localhost:5000/uploads/${p.image}` : null,
    }));
    res.json(mapped);
  } catch (err) {
    console.error("Error getting products:", err);
    res.status(500).json({ message: "Server error" });
  }
});

router.post("/", upload.single("image"), async (req, res) => {
  try {
    const { name, category, type, price } = req.body;
    const imageFile = req.file ? req.file.filename : null;

    if (!name || !category || !type || !price) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const [result] = await db.query(
      "INSERT INTO products (name, category, type, price, image) VALUES (?, ?, ?, ?, ?)",
      [name, category, type, price, imageFile]
    );

    const newProduct = {
      id: result.insertId,
      name,
      category,
      type,
      price,
      image: imageFile ? `http://localhost:5000/uploads/${imageFile}` : null,
    };

    res.status(201).json(newProduct);
  } catch (err) {
    console.error("Error creating product:", err);
    res.status(500).json({ message: "Server error" });
  }
});

router.put("/:id", upload.single("image"), async (req, res) => {
  try {
    const id = req.params.id;
    const { name, category, type, price } = req.body;
    const imageFile = req.file ? req.file.filename : null;

    const [rows] = await db.query("SELECT * FROM products WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: "Product not found" });
    }

    const oldProduct = rows[0];
    let finalImage = oldProduct.image;

    if (imageFile) {
     
      if (oldProduct.image) {
        const oldPath = path.join(__dirname, "..", "uploads", oldProduct.image);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
      finalImage = imageFile;
    }

    await db.query(
      "UPDATE products SET name=?, category=?, type=?, price=?, image=? WHERE id=?",
      [name, category, type, price, finalImage, id]
    );

    res.json({
      id,
      name,
      category,
      type,
      price,
      image: finalImage ? `http://localhost:5000/uploads/${finalImage}` : null,
    });
  } catch (err) {
    console.error("Error updating product:", err);
    res.status(500).json({ message: "Server error" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = req.params.id;

    const [rows] = await db.query("SELECT * FROM products WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: "Product not found" });
    }

    const product = rows[0];

    if (product.image) {
      const imgPath = path.join(__dirname, "..", "uploads", product.image);
      if (fs.existsSync(imgPath)) {
        fs.unlinkSync(imgPath);
      }
    }

    await db.query("DELETE FROM products WHERE id = ?", [id]);

    res.json({ message: "Product deleted" });
  } catch (err) {
    console.error("Error deleting product:", err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
