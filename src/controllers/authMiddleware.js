const jwt = require('jsonwebtoken');

// Middleware: Verifies the user is logged in with a valid JWT
const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Extracts token after "Bearer"

  if (!token) return res.status(401).json({ error: 'Access Denied: No Token Provided!' });

  try {
    const verified = jwt.verify(token, process.env.JWT_SECRET || 'lipa_safety_secret_key');
    req.user = verified;
    next();
  } catch (err) {
    res.status(403).json({ error: 'Invalid or Expired Token' });
  }
};

// Middleware: Verifies the user has the specific role needed
const requireRole = (rolesArray) => {
  return (req, res, next) => {
    if (!rolesArray.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Insufficient permissions.' });
    }
    next();
  };
};

module.exports = { verifyToken, requireRole };