require('dotenv').config();

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/bus_gate',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpires: process.env.JWT_EXPIRES_IN || '12h',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
  superAdmin: {
    name: process.env.SUPERADMIN_NAME || 'Super Admin',
    username: (process.env.SUPERADMIN_USERNAME || 'superadmin').toLowerCase(),
    password: process.env.SUPERADMIN_PASSWORD,
  },
};

if (!env.jwtSecret || env.jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be set in server/.env and be at least 32 characters long.');
}

module.exports = env;
