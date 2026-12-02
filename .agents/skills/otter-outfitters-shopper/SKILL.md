---
name: otter-outfitters-shopper
description: Shop at Otter Outfitters when someone asks to find, add, buy, or order gear (for example, "Buy me a dry bag from Otter Outfitters."). Pause for each Auth0 approval; orders are simulated.
---

# Otter Outfitters shopper

Keep shopper-facing messages in plain language. Don't show URLs, HTTP status codes, raw errors, terminal output, or secrets. The only link allowed is the active Auth0 approval link, labeled with the action that needs approval.

1. Use the shopper's request as written. Ask what they want only if it isn't clear. Run the harness in [docs/harness.md](../../../docs/harness.md) from the repository root. Check the [secret setup guide](../../../docs/harness.md#secrets-you-need) for `POPPY_AGENT_PRIVATE_JWK`, `AGENT_PAIRWISE_SECRET`, and `AI_GATEWAY_API_KEY`. If setup is incomplete, stop and tell the shopper the demo isn't ready. Don't ask for credentials or print the environment or key file.
2. Start the CLI in a persistent shell on the same machine as the browser. For "buy" or "order", use `shop --checkout --verify-disconnect`; every order is simulated and the shopper need not say so. For browsing or "add to my cart" only, omit both flags. Keep CLI diagnostics off camera.
3. At every `Approval: waiting for browser`, pause and tell the shopper what needs approval: adding the item to their cart or placing the order. If the harness provides an approval link, share it as a labeled link for that pending action only. Otherwise, direct them to the Auth0 prompt already open in the Computer tab. Leave the CLI listening. Don't enter credentials, click consent, replay an approval URL, or approve on their behalf. If approval is declined, times out, or can't be verified, stop and explain that approval didn't complete.
4. A cart write is complete only after a successful cart response; an order requires `POST /orders: HTTP 201`. After checkout, say "Order placed. To end my access, open Agents and choose Disconnect." If you mention **Placed by agent** on the receipt or the **Personal agent** and **You** lanes in Activity, use page names without links.
5. Keep the same session open while the shopper decides. If they confirm they disconnected, press Enter and follow the [disconnect check](../../../docs/harness.md#verify-disconnect); say "My access has ended" only after the CLI confirms that the same session was refused. If the shopper declines or skips Disconnect, interrupt the waiting CLI with Ctrl-C. Don't press Enter or retry checkout. Report the order as placed, but don't claim access ended if the check was skipped or could not be completed. Disconnect ends this session, not the OAuth grant.
