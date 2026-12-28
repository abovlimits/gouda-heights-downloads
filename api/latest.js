// Tells the website and the game which version is the newest.
// It reads the newest published release on GitHub, so publishing a release there is all it takes. Drafts and pre-releases do not count.
const REPO = 'abovlimits/gouda-heights-downloads';
const PAGE = `https://github.com/${REPO}/releases/latest`;
const ask = (url, more) => fetch(url, { headers: { 'User-Agent': 'gouda-heights-website' }, signal: AbortSignal.timeout(5000), ...more });

const fromApi = async () => {
  const r = await ask(`https://api.github.com/repos/${REPO}/releases/latest`);
  if (r.status === 404) return { version: null };         // nothing released yet
  if (!r.ok) throw new Error('GitHub answered ' + r.status);
  const d = await r.json(), f = d.assets.find(a => /\.exe$/i.test(a.name));
  return {
    version: d.tag_name.replace(/^v/i, ''), date: d.published_at, notes: d.body || '', page: d.html_url,
    file: f ? { name: f.name, url: f.browser_download_url, size: f.size } : null,
  };
};
// GitHub limits how often its API may be asked. Its ordinary pages are not limited like that, so they are the second try.
const fromPage = async () => {
  const to = (await ask(PAGE, { redirect: 'manual' })).headers.get('location') || '', m = to.match(/\/releases\/tag\/v?(\d[\w.-]*)$/i);
  if (!m) throw new Error('no version in ' + to);
  return { version: m[1], date: null, notes: '', page: to, file: null };
};

module.exports = async (req, res) => {
  try {
    const out = await fromApi().catch(e => { console.warn(e.message); return fromPage(); });
    // Kept for two minutes, then for one more while a fresh look is under way. "Nothing yet" is only kept for a moment.
    res.setHeader('Cache-Control', `public, max-age=0, s-maxage=${out.version ? 120 : 10}, stale-while-revalidate=60`);
    res.status(200).json(out);
  } catch (e) {
    console.error(e.message);
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ version: null });
  }
};
