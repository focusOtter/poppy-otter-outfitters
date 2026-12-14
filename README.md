# Otter Outfitters

Otter Outfitters is a demo river and camp gear shop for [Poppy, the Personal Agent Protocol](https://personalagentprotocol.org/). A personal shopping agent finds gear, asks the customer for permission to fill the cart and place a simulated order, and leaves an audit trail separate from the customer's own actions.

**[Open the live storefront](https://poppy-otter-outfitters.vercel.app/)** · [Run the agent in Devin](docs/harness.md) · [Run the agent in Claude Desktop](docs/claude-desktop.md) · [Auth0 dashboard setup](docs/dashboard-setup.md) · [Code tour](docs/tour.md)

## Why Poppy?

When an agent shops with your password, browser cookie, or a broad API key, the store may see its actions as yours. It's hard to give it just enough access and take that access back. Outfitters shows a different approach: verify the agent's signed requests, ask for the scope it needs when it needs it, attribute actions to the right actor, and let the customer disconnect the store session. Open **Why Poppy** from the storefront to see those ideas through one shopping trip.

## Start with the web app

Browse the catalog and build a cart as a guest when guest carts are enabled, then sign in with Auth0 to check out. After an agent run, open [Activity](https://poppy-otter-outfitters.vercel.app/activity): **Personal agent** shows the agent's requests and **You** shows your own. A delegated receipt says **Placed by agent**. Use synthetic demo information only: checkout is simulated, no payment is charged and nothing ships.

## Run the agent in Devin

Follow the [Devin harness guide](docs/harness.md) and ask the agent: **Buy me a dry bag from Otter Outfitters.** With guest carts enabled, the agent fills its cart first and asks you to approve checkout. Without guest carts it asks for separate cart approval first. After checkout, you can disconnect the agent from **Agents**. The AI SDK tool loop uses Claude Haiku 4.5 through Vercel AI Gateway by default; the local protocol lab uses a mock model instead.

## See how Auth0 is set up

The [dashboard walkthrough](docs/dashboard-setup.md) explains each setting that supports this flow. The [plain CIMD runbook](docs/auth0-plain-cimd.md) covers the fallback for tenants without guest carts or agent subject claims.

## Architecture

![Live architecture: the storefront and local agent call the Carts API backed by Neon. Auth0 consent returns through a public HTTPS callback to the local runner, which uses Vercel AI Gateway for its model.](docs/assets/otter-architecture.svg)

| Component | Role in the live demo |
|---|---|
| [Storefront](apps/web) | Next.js on Vercel. Publishes Poppy discovery, uses Auth0 for customer sign-in, and reads the Carts API for cart, receipt, and activity views. |
| [Carts API](apps/carts-api) | Express on Vercel. Serves the public catalog and OpenAPI, verifies Poppy Sessions and customer tokens, enforces scopes, and records whether a person or agent made each request. |
| Neon | Postgres persistence for products, carts, orders, Poppy Sessions, and activity. The local lab can use memory instead. |
| Auth0 `poppy-liendo` | Universal Login and consent. A manual plain CIMD import lets the agent request scoped API access without Agents as Principals. |
| [Shopping agent](apps/agent) | A local API-only runner. Its AI SDK tool loop calls a model through Vercel AI Gateway and issues signed requests to the Carts API. |
| Public HTTPS callback | The agent's Vercel project publishes CIMD, public JWKS, and `/callback`. After Auth0 consent, the browser follows that HTTPS callback, which forwards the response to the local runner. The runner validates state and issuer and exchanges the code using PKCE and its private key. |

## Guest carts and agent attribution

| Feature | Effect on this demo |
|---|---|
| **Guest carts** | Enable Anonymous Sessions and the API's anonymous grant, then enable guest carts on both deployments. The agent's cart follows the same verified Poppy Session through sign-in. A shopper's separate browser guest cart merges into their personal cart. |
| **Agents as Principals** | With `agent_subject_claims: auth0-v1`, the API records the verified token's `act` identity when present. The plain CIMD flow can still use a verified Poppy Session and matching customer token without an `act` claim. |

Phase 1 configures browser join on the storefront for the hosted Poppy Playground. The hosted flow could not be completed from the demo VM because Playground's own human check failed. The verified Phase 2 flow uses direct API delegation and does **not** use browser join.

## Run locally

Use Node.js 22 or later. For the full storefront, follow [tenant setup](docs/tenant-setup.md) to create the storefront and API and configure local environment variables. Skip anonymous provisioning and set `GUEST_CARTS_ENABLED=0` if your tenant doesn't offer Anonymous Sessions. The [plain CIMD runbook](docs/auth0-plain-cimd.md) covers the signed-in production path.

```sh
npm run install:all
npm run dev           # storefront on localhost:3000; API on localhost:4001
npm run check
```

To try the agent without Auth0 or an AI Gateway key, install its dependencies and run the protocol lab against the local Express API:

```sh
npm --prefix apps/agent ci
npm --prefix apps/agent test
```

See [testing](docs/testing.md), [deployment](docs/deploy.md), and the [documentation index](docs/README.md) for other setups, including the alternate Express storefront. Keep credentials and generated tenant config out of Git.

## License

Adapted from Auth0's [Drift Bean Poppy sample](https://github.com/auth0-samples/auth0-poppy-sample). Copyright 2026 Okta, Inc. Licensed under the [Apache License 2.0](LICENSE).
