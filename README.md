# veris-sdk

TypeScript SDK for Veris -- cryptographic identity and trust infrastructure for AI agents.

## Installation

```bash
npm install veris-sdk
```

## Usage

```typescript
import { Veris } from 'veris-sdk';

const veris = new Veris({
  apiKey: 'vr_live_...',
  baseUrl: 'https://your-api.workers.dev', // optional, defaults to localhost:8787
});
```

## Functions

### issue() -- Mint a new passport

```typescript
const passport = await veris.issue({
  agentName: 'data-fetcher',
  agentType: 'retrieval',
  capabilities: [
    { name: 'documents:read', scope: '*' },
    { name: 'api:call', scope: 'external' },
  ],
  ttl: 3600, // optional, default 1hr, max 24hr
});
// passport.id, passport.token, passport.expiresAt
```

### verify() -- Check a passport token (no auth required)

```typescript
const result = await veris.verify({
  token: passport.token,
  requiredCapabilities: ['documents:read'], // optional
});
if (result.valid) {
  console.log(result.trustScore); // 0-100
}
```

### attest() -- Record an interaction outcome

```typescript
const attestation = await veris.attest({
  passportId: passport.id,
  action: 'documents:read',
  targetSystem: 'internal-docs',
  outcome: 'success', // success | failure | partial | denied
});
// attestation.trustScoreImpact
```

### revoke() -- Revoke a passport

```typescript
await veris.revoke(passport.id, 'compromised');
// or bulk revoke
await veris.bulkRevoke('retrieval', 'key rotation');
```

### lookup() -- Get passport details with history

```typescript
const details = await veris.lookup(passport.id, {
  limit: 10, // attestation pagination
});
// details.passport, details.attestations, details.verificationHistory
```

### trust() -- Query trust scores

```typescript
// Agent trust
const agent = await veris.trust({
  orgId: 'org_...',
  agentName: 'data-fetcher',
  agentType: 'retrieval',
});

// Org trust
const org = await veris.trust({ orgId: 'org_...' });
```

## Error Handling

```typescript
import { Veris, VerisApiError } from 'veris-sdk';

try {
  await veris.issue({ ... });
} catch (err) {
  if (err instanceof VerisApiError) {
    console.log(err.code);    // 'INVALID_INPUT', 'RATE_LIMITED', etc.
    console.log(err.message);  // Human-readable message
    console.log(err.status);   // HTTP status code
  }
}
```

## Configuration

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `apiKey` | `string` | required | Your API key from the Veris dashboard |
| `baseUrl` | `string` | `http://localhost:8787` | API base URL |
