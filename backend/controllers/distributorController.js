import Distributor from "../models/Distributor.js";
import bcrypt from "bcryptjs";
import generateToken from "../utils/generateToken.js";

// POST /api/distributors/login
export const loginDistributor = async (req, res) => {
  try {
    const { shopName, contact, password } = req.body;

    if (!shopName || !shopName.trim()) {
      return res.status(400).json({ message: "Shop Name is required" });
    }
    if (!/^[a-z0-9_]+$/.test(shopName.trim())) {
      return res.status(400).json({ message: "Shop Name must be lowercase letters, numbers, and underscores only (no spaces or special characters)." });
    }
    if (!contact || !contact.trim()) {
      return res.status(400).json({ message: "Mobile Number is required" });
    }
    if (!password || !password.trim()) {
      return res.status(400).json({ message: "Password is required" });
    }

    // Find distributor matching both shopName and contact (mobile number)
    const distributor = await Distributor.findOne({
      shopName: shopName.trim(),
      contact: contact.trim(),
    });

    if (!distributor) {
      return res.status(404).json({ message: "Distributor not found with matching Shop Name and Mobile Number" });
    }

    const isMatch = await bcrypt.compare(password, distributor.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Incorrect password" });
    }

    // Block deactivated accounts
    if (distributor.isActive === false) {
      return res.status(403).json({
        message: "Your account has been deactivated. Please contact the administrator."
      });
    }

    res.json({
      token: generateToken(distributor._id),
      user: {
        id: distributor._id,
        name: distributor.name,
        shopName: distributor.shopName,
        role: distributor.role,
        area: distributor.area || null,
      }
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Distributor login failed" });
  }
};
