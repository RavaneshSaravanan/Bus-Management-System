const mongoose = require('mongoose');
const ApiError = require('./ApiError');

const str = (v, label, { min = 1, max = 200, required = true } = {}) => {
  if (v === undefined || v === null || v === '') {
    if (required) throw new ApiError(400, `${label} is required`);
    return undefined;
  }
  if (typeof v !== 'string') throw new ApiError(400, `${label} must be text`);
  const s = v.trim();
  if (required && s.length < min) throw new ApiError(400, `${label} must be at least ${min} characters`);
  if (s.length > max) throw new ApiError(400, `${label} must be at most ${max} characters`);
  return s;
};

const objectId = (v, label, required = true) => {
  if (v === undefined || v === null || v === '') {
    if (required) throw new ApiError(400, `${label} is required`);
    return undefined;
  }
  if (typeof v !== 'string' || !mongoose.isValidObjectId(v) || v.length !== 24) throw new ApiError(400, `${label} is invalid`);
  return v;
};

const num = (v, label, { min = 0, max = 1e9, integer = false } = {}) => {
  if (v === undefined || v === null || v === '' || typeof v === 'boolean') throw new ApiError(400, `${label} is required`);
  const n = Number(v);
  if (!Number.isFinite(n)) throw new ApiError(400, `${label} must be a number`);
  if (integer && !Number.isInteger(n)) throw new ApiError(400, `${label} must be a whole number`);
  if (n < min) throw new ApiError(400, `${label} cannot be less than ${min}`);
  if (n > max) throw new ApiError(400, `${label} cannot be more than ${max}`);
  return n;
};

const bool = (v) => v === true || v === 'true' || v === 1 || v === '1';

const password = (p) => {
  if (typeof p !== 'string' || p.length < 8) throw new ApiError(400, 'Password must be at least 8 characters');
  if (p.length > 100) throw new ApiError(400, 'Password is too long');
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/[0-9]/.test(p)) {
    throw new ApiError(400, 'Password must contain upper-case, lower-case letters and a number');
  }
  return p;
};

const hexColor = (v, label) => {
  if (typeof v !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(v)) throw new ApiError(400, `${label} must be a hex colour like #7c3aed`);
  return v.toLowerCase();
};

const time = (v, label) => {
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new ApiError(400, `${label} must be HH:mm`);
  return v;
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { str, objectId, num, bool, password, hexColor, time, escapeRegex };
