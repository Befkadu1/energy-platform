# ADR-0004: Built-in JWT authentication with an OIDC-ready identity model

| | |
|---|---|
| **Status** | Accepted (approved by the product owner, 2026-12-17) |
| **Date** | 2026-12-17 |
| **Resolves** | AD-12 (authentication) |
| **Related** | [ADR-0002](ADR-0002-access-levels-and-organisation-model.md) · [Access control](../access-control.md) · [Database design](../database-design.md) · [Architecture overview](../architecture-overview.md) |

## Context

AD-12 was open. The architecture overview recommended built-in email and password authentication, with an OIDC-ready design. The product owner approved that recommendation on 2026-12-17. **SSO is not required for the MVP.**

This ADR decides how users authenticate. It does **not** change the access model. Access levels (`SUPER_ADMIN`, `ADMIN`, `VIEWER`) and their rules are defined in [ADR-0002](ADR-0002-access-levels-and-organisation-model.md) and [access-control](../access-control.md).

## Decision

1. **Email and password** are the only login method in the MVP.
2. **Password hashing** uses **argon2id** (the `argon2` package).
3. **Access tokens** are short-lived **JWTs**. Their lifetime is set in M3 and recorded in configuration. The token carries only the subject and the session identifier. **It does not carry roles or facility access.** Access levels are looked up on every request. That makes a revocation or a permission change take effect immediately, and it keeps the access-control rules in one place (see access-control §5).
4. **Refresh tokens** are random opaque values. The server stores only a hash. They are delivered in an **httpOnly, Secure, SameSite** cookie and **rotated on every use**. Reuse of an already-rotated refresh token revokes the whole session.
5. **Frontend token handling:** the access token is kept in memory, not in `localStorage`. The refresh cookie is sent automatically by the browser.
6. **OIDC-ready identity model.** The identity tables separate the user from the way they authenticate. A table `iam.user_identity (user_id, provider, subject)` is created in M3, with only `provider = 'local'` used in the MVP. A later OIDC provider (for example Entra ID or Keycloak) adds rows, not a schema redesign.
7. **Security controls in M3:** login rate limiting and temporary lockout after repeated failures (values to be proposed in the issue), no user enumeration in login errors, and audit entries for sign-in and sign-out in `ops.activity_log`.

## Consequences

**Positive**

- No external identity provider is needed for the MVP. This matches the pilot scope and avoids a hosting dependency.
- Revocation is immediate, because access is not cached in the token.
- The OIDC path is preserved by design, without building it now.

**Negative / accepted risks**

- The application owns password storage, reset and lockout. That is a security responsibility. Mitigation: argon2id, rate limiting, the security review in M8.
- Per-request access lookup adds a database read to each request. This is acceptable at MVP volume.
- **Email delivery is deferred.** For the pilot, invitations and password resets are one-time links, described below.

## Invitations and password resets (pilot)

Decision D-04 (approved 2026-12-17): for the pilot, invitations and password resets use **manually generated, one-time links**. The system sends no email. The administrator shares the link through an agreed channel. An email provider can be added later without changing these rules.

1. **Generation.** The server creates a random token of at least 256 bits from a cryptographically secure generator. The database stores only a SHA-256 hash of the token.
2. **Expiry.** Invitations expire after 7 days. Password-reset links expire after 1 hour. Both values are configuration (proposed, to confirm in M3-13).
3. **Single use.** Redeeming a token is one atomic update that checks the token is unused and unexpired and marks it used. A second attempt is refused.
4. **Replacement.** Creating a new link for a person invalidates their earlier unused links.
5. **Transport.** The token travels in the URL fragment, which the browser does not send to the server, so it stays out of server logs. The page reads the fragment and sends the token in the request body.
6. **Scope.** An invitation cannot grant more than the creator's own level and facility scope (ADR-0002). A password reset ends all of the user's existing sessions.
7. **Who creates links (proposed).** An ADMIN can create invitations and resets for users at facilities where they are ADMIN. A SUPER_ADMIN can do so for any user.
8. **Audit and limits.** Creation and redemption are written to `ops.activity_log` with identifiers only, never the token. Redemption attempts are rate limited.

## Alternatives considered

| Option | Why not now |
|---|---|
| External OIDC provider from day one (Entra ID, Keycloak) | Not required for the MVP. Adds a hosting and configuration dependency for the pilot. |
| Session cookies with a server-side session store | Workable, and simpler for a single web app. Not chosen because the API must also serve other clients (for example the factory TV display) with the same token model. |
| Roles embedded in the JWT | Permission changes would not apply until the token expires. Rejected, see rule 3. |
