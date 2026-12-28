// Takes the letters players send from inside the game ("Tell us what you think") and keeps each one as a small text file
// in a private Vercel Blob store: Vercel dashboard > this project > Storage. Nobody else can read them there.
// Nothing about the sender is kept apart from what is in the letter: no address, no name, no cookie.
const { put } = require('@vercel/blob');

const TOPICS = { love: 'I love it', stuck: 'I got stuck', broken: 'Something broke', idea: 'I have an idea', hard: 'Too hard', easy: 'Too easy', slow: 'Slow on my computer' };
const ABOUT = ['version', 'level', 'story', 'played', 'language', 'graphics', 'card', 'window'];
const HOUR = 3600e3, EACH = 6, ALL = 120;
const seen = new Map();                                   // who wrote how often in the last hour, only in memory
const often = (who, max, now) => {
  const l = (seen.get(who) || []).filter(t => now - t < HOUR);
  if (l.length >= max) { seen.set(who, l); return true; }
  l.push(now); seen.set(who, l); return false;
};
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const no = (code, why) => res.status(code).json({ ok: false, why });
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return no(405, 'only POST'); }
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) return no(415, 'only JSON');
  if (+(req.headers['content-length'] || 0) > 8000) return no(413, 'too long');
  let b; try { b = req.body; if (typeof b === 'string') b = JSON.parse(b); } catch { return no(400, 'not JSON'); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return no(400, 'not a letter');

  const rate = Number.isInteger(b.rate) && b.rate >= 1 && b.rate <= 5 ? b.rate : 0;
  const topics = Array.isArray(b.topics) ? Object.keys(TOPICS).filter(t => b.topics.includes(t)) : [];
  const text = clean(b.text, 500);
  if (!rate && !topics.length && !text) return no(400, 'empty');
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) return no(503, 'no mailbox yet');

  const now = Date.now(), who = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || '?';
  if (seen.size > 5000) seen.clear();
  if (often(who, EACH, now) || often('*', ALL, now)) return no(429, 'too many');

  const about = b.about && typeof b.about === 'object' ? ABOUT.filter(k => b.about[k] != null).map(k => `${k}: ${clean(b.about[k], 80).replace(/\n/g, ' ')}`) : [];
  const stars = rate ? `${rate} of 5` : 'no rating', said = topics.map(t => TOPICS[t]).join(', ');
  const letter = [`${stars}${said ? '\n' + said : ''}`, text || '(no words)', about.join('\n')].filter(Boolean).join('\n\n') + '\n';
  // The file name already tells the most important part, so the list in the dashboard can be read like an inbox.
  const day = new Date(now).toISOString().slice(0, 16).replace('T', ' ').replace(':', '.');
  const words = text.normalize('NFKC').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 50).trim();
  const name = `feedback/${day} ${stars}${topics.length ? ' ' + topics.join('+') : ''}${words ? ' - ' + words : ''}.txt`;
  try {
    await put(name, letter, { access: 'private', addRandomSuffix: true, contentType: 'text/plain; charset=utf-8' });
    res.status(200).json({ ok: true });
  } catch (e) {
    console.error('feedback could not be kept:', e.message);
    no(502, 'could not be kept');
  }
};
