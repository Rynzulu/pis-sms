import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type http from 'http';
import type { AddressInfo } from 'net';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ryn-saas-test-'));
process.env.RYN_NO_LISTEN = '1';
process.env.DATA_DIR = tmpDir;
process.env.RYN_SESSION_SECRET = 'test-secret-for-multi-tenant-suite-only';

let server: http.Server;
let baseUrl = '';
let appMod: typeof import('../../server.ts');

async function apiJson(
  endpoint: string,
  options: { method?: string; token?: string; body?: any } = {}
): Promise<{ status: number; data: any }> {
  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: options.method || 'GET',
    headers: {
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

before(async () => {
  appMod = await import('../../server.ts');
  await new Promise<void>((resolve) => {
    server = appMod.app.listen(0, '127.0.0.1', () => {
      appMod.attachLiveClassroomSignaling(server, appMod.app);
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function buildInitialTestState() {
  return {
    campuses: [
      {
        campus_id: 'campus_alpha',
        name: 'Alpha Primary Flagship',
        code: 'ALPHA-01',
        campus_type: 'Secondary',
        curriculum_system: 'National_9_Point',
        principal_name: 'Mrs. Alpha Head',
        phone: '+260977000111',
        email: 'alpha@school.edu',
        address: 'Alpha Plot 1',
        total_capacity: 500,
        status: 'active',
        description: 'Primary School',
        motto: 'Alpha Flagship Motto',
        academic_year: '2026',
        current_term: 'Term 1 2026',
        has_boarding_service: true,
        has_meal_card_service: true,
        has_transport_service: true,
      },
    ],
    system_info: {
      school_name: 'Alpha Primary Flagship',
      motto: 'Alpha Flagship Motto',
      logo_url: 'data:image/png;base64,ALPHA_SECRET_LOGO',
      academic_year: '2026',
      current_term: 'Term 1 2026',
    },
    finance_settings: {
      bank_name: 'Alpha Bank Secret',
      account_number: '99999999',
      momo_merchant_code: 'ALPHA-MOMO',
    },
    grading_policies: [
      { policy_id: 'gp_alpha', class_id: 101, grade: '1', min_score: 80, max_score: 100, campus_id: 'campus_alpha' },
    ],
    users: [
      {
        id: 1,
        username: 'superadmin',
        email: 'super@ryn.edu',
        role: 'superadmin',
        password_hash: 'SuperPass#2026',
        campus_id: 'all',
        privileges: { full_name: 'Platform Owner', can_manage_all_schools: true },
      },
      {
        id: 2,
        username: 'alpha_admin',
        email: 'admin@alpha.edu',
        role: 'admin',
        password_hash: 'AlphaPass#2026',
        campus_id: 'campus_alpha',
        privileges: { full_name: 'Alpha Admin', can_manage_all_schools: false },
      },
    ],
    classes: [
      {
        class_id: 101,
        class_name: 'Grade 10',
        section: 'A',
        capacity: 40,
        campus_id: 'campus_alpha',
      },
    ],
    students: [
      {
        student_id: 1001,
        first_name: 'Chanda',
        last_name: 'Alpha',
        admission_no: 'ALPHA-2026-001',
        class_id: 101,
        campus_id: 'campus_alpha',
        parent_phone: '0977111222',
      },
    ],
    student_remarks: {
      remarks_1001_Term1: { class_teacher: 'Alpha private remark' },
    },
    fees: [
      {
        fee_id: 5001,
        student_id: 1001,
        title: 'Alpha Tuition',
        total_amount: 3000,
        paid_amount: 500,
        status: 'partial',
        campus_id: 'campus_alpha',
      },
    ],
    mobile_money_verifications: [
      {
        verification_id: 'mm_alpha_1',
        student_id: 1001,
        fee_id: 5001,
        channel: 'MTN Mobile Money',
        reference_no: 'TX-ALPHA-1',
        amount_paid: 500,
        status: 'pending_review',
        campus_id: 'campus_alpha',
      },
    ],
    password_reset_requests: [
      {
        request_id: 'pwr_alpha_1',
        user_id: 2,
        username: 'alpha_admin',
        campus_id: 'campus_alpha',
        status: 'pending',
        requested_at: '2026-05-01T09:00:00Z',
      },
    ],
    fee_transactions: [],
  };
}

test('HTTP SaaS isolation: onboarding, tenant-scoped login, pull/push isolation, and cross-tenant endpoint blocks', async () => {
  appMod.resetServerStateForTest(buildInitialTestState(), true);

  // 1. Login as Superadmin
  const superLogin = await apiJson('/api/node-auth/login', {
    method: 'POST',
    body: { username: 'superadmin', password: 'SuperPass#2026' },
  });
  assert.equal(superLogin.status, 200);
  const superToken = superLogin.data.token as string;
  assert.ok(superToken);

  // 2. Superadmin onboards School Beta with isolated finance & branding
  const onboardRes = await apiJson('/api/node-tenants/onboard', {
    method: 'POST',
    token: superToken,
    body: {
      name: 'Beta Horizon School',
      code: 'BETA-02',
      campus_type: 'Secondary',
      curriculum_system: 'Cambridge_IGCSE',
      motto: 'Beta Independent Motto',
      admin_username: 'beta_admin',
      admin_password: 'BetaPass#2026',
      admin_full_name: 'Beta Principal',
      currency_code: 'USD',
      currency_symbol: '$',
    },
  });
  assert.equal(onboardRes.status, 200);
  assert.equal(onboardRes.data.success, true);
  const betaId = onboardRes.data.campus.campus_id as string;
  assert.ok(betaId && betaId !== 'campus_alpha');

  // Login fails if Alpha admin picks Beta school portal on login screen
  const wrongTenantLogin = await apiJson('/api/node-auth/login', {
    method: 'POST',
    body: { username: 'alpha_admin', password: 'AlphaPass#2026', campus_id: betaId },
  });
  assert.equal(wrongTenantLogin.status, 401);

  // Login succeeds when Beta admin selects Beta portal
  const betaLogin = await apiJson('/api/node-auth/login', {
    method: 'POST',
    body: { username: 'beta_admin', password: 'BetaPass#2026', campus_id: betaId },
  });
  assert.equal(betaLogin.status, 200);
  const betaToken = betaLogin.data.token as string;
  assert.ok(betaToken);

  // 3. Beta Admin cannot onboard, update, or delete tenants (403)
  const unauthOnboard = await apiJson('/api/node-tenants/onboard', {
    method: 'POST',
    token: betaToken,
    body: { name: 'Rogue', code: 'ROGUE', admin_username: 'rogue', admin_password: 'Password123' },
  });
  assert.equal(unauthOnboard.status, 403);

  const unauthUpdate = await apiJson('/api/node-tenants/campus_alpha', {
    method: 'PUT',
    token: betaToken,
    body: { name: 'Hacked Alpha' },
  });
  assert.equal(unauthUpdate.status, 403);

  const unauthDel = await apiJson(`/api/node-tenants/${betaId}`, {
    method: 'DELETE',
    token: betaToken,
  });
  assert.equal(unauthDel.status, 403);

  // Superadmin cannot delete primary flagship school (400)
  const delPrimary = await apiJson('/api/node-tenants/campus_alpha', {
    method: 'DELETE',
    token: superToken,
  });
  assert.equal(delPrimary.status, 400);

  // 4. Beta pull returns clean isolated state — NO Alpha students, remarks, finance credentials, or Primary logo
  const betaPull = await apiJson('/api/node-sync/pull', { token: betaToken });
  assert.equal(betaPull.status, 200);
  const pullData = betaPull.data.data;
  assert.equal(pullData.students.length, 0, 'Beta pull must contain 0 Alpha students');
  assert.equal(pullData.classes.length, 0, 'Beta pull must contain 0 Alpha classes');
  assert.equal(pullData.fees.length, 0, 'Beta pull must contain 0 Alpha fees');
  assert.equal(Object.keys(pullData.student_remarks || {}).length, 0, 'Beta pull must not leak Alpha remarks');
  assert.equal(
    (pullData.users || []).some((u: any) => u.username === 'alpha_admin' || u.role === 'superadmin'),
    false,
    'Beta pull must exclude Alpha users and superadmin'
  );
  assert.equal(pullData.system_info.school_name, 'Beta Horizon School');
  assert.notEqual(pullData.system_info.logo_url, 'data:image/png;base64,ALPHA_SECRET_LOGO');
  assert.equal(
    pullData.finance_settings?.bank_name || '',
    '',
    'Beta pull must not inherit Primary Alpha bank_name / finance_settings'
  );
  assert.equal((pullData.grading_policies || []).length, 0, 'Beta must not inherit Alpha grading_policies');

  // 5. Beta push attempting to overwrite/tombstone Alpha student & Alpha remark must be blocked/ignored
  const hostilePush = await apiJson('/api/node-sync/push', {
    method: 'POST',
    token: betaToken,
    body: {
      classes: [{ class_id: 201, class_name: 'Form 1', section: 'B', capacity: 35, campus_id: 'campus_alpha' }],
      students: [
        { student_id: 1001, first_name: 'Tampered', last_name: 'Alpha', class_id: 101, _deleted: true },
        { student_id: 2001, first_name: 'Bwalya', last_name: 'Beta', class_id: 201, admission_no: 'BETA-001' },
      ],
      student_remarks: {
        remarks_1001_Term1: { class_teacher: 'OVERWRITTEN BY BETA' },
        remarks_2001_Term1: { class_teacher: 'Legit Beta remark' },
      },
    },
  });
  assert.equal(hostilePush.status, 200);

  // Pull as Alpha admin and verify Alpha student & remark were NEVER touched or deleted
  const alphaLogin = await apiJson('/api/node-auth/login', {
    method: 'POST',
    body: { username: 'alpha_admin', password: 'AlphaPass#2026', campus_id: 'campus_alpha' },
  });
  const alphaToken = alphaLogin.data.token as string;
  const alphaPull = await apiJson('/api/node-sync/pull', { token: alphaToken });
  assert.equal(alphaPull.data.data.students.length, 1);
  assert.equal(alphaPull.data.data.students[0].first_name, 'Chanda');
  assert.equal(alphaPull.data.data.students[0]._deleted, undefined);
  assert.equal(alphaPull.data.data.student_remarks.remarks_1001_Term1.class_teacher, 'Alpha private remark');

  // 6. Cross-tenant endpoint blocks (403 / 400)
  const crossReset = await apiJson('/api/node-auth/resolve-reset-request', {
    method: 'POST',
    token: betaToken,
    body: { request_id: 'pwr_alpha_1', action: 'approve', new_password: 'NewPassword#123' },
  });
  assert.equal(crossReset.status, 403);

  const crossSetPwd = await apiJson('/api/node-auth/admin-set-password', {
    method: 'POST',
    token: betaToken,
    body: { target_user_id: 2, new_password: 'HijackedPassword#123' },
  });
  assert.equal(crossSetPwd.status, 403);

  const crossVerifyMomo = await apiJson('/api/node-finance/verify-mobile-money', {
    method: 'POST',
    token: betaToken,
    body: {
      student_id: 1001,
      fee_id: 5001,
      channel: 'MTN Mobile Money',
      reference_no: 'TX-HIJACK-1',
      payer_phone: '0977111222',
      amount: 200,
    },
  });
  assert.equal(crossVerifyMomo.status, 403);

  const crossConfirmMomo = await apiJson('/api/node-finance/confirm-pending-momo', {
    method: 'POST',
    token: betaToken,
    body: { verification_id: 'mm_alpha_1', decision: 'approve' },
  });
  assert.equal(crossConfirmMomo.status, 403);

  const crossStkPush = await apiJson('/api/node-finance/momo-stk-push', {
    method: 'POST',
    token: betaToken,
    body: {
      student_id: 1001,
      fee_id: 5001,
      channel: 'MTN Mobile Money',
      phone_number: '0977111222',
      amount: 100,
    },
  });
  assert.equal(crossStkPush.status, 403);

  // SQL inspection query scoped to Beta returns 0 Alpha students (Beta has only student_id=2001)
  const betaQuery = await apiJson('/api/node-sync/query', {
    method: 'POST',
    token: betaToken,
    body: { query: 'SELECT * FROM students;' },
  });
  assert.equal(betaQuery.status, 200);
  assert.equal(betaQuery.data.rows.length, 1);
  assert.equal(betaQuery.data.rows[0].student_id, 2001);

  // Public admission inquiry rejects class_id belonging to Alpha when campus_id is Beta
  const crossAdmission = await apiJson('/api/node-public/admission-inquiry', {
    method: 'POST',
    body: {
      first_name: 'Mulenga',
      last_name: 'Test',
      gender: 'Female',
      dob: '2011-01-01',
      applying_class_id: 101,
      guardian_name: 'Parent Test',
      guardian_phone: '0977999888',
      campus_id: betaId,
    },
  });
  assert.equal(crossAdmission.status, 400);

  // Superadmin updates & cleans up Beta tenant via PUT and DELETE
  const updateRes = await apiJson(`/api/node-tenants/${betaId}`, {
    method: 'PUT',
    token: superToken,
    body: { name: 'Beta Horizon Senior', code: 'BETA-02' },
  });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.data.campus.name, 'Beta Horizon Senior');

  const delBetaRes = await apiJson(`/api/node-tenants/${betaId}`, {
    method: 'DELETE',
    token: superToken,
  });
  assert.equal(delBetaRes.status, 200);
  assert.equal(delBetaRes.data.success, true);
});

test('live classroom enforces class scope, waiting-room admission, and WebRTC signaling relay', async () => {
  const teacherPass = 'TeacherLive#2026';
  const studentAPass = 'StudentALive#2026';
  const studentBPass = 'StudentBLive#2026';

  appMod.resetServerStateForTest(
    {
      campuses: [
        {
          campus_id: 'campus_alpha',
          name: 'Alpha School',
          code: 'ALPHA-01',
          campus_type: 'Secondary',
          curriculum_system: 'National_9_Point',
          status: 'active',
        },
      ],
      classes: [
        { class_id: 101, class_name: 'Grade 10', section: 'A', capacity: 40, campus_id: 'campus_alpha' },
        { class_id: 102, class_name: 'Grade 10', section: 'B', capacity: 40, campus_id: 'campus_alpha' },
      ],
      students: [
        {
          student_id: 1001,
          admission_no: 'A-1001',
          first_name: 'Lombe',
          last_name: 'Banda',
          class_id: 101,
          campus_id: 'campus_alpha',
        },
        {
          student_id: 1002,
          admission_no: 'B-1002',
          first_name: 'Chileshe',
          last_name: 'Phiri',
          class_id: 102,
          campus_id: 'campus_alpha',
        },
      ],
      teachers: [
        {
          teacher_id: 10,
          first_name: 'Mwila',
          last_name: 'Tembo',
          subject_specialization: 'Physics',
          campus_id: 'campus_alpha',
        },
      ],
      users: [
        {
          id: 20,
          username: 'teacher_live',
          email: 'teacher@alpha.edu',
          role: 'teacher',
          teacher_id: 10,
          password_hash: teacherPass,
          campus_id: 'campus_alpha',
          privileges: { full_name: 'Mr. Mwila Tembo' },
        },
        {
          id: 21,
          username: 'pupil_a',
          email: 'a@alpha.edu',
          role: 'student',
          student_id: 1001,
          password_hash: studentAPass,
          campus_id: 'campus_alpha',
          privileges: { full_name: 'Lombe Banda' },
        },
        {
          id: 22,
          username: 'pupil_b',
          email: 'b@alpha.edu',
          role: 'student',
          student_id: 1002,
          password_hash: studentBPass,
          campus_id: 'campus_alpha',
          privileges: { full_name: 'Chileshe Phiri' },
        },
      ],
      live_lessons: [
        {
          lesson_id: 'live_phys_10a',
          room_code: 'PHYS-10A',
          title: 'Kinematics Lab',
          subject: 'Physics',
          class_id: 101,
          class_name: 'Grade 10 A',
          meeting_type: 'class_lesson',
          teacher_id: 10,
          teacher_name: 'Mr. Mwila Tembo',
          scheduled_date: '2026-12-15',
          start_time: '09:00',
          duration_minutes: 45,
          provider: 'built_in_webrtc',
          status: 'live',
          campus_id: 'campus_alpha',
        },
      ],
      live_lesson_join_requests: [],
    },
    true
  );

  const loginTeacher = await apiJson('/api/node-auth/login', {
    method: 'POST',
    body: { username: 'teacher_live', password: teacherPass, campus_id: 'campus_alpha' },
  });
  const loginPupilA = await apiJson('/api/node-auth/login', {
    method: 'POST',
    body: { username: 'pupil_a', password: studentAPass, campus_id: 'campus_alpha' },
  });
  const loginPupilB = await apiJson('/api/node-auth/login', {
    method: 'POST',
    body: { username: 'pupil_b', password: studentBPass, campus_id: 'campus_alpha' },
  });
  assert.equal(loginTeacher.status, 200);
  assert.equal(loginPupilA.status, 200);
  assert.equal(loginPupilB.status, 200);

  const teacherToken = loginTeacher.data.token as string;
  const pupilAToken = loginPupilA.data.token as string;
  const pupilBToken = loginPupilB.data.token as string;

  // 1. Teacher opens the live classroom
  const teacherJoin = await apiJson('/api/node-live/signal', {
    method: 'POST',
    token: teacherToken,
    body: {
      connId: 't_conn_1',
      type: 'room:join',
      lessonId: 'live_phys_10a',
      displayName: 'Mr. Mwila Tembo',
      micEnabled: true,
      camEnabled: true,
    },
  });
  assert.equal(teacherJoin.status, 200);
  const teacherInit = teacherJoin.data.events.find((e: any) => e.type === 'room:init');
  assert.ok(teacherInit, 'Teacher must receive room:init immediately');
  const teacherPeerId = teacherInit.selfPeerId as string;

  // 2. Pupil B (from Grade 10 B, NOT 10 A) must be blocked from joining the customized Grade 10 A lesson
  const pupilBJoin = await apiJson('/api/node-live/signal', {
    method: 'POST',
    token: pupilBToken,
    body: {
      connId: 'pb_conn_1',
      type: 'room:join',
      lessonId: 'live_phys_10a',
      displayName: 'Chileshe Phiri',
      micEnabled: true,
      camEnabled: true,
    },
  });
  assert.equal(pupilBJoin.status, 200);
  const pupilBErr = pupilBJoin.data.events.find((e: any) => e.type === 'error');
  assert.ok(pupilBErr, 'Pupil from another class must be rejected');
  assert.match(String(pupilBErr.message), /only open to pupils enrolled in Grade 10 A/i);

  // 3. Pupil A (enrolled in Grade 10 A) must enter waiting room (room:waiting_approval), NOT room:init
  const pupilAJoin = await apiJson('/api/node-live/signal', {
    method: 'POST',
    token: pupilAToken,
    body: {
      connId: 'pa_conn_1',
      type: 'room:join',
      lessonId: 'live_phys_10a',
      displayName: 'Lombe Banda',
      micEnabled: true,
      camEnabled: true,
    },
  });
  assert.equal(pupilAJoin.status, 200);
  assert.ok(
    pupilAJoin.data.events.some((e: any) => e.type === 'room:waiting_approval'),
    'Pupil in class must wait for teacher admission when require_join_approval is defaulted'
  );
  assert.equal(
    pupilAJoin.data.events.some((e: any) => e.type === 'room:init'),
    false,
    'Pupil must not enter room before teacher approval'
  );

  // Teacher polls events and sees join_request:updated with Lombe Banda
  const teacherWaitPoll = await apiJson('/api/node-live/events?connId=t_conn_1', { token: teacherToken });
  assert.equal(teacherWaitPoll.status, 200);
  const waitUpdate = teacherWaitPoll.data.events.find((e: any) => e.type === 'join_request:updated');
  assert.ok(waitUpdate, 'Teacher must receive live waiting list update');
  assert.equal(waitUpdate.waitingRequests.length, 1);
  assert.equal(waitUpdate.waitingRequests[0].userId, 21);

  // 4. Teacher approves Pupil A -> Pupil A receives decision + room:init -> exchanges WebRTC offer/answer
  const teacherApprove = await apiJson('/api/node-live/signal', {
    method: 'POST',
    token: teacherToken,
    body: {
      connId: 't_conn_1',
      type: 'join_request:review',
      targetUserId: 21,
      decision: 'approved',
    },
  });
  assert.equal(teacherApprove.status, 200);
  const joinedEv = teacherApprove.data.events.find((e: any) => e.type === 'participant:joined');
  assert.ok(joinedEv, 'Teacher should see participant:joined upon admission');

  const pupilAPoll = await apiJson('/api/node-live/events?connId=pa_conn_1', { token: pupilAToken });
  assert.equal(pupilAPoll.status, 200);
  const decisionEv = pupilAPoll.data.events.find((e: any) => e.type === 'join_request:decision');
  const pupilAInit = pupilAPoll.data.events.find((e: any) => e.type === 'room:init');
  assert.equal(decisionEv?.decision, 'approved');
  assert.ok(pupilAInit, 'Approved pupil must receive room:init automatically');
  const pupilAPeerId = pupilAInit.selfPeerId as string;

  // Pupil sends WebRTC offer to teacher -> Teacher receives webrtc:offer with fromPeerId === pupilAPeerId
  const offerRes = await apiJson('/api/node-live/signal', {
    method: 'POST',
    token: pupilAToken,
    body: {
      connId: 'pa_conn_1',
      type: 'webrtc:offer',
      targetPeerId: teacherPeerId,
      sdp: { type: 'offer', sdp: 'v=0\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\n' },
    },
  });
  assert.equal(offerRes.status, 200);

  const teacherOfferPoll = await apiJson('/api/node-live/events?connId=t_conn_1', { token: teacherToken });
  const relayedOffer = teacherOfferPoll.data.events.find((e: any) => e.type === 'webrtc:offer');
  assert.ok(relayedOffer, 'Teacher must receive WebRTC SDP offer');
  assert.equal(relayedOffer.fromPeerId, pupilAPeerId);

  // Teacher also receives student-activity HTTP join request notifications cleanly
  const activityReq = await apiJson('/api/node-sync/student-activity', {
    method: 'POST',
    token: pupilAToken,
    body: {
      live_lesson_join_requests: [
        {
          request_id: 'ljr_http_test',
          lesson_id: 'live_phys_10a',
          user_id: 21,
          student_id: 1001,
          student_name: 'Lombe Banda',
          requester_name: 'Lombe Banda',
          requester_role: 'student',
          class_id: 101,
          status: 'pending',
          requested_at: new Date().toISOString(),
        },
      ],
    },
  });
  assert.equal(activityReq.status, 200);

  const teacherActivityPoll = await apiJson('/api/node-live/events?connId=t_conn_1', { token: teacherToken });
  assert.ok(
    teacherActivityPoll.data.events.some((e: any) => e.type === 'join_request:updated'),
    'HTTP student-activity join request must notify active classroom host'
  );
});

test('Server crest governance: logo crest only disappears if removed by superadmin', async () => {
  appMod.resetServerStateForTest(buildInitialTestState());

  // Alpha admin attempts to clear Alpha's logo_url and set logo_removed=true via sync push
  const alphaLogin = await apiJson('/api/node-auth/login', {
    method: 'POST',
    body: { username: 'alpha_admin', password: 'AlphaPass#2026', campus_id: 'campus_alpha' },
  });
  assert.equal(alphaLogin.status, 200);
  const alphaToken = alphaLogin.data.token as string;

  const nonSuperPush = await apiJson('/api/node-sync/push', {
    method: 'POST',
    token: alphaToken,
    body: {
      system_info: {
        school_name: 'Alpha Primary Flagship',
        logo_url: '',
        logo_removed: true,
      },
    },
  });
  assert.equal(nonSuperPush.status, 200);

  // Public branding must STILL retain Alpha's crest and logo_removed === false
  const brandingAfterAdminAttempt = await apiJson('/api/node-sync/branding?campus_id=campus_alpha');
  assert.equal(brandingAfterAdminAttempt.status, 200);
  assert.equal(brandingAfterAdminAttempt.data.system_info.logo_url, 'data:image/png;base64,ALPHA_SECRET_LOGO');
  assert.equal(brandingAfterAdminAttempt.data.system_info.logo_removed, false);

  // Superadmin removes Alpha's logo crest -> branding now reflects logo_removed === true and empty logo_url
  const superLogin = await apiJson('/api/node-auth/login', {
    method: 'POST',
    body: { username: 'superadmin', password: 'SuperPass#2026' },
  });
  assert.equal(superLogin.status, 200);
  const superToken = superLogin.data.token as string;

  const superRemove = await apiJson('/api/node-tenants/campus_alpha', {
    method: 'PUT',
    token: superToken,
    body: { logo_removed: true },
  });
  assert.equal(superRemove.status, 200);

  const brandingAfterSuperRemove = await apiJson('/api/node-sync/branding?campus_id=campus_alpha');
  assert.equal(brandingAfterSuperRemove.status, 200);
  assert.equal(brandingAfterSuperRemove.data.system_info.logo_url, '');
  assert.equal(brandingAfterSuperRemove.data.system_info.logo_removed, true);
});


