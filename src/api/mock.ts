import type {
  AreaScore,
  CoachReport,
  CreateSessionPayload,
  GrammarCorrection,
  HealthResponse,
  InterviewerNextResponse,
  LiveClientFrame,
  LiveConnection,
  LiveServerMessage,
  LoginPayload,
  OnboardingPayload,
  QuestionBankResponse,
  QuestionItem,
  RoundKey,
  ScoreLevel,
  SessionRecord,
  SevenDayPlanItem,
  TimestampedMoment,
  TurnSubmission,
  UserProfile,
} from './types';

const MOCK_STORAGE_KEY = 'pp.mock.v1';
const USER_STORAGE_KEY = 'pp.user.v1';

interface StoredTurn extends TurnSubmission {
  created_at: string;
}

interface MockStore {
  users: Record<string, UserProfile>;
  sessions: Record<string, SessionRecord>;
  turns: Record<string, StoredTurn[]>;
  reports: Record<string, CoachReport>;
}

const FILLER_TERMS = [
  'you know',
  'sort of',
  'kind of',
  'basically',
  'actually',
  'um',
  'uh',
  'like',
];

const QUESTION_BANK: QuestionBankResponse = {
  roles: {
    hr_round: {
      label: 'HR and behavioural',
      questions: [
        {
          id: 'hr_1',
          difficulty: 'easy',
          type: 'introduction',
          prompt: 'Walk me through your journey so far and what brings you to this placement drive.',
          follow_up_cues: [
            'Could you share one project or campus responsibility that shaped your interest?',
            'What made you choose this specific role over others?'
          ],
          expected_elements: ['academic background', 'key project or activity', 'role motivation'],
        },
        {
          id: 'hr_2',
          difficulty: 'medium',
          type: 'behavioural',
          prompt: 'Tell me about a time a college project ran into an unexpected delay or disagreement. How did you handle it?',
          follow_up_cues: [
            'What exact action did you personally take to move the team forward?',
            'What was the measurable outcome after your intervention?'
          ],
          expected_elements: ['situation', 'task', 'personal action', 'outcome'],
        },
        {
          id: 'hr_3',
          difficulty: 'medium',
          type: 'ownership',
          prompt: 'Describe a mistake you made during an internship, hackathon, or lab assignment and what changed afterward.',
          follow_up_cues: [
            'How quickly did you spot the issue and inform your mentor or teammates?',
            'What habit or checklist did you adopt so it would not repeat?'
          ],
          expected_elements: ['honest ownership', 'corrective steps', 'lesson applied'],
        },
        {
          id: 'hr_4',
          difficulty: 'easy',
          type: 'motivation',
          prompt: 'Where do you want to grow in your first eighteen months after graduating, and why?',
          follow_up_cues: [
            'Which specific skill do you plan to strengthen in the first six months?',
            'How have you already started preparing for that growth?'
          ],
          expected_elements: ['realistic short-term goal', 'learning mindset', 'alignment'],
        },
        {
          id: 'hr_5',
          difficulty: 'medium',
          type: 'pressure',
          prompt: 'Tell me about a week when exams, submissions, and placement prep all collided. How did you prioritise?',
          follow_up_cues: [
            'What did you decide to defer or say no to during that week?',
            'Did you meet every deadline without compromising quality?'
          ],
          expected_elements: ['prioritisation method', 'trade-off', 'result'],
        },
        {
          id: 'hr_6',
          difficulty: 'hard',
          type: 'feedback',
          prompt: 'Share a piece of critical feedback you received from a professor or senior and how you responded.',
          follow_up_cues: [
            'What was your initial reaction before you acted on it?',
            'How can we see the improvement in your later work?'
          ],
          expected_elements: ['openness', 'concrete change', 'follow-through'],
        },
        {
          id: 'hr_7',
          difficulty: 'medium',
          type: 'teamwork',
          prompt: 'How do you work with a teammate who misses deadlines or stays quiet in group discussions?',
          follow_up_cues: [
            'Can you give a real example from one of your semester teams?',
            'How did you balance empathy with getting the work submitted on time?'
          ],
          expected_elements: ['respectful check-in', 'clear expectations', 'shared result'],
        },
        {
          id: 'hr_8',
          difficulty: 'easy',
          type: 'closing',
          prompt: 'What is one strength your classmates rely on you for, backed by an example?',
          follow_up_cues: [
            'Can you share a moment when that strength helped your team win or deliver?',
            'How would that help you in your first job?'
          ],
          expected_elements: ['clear strength', 'real proof point', 'workplace relevance'],
        },
      ],
    },
    software: {
      label: 'Software',
      questions: [
        {
          id: 'sw_1',
          difficulty: 'easy',
          type: 'architecture',
          prompt: 'Pick your strongest software project and explain its architecture from user click to database.',
          follow_up_cues: [
            'Why did you choose that database or state management approach?',
            'What was the slowest part of the flow and how did you measure it?'
          ],
          expected_elements: ['frontend-backend flow', 'data model', 'trade-off'],
        },
        {
          id: 'sw_2',
          difficulty: 'medium',
          type: 'dsa',
          prompt: 'When would you choose a hash map over a balanced tree, and what edge cases can hurt hash map latency?',
          follow_up_cues: [
            'What happens during hash collisions or table resizing?',
            'Give an example where ordered range queries matter more.'
          ],
          expected_elements: ['average vs worst-case complexity', 'ordering trade-off', 'collision/resizing'],
        },
        {
          id: 'sw_3',
          difficulty: 'medium',
          type: 'debugging',
          prompt: 'Tell me about a stubborn bug you chased down in code or production and how you isolated the root cause.',
          follow_up_cues: [
            'Which logs, breakpoints, or reproduction steps narrowed it down?',
            'How did you verify the fix did not break adjacent features?'
          ],
          expected_elements: ['reproduction', 'hypothesis testing', 'verification'],
        },
        {
          id: 'sw_4',
          difficulty: 'medium',
          type: 'backend',
          prompt: 'How do you design an API endpoint so duplicate retries from a flaky mobile network do not create duplicate orders?',
          follow_up_cues: [
            'Where would you store and expire the idempotency key?',
            'What status code should the server return on a repeat request?'
          ],
          expected_elements: ['idempotency key', 'atomic storage', 'safe retry semantics'],
        },
        {
          id: 'sw_5',
          difficulty: 'hard',
          type: 'concurrency',
          prompt: 'Explain the difference between threads, async event loops, and worker processes with a practical example.',
          follow_up_cues: [
            'Which one fits CPU-heavy image processing versus many concurrent HTTP calls?',
            'What failure mode happens if you block an event loop?'
          ],
          expected_elements: ['I/O vs CPU bound', 'shared memory vs isolation', 'real trade-off'],
        },
        {
          id: 'sw_6',
          difficulty: 'easy',
          type: 'databases',
          prompt: 'How do database indexes speed up reads, and why do we avoid indexing every column?',
          follow_up_cues: [
            'What happens to INSERT and UPDATE speed when a table has six indexes?',
            'When would a composite index help more than two single indexes?'
          ],
          expected_elements: ['B-tree lookup', 'write amplification', 'storage cost'],
        },
        {
          id: 'sw_7',
          difficulty: 'hard',
          type: 'system_design',
          prompt: 'If our placement portal suddenly gets ten times more students at 9 AM on result day, what breaks first and how do you protect it?',
          follow_up_cues: [
            'Where would caching or rate limiting help most?',
            'How would you keep the database connections from exhausting?'
          ],
          expected_elements: ['bottleneck identification', 'caching/pooling', 'graceful degradation'],
        },
        {
          id: 'sw_8',
          difficulty: 'medium',
          type: 'testing',
          prompt: 'How do you decide what deserves a unit test, an integration test, or manual verification before a demo?',
          follow_up_cues: [
            'What is one bug that unit tests alone missed in your project?',
            'How do you mock external APIs cleanly?'
          ],
          expected_elements: ['test pyramid logic', 'boundary mocking', 'confidence vs speed'],
        },
      ],
    },
    core_engineering: {
      label: 'Core engineering',
      questions: [
        {
          id: 'ce_1',
          difficulty: 'easy',
          type: 'fundamentals',
          prompt: 'Explain a core engineering concept from your branch to a first-year student using an everyday analogy.',
          follow_up_cues: [
            'Now connect that analogy back to the governing equation or physical law.',
            'Where does that analogy break down in real hardware?'
          ],
          expected_elements: ['clear intuition', 'accurate physics/engineering', 'practical limit'],
        },
        {
          id: 'ce_2',
          difficulty: 'medium',
          type: 'design',
          prompt: 'Walk me through a lab build, hardware prototype, or CAD/circuit project where real-world results differed from simulation.',
          follow_up_cues: [
            'Which assumption in the simulation did not hold in the physical setup?',
            'What measurement did you take to confirm the discrepancy?'
          ],
          expected_elements: ['simulation vs test', 'tolerance/losses', 'iteration'],
        },
        {
          id: 'ce_3',
          difficulty: 'medium',
          type: 'troubleshooting',
          prompt: 'Suppose a motor, pump, or power converter on the test bench starts overheating. How do you diagnose it step by step?',
          follow_up_cues: [
            'Which safety checks come before probing or touching components?',
            'How do you separate mechanical load faults from electrical supply faults?'
          ],
          expected_elements: ['safety first', 'systematic isolation', 'root cause'],
        },
        {
          id: 'ce_4',
          difficulty: 'medium',
          type: 'materials',
          prompt: 'How do you balance cost, weight, thermal performance, and manufacturability when selecting a component or material?',
          follow_up_cues: [
            'Can you give an example from a mini-project or competition vehicle?',
            'What factor of safety did you target and why?'
          ],
          expected_elements: ['multi-criteria trade-off', 'factor of safety', 'manufacturing reality'],
        },
        {
          id: 'ce_5',
          difficulty: 'hard',
          type: 'control',
          prompt: 'In a feedback control loop, what happens when proportional gain is too high, and how do integral and derivative terms help?',
          follow_up_cues: [
            'What noise issue can derivative gain introduce on a real sensor?',
            'How would you tune it safely on hardware?'
          ],
          expected_elements: ['oscillation/overshoot', 'steady-state error', 'damping and noise'],
        },
        {
          id: 'ce_6',
          difficulty: 'easy',
          type: 'standards',
          prompt: 'Why do engineering drawings, tolerances, and datasheets matter just as much as the main calculation?',
          follow_up_cues: [
            'What happens on a shop floor when tolerances are overly tight?',
            'Which datasheet parameter do students most often overlook?'
          ],
          expected_elements: ['interchangeability', 'cost of tight tolerances', 'operating margins'],
        },
        {
          id: 'ce_7',
          difficulty: 'hard',
          type: 'plant_ops',
          prompt: 'If a manufacturing line or substation experiences intermittent faults only during peak afternoon load, what would you log first?',
          follow_up_cues: [
            'Why might ambient temperature or voltage sag matter at peak hours?',
            'How would you present your findings to the plant supervisor?'
          ],
          expected_elements: ['time-correlated logging', 'environmental factors', 'concise reporting'],
        },
        {
          id: 'ce_8',
          difficulty: 'medium',
          type: 'project',
          prompt: 'What would you redesign in your final-year or semester engineering project if given another four weeks and half the budget?',
          follow_up_cues: [
            'Which subsystem was over-engineered?',
            'How would you validate reliability under continuous use?'
          ],
          expected_elements: ['honest critique', 'cost reduction', 'validation plan'],
        },
      ],
    },
    communication_round: {
      label: 'Communication',
      questions: [
        {
          id: 'cm_1',
          difficulty: 'easy',
          type: 'clarity',
          prompt: 'Introduce yourself in sixty seconds as if you are speaking to a hiring panel that has not read your resume yet.',
          follow_up_cues: [
            'Summarise your biggest achievement in one crisp sentence.',
            'What kind of team environment brings out your best work?'
          ],
          expected_elements: ['clear structure', 'steady pace', 'concrete highlight'],
        },
        {
          id: 'cm_2',
          difficulty: 'medium',
          type: 'explainer',
          prompt: 'Explain a technical topic you enjoy to a non-technical family member in plain everyday English.',
          follow_up_cues: [
            'Try replacing any remaining jargon with a concrete example.',
            'Why does that topic matter to everyday users?'
          ],
          expected_elements: ['jargon-free clarity', 'relatable example', 'logical flow'],
        },
        {
          id: 'cm_3',
          difficulty: 'medium',
          type: 'persuasion',
          prompt: 'Convince your college club or team to adopt a new idea when half the group prefers sticking to last year’s plan.',
          follow_up_cues: [
            'How do you acknowledge their concern before making your point?',
            'What small pilot would make it easy for them to say yes?'
          ],
          expected_elements: ['empathy first', 'structured reasoning', 'low-risk next step'],
        },
        {
          id: 'cm_4',
          difficulty: 'medium',
          type: 'storytelling',
          prompt: 'Describe a proud moment outside academics—sports, volunteering, teaching, or organizing an event—and what it taught you.',
          follow_up_cues: [
            'What was the hardest moment right before things clicked?',
            'Who else benefitted from that effort?'
          ],
          expected_elements: ['vivid narrative', 'personal reflection', 'clear takeaway'],
        },
        {
          id: 'cm_5',
          difficulty: 'hard',
          type: 'bad_news',
          prompt: 'Imagine you have to tell a client or faculty guide that a promised deliverable will be delayed by two days. Say it out loud.',
          follow_up_cues: [
            'Avoid over-apologising—state the revised plan and exact new date clearly.',
            'How do you rebuild confidence in the last sentence?'
          ],
          expected_elements: ['directness', 'recovery plan', 'calm tone'],
        },
        {
          id: 'cm_6',
          difficulty: 'easy',
          type: 'listening',
          prompt: 'What makes a conversation or group discussion productive versus noisy, in your experience?',
          follow_up_cues: [
            'How do you bring a quieter teammate into the discussion?',
            'How do you summarise when a group talks in circles?'
          ],
          expected_elements: ['active listening', 'inclusion', 'summarising'],
        },
        {
          id: 'cm_7',
          difficulty: 'medium',
          type: 'opinion',
          prompt: 'Should college assessments lean more toward live presentations and demos than written exams? Make a balanced case.',
          follow_up_cues: [
            'What is the strongest argument from the other side?',
            'Where would a blended format work best?'
          ],
          expected_elements: ['clear stance', 'counterargument', 'structured conclusion'],
        },
        {
          id: 'cm_8',
          difficulty: 'hard',
          type: 'impromptu',
          prompt: 'Think of a city or campus problem you notice every week and pitch a practical improvement in under a minute.',
          follow_up_cues: [
            'Who has to act first for this improvement to happen?',
            'How would you measure success in thirty days?'
          ],
          expected_elements: ['problem framing', 'feasible solution', 'concise close'],
        },
      ],
    },
  },
};

function readStore(): MockStore {
  try {
    const raw = localStorage.getItem(MOCK_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as MockStore;
    }
  } catch {
    // ignore corrupted local storage
  }
  return { users: {}, sessions: {}, turns: {}, reports: {} };
}

function writeStore(store: MockStore): void {
  localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(store));
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function scoreToLevel(score: number): ScoreLevel {
  if (score >= 82) return 'Excellent';
  if (score >= 68) return 'Good';
  if (score >= 52) return 'Developing';
  return 'Needs work';
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function countFillers(text: string): Record<string, number> {
  const lower = ` ${text.toLowerCase()} `;
  const breakdown: Record<string, number> = {};
  for (const term of FILLER_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
    const matches = lower.match(regex);
    if (matches && matches.length > 0) {
      breakdown[term] = matches.length;
    }
  }
  return breakdown;
}

function totalFillerCount(breakdown: Record<string, number>): number {
  return Object.values(breakdown).reduce((sum, n) => sum + n, 0);
}

function detectGrammarSlips(text: string): GrammarCorrection[] {
  const checks: Array<{ pattern: RegExp; original: string; corrected: string; reason: string }> = [
    {
      pattern: /\bmyself\s+[a-z]+/i,
      original: 'Myself [Name]...',
      corrected: 'I am [Name]...',
      reason: 'Start introductions with "I am" or "My name is" instead of "Myself".',
    },
    {
      pattern: /\bi am having\b/i,
      original: 'I am having...',
      corrected: 'I have...',
      reason: 'Use simple present "I have" for possessions, skills, or experience.',
    },
    {
      pattern: /\bdiscuss about\b/i,
      original: 'discuss about',
      corrected: 'discuss',
      reason: '"Discuss" already means talk about, so drop "about".',
    },
    {
      pattern: /\brevert back\b/i,
      original: 'revert back',
      corrected: 'reply / follow up',
      reason: '"Reply" or "follow up" is clearer and avoids redundancy.',
    },
    {
      pattern: /\bmore better\b/i,
      original: 'more better',
      corrected: 'much better',
      reason: 'Avoid double comparatives like "more better".',
    },
    {
      pattern: /\bdid not [a-z]+ed\b/i,
      original: 'did not [verb]-ed',
      corrected: 'did not [base verb]',
      reason: 'After "did not", always use the base form of the verb.',
    },
  ];
  const found: GrammarCorrection[] = [];
  for (const c of checks) {
    const m = text.match(c.pattern);
    if (m) {
      found.push({
        original: m[0],
        corrected: c.corrected,
        reason: c.reason,
      });
    }
  }
  return found;
}

function computeLiveNudge(wpm: number, wordCount: number, fillers: number, eyeContactPct: number): string {
  if (eyeContactPct < 52) {
    return 'Look toward the camera lens when emphasizing your key point.';
  }
  if (wpm > 165 && wordCount > 15) {
    return 'Slow down slightly, aim for 110 to 150 WPM.';
  }
  if (fillers >= 3) {
    return 'Try a short silent pause instead of filler words.';
  }
  return 'Steady pace and clear framing.';
}

function findRepeatedWords(text: string): string[] {
  const stop = new Set([
    'the', 'and', 'that', 'this', 'with', 'from', 'have', 'for', 'was', 'were',
    'are', 'but', 'not', 'you', 'your', 'they', 'their', 'about', 'then', 'when',
    'into', 'there', 'what', 'which', 'will', 'would', 'could', 'been', 'also',
  ]);
  const words = text.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  const counts: Record<string, number> = {};
  for (const w of words) {
    if (w.length < 4 || stop.has(w)) continue;
    counts[w] = (counts[w] ?? 0) + 1;
  }
  return Object.entries(counts)
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([word]) => word);
}

export const mock = {
  async health(): Promise<HealthResponse> {
    return {
      status: 'ok',
      llm_mode: 'local_deterministic',
      api_mode: 'mock',
    };
  },

  async login(payload: LoginPayload): Promise<UserProfile> {
    const email = payload.email.trim();
    if (!email.includes('@')) {
      throw new Error('Please enter a valid email address containing @.');
    }
    const store = readStore();
    const existing = Object.values(store.users).find(
      (u) => u.email.toLowerCase() === email.toLowerCase(),
    );

    const profile: UserProfile = existing
      ? {
          ...existing,
          name: payload.name?.trim() || existing.name,
          role: payload.role ?? existing.role,
          course: payload.course ?? existing.course,
          department: payload.department ?? existing.department,
          batch: payload.batch ?? existing.batch,
          target_role: payload.target_role ?? existing.target_role,
          language_comfort: payload.language_comfort ?? existing.language_comfort,
        }
      : {
          id: uid('usr'),
          email,
          name: payload.name?.trim() || email.split('@')[0],
          role: payload.role ?? 'student',
          course: payload.course,
          department: payload.department,
          batch: payload.batch,
          target_role: payload.target_role ?? 'hr_round',
          language_comfort: payload.language_comfort ?? 'Comfortable',
          streak_days: 1,
          created_at: new Date().toISOString(),
        };

    store.users[profile.id] = profile;
    writeStore(store);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
    return profile;
  },

  async onboarding(userId: string, payload: OnboardingPayload): Promise<UserProfile> {
    const store = readStore();
    const user = store.users[userId];
    if (!user) {
      throw new Error('User account was not found.');
    }
    const updated: UserProfile = {
      ...user,
      ...payload,
    };
    store.users[userId] = updated;
    writeStore(store);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  },

  async getQuestionBank(): Promise<QuestionBankResponse> {
    return QUESTION_BANK;
  },

  async createSession(payload: CreateSessionPayload): Promise<SessionRecord> {
    if (!payload.consent?.accepted_notice) {
      throw new Error('400: Consent notice must be accepted before starting.');
    }
    const targetRole: RoundKey =
      payload.mode === 'communication' ? 'communication_round' : payload.target_role;
    const bank = QUESTION_BANK.roles[targetRole]?.questions ?? QUESTION_BANK.roles.hr_round.questions;
    const count = clamp(payload.question_count, 1, Math.min(15, bank.length));
    const selected: QuestionItem[] = bank.slice(0, count);

    const session: SessionRecord = {
      id: uid('ses'),
      user_id: payload.user_id,
      mode: payload.mode,
      target_role: targetRole,
      question_count: count,
      consent: payload.consent,
      questions: selected,
      current_question_index: 0,
      status: 'active',
      created_at: new Date().toISOString(),
    };

    const store = readStore();
    store.sessions[session.id] = session;
    store.turns[session.id] = [];
    writeStore(store);
    return session;
  },

  async getSession(sessionId: string): Promise<SessionRecord> {
    const store = readStore();
    const session = store.sessions[sessionId];
    if (!session) {
      throw new Error('Session not found.');
    }
    return session;
  },

  async submitTurn(sessionId: string, submission: TurnSubmission): Promise<InterviewerNextResponse> {
    const store = readStore();
    const session = store.sessions[sessionId];
    if (!session) {
      throw new Error('Session not found.');
    }
    const sessionTurns = store.turns[sessionId] ?? [];
    const priorTries = sessionTurns.filter((t) => t.question_id === submission.question_id).length;

    sessionTurns.push({
      ...submission,
      created_at: new Date().toISOString(),
    });
    store.turns[sessionId] = sessionTurns;

    const currentQ = session.questions[session.current_question_index] ?? session.questions[0];
    const tone: 'friendly' | 'neutral' = session.mode === 'mock' ? 'neutral' : 'friendly';
    const wordCount = countWords(submission.transcript);

    if (wordCount < 22 && priorTries === 0 && currentQ) {
      writeStore(store);
      const cue = currentQ.follow_up_cues[0] ?? 'Could you expand on that with a specific example?';
      return {
        action: 'follow_up',
        tone,
        message: cue,
        hint:
          session.mode === 'practice'
            ? `Try covering ${currentQ.expected_elements.slice(0, 2).join(' and ')} in two or three clear sentences.`
            : undefined,
        question_id: currentQ.id,
      };
    }

    const nextIdx = session.current_question_index + 1;
    if (nextIdx < session.questions.length) {
      session.current_question_index = nextIdx;
      store.sessions[sessionId] = session;
      writeStore(store);
      const nextQ = session.questions[nextIdx];
      return {
        action: 'next_question',
        tone,
        message: nextQ.prompt,
        hint:
          session.mode === 'practice'
            ? `Aim to include ${nextQ.expected_elements.join(', ')}.`
            : undefined,
        question_id: nextQ.id,
        next_question: nextQ,
      };
    }

    store.sessions[sessionId] = session;
    writeStore(store);
    return {
      action: 'complete',
      tone,
      message:
        tone === 'friendly'
          ? 'All done! Thank you for sharing thoughtfully — let us look at your coaching report.'
          : 'Interview complete. Preparing your evaluation report.',
      hint: session.mode === 'practice' ? 'Great finish! Review your 7-day plan next.' : undefined,
      question_id: currentQ?.id ?? submission.question_id,
    };
  },

  async finishSession(sessionId: string): Promise<CoachReport> {
    const store = readStore();
    const session = store.sessions[sessionId];
    if (!session) {
      throw new Error('Session not found.');
    }

    const existingReport = Object.values(store.reports).find((r) => r.session_id === sessionId);
    if (existingReport) {
      return existingReport;
    }

    const turns = store.turns[sessionId] ?? [];
    const combinedText = turns.map((t) => t.transcript).join(' ').trim();
    const totalWords = Math.max(1, countWords(combinedText));
    const totalDuration = Math.max(
      1,
      turns.reduce((acc, t) => acc + Math.max(1, t.duration_seconds), 0),
    );
    const avgWpm = Math.round((totalWords / totalDuration) * 60);

    const fillerBreakdown = countFillers(combinedText);
    const fillerCount = totalFillerCount(fillerBreakdown);
    const fillersPer100 = (fillerCount / totalWords) * 100;

    const pauseCount = turns.reduce((acc, t) => acc + t.pause_count, 0);
    const longestPause = turns.reduce((acc, t) => Math.max(acc, t.longest_pause_sec), 0);

    // STAR coverage keywords
    const lower = combinedText.toLowerCase();
    const star = {
      situation: /\b(when|during|semester|internship|project|team|while|college)\b/.test(lower),
      task: /\b(goal|task|needed|responsible|deadline|assigned|challenge)\b/.test(lower),
      action: /\b(built|created|led|fixed|wrote|tested|spoke|decided|implemented|i )\b/.test(lower),
      result: /\b(result|improved|reduced|achieved|completed|delivered|learned|%|percent)\b/.test(lower),
    };
    const starHits = Object.values(star).filter(Boolean).length;
    const hasNumbers = /\b\d+(%|ms|s|x|k|hours|days|weeks|users|lines)?\b/i.test(combinedText);

    const avgWordsPerTurn = turns.length ? totalWords / turns.length : totalWords;
    let contentScore = 50 + starHits * 9 + (hasNumbers ? 8 : 0);
    if (avgWordsPerTurn >= 35 && avgWordsPerTurn <= 140) contentScore += 8;
    else if (avgWordsPerTurn < 18) contentScore -= 14;
    contentScore = clamp(Math.round(contentScore), 15, 98);

    const grammarSlips = detectGrammarSlips(combinedText);
    const repeatedWords = findRepeatedWords(combinedText);
    const uniqueRatio =
      new Set(lower.replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean)).size / totalWords;
    let englishScore = 76 + Math.round(uniqueRatio * 18) - grammarSlips.length * 7 - repeatedWords.length * 3;
    englishScore = clamp(englishScore, 15, 98);

    // Pace 110..150 ideal
    let pacePenalty = 0;
    if (avgWpm < 110) pacePenalty = Math.min(26, Math.round((110 - avgWpm) * 0.45));
    else if (avgWpm > 150) pacePenalty = Math.min(26, Math.round((avgWpm - 150) * 0.45));
    const fillerPenalty = Math.min(28, Math.round(fillersPer100 * 3.2));
    const avgVolVar = turns.length
      ? turns.reduce((a, t) => a + t.volume_variation, 0) / turns.length
      : 0.45;
    const deliveryScore = clamp(Math.round(88 - pacePenalty - fillerPenalty + avgVolVar * 8), 15, 98);

    const cameraTurns = turns.filter((t) => t.body_metrics?.camera_enabled);
    const cameraEnabled = cameraTurns.length > 0 && !session.consent.audio_only_mode;
    const eyeContactPct = cameraEnabled
      ? Math.round(
          cameraTurns.reduce((a, t) => a + t.body_metrics.eye_contact_pct, 0) / cameraTurns.length,
        )
      : 0;
    const shoulderPct = cameraEnabled
      ? Math.round(
          cameraTurns.reduce((a, t) => a + t.body_metrics.shoulder_alignment_pct, 0) /
            cameraTurns.length,
        )
      : 0;
    const stabilityPct = cameraEnabled
      ? Math.round(
          cameraTurns.reduce((a, t) => a + t.body_metrics.expression_stability_pct, 0) /
            cameraTurns.length,
        )
      : 0;

    // Audio-only never reduces score: compute neutral body score as average of content, english, delivery
    const bodyScore = cameraEnabled
      ? clamp(
          Math.round(eyeContactPct * 0.5 + shoulderPct * 0.25 + stabilityPct * 0.25),
          15,
          98,
        )
      : clamp(Math.round((contentScore + englishScore + deliveryScore) / 3), 15, 98);

    const confidenceScore = clamp(
      Math.round(
        deliveryScore * 0.45 +
          contentScore * 0.3 +
          (cameraEnabled ? eyeContactPct * 0.25 : deliveryScore * 0.25),
      ),
      15,
      98,
    );

    const areaScores: AreaScore[] = [
      {
        key: 'content',
        label: 'Content',
        score: contentScore,
        level: scoreToLevel(contentScore),
        weight_pct: 25,
        measured_by: 'STAR structure, expected answer elements, specifics and numbers',
        evidence_line: `${starHits}/4 STAR elements covered across ${turns.length || 1} answer(s)${hasNumbers ? ' with concrete numbers' : ''}.`,
      },
      {
        key: 'english',
        label: 'English',
        score: englishScore,
        level: scoreToLevel(englishScore),
        weight_pct: 20,
        measured_by: 'Clarity, grammar accuracy, vocabulary variety and repetition',
        evidence_line:
          grammarSlips.length === 0
            ? 'Clear phrasing with no common placement grammar slips detected.'
            : `${grammarSlips.length} small phrasing adjustment(s) spotted for cleaner clarity.`,
      },
      {
        key: 'delivery',
        label: 'Delivery',
        score: deliveryScore,
        level: scoreToLevel(deliveryScore),
        weight_pct: 20,
        measured_by: 'Speaking pace (110–150 WPM target), filler rate and vocal variation',
        evidence_line: `Averaged ${avgWpm} WPM with ${fillerCount} filler word(s) across ${totalWords} words.`,
      },
      {
        key: 'body',
        label: 'Presence',
        score: bodyScore,
        level: scoreToLevel(bodyScore),
        weight_pct: 20,
        measured_by: cameraEnabled
          ? 'Camera-side eye contact, posture alignment and expression steadiness'
          : 'Scored neutrally for audio-only sessions',
        evidence_line: cameraEnabled
          ? `${eyeContactPct}% eye contact toward lens and ${shoulderPct}% balanced posture.`
          : 'Audio-only session: body language scored neutrally.',
      },
      {
        key: 'confidence',
        label: 'Confidence',
        score: confidenceScore,
        level: scoreToLevel(confidenceScore),
        weight_pct: 15,
        measured_by: 'Vocal steadiness, answer completeness and composure',
        evidence_line:
          pauseCount > 3
            ? `Maintained composure across ${turns.length || 1} turn(s) with ${pauseCount} pause(s).`
            : 'Steady flow with controlled pauses between thoughts.',
      },
    ];

    const overallScore = Number(
      clamp(
        areaScores.reduce((acc, a) => acc + (a.score * a.weight_pct) / 100, 0),
        15,
        98,
      ).toFixed(1),
    );
    const overallLevel = scoreToLevel(overallScore);

    const encouragingLine =
      overallLevel === 'Excellent'
        ? 'Crisp, structured answers with strong composure — ready for shortlist rounds.'
        : overallLevel === 'Good'
          ? 'Solid foundation and clear ideas; tightening a couple of habits will push you past 82.'
          : overallLevel === 'Developing'
            ? 'You got your key points across — a few structured practice rounds will make them shine.'
            : 'Great start getting through the full round. Focus on one concrete example per answer next.';

    const topStrengths: string[] = [];
    if (avgWpm >= 110 && avgWpm <= 150) topStrengths.push(`Balanced speaking pace at ${avgWpm} WPM.`);
    if (fillerCount <= 2) topStrengths.push('Minimal filler words, keeping your sentences clean.');
    if (starHits >= 3) topStrengths.push('Good storytelling flow covering context, action, and outcome.');
    if (cameraEnabled && eyeContactPct >= 70) topStrengths.push('Strong eye contact toward the camera lens.');
    if (topStrengths.length === 0) {
      topStrengths.push('Completed every prompt calmly and stayed focused on the question.');
    }

    const topFixes: string[] = [];
    if (avgWpm > 150) topFixes.push(`Slow down slightly from ${avgWpm} WPM toward the 110–150 WPM sweet spot.`);
    else if (avgWpm < 110) topFixes.push(`Lift your pace from ${avgWpm} WPM toward 110–150 WPM for more energy.`);
    if (fillerCount >= 3) topFixes.push('Replace filler words with a half-second silent breath.');
    if (!star.result || !hasNumbers) topFixes.push('End each story with one measurable result or concrete number.');
    if (cameraEnabled && eyeContactPct < 65) topFixes.push('Keep your gaze near the lens when delivering your takeaway.');
    if (topFixes.length === 0) {
      topFixes.push('Add one sharper metric or before/after comparison to stand out even more.');
    }

    const moments: TimestampedMoment[] = turns.slice(0, 4).map((t, idx) => {
      const w = countWords(t.transcript);
      const tWpm = Math.round((w / Math.max(1, t.duration_seconds)) * 60);
      const f = totalFillerCount(countFillers(t.transcript));
      const cat: TimestampedMoment['category'] =
        f >= 3 ? 'delivery' : tWpm > 165 ? 'delivery' : w < 25 ? 'content' : 'strength';
      return {
        timestamp_label: `Turn ${idx + 1} · ${Math.round(t.duration_seconds)}s`,
        category: cat,
        observation:
          cat === 'delivery'
            ? `Spoke at ~${tWpm} WPM with ${f} filler(s) on "${t.question_text.slice(0, 48)}..."`
            : w < 25
              ? `Brief ${w}-word answer on "${t.question_text.slice(0, 48)}..."`
              : `Clear ${w}-word response covering your core point at ~${tWpm} WPM.`,
        suggestion:
          cat === 'delivery'
            ? 'Pause briefly between clauses instead of rushing or filling silence.'
            : w < 25
              ? 'Add the specific action you took and what changed as a result.'
              : 'Keep that same steady rhythm and close with a one-line outcome.',
      };
    });

    const firstTranscript = turns[0]?.transcript?.trim() || 'I worked on a team project where we solved an unexpected issue and completed our milestone.';
    const rewrittenSample = `To share a concrete example: ${firstTranscript.replace(/\.$/, '')}. My specific focus was breaking down the bottleneck, coordinating the fix step by step, and verifying the final outcome on time.`;

    const sevenDayPlan: SevenDayPlanItem[] = [
      { day: 1, focus: '60-second opener', exercise: 'Record your self-intro twice aiming for 125 WPM with zero filler words.', duration_min: 10 },
      { day: 2, focus: 'STAR results', exercise: 'Write the "Result" sentence first for 3 college projects using real numbers.', duration_min: 15 },
      { day: 3, focus: 'Silent pauses', exercise: 'Answer 2 prompts while holding a 1-second silent pause after every key point.', duration_min: 10 },
      { day: 4, focus: 'Lens connection', exercise: 'Practise 3 answers looking directly at the camera lens on the opening and closing lines.', duration_min: 10 },
      { day: 5, focus: 'Clean phrasing', exercise: 'Review common phrasing slips and re-speak your two longest answers concisely.', duration_min: 15 },
      { day: 6, focus: 'Follow-up readiness', exercise: 'Run a 3-question Practice session and ask yourself "why" after each answer.', duration_min: 15 },
      { day: 7, focus: 'Full Mock check', exercise: 'Complete a 5-question Mock round and compare your WPM and Presence scores.', duration_min: 20 },
    ];

    const report: CoachReport = {
      id: uid('rep'),
      session_id: sessionId,
      user_id: session.user_id,
      target_role: session.target_role,
      mode: session.mode,
      created_at: new Date().toISOString(),
      overall_score: overallScore,
      overall_level: overallLevel,
      encouraging_line: encouragingLine,
      area_scores: areaScores,
      top_strengths: topStrengths,
      top_fixes: topFixes,
      timestamped_moments: moments,
      rewritten_sample_answer: rewrittenSample,
      seven_day_plan: sevenDayPlan,
      speech_details: {
        wpm: avgWpm,
        filler_breakdown: fillerBreakdown,
        pause_count: pauseCount,
        longest_pause_sec: Number(longestPause.toFixed(1)),
      },
      language_details: {
        grammar_corrections: grammarSlips,
        vocabulary_level: uniqueRatio > 0.65 ? 'Varied & clear' : 'Conversational',
        repeated_words: repeatedWords,
        stronger_phrases: [
          'Instead of "I did", try "I designed / implemented / coordinated"',
          'Instead of "very good result", state the measurable change or time saved',
        ],
      },
      content_details: {
        star_breakdown: star,
        length_assessment:
          avgWordsPerTurn < 25
            ? 'A bit brief — aim for 45–110 words per answer.'
            : avgWordsPerTurn > 150
              ? 'Detailed — try tightening the setup so the result stands out.'
              : 'Well-sized answers for a placement interview.',
        has_specifics_or_numbers: hasNumbers,
      },
      body_details: {
        camera_enabled: cameraEnabled,
        eye_contact_pct: eyeContactPct,
        shoulder_alignment_pct: shoulderPct,
        expression_stability_pct: stabilityPct,
        coaching_hints: cameraEnabled
          ? [
              eyeContactPct >= 70
                ? 'Good steady eye contact with the camera.'
                : 'Keep your notes right under the webcam so your gaze stays near the lens.',
              shoulderPct >= 70
                ? 'Relaxed, balanced posture throughout.'
                : 'Centre your shoulders and sit slightly back from the screen.',
            ]
          : ['Audio-only session: body language scored neutrally.'],
      },
    };

    session.status = 'completed';
    store.sessions[sessionId] = session;
    store.reports[report.id] = report;

    const user = store.users[session.user_id];
    if (user) {
      user.streak_days = Math.max(1, user.streak_days);
      store.users[user.id] = user;
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    }

    writeStore(store);
    return report;
  },

  openLive(_sessionId: string, onMessage: (msg: LiveServerMessage) => void): LiveConnection {
    let closed = false;
    let timer: number | undefined;
    return {
      send(frame: LiveClientFrame) {
        if (closed) return;
        const wordCount = countWords(frame.transcript);
        const mins = Math.max(frame.elapsed_seconds / 60, 1 / 60);
        const liveWpm = wordCount === 0 ? 0 : Math.round(wordCount / mins);
        const fillerCount = totalFillerCount(countFillers(frame.transcript));
        const liveNudge = computeLiveNudge(
          liveWpm,
          wordCount,
          fillerCount,
          frame.eye_contact_pct,
        );
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          if (closed) return;
          onMessage({
            word_count: wordCount,
            live_wpm: liveWpm,
            filler_count: fillerCount,
            eye_contact_pct: frame.eye_contact_pct,
            live_nudge: liveNudge,
          });
        }, 35);
      },
      close() {
        closed = true;
        window.clearTimeout(timer);
      },
    };
  },

  async getUserReports(userId: string): Promise<CoachReport[]> {
    const store = readStore();
    return Object.values(store.reports)
      .filter((r) => r.user_id === userId)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  },

  async getReport(reportId: string): Promise<CoachReport> {
    const store = readStore();
    const report = store.reports[reportId];
    if (!report) {
      throw new Error('Report not found.');
    }
    return report;
  },

  async flagReport(reportId: string, reason: string, flaggedBy: string): Promise<CoachReport> {
    if (reason.trim().length < 5) {
      throw new Error('Please enter at least 5 characters explaining why this report is flagged.');
    }
    const store = readStore();
    const report = store.reports[reportId];
    if (!report) {
      throw new Error('Report not found.');
    }
    report.flagged = {
      reason: reason.trim(),
      flagged_at: new Date().toISOString(),
      flagged_by: flaggedBy,
    };
    store.reports[reportId] = report;
    writeStore(store);
    return report;
  },

  async deleteUserData(_userId: string): Promise<void> {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (
        k &&
        (k === 'pp.mock.v1' ||
          k === 'pp.user.v1' ||
          k === 'pp.shelf.v1' ||
          k === 'pp.lite' ||
          k.startsWith('pp.plan.'))
      ) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
  },
};
