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
} from './types.js';
import type { VerisConfig } from './types.js';
import { VerisApiError } from './errors.js';

const DEFAULT_BASE_URL = 'http://localhost:8787';

const ERROR_HINTS: Record<string, string> = {
  INVALID_API_KEY: ' Verify your API key in the Veris dashboard.',
  RATE_LIMITED: ' Wait and retry, or contact support for higher limits.',
  PASSPORT_NOT_FOUND: ' The passport may have expired or been revoked.',
};

function errorHint(code: string): string {
  return ERROR_HINTS[code] ?? '';
}

export class Veris {
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(config: VerisConfig) {
    if (!config.apiKey) {
      throw new Error('apiKey is required');
    }
    this.apiKey = config.apiKey;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, '');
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

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: body && method !== 'GET' ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new VerisApiError(
        'NETWORK_ERROR',
        `Failed to connect to Veris API at ${url}`,
        0
      );
    }

    const json = await response.json() as { success: boolean; data?: T; error?: { code: string; message: string; details?: unknown } };

    if (!json.success) {
      const error = json.error ?? { code: 'UNKNOWN_ERROR', message: 'Unknown error' };
      throw new VerisApiError(
        error.code,
        error.message + errorHint(error.code),
        response.status,
        error.details
      );
    }

    return json.data as T;
  }
}
