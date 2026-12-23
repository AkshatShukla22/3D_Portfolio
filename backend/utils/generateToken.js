import jwt from 'jsonwebtoken';

export const generateToken = (id = 'admin', role = 'admin') => {
  return jwt.sign(
    { id, role },
    process.env.JWT_SECRET || 'dev_jwt_secret_portfolio_akshat_secure_key_12345',
    {
      expiresIn: process.env.JWT_EXPIRE || '24h',
    }
  );
};
