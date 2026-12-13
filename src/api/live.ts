import type {
  CoachReport,
  CreateSessionPayload,
  HealthResponse,
  InterviewerNextResponse,
  LiveConnection,
  LiveServerMessage,
  LoginPayload,
  OnboardingPayload,
  QuestionBankResponse,
  SessionRecord,
  TurnSubmission,
  UserProfile,
} from './types';

function notConnected(endpoint: string): never {
  throw new Error(`Live backend not connected (${endpoint}).`);
}

export const live = {
  async health(): Promise<HealthResponse> {
    const res = await fetch('/api/health');
    if (!res.ok) notConnected('GET /api/health');
    return res.json() as Promise<HealthResponse>;
  },

  async login(payload: LoginPayload): Promise<UserProfile> {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) notConnected('POST /api/auth/login');
    return res.json() as Promise<UserProfile>;
  },

  async onboarding(userId: string, payload: OnboardingPayload): Promise<UserProfile> {
    const res = await fetch(`/api/auth/users/${encodeURIComponent(userId)}/onboarding`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) notConnected(`PUT /api/auth/users/${userId}/onboarding`);
    return res.json() as Promise<UserProfile>;
  },

  async getQuestionBank(): Promise<QuestionBankResponse> {
    const res = await fetch('/api/sessions/question-bank');
    if (!res.ok) notConnected('GET /api/sessions/question-bank');
    return res.json() as Promise<QuestionBankResponse>;
  },

  async createSession(payload: CreateSessionPayload): Promise<SessionRecord> {
    const res = await fetch('/api/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) notConnected('POST /api/sessions');
    return res.json() as Promise<SessionRecord>;
  },

  async getSession(sessionId: string): Promise<SessionRecord> {
    const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`);
    if (!res.ok) notConnected(`GET /api/sessions/${sessionId}`);
    return res.json() as Promise<SessionRecord>;
  },

  async submitTurn(sessionId: string, submission: TurnSubmission): Promise<InterviewerNextResponse> {
    const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(submission),
    });
    if (!res.ok) notConnected(`POST /api/sessions/${sessionId}/turn`);
    return res.json() as Promise<InterviewerNextResponse>;
  },

  async finishSession(sessionId: string): Promise<CoachReport> {
    const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/finish`, {
      method: 'POST',
    });
    if (!res.ok) notConnected(`POST /api/sessions/${sessionId}/finish`);
    return res.json() as Promise<CoachReport>;
  },

  openLive(_sessionId: string, _onMessage: (msg: LiveServerMessage) => void): LiveConnection {
    notConnected('WS /ws/session/{id}');
  },

  async getUserReports(userId: string): Promise<CoachReport[]> {
    const res = await fetch(`/api/reports/user/${encodeURIComponent(userId)}`);
    if (!res.ok) notConnected(`GET /api/reports/user/${userId}`);
    return res.json() as Promise<CoachReport[]>;
  },

  async getReport(reportId: string): Promise<CoachReport> {
    const res = await fetch(`/api/reports/${encodeURIComponent(reportId)}`);
    if (!res.ok) notConnected(`GET /api/reports/${reportId}`);
    return res.json() as Promise<CoachReport>;
  },

  async flagReport(reportId: string, reason: string, flaggedBy: string): Promise<CoachReport> {
    const res = await fetch(`/api/reports/${encodeURIComponent(reportId)}/flag`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason, flagged_by: flaggedBy }),
    });
    if (!res.ok) notConnected(`POST /api/reports/${reportId}/flag`);
    return res.json() as Promise<CoachReport>;
  },

  async deleteUserData(userId: string): Promise<void> {
    const res = await fetch(`/api/auth/users/${encodeURIComponent(userId)}/data`, {
      method: 'DELETE',
    });
    if (!res.ok) notConnected(`DELETE /api/auth/users/${userId}/data`);
  },
};
