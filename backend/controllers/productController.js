import Product from "../models/Product.js";
import cloudinary from "../config/cloudinary.js";

// Helper: upload a memory buffer directly to Cloudinary
const uploadBufferToCloudinary = (buffer, folder) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );
    stream.end(buffer);
  });

const MAX_IMAGES = 5;

// Helper: extract Cloudinary public ID from a secure_url
const getPublicId = (url) => {
  try {
    return url.split("/").slice(-2).join("/").split(".")[0];
  } catch {
    return null;
  }
};

// GET /api/products
export const getProducts = async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/products  (admin only)
export const addProduct = async (req, res) => {
  try {
    const { name, category, description, stock, distributorPrice, customerPrice, lowStockLimit } = req.body;

    // Upload all provided files (up to MAX_IMAGES)
    const imageUrls = [];
    if (req.files && req.files.length > 0) {
      const filesToUpload = req.files.slice(0, MAX_IMAGES);
      for (const file of filesToUpload) {
        const result = await uploadBufferToCloudinary(
          file.buffer,
          "levincutomz/products"
        );
        imageUrls.push(result.secure_url);
      }
    }

    let sizesArr = [];
    if (req.body.sizes) {
      try {
        const parsed = JSON.parse(req.body.sizes);
        if (Array.isArray(parsed)) {
          sizesArr = parsed.map(item => {
            if (typeof item === "string") {
              return { size: item, stock: 0, distributorPrice: 0, customerPrice: 0 };
            }
            return {
              size: item.size,
              stock: Number(item.stock || 0),
              distributorPrice: Number(item.distributorPrice || 0),
              customerPrice: Number(item.customerPrice || 0),
            };
          });
        }
      } catch {
        if (typeof req.body.sizes === "string") {
          sizesArr = req.body.sizes.split(",").map(s => s.trim()).filter(Boolean).map(size => ({ size, stock: 0, distributorPrice: 0, customerPrice: 0 }));
        }
      }
    }

    let computedStock = Number(stock);
    if (sizesArr.length > 0) {
      computedStock = sizesArr.reduce((acc, s) => acc + (s.stock || 0), 0);
    }

    const product = await Product.create({
      name,
      category,
      description: description || "",
      stock: computedStock,
      distributorPrice: Number(distributorPrice),
      customerPrice: Number(customerPrice),
      lowStockLimit: lowStockLimit ? Number(lowStockLimit) : 10,
      images: imageUrls,
      sizes: sizesArr,
    });

    res.status(201).json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// PUT /api/products/:id  (admin only)
// Uses a $set-style approach: only updates fields that are sent.
// For images: the frontend sends `existingImages` (JSON array of URLs to keep)
// and new files via `images` field. New uploads are appended after existing ones.
// Previous data is never erased — only explicitly removed images are dropped.
export const updateProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Product not found" });

    const { name, category, description, stock, distributorPrice, customerPrice, lowStockLimit } = req.body;

    // ── Image handling (preserve existing, append new) ──────────────────────
    // existingImages: JSON stringified array of URLs the admin chose to keep
    let keptImages = product.images || [];
    if (req.body.existingImages) {
      try {
        const parsed = JSON.parse(req.body.existingImages);
        if (Array.isArray(parsed)) {
          // Only keep URLs that were actually part of the original product
          keptImages = parsed.filter((url) => (product.images || []).includes(url));
        }
      } catch {
        // If parsing fails, keep all existing images
        keptImages = product.images || [];
      }
    }

    // Upload new files
    const newUrls = [];
    if (req.files && req.files.length > 0) {
      const slotsAvailable = MAX_IMAGES - keptImages.length;
      const filesToUpload = req.files.slice(0, Math.max(0, slotsAvailable));
      for (const file of filesToUpload) {
        const result = await uploadBufferToCloudinary(
          file.buffer,
          "levincutomz/products"
        );
        newUrls.push(result.secure_url);
      }
    }

    const finalImages = [...keptImages, ...newUrls].slice(0, MAX_IMAGES);

    // Clean up removed images from Cloudinary
    const removedImages = (product.images || []).filter((url) => !finalImages.includes(url));
    for (const url of removedImages) {
      const publicId = getPublicId(url);
      if (publicId) {
        try { await cloudinary.uploader.destroy(publicId); } catch { /* ignore */ }
      }
    }

    // Assign fields directly to the fetched product document
    if (name !== undefined)              product.name = name;
    if (category !== undefined)          product.category = category;
    if (description !== undefined)       product.description = description;
    if (distributorPrice !== undefined)  product.distributorPrice = Number(distributorPrice);
    if (customerPrice !== undefined)     product.customerPrice = Number(customerPrice);
    if (lowStockLimit !== undefined)     product.lowStockLimit = Number(lowStockLimit);
    
    if (req.body.sizes !== undefined) {
      let sizesArr = [];
      try {
        const parsed = JSON.parse(req.body.sizes);
        if (Array.isArray(parsed)) {
          sizesArr = parsed.map(item => {
            if (typeof item === "string") {
              return { size: item, stock: 0, distributorPrice: 0, customerPrice: 0 };
            }
            return {
              size: item.size,
              stock: Number(item.stock || 0),
              distributorPrice: Number(item.distributorPrice || 0),
              customerPrice: Number(item.customerPrice || 0),
            };
          });
        }
      } catch {
        if (typeof req.body.sizes === "string") {
          sizesArr = req.body.sizes.split(",").map(s => s.trim()).filter(Boolean).map(size => ({ size, stock: 0, distributorPrice: 0, customerPrice: 0 }));
        }
      }
      product.sizes = sizesArr;
    }

    // Recalculate stock if sizes are present, otherwise use global stock
    if (product.sizes && product.sizes.length > 0) {
      product.stock = product.sizes.reduce((acc, s) => acc + (s.stock || 0), 0);
    } else if (stock !== undefined) {
      product.stock = Number(stock);
    }
    
    product.images = finalImages;

    await product.save();
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// DELETE /api/products/:id  (admin only)
export const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Product not found" });

    // Remove all images from Cloudinary
    if (product.images && product.images.length > 0) {
      for (const url of product.images) {
        const publicId = getPublicId(url);
        if (publicId) {
          try { await cloudinary.uploader.destroy(publicId); } catch { /* ignore */ }
        }
      }
    }

    await product.deleteOne();
    res.json({ message: "Product deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// PATCH /api/products/:id/stock  (admin only)
export const updateStock = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Product not found" });

    const { mode, amount, size } = req.body; // mode: "set" | "add" | "subtract", size: String (optional)
    const n = Number(amount);
    if (isNaN(n) || n < 0) return res.status(400).json({ message: "Invalid amount" });

    if (size) {
      const sizeIndex = product.sizes.findIndex(s => s.size === size);
      if (sizeIndex === -1) return res.status(404).json({ message: `Size "${size}" not found for this product` });

      const currentSizeStock = product.sizes[sizeIndex].stock || 0;
      let newSizeStock;
      if (mode === "set")           newSizeStock = n;
      else if (mode === "add")      newSizeStock = currentSizeStock + n;
      else if (mode === "subtract") newSizeStock = Math.max(0, currentSizeStock - n);
      else return res.status(400).json({ message: "mode must be set | add | subtract" });

      product.sizes[sizeIndex].stock = newSizeStock;
      product.markModified("sizes");
      product.stock = product.sizes.reduce((acc, s) => acc + (s.stock || 0), 0);
      await product.save();
      res.json(product);
    } else {
      let newStock;
      if (mode === "set")           newStock = n;
      else if (mode === "add")      newStock = product.stock + n;
      else if (mode === "subtract") newStock = Math.max(0, product.stock - n);
      else return res.status(400).json({ message: "mode must be set | add | subtract" });

      product.stock = newStock;
      await product.save();
      res.json(product);
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
