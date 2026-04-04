import { describe, it, expect, vi, afterEach } from 'vitest';
import { Vexis } from './client.js';
import { VexisApiError } from './errors.js';

// Mock globalThis.fetch for SDK tests
const originalFetch = globalThis.fetch;

function mockFetch(response: { status: number; json: unknown }) {
  globalThis.fetch = vi.fn().mockResolvedValue({
    status: response.status,
    json: async () => response.json,
  } as Response);
}

function mockFetchReject(error: Error) {
  globalThis.fetch = vi.fn().mockRejectedValue(error);
}

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('Vexis SDK', () => {
  describe('constructor', () => {
    it('throws if apiKey is empty string', () => {
      expect(() => new Vexis({ apiKey: '' })).toThrow('apiKey is required');
    });

    it('creates instance with valid config', () => {
      const client = new Vexis({ apiKey: 'vr_live_test123' });
      expect(client).toBeInstanceOf(Vexis);
    });
  });

  describe('issue()', () => {
    it('sends correct POST request with auth header', async () => {
      mockFetch({
        status: 201,
        json: {
          success: true,
          data: {
            id: 'test-id',
            token: 'test-token',
            agentName: 'test-agent',
            agentType: 'scheduler',
            orgId: 'org_123',
            capabilities: [{ name: 'docs:read', scope: 'all' }],
            issuedAt: 1711468800,
            expiresAt: 1711472400,
            metadata: {},
          },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_testkey', baseUrl: 'https://api.example.com' });
      const result = await client.issue({
        agentName: 'test-agent',
        agentType: 'scheduler',
        capabilities: [{ name: 'docs:read', scope: 'all' }],
      });

      expect(result.id).toBe('test-id');
      expect(result.token).toBe('test-token');
      expect(result.agentName).toBe('test-agent');
      expect(result.agentType).toBe('scheduler');
      expect(result.capabilities).toEqual([{ name: 'docs:read', scope: 'all' }]);
      expect(result.issuedAt).toBe(1711468800);
      expect(result.expiresAt).toBe(1711472400);

      // Verify fetch was called correctly
      const fetchCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(fetchCall[0]).toBe('https://api.example.com/v1/passports');
      expect(fetchCall[1].method).toBe('POST');
      expect(fetchCall[1].headers['Authorization']).toBe('Bearer vr_live_testkey');
      expect(fetchCall[1].headers['Content-Type']).toBe('application/json');
    });

    it('sends correct body payload', async () => {
      mockFetch({
        status: 201,
        json: {
          success: true,
          data: {
            id: 'id',
            token: 'tok',
            agentName: 'agent',
            agentType: 'type',
            orgId: 'org',
            capabilities: [{ name: 'docs:read', scope: 'all' }],
            issuedAt: 0,
            expiresAt: 0,
            metadata: {},
          },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_testkey', baseUrl: 'https://api.example.com' });
      await client.issue({
        agentName: 'my-agent',
        agentType: 'scheduler',
        capabilities: [{ name: 'docs:read', scope: 'all' }],
        ttl: 7200,
        metadata: { env: 'prod' },
      });

      const fetchCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      const body = JSON.parse(fetchCall[1].body);
      expect(body.agentName).toBe('my-agent');
      expect(body.agentType).toBe('scheduler');
      expect(body.capabilities).toEqual([{ name: 'docs:read', scope: 'all' }]);
      expect(body.ttl).toBe(7200);
      expect(body.metadata).toEqual({ env: 'prod' });
    });

    it('throws VexisApiError on 401 response', async () => {
      mockFetch({
        status: 401,
        json: {
          success: false,
          error: { code: 'INVALID_API_KEY', message: 'Invalid API key' },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_badkey' });

      try {
        await client.issue({
          agentName: 'agent',
          agentType: 'type',
          capabilities: [{ name: 'docs:read', scope: 'all' }],
        });
        expect.fail('Should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(VexisApiError);
        const apiErr = err as VexisApiError;
        expect(apiErr.code).toBe('INVALID_API_KEY');
        expect(apiErr.message).toBe('Invalid API key Verify your API key in the Vexis dashboard.');
        expect(apiErr.httpStatus).toBe(401);
      }
    });

    it('throws VexisApiError on 400 validation error', async () => {
      mockFetch({
        status: 400,
        json: {
          success: false,
          error: {
            code: 'INVALID_INPUT',
            message: 'Validation failed',
            details: { fieldErrors: { agentName: ['Required'] } },
          },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_key' });

      try {
        await client.issue({
          agentName: '',
          agentType: 'type',
          capabilities: [{ name: 'docs:read', scope: 'all' }],
        });
        expect.fail('Should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(VexisApiError);
        const apiErr = err as VexisApiError;
        expect(apiErr.code).toBe('INVALID_INPUT');
        expect(apiErr.httpStatus).toBe(400);
        expect(apiErr.details).toBeDefined();
      }
    });

    it('throws VexisApiError with NETWORK_ERROR on fetch failure', async () => {
      mockFetchReject(new TypeError('fetch failed'));

      const client = new Vexis({ apiKey: 'vr_live_key', baseUrl: 'https://down.example.com' });

      try {
        await client.issue({
          agentName: 'agent',
          agentType: 'type',
          capabilities: [{ name: 'docs:read', scope: 'all' }],
        });
        expect.fail('Should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(VexisApiError);
        const apiErr = err as VexisApiError;
        expect(apiErr.code).toBe('NETWORK_ERROR');
        expect(apiErr.httpStatus).toBe(0);
      }
    });
  });

  describe('verify()', () => {
    it('sends POST without auth header', async () => {
      mockFetch({
        status: 200,
        json: {
          success: true,
          data: {
            valid: true,
            passportId: 'test-id',
            agentName: 'test-agent',
            agentType: 'scheduler',
            orgId: 'org_123',
            orgVerified: false,
            capabilities: [],
            trustScore: 50,
            trustFactors: { successRate: 0.5, maturity: 0, recentFailureRate: 0 },
            verificationId: 'ver_123',
            warnings: [],
            timestamp: 1711468800,
          },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_testkey' });
      const result = await client.verify({ token: 'some-jwt-token' });

      expect(result.valid).toBe(true);
      if (result.valid) {
        expect(result.trustScore).toBe(50);
        expect(result.passportId).toBe('test-id');
        expect(result.agentName).toBe('test-agent');
        expect(result.warnings).toEqual([]);
      }

      // Verify no Authorization header (verify is unauthenticated)
      const fetchCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(fetchCall[1].headers['Authorization']).toBeUndefined();
      expect(fetchCall[1].headers['Content-Type']).toBe('application/json');
    });

    it('handles verify failure response (expired)', async () => {
      mockFetch({
        status: 200,
        json: {
          success: true,
          data: {
            valid: false,
            reason: 'expired',
            detail: 'Passport expired at 2024-03-26T16:00:00.000Z. Issue a new passport with a longer TTL.',
            verificationId: 'ver_456',
            timestamp: 1711468800,
          },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_testkey' });
      const result = await client.verify({ token: 'expired-jwt' });

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.reason).toBe('expired');
        expect(result.detail).toBe('Passport expired at 2024-03-26T16:00:00.000Z. Issue a new passport with a longer TTL.');
        expect(result.verificationId).toBe('ver_456');
      }
    });

    it('handles verify failure response (revoked)', async () => {
      mockFetch({
        status: 200,
        json: {
          success: true,
          data: {
            valid: false,
            reason: 'revoked',
            detail: 'Passport has been revoked',
            verificationId: 'ver_789',
            timestamp: 1711468800,
          },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_testkey' });
      const result = await client.verify({ token: 'revoked-jwt' });

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.reason).toBe('revoked');
      }
    });

    it('sends requiredCapabilities and boundTo in body', async () => {
      mockFetch({
        status: 200,
        json: {
          success: true,
          data: {
            valid: false,
            reason: 'malformed_token',
            detail: 'Bad token',
            verificationId: 'v1',
            timestamp: 0,
          },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_test' });
      await client.verify({
        token: 'some-jwt',
        requiredCapabilities: ['docs:read', 'docs:write'],
        boundTo: 'service-x',
      });

      const fetchCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      const body = JSON.parse(fetchCall[1].body);
      expect(body.token).toBe('some-jwt');
      expect(body.requiredCapabilities).toEqual(['docs:read', 'docs:write']);
      expect(body.boundTo).toBe('service-x');
    });
  });

  describe('attest()', () => {
    it('sends correct POST request with auth header', async () => {
      mockFetch({
        status: 201,
        json: {
          success: true,
          data: {
            attestationId: 'att_test-id',
            riskSignals: [],
            trustScoreImpact: 0.05,
            timestamp: 1711469100,
          },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_testkey', baseUrl: 'https://api.example.com' });
      const result = await client.attest({
        passportId: 'test-passport-id',
        action: 'docs:read',
        targetSystem: 'epic-fhir-api',
        outcome: 'success',
      });

      expect(result.attestationId).toBe('att_test-id');
      expect(result.riskSignals).toEqual([]);
      expect(result.trustScoreImpact).toBe(0.05);
      expect(result.timestamp).toBe(1711469100);

      const fetchCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(fetchCall[0]).toBe('https://api.example.com/v1/attest');
      expect(fetchCall[1].method).toBe('POST');
      expect(fetchCall[1].headers['Authorization']).toBe('Bearer vr_live_testkey');
      expect(fetchCall[1].headers['Content-Type']).toBe('application/json');
    });

    it('sends correct body payload including optional fields', async () => {
      mockFetch({
        status: 201,
        json: {
          success: true,
          data: {
            attestationId: 'att_test-id',
            riskSignals: [],
            trustScoreImpact: 0,
            timestamp: 1711469100,
          },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_testkey' });
      await client.attest({
        passportId: 'passport-123',
        action: 'appointment.reschedule',
        targetSystem: 'epic-fhir-api',
        targetOrg: 'org_epic_hospital',
        outcome: 'success',
        durationMs: 1240,
      });

      const fetchCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      const body = JSON.parse(fetchCall[1].body);
      expect(body.passportId).toBe('passport-123');
      expect(body.action).toBe('appointment.reschedule');
      expect(body.targetSystem).toBe('epic-fhir-api');
      expect(body.targetOrg).toBe('org_epic_hospital');
      expect(body.outcome).toBe('success');
      expect(body.durationMs).toBe(1240);
    });

    it('returns risk signals for scope escalation', async () => {
      mockFetch({
        status: 201,
        json: {
          success: true,
          data: {
            attestationId: 'att_test-id',
            riskSignals: [
              {
                type: 'scope_escalation',
                severity: 'high',
                detail: "Action 'billing:charge' not found in passport capabilities",
              },
            ],
            trustScoreImpact: -2.3,
            timestamp: 1711469100,
          },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_testkey' });
      const result = await client.attest({
        passportId: 'passport-123',
        action: 'billing:charge',
        targetSystem: 'billing-api',
        outcome: 'success',
      });

      expect(result.riskSignals).toHaveLength(1);
      expect(result.riskSignals[0].type).toBe('scope_escalation');
      expect(result.trustScoreImpact).toBe(-2.3);
    });

    it('throws VexisApiError on 404 (passport not found)', async () => {
      mockFetch({
        status: 404,
        json: {
          success: false,
          error: { code: 'PASSPORT_NOT_FOUND', message: 'Passport not found' },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_testkey' });
      await expect(
        client.attest({
          passportId: 'nonexistent',
          action: 'docs:read',
          targetSystem: 'api',
          outcome: 'success',
        })
      ).rejects.toThrow(VexisApiError);
    });
  });

  describe('base URL handling', () => {
    it('defaults to http://localhost:8787', async () => {
      mockFetch({
        status: 200,
        json: {
          success: true,
          data: {
            valid: false,
            reason: 'malformed_token',
            detail: 'Bad',
            verificationId: 'v1',
            timestamp: 0,
          },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_test' });
      await client.verify({ token: 'x' });

      const fetchCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(fetchCall[0]).toBe('http://localhost:8787/v1/verify');
    });

    it('strips trailing slash from base URL', async () => {
      mockFetch({
        status: 200,
        json: {
          success: true,
          data: {
            valid: false,
            reason: 'malformed_token',
            detail: 'Bad',
            verificationId: 'v1',
            timestamp: 0,
          },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_test', baseUrl: 'https://api.example.com/' });
      await client.verify({ token: 'x' });

      const fetchCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(fetchCall[0]).toBe('https://api.example.com/v1/verify');
    });

    it('uses custom base URL for issue()', async () => {
      mockFetch({
        status: 201,
        json: {
          success: true,
          data: {
            id: 'id',
            token: 'tok',
            agentName: 'a',
            agentType: 't',
            orgId: 'o',
            capabilities: [],
            issuedAt: 0,
            expiresAt: 0,
            metadata: {},
          },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_test', baseUrl: 'https://custom.api.io' });
      await client.issue({
        agentName: 'a',
        agentType: 't',
        capabilities: [{ name: 'docs:read', scope: 'all' }],
      });

      const fetchCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(fetchCall[0]).toBe('https://custom.api.io/v1/passports');
    });
  });

  describe('registerPublicKey()', () => {
    it('sends correct POST request', async () => {
      mockFetch({
        status: 201,
        json: {
          success: true,
          data: {
            id: 'apk_test123',
            orgId: 'org_123',
            agentNodeId: 'tn_agent1',
            publicKey: 'AAAA',
            algorithmId: 'ed25519',
            label: null,
            revokedAt: null,
            createdAt: 1700000000,
          },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_testkey', baseUrl: 'https://api.example.com' });
      const result = await client.registerPublicKey('tn_agent1', 'AAAA', { label: 'my-key' });

      expect(result.id).toBe('apk_test123');
      expect(result.algorithmId).toBe('ed25519');

      const fetchCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(fetchCall[0]).toBe('https://api.example.com/v1/agents/tn_agent1/public-keys');
      expect(fetchCall[1].method).toBe('POST');
      expect(fetchCall[1].headers['Authorization']).toBe('Bearer vr_live_testkey');

      const body = JSON.parse(fetchCall[1].body);
      expect(body.publicKey).toBe('AAAA');
      expect(body.label).toBe('my-key');
    });
  });

  describe('listPublicKeys()', () => {
    it('sends correct GET request and returns keys array', async () => {
      mockFetch({
        status: 200,
        json: {
          success: true,
          data: {
            keys: [{
              id: 'apk_test123',
              orgId: 'org_123',
              agentNodeId: 'tn_agent1',
              publicKey: 'AAAA',
              algorithmId: 'ed25519',
              label: null,
              revokedAt: null,
              createdAt: 1700000000,
            }],
          },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_testkey', baseUrl: 'https://api.example.com' });
      const result = await client.listPublicKeys('tn_agent1');

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('apk_test123');

      const fetchCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(fetchCall[0]).toBe('https://api.example.com/v1/agents/tn_agent1/public-keys');
      expect(fetchCall[1].method).toBe('GET');
    });
  });

  describe('revokePublicKey()', () => {
    it('sends correct DELETE request', async () => {
      mockFetch({
        status: 200,
        json: {
          success: true,
          data: { message: 'Agent public key revoked' },
        },
      });

      const client = new Vexis({ apiKey: 'vr_live_testkey', baseUrl: 'https://api.example.com' });
      await client.revokePublicKey('tn_agent1', 'apk_test123');

      const fetchCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(fetchCall[0]).toBe('https://api.example.com/v1/agents/tn_agent1/public-keys/apk_test123');
      expect(fetchCall[1].method).toBe('DELETE');
      expect(fetchCall[1].headers['Authorization']).toBe('Bearer vr_live_testkey');
    });
  });

  describe('error handling edge cases', () => {
    it('handles unknown error format gracefully', async () => {
      mockFetch({
        status: 500,
        json: { success: false },
      });

      const client = new Vexis({ apiKey: 'vr_live_key' });

      try {
        await client.issue({
          agentName: 'agent',
          agentType: 'type',
          capabilities: [{ name: 'docs:read', scope: 'all' }],
        });
        expect.fail('Should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(VexisApiError);
        const apiErr = err as VexisApiError;
        expect(apiErr.code).toBe('UNKNOWN_ERROR');
        expect(apiErr.httpStatus).toBe(500);
      }
    });
  });
});
