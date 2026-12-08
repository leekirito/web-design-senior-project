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
  clock_in: string;
  clock_out: string | null;
  clock_out_deadline: string;
  minutes: number | null;
  status: 'clocked_in' | 'clocked_out' | 'missed_clock_out';
}

export interface DailyLogEntry {
  time_log_id: number;
  tasks_done: string;
  learnings: string;
}

export interface DailyLogContext {
  time_log_id: number;
  date: string;
  locked: boolean;
  entry: DailyLogEntry | null;
}

export interface AttendanceState {
  record: AttendanceRecord | null;
  clock_in_blocked_reason: string | null;
  daily_log: DailyLogContext | null;
}

export interface OjtDocument {
  id: number;
  original_name: string;
  type: 'weekly_report' | 'milestone';
  size: number;
  created_at: string;
  placement?: { student: NamedRecord };
}

export interface DocumentList {
  max_file_kb: number;
  documents: OjtDocument[];
}

export interface Company extends NamedRecord {
  address: string | null;
  contact: string | null;
}

export interface Setup {
  companies: Company[];
  supervisors: AuthUser[];
  unassigned: AuthUser[];
}

export type SectionId = 'today' | 'placements' | 'documents' | 'setup';
