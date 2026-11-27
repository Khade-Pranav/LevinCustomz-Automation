import Order from "../models/Order.js";
import Product from "../models/Product.js";
import cloudinary from "../config/cloudinary.js";
import axios from "axios";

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

// POST /api/orders — Place Order (distributor only)
export const placeOrder = async (req, res) => {
  try {
    const { products, totalAmount, chequeNumber, bankName, paymentMode } = req.body;
    const mode = paymentMode || "check";

    // Business Rule: block if previous order is pending
    const pendingOrder = await Order.findOne({
      distributorId: req.user._id,
      status: "Pending Verification",
    });

    if (pendingOrder) {
      return res.status(400).json({
        message: "Previous order pending",
      });
    }

    if (mode === "online") {
      let chequeImage = "";
      if (req.file) {
        const result = await uploadBufferToCloudinary(
          req.file.buffer,
          "levincutomz/cheques"
        );
        chequeImage = result.secure_url;
      }

      const order = await Order.create({
        distributorId: req.user._id,
        products: JSON.parse(products),
        totalAmount: Number(totalAmount),
        paymentMode: "online",
        chequeImage,
        status: "Pending Verification",
        orderStatus: "Pending Review",
        receivedAmount: 0,
        dueAmount: Number(totalAmount),
        paymentStatus: "Pending Payment",
      });

      // Check if admin is offline to store notification in DB
      const { getAdminOnlineStatus } = await import("./notificationController.js");
      if (!getAdminOnlineStatus()) {
        const Notification = (await import("../models/Notification.js")).default;
        await Notification.create({
          title: "Online Payment Received",
          message: `Distributor "${req.user.name || "Unknown"}" paid ₹${order.totalAmount.toLocaleString("en-IN")} via Online/QR. Verify and approve.`,
          type: "warning",
          path: "/admin/distributor-orders",
        });
      }

      return res.status(201).json(order);
    }

    // Check mode — existing cheque upload flow
    let chequeImage = "";
    let finalChequeNumber = chequeNumber;
    let finalBankName = bankName;
    let finalChequeDate = "";
    let finalChequeAmount = 0;

    if (req.file) {
      const result = await uploadBufferToCloudinary(
        req.file.buffer,
        "levincutomz/cheques"
      );
      chequeImage = result.secure_url;

      try {
        const formData = new FormData();
        const blob = new Blob([req.file.buffer], { type: req.file.mimetype });
        formData.append("file", blob, req.file.originalname);
        
        console.log("OCR Request (placeOrder) - GEMINI_API_KEY status:", process.env.GEMINI_API_KEY ? `Present (len=${process.env.GEMINI_API_KEY.length})` : "Missing/Empty");
        
        const ocrRes = await axios.post("http://127.0.0.1:8000/ocr-cheque", formData, {
          headers: {
            "X-Gemini-Key": process.env.GEMINI_API_KEY || ""
          },
          timeout: 15000
        });
        if (ocrRes.data.chequeNumber) finalChequeNumber = ocrRes.data.chequeNumber;
        if (ocrRes.data.bankName) finalBankName = ocrRes.data.bankName;
        if (ocrRes.data.chequeDate) finalChequeDate = ocrRes.data.chequeDate;
        if (ocrRes.data.chequeAmount) finalChequeAmount = Number(ocrRes.data.chequeAmount) || 0;
      } catch (err) {
        console.error("Cheque placement OCR failed, saving manually provided fields:", err.message);
      }
    }

    const order = await Order.create({
      distributorId: req.user._id,
      products: JSON.parse(products),
      totalAmount: Number(totalAmount),
      chequeNumber: finalChequeNumber,
      bankName: finalBankName,
      chequeImage,
      chequeDate: finalChequeDate,
      chequeAmount: finalChequeAmount || Number(totalAmount), // Fallback to order total if not extracted
      paymentMode: "check",
      status: "Pending Verification",
      orderStatus: "Pending Review",
      receivedAmount: 0,
      dueAmount: Number(totalAmount),
      paymentStatus: "Pending Payment",
    });

    // Check if admin is offline to store notification in DB
    const { getAdminOnlineStatus } = await import("./notificationController.js");
    if (!getAdminOnlineStatus()) {
      const Notification = (await import("../models/Notification.js")).default;
      await Notification.create({
        title: "New Distributor Order",
        message: `Distributor "${req.user.name || "Unknown"}" placed an order for ₹${order.totalAmount.toLocaleString("en-IN")} via cheque.`,
        type: "info",
        path: "/admin/distributor-orders",
      });
    }

    res.status(201).json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/orders — Get all orders (admin only)
export const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate("distributorId", "name shopName area")
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/orders/mine — Get my orders (distributor only)
export const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ distributorId: req.user._id })
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// PUT /api/orders/:id/status — Approve or Reject (admin only)
export const updateOrderStatus = async (req, res) => {
  try {
    const { status, receivedAmount, note, chequeNumber, bankName, chequeDate, chequeAmount } = req.body;

    if (!["Approved", "Rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found" });

    // Save edited cheque info if provided by admin
    if (chequeNumber !== undefined) order.chequeNumber = chequeNumber;
    if (bankName !== undefined) order.bankName = bankName;
    if (chequeDate !== undefined) order.chequeDate = chequeDate;
    if (chequeAmount !== undefined) order.chequeAmount = chequeAmount;

    // Deduct stock only when transitioning from Pending Verification to Approved
    if (order.status === "Pending Verification" && status === "Approved") {
      // 1. Verify stock sufficiency for all products in the order
      const productMap = new Map();
      for (const item of order.products) {
        let prod = productMap.get(item._id.toString());
        if (!prod) {
          prod = await Product.findById(item._id);
          if (!prod) {
            return res.status(404).json({ message: `Product "${item.name || 'Unknown'}" not found` });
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
            method: order.paymentMode === "online" ? "Online" : "Cheque",
            note: note || "Initial Payment upon Approval",
            date: new Date(),
            chequeImage: order.chequeImage,
            chequeNumber: order.chequeNumber,
            bankName: order.bankName,
            chequeDate: order.chequeDate,
          }
        ];
      } else {
        order.paymentHistory = [];
      }
    }

    order.status = status;
    order.orderStatus = status;
    await order.save();

    const updatedOrder = await Order.findById(order._id).populate("distributorId", "name shopName area");

    // Check if the distributor is offline to store a notification in MongoDB
    const { isUserOnline } = await import("./notificationController.js");
    if (updatedOrder.distributorId && !isUserOnline(updatedOrder.distributorId._id || updatedOrder.distributorId)) {
      const Notification = (await import("../models/Notification.js")).default;
      await Notification.create({
        recipient: updatedOrder.distributorId._id || updatedOrder.distributorId,
        title: status === "Approved" ? "Order Approved" : "Order Rejected",
        message: status === "Approved"
          ? `Congrats! Order # ${updatedOrder.chequeNumber || updatedOrder._id.toString().slice(-6)} has been verified & approved.`
          : `Alert: Order # ${updatedOrder.chequeNumber || updatedOrder._id.toString().slice(-6)} has been rejected.`,
        type: status === "Approved" ? "success" : "error",
        path: "/distributor/orders",
      });
    }

    res.json(updatedOrder);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/orders/:id/payments — Record subsequent payment (admin only)
export const recordPayment = async (req, res) => {
  try {
    const { amount, note, method } = req.body;
    const paymentVal = Number(amount);
    if (isNaN(paymentVal) || paymentVal <= 0) {
      return res.status(400).json({ message: "Payment amount must be greater than zero" });
    }

    const order = await Order.findById(req.params.id);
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
    const updatedOrder = await Order.findById(order._id).populate("distributorId", "name shopName area");
    res.json(updatedOrder);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/orders/:id/submit-cheque — Submit subsequent cheque for verification (distributor only)
export const submitChequePayment = async (req, res) => {
  try {
    const { amount, chequeNumber, bankName } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found" });

    let chequeImage = "";
    let finalChequeNumber = chequeNumber;
    let finalBankName = bankName;
    let finalChequeDate = "";
    let finalChequeAmount = Number(amount) || 0;

    if (req.file) {
      const result = await uploadBufferToCloudinary(
        req.file.buffer,
        "levincutomz/cheques"
      );
      chequeImage = result.secure_url;

      try {
        const formData = new FormData();
        const blob = new Blob([req.file.buffer], { type: req.file.mimetype });
        formData.append("file", blob, req.file.originalname);
        
        console.log("OCR Request (submitChequePayment) - GEMINI_API_KEY status:", process.env.GEMINI_API_KEY ? `Present (len=${process.env.GEMINI_API_KEY.length})` : "Missing/Empty");
        
        const ocrRes = await axios.post("http://127.0.0.1:8000/ocr-cheque", formData, {
          headers: {
            "X-Gemini-Key": process.env.GEMINI_API_KEY || ""
          },
          timeout: 15000
        });
        if (ocrRes.data.chequeNumber) finalChequeNumber = ocrRes.data.chequeNumber;
        if (ocrRes.data.bankName) finalBankName = ocrRes.data.bankName;
        if (ocrRes.data.chequeDate) finalChequeDate = ocrRes.data.chequeDate;
        if (ocrRes.data.chequeAmount) finalChequeAmount = Number(ocrRes.data.chequeAmount) || Number(amount) || 0;
      } catch (err) {
        console.error("Subsequent cheque submission OCR failed:", err.message);
      }
    }

    // Save to pendingPayments on the order
    order.pendingPayments.push({
      amount: finalChequeAmount,
      method: "Cheque",
      chequeNumber: finalChequeNumber,
      bankName: finalBankName,
      chequeDate: finalChequeDate,
      chequeImage,
      date: new Date()
    });
    await order.save();

    // Create admin notification
    const Notification = (await import("../models/Notification.js")).default;
    await Notification.create({
      title: "Cheque Payment Submitted",
      message: `Distributor "${req.user.name || "Unknown"}" submitted a cheque of ₹${Number(amount).toLocaleString("en-IN")} (Cheque #${chequeNumber || "—"}, Bank: ${bankName || "—"}) for Order #${order._id.toString().slice(-6).toUpperCase()}.`,
      type: "warning",
      path: "/admin/distributor-orders",
    });

    res.json({ message: "Cheque submitted successfully for verification" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/orders/:id/notify-online — Notify admin of subsequent online payment (distributor only)
export const notifyOnlinePayment = async (req, res) => {
  try {
    const { amount } = req.body;
    const order = await Order.findById(req.params.id);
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
      title: "Online Payment Notified",
      message: `Distributor "${req.user.name || "Unknown"}" notified an online payment of ₹${Number(amount).toLocaleString("en-IN")} for Order #${order._id.toString().slice(-6).toUpperCase()}. Verify & log.`,
      type: "info",
      path: "/admin/distributor-orders",
    });

    res.json({ message: "Online payment notification sent to admin" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/orders/:id/verify-payment — Verify/approve or reject pending payment (admin only)
export const verifyPayment = async (req, res) => {
  try {
    const { paymentId, action, reason } = req.body;
    if (!["Approve", "Reject"].includes(action)) {
      return res.status(400).json({ message: "Invalid action" });
    }

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found" });

    const pmtIdx = order.pendingPayments.findIndex(p => p._id.toString() === paymentId);
    if (pmtIdx === -1) {
      return res.status(404).json({ message: "Pending payment not found" });
    }

    const pending = order.pendingPayments[pmtIdx];

    if (action === "Approve") {
      // If admin modified the details on approval, update them before moving to paymentHistory
      const { chequeNumber, bankName, chequeDate, amount } = req.body;
      if (chequeNumber !== undefined) pending.chequeNumber = chequeNumber;
      if (bankName !== undefined) pending.bankName = bankName;
      if (chequeDate !== undefined) pending.chequeDate = chequeDate;
      if (amount !== undefined) pending.amount = Number(amount) || pending.amount;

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
        chequeDate: pending.chequeDate,
        status: "Approved",
      });
    } else if (action === "Reject") {
      const { chequeNumber, bankName, chequeDate, amount } = req.body;
      if (chequeNumber !== undefined) pending.chequeNumber = chequeNumber;
      if (bankName !== undefined) pending.bankName = bankName;
      if (chequeDate !== undefined) pending.chequeDate = chequeDate;
      if (amount !== undefined) pending.amount = Number(amount) || pending.amount;

      order.paymentHistory.push({
        amount: pending.amount,
        method: pending.method,
        note: `Payment Rejected: ${reason || "Invalid receipt/details"}`,
        date: new Date(),
        chequeImage: pending.chequeImage,
        chequeNumber: pending.chequeNumber,
        bankName: pending.bankName,
        chequeDate: pending.chequeDate,
        status: "Rejected",
      });
    }

    order.pendingPayments.splice(pmtIdx, 1);
    await order.save();

    const updatedOrder = await Order.findById(order._id).populate("distributorId", "name shopName area");
    res.json(updatedOrder);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/orders/ocr — Perform OCR on cheque image (distributor only)
export const ocrCheque = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No cheque image uploaded" });
    }

    const formData = new FormData();
    const blob = new Blob([req.file.buffer], { type: req.file.mimetype });
    formData.append("file", blob, req.file.originalname);
    
    console.log("OCR Request (ocrCheque proxy) - GEMINI_API_KEY status:", process.env.GEMINI_API_KEY ? `Present (len=${process.env.GEMINI_API_KEY.length})` : "Missing/Empty");
    
    const ocrRes = await axios.post("http://127.0.0.1:8000/ocr-cheque", formData, {
      headers: {
        "X-Gemini-Key": process.env.GEMINI_API_KEY || ""
      },
      timeout: 15000
    });

    res.json(ocrRes.data);
  } catch (error) {
    console.error("OCR proxy request failed:", error.message);
    res.status(500).json({ message: "Failed to process cheque details: " + error.message });
  }
};
