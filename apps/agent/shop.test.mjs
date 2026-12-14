import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { MockLanguageModelV3 } from 'ai/test';
import { decodeJwt, exportJWK, generateKeyPair, jwtVerify, SignJWT } from 'jose';
import { ApiClient } from '../carts-api/node_modules/@auth0/auth0-api-js/dist/index.js';
import { createApp } from '../carts-api/src/app.ts';
import { OUTFITTERS } from '../carts-api/src/outfitters.ts';
import { loadPolicy } from '../carts-api/src/policy.ts';
import { MemoryPoppySessionStore } from '../carts-api/src/storage/memory.ts';
import { callbackUrl, createIdentity, createSession, digest, discover, startSignIn } from './protocol.mjs';
import { createShop, runCheckout, runShopping, shoppingAgent } from './shop.mjs';

const store = 'https://store.example.com';
const api = 'https://carts.example.com';
const domain = 'issuer.example.com';
const issuer = 'https://' + domain + '/';
const account = 'auth0|lab-customer';
const human = 'lab-storefront';

async function lab(t, { guestCartsEnabled = true, audience = api, policy } = {}) {
  const agentKeys = await generateKeyPair('ES256', { extractable: true });
  const privateJwk = await exportJWK(agentKeys.privateKey);
  const identity = await createIdentity('https://agent.example.com', privateJwk);
  const tenant = await generateKeyPair('RS256');
  const tenantJwk = { ...await exportJWK(tenant.publicKey), kid: 'issuer-key', alg: 'RS256' };
  const tenantMetadata = {
    issuer, protected_resources: [store], jwks_uri: issuer + '.well-known/jwks.json',
    token_endpoint: issuer + 'oauth/token', authorization_endpoint: issuer + 'authorize',
    revocation_endpoint: issuer + 'oauth/revoke', grant_types_supported: ['authorization_code', 'refresh_token'],
  };
  const issueToken = (azp, scope, expires = '5m') => new SignJWT({ azp, scope })
    .setProtectedHeader({ alg: 'RS256', kid: tenantJwk.kid, typ: 'at+jwt' })
    .setIssuer(issuer).setAudience(audience).setSubject(account).setIssuedAt().setExpirationTime(expires).sign(tenant.privateKey);
  let challenge;
  let scopes;
  let exchanged = 0;
  let grantExpiry;
  const fetcher = async (input, init) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
    if (url.href === identity.clientId) return Response.json(identity.metadata);
    if (url.href === identity.metadata.jwks_uri) return Response.json(identity.jwks);
    if (url.href === store + '/.well-known/poppy.json') return Response.json({
      protocol_version: '1.0', organization: { domain: new URL(store).host }, auth: { issuer },
      apis: [{ type: 'openapi', url: api + '/openapi.json' }],
    });
    if (url.href === store + '/.well-known/oauth-protected-resource') {
      return Response.json({ resource: store, authorization_servers: [issuer] });
    }
    if (url.href === issuer + '.well-known/oauth-authorization-server' || url.href === issuer + '.well-known/openid-configuration') {
      return Response.json(tenantMetadata);
    }
    if (url.href === tenantMetadata.jwks_uri) return Response.json({ keys: [tenantJwk] });
    if (url.href === tenantMetadata.token_endpoint) {
      assert.equal(init.redirect, 'error');
      const body = init.body;
      assert.equal(body.get('redirect_uri'), 'https://agent.example.com/callback');
      assert.equal(body.get('grant_type'), 'authorization_code');
      assert.equal(body.get('code'), 'lab-grant');
      assert.equal(digest(body.get('code_verifier')), challenge);
      const { payload, protectedHeader } = await jwtVerify(body.get('client_assertion'), agentKeys.publicKey, {
        issuer: identity.clientId, subject: identity.clientId, audience: issuer, algorithms: ['ES256'],
      });
      assert.equal(protectedHeader.kid, identity.jwks.keys[0].kid);
      assert.ok(payload.jti && payload.exp - payload.iat <= 300);
      exchanged++;
      return Response.json({ access_token: await issueToken(identity.clientId, scopes, grantExpiry), token_type: 'Bearer', scope: scopes });
    }
    if (url.origin === api) return fetch(new URL(url.pathname + url.search, local), init);
    throw Error('Unexpected lab network destination.');
  };
  const sessionStore = new MemoryPoppySessionStore();
  const apiClient = new ApiClient({
    domain, audience, customFetch: fetcher,
    poppy: {
      verifySession: true, publicOrigin: api, agents: [identity.clientId],
      sessionStore, agentMetadata: { fetch: fetcher },
    },
  });
  const app = createApp({
    apiClient, publicUrl: api, registeredAgents: [identity.clientId], storefrontClientId: human,
    guestCartsEnabled, policy, products: async () => OUTFITTERS, endSession: key => sessionStore.end(key),
  });
  const server = await new Promise((resolve) => {
    const http = app.listen(0, '127.0.0.1', () => resolve(http));
  });
  t.after(() => server.close());
  const local = 'http://127.0.0.1:' + server.address().port;
  const company = await discover({ store, api, issuer, audience, fetcher });
  const session = await createSession(identity, issuer, 'fixture-not-a-production-secret-0000');

  function callbackFor(approvalUrl, response = { code: 'lab-grant' }, grantedScopes) {
    const { searchParams } = new URL(approvalUrl);
    assert.equal(searchParams.get('audience'), audience);
    assert.equal(searchParams.get('code_challenge_method'), 'S256');
    assert.equal(searchParams.get('redirect_uri'), 'https://agent.example.com/callback');
    challenge = searchParams.get('code_challenge');
    scopes = grantedScopes?.join(' ') ?? searchParams.get('scope');
    const cb = new URL(callbackUrl);
    cb.search = new URLSearchParams({ state: searchParams.get('state'), iss: issuer, ...response });
    return cb;
  }

  async function consent(shop, { expires } = {}) {
    const transaction = await startSignIn(company, identity, shop.scopesToRequest, { fetcher });
    const cb = callbackFor(transaction.url);
    await assert.rejects(transaction.complete(new URL(cb.search, identity.metadata.redirect_uris[0])), /unexpected/i);
    const wrong = new URL(cb);
    wrong.searchParams.set('iss', 'https://wrong.example.com/');
    await assert.rejects(transaction.complete(wrong), /unexpected/i);
    grantExpiry = expires;
    shop.authorize(await transaction.complete(cb));
    await assert.rejects(transaction.complete(cb), /reused/i);
  }
  return { company, identity, session, fetcher, consent, issueToken, privateJwk, callbackFor, get exchanges() { return exchanged; } };
}

test('an expired Carts API token triggers consent and the same cart session can recover', async (t) => {
  const ctx = await lab(t, { guestCartsEnabled: false });
  const shop = createShop(ctx.company, ctx.session, { allowCheckout: true, fetcher: ctx.fetcher });
  const item = { productId: 'eddy-rolltop', quantity: 1 };
  const cartConsent = { signInRequired: true, scope: 'cart:write' };
  assert.deepEqual(await shop.call('setCartItem', item), cartConsent);
  await ctx.consent(shop);
  const { data: original } = await shop.call('setCartItem', item);
  assert.equal(original.items[0].quantity, 1);
  assert.deepEqual(await shop.call('listOrders'), { signInRequired: true, scope: 'orders:read' });
  await ctx.consent(shop, { expires: '1h ago' });

  assert.deepEqual(await shop.call('setCartItem', { ...item, quantity: 2 }), cartConsent);
  assert.deepEqual(shop.scopesToRequest, ['cart:write', 'orders:read']);
  await ctx.consent(shop);
  const { data: updated } = await shop.call('setCartItem', { ...item, quantity: 2 });
  assert.equal(updated.cartKey, original.cartKey);
  assert.equal(updated.items[0].quantity, 2);
});

test('renewing an expired cart token also requests permissions already pending approval', async (t) => {
  const ctx = await lab(t, { guestCartsEnabled: false });
  const shop = createShop(ctx.company, ctx.session, { fetcher: ctx.fetcher });
  assert.deepEqual(await shop.call('getCart'), { signInRequired: true, scope: 'cart:write' });
  await ctx.consent(shop, { expires: '1h ago' });

  assert.deepEqual(await shop.call('listOrders'), { signInRequired: true, scope: 'orders:read' });
  assert.deepEqual(await shop.call('getCart'), { signInRequired: true, scope: 'cart:write' });
  assert.deepEqual(shop.scopesToRequest, ['cart:write', 'orders:read']);
  await ctx.consent(shop);
  assert.equal((await shop.call('listOrders')).status, 200);
  assert.equal((await shop.call('getCart')).status, 200);
  assert.equal(ctx.exchanges, 2);
});

test('Claude Desktop stdio tools shop through the local API, handle consent, and verify disconnect', { timeout: 15000 }, async (t) => {
  const ctx = await lab(t, { guestCartsEnabled: false, policy: loadPolicy({ AGENT_MAX_ORDER_CENTS: '5000' }) });
  const browserOpens = [];
  const bridge = createServer(async (req, res) => {
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const raw = Buffer.concat(chunks).toString();
      if (req.url === '/browser-opened') {
        browserOpens.push(raw);
        return res.writeHead(204).end();
      }
      const { 'x-lab-target': target, host, connection, 'content-length': length, ...headers } = req.headers;
      const body = !raw ? undefined : headers['content-type']?.startsWith('application/x-www-form-urlencoded')
        ? new URLSearchParams(raw) : raw;
      const response = await ctx.fetcher(target, { method: req.method, body, headers, redirect: 'error' });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      res.writeHead(500).end(String(error));
    }
  });
  await new Promise(resolve => bridge.listen(0, '127.0.0.1', resolve));
  const local = 'http://127.0.0.1:' + bridge.address().port;
  t.after(() => bridge.close());
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ['--input-type=module', '-e', `
      import { startMcp } from ${JSON.stringify(new URL('./mcp.mjs', import.meta.url).href)};
      const local = ${JSON.stringify(local)};
      await startMcp({
        fetcher: (url, init) => {
          const headers = new Headers(init?.headers);
          headers.set('x-lab-target', String(url));
          return fetch(local, { ...init, headers });
        },
        openBrowser: url => fetch(local + '/browser-opened', { method: 'POST', body: url.href }),
      });
    `],
    env: {
      POPPY_AGENT_PRIVATE_JWK: JSON.stringify(ctx.privateJwk),
      AGENT_PAIRWISE_SECRET: 'fixture-not-a-production-secret-0000',
      AGENT_ORIGIN: 'https://agent.example.com',
      AGENT_STORE_ORIGIN: store,
      AGENT_API_ORIGIN: api,
      AGENT_ISSUER: issuer,
    },
  });
  const client = new Client({ name: 'desktop-lab', version: '1.0.0' });
  const protocolErrors = [];
  client.onerror = error => protocolErrors.push(error.message);
  t.after(() => client.close());
  await client.connect(transport);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(({ name }) => name), [
    'listProducts', 'getProduct', 'getCart', 'setCartItem', 'removeCartItem', 'listOrders', 'placeOrder',
    'getAgentPolicy', 'beginApproval', 'getApprovalStatus', 'verifyDisconnect', 'startNewSession',
  ]);
  assert.equal(tools.find(({ name }) => name === 'setCartItem').inputSchema.properties.quantity.type, 'integer');

  const call = (name, args = {}) => client.callTool({ name, arguments: args });
  const data = async (name, args) => (await call(name, args)).structuredContent;
  const item = { productId: 'eddy-rolltop', quantity: 1 };
  const products = await data('listProducts');
  assert.equal(products.status, 200);
  assert.ok(products.data.products.some(({ id }) => id === item.productId));
  assert.equal((await call('beginApproval')).isError, true);
  assert.equal((await call('setCartItem', { ...item, quantity: 0.5 })).isError, true);
  async function consent(scopes, grant, grantedScopes) {
    const approval = await data('beginApproval');
    assert.equal(approval.approvalStatus, 'pending');
    assert.deepEqual(approval.scopes, scopes);
    assert.deepEqual(await data('getApprovalStatus'), { approvalStatus: 'pending' });
    assert.equal(new URL(approval.approvalUrl).searchParams.get('scope'), scopes.join(' '));
    const callback = ctx.callbackFor(approval.approvalUrl, grant ? undefined : { error: 'access_denied' }, grantedScopes);
    const response = await fetch(callback);
    assert.equal(response.status, grant ? 200 : 400);
    assert.match(await response.text(), grant ? /Return to Claude Desktop/ : /declined/);
    assert.deepEqual(await data('getApprovalStatus'), grantedScopes
      ? { approvalStatus: 'partially_approved', grantedScopes }
      : { approvalStatus: grant ? 'approved' : 'not_approved' });
    assert.equal(browserOpens.at(-1), approval.approvalUrl);
  }

  assert.deepEqual(await data('listOrders'), { signInRequired: true, scope: 'orders:read' });
  await consent(['orders:read'], false);
  assert.deepEqual(await data('setCartItem', item), { signInRequired: true, scope: 'cart:write' });
  await consent(['cart:write'], false);
  assert.equal(ctx.exchanges, 0);
  assert.deepEqual(await data('setCartItem', item), { signInRequired: true, scope: 'cart:write' });
  await consent(['cart:write'], true);
  assert.equal((await data('setCartItem', item)).status, 200);
  assert.equal((await data('getCart')).data.items[0].quantity, 1);
  assert.deepEqual(await data('listOrders'), { signInRequired: true, scope: 'orders:read' });
  assert.deepEqual(await data('placeOrder'), { signInRequired: true, scope: 'orders:write' });
  await consent(['cart:write', 'orders:read', 'orders:write'], true, ['cart:write', 'orders:write']);
  assert.deepEqual(await data('listOrders'), { signInRequired: true, scope: 'orders:read' });
  assert.equal((await data('setCartItem', { ...item, quantity: 2 })).status, 200);
  const denied = await call('placeOrder');
  assert.equal(denied.isError, true);
  assert.equal(denied.structuredContent.status, 403);
  assert.equal(denied.structuredContent.data.error, 'policy_denied');
  assert.equal((await data('setCartItem', item)).status, 200);
  const order = await data('placeOrder');
  assert.equal(order.status, 201);
  assert.equal(order.data.placedVia, ctx.identity.clientId);
  assert.match((await data('placeOrder')).error, /already attempted/);
  assert.equal((await call('verifyDisconnect', { confirmed: false })).isError, true);

  const headers = { authorization: 'Bearer ' + await ctx.issueToken(human, 'openid') };
  const response = await ctx.fetcher(api + '/agents', { headers });
  const { agents: [agent] } = await response.json();
  const ended = await ctx.fetcher(api + '/agents/' + encodeURIComponent(agent.sessionKey), { method: 'DELETE', headers });
  assert.equal(ended.status, 200);
  assert.deepEqual(await data('verifyDisconnect', { confirmed: true }), {
    verified: true, status: 400, error: 'session_ended',
  });
  assert.equal((await call('placeOrder')).isError, true);
  assert.deepEqual(await data('startNewSession'), { newSession: true });
  assert.deepEqual(await data('setCartItem', item), { signInRequired: true, scope: 'cart:write' });
  assert.deepEqual(protocolErrors, []);
});

test('local API verifies this agent, preserves its guest cart after PKCE approval, and separates activity', async (t) => {
  const ctx = await lab(t);
  assert.equal(ctx.identity.metadata.application_type, 'web');
  assert.deepEqual(ctx.identity.metadata.redirect_uris, ['https://agent.example.com/callback']);
  assert.equal('d' in ctx.identity.jwks.keys[0], false);
  const shop = createShop(ctx.company, ctx.session, { allowCheckout: true, fetcher: ctx.fetcher });
  const cart = await shop.call('setCartItem', { productId: 'eddy-rolltop', quantity: 2 });
  assert.equal(cart.status, 200);
  assert.equal(cart.data.items[0].quantity, 2);
  assert.deepEqual(await shop.call('placeOrder'), { signInRequired: true, scope: 'orders:write' });
  await ctx.consent(shop);
  const order = await shop.call('placeOrder');
  assert.equal(order.status, 201);
  assert.equal(order.data.placedVia, ctx.identity.clientId);
  assert.equal(order.data.totalCents, 9600);
  assert.equal(ctx.exchanges, 1);
  assert.match((await shop.call('placeOrder')).error, /already attempted/);

  const token = await ctx.issueToken(human, 'openid');
  const req = (path) => ctx.fetcher(api + path, { headers: { authorization: 'Bearer ' + token } });
  assert.equal((await req('/cart')).status, 200);
  const activity = await (await req('/activity')).json();
  assert.deepEqual(activity.entries.slice(0, 3).map((row) => row.actorType), ['user', 'user_agent', 'guest_agent']);
});

test('direct consent uses the Auth0 API identifier while shopping uses the public API origin', async (t) => {
  const ctx = await lab(t, { audience: 'https://resources.example.com/carts', guestCartsEnabled: false });
  const shop = createShop(ctx.company, ctx.session, { fetcher: ctx.fetcher });
  const item = { productId: 'eddy-rolltop', quantity: 1 };
  assert.deepEqual(await shop.call('setCartItem', item), { signInRequired: true, scope: 'cart:write' });
  await ctx.consent(shop);
  assert.equal((await shop.call('setCartItem', item)).status, 200);
});

test('the HTTPS approval page clears the callback URL and forwards only single OAuth response fields to loopback', async () => {
  const html = await readFile(new URL('./public/callback.html', import.meta.url), 'utf8');
  const script = html.match(/<script>([\s\S]+)<\/script>/)[1];
  function forward(search) {
    const calls = [];
    const status = {};
    runInNewContext(script, {
      URL, URLSearchParams,
      location: { search, pathname: '/callback', replace: (href) => calls.push(href) },
      history: { replaceState: (_state, _title, path) => calls.push(path) },
      document: { getElementById: () => status },
    });
    return { calls, status };
  }
  const valid = '?code=lab-grant&state=lab-state&iss=https%3A%2F%2Fissuer.example.com%2F&next=https%3A%2F%2Fother.example.com';
  const success = forward(valid);
  assert.equal(success.calls[0], '/callback');
  const target = new URL(success.calls[1]);
  assert.equal(target.origin + target.pathname, callbackUrl);
  assert.deepEqual(Object.fromEntries(target.searchParams), { code: 'lab-grant', state: 'lab-state', iss: issuer });
  const declined = forward('?error=access_denied&state=lab-state&iss=https%3A%2F%2Fissuer.example.com%2F');
  assert.equal(new URL(declined.calls[1]).searchParams.get('error'), 'access_denied');
  for (const invalid of [valid + '&code=duplicate', valid + '&error=access_denied', '?code=lab-grant']) {
    const failure = forward(invalid);
    assert.deepEqual(failure.calls, ['/callback']);
    assert.match(failure.status.textContent, /No valid approval response/);
  }
});

test('the AI SDK tool loop browses and stops at the signed-in-only cart challenge', async (t) => {
  const ctx = await lab(t, { guestCartsEnabled: false });
  const shop = createShop(ctx.company, ctx.session, { fetcher: ctx.fetcher });
  await assert.rejects(shop.call('placeOrder'), /not enabled/);
  await assert.rejects(shop.call('setCartItem', { productId: 'eddy-rolltop', quantity: 0.1 }), /invalid/i);
  const run = (toolName, input) => ({
    content: [{ type: 'tool-call', toolCallId: toolName, toolName, input: JSON.stringify(input) }],
    finishReason: { unified: 'tool-calls', raw: undefined },
    usage: { inputTokens: { total: 10 }, outputTokens: { total: 5 } },
    warnings: [],
  });
  const model = new MockLanguageModelV3({
    doGenerate: [run('listProducts', {}), run('setCartItem', { productId: 'eddy-rolltop', quantity: 1 })],
  });
  const result = await shoppingAgent(shop, model).generate({ prompt: 'Add the Eddy dry bag.' });
  assert.equal(result.steps[0].toolResults[0].output.status, 200);
  assert.deepEqual(result.steps[1].toolResults[0].output, { signInRequired: true, scope: 'cart:write' });
  await ctx.consent(shop);
  assert.equal((await shop.call('setCartItem', { productId: 'eddy-rolltop', quantity: 1 })).status, 200);
});

test('the shopping loop keeps earlier tool results across cart and checkout approvals', async (t) => {
  const ctx = await lab(t, { guestCartsEnabled: false });
  const requests = [];
  const shop = createShop(ctx.company, ctx.session, {
    allowCheckout: true, fetcher: ctx.fetcher, onResponse: entry => requests.push(entry),
  });
  const item = { productId: 'eddy-rolltop', quantity: 1 };
  const usage = { inputTokens: { total: 10 }, outputTokens: { total: 5 } };
  const call = (toolCallId, toolName, input = {}) => ({
    content: [{ type: 'tool-call', toolCallId, toolName, input: JSON.stringify(input) }],
    finishReason: { unified: 'tool-calls', raw: undefined }, usage, warnings: [],
  });
  const model = new MockLanguageModelV3({
    doGenerate: [
      call('catalog', 'listProducts'), call('cart-challenge', 'setCartItem', item),
      call('cart-write', 'setCartItem', item), call('order-challenge', 'placeOrder'),
      call('order-write', 'placeOrder'),
      { content: [{ type: 'text', text: 'Done.' }], finishReason: { unified: 'stop', raw: undefined }, usage, warnings: [] },
    ],
  });
  const approved = [];
  const results = await runShopping(shop, {
    prompt: 'Find the Eddy dry bag and place one simulated order.',
    model,
    approve: async scopes => {
      approved.push(scopes);
      return { token: await ctx.issueToken(ctx.identity.clientId, scopes.join(' ')), scopes: new Set(scopes) };
    },
  });
  assert.deepEqual(approved, [['cart:write'], ['cart:write', 'orders:write']]);
  const afterSecondApproval = model.doGenerateCalls[4].prompt.flatMap(message => message.content);
  assert.deepEqual(afterSecondApproval.filter(part => part?.type === 'tool-result').map(part => part.toolCallId),
    ['catalog', 'cart-challenge', 'cart-write', 'order-challenge']);
  assert.deepEqual(requests, [
    { method: 'GET', path: '/products', status: 200 },
    { method: 'POST', path: '/cart/items', status: 401 },
    { method: 'POST', path: '/cart/items', status: 200 },
    { method: 'POST', path: '/orders', status: 201 },
  ]);
  assert.equal(results[2].steps[0].toolResults[0].output.data.placedVia, ctx.identity.clientId);
});

for (const guestCartsEnabled of [false, true]) {
test(`checkout needs only one model selection and requests the required approvals (guest carts: ${guestCartsEnabled})`, async (t) => {
  const ctx = await lab(t, { guestCartsEnabled });
  const requests = [];
  const shop = createShop(ctx.company, ctx.session, {
    allowCheckout: true, fetcher: ctx.fetcher, onResponse: entry => requests.push(entry),
  });
  const model = new MockLanguageModelV3({
    doGenerate: {
      content: [{ type: 'tool-call', toolCallId: 'selection', toolName: 'selectProduct', input: '{"productId":"eddy-rolltop","quantity":1}' }],
      finishReason: { unified: 'tool-calls' }, usage: { inputTokens: { total: 10 }, outputTokens: { total: 5 } }, warnings: [],
    },
  });
  const approvals = [];
  const order = await runCheckout(shop, {
    prompt: 'Buy me a dry bag from Otter Outfitters.',
    model,
    approve: async scopes => {
      approvals.push(scopes);
      return { token: await ctx.issueToken(ctx.identity.clientId, scopes.join(' ')), scopes: new Set(scopes) };
    },
  });
  assert.equal(model.doGenerateCalls.length, 1);
  assert.deepEqual(model.doGenerateCalls[0].toolChoice, { type: 'tool', toolName: 'selectProduct' });
  if (guestCartsEnabled) {
    assert.deepEqual(approvals, [['orders:write']]);
    assert.deepEqual(requests.map(({ method, path, status }) => [method, path, status]), [
      ['GET', '/products', 200], ['POST', '/cart/items', 200], ['POST', '/orders', 201],
    ]);
    assert.equal(order.data.placedVia, ctx.identity.clientId);
    return;
  }
  assert.deepEqual(approvals, [['cart:write'], ['cart:write', 'orders:write']]);
  assert.deepEqual(requests.map(({ method, path, status }) => [method, path, status]), [
    ['GET', '/products', 200], ['POST', '/cart/items', 401], ['POST', '/cart/items', 200], ['POST', '/orders', 201],
  ]);
  assert.equal(order.data.placedVia, ctx.identity.clientId);
});
}

test('checkout can retry with the same key after reducing a cart rejected by the order cap', async (t) => {
  const ctx = await lab(t, { policy: loadPolicy({ AGENT_MAX_ORDER_CENTS: '5000' }) });
  const keys = [];
  const fetcher = (url, init) => {
    if (url.pathname === '/orders' && init.method === 'POST') keys.push(init.headers['idempotency-key']);
    return ctx.fetcher(url, init);
  };
  const shop = createShop(ctx.company, ctx.session, { allowCheckout: true, fetcher });
  const item = { productId: 'eddy-rolltop', quantity: 2 };
  assert.equal((await shop.call('setCartItem', item)).status, 200);
  assert.deepEqual(await shop.call('placeOrder'), { signInRequired: true, scope: 'orders:write' });
  await ctx.consent(shop);
  const denied = await shop.call('placeOrder');
  assert.equal(denied.status, 403);
  assert.equal(denied.data.error, 'policy_denied');
  assert.deepEqual(await shop.call('setCartItem', { ...item, quantity: 1 }), { signInRequired: true, scope: 'cart:write' });
  await ctx.consent(shop);
  assert.equal((await shop.call('setCartItem', { ...item, quantity: 1 })).status, 200);
  const order = await shop.call('placeOrder');
  assert.equal(order.status, 201, JSON.stringify(order));
  assert.equal(order.data.totalCents, 4800);
  assert.match((await shop.call('placeOrder')).error, /already attempted/);
  assert.equal(keys.length, 2);
  assert.ok(keys[0]);
  assert.equal(keys[0], keys[1]);
});

test('checkout does not request approval or write when no catalog item matches', async (t) => {
  const ctx = await lab(t);
  const requests = [];
  const shop = createShop(ctx.company, ctx.session, {
    allowCheckout: true, fetcher: ctx.fetcher, onResponse: entry => requests.push(entry),
  });
  const model = new MockLanguageModelV3({
    doGenerate: {
      content: [{ type: 'tool-call', toolCallId: 'selection', toolName: 'selectProduct', input: '{"productId":null,"quantity":1}' }],
      finishReason: { unified: 'tool-calls' }, usage: { inputTokens: { total: 10 }, outputTokens: { total: 5 } }, warnings: [],
    },
  });
  await assert.rejects(runCheckout(shop, {
    prompt: 'Buy me an item not in the catalog.',
    model,
    approve: () => assert.fail('no matching product should not request approval'),
  }), /one matching catalog item/);
  assert.deepEqual(requests, [{ method: 'GET', path: '/products', status: 200 }]);
});

for (const guestCartsEnabled of [false, true]) {
  test(`disconnect verification gets 400 session_ended after checkout (guest carts: ${guestCartsEnabled})`, async (t) => {
    const ctx = await lab(t, { guestCartsEnabled });
    const requests = [];
    const shop = createShop(ctx.company, ctx.session, {
      allowCheckout: true, fetcher: ctx.fetcher, onResponse: entry => requests.push(entry),
    });
    const item = { productId: 'eddy-rolltop', quantity: 1 };
    await assert.rejects(shop.verifyDisconnect(() => assert.fail('must not prompt before checkout')), /successful cart write and checkout/);
    if (!guestCartsEnabled) {
      assert.deepEqual(await shop.call('setCartItem', item), { signInRequired: true, scope: 'cart:write' });
      await ctx.consent(shop);
    }
    assert.equal((await shop.call('setCartItem', item)).status, 200);
    assert.deepEqual(await shop.call('placeOrder'), { signInRequired: true, scope: 'orders:write' });
    assert.deepEqual(shop.scopesToRequest, guestCartsEnabled ? ['orders:write'] : ['cart:write', 'orders:write']);
    await ctx.consent(shop);
    assert.equal((await shop.call('placeOrder')).status, 201);
    const headers = { authorization: 'Bearer ' + await ctx.issueToken(human, 'openid') };
    await shop.verifyDisconnect(async () => {
      assert.equal(requests.at(-1).status, 201);
      const response = await ctx.fetcher(api + '/agents', { headers });
      const { agents: [agent] } = await response.json();
      const ended = await ctx.fetcher(api + '/agents/' + encodeURIComponent(agent.sessionKey), { method: 'DELETE', headers });
      assert.equal(ended.status, 200);
    });
    assert.deepEqual(requests.slice(-2), [
      { method: 'POST', path: '/orders', status: 201 },
      { method: 'POST', path: guestCartsEnabled ? '/orders' : '/cart/items', status: 400 },
    ]);
  });
}

test('request proof omits query, binds an access token, and preserves the cart Session across calls', async (t) => {
  const { session } = await lab(t);
  const dest = new URL(api + '/cart?view=details');
  const a = decodeJwt(await session.sign('GET', dest));
  const b = decodeJwt(await session.sign('GET', dest, 'sample-token'));
  assert.deepEqual([b.sid, b.sub], [a.sid, a.sub]);
  assert.notEqual(a.jti, b.jti);
  assert.equal(a.htu, api + '/cart');
  assert.equal(a.ath, undefined);
  assert.equal(b.ath, digest('sample-token'));
});
