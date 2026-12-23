import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';

export const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET || 'dev_jwt_secret_portfolio_akshat_secure_key_12345'
      );

      // Check if it's the environment-configured master admin token
      if (decoded.id === 'admin' || decoded.role === 'admin') {
        req.user = { id: 'admin', role: 'admin', name: 'Master Administrator' };
        return next();
      }

      // If it's a valid MongoDB ObjectId
      if (mongoose.Types.ObjectId.isValid(decoded.id)) {
        req.user = await User.findById(decoded.id).select('-password');
        if (req.user) {
          return next();
        }
      }

      return res.status(401).json({ success: false, message: 'User authorization failed' });
    } catch (error) {
      console.error('[Auth Error]', error.message);
      return res.status(401).json({ success: false, message: 'Session expired or token invalid. Please re-authenticate.' });
    }
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'Not authorized: Access token required' });
  }
};

export const requireAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    return next();
  }
  return res.status(403).json({ success: false, message: 'Access denied: Administrator privileges required' });
};
