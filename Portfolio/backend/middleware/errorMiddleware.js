import multer from 'multer';

export const notFound = (req, res, next) => {
  const error = new Error(`Resource Not Found — ${req.originalUrl}`);
  res.status(404);
  next(error);
};

export const errorHandler = (err, req, res, next) => {
  // Handle Multer upload errors gracefully with informative client messages
  if (err instanceof multer.MulterError) {
    let message = 'File upload error.';
    let status = 400;

    switch (err.code) {
      case 'LIMIT_FILE_SIZE':
        message = 'The uploaded file exceeds the 10MB file size limit.';
        status = 413;
        break;
      case 'LIMIT_FILE_COUNT':
      case 'LIMIT_UNEXPECTED_FILE':
        message = 'Too many images uploaded at once, or unexpected file field received. A maximum of 30 images can be uploaded per project.';
        status = 400;
        break;
      case 'LIMIT_PART_COUNT':
        message = 'Too many parts in multipart form data.';
        status = 400;
        break;
      default:
        message = err.message || 'Error processing uploaded files.';
        status = 400;
    }

    return res.status(status).json({
      success: false,
      message,
    });
  }

  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;

  res.status(statusCode).json({
    success: false,
    message: err.message || 'An unexpected internal server error occurred',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

