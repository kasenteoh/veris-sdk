import type {
  IssueInput,
  IssueOutput,
  VerifyInput,
  VerifyOutput,
  VerifyFailureOutput,
  AttestInput,
  AttestOutput,
  RevokeOutput,
  BulkRevokeOutput,
  LookupOutput,
  TrustInput,
  AgentTrustOutput,
  OrgTrustOutput,
  OrgTrustLimitedOutput,
  RelationshipTrustOutput,
  AgentPublicKeyOutput,
} from './types.js';
import { hmacSha256 } from './crypto.js';
import type { VexisConfig } from './types.js';
import { VexisApiError } from './errors.js';

const DEFAULT_BASE_URL = 'http://localhost:8787';

const ERROR_HINTS: Record<string, string> = {
  INVALID_API_KEY: ' Verify your API key in the Vexis dashboard.',
  RATE_LIMITED: ' Wait and retry, or contact support for higher limits.',
  PASSPORT_NOT_FOUND: ' The passport may have expired or been revoked.',
};

function errorHint(code: string): string {
  return ERROR_HINTS[code] ?? '';
}

export class Vexis {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly signingSecret?: string;

  constructor(config: VexisConfig) {
    if (!config.apiKey) {
      throw new Error('apiKey is required');
    }
    this.apiKey = config.apiKey;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, '');
    this.signingSecret = config.signingSecret;
  }

  /**
   * Issue a new passport for an AI agent.
   */
  async issue(input: IssueInput): Promise<IssueOutput> {
    return this._request<IssueOutput>('POST', '/v1/passports', input);
  }

  /**
   * Verify a passport token.
   * Returns VerifyOutput (valid: true) or VerifyFailureOutput (valid: false).
   * Note: verify() does not require authentication.
   */
  async verify(input: VerifyInput): Promise<VerifyOutput | VerifyFailureOutput> {
    return this._request<VerifyOutput | VerifyFailureOutput>('POST', '/v1/verify', input, false);
  }

  /**
   * Attest an interaction or action taken by an agent.
   */
  async attest(input: AttestInput): Promise<AttestOutput> {
    return this._request<AttestOutput>('POST', '/v1/attest', input);
  }

  async revoke(passportId: string, reason?: string): Promise<RevokeOutput> {
    return this._request<RevokeOutput>(
      'DELETE',
      `/v1/passports/${encodeURIComponent(passportId)}`,
      reason !== undefined ? { reason } : undefined
    );
  }

  async bulkRevoke(agentType?: string, reason?: string): Promise<BulkRevokeOutput> {
    const body: Record<string, string> = {};
    if (agentType !== undefined) body.agentType = agentType;
    if (reason !== undefined) body.reason = reason;
    return this._request<BulkRevokeOutput>(
      'POST',
      '/v1/passports/revoke-all',
      Object.keys(body).length > 0 ? body : undefined
    );
  }

  async lookup(
    passportId: string,
    attestations?: { limit?: number; offset?: number; since?: number }
  ): Promise<LookupOutput> {
    const params = new URLSearchParams();
    if (attestations?.limit !== undefined) params.set('attestation_limit', String(attestations.limit));
    if (attestations?.offset !== undefined) params.set('attestation_offset', String(attestations.offset));
    if (attestations?.since !== undefined) params.set('attestation_since', String(attestations.since));
    const qs = params.toString();
    const path = `/v1/passports/${encodeURIComponent(passportId)}${qs ? `?${qs}` : ''}`;
    return this._request<LookupOutput>('GET', path);
  }

  /**
   * Resolve a did:vexis DID to a DID Document.
   */
  async resolve(did: string): Promise<Record<string, unknown>> {
    return this._request<Record<string, unknown>>('GET', `/v1/dids/${encodeURIComponent(did)}`, undefined, false);
  }

  /**
   * Issue a Verifiable Credential for an agent's trust status.
   */
  async issueCredential(input: { agentNodeId: string; claims?: string[]; ttl?: number }): Promise<Record<string, unknown>> {
    return this._request<Record<string, unknown>>('POST', '/v1/credentials/issue', input);
  }

  /**
   * Verify a Verifiable Credential.
   */
  async verifyCredential(credential: Record<string, unknown>): Promise<{ valid: boolean; issuer: string; subject: string; checks: Record<string, boolean> }> {
    return this._request('POST', '/v1/credentials/verify', { credential }, false);
  }

  /**
   * Register an agent's public key for client-side signing (BYOK).
   */
  async registerPublicKey(
    agentNodeId: string,
    publicKey: string,
    options?: { algorithmId?: string; label?: string }
  ): Promise<AgentPublicKeyOutput> {
    return this._request<AgentPublicKeyOutput>('POST', `/v1/agents/${encodeURIComponent(agentNodeId)}/public-keys`, {
      publicKey,
      ...(options?.algorithmId && { algorithmId: options.algorithmId }),
      ...(options?.label && { label: options.label }),
    });
  }

  /**
   * List active public keys for an agent.
   */
  async listPublicKeys(agentNodeId: string): Promise<AgentPublicKeyOutput[]> {
    const response = await this._request<{ keys: AgentPublicKeyOutput[] }>('GET', `/v1/agents/${encodeURIComponent(agentNodeId)}/public-keys`);
    return response.keys;
  }

  /**
   * Revoke an agent's public key.
   */
  async revokePublicKey(agentNodeId: string, keyId: string): Promise<void> {
    await this._request<{ message: string }>('DELETE', `/v1/agents/${encodeURIComponent(agentNodeId)}/public-keys/${encodeURIComponent(keyId)}`);
  }

  async trust(input: TrustInput): Promise<AgentTrustOutput | OrgTrustOutput | OrgTrustLimitedOutput | RelationshipTrustOutput> {
    const params = new URLSearchParams();
    if (input.orgId) params.set('org_id', input.orgId);
    if (input.agentName) params.set('agent_name', input.agentName);
    if (input.agentType) params.set('agent_type', input.agentType);
    if (input.targetOrgId) params.set('target_org_id', input.targetOrgId);

    const query = params.toString();
    const url = `/v1/trust${query ? `?${query}` : ''}`;
    return this._request('GET', url);
  }

  /**
   * Internal request handler.
   * @param auth - Whether to include the API key in the request. Defaults to true.
   */
  private async _request<T>(
    method: string,
    path: string,
    body?: unknown,
    auth: boolean = true
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (auth) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    const bodyStr = body && method !== 'GET' ? JSON.stringify(body) : '';

    if (auth && this.signingSecret) {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      // Strip query string from path for consistent signing
      const pathOnly = path.split('?')[0];
      const payload = `${bodyStr}.${timestamp}.${pathOnly}`;
      const signature = hmacSha256(payload, this.signingSecret);
      headers['X-Vexis-Signature'] = signature;
      headers['X-Vexis-Timestamp'] = timestamp;
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: bodyStr || undefined,
      });
    } catch {
      throw new VexisApiError(
        'NETWORK_ERROR',
        `Failed to connect to Vexis API at ${url}`,
        0
      );
    }

    const json = await response.json() as { success: boolean; data?: T; error?: { code: string; message: string; details?: unknown } };

    if (!json.success) {
      const error = json.error ?? { code: 'UNKNOWN_ERROR', message: 'Unknown error' };
      throw new VexisApiError(
        error.code,
        error.message + errorHint(error.code),
        response.status,
        error.details
      );
    }

    return json.data as T;
  }
}
