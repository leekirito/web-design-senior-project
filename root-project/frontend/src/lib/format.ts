export const MANILA_TIMEZONE = 'Asia/Manila';

const monthDay = new Intl.DateTimeFormat('en-PH', {
  month: 'short',
  day: 'numeric',
  timeZone: MANILA_TIMEZONE,
});

const monthDayYear = new Intl.DateTimeFormat('en-PH', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: MANILA_TIMEZONE,
});

const timeShort = new Intl.DateTimeFormat('en-PH', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: MANILA_TIMEZONE,
});

const dateTimeMedium = new Intl.DateTimeFormat('en-PH', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: MANILA_TIMEZONE,
});

const clockFormatter = new Intl.DateTimeFormat('en-PH', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
  timeZone: MANILA_TIMEZONE,
});

const weekdayFormatter = new Intl.DateTimeFormat('en-PH', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  timeZone: MANILA_TIMEZONE,
});

const dateOnlyFormatter = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: MANILA_TIMEZONE,
});

function asDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

export function formatDate(value: string | Date): string {
  return monthDayYear.format(asDate(value));
}

export function formatShortDate(value: string | Date): string {
  return monthDay.format(asDate(value));
}

export function formatTime(value: string | Date): string {
  return timeShort.format(asDate(value));
}

export function formatDateTime(value: string | Date): string {
  return dateTimeMedium.format(asDate(value));
}

export function formatClock(value: Date): string {
  return clockFormatter.format(value);
}

export function formatToday(value: Date): string {
  return weekdayFormatter.format(value);
}

export function manilaDateOnly(value: Date): string {
  return dateOnlyFormatter.format(value);
}

export function formatDateRange(start: string, end: string): string {
  return `${monthDay.format(asDate(`${start}T00:00:00+08:00`))} – ${monthDayYear.format(
    asDate(`${end}T00:00:00+08:00`),
  )}`;
}

export function formatShift(start: string | null, end: string | null): string {
  if (!start || !end) {
    return 'Shift not set';
  }

  const wraps = end < start;
  return `${start.slice(0, 5)}–${end.slice(0, 5)}${wraps ? ' (+1 day)' : ''}`;
}

function dayNumber(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

export function placementTimeline(
  startDate: string,
  endDate: string,
  now = new Date(),
): { percent: number; label: string } {
  const today = manilaDateOnly(now);
  const start = dayNumber(startDate);
  const end = dayNumber(endDate);
  const totalDays = Math.max(end - start, 0);
  const elapsed = Math.min(Math.max(dayNumber(today) - start, 0), totalDays);
  const total = totalDays + 1;
  const day = elapsed + 1;

  if (today > endDate) {
    return { percent: 100, label: 'Completed' };
  }

  if (today < startDate) {
    return { percent: 0, label: `Starts ${formatShortDate(`${startDate}T00:00:00+08:00`)}` };
  }

  return {
    percent: Math.round((elapsed / Math.max(totalDays, 1)) * 100),
    label: `Day ${day} of ${total}`,
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours > 0 ? `${hours} h ${rest} min` : `${rest} min`;
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function roleLabel(user: { role: string; supervisor_type: string | null }): string {
  if (user.role === 'supervisor') {
    return user.supervisor_type === 'mentor' ? 'Industry mentor' : 'Faculty advisor';
  }

  return user.role === 'admin'
    ? 'OJT administrator'
    : user.role === 'student'
      ? 'Student Intern'
      : 'Unassigned';
}

export function documentTypeLabel(type: 'weekly_report' | 'milestone'): string {
  return type === 'weekly_report' ? 'Weekly report' : 'Milestone file';
}
