import multer from "multer";

// Keep files in memory — no local folder needed at all.
// Cloudinary receives the buffer directly.
const upload = multer({ storage: multer.memoryStorage() });

export default upload;
