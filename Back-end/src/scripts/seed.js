const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const User = require('../models/User');
const RouteModel = require('../models/Route');
const Shift = require('../models/Shift');
const Setting = require('../models/Setting');
const { ROLES } = require('../config/constants');

const DEFAULT_ACCOUNTS = [
  {
    name: 'Super Admin',
    username: 'superadmin',
    password: process.env.SUPERADMIN_PASSWORD || 'superadmin123',
    role: ROLES.SUPER_ADMIN,
  },
  {
    name: 'Admin',
    username: 'admin',
    password: process.env.ADMIN_PASSWORD || 'admin123',
    role: ROLES.ADMIN,
  },
  {
    name: 'Security Officer',
    username: 'security',
    password: process.env.SECURITY_PASSWORD || 'security123',
    role: ROLES.SECURITY,
  },
];

const DEFAULT_ROUTES = [
  { name: 'Main Plant - North Campus', code: 'R-01', distanceKm: 18, isActive: true },
  { name: 'Main Plant - South City', code: 'R-02', distanceKm: 25, isActive: true },
  { name: 'Hostel Express - Sector 4', code: 'R-03', distanceKm: 12, isActive: true },
];

const DEFAULT_SHIFTS = [
  { name: 'Morning Shift (A)', startTime: '06:00', endTime: '14:00', isActive: true },
  { name: 'General Shift (G)', startTime: '09:00', endTime: '17:30', isActive: true },
  { name: 'Evening Shift (B)', startTime: '14:00', endTime: '22:00', isActive: true },
  { name: 'Night Shift (C)', startTime: '22:00', endTime: '06:00', isActive: true },
];

async function seedUsers() {
  console.log('--- Checking & Seeding Default Accounts ---');
  for (const acc of DEFAULT_ACCOUNTS) {
    const existing = await User.findOne({ username: acc.username.toLowerCase() });
    if (!existing) {
      const hash = await bcrypt.hash(acc.password, 12);
      await User.create({
        name: acc.name,
        username: acc.username.toLowerCase(),
        role: acc.role,
        passwordHash: hash,
        isActive: true,
      });
      console.log(`[SEED] Created default account: ${acc.username} (Role: ${acc.role})`);
    } else {
      console.log(`[SEED] Account exists: ${acc.username} (Role: ${existing.role})`);
    }
  }
}

async function seedMasterData() {
  await Setting.get();

  const routeCount = await RouteModel.countDocuments();
  if (routeCount === 0) {
    await RouteModel.insertMany(DEFAULT_ROUTES);
    console.log(`[SEED] Seeded ${DEFAULT_ROUTES.length} initial routes.`);
  }

  const shiftCount = await Shift.countDocuments();
  if (shiftCount === 0) {
    await Shift.insertMany(DEFAULT_SHIFTS);
    console.log(`[SEED] Seeded ${DEFAULT_SHIFTS.length} initial shifts.`);
  }
}

async function runSeed() {
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.mongoUri);
    console.log('Connected to MongoDB for seeding');

    await seedUsers();
    await seedMasterData();

    console.log('Database seeding completed successfully.');
  } catch (err) {
    console.error('Seeding error:', err);
    throw err;
  }
}

module.exports = { seedUsers, seedMasterData, runSeed };

if (require.main === module) {
  runSeed()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}
