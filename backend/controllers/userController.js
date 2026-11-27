import User from "../models/User.js";
import Distributor from "../models/Distributor.js";
import Order from "../models/Order.js";
import bcrypt from "bcryptjs";

// ── Validation helpers ────────────────────────────────────────────────────────
const EMAIL_RE = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;
// Accepts: +91XXXXXXXXXX | 91XXXXXXXXXX | 0XXXXXXXXXX | XXXXXXXXXX (10-digit, starts 6-9)
const PHONE_RE = /^(\+91|91|0)?[6-9]\d{9}$/;

const validateEmail = (email) => EMAIL_RE.test((email || "").trim());
const validatePhone = (phone) => PHONE_RE.test((phone || "").replace(/[\s\-]/g, ""));
const validateShopName = (shopName) => /^[a-z0-9_]+$/.test(shopName);


// GET /api/users — all distributors (admin)
export const getAllDistributors = async (req, res) => {
  try {
    const users = await Distributor.find()
      .select("-password")
      .sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch distributors" });
  }
};

// POST /api/users — create distributor (admin)
export const createDistributor = async (req, res) => {
  try {
    const { name, shopName, password, contact, area } = req.body;

    // ── Required field checks
    if (!name || !name.trim())
      return res.status(400).json({ message: "Name is required" });
    if (!shopName || !shopName.trim())
      return res.status(400).json({ message: "Shop Name is required" });
    if (!validateShopName(shopName.trim()))
      return res.status(400).json({ message: "Shop Name must be lowercase letters, numbers, and underscores only (no spaces or special characters)." });
    if (!password || !password.trim())
      return res.status(400).json({ message: "Password is required" });

    // ── Password length
    if (password.trim().length < 6)
      return res.status(400).json({ message: "Password must be at least 6 characters" });

    // ── Phone format (required)
    if (!contact || !contact.trim())
      return res.status(400).json({ message: "Mobile Number is required" });
    if (!validatePhone(contact))
      return res.status(400).json({ message: "Enter a valid Indian mobile number (e.g. +91 98201 11001)" });

    // ── Shop Name uniqueness
    const shopExists = await Distributor.findOne({ shopName: shopName.trim() });
    if (shopExists)
      return res.status(409).json({ message: "This Shop Name is already registered" });

    // ── Mobile Number uniqueness
    const contactExists = await Distributor.findOne({ contact: contact.trim() });
    if (contactExists)
      return res.status(409).json({ message: "This Mobile Number is already registered" });

    const hashed = await bcrypt.hash(password, 10);
    const distributor = await Distributor.create({
      name: name.trim(),
      shopName: shopName.trim(),
      password: hashed,
      contact: contact.trim(),
      area: area?.trim() || "",
      role: "distributor",
      isActive: true,
      cart: [],
    });

    const { password: _pw, ...safe } = distributor.toObject();
    res.status(201).json(safe);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


// PUT /api/users/:id — update distributor details (admin)
export const updateDistributor = async (req, res) => {
  try {
    const { name, shopName, contact, area, password } = req.body;

    // ── Phone format (if provided)
    if (contact && contact.trim() && !validatePhone(contact))
      return res.status(400).json({ message: "Enter a valid Indian mobile number (e.g. +91 98201 11001)" });

    // ── Password length (if being changed)
    if (password && password.trim().length < 6)
      return res.status(400).json({ message: "Password must be at least 6 characters" });

    // ── Shop Name uniqueness (if changing shop name)
    if (shopName) {
      if (!validateShopName(shopName.trim()))
        return res.status(400).json({ message: "Shop Name must be lowercase letters, numbers, and underscores only (no spaces or special characters)." });
      const conflict = await Distributor.findOne({
        shopName: shopName.trim(),
        _id: { $ne: req.params.id },
      });
      if (conflict) return res.status(409).json({ message: "This Shop Name is already registered" });
    }

    // ── Contact uniqueness (if changing contact)
    if (contact) {
      const conflict = await Distributor.findOne({
        contact: contact.trim(),
        _id: { $ne: req.params.id },
      });
      if (conflict) return res.status(409).json({ message: "This Mobile Number is already registered" });
    }

    const updateFields = {};
    if (name) updateFields.name = name.trim();
    if (shopName) updateFields.shopName = shopName.trim();
    if (contact !== undefined) updateFields.contact = contact.trim();
    if (area !== undefined) updateFields.area = area.trim();

    if (password && password.trim()) {
      updateFields.password = await bcrypt.hash(password, 10);
    }

    const updated = await Distributor.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true }
    ).select("-password");

    if (!updated) return res.status(404).json({ message: "Distributor not found" });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


// PATCH /api/users/:id/status — toggle isActive (admin)
export const toggleDistributorStatus = async (req, res) => {
  try {
    const distributor = await Distributor.findById(req.params.id);
    if (!distributor) return res.status(404).json({ message: "Distributor not found" });

    distributor.isActive = !distributor.isActive;
    await distributor.save();

    const { password: _pw, ...safe } = distributor.toObject();
    res.json(safe);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// DELETE /api/users/:id — delete distributor (admin)
export const deleteDistributor = async (req, res) => {
  try {
    const distributor = await Distributor.findByIdAndDelete(req.params.id);
    if (!distributor) return res.status(404).json({ message: "Distributor not found" });
    res.json({ message: "Distributor deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/users/:id/orders — order history for a distributor (admin)
export const getDistributorOrders = async (req, res) => {
  try {
    const orders = await Order.find({ distributorId: req.params.id })
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/users/cart — load logged-in user's saved cart
export const getMyCart = async (req, res) => {
  try {
    const isDist = req.user.role === "distributor";
    const Model = isDist ? Distributor : User;
    const user = await Model.findById(req.user.id)
      .select("cart")
      .populate("cart.productId");
    if (!user) return res.status(404).json({ message: "User not found" });
    const cart = user.cart
      .filter((item) => item.productId)
      .map((item) => ({ ...item.productId.toObject(), qty: item.qty, size: item.size || "" }));
    res.json(cart);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch cart" });
  }
};

// PUT /api/users/cart — replace the whole cart
export const updateMyCart = async (req, res) => {
  try {
    const items = req.body;
    const cart = items
      .filter((i) => i._id && i.qty >= 1)
      .map((i) => ({ productId: i._id, qty: i.qty, size: i.size || "" }));
    const isDist = req.user.role === "distributor";
    const Model = isDist ? Distributor : User;
    await Model.findByIdAndUpdate(req.user.id, { cart }, { new: true }).select("cart");
    res.json({ ok: true, saved: cart.length });
  } catch (err) {
    res.status(500).json({ message: "Failed to save cart" });
  }
};
