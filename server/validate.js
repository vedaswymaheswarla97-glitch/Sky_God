// Small input validators. Each returns an object of field -> error message ({} means valid).
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const text = (v, min, max) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;
const email = v => typeof v === 'string' && v.length <= 254 && EMAIL.test(v);
// bcrypt only uses the first 72 bytes, so cap the password at 72 bytes
const password = v => typeof v === 'string' && Buffer.byteLength(v) >= 8 && Buffer.byteLength(v) <= 72 && /\d/.test(v) && /[A-Za-z]/.test(v);

exports.register = b => {
  const e = {};
  if (!text(b.name, 2, 60)) e.name = 'Name must be 2-60 characters.';
  if (!email(b.email)) e.email = 'Enter a valid email address.';
  if (!password(b.password)) e.password = 'Password must be 8-72 characters and include a letter and a number.';
  return e;
};
exports.login = b => {
  const e = {};
  if (!email(b.email)) e.email = 'Enter a valid email address.';
  if (typeof b.password !== 'string' || !b.password) e.password = 'Password is required.';
  return e;
};
exports.location = b => {
  const e = {};
  if (!text(b.name, 1, 100)) e.name = 'City name is required (max 100 characters).';
  if (b.country != null && !text(b.country, 0, 60)) e.country = 'Country must be at most 60 characters.';
  if (typeof b.latitude !== 'number' || b.latitude < -90 || b.latitude > 90) e.latitude = 'Latitude must be a number between -90 and 90.';
  if (typeof b.longitude !== 'number' || b.longitude < -180 || b.longitude > 180) e.longitude = 'Longitude must be a number between -180 and 180.';
  return e;
};
exports.feedback = b => {
  const e = {};
  if (!text(b.name, 2, 60)) e.name = 'Name must be 2-60 characters.';
  if (!email(b.email)) e.email = 'Enter a valid email address.';
  if (!text(b.message, 5, 1000)) e.message = 'Message must be 5-1000 characters.';
  return e;
};
