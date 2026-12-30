// What scripts/build-guard.sh prints and returns for each outcome. The lines
// are the script's own printf formats. A "tail" line stands in for text the
// real script prints at that point: the last 25 lines of the failing tool's
// output, or the rest of its own header when it is called wrongly.

const TAIL = '  (the last 25 lines of that tool’s output)';
const HEADER = '  (then the rest of the script’s header: what it checks, its usage, its exit codes)';

const VERDICTS = {
  0: {
    tone: 'good',
    label: 'Green',
    line: '✅ build-guard GREEN: build + lint both passed.',
    next: 'The agent may call the step done and commit. After the iteration the watchdog logs "tree is GREEN" and starts the next one.',
  },
  1: {
    tone: 'critical',
    label: 'Build failed',
    line: '❌ build-guard RED: build failed (lint passed).',
    next: 'The contract says: "If it is red, fixing it is the highest-priority work." No milestone step counts as done until this is 0 again.',
  },
  2: {
    tone: 'serious',
    label: 'Lint failed',
    line: '❌ build-guard RED: lint failed (build passed).',
    next: 'The site still compiles, and the step still does not count. Fixing the lint is the next piece of work, ahead of anything new.',
  },
  3: {
    tone: 'critical',
    label: 'Both failed',
    line: '❌ build-guard RED: build AND lint failed.',
    next: 'Fix the tree before anything else. The codes are distinct so the next agent, starting cold, can tell which leg broke without reading a log.',
  },
  64: {
    tone: 'warning',
    label: 'Usage error',
    line: null,
    next: 'Nothing was built and nothing was linted, so nothing is known about the tree. The script prints its own header as usage and returns 64.',
  },
};

export const WATCHDOG_NOTE =
  'When the watchdog runs this same check after an iteration it only warns: a mid-flight iteration may legitimately leave a red tree. The gate that counts is the one the next agent runs itself before it calls a step done.';

// runGuard({ command: 'check' | 'typo', build: boolean, lint: boolean })
export function runGuard({ command = 'check', build = true, lint = true }) {
  if (command !== 'check') {
    return {
      code: 64,
      ...VERDICTS[64],
      lines: [
        { kind: 'cmd', text: 'scripts/build-guard.sh chekc' },
        { kind: 'fail', text: 'unknown subcommand: chekc' },
        { kind: 'out', text: '' },
        { kind: 'out', text: 'build-guard.sh — the post-iteration / preflight hard gate for the ralph loop.' },
        { kind: 'tail', text: HEADER },
        { kind: 'cmd', text: 'echo $?' },
        { kind: 'code', text: '64' },
      ],
    };
  }
  const code = (build ? 0 : 1) + (lint ? 0 : 2);
  const verdict = VERDICTS[code];
  const lines = [{ kind: 'cmd', text: 'scripts/build-guard.sh check' }];
  lines.push({ kind: 'out', text: '▶ Vite production build (npm run build)…' });
  if (build) {
    lines.push({ kind: 'ok', text: '✓ Vite production build passed.' });
  } else {
    lines.push({ kind: 'fail', text: '✗ Vite production build FAILED (exit 1). Last 25 lines:' });
    lines.push({ kind: 'tail', text: TAIL });
  }
  lines.push({ kind: 'out', text: '▶ ESLint (npm run lint)…' });
  if (lint) {
    lines.push({ kind: 'ok', text: '✓ ESLint passed.' });
  } else {
    lines.push({ kind: 'fail', text: '✗ ESLint FAILED (exit 1). Last 25 lines:' });
    lines.push({ kind: 'tail', text: TAIL });
  }
  lines.push({ kind: code === 0 ? 'ok' : 'fail', text: verdict.line });
  lines.push({ kind: 'cmd', text: 'echo $?' });
  lines.push({ kind: 'code', text: String(code) });
  return { code, ...verdict, lines };
}
