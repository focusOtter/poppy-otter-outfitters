# Auth0 dashboard setup for Otter Outfitters

This read-only tour shows how the `poppy-liendo` demo tenant supports the signed-in personal-agent flow. For a different tenant, follow the [plain CIMD runbook](auth0-plain-cimd.md) and review the setup plan before applying it. Some settings are verified through Management API readbacks rather than in the dashboard.

## 01. Find the Carts API

**Applications → APIs:** Open **Otter Outfitters Carts API**, the API the agent shops through. Its production audience is `https://poppy-otter-outfitters-api.vercel.app`.

![Otter Outfitters Carts API on the APIs list](assets/dashboard/01-apis-list.png)

## 02. Verify Poppy on the API

**Carts API → Settings → Personal Agent Protocol:** **Available to Personal Agents (Beta)** is on, letting personal agents discover the API and request its permissions. The [`auth0 poppy setup` CLI flow](tenant-setup.md#4-enable-poppy-for-a-public-store) configures the corresponding `use_for_personal_agent_protocol` flag. On a tenant missing the guest-cart and agent-claim entitlements, review the dry run and follow the [plain CIMD flag-only procedure](auth0-plain-cimd.md) instead of applying the full setup.

![Carts API Settings showing Available to Personal Agents turned on](assets/dashboard/02-carts-api-poppy-toggle.png)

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

**Storefront → Settings → Anonymous Sessions (Early Access):** **Allow Anonymous Sessions** is off. This setting lets the storefront obtain session tokens before sign-in. The earlier Management API write for `anonymous_sessions.active` returned HTTP 403; seeing the toggle does not establish entitlement. Guests can browse the demo, but cart writes require sign-in.

![Storefront Settings showing Allow Anonymous Sessions turned off](assets/dashboard/07-storefront-anonymous-sessions.png)

## 08. Verify the imported CIMD agent and callback

**Applications → Otter Outfitters Shopping Agent → Settings:** The **External Client ID** is the exact HTTPS URL of the public [Client ID Metadata Document](https://poppy-otter-outfitters-agent.vercel.app/agent.json), which identifies the imported agent.

![Imported shopping agent Settings showing the public CIMD URL as the External Client ID](assets/dashboard/08a-agent-cimd-metadata.png)

**Shopping Agent → URLs:** **Allowed Callback URLs** lists `https://poppy-otter-outfitters-agent.vercel.app/callback`. This callback relays the consent response to the local runner, which validates it before exchanging the code with PKCE.

![Imported shopping agent URLs showing the allowed HTTPS callback](assets/dashboard/08b-agent-callback.png)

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

**Tenant Settings → Advanced:** **Client ID Metadata Document (CIMD) Registration** is on, allowing clients to be identified by an HTTPS metadata document. **Dynamic CIMD Registration (Early Access)** is off; this demo uses a manual import. **Personal Agent Company Domains (Beta)** lists `poppy-otter-outfitters.vercel.app`, associating the storefront domain with this tenant for Personal Agent discovery.

![CIMD Registration on, Dynamic CIMD Registration off, and the Outfitters hostname in Personal Agent Company Domains](assets/dashboard/12-company-domains.png)

Guest carts and Agents as Principals are **Coming soon** for this demo. See [issue #2](https://github.com/focusOtter/poppy-otter-outfitters/issues/2) for the earlier write results. To see a hosted consent prompt during a shopping trip, follow the [Devin harness guide](harness.md).
