// Authentication Middleware

const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRE = process.env.JWT_EXPIRE || '7d';

// Generate JWT Token
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, JWT_SECRET, {
    expiresIn: JWT_EXPIRE
  });
};

// Verify Token Middleware
const protect = async (req, res, next) => {
  let token;
  
  // Check for token in Authorization header
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      
      // Verify token
      const decoded = jwt.verify(token, JWT_SECRET);
      
      // Get user from token
      const user = await User.findById(decoded.id).select('-password');
      
      if (!user) {
        return res.status(401).json({ message: 'User not found' });
      }
      
      req.user = user;
      next();
    } catch (error) {
      console.error('Auth middleware error:', error.message);
      
      if (error.name === 'JsonWebTokenError') {
        return res.status(401).json({ message: 'Invalid token' });
      }
      
      if (error.name === 'TokenExpiredError') {
        return res.status(401).json({ message: 'Token expired' });
      }
      
      return res.status(401).json({ message: 'Not authorized' });
    }
  }
  
  if (!token) {
    return res.status(401).json({ message: 'No token provided' });
  }
};

// Optional auth - doesn't require login but populates user if token exists
const optionalAuth = async (req, res, next) => {
  let token;
  
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (user) req.user = user;
    } catch (error) {
      // Silently continue without user
    }
  }
  
  next();
};

// Check ownership middleware
const checkOwnership = (req, res, next) => {
  const resourceUserId = req.resource?.userId?.toString() || req.resource?.userId;
  
  if (!req.user) {
    return res.status(401).json({ message: 'Not authorized' });
  }
  
  if (resourceUserId !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Not authorized to modify this resource' });
  }
  
  next();
};

module.exports = {
  generateToken,
  protect,
  optionalAuth,
  checkOwnership
};
