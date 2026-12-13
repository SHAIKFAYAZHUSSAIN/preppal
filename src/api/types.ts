export type UserRole = 'student' | 'faculty' | 'admin';

export type RoundKey =
  | 'hr_round'
  | 'software'
  | 'core_engineering'
  | 'communication_round';

export type SessionMode = 'practice' | 'mock' | 'communication';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type ScoreLevel = 'Excellent' | 'Good' | 'Developing' | 'Needs work';

export type AreaKey = 'content' | 'english' | 'delivery' | 'body' | 'confidence';

export interface HealthResponse {
  status: 'ok';
  llm_mode: 'claude_api' | 'local_deterministic';
  api_mode: 'mock' | 'live';
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  course?: string;
  department?: string;
  batch?: string;
  target_role: RoundKey;
  language_comfort?: string;
  streak_days: number;
  created_at: string;
}

export interface LoginPayload {
  email: string;
  name?: string;
  role?: UserRole;
  course?: string;
  department?: string;
  batch?: string;
  target_role?: RoundKey;
  language_comfort?: string;
}

export interface OnboardingPayload {
  course: string;
  department: string;
  batch: string;
  target_role: RoundKey;
  language_comfort: string;
}

export interface ConsentPayload {
  accepted_notice: boolean;
  audio_only_mode: boolean;
  share_with_faculty: boolean;
  allow_short_audio_replay: boolean;
}

export interface BodyLandmarkSummary {
  eye_contact_pct: number;
  head_tilt_avg_deg: number;
  nodding_count: number;
  shoulder_alignment_pct: number;
  smile_frequency_pct: number;
  fidget_events: number;
  expression_stability_pct: number;
  camera_enabled: boolean;
}

export interface QuestionItem {
  id: string;
  difficulty: Difficulty;
  type: string;
  prompt: string;
  follow_up_cues: string[];
  expected_elements: string[];
}

export interface QuestionBankRole {
  label: string;
  questions: QuestionItem[];
}

export interface QuestionBankResponse {
  roles: Record<RoundKey, QuestionBankRole>;
}

export interface CreateSessionPayload {
  user_id: string;
  mode: SessionMode;
  target_role: RoundKey;
  question_count: number;
  consent: ConsentPayload;
}

export interface SessionRecord {
  id: string;
  user_id: string;
  mode: SessionMode;
  target_role: RoundKey;
  question_count: number;
  consent: ConsentPayload;
  questions: QuestionItem[];
  current_question_index: number;
  status: 'active' | 'completed';
  created_at: string;
}

export interface TurnSubmission {
  question_id: string;
  question_text: string;
  transcript: string;
  duration_seconds: number;
  pause_count: number;
  longest_pause_sec: number;
  volume_variation: number;
  pitch_variation: number;
  low_confidence_words: string[];
  body_metrics: BodyLandmarkSummary;
}

export interface InterviewerNextResponse {
  action: 'follow_up' | 'next_question' | 'complete';
  tone: 'friendly' | 'neutral';
  message: string;
  hint?: string;
  question_id: string;
  next_question?: QuestionItem;
}

export interface LiveClientFrame {
  transcript: string;
  elapsed_seconds: number;
  eye_contact_pct: number;
}

export interface LiveServerMessage {
  word_count: number;
  live_wpm: number;
  filler_count: number;
  eye_contact_pct: number;
  live_nudge: string;
}

export interface AreaScore {
  key: AreaKey;
  label: string;
  score: number;
  level: ScoreLevel;
  weight_pct: number;
  measured_by: string;
  evidence_line: string;
}

export interface TimestampedMoment {
  timestamp_label: string;
  category: 'strength' | 'delivery' | 'language' | 'content' | 'body';
  observation: string;
  suggestion: string;
}

export interface SevenDayPlanItem {
  day: number;
  focus: string;
  exercise: string;
  duration_min: number;
}

export interface GrammarCorrection {
  original: string;
  corrected: string;
  reason: string;
}

export interface StarBreakdown {
  situation: boolean;
  task: boolean;
  action: boolean;
  result: boolean;
}

export interface CoachReport {
  id: string;
  session_id: string;
  user_id: string;
  target_role: RoundKey;
  mode: SessionMode;
  created_at: string;
  overall_score: number;
  overall_level: ScoreLevel;
  encouraging_line: string;
  area_scores: AreaScore[];
  top_strengths: string[];
  top_fixes: string[];
  timestamped_moments: TimestampedMoment[];
  rewritten_sample_answer: string;
  seven_day_plan: SevenDayPlanItem[];
  speech_details: {
    wpm: number;
    filler_breakdown: Record<string, number>;
    pause_count: number;
    longest_pause_sec: number;
  };
  language_details: {
    grammar_corrections: GrammarCorrection[];
    vocabulary_level: string;
    repeated_words: string[];
    stronger_phrases: string[];
  };
  content_details: {
    star_breakdown: StarBreakdown;
    length_assessment: string;
    has_specifics_or_numbers: boolean;
  };
  body_details: {
    camera_enabled: boolean;
    eye_contact_pct: number;
    shoulder_alignment_pct: number;
    expression_stability_pct: number;
    coaching_hints: string[];
  };
  flagged?: {
    reason: string;
    flagged_at: string;
    flagged_by: string;
  };
}

export interface LiveConnection {
  send: (frame: LiveClientFrame) => void;
  close: () => void;
}
