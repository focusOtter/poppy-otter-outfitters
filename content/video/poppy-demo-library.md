# Poppy Demo Library walkthrough — Writer draft

Audience: developers evaluating Otter Outfitters and the Personal Agent Protocol from the Auth0 Demo Library.
Format: about 2 minute horizontal walkthrough, then vertical cutdowns.
Status: Writer draft for Video Producer, QA Engineer, and Michael approval.

## Writer notes

- The narration is written in a calm, matter-of-fact voice. Avoid upbeat filler, hype, and lines written only to sound clever.
- Poppy is new to the audience. The first half-minute has to explain the problem before the demo can mean anything.
- The spoken horizontal track is about 285 words. The edit should leave room for clicks, screen reads, setup cards, Auth0 dashboard shots, and pauses.
- Exact Auth0 values stay on the setup cards and in the runbooks. The narration only names the shape of the setup.
- Introduce Poppy, Otter Outfitters, the shopping agent, the Carts API, CIMD, and the activity lanes before relying on the names.
- “Ay-P-I” is intentional wherever the clone should say API. Do not normalize it back to “API” in the spoken lines.
- Writer verification on December 2, 2026: the protocol framing matches [personalagentprotocol.org](https://personalagentprotocol.org/). The demo behavior matches this repository's `README.md`, `docs/testing.md`, `docs/tenant-setup.md`, `docs/auth0-plain-cimd.md`, and `apps/agent/README.md`.
- Vertical versions must be recomposed for vertical video. Crop or zoom into the relevant portion of the screen. Do not center a horizontal recording inside a vertical canvas with empty space around it.

## Fact basis

Verified against the official protocol site and this repository on December 2, 2026:

- The pre-Poppy choice described by the protocol site is stark: a company blocks the agent, or the agent signs in as the person and can do anything they can.
- Poppy is an open protocol for companies and personal agents. Companies decide what agents can do. People decide what their agent can do for them.
- A participating company publishes discovery at `/.well-known/poppy.json`. Discovery identifies the organization, interfaces, and access an agent can ask for.
- The customer signs in on the company's own page and chooses permissions. One session can cover API calls, web pages, and conversations.
- A personal agent signs API and conversation requests with a short-lived key in a session header. Sign-in adds an access token within the approved scopes.
- Otter Outfitters is a demo river and camp gear shop. The catalog, shipping address, and checkout are synthetic. No payment is charged and nothing ships.
- The production demo uses direct API delegation. It does not use browser join.
- The shopping agent is a local API-only runner. Its AI SDK tool loop uses Claude Haiku 4.5 through Vercel AI Gateway by default.
- The agent browses the public catalog before sign-in. In the production configuration, guest carts are disabled, so the first cart write requires customer sign-in and `cart:write` approval.
- Checkout requires `orders:write` approval. The API scope-checks signed-in agents and does not scope-check the customer’s own session.
- The Carts API verifies the Poppy Session and the matching customer token. Agent attribution does not depend on an Auth0 agent principal or an `act` claim in this build.
- The demo uses a plain Client ID Metadata Document, called CIMD, for the agent client. The private key stays with the local runner.
- The receipt says **Placed by agent**. The Activity screen separates **Personal agent** requests from **You**.
- Account changes are refused for agents.
- The local scripted-agent lab exercises verification and failure cases without an Auth0 tenant, a real user, a network model, or API keys.
- The signed-in production path needs a configured tenant, public HTTPS endpoints, a registered or imported agent, matching discovery, and the API's own agent allowlist.

Footage and configuration cautions:

- Do not present browser join as the verified production path. The README says the hosted Playground browser flow could not be completed from the demo VM because Playground's own human check failed.
- Do not present guest carts as enabled on the production demo. The production path sets `GUEST_CARTS_ENABLED=0`.
- Do not present Agents as Principals, anonymous sessions, payments, or combined MCP plus Poppy support as working in this demo.
- The demo tenant uses plain CIMD because Agents as Principals and Anonymous Sessions are not available there.
- Some beta Poppy settings may be easier to prove with CLI or Management API readbacks than with dashboard UI. Capture dashboard screens where they exist. Use redacted CLI output only where the dashboard does not expose the setting.

## At a glance

| Time | Part | What is on screen | Who is talking |
| --- | --- | --- | --- |
| 0:00-0:06 | Hook | Cart write fails with a sign-in challenge | Voiceover |
| 0:06-0:19 | Before Poppy | Simple two-column graphic: blocked agent vs agent as the user | Voiceover |
| 0:19-0:31 | What Poppy changes | Discovery, customer consent, scoped access, activity attribution | Voiceover |
| 0:31-0:43 | Storefront | Otter Outfitters catalog, product detail, cart and checkout surfaces | Voiceover |
| 0:43-1:10 | Agent harness | CLI harness, OpenAPI discovery, cart challenge, consent, retry, checkout approval | Voiceover |
| 1:10-1:22 | Attribution | Receipt and Activity screen with Personal agent and You lanes | Voiceover |
| 1:22-1:42 | Auth0 setup | Auth0 dashboard screenshots and setup cards | Voiceover |
| 1:42-1:52 | Run it yourself | Runbook, local commands, public HTTPS and agent harness cards | Voiceover |
| 1:52-1:58 | Why it matters | One HeyGen talking-head beat, maximum 8 seconds | Michael avatar |
| 1:58-2:04 | Close | Otter Outfitters title and Demo Library URL | Voiceover |

## Horizontal script

### 0:00-0:06 — Hook

[Open on the agent harness when the first cart write fails. Show the 401 or sign-in challenge close enough to read.]

This cart write fails. The agent can see the store. It does not have permission to act yet.

### 0:06-0:19 — Before Poppy

[Use a simple two-column graphic. Left: blocked agent. Right: agent signed in as the customer with full access. Keep the labels plain.]

Before Poppy, a company had two rough choices. Block agents. Or let an agent sign in as the customer. The first makes the agent useless. The second gives it too much access.

### 0:19-0:31 — What Poppy changes

[Show discovery at `/.well-known/poppy.json`, then Universal Login consent, then a scoped request succeeding. Label these as discovery, approval, and scoped access.]

Poppy is the middle path. The store publishes what agents can use. The customer signs in on the store's own page and approves scopes. The app records the agent separately.

### 0:31-0:43 — Storefront

[Show the Otter Outfitters catalog. Name the three products on screen: Eddy Rolltop Dry Bag, Snack Raft Camp Mug, and Riverline Mini Lantern. Cut to one product detail and the cart surface.]

Otter Outfitters is the example store. The catalog is public. Cart and order operations go through the Carts Ay-P-I, not the HTML.

### 0:43-1:10 — Agent harness

[Show the local shopping-agent harness next to the browser. Use terminal output that shows only fixed progress messages, methods, routes, and status codes. Then show the customer approval screens. Do not show authorization URLs, tokens, prompts with private data, or keys.]

The harness is a local shopping agent. It discovers the store, reads the OpenAPI document, and signs each Ay-P-I call with a Poppy Session. It browses as a guest. The first cart write is challenged for `cart:write`. The customer approves it in Auth0. The retry succeeds. Checkout takes a separate `orders:write` approval. The order is simulated.

### 1:10-1:22 — Attribution

[Show the receipt with **Placed by agent**. Cut to the Activity screen with **Personal agent** and **You** lanes. Keep both labels readable.]

The Ay-P-I verifies the session and customer token. It knows who acted. The receipt says Placed by agent. Activity separates Personal agent requests from You.

### 1:22-1:42 — Auth0 setup

[Use Auth0 dashboard screenshots where available. Put five short setup cards over them: resource server scopes, Personal Agent Protocol enabled, storefront URLs, CIMD client import, shopping-scope grant. If the dashboard does not expose a beta setting, use a redacted CLI readback card for that one setting.]

The setup is explicit. Enable Poppy on the resource server. Set storefront URLs. Import the agent's client metadata document. Grant only shopping scopes. Keep the Ay-P-I allowlist in sync.

### 1:42-1:52 — Run it yourself

[Show the plain CIMD runbook. End on short cards for Node 22, tenant setup, public HTTPS, agent registration, and `node apps/agent/cli.mjs shop`.]

To run it yourself, clone the repo and follow the plain CIMD runbook. Configure Auth0, deploy public HTTPS endpoints, register the agent, and run the shopping command. A scripted-agent lab works locally without a tenant.

### 1:52-1:58 — HeyGen beat

[One HeyGen talking-head beat. Maximum 8 seconds. Use Michael's ElevenLabs voice line as the lip-sync source. Do not use it as the hook.]

Poppy does not remove authorization design. It gives you a standard place to apply it.

### 1:58-2:04 — Close

[Return to the Otter Outfitters title screen. End on the Demo Library URL.]

Otter Outfitters shows the flow end to end. Browse first. Approve what the agent can do. Then verify who acted.

## Vertical cutdowns

[Vertical framing requirement for every clip: recompose each shot for 9:16. Crop or zoom into the active terminal line, challenge, consent screen, product card, receipt, activity lane, Auth0 dashboard setting, runbook section, or command card. Use pan-and-scan when needed. Text that matters should be readable on a phone. Do not place the full horizontal recording in the middle of a vertical layout.]

### Clip 1 — The problem Poppy solves, 40 seconds

[Open with a tight crop on the failed cart write. Cut to the blocked-agent versus full-access graphic, then discovery and consent. End on the scoped cart write succeeding.]

This cart write fails. The agent can see the store. It does not have permission to act yet.

Before Poppy, a company could block agents or let one sign in as the customer. One side got nothing. The other got too much access.

Poppy gives both sides a middle path. The store publishes what agents can use. The customer signs in on the store's own page and approves specific scopes.

Then the same cart write can succeed inside that permission.

### Clip 2 — Approval before checkout, 45 seconds

[Open with a tight crop on the agent harness reading the store catalog. Cut to the first cart challenge, `cart:write` consent, successful retry, checkout challenge, `orders:write` consent, and simulated receipt. Keep scopes readable.]

The Otter Outfitters agent can browse the public catalog as a guest.

When it tries to add the dry bag, the Carts Ay-P-I challenges it for `cart:write`. The customer approves that scope in Auth0. The agent retries, and the cart write succeeds.

Checkout is separate. The agent needs `orders:write` before it can place the simulated order.

Browse first. Approve each action. No payment is charged.

### Clip 3 — Auth0 setup end to end, 50 seconds

[Use close crops of the dashboard or redacted CLI evidence. Show one card at a time: API scopes, Personal Agent Protocol enabled, storefront URLs, CIMD import, client grant, agent allowlist, runbook, and shopping command.]

The Auth0 setup is explicit.

Create the storefront application and the Carts Ay-P-I resource server. Define `cart:write`, `orders:read`, and `orders:write`. Enable Personal Agent Protocol on the resource server. Set the storefront callback, logout, web-origin, and Initiate Login URIs.

Import the agent's client metadata document. Grant only the shopping scopes. Keep the Ay-P-I's own agent allowlist in sync.

Then follow the plain CIMD runbook. Deploy public HTTPS endpoints. Register the agent. Run the shopping command.

## Auth0 screenshot and evidence list

Capture these as dashboard screenshots where the dashboard exposes them. Use redacted CLI or Management API readbacks only for beta settings missing from the dashboard:

1. Carts API resource server settings showing the `cart:write`, `orders:read`, and `orders:write` scopes.
2. Resource server evidence for `use_for_personal_agent_protocol: true`.
3. Storefront application settings showing the production callback, logout, web origins, and Initiate Login URI.
4. CIMD preview or registration evidence for the agent metadata URL, callback, `private_key_jwt`, and public JWKS.
5. Client grant evidence for `subject_type: "user"` with only `cart:write`, `orders:read`, and `orders:write`.
6. The connection evidence if domain-level sign-in had to be enabled for the third-party CIMD client.
7. The served `/.well-known/poppy.json` discovery document and the API's `/openapi.json`.
8. The tenant or doctor output showing expected diagnostics. Do not turn on missing Agents as Principals or Anonymous Sessions just to make doctor green.

## Production notes

- Use synthetic demo customer data only.
- Capture fresh footage for the full Phase 2 path if the existing Poppy B-roll does not include it: guest catalog browse, cart challenge, `cart:write` approval, cart retry, `orders:write` approval, simulated checkout, receipt, and Activity lanes.
- Keep the browser and terminal visible side by side only when both are readable. Otherwise alternate close crops.
- The agent harness is designed not to print the prompt, model replies, payloads, credentials, or authorization URLs. Verify the captured terminal output before using it.
- Do not show access tokens, refresh tokens, private JWKs, client secrets, database connection strings, AI Gateway keys, authorization URLs, or real credential values.
- Blur or cover test-account email addresses and tenant-specific internal identifiers when they are not needed to understand the flow.
- Crop browser chrome, test recording overlays, taskbars, localhost URLs, and off-topic tabs where possible.
- Do not show the browser-join flow as the verified production path. This package covers direct Ay-P-I delegation.
- Do not crop out the consent scopes. They are the point of the demo.
- Make the two approvals visually distinct: first `cart:write`, then `orders:write`.
- Read `cart:write` as “cart colon write.” Read `orders:write` as “orders colon write.”
- Read `/.well-known/poppy.json` as “slash dot well-known slash poppy dot json.”
- Read CIMD as “C-I-M-D” the first time, then “client metadata document” where a sentence allows it.
- Read `GUEST_CARTS_ENABLED=0` as “guest carts enabled zero” only if it appears in a spoken line.
- Write spoken API as “Ay-P-I” so the clone pronounces it correctly.
- Enable the platform AI-generated or altered-content label if this is published with the cloned voice or HeyGen avatar.
