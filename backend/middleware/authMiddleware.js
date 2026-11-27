import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Distributor from "../models/Distributor.js";

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    let user = await User.findById(decoded.id).select("-password");
    if (!user) {
      user = await Distributor.findById(decoded.id).select("-password");
    }

    if (!user) {
      return res.status(401).json({
        message: "User not found",
      });
    }

    if (user.isActive === false) {
      return res.status(401).json({
        message: "Your account has been deactivated. Please contact the administrator.",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid Token",
    });
  }
};

export default protect;
