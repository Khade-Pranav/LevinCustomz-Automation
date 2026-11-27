import CustomerOrder from "../models/CustomerOrder.js";
import Product from "../models/Product.js";
import User from "../models/User.js";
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

// POST /api/customer-orders — Place Customer Order
export const placeCustomerOrder = async (req, res) => {
  try {
    const { products, paymentMode } = req.body;
    let productsList = products;
    if (typeof products === "string") {
      try {
        productsList = JSON.parse(products);
      } catch (e) {
        return res.status(400).json({ message: "Invalid products format" });
      }
    }

    if (!productsList || productsList.length === 0) {
      return res.status(400).json({ message: "Cart is empty" });
    }

    const dbUser = await User.findById(req.user._id || req.user.id);
    if (!dbUser) {
      return res.status(404).json({ message: "Authenticated customer not found" });
    }

    // Business Rule: block if previous order is pending
    const pendingOrder = await CustomerOrder.findOne({
      customerId: dbUser._id,
      status: "Pending",
    });

    if (pendingOrder) {
      return res.status(400).json({
        message: "Previous order pending",
      });
    }

    // Calculate total amount using customerPrice & verify stock
    let totalAmount = 0;
    const validatedProducts = [];
    for (const item of productsList) {
      const prod = await Product.findById(item._id);
      if (!prod) {
        return res.status(404).json({ message: `Product "${item.name}" not found` });
      }

      const hasSizes = prod.sizes && prod.sizes.length > 0;
      let itemPrice = Number(prod.customerPrice) || 0;
      if (hasSizes) {
        const sizeName = item.size || prod.sizes[0].size;
        const sizeObj = prod.sizes.find(s => s.size === sizeName);
        if (!sizeObj) {
          return res.status(400).json({
            message: `Size "${sizeName}" not found for product "${prod.name}"`
          });
        }
        if (sizeObj.stock < item.qty) {
          return res.status(400).json({
            message: `Insufficient stock for "${prod.name}" (Size: ${sizeName}). Only ${sizeObj.stock} units available.`
          });
        }
        if (sizeObj.customerPrice > 0) {
          itemPrice = Number(sizeObj.customerPrice) || 0;
        }
      } else {
        if (prod.stock < item.qty) {
          return res.status(400).json({
            message: `Insufficient stock for "${prod.name}". Only ${prod.stock} units available.`
          });
        }
      }

      const itemSubtotal = itemPrice * item.qty;
      totalAmount += itemSubtotal;

      validatedProducts.push({
        _id: prod._id,
        name: prod.name,
        image: (prod.images && prod.images.length > 0) ? prod.images[0] : (prod.image || ""),
        category: prod.category,
        qty: item.qty,
        customerPrice: itemPrice,
        size: item.size || "",
      });
    }

    let chequeImage = "";
    if (req.file) {
      const result = await uploadBufferToCloudinary(
        req.file.buffer,
        "levincutomz/cheques"
      );
      chequeImage = result.secure_url;
    }

    // Create the order in Pending state
    const order = await CustomerOrder.create({
      customerId: dbUser._id,
      customerName: dbUser.name,
      customerEmail: dbUser.email,
      customerContact: dbUser.contact || "",
      products: validatedProducts,
      totalAmount,
      paymentMode: paymentMode || "online",
      chequeImage,
      status: "Pending",
      orderStatus: "Pending Review",
      receivedAmount: 0,
      dueAmount: totalAmount,
      paymentStatus: "Pending Payment",
    });

    // Check if admin is offline to store notification in DB
    const { getAdminOnlineStatus } = await import("./notificationController.js");
    if (!getAdminOnlineStatus()) {
      const Notification = (await import("../models/Notification.js")).default;
      await Notification.create({
        title: order.paymentMode === "online" ? "Customer Online Payment" : "New Customer Order",
        message: order.paymentMode === "online"
          ? `Customer "${order.customerName}" paid ₹${order.totalAmount.toLocaleString("en-IN")} via Online/QR. Verify and approve.`
          : `Customer "${order.customerName}" placed a retail order for ₹${order.totalAmount.toLocaleString("en-IN")}.`,
        type: order.paymentMode === "online" ? "warning" : "info",
        path: "/admin/customer-orders",
      });
    }

    res.status(201).json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/customer-orders/mine — Get my own customer orders
export const getMyCustomerOrders = async (req, res) => {
  try {
    const orders = await CustomerOrder.find({ customerId: req.user._id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/customer-orders — Get all customer orders (admin only)
export const getAllCustomerOrders = async (req, res) => {
  try {
    const orders = await CustomerOrder.find()
      .populate("customerId", "name email contact")
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/customer-orders/distributor — Get all distributor's customers' orders (distributor only)
export const getDistributorCustomerOrders = async (req, res) => {
  try {
    // Find all users (customers) that belong to this distributor
    // Wait, in this application, does a customer belong to a distributor or does the distributor see all customer orders in their area?
    // Let's check User.js or customerController.js for how distributors list/manage customers.
    // In customerRoutes/controller: getMyCustomers gets all users with role 'customer'.
    // So distributors manage all customers in the system, or there's no strict partitioning, meaning the distributor can see all customers.
    // Let's populate the customer details.
    const orders = await CustomerOrder.find()
      .populate("customerId", "name email contact")
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// PUT /api/customer-orders/:id/status — Approve or reject customer order (admin only)
export const updateCustomerOrderStatus = async (req, res) => {
  try {
    const { status, receivedAmount, note } = req.body;
    if (!["Approved", "Rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const order = await CustomerOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // If transitioning to Approved, deduct stock from Product (admin inventory)
    if (order.status === "Pending" && status === "Approved") {
      // 1. Verify stock sufficiency
      const productMap = new Map();
      for (const item of order.products) {
        let prod = productMap.get(item._id.toString());
        if (!prod) {
          prod = await Product.findById(item._id);
          if (!prod) {
            return res.status(404).json({ message: `Product "${item.name}" not found` });
          }
          productMap.set(item._id.toString(), prod);
        }

        const hasSizes = prod.sizes && prod.sizes.length > 0;
        if (hasSizes) {
          const sizeName = item.size || prod.sizes[0].size;
          const sizeObj = prod.sizes.find(s => s.size === sizeName);
          if (!sizeObj) {
            return res.status(400).json({
              message: `Size "${sizeName}" not found for product "${prod.name}"`
            });
          }
          if (sizeObj.stock < item.qty) {
            return res.status(400).json({
              message: `Insufficient stock for "${prod.name}" (Size: ${sizeName}). Available: ${sizeObj.stock}, Requested: ${item.qty}`
            });
          }
          sizeObj.stock -= item.qty;
          prod.markModified("sizes");
          prod.stock = prod.sizes.reduce((acc, s) => acc + (s.stock || 0), 0);
        } else {
          if (prod.stock < item.qty) {
            return res.status(400).json({
              message: `Insufficient stock for "${prod.name}". Available: ${prod.stock}, Requested: ${item.qty}`
            });
          }
          prod.stock -= item.qty;
        }
      }

      // 2. Save all updated products
      for (const prodToUpdate of productMap.values()) {
        await prodToUpdate.save();
      }
    }

    if (status === "Approved") {
      const received = Number(receivedAmount) || 0;
      if (received < 0) {
        return res.status(400).json({ message: "Received amount cannot be negative" });
      }
      if (received > order.totalAmount) {
        return res.status(400).json({ message: `Received amount (₹${received.toLocaleString()}) cannot exceed the total order amount (₹${order.totalAmount.toLocaleString()})` });
      }
      order.receivedAmount = received;
      if (received > 0) {
        order.paymentHistory = [
          {
            amount: received,
            method: "Online",
            note: note || "Initial Payment upon Approval",
            date: new Date(),
            chequeImage: order.chequeImage,
          }
        ];
      } else {
        order.paymentHistory = [];
      }
    }

    order.status = status;
    order.orderStatus = status;
    await order.save();

    const updatedOrder = await CustomerOrder.findById(order._id).populate("customerId", "name email contact");
    res.json(updatedOrder);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/customer-orders/:id/payments — Record subsequent payment (admin only)
export const recordCustomerPayment = async (req, res) => {
  try {
    const { amount, note, method } = req.body;
    const paymentVal = Number(amount);
    if (isNaN(paymentVal) || paymentVal <= 0) {
      return res.status(400).json({ message: "Payment amount must be greater than zero" });
    }

    const order = await CustomerOrder.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (paymentVal > order.dueAmount) {
      return res.status(400).json({ message: `Payment amount (₹${paymentVal.toLocaleString()}) exceeds the outstanding due amount (₹${order.dueAmount.toLocaleString()})` });
    }

    order.receivedAmount = (order.receivedAmount || 0) + paymentVal;
    order.paymentHistory.push({
      amount: paymentVal,
      method: method || "Online",
      note: note || "Subsequent Payment",
      date: new Date(),
    });

    await order.save();
    const updatedOrder = await CustomerOrder.findById(order._id).populate("customerId", "name email contact");
    res.json(updatedOrder);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/customer-orders/:id/notify-online — Notify admin of subsequent online payment (customer only)
export const notifyCustomerOnlinePayment = async (req, res) => {
  try {
    const { amount } = req.body;
    const order = await CustomerOrder.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found" });

    let chequeImage = "";
    if (req.file) {
      const result = await uploadBufferToCloudinary(
        req.file.buffer,
        "levincutomz/cheques"
      );
      chequeImage = result.secure_url;
    }

    // Save to pendingPayments on the order
    order.pendingPayments.push({
      amount: Number(amount),
      method: "Online",
      chequeImage,
      date: new Date()
    });
    await order.save();

    // Create admin notification
    const Notification = (await import("../models/Notification.js")).default;
    await Notification.create({
      title: "Customer Online Payment",
      message: `Customer "${order.customerName || req.user.name}" notified a subsequent online payment of ₹${Number(amount).toLocaleString("en-IN")} for Order #${order._id.toString().slice(-8).toUpperCase()}. Verify & log.`,
      type: "info",
      path: "/admin/customer-orders",
    });

    res.json({ message: "Online payment notification sent to admin" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/customer-orders/:id/verify-payment — Verify/approve or reject pending payment (admin only)
export const verifyCustomerPayment = async (req, res) => {
  try {
    const { paymentId, action, reason } = req.body;
    if (!["Approve", "Reject"].includes(action)) {
      return res.status(400).json({ message: "Invalid action" });
    }

    const order = await CustomerOrder.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found" });

    const pmtIdx = order.pendingPayments.findIndex(p => p._id.toString() === paymentId);
    if (pmtIdx === -1) {
      return res.status(404).json({ message: "Pending payment not found" });
    }

    const pending = order.pendingPayments[pmtIdx];

    if (action === "Approve") {
      order.receivedAmount = (order.receivedAmount || 0) + pending.amount;
      order.paymentHistory.push({
        amount: pending.amount,
        method: pending.method,
        note: pending.method === "Cheque"
          ? `Cheque Verified (#${pending.chequeNumber || "—"}, Bank: ${pending.bankName || "—"})`
          : "Online Payment Verified",
        date: new Date(),
        chequeImage: pending.chequeImage,
        chequeNumber: pending.chequeNumber,
        bankName: pending.bankName,
        status: "Approved",
      });
    } else if (action === "Reject") {
      order.paymentHistory.push({
        amount: pending.amount,
        method: pending.method,
        note: `Payment Rejected: ${reason || "Invalid receipt/details"}`,
        date: new Date(),
        chequeImage: pending.chequeImage,
        chequeNumber: pending.chequeNumber,
        bankName: pending.bankName,
        status: "Rejected",
      });
    }

    order.pendingPayments.splice(pmtIdx, 1);
    await order.save();

    const updatedOrder = await CustomerOrder.findById(order._id).populate("customerId", "name email contact");
    res.json(updatedOrder);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
