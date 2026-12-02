---
name: otter-outfitters-shopper
description: Shop at Otter Outfitters when someone asks to find, add, buy, or order gear (for example, "Buy me a dry bag from Otter Outfitters."). Pause for each Auth0 approval; orders are simulated.
---

# Otter Outfitters shopper

1. Use the shopper's request as written. Ask what they want only if it isn't clear. Run the harness in [docs/harness.md](../../../docs/harness.md) from the repository root. Check the [secret setup guide](../../../docs/harness.md#secrets-you-need) for `POPPY_AGENT_PRIVATE_JWK`, `AGENT_PAIRWISE_SECRET`, and `AI_GATEWAY_API_KEY`. If a required secret isn't available, stop and report its variable name; don't ask for its value in chat. Never print the secret, environment, key file or browser URL.
2. Start the CLI in a persistent shell on the same machine as the browser. For "buy" or "order", use `shop --checkout --verify-disconnect`; every order is simulated and the shopper need not say so. For browsing or "add to my cart" only, omit both flags. Keep CLI diagnostics off camera and out of shopper-facing messages.
3. At every `Approval: waiting for browser`, pause and tell the human what action needs approval: adding the item to their cart or placing the order. Let them review the Auth0 request in the Computer tab. Leave the CLI listening. Don't enter credentials, click consent, replay the OAuth URL or approve on their behalf. If approval is declined, times out, or can't be verified, stop.
4. A cart write is complete only after a successful cart response; an order requires `POST /orders: HTTP 201`. After checkout, say "Order placed. You can end my access anytime from [Agents](https://poppy-otter-outfitters.vercel.app/agents) by selecting Disconnect." The shopper can see **Placed by agent** on the receipt and both **Personal agent** and **You** in [Activity](https://poppy-otter-outfitters.vercel.app/activity).
5. Keep the same session open. Wait for the shopper to confirm they disconnected before pressing Enter. Follow the [disconnect check](../../../docs/harness.md#verify-disconnect); say "My access has ended" only after the CLI confirms that the same session was refused. Don't show raw status codes or error text. If the shopper skips disconnect or the check cannot be completed, don't claim access ended. Disconnect ends this session, not the OAuth grant.
