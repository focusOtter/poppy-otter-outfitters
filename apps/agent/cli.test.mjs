import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import test from 'node:test';
import { approve } from './cli.mjs';

const host = '127.0.0.1';
async function bind(port = 0) {
  const server = createServer();
  server.listen(port, host);
  await once(server, 'listening');
  return server;
}

async function close(server) {
  await new Promise(resolve => server.close(resolve));
}

test('approval reports a busy callback port without opening a browser or stopping its owner', async (t) => {
  const occupied = await bind();
  t.after(() => close(occupied));
  const { port } = occupied.address();
  await assert.rejects(approve({}, {
    local: new URL(`http://${host}:${port}/oauth/callback`),
    openBrowser: () => assert.fail('should not open a browser when binding fails'),
  }), { message: `Approval callback port ${port} is busy. Stop the previous shopping run and try again.` });
  assert.equal(occupied.listening, true);
});

test('interrupted approval releases its callback port', { timeout: 10000, skip: process.platform === 'win32' }, async (t) => {
  const previous = await bind();
  const { port } = previous.address();
  await close(previous);
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    import { EventEmitter } from 'node:events';
    import { approve } from ${JSON.stringify(new URL('./cli.mjs', import.meta.url).href)};
    try {
      await approve({ url: new URL('https://example.invalid') }, {
        local: new URL('http://${host}:${port}/oauth/callback'),
        openBrowser: () => Object.assign(new EventEmitter(), { unref() {} }),
      });
    } catch (error) {
      console.error(error.message);
    }
  `], { stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(() => child.kill());
  const done = once(child, 'close');
  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', text => { stderr += text; });
  const [line] = await once(child.stdout, 'data');
  assert.match(String(line), /Approval: waiting for browser/);
  child.kill('SIGTERM');
  assert.deepEqual(await done, [143, null]);
  assert.match(stderr, /Agent approval interrupted/);
  const next = await bind(port);
  await close(next);
});

test('interrupting the disconnect wait exits without confirming', { timeout: 10000, skip: process.platform === 'win32' }, async (t) => {
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    import { waitForDisconnect } from ${JSON.stringify(new URL('./cli.mjs', import.meta.url).href)};
    try {
      await waitForDisconnect();
      console.log('Disconnect confirmed');
    } catch (error) {
      console.error(error.message);
      process.exitCode ||= 1;
    }
  `], { stdio: ['pipe', 'pipe', 'pipe'] });
  t.after(() => child.kill());
  const done = once(child, 'close');
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8').on('data', text => { stdout += text; });
  child.stderr.setEncoding('utf8').on('data', text => { stderr += text; });
  const [line] = await once(child.stdout, 'data');
  assert.match(line, /then press Enter/);
  child.kill('SIGINT');
  assert.deepEqual(await done, [130, null]);
  assert.match(stderr, /Disconnect check stopped before confirmation/);
  assert.doesNotMatch(stdout, /Disconnect confirmed/);
});
