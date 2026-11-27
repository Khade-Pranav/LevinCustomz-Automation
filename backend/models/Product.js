import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    name: String,

    category: String,

    description: {
      type: String,
      default: "",
    },

    stock: Number,

    distributorPrice: Number,

    customerPrice: Number,

    images: {
      type: [String],
      default: [],
    },

    lowStockLimit: {
      type: Number,
      default: 10,
    },

    predictedDemand: {
      type: Number,
      default: 0,
    },

    salesVelocity: {
      type: Number,
      default: 0,
    },

    daysToDepletion: {
      type: Number,
      default: -1, // -1 means N/A (not enough sales velocity data)
    },

    sizes: {
      type: [{
        size: { type: String, required: true },
        stock: { type: Number, default: 0 },
        distributorPrice: { type: Number, default: 0 },
        customerPrice: { type: Number, default: 0 },
      }],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

productSchema.pre("save", function (next) {
  if (this.sizes && this.sizes.length > 0) {
    this.stock = this.sizes.reduce((sum, s) => sum + (s.stock || 0), 0);
    // Compute product-level prices as minimum from all sizes
    const prices = this.sizes.filter(s => s.distributorPrice > 0);
    if (prices.length > 0) {
      this.distributorPrice = Math.min(...prices.map(s => s.distributorPrice));
    }
    const mrps = this.sizes.filter(s => s.customerPrice > 0);
    if (mrps.length > 0) {
      this.customerPrice = Math.min(...mrps.map(s => s.customerPrice));
    }
  }
  if (typeof next === "function") next();
});

export default mongoose.model("Product", productSchema);
