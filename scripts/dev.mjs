#!/usr/bin/env node
// Friendly wrapper around `vite` that turns opaque lock/port errors into actionable hints.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const args = process.argv.slice(2);

const child = spawn(process.execPath, [viteBin, ...args], {
  cwd: root,
  stdio: ['inherit', 'pipe', 'pipe'],
  env: process.env,
});

let output = '';
const capture = (chunk) => {
  const text = chunk.toString();
  output += text;
  process.stdout.write(text);
};
child.stdout.on('data', capture);
child.stderr.on('data', (chunk) => {
  const text = chunk.toString();
  output += text;
  process.stderr.write(text);
});

child.on('exit', (code) => {
  if (code === 0) process.exit(0);
  const hints = [];
  if (/another Vite dev process/i.test(output)) {
    hints.push(
      'Another Vite dev server is already running for this project.',
      '  • Stop it (Ctrl+C in its terminal), or',
      '  • Run `npm run dev -- --bypass-lock` to start anyway, or',
      '  • Run `npm run dev -- --port <free-port>` to use a different port.'
    );
  }
  const portMatch = output.match(/Port (\d+) is already in use/i);
  if (portMatch) {
    hints.push(
      `Port ${portMatch[1]} is already in use.`,
      `  • Run \`npm run dev -- --port ${Number(portMatch[1]) + 1}\` (or any free port), or`,
      '  • Stop the process using that port.'
    );
  }
  if (hints.length) {
    console.error('\n--- PromptArcade dev server hint ---');
    console.error(hints.join('\n'));
    console.error('----------------------------------\n');
  }
  process.exit(code ?? 1);
});
