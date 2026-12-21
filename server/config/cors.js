const DEFAULT_ORIGIN = 'http://localhost:5173';

function normalizeOrigin(value) {
  return value.trim().replace(/\/+$/, '');
}

function getAllowedOrigins() {
  const raw = process.env.CLIENT_URL || '';
  const origins = raw
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  return origins.length > 0 ? origins : [DEFAULT_ORIGIN];
}

function corsOriginValidator(origin, callback) {
  // Allow non-browser requests (curl, server-to-server, health checks) without an Origin header.
  if (!origin) {
    return callback(null, true);
  }

  const normalized = normalizeOrigin(origin);
  const allowed = getAllowedOrigins();
  if (allowed.includes(normalized)) {
    return callback(null, true);
  }

  return callback(new Error(`Origin ${origin} is not allowed by CORS`));
}

module.exports = {
  getAllowedOrigins,
  corsOriginValidator,
};
