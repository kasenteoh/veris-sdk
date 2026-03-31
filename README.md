# veris-sdk

TypeScript SDK for [Veris](https://github.com/kasenteoh/veris-sdk) — cryptographic identity and trust infrastructure for AI agents.

> **Note:** This SDK is in early development (v0.0.1). APIs may change before v1.0.

## What is Veris?

Veris provides cryptographic passports for AI agents. Agents get signed credentials (passports), receiving systems verify them, and every interaction feeds a trust graph that scores agent reputation over time.

The SDK gives you 6 functions: `issue`, `verify`, `attest`, `revoke`, `lookup`, and `trust`.

## Prerequisites

- Node.js 18+
- TypeScript 5+ (recommended)

## Installation

```bash
npm install veris-sdk
```

## Quick Start

```typescript
import { Veris } from 'veris-sdk';

const veris = new Veris({
  apiKey: 'vr_live_...',       // from the Veris dashboard
  baseUrl: 'https://your-api.workers.dev', // your Veris API deployment
});

// Issue a passport for an AI agent
const passport = await veris.issue({
  agentName: 'data-fetcher',
  agentType: 'retrieval',
  capabilities: [
    { name: 'documents:read', scope: '*' },
  ],
});

// Verify the passport (no auth required)
const result = await veris.verify({ token: passport.token });
if (result.valid) {
  console.log(`Trust score: ${result.trustScore}`);
}
```

## Functions

### issue() — Mint a new passport

```typescript
const passport = await veris.issue({
  agentName: 'data-fetcher',
  agentType: 'retrieval',
  capabilities: [
    { name: 'documents:read', scope: '*' },
    { name: 'api:call', scope: 'external' },
  ],
  ttl: 3600,                    // optional, default 1hr, max 24hr
  boundTo: 'service-x',         // optional, audience binding
  metadata: { env: 'prod' },    // optional, key-value pairs
});
// passport.id, passport.token, passport.expiresAt
```

### verify() — Check a passport token

Does not require authentication — any system can verify a passport.

```typescript
const result = await veris.verify({
  token: passport.token,
  requiredCapabilities: ['documents:read'], // optional
  boundTo: 'service-x',                     // optional
});

if (result.valid) {
  console.log(result.trustScore);    // 0-100
  console.log(result.trustFactors);  // { successRate, maturity, recentFailureRate }
  console.log(result.capabilities);  // granted capabilities
} else {
  console.log(result.reason);        // 'expired' | 'revoked' | 'invalid_signature' | ...
  console.log(result.detail);        // human-readable explanation
}
```

### attest() — Record an interaction outcome

```typescript
const attestation = await veris.attest({
  passportId: passport.id,
  action: 'documents:read',
  targetSystem: 'internal-docs',
  outcome: 'success',             // success | failure | partial | denied
  durationMs: 1240,               // optional
});
// attestation.trustScoreImpact, attestation.riskSignals
```

### revoke() — Revoke a passport

```typescript
await veris.revoke(passport.id, 'compromised');

// Or bulk revoke by agent type
await veris.bulkRevoke('retrieval', 'key rotation');
```

### lookup() — Get passport details with history

```typescript
const details = await veris.lookup(passport.id, {
  limit: 10,   // attestation pagination
  offset: 0,
  since: 1711468800, // unix timestamp
});
// details.passport, details.trustScore, details.attestations, details.verificationHistory
```

### trust() — Query trust scores

```typescript
// Agent trust
const agent = await veris.trust({
  orgId: 'org_...',
  agentName: 'data-fetcher',
  agentType: 'retrieval',
});
// agent.trustScore, agent.trustFactors, agent.stats

// Org trust
const org = await veris.trust({ orgId: 'org_...' });

// Cross-org relationship trust
const rel = await veris.trust({
  orgId: 'org_...',
  targetOrgId: 'org_other',
});
```

## Error Handling

```typescript
import { Veris, VerisApiError } from 'veris-sdk';

try {
  await veris.issue({ ... });
} catch (err) {
  if (err instanceof VerisApiError) {
    console.log(err.code);       // 'INVALID_INPUT', 'RATE_LIMITED', 'INVALID_API_KEY', etc.
    console.log(err.message);    // human-readable message with hints
    console.log(err.httpStatus); // HTTP status code
    console.log(err.details);    // optional validation details
  }
}
```

## Configuration

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `apiKey` | `string` | required | Your API key from the Veris dashboard |
| `baseUrl` | `string` | `http://localhost:8787` | API base URL. Set this to your deployed Veris API URL in production. |

## Issues

Found a bug? [Open an issue](https://github.com/kasenteoh/veris-sdk/issues).

## License

MIT
