# Auth0 dashboard setup for Otter Outfitters

This read-only tour shows how the `poppy-liendo` demo tenant supports the signed-in personal-agent flow. For a different tenant, follow the [plain CIMD runbook](auth0-plain-cimd.md) and review the setup plan before applying it. Some settings are verified through Management API readbacks rather than in the dashboard.

## 01. Find the Carts API

**Applications → APIs:** Open **Otter Outfitters Carts API**, the API the agent shops through. Its production audience is `https://poppy-otter-outfitters-api.vercel.app`.

![Otter Outfitters Carts API on the APIs list](assets/dashboard/01-apis-list.png)

## 02. Verify Poppy on the API

**Carts API → Settings:** This page shows the API identifier, but it does not expose a dedicated Poppy toggle. The [`auth0 poppy setup` CLI flow](tenant-setup.md#4-enable-poppy-for-a-public-store) configures `use_for_personal_agent_protocol`, which makes the API available to the protocol. The Management API readback confirmed `true` here. On a tenant missing the guest-cart and agent-claim entitlements, review the dry run and follow the [plain CIMD flag-only procedure](auth0-plain-cimd.md) instead of applying the full setup.

![Carts API Settings showing the API name and audience, not a Poppy toggle](assets/dashboard/02-carts-api-poppy-toggle.png)

## 03. Check the API permissions

**Carts API → Permissions:** `cart:write`, `orders:read`, and `orders:write` define the actions the shopping agent can request and the API can enforce. The API also lists `poppy:browser-sign-in`, which the CLI shopping flow does not request. Checkout in this demo is simulated.

![Carts API permissions and their descriptions](assets/dashboard/03-carts-api-permissions.png)

## 04. Leave Agents as Principals off

**Carts API → Settings → Access Token Settings:** **Include agent subject claims** is off. It would add claims that distinguish users, services, and agents in access tokens. The earlier Management API write for `agent_subject_claims` returned HTTP 403 (`operation_not_supported`); the presence of the toggle does not establish availability. The nearby **Anonymous Access Token Lifetime** field is not an enablement switch.

![Include agent subject claims shown off below the Early Access anonymous token lifetime field](assets/dashboard/04-agents-as-principals-unavailable.png)

## 05. Distinguish the storefront from the agent

**Applications → Applications:** **Otter Outfitters Storefront** is the Regular Web Application customers sign in to. **Otter Outfitters Shopping Agent** is the separate imported client, marked **Third-party** and **CIMD**.

![The storefront and imported shopping agent on the Applications list](assets/dashboard/05-applications-list.png)

## 06. Check the storefront redirect URLs

**Storefront → URLs:** The allowed callback `https://poppy-otter-outfitters.vercel.app/auth/callback` returns the customer to the storefront after sign-in. The logout URL and allowed web origin use the storefront origin. These are separate from the agent callback.

![Storefront callback, logout URL, and allowed web origin](assets/dashboard/06-storefront-callbacks.png)

## 07. Leave Anonymous Sessions off

**Storefront → Settings:** No Anonymous Sessions toggle was found. The earlier Management API write returned HTTP 403 because `anonymous_sessions.active` was not enabled for the tenant, and the field was absent on readback. Anonymous Sessions would support tokens for true guest carts; in this demo guests can browse, but cart writes require sign-in.

![Storefront Settings showing first-party ownership and Regular Web Application type](assets/dashboard/07-anonymous-sessions-unavailable.png)

## 08. Verify the imported CIMD agent and callback

**Applications → Otter Outfitters Shopping Agent → Settings:** This capture shows the imported application's Settings, not the metadata URL or callback. For both, check the public [Client ID Metadata Document](https://poppy-otter-outfitters-agent.vercel.app/agent.json): its exact HTTPS URL identifies the agent, and `https://poppy-otter-outfitters-agent.vercel.app/callback` relays the consent response to the local runner, which validates it before exchanging the code with PKCE.

![Imported shopping agent Settings](assets/dashboard/08-agent-cimd-and-callback.png)

## 09. Check Private Key JWT and the public JWKS URI

**Imported agent → Credentials:** The **Third-party** and **CIMD** badges identify the imported client. **Private Key JWT** (`private_key_jwt`, labeled **Enterprise** in the dashboard) uses an ES256 key and the public JWKS URI `https://poppy-otter-outfitters-agent.vercel.app/jwks.json` so Auth0 can verify client assertions without receiving the private key.

![Imported agent Credentials showing Private Key JWT, ES256, and the public JWKS URI](assets/dashboard/09-agent-private-key-jwt.png)

## 10. Check the agent's Carts API grant

**Carts API → Application Access:** The access policy shows **All apps allowed** for user-delegated access, **Per-app authorization** for client access, and **No apps allowed** for anonymous access. The third-party shopping agent row shows **3 / 4 permissions granted** under user-delegated access: `cart:write`, `orders:read`, and `orders:write`. The grant lets the agent request those scopes; the user still decides what to approve.

![Carts API access policies and the shopping agent's three user-delegated permissions](assets/dashboard/10-agent-carts-api-grant.png)

## 11. Check the domain-level connection

**Authentication → Database → Username-Password-Authentication → Settings:** **Promote Connection to Domain Level** is on (`is_domain_connection: true`). This makes the sign-in connection available to the tenant's third-party apps, including the imported agent.

![Promote Connection to Domain Level enabled for Username-Password-Authentication](assets/dashboard/11-domain-level-connection.png)

## 12. Check tenant CIMD registration and company domains

**Tenant Settings → Advanced:** **Client ID Metadata Document (CIMD) Registration** is on, allowing clients to be identified by an HTTPS metadata document. **Dynamic CIMD Registration** is off; this demo uses a plain import. The **Personal Agent Company Domains (Beta)** heading is visible at the bottom of the capture, but its values are below the fold. This setting associates the storefront company domain with the tenant's Personal Agent discovery; the readback for this demo includes `poppy-otter-outfitters.vercel.app`. The separate Early Access **Agents** page is not where this imported CIMD client is configured.

![CIMD Registration on, Dynamic CIMD Registration off, and the Personal Agent Company Domains heading](assets/dashboard/12-company-domains.png)

Anonymous Sessions and Agents as Principals are **Coming soon** for this demo. See [issue #2](https://github.com/focusOtter/poppy-otter-outfitters/issues/2) for the write results. To see a hosted consent prompt during a shopping trip, follow the [Devin harness guide](harness.md).
