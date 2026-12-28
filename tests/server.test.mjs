// node --test tests/ · bun test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const mod = new URL('../mod.js', import.meta.url).href;

function run(code) {
    const script = `
        globalThis.reporterJsOptions = { onError: data => console.log('report: ' + data.message) };
        await import(${JSON.stringify(mod)});
        setTimeout(() => { console.log('alive'); process.exit(0); }, 300);
        ${code}`;
    const args = globalThis.Bun ? ['-e', script] : ['--input-type=module', '-e', script];
    return spawnSync(process.execPath, args, { encoding: 'utf8' });
}
const stray = `setTimeout(() => { Promise.reject(new Error('stray')); }, 10);`;

test('an unhandled rejection is reported and ends the process', () => {
    const { status, stdout } = run(stray);
    assert.equal(status, 1);
    assert.match(stdout, /report: Unhandled rejection in Promise: stray/);
});

test('a rejection the app handles itself is left to it', () => {
    const { status, stdout } = run(`process.on('unhandledRejection', e => console.error('app:', e)); ${stray}`);
    assert.equal(status, 0);
    assert.match(stdout, /report: \(console\.error\) app:/);
    assert.match(stdout, /alive/);
});

test('an uncaught exception is reported and ends the process', () => {
    const { status, stdout } = run(`setTimeout(() => { throw new Error('stray'); }, 10);`);
    assert.equal(status, 1);
    assert.match(stdout, /report: stray/);
});
