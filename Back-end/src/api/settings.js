const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const Setting = require('../models/Setting');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const v = require('../utils/validate');
const { ROLES } = require('../config/constants');
const { authenticate, authorize } = require('../middleware/auth');
const { logActivity } = require('../utils/activity');

const router = express.Router();
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const publicView = (s) => ({
  appName: s.appName,
  primaryColor: s.primaryColor,
  secondaryColor: s.secondaryColor,
  logoUrl: s.logoFile ? `/uploads/${s.logoFile}` : null,
  timezone: s.timezone,
});
const fullView = (s) => ({
  ...publicView(s),
  duplicateScanWindowSeconds: s.duplicateScanWindowSeconds,
  securityCanCorrect: s.securityCanCorrect,
  maxHeadcount: s.maxHeadcount,
  headcountBasis: s.headcountBasis,
});

// Public: needed by the login page for branding
router.get('/public', asyncHandler(async (req, res) => res.json(publicView(await Setting.get()))));

router.use(authenticate, authorize(ROLES.SUPER_ADMIN, 'settings.view'));

router.get('/', asyncHandler(async (req, res) => res.json(fullView(await Setting.get()))));

router.put(
  '/',
  authorize(ROLES.SUPER_ADMIN, 'settings.edit'),
  asyncHandler(async (req, res) => {
    const s = await Setting.get();
    const before = fullView(s);
    const b = req.body;
    if (b.appName !== undefined) s.appName = v.str(b.appName, 'Application name', { max: 60 });
    if (b.primaryColor !== undefined) s.primaryColor = v.hexColor(b.primaryColor, 'Primary colour');
    if (b.secondaryColor !== undefined) s.secondaryColor = v.hexColor(b.secondaryColor, 'Secondary colour');
    if (b.timezone !== undefined) {
      try { new Intl.DateTimeFormat('en', { timeZone: b.timezone }); } catch { throw new ApiError(400, 'Invalid timezone'); }
      s.timezone = b.timezone;
    }
    if (b.duplicateScanWindowSeconds !== undefined) s.duplicateScanWindowSeconds = v.num(b.duplicateScanWindowSeconds, 'Duplicate scan window', { min: 0, max: 3600, integer: true });
    if (b.securityCanCorrect !== undefined) s.securityCanCorrect = v.bool(b.securityCanCorrect);
    if (b.maxHeadcount !== undefined) s.maxHeadcount = v.num(b.maxHeadcount, 'Maximum headcount', { min: 1, max: 1000, integer: true });
    if (b.headcountBasis !== undefined) {
      if (!['ALL', 'IN', 'OUT'].includes(b.headcountBasis)) throw new ApiError(400, 'Headcount basis must be ALL, IN or OUT');
      s.headcountBasis = b.headcountBasis;
    }
    s.updatedBy = req.user._id;
    await s.save();
    await logActivity(req, 'SETTINGS_UPDATE', { entity: 'Setting', previous: before, updated: fullView(s) });
    res.json(fullView(s));
  })
);

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, `logo-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${file.mimetype === 'image/png' ? '.png' : '.jpg'}`),
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => (['image/png', 'image/jpeg'].includes(file.mimetype) ? cb(null, true) : cb(new ApiError(400, 'Logo must be a PNG or JPG image'))),
});

const removeFile = (name) => name && fs.unlink(path.join(UPLOAD_DIR, path.basename(name)), () => {});

router.post(
  '/logo',
  upload.single('logo'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new ApiError(400, 'Choose a logo file');
    // verify real file signature, not just the declared mime type
    const head = fs.readFileSync(req.file.path).subarray(0, 4);
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isJpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpg) {
      removeFile(req.file.filename);
      throw new ApiError(400, 'The file is not a valid PNG or JPG image');
    }
    const s = await Setting.get();
    const old = s.logoFile;
    s.logoFile = req.file.filename;
    s.updatedBy = req.user._id;
    await s.save();
    removeFile(old);
    await logActivity(req, 'LOGO_UPDATE', { entity: 'Setting', previous: { logo: old }, updated: { logo: s.logoFile } });
    res.json(fullView(s));
  })
);

router.delete(
  '/logo',
  asyncHandler(async (req, res) => {
    const s = await Setting.get();
    const old = s.logoFile;
    s.logoFile = null;
    await s.save();
    removeFile(old);
    await logActivity(req, 'LOGO_REMOVE', { entity: 'Setting', previous: { logo: old } });
    res.json(fullView(s));
  })
);

module.exports = router;
