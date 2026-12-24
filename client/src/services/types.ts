export type Role = 'STUDENT' | 'TEACHER' | 'PARENT' | 'SCHOOL_ADMIN';
export type Language = 'EN' | 'SW';
export type Risk = 'NOT_ASSESSED' | 'LOW' | 'MEDIUM' | 'HIGH';

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: Role;
  language: Language;
  school: { id: string; name: string; region: string; code: string } | null;
  student: { regNo: string; form: number; interests: string[]; linkCode: string } | null;
  teacher: { subjects: string[] } | null;
  schoolAdmin: { position: string; platformOperator: boolean } | null;
}

export interface Course {
  id: string;
  title: string;
  subject: string;
  form: number;
  description: string;
  topics: string[];
  active: boolean;
  teacher: { id: string; fullName: string };
  students: number;
  materials: number;
  assignments: number;
  enrolled?: boolean;
  progress?: number | null;
  average?: number | null;
}
export interface TopicMastery {
  topic: string;
  mastery: number | null;
  answered: number;
}
export type MaterialType = 'NOTE' | 'DOCUMENT' | 'VIDEO' | 'LINK';
export interface Material {
  id: string;
  courseId: string;
  type: MaterialType;
  title: string;
  topic: string;
  description: string;
  body: string | null;
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  createdAt: string;
  completed: boolean;
  url?: string | null;
}
export interface AssignmentSummary {
  id: string;
  type: 'QUIZ' | 'ASSIGNMENT';
  title: string;
  topic: string;
  source: 'MANUAL' | 'AI';
  aiProvider: string | null;
  maxAttempts: number;
  dueDate: string | null;
  approvedAt: string | null;
  published: boolean;
  questionCount: number;
  attemptsUsed?: number;
  best?: number | null;
  lastAttemptId?: string | null;
  awaitingMarking?: boolean;
  submissions?: number;
  toMark?: number;
}
export interface CourseDetail extends Omit<Course, 'materials' | 'assignments'> {
  progress: number | null;
  average: number | null;
  topicMastery: TopicMastery[] | null;
  materials: Material[];
  assignments: AssignmentSummary[];
}
export type QuestionType = 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'NUMERIC' | 'SHORT_ANSWER' | 'WRITTEN';
export interface Question {
  id: string;
  position: number;
  type: QuestionType;
  text: string;
  options: string[];
  topic: string;
  marks: number;
  /** Absent for students while they can still hand in the work. */
  answerKey?: string;
  explanation?: string;
}
export interface Assignment extends Omit<AssignmentSummary, 'questionCount'> {
  courseId: string;
  instructions: string;
  questions: Question[];
  course: { id: string; title: string };
  attempts?: { id: string; attemptNumber: number; status: 'SUBMITTED' | 'GRADED'; score: number | null; submittedAt: string }[];
}
export interface Attempt {
  id: string;
  studentId: string;
  attemptNumber: number;
  status: 'SUBMITTED' | 'GRADED';
  marksAwarded: number;
  marksTotal: number;
  score: number | null;
  submittedAt: string;
  teacherNote: string | null;
  /** True while the student can try again. The right answers and explanations are then left out. */
  answersHidden: boolean;
  assignment: { id: string; title: string; type: string; topic: string; maxAttempts: number; dueDate: string | null; courseId: string; course: { title: string } };
  student: { regNo: string; user: { fullName: string } };
  answers: { id: string; response: string; correct: boolean | null; marksAwarded: number | null; question: Question }[];
}
export interface Submission {
  id: string;
  attemptNumber: number;
  status: 'SUBMITTED' | 'GRADED';
  score: number | null;
  submittedAt: string;
  student: { id: string; fullName: string; regNo: string };
}
export interface LessonPlanContent {
  objectives: string[];
  resources: string[];
  stages: { name: string; minutes: number; teacher: string; students: string }[];
  assessment: string;
  homework: string;
}
export interface LessonPlan {
  id: string;
  courseId: string;
  topic: string;
  language: Language;
  content: LessonPlanContent;
  aiProvider: string | null;
  approved: boolean;
  createdAt: string;
  course: { title: string; form: number };
}

export interface CourseHistory {
  courseId: string;
  title: string;
  subject: string;
  topics: TopicMastery[];
  results: { assignmentId: string; title: string; topic: string; score: number; at: string }[];
  average: number | null;
  trend: number | null;
  assignmentsTotal: number;
  assignmentsDone: number;
  missed: { id: string; title: string; dueDate: string }[];
  materialsTotal: number;
  materialsDone: number;
  progress: number;
}
export interface Activity {
  id: string;
  kind: 'REVISIT_TOPIC' | 'READ_MATERIAL' | 'PRACTICE_QUESTIONS' | 'REVISION_EXERCISE' | 'NEXT_TOPIC' | 'EXPLORE_INTEREST';
  topic: string;
  completedAt: string | null;
  material: { id: string; title: string; type: MaterialType } | null;
  assignment: { id: string; title: string; dueDate: string | null } | null;
}
export type RecStatus = 'GENERATED' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'PUBLISHED' | 'COMPLETED' | 'EXPIRED';
export interface Recommendation {
  id: string;
  courseId: string;
  status: RecStatus;
  content: string;
  weakTopics: string[];
  publishedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  course: { id: string; title: string };
  activities: Activity[];
  approvedBy?: string | null;
}
export interface Evidence {
  average: number | null;
  trend: number | null;
  progress: number;
  missed: string[];
  topics?: TopicMastery[];
  risk: { level: Risk; score: number; factors: { factor: 'average' | 'trend' | 'missedWork' | 'progress'; value: number; points: number }[] } | null;
}
export interface ReviewItem extends Recommendation {
  modelVersion: string;
  reason: string | null;
  evidence: Evidence;
  student: { userId: string; regNo: string; form: number; user: { fullName: string } };
}
export interface AlertItem {
  id: string;
  type: 'AT_RISK' | 'DECLINING' | 'MISSED_WORK';
  status: 'PENDING' | 'SENT' | 'REJECTED';
  message: string;
  messageSw: string;
  sentAt: string | null;
  createdAt: string;
  evidence: Evidence;
  course: { id: string; title: string };
  student: { userId: string; user: { fullName: string }; _count: { parentLinks: number } };
  reviews: { reason: string | null }[];
}
export interface StudentReport {
  student: { id: string; fullName: string; regNo: string; form: number; school: string; region: string };
  generatedAt: string;
  overall: { average: number | null; progress: number; assignmentsDone: number; assignmentsTotal: number; missed: number };
  courses: (CourseHistory & { teacher: { id: string; fullName: string }; riskLevel: Risk })[];
  feedback: { id: string; body: string; createdAt: string; course: string; teacher: string }[];
}
export interface SchoolReport {
  school: { name: string; region: string; district: string | null };
  totals: { students: number; teachers: number; parents: number; activeCourses: number; average: number | null; atRisk: number };
  risk: Record<'HIGH' | 'MEDIUM' | 'LOW', number>;
  forms: { form: number; students: number }[];
  courses: { id: string; title: string; form: number; subject: string; teacher: string; students: number; assignments: number; average: number | null; atRisk: number }[];
}
export interface UsageDay {
  day: string;
  activeUsers: number;
  submissions: number;
  tutorQuestions: number;
  materialsOpened: number;
}
export interface Plan {
  id: string;
  code: string;
  nameEn: string;
  nameSw: string;
  descriptionEn: string;
  descriptionSw: string;
  priceTzs: number;
  durationDays: number;
  featured: boolean;
}
export type MobileProvider = 'MPESA' | 'AIRTEL_MONEY' | 'TIGO_PESA';
export interface Payment {
  id: string;
  reference: string;
  provider: MobileProvider;
  phone: string;
  amount: number;
  amountReceived: number | null;
  planName: string;
  planNameSw: string;
  status: 'PENDING' | 'VERIFIED' | 'FAILED';
  failureReason: string | null;
  receiptNumber: string | null;
  simulated: boolean;
  createdAt: string;
  verifiedAt: string | null;
}
export type SubStatus = 'PENDING_PAYMENT' | 'VERIFYING' | 'ACTIVE' | 'PAYMENT_FAILED' | 'EXPIRED' | 'CANCELLED';
export interface CurrentSubscription {
  subscription: { id: string; status: SubStatus; startsAt: string | null; expiry: string | null; plan: Plan; payments: Payment[] } | null;
  premium: boolean;
  gateway: { simulated: boolean };
}
export interface Notice {
  id: string;
  type: string;
  titleEn: string;
  titleSw: string;
  bodyEn: string;
  bodySw: string;
  link: string | null;
  readAt: string | null;
  smsStatus: 'NOT_REQUESTED' | 'SIMULATED' | 'SENT' | 'FAILED';
  createdAt: string;
}
export interface Insights {
  modelVersion: string;
  insights: { tone: 'good' | 'attention' | 'neutral'; text: string }[];
}
