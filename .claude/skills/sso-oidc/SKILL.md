---
name: sso-oidc
description: Add company single sign-on ("Login with <company>") to an app through the company's OIDC identity provider (Potato) using the Authorization Code + PKCE flow. Use ONLY when the PRD or an issue explicitly asks for company SSO / Potato login. Do not use when the app already has its own sign-in (e.g. its own JWT login) unless the spec says to replace or add SSO.
---

# Company SSO via OIDC (Potato)

The company identity provider ("Potato") is a standard OAuth 2.0 / OpenID Connect server in
front of Google Workspace. One integration gives an app SSO for company accounts only;
everyone else is rejected at the Google step.

**First check you need it.** If the app already has its own sign-in (an existing users table +
JWT login), keep it. Add SSO only when the spec asks for it. Record the call in
`factory/decisions.md` either way.

## Configuration (never hard-code; never commit values)

| Env var | What |
|---|---|
| `SSO_ISSUER_URL` | Base URL of the provider (from the human / `.env`; ask with `sf ask` if missing) |
| `SSO_CLIENT_ID` | From the app registration |
| `SSO_CLIENT_SECRET` | From the app registration. **Server only**, never in the web bundle |
| `SSO_REDIRECT_URI` | e.g. `http://localhost:3000/api/auth/callback`, must be registered |

Add the names (empty) to `.env.example`. Use a **Non-Production** registration for dev/test: it
needs no approval (identity fields are real, sensitive HR fields are fake). Production
registrations need admin approval and enforce registered origins.

Discover endpoints from `${SSO_ISSUER_URL}/.well-known/openid-configuration`. Known paths:

| Method | Path | Use |
|---|---|---|
| GET | `/auth` | start the authorization flow (browser redirect) |
| POST | `/auth/token` | code → tokens; refresh; client credentials |
| GET | `/auth/userinfo` | profile for an access token (revocation-aware) |
| POST | `/auth/logout` | revoke the refresh token |
| GET | `/.well-known/jwks.json` | RS256 public keys |

## Flow (server-side, Fastify)

1. **`GET /api/auth/login`**:
   - `code_verifier = randomBytes(32).toString('base64url')`;
   - `code_challenge = sha256(verifier)` as base64url;
   - `state = randomBytes(16)` as base64url.
   - Store the verifier and state in a short-lived, httpOnly, signed, `SameSite=Lax` cookie.
   - Redirect to `${issuer}/auth?` with `response_type=code`, `client_id`, `redirect_uri`, `scope=openid profile email`, `code_challenge`, `code_challenge_method=S256` and `state`. PKCE is **required**.
2. **`GET /api/auth/callback?code&state`**:
   - Reject if `state` ≠ the cookie value.
   - `POST ${issuer}/auth/token` with a **JSON** body: `grant_type=authorization_code`, `code`, `redirect_uri` (identical), `client_id`, `client_secret`, `code_verifier`.
   - It returns `access_token` (RS256 JWT, 7 d), `id_token` (RS256 JWT, 7 d: name, email, picture) and `refresh_token` (opaque, 30 d).
3. Verify the `id_token` with the JWKS (`jose`: `createRemoteJWKSet` + `jwtVerify`, check `iss` and `aud`). Upsert the local user by email. Issue the **app's own session** (the existing JWT/cookie mechanism), so the rest of the app is unchanged.
4. **Refresh:**
   - `POST /auth/token` with `grant_type=refresh_token`, `refresh_token`, `client_id`, `client_secret`.
   - Tokens **rotate**: store the new refresh token and never replay the old one.
5. **Logout:** `POST /auth/logout` to revoke the refresh token, then clear the app session.
6. **Revocation:** local JWKS verification can't see revoked tokens or deactivated users. For sensitive actions, call `/auth/userinfo`.
7. **Machine-to-machine:** `grant_type=client_credentials` as `application/x-www-form-urlencoded`. It returns no refresh or ID token; re-request when expired.
8. **Production origin:** production apps send `X-Potato-Origin: <registered app origin>` on server calls.

Tokens never go to `localStorage`. Keep provider tokens server-side; the browser only holds the
app's own httpOnly session cookie.

## Frontend

- A "Sign in with <company>" button that is a plain link to `/api/auth/login`. Use the UI
  library's Button with `href` (see the sunset-ui skill; its sign-in page template if one
  exists). No custom styling.
- After the callback, the server redirects to the app; the web app reads the session via the
  existing `me` endpoint.

## Testing (the provider can't be automated: real Google login)

- Unit and contract-test the routes with the provider **mocked**: stub `fetch` for `/auth/token`
  and serve a local JWKS signed with a test key.
- E2E (Playwright): add a test-only sign-in path (e.g. `POST /api/auth/test-login`, enabled only
  when `NODE_ENV=test`) that issues the same app session. Never ship it enabled.
- Test cases:
  - a bad `state` is rejected;
  - a missing verifier is rejected;
  - a wrong `aud` or `iss` is rejected;
  - an expired token is rejected;
  - a refresh rotates and the old token is refused;
  - logout clears the session.

## Done checklist

- [ ] No secret in code, tests or the web bundle (`grep -r SSO_CLIENT_SECRET apps/web` → nothing).
- [ ] `.env.example` lists the four vars; README says how to register a Non-Production app.
- [ ] Existing sign-in still works and its tests pass.
- [ ] The decision to add SSO and its scope is recorded in `factory/decisions.md`.
