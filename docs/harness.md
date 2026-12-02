# Run the Outfitters agent in Devin

Devin is the harness: it runs the [shopping CLI](../apps/agent/README.md), reports progress and hands control to the human for Auth0 consent. The CLI uses the AI SDK and Claude Haiku 4.5 through Vercel AI Gateway by default. The model chooses the shopping tools; the human decides what to approve.

## Prepare the session

1. Open this repository in Devin and have it follow [the shopper skill](../.agents/skills/otter-outfitters-shopper/SKILL.md). Use Node.js 22 or later and run `npm --prefix apps/agent ci` from the repo root.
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

## Try it

Ask Devin: **Find a dry bag at Otter Outfitters and add one to my cart. Pause when I need to approve.** Run the following from the repo root in a persistent Bash shell. This writes the injected key to a private temporary file for the existing CLI and removes it when the shell exits.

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
  printf '%s\n' "$POPPY_AGENT_PRIVATE_JWK" > "$AGENT_KEY_FILE"
  unset POPPY_AGENT_PRIVATE_JWK
  export AGENT_KEY_FILE AGENT_PAIRWISE_SECRET AI_GATEWAY_API_KEY
  export AGENT_ORIGIN=https://poppy-otter-outfitters-agent.vercel.app
  export AGENT_STORE_ORIGIN=https://poppy-otter-outfitters.vercel.app
  export AGENT_API_ORIGIN=https://poppy-otter-outfitters-api.vercel.app
  export AGENT_ISSUER=https://poppy-liendo.us.auth0.com/
  node apps/agent/cli.mjs shop "Find a dry bag and add one to my cart."
)
```

- **Browse:** `GET /products: HTTP 200` needs no customer sign-in.
- **Cart:** Expect `POST /cart/items: HTTP 401` and then `Approval: waiting for browser`. In Devin's Computer tab, review the Auth0 consent request and approve or decline yourself. After approval the normal retry returns `HTTP 200`.
- **Optional simulated checkout:** To show both approvals in one run, use `shop --checkout "Find a dry bag and place a simulated order for it."` instead. When Auth0 asks for `orders:write`, stop again for the human. `POST /orders: HTTP 201` confirms the simulated order. The receipt should say **Placed by agent**; [Activity](https://poppy-otter-outfitters.vercel.app/activity) shows **Personal agent** and **You** once the customer signs in.

Record the CLI's normal status output, not setup commands, credential entry or browser address bars. If approval fails, don't reuse or share the authorization URL. See [Auth0 setup](auth0-plain-cimd.md) for discovery and callback troubleshooting.

The CLI is not Devin-specific. Any harness that can run Node, securely provide the secrets, and let the human use a desktop browser on the runner's machine can use the same flow.
