import multer from 'multer';

// Use memory storage so we can process buffers through Sharp before uploading to Cloudinary
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file format. Only JPEG, PNG, WEBP, and GIF images are permitted.'), false);
  }
};

export const upload = multer({
  storage,
  fileFilter,
  limits: {
    // Matches the limit communicated by the project-image picker in admin.
    fileSize: 10 * 1024 * 1024, // 10 MB max
  },
});
