import User from "../models/User.js";
import Product from "../models/Product.js";
import CustomerOrder from "../models/CustomerOrder.js";
import bcrypt from "bcryptjs";

// ── Validation helpers ────────────────────────────────────────────────────────
const EMAIL_RE = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;
// Accepts: +91XXXXXXXXXX | 91XXXXXXXXXX | 0XXXXXXXXXX | XXXXXXXXXX (10-digit, starts 6-9)
const PHONE_RE = /^(\+91|91|0)?[6-9]\d{9}$/;

const validateEmail = (email) => EMAIL_RE.test((email || "").trim());
const validatePhone = (phone) => PHONE_RE.test((phone || "").replace(/[\s\-]/g, ""));

// ── GET /api/customers  — list customers ─────────
export const getMyCustomers = async (req, res) => {
  try {
    const filter = { role: "customer" };
    const customers = await User.find(filter)
      .select("-password")
      .sort({ createdAt: -1 });
    res.json(customers);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch customers" });
  }
};


// ── PUT /api/customers/:id  — update a customer (must belong to this distributor)
export const updateCustomer = async (req, res) => {
  try {
    const customer = await User.findOne({
      _id: req.params.id,
      role: "customer",
    });

    if (!customer) {
      return res.status(404).json({ message: "Customer not found" });
    }

    const { name, email, password, contact, isActive } = req.body;

    // ── Name validation (if provided)
    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({ message: "Name cannot be empty" });
      }
      if (name.trim().length < 2) {
        return res.status(400).json({ message: "Name must be at least 2 characters" });
      }
    }

    // ── Email validation (if provided)
    if (email !== undefined) {
      if (!email.trim()) {
        return res.status(400).json({ message: "Email cannot be empty" });
      }
      if (!validateEmail(email)) {
        return res.status(400).json({ message: "Enter a valid email address (e.g. name@domain.com)" });
      }

      // Check email uniqueness against other users
      const conflict = await User.findOne({
        email: email.trim().toLowerCase(),
        _id: { $ne: req.params.id },
      });
      if (conflict) {
        return res.status(409).json({ message: "This email is already registered" });
      }
    }

    // ── Contact validation (if provided)
    if (contact && contact.trim() && !validatePhone(contact)) {
      return res.status(400).json({ message: "Enter a valid Indian mobile number (e.g. +91 98201 11001)" });
    }

    // ── Password validation (if provided)
    if (password !== undefined) {
      if (!password.trim()) {
        return res.status(400).json({ message: "Password cannot be empty" });
      }
      if (password.trim().length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }
    }

    if (name !== undefined) customer.name = name.trim();
    if (email !== undefined) customer.email = email.trim().toLowerCase();
    if (contact !== undefined) customer.contact = contact.trim();
    if (isActive !== undefined) customer.isActive = isActive;
    if (password && password.trim()) {
      customer.password = await bcrypt.hash(password.trim(), 10);
    }

    await customer.save();
    const { password: _, ...safe } = customer.toObject();
    res.json(safe);
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to update customer" });
  }
};

// ── DELETE /api/customers/:id  — remove a customer (must belong to this distributor)
export const deleteCustomer = async (req, res) => {
  try {
    const customer = await User.findOneAndDelete({
      _id: req.params.id,
      role: "customer",
    });

    if (!customer) {
      return res.status(404).json({ message: "Customer not found" });
    }

    res.json({ message: "Customer deleted" });
  } catch (err) {
    res.status(500).json({ message: "Failed to delete customer" });
  }
};

// ── GET /api/customers/catalog  — product catalog at customer pricing ─────────
export const getCustomerCatalog = async (req, res) => {
  try {
    const products = await Product.find().sort({ name: 1 });
    // Return products with `price` = customerPrice (MRP) so the frontend
    // just reads `price` regardless of role
    const mapped = products.map((p) => ({
      _id: p._id,
      name: p.name,
      category: p.category,
      description: p.description,
      image: (p.images && p.images.length > 0) ? p.images[0] : (p.image || ""),
      images: p.images || (p.image ? [p.image] : []),
      price: p.customerPrice,   // MRP shown to customers
      stock: p.stock,
      sizes: p.sizes || [],
      createdAt: p.createdAt,
    }));
    res.json(mapped);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch catalog" });
  }
};

// GET /api/customers/cart — Get customer's cart
export const getCustomerCart = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate("cart.productId");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    // Map to matching frontend cart structure:
    // { _id, name, image, category, customerPrice, description, qty }
    const mappedCart = user.cart
      .filter((item) => item.productId) // safeguard in case product is deleted
      .map((item) => ({
        _id: item.productId._id,
        name: item.productId.name,
        image: (item.productId.images && item.productId.images.length > 0) ? item.productId.images[0] : (item.productId.image || ""),
        images: item.productId.images || (item.productId.image ? [item.productId.image] : []),
        category: item.productId.category,
        customerPrice: item.productId.customerPrice,
        description: item.productId.description,
        sizes: item.productId.sizes || [],
        qty: item.qty,
        size: item.size || "",
        stock: item.productId.stock, // Include stock for frontend validation
      }));
      
    res.json(mappedCart);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch cart" });
  }
};

// POST /api/customers/cart — Sync/Update customer's cart
export const updateCustomerCart = async (req, res) => {
  try {
    const { cart } = req.body; // array of items: [ { _id, qty } ]
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
 
    user.cart = (cart || []).map((item) => ({
      productId: item._id,
      qty: item.qty,
      size: item.size || "",
    }));

    await user.save();
    res.json({ message: "Cart synced successfully" });
  } catch (err) {
    res.status(500).json({ message: "Failed to sync cart" });
  }
};

// ── GET /api/customers/:id/orders — order history for a customer (admin)
export const getCustomerOrdersHistory = async (req, res) => {
  try {
    const orders = await CustomerOrder.find({ customerId: req.params.id })
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to fetch customer orders" });
  }
};
