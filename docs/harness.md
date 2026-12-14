# Run the Outfitters agent in Devin

Devin is the harness: it runs the [shopping CLI](../apps/agent/README.md), reports progress and hands control to the human for Auth0 consent. The CLI uses the AI SDK and Claude Haiku 4.5 through Vercel AI Gateway by default. The model chooses the shopping tools; the human decides what to approve.

## Prepare the session

1. Open this repository in Devin and have it follow [the shopper skill](../.agents/skills/otter-outfitters-shopper/SKILL.md). Use Node.js 22 or later. From the repo root run `npm --prefix apps/agent ci` for just the runner, or `npm run install:all` for all apps, including the runner.
2. Make the three [secrets below](#secrets-you-need) available to this Devin session before starting the CLI.
3. Keep the browser on the same machine as the CLI. The agent opens Auth0 in that browser; the public HTTPS callback forwards the approval response to the CLI's loopback listener on port 4173.

## Secrets you need

Save these under the exact names below using Devin's secure secret input, and make them available to the session as environment variables. Don't print them, paste them in chat, commit them, or show them in a recording.

- **`POPPY_AGENT_PRIVATE_JWK`** is the full JSON private JWK for the agent's ES256 signing key. To use the live demo, you need authorized access to the existing key matching its [public JWKS](https://poppy-otter-outfitters-agent.vercel.app/jwks.json); generating a new key won't work with that identity. For your own setup, generate a P-256 key as shown below. Follow the [agent publishing instructions](../apps/agent/README.md#connect-to-a-poppy-enabled-store) to serve its public JWKS and metadata at your HTTPS origin, then [import and allowlist that agent](auth0-plain-cimd.md#2-publish-preview-and-import-the-agent). Publish only the public JWKS, metadata, and callback; save the private JWK in Devin.
- **`AGENT_PAIRWISE_SECRET`** is a stable, random secret for this runner. The CLI uses it with the Auth0 issuer to derive a pairwise user identifier for signed Poppy Sessions. The Carts API verifies the signed proof; it does not read or share this secret. Generate your own with `openssl rand -base64 32` redirected to a private file (see below), save it in Devin, and reuse it for the same runner. Changing it changes the derived identifier.
- **`AI_GATEWAY_API_KEY`** authenticates the CLI's model calls, not its Auth0 requests. In your Vercel team, open **AI Gateway → API Keys → Create key** and save the value directly in Devin when Vercel shows it. See [Vercel's API key instructions](https://vercel.com/docs/ai-gateway/authentication-and-byok/api-keys). Use a key from a team you're authorized to bill.

For your own agent, write the first two values into a private directory outside the checkout without printing them:

```bash
(
  set +x
  set -eu
  umask 077
  secret_dir=$(mktemp -d "$HOME/outfitters-secrets.XXXXXXXX")
  node --input-type=module -e '
    import { generateKeyPairSync } from "node:crypto";
    import { writeFileSync } from "node:fs";
    const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    writeFileSync(process.argv[1], JSON.stringify(privateKey.export({ format: "jwk" })), {
      mode: 0o600, flag: "wx"
    });
  ' "$secret_dir/agent.jwk"
  openssl rand -base64 32 > "$secret_dir/pairwise-secret"
  printf 'Private files are in %s\n' "$secret_dir"
)
```

Use `agent.jwk` as the `AGENT_KEY_FILE` when publishing your agent with `cli.mjs serve`. Save the contents of `agent.jwk` and `pairwise-secret` to the corresponding secure Devin secrets, omitting the trailing newline from the pairwise secret. Keep any local copies private. In the shopping command below, replace the four demo URLs with the origins and Auth0 issuer for your deployment.

**Run the Outfitters agent flow and sign-in on production**, not the PR preview. A Vercel preview uses its own configured `APP_BASE_URL` or, if unset or pointing to the project's production hostname, its Vercel branch hostname. Setting the hostname does not authorize the callback or make Auth0 trust the preview as a Poppy company domain. The API descriptor is independent of the storefront host.

For your own deployment, use its configured storefront hostname for `AGENT_STORE_ORIGIN`. Under **Auth0 → Applications → Applications → your storefront → Settings**, add `https://<store-host>/auth/callback` to **Allowed Callback URLs** and your storefront origin to **Allowed Logout URLs**. Configure the same storefront hostname as a Personal Agent Company Domain and verify both discovery documents before running the harness. A generated discovery document gets its API descriptor from `CARTS_API_URL`; if you supply the Auth0 CLI's document, use one that already advertises your intended API. See [deployment setup](deploy.md).

## Try it

Ask Devin: **Buy me a dry bag from Otter Outfitters.** The shopper skill pauses for each approval without being asked. All orders in the demo are simulated. To run the same flow directly, use this command from the repo root in a persistent Bash shell. It writes the injected key to a private temporary file for the CLI and removes it when the subshell exits, including on Ctrl-C.

Checkout selects one catalog product, then the runner handles the cart and order steps without asking the model to decide whether to continue. If approval reports a busy callback port, stop the earlier shopping run and retry. Don't stop an unrelated process or change the port; the public callback uses the fixed loopback port.

```bash
(
  set +x
  set -eu
  : "${POPPY_AGENT_PRIVATE_JWK:?Missing secure signing key}"
  : "${AGENT_PAIRWISE_SECRET:?Missing secure pairwise secret}"
  : "${AI_GATEWAY_API_KEY:?Missing secure AI Gateway key}"
  umask 077
  AGENT_KEY_FILE=$(mktemp)
  trap 'rm -f -- "$AGENT_KEY_FILE"' EXIT
  trap 'exit 130' INT
  printf '%s\n' "$POPPY_AGENT_PRIVATE_JWK" > "$AGENT_KEY_FILE"
  unset POPPY_AGENT_PRIVATE_JWK
  export AGENT_KEY_FILE AGENT_PAIRWISE_SECRET AI_GATEWAY_API_KEY
  export AGENT_ORIGIN=https://poppy-otter-outfitters-agent.vercel.app
  export AGENT_STORE_ORIGIN=https://poppy-otter-outfitters.vercel.app
  export AGENT_API_ORIGIN=https://poppy-otter-outfitters-api.vercel.app
  export AGENT_ISSUER=https://poppy-liendo.us.auth0.com/
  node apps/agent/cli.mjs shop --checkout --verify-disconnect "Buy me a dry bag from Otter Outfitters."
)
```

- **Browse:** `GET /products: HTTP 200` needs no customer sign-in.
- **Cart:** With guest carts enabled, expect `POST /cart/items: HTTP 200` and `Cart: saved in this guest shopping session`. Keep the same CLI run open through checkout; the agent’s cart is separate from your storefront cart. With guest carts disabled, expect `HTTP 401` and a `cart:write` consent prompt before the CLI retries the cart write.
- **Order:** When the CLI says `Approval: waiting for browser`, sign in as the test shopper in Devin's Computer tab and review **“Place orders with your saved address and payment method”**. If you already approved the cart, the order prompt includes its permission as well. Approve or decline yourself. `POST /orders: HTTP 201` confirms the simulated order. The receipt should say **Placed by agent**; [Activity](https://poppy-otter-outfitters.vercel.app/activity) shows **Personal agent** and **You** once the customer signs in.
- **End access:** The shopper skill says, "Order placed. To end my access, open Agents and choose Disconnect." It keeps the same session open and confirms access ended only after verifying the session is refused. For a browse-only or cart-only request, leave out both flags.

The demo tenant uses Auth0's [scope descriptions for consent](https://auth0.com/docs/customize/login-pages/customize-consent-prompts) instead of labels generated from scope names. This is a tenant-wide display setting; it does not change the requested scopes or combine the two approvals.

## Verify disconnect

The command above includes `--verify-disconnect` so a tester can verify that the Carts API refuses another request from the **same** session:

1. After the order returns `201`, leave the CLI running at **“Disconnect this agent in the storefront, then press Enter.”** Without the flag, the CLI exits and the next invocation starts a new session.
2. As the customer, open [Connected agents](https://poppy-otter-outfitters.vercel.app/agents). Click **Disconnect** for the session from this run (match its last-active time and order count). Confirm it changes from **Connected** to **Disconnected**.
3. Press Enter in the CLI. On the demo it sends a signed cart write with quantity zero for a product added during this run using the same session and logs `POST /cart/items: HTTP 400`. If your deployment allows guest carts and the agent only received checkout permission, the CLI instead retries checkout with the same idempotency key and expects `POST /orders: HTTP 400`. The CLI checks that the API error is `session_ended` without printing the response body, and exits with an error if that exact refusal did not occur.

Disconnect ends the stored API session. It does not revoke the OAuth grant or access token, sign the customer out, or prevent the agent from starting a new session.

If the shopper declines or skips Disconnect, press Ctrl-C in the waiting CLI instead of pressing Enter. Don't retry checkout: the order was already placed. Report the order as placed without claiming that access ended.

When recording, keep shopper chat free of URLs, HTTP status codes, raw errors and secrets. The only exception is a labeled link for the current Auth0 approval. Keep setup commands, credential entry and browser address bars off camera. If approval fails, don't reuse or share the authorization URL. See [Auth0 setup](auth0-plain-cimd.md) for discovery and callback troubleshooting.

The CLI is not Devin-specific. Any harness that can run Node, securely provide the secrets, and let the human use a desktop browser on the runner's machine can use the same flow.
