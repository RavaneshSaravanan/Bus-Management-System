const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const env = require('./config/env');
const app = require('./app');
const User = require('./models/User');
const Bus = require('./models/Bus');
const BusTransaction = require('./models/BusTransaction');
const RouteModel = require('./models/Route');
const Shift = require('./models/Shift');
const Setting = require('./models/Setting');
const Role = require('./models/Role');
const { ROLES } = require('./config/constants');
const { seedUsers, seedMasterData } = require('./scripts/seed');
const { initDefaultRoles } = require('./services/roleService');

async function bootstrap() {
  await initDefaultRoles();
  await seedMasterData();
  await seedUsers();
}

async function start() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri);
  console.log('MongoDB connected');
  await Promise.all([User, Bus, BusTransaction, RouteModel, Shift, Setting, Role].map((m) => m.syncIndexes()));
  await bootstrap();
  app.listen(env.port, () => console.log(`API listening on http://localhost:${env.port}`));
}

start().catch((e) => {
  console.error('Failed to start:', e.message);
  process.exit(1);
});
