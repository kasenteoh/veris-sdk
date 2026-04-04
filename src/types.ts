// === RBAC ===

// Inlined from constants.ts for standalone SDK build
export type OrgRole = 'owner' | 'admin' | 'developer' | 'viewer';
export type MemberStatus = 'active' | 'invited' | 'removed';

// Permission actions that can be checked against roles
export type Permission =
  | 'org.delete'
  | 'billing.manage'
  | 'members.manage'
  | 'keys.manage'
  | 'webhooks.manage'
  | 'settings.manage'
  | 'sdk.use'       // issue/verify/attest/revoke
  | 'dashboard.view';

// Role → permissions map
export const ROLE_PERMISSIONS: Record<OrgRole, readonly Permission[]> = {
  owner:     ['org.delete', 'billing.manage', 'members.manage', 'keys.manage', 'webhooks.manage', 'settings.manage', 'sdk.use', 'dashboard.view'],
  admin:     ['members.manage', 'keys.manage', 'webhooks.manage', 'settings.manage', 'sdk.use', 'dashboard.view'],
  developer: ['sdk.use', 'dashboard.view'],
  viewer:    ['dashboard.view'],
} as const;

// === Member Types ===

export interface OrgMember {
  id: string;
  orgId: string;
  userId: string;
  email: string;
  role: OrgRole;
  status: MemberStatus;
  invitedBy: string | null;
  invitedAt: number;
  acceptedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface InviteMemberInput {
  email: string;
  role: OrgRole;
}

export interface UpdateMemberRoleInput {
  role: OrgRole;
}

// === Auth / User Profiles ===

export interface UserProfile {
  id: string;
  supabaseUserId: string;
  username: string;
  email: string;
  createdAt: number; // unix seconds
  updatedAt: number; // unix seconds
}

export interface SignupInput {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface SigninInput {
  identifier: string; // email or username
  password: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // unix seconds
}

export interface AuthResponse {
  tokens: AuthTokens;
  user: {
    id: string;
    email: string;
    username: string;
  };
}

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
  type: 'scope_escalation' | 'velocity_spike' | 'unusual_timing' | 'first_contact' | 'baseline_anomaly';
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
  parentPassportId?: string;
  agentSignature?: string;
  agentPublicKeyId?: string;
}

export interface IssueOutput {
  id: string;
  token: string;
  agentName: string;
  agentType: string;
  orgId: string;
  did?: string;          // W3C DID (did:vexis:<agent-node-id>)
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
  subjectDid?: string;      // W3C DID of the agent
  capabilities: Capability[];
  trustScore: number;       // 0-100
  trustFactors: TrustFactors;
  verificationId: string;
  warnings: string[];
  timestamp: number;        // unix seconds
  delegationChain?: Array<{ passportId: string; agentName: string; capabilities: string[] }>;
  agentSignatureValid?: boolean;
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
  did?: string;             // W3C DID (did:vexis:<agent-node-id>)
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

export interface CrossOrgSignal {
  sourceOrgId: string;
  signalType: string;
  severity: 'low' | 'medium' | 'high';
  detail: string;
}

export interface RelationshipTrustOutput {
  mode: 'relationship';
  trustScore: number;
  crossOrgSignals: CrossOrgSignal[];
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
  scope?: 'read' | 'full';
}

export interface CreateKeyOutput {
  id: string;
  key: string;
  keyPrefix: string;
  name: string;
  scope: string;
  signingSecret: string;
  createdAt: number;
}

export interface ListKeyItem {
  id: string;
  keyPrefix: string;
  name: string;
  mode: string;
  scope: string;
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





// === Agent Public Keys (BYOK) ===

export interface AgentPublicKeyOutput {
  id: string;
  orgId: string;
  agentNodeId: string;
  publicKey: string;
  algorithmId: string;
  label: string | null;
  revokedAt: number | null;
  createdAt: number;
}


// === SDK Config ===

export interface VexisConfig {
  apiKey: string;
  baseUrl?: string;
  signingSecret?: string;
}
