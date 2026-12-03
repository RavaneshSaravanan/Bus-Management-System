const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const env = require('./config/env');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: { ...helmet.contentSecurityPolicy.getDefaultDirectives(), 'img-src': ["'self'", 'data:', 'blob:'] },
    },
  })
);
app.use(cors({ origin: env.clientOrigins, credentials: false }));
app.use(express.json({ limit: '200kb' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
app.use('/api/auth', require('./api/auth'));
app.use('/api/users', require('./api/users'));
app.use('/api/roles', require('./api/roles'));
app.use('/api/buses', require('./api/buses'));
app.use('/api/routes', require('./api/routes'));
app.use('/api/shifts', require('./api/shifts'));
app.use('/api/gate', require('./api/gate'));
app.use('/api/transactions', require('./api/transactions'));
app.use('/api/dashboard', require('./api/dashboard'));
app.use('/api/reports', require('./api/reports'));
app.use('/api/logs', require('./api/logs'));
app.use('/api/settings', require('./api/settings'));
app.use('/api', notFound);

app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads'), { maxAge: '1h', index: false }));

// Serve the built React app in production (npm run build in /client)
const dist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use(errorHandler);
module.exports = app;
