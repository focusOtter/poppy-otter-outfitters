---
name: otter-outfitters-shopper
description: Shop at the live Otter Outfitters demo as a Poppy personal agent, using the repo CLI and a human for each Auth0 approval.
---

# Otter Outfitters shopper

1. Ask what the user wants to find or add. Run the harness in [docs/harness.md](../../../docs/harness.md) from the repository root. Check the [secret setup guide](../../../docs/harness.md#secrets-you-need) for `POPPY_AGENT_PRIVATE_JWK`, `AGENT_PAIRWISE_SECRET`, and `AI_GATEWAY_API_KEY`. If a required secret isn't available, stop and report its variable name; don't ask for its value in chat. Never print the secret, environment, key file or browser URL.
2. Start the shopping CLI in a persistent shell on the same machine as the browser. Use its normal camera-safe output (HTTP methods, route paths and statuses) without verbose or SDK debugging. Omit `--checkout` unless the user explicitly requests simulated checkout.
3. At every `Approval: waiting for browser`, pause and tell the human to use the Computer tab to review the Auth0 request and approve or decline. Leave the CLI listening. Don't enter credentials, click consent, replay the OAuth URL or approve on the user's behalf. A cart grant is not an order grant. If consent is declined, times out, or can't be verified, stop.
4. Report what the API confirmed. A cart write is complete only after a successful cart response; a simulated order requires `POST /orders: HTTP 201`. Have the human verify **Placed by agent** on the receipt and the **Personal agent** and **You** lanes in [Activity](https://poppy-otter-outfitters.vercel.app/activity).
5. If the user wants to verify disconnect, start checkout with `--verify-disconnect` and follow the [disconnect steps](../../../docs/harness.md#verify-disconnect). At the prompt, wait for the human to disconnect that session before pressing Enter. Require the same-session `POST /cart/items: HTTP 400` and successful CLI exit. This ends the stored session, not the OAuth grant. Report unavailable checks instead of assuming success.
