/**
 * Custom operational error carrying an HTTP status code.
 * Caught by Express's global error handler.
 */
class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
  }
}

module.exports = { AppError };
