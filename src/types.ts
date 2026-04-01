// === Capabilities ===

export interface Capability {
  name: string;       // "namespace:action" format
  scope: string;      // granularity
  grantedBy?: string;
  constraints?: {
    maxPerHour?: number;
    allowedHours?: string; // "HH:MM-HH:MM"
  };
}

// === Trust ===

export interface TrustFactors {
  successRate: number;       // 0-1
  maturity: number;          // 0-1
  recentFailureRate: number; // 0-1
}

export interface RiskSignal {
  type: 'scope_escalation';
  severity: 'low' | 'medium' | 'high';
  detail: string;
}

export interface TrustEdgeWeights {
  totalInteractions: number;
  successCount: number;
  failureCount: number;
  deniedCount: number;
  anomalyCount: number;
  avgDurationMs: number;
  selfReportedCount: number;
  thirdPartyReportedCount: number;
  lastSeen: number; // unix seconds
}

// === Issue ===

export interface IssueInput {
  agentName: string;
  agentType: string;
  capabilities: Capability[];
  ttl?: number;          // seconds, default 3600
  boundTo?: string;      // audience binding
  metadata?: Record<string, string>;
}

export interface IssueOutput {
  id: string;
  token: string;
  agentName: string;
  agentType: string;
  orgId: string;
  capabilities: Capability[];
  issuedAt: number;      // unix seconds
  expiresAt: number;     // unix seconds
  boundTo?: string;
  metadata: Record<string, string>;
}

// === Verify ===

export interface VerifyInput {
  token: string;
  requiredCapabilities?: string[];
  boundTo?: string;
}

export interface VerifyOutput {
  valid: true;
  passportId: string;
  agentName: string;
  agentType: string;
  orgId: string;
  orgVerified: boolean;     // always false in MVP
  capabilities: Capability[];
  trustScore: number;       // 0-100
  trustFactors: TrustFactors;
  verificationId: string;
  warnings: string[];
  timestamp: number;        // unix seconds
}

export interface VerifyFailureOutput {
  valid: false;
  reason: 'expired' | 'revoked' | 'invalid_signature' | 'capability_mismatch' | 'audience_mismatch' | 'malformed_token';
  detail: string;
  verificationId: string;
  timestamp: number;
}

// === Attest ===

export interface AttestInput {
  passportId: string;
  action: string;
  targetSystem: string;
  targetOrg?: string;
  outcome: 'success' | 'failure' | 'partial' | 'denied';
  durationMs?: number;
}

export interface AttestOutput {
  attestationId: string;
  riskSignals: RiskSignal[];
  trustScoreImpact: number;
  timestamp: number;
}

// === Revoke ===

export interface RevokeInput {
  passportId: string;
  reason?: string;
}

export interface BulkRevokeInput {
  agentType?: string;
  reason?: string;
}

export interface RevokeOutput {
  passportId: string;
  revokedAt: number;
}

export interface BulkRevokeOutput {
  revokedCount: number;
  passportIds: string[];
}

// === Lookup ===

export interface LookupInput {
  passportId: string;
  attestations?: {
    limit?: number;
    offset?: number;
    since?: number;
  };
}

// === Lookup Output ===

export type PassportStatus = 'active' | 'expired' | 'revoked';

export interface LookupPassport {
  id: string;
  orgId: string;
  agentName: string;
  agentType: string;
  capabilities: Capability[];
  issuedAt: number;
  expiresAt: number;
  revokedAt: number | null;
  revokeReason: string | null;
  status: PassportStatus;
  boundTo: string | null;
  metadata: Record<string, string>;
}

export interface LookupAttestation {
  id: string;
  action: string;
  targetSystem: string;
  targetOrg: string | null;
  outcome: string;
  durationMs: number | null;
  riskSignals: RiskSignal[];
  attestedAt: number;
}

export interface LookupVerificationHistory {
  totalVerifications: number;
  successCount: number;
  failureCount: number;
  lastVerifiedAt: number | null;
  failureBreakdown: Record<string, number>;
}

export interface LookupOutput {
  passport: LookupPassport;
  trustScore: number;
  trustFactors: TrustFactors;
  attestations: {
    items: LookupAttestation[];
    total: number;
    limit: number;
    offset: number;
  };
  verificationHistory: LookupVerificationHistory;
}

// ── VS3b: trust() types ──

export interface TrustInput {
  orgId?: string;
  agentName?: string;
  agentType?: string;
  targetOrgId?: string;
}

export interface AgentTrustOutput {
  mode: 'agent';
  trustScore: number;
  trustFactors: TrustFactors;
  stats: {
    totalPassportsIssued: number;
    totalInteractions: number;
    uniqueTargetSystems: number;
    totalAnomalies: number;
    avgResponseMs: number;
    activePassports: number;
    firstSeen: number;
    lastSeen: number;
  };
  recentAnomalies: RiskSignal[];
}

export interface OrgTrustOutput {
  mode: 'org';
  trustScore: number;
  orgVerified: boolean;
  verifiedDomain: string | null;
  stats: {
    totalAgents: number;
    totalPassportsIssued: number;
    totalInteractions: number;
    avgAgentTrustScore: number;
    lowestAgentTrustScore: number;
    revocationRate: number;
    firstSeen: number;
    activePassports: number;
  };
}

export interface OrgTrustLimitedOutput {
  mode: 'org';
  trustScore: number;
  orgVerified: boolean;
  verifiedDomain: string | null;
  stats: {
    totalAgents: number;
    totalInteractions: number;
  };
}

export interface RelationshipTrustOutput {
  mode: 'relationship';
  trustScore: number;
  stats: {
    totalCrossOrgVerifications: number;
    successRate: number;
    uniqueAgents: number;
    uniqueTargetSystems: number;
    firstInteraction: number;
    lastInteraction: number;
    avgResponseMs: number;
  };
}

// ── VS3b: org creation types ──

export interface CreateOrgInput {
  name: string;
  slug: string;
}

export interface CreateOrgOutput {
  id: string;
  name: string;
  slug: string;
  domainVerified: boolean;
  createdAt: number;
}

// ── VS3b: API key management types ──

export interface CreateKeyInput {
  name?: string;
}

export interface CreateKeyOutput {
  id: string;
  key: string;
  keyPrefix: string;
  name: string;
  createdAt: number;
}

export interface ListKeyItem {
  id: string;
  keyPrefix: string;
  name: string;
  lastUsedAt: number | null;
  totalRequests: number;
  createdAt: number;
  revokedAt: number | null;
}

export interface ListKeysOutput {
  items: ListKeyItem[];
}

export interface RevokeKeyOutput {
  id: string;
  revokedAt: number;
}






// === SDK Config ===

export interface VexisConfig {
  apiKey: string;
  baseUrl?: string;
}
