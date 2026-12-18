import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { readDb } from '@/lib/db';
import { getCurrentSessionUser } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const user = await getCurrentSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const schoolIdParam = searchParams.get('schoolId');
    const db = await readDb();

    const activeSchoolId = schoolIdParam || db.activeSchoolId;
    const school = db.schools.find(s => s.id === activeSchoolId) || db.schools[0];

    const schoolClasses = activeSchoolId
      ? db.classes.filter(c => c.schoolId === activeSchoolId)
      : db.classes;

    const schoolFeeSettings = activeSchoolId
      ? (db.feeSettings || []).filter(fs => fs.schoolId === activeSchoolId)
      : db.feeSettings || [];

    const schoolSubjects = activeSchoolId
      ? (db.subjects || []).filter(sub => sub.schoolId === activeSchoolId)
      : db.subjects || [];

    const schoolExamResults = activeSchoolId
      ? (db.examResults || []).filter(er => er.schoolId === activeSchoolId)
      : db.examResults || [];

    const schoolStudents = activeSchoolId
      ? db.students.filter(s => s.schoolId === activeSchoolId)
      : db.students;

    const schoolAttendance = activeSchoolId
      ? db.attendance.filter(a => a.schoolId === activeSchoolId)
      : db.attendance;

    const schoolFees = activeSchoolId
      ? db.fees.filter(f => f.schoolId === activeSchoolId)
      : db.fees;

    const schoolTransferCertificates = activeSchoolId
      ? (db.transferCertificates || []).filter(tc => tc.schoolId === activeSchoolId)
      : db.transferCertificates || [];

    const workbook = XLSX.utils.book_new();

    // 1. School Profile Sheet
    const schoolRows = school
      ? [
          {
            'School Name': school.name,
            'Short Code': school.shortCode,
            'Aff. No.': school.affiliationNo || '',
            'School Code': school.schoolCode || '',
            'Address': school.address,
            'Phone 1': school.phone,
            'Phone 2': school.phone2 || '',
            'Email': school.email,
            'Academic Year': school.academicYear,
            'Currency': school.currencySymbol,
            'School Remarks': school.dashboardRemarks || '',
            'Backup Created At': new Date().toLocaleString()
          }
        ]
      : [{ Info: 'No school configured yet' }];
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(schoolRows), 'School Profile');

    // 2. Classes & Sections Sheet
    const classRows =
      schoolClasses.length > 0
        ? schoolClasses.map(c => ({
            'Class Name': c.name,
            'Sections': c.sections.join(', '),
            'Total Students': schoolStudents.filter(s => s.className === c.name).length,
            'Remarks': c.remarks || ''
          }))
        : [{ 'Class Name': '', Sections: '', 'Total Students': 0, Remarks: '' }];
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(classRows), 'Classes & Sections');

    // 3. Fee Settings Sheet
    const feeSettingRows =
      schoolFeeSettings.length > 0
        ? schoolFeeSettings.map(fs => ({
            'Class': fs.className,
            'Section': fs.section,
            'Fee Title': fs.feeTitle,
            'Total Fee': fs.totalFee,
            'Discount Type': fs.discountType,
            'Discount Value': fs.discountValue,
            'Remarks': fs.remarks || ''
          }))
        : [{ Class: '', Section: '', 'Fee Title': '', 'Total Fee': 0, 'Discount Type': '', 'Discount Value': 0, Remarks: '' }];
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(feeSettingRows), 'Fee Settings');

    // 4. Students Sheet
    const studentRows =
      schoolStudents.length > 0
        ? schoolStudents.map(s => ({
            'Admission No': s.admissionNo,
            'Receipt No': s.receiptNo,
            'Student Name': s.name,
            'Class': s.className,
            'Section': s.section,
            'Aadhaar No': s.aadhaarNo,
            'PEN No': s.penNo,
            'Mobile 1': s.mobile1,
            'Mobile 2': s.mobile2,
            'Address': s.address,
            'TC Details': s.tc,
            'Last School': s.lastSchool,
            'Guardian Name': s.guardianName || '',
            'Mother Name': s.motherName || '',
            'Caste': s.caste || '',
            'DOB': s.dob || '',
            'Gender': s.gender || '',
            'Previous Session Fee': s.previousSessionFee || 0,
            'Previous Session Fee Remark': s.previousSessionFeeRemark || '',
            'Remarks': s.remarks || '',
            'Date of Admission': s.admissionDate,
            'Status': s.status
          }))
        : [
            {
              'Admission No': '',
              'Receipt No': '',
              'Student Name': '',
              'Class': '',
              'Section': '',
              'Aadhaar No': '',
              'PEN No': '',
              'Mobile 1': '',
              'Mobile 2': '',
              'Address': '',
              'TC Details': '',
              'Last School': '',
              'Remarks': ''
            }
          ];
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(studentRows), 'Students');

    // 5. Attendance Sheet
    const attendanceRows =
      schoolAttendance.length > 0
        ? schoolAttendance.map(a => ({
            'Date': a.date,
            'Admission No': a.admissionNo,
            'Student Name': a.studentName,
            'Class': a.className,
            'Section': a.section,
            'Status': a.status,
            'Remarks': a.notes || ''
          }))
        : [{ Date: '', 'Admission No': '', 'Student Name': '', Class: '', Section: '', Status: '', Remarks: '' }];
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(attendanceRows), 'Attendance');

    // 6. Fees & Receipts Sheet
    const feeRows =
      schoolFees.length > 0
        ? schoolFees.map(f => ({
            'Receipt No': f.receiptNo,
            'Payment Date': f.paymentDate,
            'Admission No': f.admissionNo,
            'Student Name': f.studentName,
            'Class': f.className,
            'Section': f.section,
            'Fee Type': f.feeType,
            'Total Fee': f.totalAmount,
            'Discount': f.discountAmount || 0,
            'Net Amount': f.netAmount ?? Math.max(0, f.totalAmount - (f.discountAmount || 0)),
            'Paid Amount': f.paidAmount,
            'Balance': Math.max(0, (f.netAmount ?? f.totalAmount) - f.paidAmount),
            'Payment Mode': f.paymentMode,
            'Status': f.status,
            'Remarks': f.remarks || ''
          }))
        : [
            {
              'Receipt No': '',
              'Payment Date': '',
              'Admission No': '',
              'Student Name': '',
              Class: '',
              Section: '',
              'Fee Type': '',
              'Total Fee': 0,
              Discount: 0,
              'Net Amount': 0,
              'Paid Amount': 0,
              Status: '',
              Remarks: ''
            }
          ];
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(feeRows), 'Fees & Receipts');

    // 7. Subjects Settings Sheet
    const subjectRows =
      schoolSubjects.length > 0
        ? schoolSubjects.map(sub => ({
            'Subject Name': sub.name,
            'Class': sub.className,
            'PA1 Max Marks': sub.maxMarksByExam?.PA1 ?? 20,
            'Half Yearly Max Marks': sub.maxMarksByExam?.HALF_YEARLY ?? 80,
            'PA3 Max Marks': sub.maxMarksByExam?.PA3 ?? 20,
            'Annual Max Marks': sub.maxMarksByExam?.ANNUAL ?? 80,
            'Remarks': sub.remarks || ''
          }))
        : [{ 'Subject Name': '', Class: '', 'PA1 Max Marks': 20, 'Half Yearly Max Marks': 80, 'PA3 Max Marks': 20, 'Annual Max Marks': 80, Remarks: '' }];
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(subjectRows), 'Subjects');

    // 8. Exam Results Sheet
    const resultRows =
      schoolExamResults.length > 0
        ? schoolExamResults.map(er => {
            const stu = schoolStudents.find(s => s.id === er.studentId);
            const row: Record<string, string | number> = {
              'Exam': er.examCode,
              'Admission No': stu?.admissionNo || '',
              'Student Name': stu?.name || er.studentId,
              'Class': stu?.className || '',
              'Section': stu?.section || ''
            };
            Object.entries(er.marksBySubject || {}).forEach(([subj, val]) => {
              row[subj] = val;
            });
            row['Remarks'] = er.remarks || '';
            return row;
          })
        : [{ Exam: '', 'Admission No': '', 'Student Name': '', Class: '', Section: '', Remarks: '' }];
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(resultRows), 'Exam Results');

    // 9. Transfer Certificates & Dropouts Sheet
    const tcRows =
      schoolTransferCertificates.length > 0
        ? schoolTransferCertificates.map(tc => ({
            'Record Type': tc.recordType,
            'Sl. No.': tc.serialNo,
            'PEN No.': tc.penNo,
            'Admission No.': tc.admissionNo,
            'Name of Pupil': tc.pupilName,
            "Father's / Guardian's Name": tc.fatherGuardianName,
            'Mother Name': tc.motherName,
            Nationality: tc.nationality,
            'SC/ST Category': tc.scStCategory,
            'First Admission Date & Class': tc.firstAdmissionDateWithClass,
            'DOB (Figures)': tc.dobFigures,
            'DOB (Words)': tc.dobWords,
            'Last Class (Figures)': tc.lastClassFigures,
            'Last Class (Words)': tc.lastClassWords,
            'Last Exam & Result': tc.lastExamWithResult,
            'Whether Failed': tc.whetherFailed,
            'Subjects Studied': tc.subjectsStudied,
            'Qualified For Promotion': tc.qualifiedForPromotion,
            'Promotion To Class': tc.promotionToClass,
            'NCC/Scout/Guide': tc.nccScoutGuide,
            'General Conduct': tc.generalConduct,
            'Reasons For Leaving': tc.reasonForLeaving,
            'Date of Application': tc.dateOfApplication,
            'Date of Issue': tc.dateOfIssue,
            Remarks: tc.remarks
          }))
        : [
            {
              'Record Type': '',
              'Sl. No.': '',
              'PEN No.': '',
              'Admission No.': '',
              'Name of Pupil': '',
              'Reasons For Leaving': ''
            }
          ];
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(tcRows), 'TC & Dropouts');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    const safeSchoolName = (school?.shortCode || school?.name || 'School_ERP')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 30);
    const dateStr = new Date().toISOString().split('T')[0];

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${safeSchoolName}_Backup_${dateStr}.xlsx"`
      }
    });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'digest' in error &&
      (error as { digest?: string }).digest === 'NEXT_PRERENDER_INTERRUPTED'
    ) {
      throw error;
    }
    console.error('XLSX backup error:', error);
    return NextResponse.json({ success: false, error: 'Failed to generate XLSX backup' }, { status: 500 });
  }
}
