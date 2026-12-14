import test from 'node:test';
import assert from 'node:assert/strict';
import { dbStore } from '../services/dbStore';

function setupTwoSchools() {
  dbStore.setActiveUserScope(null);
  dbStore.resetToDefaults();
  const superAdmin = dbStore.getUsers().find((u) => u.role === 'superadmin');
  assert.ok(superAdmin, 'Default superadmin must exist');
  dbStore.setActiveUserScope(superAdmin!);
  dbStore.setActiveCampusId('all');

  const alphaId = dbStore.getCampuses()[0].campus_id;
  const betaOnboarded = dbStore.onboardSchoolTenant({
    campus_id: 'campus_beta_iso',
    name: 'Beta Horizon College',
    code: 'BHC-01',
    campus_type: 'Secondary',
    curriculum_system: 'Cambridge_IGCSE',
    principal_name: 'Dr. K. Tembo',
    phone: '+260977100200',
    email: 'admin@betahorizon.edu',
    address: 'Plot 88 Independence Ave',
    motto: 'Wisdom & Courage',
    academic_year: '2027',
    current_term: 'Term 1 2027',
    admin_username: 'beta_admin_iso',
    admin_password: 'BetaPassword#2027',
    admin_full_name: 'Kabwe Tembo',
  });

  return {
    superAdmin: superAdmin!,
    alphaId,
    betaId: betaOnboarded.campus.campus_id,
    betaAdmin: betaOnboarded.adminUser,
  };
}

test('dbStore SaaS: isolates per-school branding, report columns, result locks, and prevents Primary leakage', () => {
  const { superAdmin, alphaId, betaId, betaAdmin } = setupTwoSchools();

  // Customize Alpha settings, columns, and result locks
  dbStore.setActiveUserScope(superAdmin);
  dbStore.setActiveCampusId(alphaId);
  dbStore.updateSystemInfo({
    school_name: 'Alpha Flagship Academy',
    motto: 'Alpha Only Motto',
    logo_url: 'data:image/png;base64,ALPHA_LOGO',
  });
  dbStore.setReportCardColumns(
    [{ id: 'alpha_col', label: 'Alpha Custom Test', kind: 'assessment', col_id: 'alpha_col' }],
    'Term 1 2026'
  );
  dbStore.updateResultLock(
    { locked_for_teachers: true, locked_for_learners: false, locked_reason: 'Alpha Custom Lock' },
    'Term 1 2026'
  );

  // Verify Beta does NOT inherit Alpha branding, columns, or result locks
  dbStore.setActiveUserScope(betaAdmin);
  const betaSys = dbStore.getSystemInfo();
  const betaSchool = dbStore.getSchoolInfo();
  assert.equal(betaSys.school_name, 'Beta Horizon College');
  assert.notEqual(betaSys.logo_url, 'data:image/png;base64,ALPHA_LOGO', 'Beta must not inherit Primary logo');
  assert.equal(betaSchool.motto, 'Wisdom & Courage');

  const betaCols = dbStore.getReportCardColumns('Term 1 2026');
  assert.equal(
    betaCols.some((c) => c.id === 'alpha_col'),
    false,
    'Beta must not inherit Alpha custom report card columns'
  );

  const betaLock = dbStore.getResultLock('Term 1 2026');
  assert.equal(betaLock.locked_for_teachers, false, 'Alpha teacher lock must not lock Beta teachers');
  assert.equal(betaLock.locked_for_learners, true, 'Alpha learner unlock must not unlock Beta learners');
  assert.notEqual(betaLock.locked_reason, 'Alpha Custom Lock');

  dbStore.setActiveUserScope(null);
  dbStore.resetToDefaults();
});

test('dbStore SaaS: updateAcademicYear and deleteAcademicYear do not wipe or alter other schools', () => {
  const { superAdmin, alphaId, betaId, betaAdmin } = setupTwoSchools();

  dbStore.setActiveUserScope(superAdmin);
  dbStore.setActiveCampusId(alphaId);
  const alphaYear = dbStore.addAcademicYear({
    year_id: 'ay_alpha_2026',
    year_name: '2026',
    current_term: 'Term 1 2026',
    start_date: '2026-01-10',
    end_date: '2026-12-05',
    is_active: true,
    status: 'active',
    campus_id: alphaId,
  });

  dbStore.setActiveUserScope(betaAdmin);
  const betaYear = dbStore.addAcademicYear({
    year_id: 'ay_beta_2027',
    year_name: '2027',
    current_term: 'Term 1 2027',
    start_date: '2027-01-12',
    end_date: '2027-12-04',
    is_active: true,
    status: 'active',
    campus_id: betaId,
  });

  // Update Beta year and attempt cross-tenant delete/update on Alpha year
  const updatedBeta = dbStore.updateAcademicYear(betaYear.year_id, { is_active: true, year_name: '2027-REV' });
  assert.equal(updatedBeta?.year_name, '2027-REV');
  assert.equal(dbStore.updateAcademicYear(alphaYear.year_id, { year_name: 'HIJACKED' }), null);
  assert.equal(dbStore.deleteAcademicYear(alphaYear.year_id), false);

  // Switch back to Alpha and verify Alpha's active academic year is completely intact
  dbStore.setActiveUserScope(superAdmin);
  dbStore.setActiveCampusId(alphaId);
  const alphaYears = dbStore.getAcademicYears();
  const alphaSaved = alphaYears.find((y) => y.year_id === alphaYear.year_id);
  assert.ok(alphaSaved, 'Alpha academic year must still exist after Beta updates');
  assert.equal(alphaSaved!.is_active, true, 'Alpha active year must stay active when Beta updates its own year');
  assert.equal(alphaSaved!.year_name, '2026');

  // Deleting Beta year as Beta admin removes only Beta's year
  dbStore.setActiveUserScope(betaAdmin);
  assert.equal(dbStore.deleteAcademicYear(betaYear.year_id), true);

  dbStore.setActiveUserScope(superAdmin);
  dbStore.setActiveCampusId(alphaId);
  assert.ok(dbStore.getAcademicYears().some((y) => y.year_id === alphaYear.year_id));

  dbStore.setActiveUserScope(null);
  dbStore.resetToDefaults();
});

test('dbStore SaaS: admission numbers, bulkImportStudents, clearEnteredResults, and mark recalculation are tenant-scoped', () => {
  const { superAdmin, alphaId, betaId, betaAdmin } = setupTwoSchools();

  dbStore.setActiveUserScope(superAdmin);
  dbStore.setActiveCampusId(alphaId);
  const alphaClass = dbStore.addClass({
    class_name: 'Grade 10',
    section: 'East',
    capacity: 40,
    campus_id: alphaId,
  });
  const alphaStudent = dbStore.addStudent({
    first_name: 'Mutale',
    last_name: 'Banda',
    gender: 'Female',
    dob: '2010-05-05',
    class_id: alphaClass.class_id,
    admission_no: 'SHARED-2026-001',
  });
  dbStore.saveSubjectScoresBatch([
    {
      student_id: alphaStudent.student_id,
      subject_name: 'MATHEMATICS',
      term: 'Term 1 2026',
      did_not_sit: false,
      assessment_scores: { test_1: 78, test_2: 82, end_of_term: 85 },
      final_score: 82,
    },
  ]);

  // Beta should be allowed to bulk import a pupil with the SAME admission_no in its own school
  dbStore.setActiveUserScope(betaAdmin);
  const betaClass = dbStore.addClass({
    class_name: 'Form 1',
    section: 'North',
    capacity: 35,
  });
  assert.equal(betaClass.campus_id, betaId);

  const importRes = dbStore.bulkImportStudents([
    {
      first_name: 'Chileshe',
      last_name: 'Mwape',
      admission_no: 'SHARED-2026-001',
      gender: 'Male',
      dob: '2011-04-02',
      class_id: betaClass.class_id,
    },
  ]);
  assert.equal(importRes.success, true);
  assert.equal(importRes.count, 1);
  assert.equal(importRes.imported[0].campus_id, betaId);

  // Duplicate inside SAME Beta tenant across another class must fail
  const betaClass2 = dbStore.addClass({
    class_name: 'Form 2',
    section: 'South',
    capacity: 35,
  });
  const dupRes = dbStore.bulkImportStudents([
    {
      first_name: 'Duplicate',
      last_name: 'Learner',
      admission_no: 'SHARED-2026-001',
      gender: 'Female',
      dob: '2011-06-06',
      class_id: betaClass2.class_id,
    },
  ]);
  assert.equal(dupRes.count, 0);
  assert.ok(dupRes.errors.length > 0);

  // Save a score for Beta student, then clearEnteredResults across 'term' as Beta Admin
  const betaStudentId = importRes.imported[0].student_id;
  dbStore.saveSubjectScoresBatch([
    {
      student_id: betaStudentId,
      subject_name: 'MATHEMATICS',
      term: 'Term 1 2026',
      did_not_sit: false,
      assessment_scores: { test_1: 60, test_2: 65, end_of_term: 70 },
      final_score: 66,
    },
  ]);

  const cleared = dbStore.clearEnteredResults({
    term: 'Term 1 2026',
    scope: 'term',
  });
  assert.ok(cleared.subjectScoreCount >= 1);

  // Alpha student's scores MUST be completely untouched
  dbStore.setActiveUserScope(superAdmin);
  dbStore.setActiveCampusId(alphaId);
  const alphaScores = dbStore.getStudentSubjectScores(alphaStudent.student_id, 'Term 1 2026');
  assert.equal(alphaScores.length, 1, 'Clearing Beta results must not touch Alpha scores');
  assert.equal(alphaScores[0].final_score, 82);

  // Admission number generator isolates per school
  const alphaNextAdm = dbStore.generateAdmissionNumber('2026', 0, alphaId);
  const betaNextAdm = dbStore.generateAdmissionNumber('2026', 0, betaId);
  assert.notEqual(alphaNextAdm, '', 'Must generate admission number');
  assert.notEqual(betaNextAdm, '', 'Must generate admission number for beta');

  dbStore.setActiveUserScope(null);
  dbStore.resetToDefaults();
});

test('dbStore SaaS: timetable conflicts, password resets, and entity CRUD reject cross-tenant access', () => {
  const { superAdmin, alphaId, betaId, betaAdmin } = setupTwoSchools();

  dbStore.setActiveUserScope(superAdmin);
  dbStore.setActiveCampusId(alphaId);
  const alphaClass = dbStore.addClass({ class_name: 'Grade 11', section: 'A', capacity: 35, campus_id: alphaId });
  const alphaStudent = dbStore.addStudent({
    first_name: 'Alpha',
    last_name: 'Pupil',
    gender: 'Male',
    dob: '2009-03-03',
    class_id: alphaClass.class_id,
    username: 'alpha_pupil_iso',
  });
  // Timetable entry in Alpha using room "Lab 1" on Monday P1
  dbStore.addTimetableEntry({
    class_id: alphaClass.class_id,
    day_of_week: 'Monday',
    period_number: 1,
    start_time: '07:30',
    end_time: '08:10',
    subject: 'PHYSICS',
    room: 'Lab 1',
    teacher_id: 99,
    campus_id: alphaId,
  } as any);

  const alphaReset = dbStore.submitLocalPasswordResetRequest({
    identifier: 'alpha_pupil_iso',
    source: 'login_portal',
    reason: 'Lost password',
    campusId: alphaId,
  });
  assert.equal(alphaReset.success, true);

  // Switch to Beta Admin
  dbStore.setActiveUserScope(betaAdmin);
  const betaClass = dbStore.addClass({ class_name: 'Form 2', section: 'Lab 1', capacity: 30 });
  dbStore.addTimetableEntry({
    class_id: betaClass.class_id,
    day_of_week: 'Monday',
    period_number: 1,
    start_time: '07:30',
    end_time: '08:10',
    subject: 'CHEMISTRY',
    room: 'Lab 1',
    teacher_id: 99,
    campus_id: betaId,
  } as any);

  // Cross-school timetable must not report false conflict
  const betaConflicts = dbStore.getTimetableConflicts();
  assert.equal(betaConflicts.length, 0, 'Same room/teacher id across separate schools must not conflict');

  // Cross-tenant mutations must be blocked for Beta Admin
  assert.equal(dbStore.updateStudent(alphaStudent.student_id, { first_name: 'Hacked' }), null);
  dbStore.deleteStudent(alphaStudent.student_id);
  const delClassRes = dbStore.deleteClass(alphaClass.class_id);
  assert.equal(delClassRes.success, false);
  const delBetaSelf = dbStore.deleteUser(betaAdmin.id);
  assert.equal(delBetaSelf.success, false, 'Cannot delete sole admin of tenant');

  const resolveCrossReset = dbStore.resolvePasswordResetRequestLocal(
    alphaReset.request!.request_id,
    'approve',
    'NewPass#123'
  );
  assert.equal(resolveCrossReset.success, false, 'Beta Admin cannot resolve Alpha password reset request');

  // Verify Alpha student still exists intact
  dbStore.setActiveUserScope(superAdmin);
  dbStore.setActiveCampusId(alphaId);
  const stillThere = dbStore.getStudents().find((s) => s.student_id === alphaStudent.student_id);
  assert.ok(stillThere, 'Alpha student must not be deleted by Beta admin');
  assert.equal(stillThere!.first_name, 'Alpha');

  dbStore.setActiveUserScope(null);
  dbStore.resetToDefaults();
});

test('dbStore crest governance: only superadmin can remove or clear the logo crest', () => {
  const { superAdmin, betaId, betaAdmin } = setupTwoSchools();

  // Superadmin sets a custom logo crest on Beta
  dbStore.setActiveUserScope(superAdmin);
  dbStore.setActiveCampusId(betaId);
  dbStore.updateSystemInfo({ logo_url: 'data:image/png;base64,BETA_CREST' });
  assert.equal(dbStore.getSystemInfo().logo_url, 'data:image/png;base64,BETA_CREST');
  assert.equal(dbStore.getSystemInfo().logo_removed, false);

  // Non-superadmin (campus admin) cannot remove the crest or clear logo_url to empty
  dbStore.setActiveUserScope(betaAdmin);
  const denyRemove = dbStore.removeLogoCrest(betaId);
  assert.equal(denyRemove.success, false);
  dbStore.updateSystemInfo({ logo_url: '', logo_removed: true });
  dbStore.updateCampus(betaId, { logo_url: '', logo_removed: true });
  assert.equal(dbStore.getSystemInfo().logo_url, 'data:image/png;base64,BETA_CREST');
  assert.equal(dbStore.getSystemInfo().logo_removed, false);

  // Superadmin CAN remove the logo crest and later restore it
  dbStore.setActiveUserScope(superAdmin);
  dbStore.setActiveCampusId(betaId);
  const allowRemove = dbStore.removeLogoCrest(betaId);
  assert.equal(allowRemove.success, true);
  assert.equal(dbStore.getSystemInfo().logo_url, '');
  assert.equal(dbStore.getSystemInfo().logo_removed, true);

  const allowRestore = dbStore.restoreLogoCrest(betaId);
  assert.equal(allowRestore.success, true);
  assert.equal(dbStore.getSystemInfo().logo_removed, false);

  dbStore.setActiveUserScope(null);
  dbStore.resetToDefaults();
});

