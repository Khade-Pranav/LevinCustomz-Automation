import Notification from "../models/Notification.js";

// Map to store online status: userId (as string) -> boolean
const onlineUsers = new Map();

// Helper to track/set user online status
export const setUserOnlineStatus = (userId, status) => {
  if (userId) {
    const idStr = userId.toString();
    if (status) {
      onlineUsers.set(idStr, true);
    } else {
      onlineUsers.delete(idStr);
    }
  }
};

export const isUserOnline = (userId) => {
  if (!userId) return false;
  return onlineUsers.get(userId.toString()) === true;
};

// Legacy support for admin specifically
export const setAdminOnlineStatus = (status) => {
  setUserOnlineStatus("admin", status);
};

export const getAdminOnlineStatus = () => {
  return isUserOnline("admin");
};

// POST /api/notifications — Create a custom notification
export const createNotification = async (req, res) => {
  try {
    const { type, title, message, path, recipient } = req.body;
    const notification = await Notification.create({
      recipient: recipient || null,
      type: type || "info",
      title,
      message,
      path: path || "",
    });
    
    res.status(201).json(notification);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/notifications — Get all custom notifications for the logged in user
export const getNotifications = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const isUserAdmin = req.user.role === "admin";
    
    // Mark the requesting user as online
    setUserOnlineStatus(userId, true);
    if (isUserAdmin) {
      setUserOnlineStatus("admin", true);
    }
    
    // Fetch notifications where recipient is this user (or null for admin)
    const query = isUserAdmin ? { recipient: null } : { recipient: userId };
    const notifications = await Notification.find(query).sort({ createdAt: -1 });
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// DELETE /api/notifications — Clear notifications
export const clearNotifications = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const isUserAdmin = req.user.role === "admin";
    
    // Delete notifications for this user
    const query = isUserAdmin ? { recipient: null } : { recipient: userId };
    await Notification.deleteMany(query);
    
    res.json({ message: "Notifications cleared successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/notifications/online — Mark the requesting user as online explicitly
export const markAdminOnline = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const isUserAdmin = req.user.role === "admin";
    
    setUserOnlineStatus(userId, true);
    if (isUserAdmin) {
      setUserOnlineStatus("admin", true);
    }
    
    res.json({ message: "User marked as online", isOnline: true });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
