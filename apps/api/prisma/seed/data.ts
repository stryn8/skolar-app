// Fixed dummy data from docs/seed-data.md. Everything here is fake on purpose.

export const SEED_RANDOM = 20261207;
export const BRANCH = 'IT';
export const SEMESTER = 7;
export const WEEKS_OF_HISTORY = 10;
/** Scheduled sessions are created from today up to this many days ahead. */
export const DAYS_AHEAD = 13;

/** Period start times (India time), for timestamps only. */
export const PERIOD_START: Record<number, [number, number]> = {
  1: [9, 0], 2: [10, 0], 3: [11, 0], 4: [12, 0], 5: [14, 0], 6: [15, 0], 7: [16, 0],
};

export const CLASS_SECTION = 'IT-7A';
export const BATCHES = { B1: 'IT-7A-B1', B2: 'IT-7A-B2' } as const;
export type BatchKey = keyof typeof BATCHES;

/** 29 fake students; the demo student (reg no ...01) comes first and gets its email from .env. */
export const STUDENT_NAMES = [
  'Demo Student',
  'Aarav Sharma', 'Ananya Das', 'Rohit Kumar', 'Priya Mishra', 'Sandeep Nayak',
  'Sneha Patel', 'Vikram Singh', 'Pooja Sahu', 'Arjun Mehta', 'Kavya Reddy',
  'Rahul Verma', 'Divya Joshi', 'Amit Behera', 'Neha Gupta', 'Suresh Panda',
  'Ritika Jain', 'Manoj Pradhan', 'Isha Agarwal', 'Karan Malhotra', 'Swati Mohanty',
  'Deepak Yadav', 'Nisha Rao', 'Abhishek Tripathi', 'Meera Iyer', 'Gaurav Saxena',
  'Tanvi Kulkarni', 'Nikhil Bose', 'Shreya Chatterjee', 'Ankit Dubey',
] as const;

export function regNo(n: number): string {
  return `99000000${String(n).padStart(2, '0')}`;
}

export const TEACHERS = [
  { key: 'T1', name: 'Demo Teacher', email: null }, // email from DEMO_TEACHER_EMAIL
  { key: 'T2', name: 'Sunita Rath', email: 'teacher2@example.com' },
  { key: 'T3', name: 'Rajesh Mohapatra', email: 'teacher3@example.com' },
  { key: 'T4', name: 'Kiran Desai', email: 'teacher4@example.com' },
  { key: 'T5', name: 'Alok Tiwari', email: 'teacher5@example.com' },
  { key: 'T6', name: 'Lata Menon', email: 'teacher6@example.com' },
] as const;
export type TeacherKey = (typeof TEACHERS)[number]['key'];

export type SubjectKind = 'theory' | 'lab' | 'project' | 'seminar';
export const SUBJECTS = [
  { code: 'DM701', name: 'Theory A', type: 'theory', credits: 3, teacher: 'T1' },
  { code: 'DM702', name: 'Theory B', type: 'theory', credits: 3, teacher: 'T2' },
  { code: 'DM703', name: 'Theory C', type: 'theory', credits: 4, teacher: 'T3' },
  { code: 'DM704', name: 'Theory D', type: 'theory', credits: 3, teacher: 'T4' },
  { code: 'DM711', name: 'Lab A', type: 'lab', credits: 1.5, teacher: 'T1' },
  { code: 'DM712', name: 'Lab B', type: 'lab', credits: 1.5, teacher: 'T5' },
  { code: 'DM721', name: 'Seminar', type: 'seminar', credits: 1, teacher: 'T6' },
  { code: 'DM731', name: 'Project I', type: 'project', credits: 3, teacher: 'T1' },
] as const satisfies ReadonlyArray<{ code: string; name: string; type: SubjectKind; credits: number; teacher: TeacherKey }>;
export type SubjectCode = (typeof SUBJECTS)[number]['code'];

/** Weekly timetable for IT-7A (docs/seed-data.md). batch set = lab batch, otherwise the whole class. */
export interface SlotSpec {
  weekday: number;
  period: number;
  periods: number;
  subject: SubjectCode;
  room: string;
  batch?: BatchKey;
}
export const TIMETABLE: SlotSpec[] = [
  // Monday
  { weekday: 1, period: 1, periods: 1, subject: 'DM701', room: 'Room 101' },
  { weekday: 1, period: 2, periods: 1, subject: 'DM703', room: 'Room 102' },
  { weekday: 1, period: 3, periods: 1, subject: 'DM702', room: 'Room 101' },
  { weekday: 1, period: 4, periods: 1, subject: 'DM704', room: 'Room 103' },
  { weekday: 1, period: 5, periods: 3, subject: 'DM711', room: 'Lab L1', batch: 'B1' },
  // Tuesday
  { weekday: 2, period: 1, periods: 1, subject: 'DM703', room: 'Room 102' },
  { weekday: 2, period: 2, periods: 1, subject: 'DM701', room: 'Room 101' },
  { weekday: 2, period: 3, periods: 1, subject: 'DM704', room: 'Room 103' },
  { weekday: 2, period: 4, periods: 1, subject: 'DM702', room: 'Room 101' },
  { weekday: 2, period: 5, periods: 3, subject: 'DM712', room: 'Lab L2', batch: 'B1' },
  // Wednesday
  { weekday: 3, period: 1, periods: 1, subject: 'DM702', room: 'Room 101' },
  { weekday: 3, period: 2, periods: 1, subject: 'DM703', room: 'Room 102' },
  { weekday: 3, period: 3, periods: 1, subject: 'DM704', room: 'Room 103' },
  { weekday: 3, period: 5, periods: 3, subject: 'DM711', room: 'Lab L1', batch: 'B2' },
  // Thursday
  { weekday: 4, period: 3, periods: 1, subject: 'DM701', room: 'Room 101' },
  { weekday: 4, period: 4, periods: 1, subject: 'DM703', room: 'Room 102' },
  { weekday: 4, period: 5, periods: 3, subject: 'DM712', room: 'Lab L2', batch: 'B2' },
  // Friday
  { weekday: 5, period: 5, periods: 1, subject: 'DM721', room: 'Seminar Hall' },
  { weekday: 5, period: 6, periods: 2, subject: 'DM731', room: 'Room 104' },
];

/**
 * Past semesters 1 to 6 of the demo student: 900 credit points over 112 credits
 * (docs/api-and-tests.md worked example). Credit points are multiples of 0.5.
 */
export const DEMO_PAST_SEMESTERS: ReadonlyArray<{ semester: number; credits: number; creditPoints: number }> = [
  { semester: 1, credits: 18, creditPoints: 144 },
  { semester: 2, credits: 19, creditPoints: 153 },
  { semester: 3, credits: 19, creditPoints: 152 },
  { semester: 4, credits: 19, creditPoints: 155.5 },
  { semester: 5, credits: 19, creditPoints: 150.5 },
  { semester: 6, credits: 18, creditPoints: 145 },
];

export const MILESTONES: Record<'seminar' | 'project', string[]> = {
  seminar: ['Topic selection', 'Literature review', 'Draft report', 'Final report', 'Presentation and viva'],
  project: ['Problem statement', 'Literature review', 'Design', 'Progress review', 'Report', 'Presentation and viva'],
};
