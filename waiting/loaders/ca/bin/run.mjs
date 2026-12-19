#!/usr/bin/env node
// California loader: not built. calottery.com answered HTTP 403 to ordinary requests on Dec 10, 2026.
// This runner tries the list page once and reports what happened. See DATA_REPORT.md.
// (--fixtures/--out/--now/--images are accepted for symmetry with the other loaders but do nothing yet.)
import { loadCalifornia } from '../src/index.js';

try {
  await loadCalifornia({});
} catch (e) {
  console.log(`California: no data. ${e.message}`);
  process.exitCode = 1;
}
