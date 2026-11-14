import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

/**
 * Files whose name never changes but whose content does: the page shell, the
 * service worker and its manifest, the app manifest, translations, icons.
 * They must be checked on every visit - with "keep a year" a phone that had
 * the site once kept an old copy (2026-11-09: a scanned table QR opened the
 * old app, which did not know the customers' window, and showed the login).
 * Hashed bundles (main-ABC123.js) never change, so they keep the long cache.
 */
const ALWAYS_CHECK = /(^|\/)(index(\.csr)?\.html|ngsw\.json|ngsw-worker\.js|safety-worker\.js|worker-basic\.min\.js|manifest\.webmanifest|favicon[^/]*|baronix-b-[^/]*)$|\/assets\/i18n\//;

/**
 * The APKs moved to the backend (owner, 2026-11-13). Links people already
 * shared (/downloads/baronixtz-1.0.x.apk) go to the newest one there.
 */
app.get(/^\/downloads\/baronixtz-[\d.]+\.apk$/, (_req, res) => {
  res.redirect(302, 'https://api.baronixtz.com/public/app/latest/download');
});

/**
 * A staff member's own app (owner, 2026-11-14): the manifest that makes their
 * page (/m/<token>) install under their own name and initials - its own app
 * on the phone beside BaronixTZ, opening straight on their page.
 */
const API_URL = process.env['API_URL'] || 'https://api.baronixtz.com';
app.get('/m/:token/manifest.webmanifest', async (req, res) => {
  const token = String(req.params['token'] || '');
  if (!/^[a-z0-9]{20,48}$/.test(token)) {
    res.status(404).end();
    return;
  }
  let who: { name?: string; shortName?: string } = {};
  try {
    const r = await fetch(`${API_URL}/public/staffApp/${token}/who`);
    who = ((await r.json()) as { data?: typeof who })?.data || {};
  } catch {
    // Offline backend: still a working manifest, with a plain name.
  }
  const icon = (size: number) => ({
    src: `${API_URL}/public/staffApp/${token}/icon/${size}`,
    sizes: `${size}x${size}`,
    type: 'image/png',
    purpose: 'any',
  });
  res.setHeader('Content-Type', 'application/manifest+json');
  res.setHeader('Cache-Control', 'no-cache');
  res.send(JSON.stringify({
    id: `/m/${token}`,
    name: who.name || 'Mhudumu',
    short_name: who.shortName || who.name || 'Mhudumu',
    description: 'Kamisheni na bili zako - BaronixTZ',
    start_url: `/m/${token}`,
    scope: `/m/${token}`,
    display: 'standalone',
    background_color: '#0e0c0a',
    theme_color: '#2b2118',
    icons: [icon(192), icon(512)],
  }));
});

app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
    setHeaders: (res, path) => {
      if (ALWAYS_CHECK.test(path.replace(/\\/g, '/'))) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  }),
);


app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

if (isMainModule(import.meta.url)) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
