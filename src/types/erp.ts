export interface SchoolProfile {
  id: string;
  name: string;
  shortCode: string;
  affiliationNo?: string;
  schoolCode?: string;
  address: string;
  phone: string;
  phone2?: string;
  email: string;
  website?: string;
  academicYear: string;
  currencySymbol: string;
  logoUrl?: string;
  dashboardRemarks?: string;
  createdAt: string;
}

export interface ClassItem {
  id: string;
  schoolId: string;
  name: string; // e.g., "Nursery", "Class 1", "Class 10"
  sections: string[]; // e.g., ["A", "B", "C"]
  remarks?: string;
  createdAt: string;
}

export interface ClassFeeSetting {
  id: string;
  schoolId: string;
  className: string;
  section: string; // e.g., "A", "B", or "ALL"
  feeTitle: string;
  totalFee: number;
  discountType: 'amount' | 'percent';
  discountValue: number;
  remarks?: string;
  updatedAt: string;
}

export type ExamCode = 'PA1' | 'HALF_YEARLY' | 'PA3' | 'ANNUAL';

export interface SubjectConfig {
  id: string;
  schoolId: string;
  name: string; // e.g., "Mathematics", "English"
  className: string; // "ALL" or specific class e.g. "Class 10"
  maxMarksByExam: Record<ExamCode, number>;
  remarks?: string;
}

export interface ExamMarkBreakdown {
  pa: number;      // P.A. (out of 20)
  ia: number;      // I.A. (out of 10)
  written: number; // Written (out of 70)
}

export interface StudentExamResult {
  id: string;
  schoolId: string;
  studentId: string;
  examCode: ExamCode;
  marksBySubject: Record<string, number>; // key = subject name, value = total obtained marks
  componentsBySubject?: Record<string, ExamMarkBreakdown>; // PA (20) + IA (10) + Written (70)
  totalMarksBySubject?: Record<string, number>; // optional per-student max marks override
  artCraftGrade?: string; // e.g. A1, A2, B1
  rank?: string; // e.g. 1, 2, 50
  remarks?: string;
  updatedAt: string;
}

export interface Student {
  id: string;
  schoolId: string;
  name: string;
  photo: string;
  aadhaarNo: string;
  admissionNo: string;
  receiptNo: string;
  className: string;
  section: string;
  mobile1: string;
  mobile2: string;
  address: string;
  tc: string;
  lastSchool: string;
  penNo: string;
  guardianName?: string;
  motherName?: string;
  caste?: string;
  dob?: string;
  gender?: 'Male' | 'Female' | 'Other';
  remarks?: string;
  resultRemarks?: string; // Overall transcript remarks
  totalAttendance?: string; // Optional manual attendance string for report card
  attendancePresent?: string; // e.g. "47"
  attendanceTotal?: string; // e.g. "121"
  annualFeeOverride?: number; // Custom individual Total Annual Fee override
  feeDiscount?: number; // Custom individual Annual Fee Discount (in currency)
  previousSessionFee?: number; // Carried-forward balance / previous session fee
  previousSessionFeeRemark?: string; // Remark for previous session fee balance
  admissionDate: string;
  status: 'Active' | 'Inactive';
}

export interface AttendanceRecord {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  className: string;
  section: string;
  date: string;
  status: 'Present' | 'Absent' | 'Late';
  notes?: string;
}

export interface FeeRecord {
  id: string;
  schoolId: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  className: string;
  section: string;
  feeType: string;
  totalAmount: number;
  discountAmount: number;
  netAmount: number;
  paidAmount: number;
  status: 'Paid' | 'Partial' | 'Pending';
  paymentDate: string;
  paymentMode: 'Cash' | 'UPI / Online' | 'Card' | 'Cheque' | 'Bank Transfer';
  remarks?: string;
}

export interface TransferCertificate {
  id: string;
  schoolId: string;
  studentId: string;
  recordType: 'TC_ISSUED' | 'DROPOUT';
  serialNo: string;
  penNo: string;
  admissionNo: string;
  pupilName: string;
  fatherGuardianName: string;
  motherName: string;
  nationality: string;
  scStCategory: string;
  firstAdmissionDateWithClass: string;
  dobFigures: string;
  dobWords: string;
  lastClassFigures: string;
  lastClassWords: string;
  lastExamWithResult: string;
  whetherFailed: string;
  subjectsStudied: string;
  qualifiedForPromotion: string;
  promotionToClass: string;
  nccScoutGuide: string;
  generalConduct: string;
  reasonForLeaving: string;
  dateOfApplication: string;
  dateOfIssue: string;
  remarks: string;
  checkedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LocalErpDatabase {
  schools: SchoolProfile[];
  activeSchoolId: string | null;
  classes: ClassItem[];
  feeSettings: ClassFeeSetting[];
  subjects: SubjectConfig[];
  examResults: StudentExamResult[];
  students: Student[];
  attendance: AttendanceRecord[];
  fees: FeeRecord[];
  transferCertificates?: TransferCertificate[];
  lastSavedAt: string;
}
