/** Read-only HTTP load probe. Does not log in, create payments, or call AI/email providers. */
import { performance } from 'node:perf_hooks';
import { writeFile } from 'node:fs/promises';
const base = (process.env.API_BASE_URL || 'http://127.0.0.1:8091/api/v1').replace(/\/$/, '');
const origin = new URL(base);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname) && process.env.ALLOW_REMOTE_LOAD !== 'true') throw Error('Remote load requires explicit ALLOW_REMOTE_LOAD=true and an authorized staging host.');
const concurrency = Number(process.env.LOAD_USERS || 100), seconds = Number(process.env.LOAD_SECONDS || 30), think = Number(process.env.LOAD_THINK_MS || 500);
if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 200 || seconds < 5 || seconds > 300 || think < 0) throw Error('Invalid load settings');
async function json(path) { const r = await fetch(base + path, { signal: AbortSignal.timeout(10000) }); if (!r.ok) throw Error(path + ': ' + r.status); return r.json(); }
const catalog = await json('/stories');
if (!catalog.data?.length) throw Error('A disposable seeded instance is required');
const story = catalog.data[0];
const chapters = await json('/stories/' + story.id + '/chapters');
const chapter = chapters.data.find((c) => c.sequence === 1 && c.accessible);
if (!chapter) throw Error('Missing readable first chapter');
const paths = ['/stories', '/stories/discover?q=thach&sort=updated', '/stories/rankings?period=week', '/stories/' + story.id, '/stories/' + story.id + '/chapters', '/chapters/' + chapter.id + '/content'];
for (const p of paths) await json(p);
const stats = paths.map((path) => ({ path, times: [], errors: 0 }));
const failures = []; const start = performance.now(), end = start + seconds * 1000;
await Promise.all(Array.from({ length: concurrency }, async (_, user) => {
  let iteration = user;
  // Small ramp avoids making all virtual visitors enter on the same millisecond.
  await new Promise((r) => setTimeout(r, user * 5));
  while (performance.now() < end) {
    const stat = stats[iteration++ % stats.length], t = performance.now();
    try { const r = await fetch(base + stat.path, { signal: AbortSignal.timeout(10000) }); const body = await r.json(); if (!r.ok || !body.data) throw Error('HTTP ' + r.status); }
    catch (e) { stat.errors++; if (failures.length < 10) failures.push({ path: stat.path, error: e.message }); }
    stat.times.push(performance.now() - t);
    await new Promise((r) => setTimeout(r, think));
  }
}));
function summary(times) { const sorted = [...times].sort((a, b) => a - b); const p = (q) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] || 0); return { requests: sorted.length, p50ms: p(.5), p95ms: p(.95), p99ms: p(.99), maxMs: p(1) }; }
const elapsed = (performance.now() - start) / 1000, total = summary(stats.flatMap((s) => s.times)), errors = stats.reduce((n, s) => n + s.errors, 0);
const report = { date: new Date().toISOString(), scope: 'Loopback read-only API probe. Virtual users are not real browsers. No authenticated writes, chapter purchases, AI, SMTP, bank operations or production capacity guarantee.', base, database: process.env.LOAD_DATABASE_LABEL || 'Record the actual database separately', returnedCatalogRows: catalog.data.length, concurrency, requestedSeconds: seconds, thinkMs: think, elapsedSeconds: +elapsed.toFixed(2), ...total, errors, errorRate: +(errors / Math.max(total.requests, 1)).toFixed(5), requestsPerSecond: +(total.requests / elapsed).toFixed(1), endpoints: stats.map((s) => ({ path: s.path, ...summary(s.times), errors: s.errors })), failures };
console.log(JSON.stringify(report, null, 2));
if (process.env.LOAD_OUTPUT) await writeFile(process.env.LOAD_OUTPUT, JSON.stringify(report, null, 2) + '\n');
if (errors || total.p95ms > Number(process.env.LOAD_P95_LIMIT_MS || 2000)) process.exitCode = 1;
