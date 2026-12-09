import type { AuthUser } from './auth';

export interface NamedRecord {
  id: number;
  name: string;
}

export interface Placement {
  id: number;
  student_no: string;
  program: string;
  start_date: string;
  end_date: string;
  student: NamedRecord;
  advisor: NamedRecord;
  mentor: NamedRecord;
  company: NamedRecord;
  required_hours: number | null;
  shift_start: string | null;
  shift_end: string | null;
  clock_out_cutoff: { time: string; days_after_shift_start: number } | null;
}

export interface AttendanceRecord {
  id: number;
  date: string;
  clock_in: string | null;
  clock_out: string | null;
  clock_out_deadline: string | null;
  is_manual?: boolean;
  minutes: number | null;
  status: 'clocked_in' | 'clocked_out' | 'missed_clock_out';
}

export interface DailyLogEntry {
  time_log_id: number;
  tasks_done: string;
  learnings: string;
}

export type ReviewStatus =
  | 'not_submitted'
  | 'pending_mentor'
  | 'mentor_rejected'
  | 'pending_advisor'
  | 'advisor_rejected'
  | 'approved';

export interface ReviewStepState {
  status: 'pending' | 'approved' | 'rejected' | null;
  reviewed_at: string | null;
  reviewer_name: string | null;
  approved_minutes: number | null;
  comment: string | null;
}

export interface DailyLogReview {
  status: ReviewStatus;
  rendered_minutes: number | null;
  fully_approved_minutes: number | null;
  mentor: ReviewStepState;
  advisor: ReviewStepState;
}

export interface DailyLogContext {
  time_log_id: number;
  date: string;
  locked: boolean;
  entry: DailyLogEntry | null;
  review?: DailyLogReview;
  rendered_minutes?: number | null;
}

export interface HoursSummary {
  required_minutes: number | null;
  approved_minutes: number;
  pending_approval_minutes: number;
  completion_percent: number | null;
}

export interface AttendanceState {
  record: AttendanceRecord | null;
  clock_in_blocked_reason: string | null;
  daily_log: DailyLogContext | null;
  hours_summary?: HoursSummary;
}

export interface ReviewQueueItem {
  id: number;
  date: string;
  minutes: number | null;
  status: string;
  student: NamedRecord | null;
  company: NamedRecord | null;
  placement_id: number;
  daily_log: { tasks_done: string; learnings: string } | null;
  review: DailyLogReview;
  can_review_as_mentor: boolean;
  can_review_as_advisor: boolean;
  credit_limit: number;
}

export interface DailyLogHistoryItem {
  id: number;
  date: string;
  minutes: number | null;
  is_manual?: boolean;
  status: string;
  student: NamedRecord | null;
  company: NamedRecord | null;
  placement_id: number;
  daily_log: { tasks_done: string; learnings: string } | null;
  review: DailyLogReview;
}

export interface OjtDocument {
  id: number;
  original_name: string;
  type: 'weekly_report' | 'milestone';
  report_week?: string | null;
  size: number;
  created_at: string;
  review_status: 'submitted' | 'approved' | 'rejected';
  review_comment: string | null;
  reviewed_at: string | null;
  reviewer: NamedRecord | null;
  placement?: { student: NamedRecord | null };
}

export interface DocumentList {
  max_file_kb: number;
  documents: OjtDocument[];
}

export interface Company {
  id: number;
  name: string;
  address: string | null;
  contact: string | null;
}

export interface Setup {
  companies: Company[];
  supervisors: AuthUser[];
  unassigned: AuthUser[];
}

export type SectionId =
  | 'today'
  | 'history'
  | 'placements'
  | 'documents'
  | 'setup'
  | 'reviews'
  | 'milestones'
  | 'monitoring';
