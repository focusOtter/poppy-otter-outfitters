import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { callbackUrl } from './protocol.mjs';

export function openApprovalBrowser(url, launch = spawn) {
  const command = {
    darwin: ['open'],
    linux: ['xdg-open'],
    win32: ['rundll32.exe', 'url.dll,FileProtocolHandler'],
  }[process.platform];
  if (!command) return Promise.reject(Error('Could not open the approval browser.'));
  return new Promise((resolve, reject) => {
    const [file, ...args] = command;
    const env = { ...process.env };
    for (const name of ['POPPY_AGENT_PRIVATE_JWK', 'AGENT_PAIRWISE_SECRET', 'AGENT_KEY_FILE', 'AI_GATEWAY_API_KEY']) {
      delete env[name];
    }
    const child = launch(file, [...args, url.href], { env, stdio: 'ignore', windowsHide: true });
    child.unref();
    const fail = () => reject(Error('Could not open the approval browser.'));
    child.once('error', fail);
    child.once('exit', code => { if (code === 0) resolve(); else fail(); });
  });
}

export async function listenForApproval(transaction, { local = new URL(callbackUrl), returnTo = 'the terminal' } = {}) {
  const { promise, resolve, reject } = Promise.withResolvers();
  let completing = false;
  const server = createServer(async (req, res) => {
    const url = new URL(local.origin + req.url);
    if (req.method !== 'GET' || url.pathname !== local.pathname) return res.writeHead(404).end();
    if (completing) return res.writeHead(409).end();
    completing = true;
    try {
      const grant = await transaction.complete(url);
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
      res.end('<!doctype html><title>Agent approved</title><script>history.replaceState(null,"",location.pathname)</script><p>Agent approved. Return to ' + returnTo + '.</p>');
      resolve(grant);
    } catch (error) {
      res.writeHead(400).end('Approval was declined or could not be verified.');
      reject(error);
    }
  });
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(Number(local.port), local.hostname, resolve);
    });
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    throw Error(`Approval callback port ${local.port} is busy. Stop the previous shopping run and try again.`);
  }
  const timer = setTimeout(() => reject(Error('Agent approval timed out.')), 300000);
  const result = promise.finally(async () => {
    clearTimeout(timer);
    await new Promise(resolve => {
      server.close(resolve);
      server.closeAllConnections();
    });
  });
  return { result, cancel: reject };
}
