import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { generateToken } from '../utils/generateToken.js';

// @desc    Admin Portal Direct Password Authentication
// @route   POST /api/auth/admin-login
// @access  Public (protected via bcrypt password comparison & rate limit)
export const adminLogin = async (req, res, next) => {
  try {
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({ success: false, message: 'Admin master password is required' });
    }

    const envHash = process.env.ADMIN_PASSWORD_HASH;
    const envPlainPassword = process.env.ADMIN_PASSWORD;
    const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS, 10) || 10;

    let isMatch = false;

    if (envHash) {
      // Direct bcrypt hash comparison
      isMatch = await bcrypt.compare(password, envHash);
    } else if (envPlainPassword) {
      // Dynamic bcrypt hashing & comparison with configured salt rounds
      const dynamicHash = await bcrypt.hash(envPlainPassword, saltRounds);
      isMatch = await bcrypt.compare(password, dynamicHash);
    } else {
      return res.status(500).json({
        success: false,
        message: 'Admin security configuration is missing in server environment',
      });
    }

    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid master administrator password' });
    }

    // Generate signed JWT valid for 24 hours
    const token = generateToken('admin', 'admin');

    res.json({
      success: true,
      token,
      role: 'admin',
      expiresIn: '24h',
      message: 'Master authentication successful. Session active for 24 hours.',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify active admin session token
// @route   GET /api/auth/verify-session
// @access  Private/Admin
export const verifyAdminSession = async (req, res) => {
  res.json({
    success: true,
    valid: true,
    user: req.user,
    message: 'Active administrator session verified',
  });
};

// @desc    Authenticate user via Email & Password
// @route   POST /api/auth/login
// @access  Public
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide both email and password' });
    }

    const user = await User.findOne({ email }).select('+password');

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const token = generateToken(user._id, user.role);

    res.json({
      success: true,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        token,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Register a new user (initial setup)
// @route   POST /api/auth/register
// @access  Public / Restricted
export const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ success: false, message: 'User already exists with this email' });
    }

    const user = await User.create({
      name,
      email,
      password,
    });

    const token = generateToken(user._id, user.role);

    res.status(201).json({
      success: true,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        token,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current user profile
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req, res, next) => {
  try {
    res.json({
      success: true,
      data: req.user,
    });
  } catch (error) {
    next(error);
  }
};
