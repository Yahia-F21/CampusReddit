const errorHandler = (err, _req, res, _next) => {
  const statusCode = err.statusCode || err.status || 500;

  if (err.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(400).json({
      message: `${duplicateField.charAt(0).toUpperCase() + duplicateField.slice(1)} already exists`,
    });
  }

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((val) => val.message);
    return res.status(400).json({
      message: messages[0] || 'Validation failed',
      errors: messages,
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      message: 'Invalid ID format',
    });
  }

  if (statusCode >= 500) {
    console.error(err);
    return res.status(statusCode).json({
      message: 'Internal server error',
    });
  }

  return res.status(statusCode).json({
    message: err.message || 'Request error',
  });
};

module.exports = errorHandler;
