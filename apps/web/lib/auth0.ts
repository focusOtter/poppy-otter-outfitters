import { NextResponse } from "next/server";
import { Auth0Client } from "@auth0/nextjs-auth0/server";
import { PoppyError, PoppyErrorCode } from "@auth0/nextjs-auth0/errors";
// The Poppy discovery document `auth0 poppy setup --out apps/web/poppy.json`
// writes (scripts/ensure-poppy-config.mjs writes one from the environment when
// it is missing). The SDK takes it as it is. Imported as an object, not read
// from disk, so the build bundles it into proxy.ts and the app. Needs "resolveJsonModule".
import poppyFile from "../poppy.json";

// Vercel previews use their configured domain, or the branch alias if they inherited production's URL.
const previewHost = process.env.VERCEL_ENV === "preview"
  ? process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL
  : undefined;
const deploymentHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const configuredPreviewHost = previewHost && process.env.APP_BASE_URL
  ? new URL(process.env.APP_BASE_URL.split(",")[0].trim()).hostname
  : undefined;
const ownPreviewHost = configuredPreviewHost && configuredPreviewHost !== process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? configuredPreviewHost
  : undefined;
const deployedBaseUrl = previewHost ? (ownPreviewHost ? undefined : `https://${previewHost}`) :
  !process.env.APP_BASE_URL && deploymentHost ? `https://${deploymentHost}` : undefined;

function storeDomain(): string {
  if (previewHost) return ownPreviewHost || previewHost;
  if (process.env.POPPY_DOMAIN) return process.env.POPPY_DOMAIN;
  if (deployedBaseUrl) return new URL(deployedBaseUrl).hostname;
  if (poppyFile.organization.domain) return poppyFile.organization.domain;
  const base = new URL(process.env.APP_BASE_URL ?? "http://localhost:3000");
  return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(base.hostname) ? base.host : base.hostname;
}

const poppyConfig = { ...poppyFile, organization: { ...poppyFile.organization, domain: storeDomain() } };

/** The anonymous session cookie (the SDK's default name, set explicitly so proxy.ts can test for it cheaply). */
export const ANONYMOUS_SESSION_COOKIE = "auth0_anon";
export const guestCartsEnabled = process.env.GUEST_CARTS_ENABLED !== "0";

export const auth0 = new Auth0Client({
  ...(deployedBaseUrl ? { appBaseUrl: deployedBaseUrl } : {}),
  authorizationParameters: {
    // The Carts API's identifier, so getAccessToken() returns a token for it.
    audience: process.env.AUTH0_AUDIENCE,
    // The Carts API scopes, so the token of an agent joined to this browser carries what the customer approved
    // for it (Auth0 caps it at that); the API checks them for agents. People are not scope-checked.
    scope: "openid profile email offline_access cart:write orders:read orders:write"
  },
  // POPPY 1/6 · Discovery. One option turns on Poppy: serves /.well-known/poppy.json and
  // /.well-known/oauth-protected-resource, accepts Auth0's agent join at
  // /auth/login, and makes auth0.poppy.getContext() report who is driving.
  poppy: { config: poppyConfig },
  // Guest carts for people: a visitor who adds to the cart gets an anonymous session, whose token the Carts API
  // accepts for the cart (not for orders). Needs a client grant from this app to the Carts API audience with
  // subject_type "anonymous_user" and scope cart:write. An agent guest (Poppy) uses the same cookie.
  anonymousSession: {
    enabled: guestCartsEnabled,
    audience: process.env.AUTH0_AUDIENCE,
    scope: "cart:write",
    cookie: { name: ANONYMOUS_SESSION_COOKIE },
    // POPPY-BETA: a merge hook on login, or a callback that receives the guest token. The SDK deletes the guest
    // cookie on login by default, which would lose the guest cart, so keep it and let proxy.ts merge the cart
    // and then end the anonymous session. An agent's guest cookie is still replaced on its login, whatever this says.
    clearAnonymousSessionOnLogin: false
  },
  onCallback: async (error, ctx) => {
    if (error) {
      // An agent login the SDK refused. The message ends with "Reason: …",
      // naming the failing check; it lists claim names, never their values,
      // so it is safe to log. Nothing was stored.
      if (error instanceof PoppyError) {
        console.error(`[poppy] agent login refused (${error.code}): ${error.message}`);
        // A refusal is the request's, not a server fault: 403, with a message
        // for the code.
        return new NextResponse(poppyRefusal(error.code), { status: 403 });
      }
      console.error(`[auth] callback error (${error.code}): ${error.message}`);
      return new NextResponse("Let's try that sign-in again. Head back to log in.", { status: 500 });
    }

    // POPPY-BETA: an error-only hook, or an exported default handler.
    // Supplying onCallback to log Poppy errors replaces the SDK's default
    // handler, so the success redirect has to be rebuilt here. Keep returnTo
    // on this origin.
    const base = ctx.appBaseUrl ?? deployedBaseUrl ?? process.env.APP_BASE_URL ?? "http://localhost:3000";
    const target = new URL(ctx.returnTo || "/", base);
    return NextResponse.redirect(target.origin === new URL(base).origin ? target : new URL("/", base));
  }
});

/** What the browser sees when the SDK refuses an agent login, by `PoppyError` code. */
function poppyRefusal(code: string): string {
  switch (code) {
    case PoppyErrorCode.GUEST_NOT_SUPPORTED:
      return guestCartsEnabled
        ? "Agents sign in through the full login page."
        : "Guest carts are unavailable. Ask the customer to sign in through their personal agent before starting a cart.";
    case PoppyErrorCode.SIGN_IN_REQUIRED:
      return "An agent is browsing this store as a guest in this browser. Log out to end its visit, then sign in.";
    case PoppyErrorCode.INVALID_GUEST:
      return "This agent sign-in can't be completed. Start it again from your agent.";
    default:
      return "This sign-in can't be completed. Head back to the store and try again.";
  }
}
