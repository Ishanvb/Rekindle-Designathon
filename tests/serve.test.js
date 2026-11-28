import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

test('the static server supplies seekable media and preserves its path restrictions', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'rekindle-static-'));
  const data = Buffer.from(Array.from({ length: 256 }, (_, i) => i));
  await mkdir(join(directory, 'assets'));
  await writeFile(join(directory, 'assets', 'sample.mp4'), data);
  await writeFile(join(directory, 'assets', 'sample.wav'), data);
  await writeFile(join(directory, 'index.html'), '<!doctype html>');
  await writeFile(join(directory, '.env'), 'private');
  const child = spawn(process.execPath, [fileURLToPath(new URL('../scripts/serve.mjs', import.meta.url))], {
    cwd: directory,
    env: { ...process.env, PORT: '0', HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const exited = once(child, 'exit');
  t.after(async () => {
    if (child.exitCode === null) child.kill();
    await exited;
    await rm(directory, { recursive: true, force: true });
  });
  const base = await new Promise((resolve, reject) => {
    let output = '';
    const timeout = setTimeout(() => reject(new Error('Static server startup timed out')), 5000);
    child.once('error', cause => { clearTimeout(timeout); reject(cause); });
    child.stderr.on('data', chunk => { clearTimeout(timeout); reject(new Error(String(chunk))); });
    child.stdout.on('data', chunk => {
      output += chunk;
      const match = /Local: (http:\/\/\S+)/.exec(output);
      if (match) { clearTimeout(timeout); resolve(match[1]); }
    });
  });

  const full = await fetch(`${base}/assets/sample.mp4`);
  assert.equal(full.status, 200);
  assert.equal(full.headers.get('content-type'), 'video/mp4');
  assert.equal(full.headers.get('content-length'), '256');
  assert.equal(full.headers.get('accept-ranges'), 'bytes');
  assert.deepEqual(Buffer.from(await full.arrayBuffer()), data);

  const audio = await fetch(`${base}/assets/sample.wav`, { headers: { Range: 'bytes=4-15' } });
  assert.equal(audio.status, 206);
  assert.equal(audio.headers.get('content-type'), 'audio/wav');
  assert.equal(audio.headers.get('content-range'), 'bytes 4-15/256');
  assert.deepEqual(Buffer.from(await audio.arrayBuffer()), data.subarray(4, 16));

  for (const [range, start, end] of [['bytes=4-15', 4, 15], ['bytes=250-', 250, 255], ['bytes=-8', 248, 255]]) {
    const partial = await fetch(`${base}/assets/sample.mp4`, { headers: { Range: range } });
    assert.equal(partial.status, 206);
    assert.equal(partial.headers.get('content-range'), `bytes ${start}-${end}/256`);
    assert.equal(partial.headers.get('content-length'), String(end - start + 1));
    assert.deepEqual(Buffer.from(await partial.arrayBuffer()), data.subarray(start, end + 1));
  }

  const head = await fetch(`${base}/assets/sample.mp4`, { method: 'HEAD', headers: { Range: 'bytes=0-3' } });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-length'), '256');
  assert.equal(head.headers.get('content-type'), 'video/mp4');
  assert.equal(head.headers.get('content-range'), null);
  assert.equal((await head.arrayBuffer()).byteLength, 0);

  const invalid = await fetch(`${base}/assets/sample.mp4`, { headers: { Range: 'bytes=256-' } });
  assert.equal(invalid.status, 416);
  assert.equal(invalid.headers.get('content-range'), 'bytes */256');
  assert.equal(invalid.headers.get('content-length'), '0');
  assert.equal((await invalid.arrayBuffer()).byteLength, 0);

  const conditional = await fetch(`${base}/assets/sample.mp4`, { headers: { Range: 'bytes=0-3', 'If-Range': '"old-resource"' } });
  assert.equal(conditional.status, 200);
  await conditional.arrayBuffer();
  assert.equal((await fetch(`${base}/.env`)).status, 403);
  assert.equal((await fetch(`${base}/package.json`)).status, 403);
});
