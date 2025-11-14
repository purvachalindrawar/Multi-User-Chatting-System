import { decode_token } from './security.js';

export function get_current_user_id(req, res, next) {
  const auth = req.header('authorization') || '';
  if (!auth.toLowerCase().startsWith('bearer ')) {
    return res.status(401).json({ detail: 'Missing token' });
  }
  const token = auth.split(' ', 2)[1];
  try {
    const payload = decode_token(token);
    if (payload.type !== 'access') throw new Error('bad type');
    req.user_id = payload.sub;
    return next();
  } catch {
    return res.status(401).json({ detail: 'Invalid token' });
  }
}
