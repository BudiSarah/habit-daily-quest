import http from 'k6/http';
import { check } from 'k6';
import { Gauge } from 'k6/metrics';

const target = 'https://gambit-web-171225.azurewebsites.net';
export const options = { vus: 1, iterations: 1, maxRedirects: 0 };

const routes = [
  ['home', '/', 200, 'HTML Gambit atau pesan Express', (r, b) =>
    (r.body.includes('Gambit') && r.body.includes('id="root"')) ||
    b?.message?.includes('Backend is alive and running!')],
  ['db', '/api/health/db', 200, 'Database terhubung', (_, b) => b?.status === 'connected'],
  ['banner', '/api/banner/limited-status', 200, 'Status dan isi banner konsisten', (_, b) =>
    (b?.isActive === false && b.currentBanner === null) ||
    (b?.isActive === true && !!b.currentBanner?.name && b.currentBanner.timeRemaining > 0)],
  ['guest', '/api/dashboard', 401, 'Tamu ditolak', (_, b) =>
    b?.error === 'Akses ditolak. Sesi tidak ditemukan.'],
].map(([id, path, expected, label, validate]) => ({
  id, path, expected, label, validate,
  status: new Gauge(id + '_status'), ms: new Gauge(id + '_ms'), ok: new Gauge(id + '_ok'),
}));

export default function () {
  for (const route of routes) {
    const r = http.get(target + route.path, {
      timeout: '15s', redirects: 0, responseCallback: http.expectedStatuses(route.expected),
    });
    let body;
    if (r.headers['Content-Type']?.includes('json')) {
      try { body = r.json(); } catch { /* Invalid JSON fails validation. */ }
    }
    const ok = check(r, { [route.label]: () =>
      r.status === route.expected && !!route.validate(r, body) });
    route.status.add(r.status);
    route.ms.add(r.timings.duration);
    route.ok.add(ok ? 1 : 0);
    if (!r.status || r.status === 429 || r.status >= 500) break;
  }
}

export function handleSummary(data) {
  const ended = new Date().toISOString();
  const rows = routes.map(({id, path, expected, label}) => {
    const read = suffix => data.metrics[id + suffix]?.values.value;
    const status = read('_status');
    return {path, label, expected, status, ms: read('_ms'), result:
      status == null ? 'Dilewati' : status === 0 ? 'Koneksi gagal' :
      read('_ok') === 1 ? 'Lulus' : 'Gagal'};
  });
  const md = [
    '# Gambit | Pemeriksaan Azure App Service', '', target + ' • ' + ended, '',
    'Satu VU tanpa login, satu putaran. Durasi per rute adalah satu sampel HTTP.',
    '', '| GET | Pemeriksaan | Harapan | HTTP aktual | ms | Hasil |',
    '|---|---|---:|---:|---:|---|',
    ...rows.map(r => '| ' + [r.path, r.label, r.expected, r.status || '—',
      r.status ? r.ms.toFixed(2) : '—', r.result].join(' | ') + ' |'), '',
  ].join('\n');
  const file = 'azure-smoke-' + ended.replace(/[:.]/g, '-');
  return { stdout: md, [file+'.md']: md, [file+'.json']: JSON.stringify({target,ended,rows},null,2) };
}
