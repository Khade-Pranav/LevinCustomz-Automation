import mongoose from "mongoose";

const customerOrderSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    customerName: {
      type: String,
      required: true,
    },
    customerEmail: {
      type: String,
      required: true,
    },
    customerContact: {
      type: String,
    },
    products: [
      {
        _id: { type: mongoose.Schema.Types.ObjectId, required: true },
        name: { type: String, required: true },
        image: { type: String },
        category: { type: String },
        qty: { type: Number, required: true, min: 1 },
        customerPrice: { type: Number, required: true },
        size: { type: String },
      }
    ],
    totalAmount: {
      type: Number,
      required: true,
    },
    paymentMode: {
      type: String,
      enum: ["online"],
      default: "online",
    },
    chequeImage: {
      type: String,
      default: "",
    },
    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending",
    },
    orderStatus: {
      type: String,
      enum: ["Pending Review", "Approved", "Rejected"],
      default: "Pending Review",
    },
    receivedAmount: {
      type: Number,
      default: 0,
    },
    dueAmount: {
      type: Number,
      default: 0,
    },
    paymentStatus: {
      type: String,
      enum: ["Pending Payment", "Partially Paid", "Fully Paid", "Cancelled"],
      default: "Pending Payment",
    },
    paymentHistory: [
      {
        amount: { type: Number, required: true },
        date: { type: Date, default: Date.now },
        method: { type: String, enum: ["Cheque", "Online", "Cash"], default: "Online" },
        note: String,
        chequeImage: String,
        chequeNumber: String,
        bankName: String,
        status: { type: String, enum: ["Approved", "Rejected"], default: "Approved" },
      }
    ],

    pendingPayments: [
      {
        amount: { type: Number, required: true },
        method: { type: String, enum: ["Cheque", "Online", "Cash"], default: "Online" },
        chequeNumber: String,
        bankName: String,
        chequeImage: String,
        date: { type: Date, default: Date.now },
      }
    ],
  },
  {
    timestamps: true,
  }
);

// Mongoose pre-save middleware to automate payment status logic and status field syncing
customerOrderSchema.pre("save", function (next) {
  // Sync status (legacy) and orderStatus (new)
  if (this.isModified("orderStatus")) {
    if (this.orderStatus === "Pending Review") {
      this.status = "Pending";
    } else {
      this.status = this.orderStatus;
    }
  } else if (this.isModified("status")) {
    if (this.status === "Pending") {
      this.orderStatus = "Pending Review";
    } else {
      this.orderStatus = this.status;
    }
  }

  // Calculate dueAmount = totalAmount - receivedAmount
  const total = this.totalAmount || 0;
  const received = this.receivedAmount || 0;
  this.dueAmount = Math.max(0, total - received);

  // Set paymentStatus based on business rules
  if (this.orderStatus === "Rejected" || this.status === "Rejected") {
    this.paymentStatus = "Cancelled";
  } else if (received === 0) {
    this.paymentStatus = "Pending Payment";
  } else if (this.dueAmount > 0) {
    this.paymentStatus = "Partially Paid";
  } else {
    this.paymentStatus = "Fully Paid";
  }

  if (typeof next === "function") next();
});

export default mongoose.model("CustomerOrder", customerOrderSchema);
