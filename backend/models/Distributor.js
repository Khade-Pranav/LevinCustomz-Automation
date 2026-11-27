import mongoose from "mongoose";

const distributorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },

    shopName: {
      type: String,
      required: true,
      unique: true,
    },

    contact: {
      type: String,
      required: true,
      unique: true,
    },

    password: {
      type: String,
      required: true,
    },

    role: {
      type: String,
      default: "distributor",
    },

    area: {
      type: String,
      default: "",
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    cart: {
      type: [
        {
          productId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true,
          },
          qty: { type: Number, required: true, min: 1 },
          size: { type: String, default: "" },
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("Distributor", distributorSchema);
