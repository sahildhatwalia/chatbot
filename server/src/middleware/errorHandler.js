export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, req, res, _next) {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'File is too large. Please upload a smaller document.' });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid resource ID format.' });
  }

  if (err.name === 'ZodError') {
    const firstIssue = err.issues?.[0]?.message || 'Invalid request data.';
    return res.status(400).json({ error: firstIssue, issues: err.issues });
  }

  const status = err.status || 500;
  const message =
    status >= 500
      ? err.message || 'Something went wrong on the server. Please try again.'
      : err.message;

  if (status >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl}:`, err);
  }

  return res.status(status).json({ error: message });
}

