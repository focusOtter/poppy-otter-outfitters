# Shop with Claude Desktop

Claude Desktop runs the Otter Outfitters MCP server locally over stdio and uses its own model to browse products, manage the cart, and place a simulated order. The server signs requests using Poppy and opens Auth0 consent in your laptop's browser. No storefront server, Vercel login, or `AI_GATEWAY_API_KEY` is needed.

## 1. Install on the laptop

Install Claude Desktop and Node.js 22 or newer, then run:

```sh
git clone https://github.com/focusOtter/poppy-otter-outfitters.git
cd poppy-otter-outfitters
npm --prefix apps/agent ci
```

## 2. Store the two secrets outside the clone

Get the existing demo agent's secrets through your approved secret manager. Do not generate a replacement signing key for the demo: the key must match the registered agent's public JWKS. Create a private file named `poppy-agent.env` outside the repository, under your user profile. Restrict it to your user account (mode `0600` on macOS). Replace both placeholders:

```dotenv
POPPY_AGENT_PRIVATE_JWK='<one-line ES256 private JWK JSON>'
AGENT_PAIRWISE_SECRET='<existing private pairwise secret>'
```

Keep the raw JWK JSON inside the single quotes, not base64-encoded or JSON-escaped. Keep the pairwise secret stable (at least 32 characters). Don't paste either value into chat, the Claude config, or Git.

## 3. Configure Claude Desktop

Open **Settings → Developer → Edit Config**, or open `claude_desktop_config.json` directly:

- **macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

Use the example for your OS. Replace the absolute paths with your actual paths. Find your Node executable with `command -v node` (macOS) or `where.exe node` (Windows). If you already have an `mcpServers` object, add only the `otter-outfitters` entry to it.

**macOS**

```json
{
  "mcpServers": {
    "otter-outfitters": {
      "command": "/opt/homebrew/bin/node",
      "args": [
        "--env-file=/Users/michael/poppy-agent.env",
        "/Users/michael/repos/poppy-otter-outfitters/apps/agent/mcp.mjs"
      ]
    }
  }
}
```

**Windows**

```json
{
  "mcpServers": {
    "otter-outfitters": {
      "command": "C:\\Program Files\\nodejs\\node.exe",
      "args": [
        "--env-file=C:\\Users\\michael\\poppy-agent.env",
        "C:\\Users\\michael\\repos\\poppy-otter-outfitters\\apps\\agent\\mcp.mjs"
      ]
    }
  }
}
```

Fully quit and reopen Claude Desktop. It launches Node directly so stdout is reserved for MCP messages. If you already have both secrets in your shell environment, `npm --prefix apps/agent run mcp` is also available for stdio clients.

## 4. Browse, approve, and disconnect

1. Ask **“Find me a dry bag at Otter Outfitters.”** Browsing doesn't require consent.
2. To exercise checkout with the designated test shopper, ask **“Add one Eddy dry bag to my cart and place a simulated order.”** When guest carts are enabled, Claude can fill the cart before sign-in. Keep the same shopping session through checkout; a fresh session starts a new cart.
3. Claude opens Auth0 when it needs approval: for checkout, and for the cart first if guest carts are disabled. Sign in as the designated test shopper, review the permissions, and approve or decline yourself. Never enter shopper credentials in Claude. Tell Claude when you return from the browser so it can check approval and retry the pending operation. Nothing is charged or shipped.
4. After checkout, open the storefront's [Agents page](https://poppy-otter-outfitters.vercel.app/agents) as the same shopper and choose **Disconnect** for this run. Tell Claude you've disconnected so it can verify that the same Poppy session is rejected. This ends that store session, not the OAuth grant or browser login. Ask Claude to start a fresh shopping session for a new trip; simply opening a new chat isn't a session reset.

The public agent HTTPS callback forwards to `http://127.0.0.1:4173/oauth/callback` on the laptop. Keep Claude Desktop running, complete consent on that same laptop within five minutes, and don't reuse an old approval link. If port 4173 is busy, stop your previous local Poppy run and retry; the callback requires this port.

The server defaults to the deployed demo storefront, Carts API, agent metadata origin and Auth0 issuer. For another registered deployment, set `AGENT_STORE_ORIGIN`, `AGENT_API_ORIGIN`, `AGENT_ORIGIN`, and `AGENT_ISSUER` in your private env file, plus `AGENT_API_AUDIENCE` if the Auth0 API identifier differs from the API origin.
