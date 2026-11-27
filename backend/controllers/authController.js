import User from "../models/User.js";
import Distributor from "../models/Distributor.js";
import bcrypt from "bcryptjs";
import generateToken from "../utils/generateToken.js";

// ── Validation helpers ────────────────────────────────────────────────────────
const EMAIL_RE = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;
const PHONE_RE = /^(\+91|91|0)?[6-9]\d{9}$/;
const validateEmail = (email) => EMAIL_RE.test((email || "").trim());
const validatePhone = (phone) => PHONE_RE.test((phone || "").replace(/[\s\-]/g, ""));

// ── POST /api/auth/register — public customer self-registration ───────────────
export const registerCustomer = async (req, res) => {
  try {
    const { name, email, password, contact } = req.body;

    if (!name || !name.trim())
      return res.status(400).json({ message: "Name is required" });
    if (name.trim().length < 2)
      return res.status(400).json({ message: "Name must be at least 2 characters" });

    if (!email || !email.trim())
      return res.status(400).json({ message: "Email is required" });
    if (!validateEmail(email))
      return res.status(400).json({ message: "Enter a valid email address (e.g. name@domain.com)" });

    if (!password || !password.trim())
      return res.status(400).json({ message: "Password is required" });
    if (password.trim().length < 6)
      return res.status(400).json({ message: "Password must be at least 6 characters" });

    if (contact && contact.trim() && !validatePhone(contact))
      return res.status(400).json({ message: "Enter a valid Indian mobile number (e.g. +91 98201 11001)" });

    const emailKey = email.trim().toLowerCase();
    const existing = await User.findOne({ email: emailKey });
    if (existing)
      return res.status(409).json({ message: "This email is already registered" });

    const hashed = await bcrypt.hash(password.trim(), 10);
    const customer = await User.create({
      name:     name.trim(),
      email:    emailKey,
      password: hashed,
      contact:  contact?.trim() || "",
      role:     "customer",
      isActive: true,
      cart:     [],
    });

    const token = generateToken(customer._id);
    res.status(201).json({
      token,
      user: {
        id:   customer._id,
        name: customer.name,
        role: customer.role,
        email: customer.email,
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Registration failed" });
  }
};

export const loginUser =
  async (req, res) => {

    const { email, password } =
      req.body;

    const user =
      await User.findOne({ email });

    if (!user) {

      return res.status(404).json({
        message: "User not found"
      });

    }

    const isMatch =
      await bcrypt.compare(
        password,
        user.password
      );

    if (!isMatch) {

      return res.status(400).json({
        message:
          "Invalid credentials"
      });

    }

    // Block deactivated accounts
    if (user.isActive === false) {
      return res.status(403).json({
        message: "Your account has been deactivated. Please contact the administrator."
      });
    }

    if (user.role === "admin" || user.role === "distributor") {
      const { setUserOnlineStatus } = await import("./notificationController.js");
      setUserOnlineStatus(user._id, true);
      if (user.role === "admin") {
        const { setAdminOnlineStatus } = await import("./notificationController.js");
        setAdminOnlineStatus(true);
      }
    }

    res.json({

      token:
        generateToken(user._id),

      user: {
        id: user._id,
        name: user.name,
        role: user.role,
        area: user.area || null,
      }

    });

  };

export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Current and new passwords are required" });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: "New password must be at least 6 characters" });
    }

    let user = await User.findById(req.user.id);
    let Model = User;
    if (!user) {
      user = await Distributor.findById(req.user.id);
      Model = Distributor;
    }
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Incorrect current password" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: "Password updated successfully" });
  } catch (err) {
    res.status(500).json({ message: "Failed to change password" });
  }
};

export const getMe = async (req, res) => {
  try {
    let user = await User.findById(req.user.id).select("-password");
    if (!user) {
      user = await Distributor.findById(req.user.id).select("-password");
    }
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch profile details" });
  }
};
