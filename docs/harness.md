# Run the Outfitters agent in Devin

Devin is the harness: it runs the [shopping CLI](../apps/agent/README.md), reports progress and hands control to the human for Auth0 consent. The CLI uses the AI SDK and Claude Haiku 4.5 through Vercel AI Gateway by default. The model chooses the shopping tools; the human decides what to approve.

## Prepare the session

1. Open this repository in Devin and have it follow [the shopper skill](../.agents/skills/otter-outfitters-shopper/SKILL.md). Use Node.js 22 or later and run `npm --prefix apps/agent ci` from the repo root.
2. Make `POPPY_AGENT_PRIVATE_JWK`, `AGENT_PAIRWISE_SECRET` and `AI_GATEWAY_API_KEY` available through the harness's secure secret environment. The first must be the ES256 private JWK matching the agent's [published JWKS](https://poppy-otter-outfitters-agent.vercel.app/jwks.json); the second is a stable secret used to derive store-specific session identifiers. Don't paste values in chat, save them in Git, or expose them in a recording.
3. Keep the browser on the same machine as the CLI. The agent opens Auth0 in that browser; the public HTTPS callback forwards the approval response to the CLI's loopback listener on port 4173.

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
