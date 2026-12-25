<?php
/**
 * RYN School Management System
 * Live MySQL Synchronization & Diagnostic API
 * SECURED: Requires authenticated staff/admin PHP session or configured ADMIN_API_KEY.
 */

require_once __DIR__ . '/../config/AuthHelper.php';
require_once __DIR__ . '/../config/Database.php';

sendApiHeaders('GET, POST, OPTIONS');

$action = $_GET['action'] ?? 'ping';
$staffRoles = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher'];
$adminRoles = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher'];

function ensureSnapshotTable(PDO $db): void {
    $db->exec("CREATE TABLE IF NOT EXISTS school_state_snapshots (
        id TINYINT UNSIGNED PRIMARY KEY,
        state_json LONGTEXT NOT NULL,
        updated_at DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
}

function normalizePullRows(string $tableKey, array $rows): array {
    foreach ($rows as &$r) {
        if (!is_array($r)) continue;
        switch ($tableKey) {
            case 'users':
                if (isset($r['id'])) $r['id'] = (int)$r['id'];
                if (!empty($r['privileges']) && is_string($r['privileges'])) {
                    $decoded = json_decode($r['privileges'], true);
                    $r['privileges'] = is_array($decoded) ? $decoded : null;
                }
                break;
            case 'campuses':
            case 'hostel_blocks':
                if (isset($r['total_capacity'])) $r['total_capacity'] = (int)$r['total_capacity'];
                if (isset($r['total_rooms'])) $r['total_rooms'] = (int)$r['total_rooms'];
                break;
            case 'classes':
                if (isset($r['class_id'])) $r['class_id'] = (int)$r['class_id'];
                if (isset($r['capacity'])) $r['capacity'] = (int)$r['capacity'];
                if (isset($r['class_teacher_id']) && $r['class_teacher_id'] !== null && $r['class_teacher_id'] !== '') {
                    $r['class_teacher_id'] = (int)$r['class_teacher_id'];
                }
                break;
            case 'teachers':
                if (isset($r['teacher_id'])) $r['teacher_id'] = (int)$r['teacher_id'];
                if (isset($r['user_id'])) $r['user_id'] = (int)$r['user_id'];
                break;
            case 'students':
                if (isset($r['student_id'])) $r['student_id'] = (int)$r['student_id'];
                if (isset($r['user_id'])) $r['user_id'] = (int)$r['user_id'];
                $r['class_id'] = (isset($r['class_id']) && $r['class_id'] !== '' && $r['class_id'] !== null) ? (int)$r['class_id'] : null;
                $r['parent_id'] = (isset($r['parent_id']) && $r['parent_id'] !== '' && $r['parent_id'] !== null) ? (int)$r['parent_id'] : null;
                break;
            case 'attendance':
                if (isset($r['attendance_id'])) $r['attendance_id'] = (int)$r['attendance_id'];
                if (isset($r['student_id'])) $r['student_id'] = (int)$r['student_id'];
                break;
            case 'marks':
                if (isset($r['mark_id'])) $r['mark_id'] = (int)$r['mark_id'];
                if (isset($r['student_id'])) $r['student_id'] = (int)$r['student_id'];
                if (isset($r['score'])) $r['score'] = (float)$r['score'];
                if (isset($r['max_score'])) $r['max_score'] = (float)$r['max_score'];
                break;
            case 'subject_scores':
                if (!empty($r['assessment_scores']) && is_string($r['assessment_scores'])) {
                    $r['assessment_scores'] = json_decode($r['assessment_scores'], true) ?: [];
                }
                if (is_array($r['assessment_scores'] ?? null)) {
                    if (isset($r['assessment_scores']['__dns']) && is_array($r['assessment_scores']['__dns'])) {
                        $existingDns = is_array($r['assessment_dns'] ?? null) ? $r['assessment_dns'] : [];
                        $r['assessment_dns'] = array_merge($r['assessment_scores']['__dns'], $existingDns);
                        unset($r['assessment_scores']['__dns']);
                    }
                    $isFinalNull = !empty($r['assessment_scores']['__final_null']);
                    unset($r['assessment_scores']['__final_null']);
                    if ($isFinalNull) {
                        $r['final_score'] = null;
                    }
                }
                if (!empty($r['assessment_dns']) && is_string($r['assessment_dns'])) {
                    $r['assessment_dns'] = json_decode($r['assessment_dns'], true) ?: [];
                }
                if (isset($r['score_id']) && !isset($r['id'])) {
                    $r['id'] = $r['score_id'];
                }
                if (isset($r['student_id'])) $r['student_id'] = (int)$r['student_id'];
                $r['did_not_sit'] = (bool)($r['did_not_sit'] ?? false);
                if (array_key_exists('final_score', $r) && $r['final_score'] !== null && $r['final_score'] !== '') {
                    $r['final_score'] = (float)$r['final_score'];
                } else {
                    $r['final_score'] = null;
                }
                if (isset($r['class_average']) && $r['class_average'] !== null && $r['class_average'] !== '') {
                    $r['class_average'] = (float)$r['class_average'];
                }
                if (isset($r['points']) && $r['points'] !== null && $r['points'] !== '') {
                    $r['points'] = (int)$r['points'];
                }
                break;
            case 'fees':
                if (isset($r['fee_id'])) $r['fee_id'] = (int)$r['fee_id'];
                if (isset($r['student_id'])) $r['student_id'] = (int)$r['student_id'];
                $r['total_amount'] = isset($r['total_amount']) ? (float)$r['total_amount'] : 0.0;
                $r['paid_amount'] = isset($r['paid_amount']) ? (float)$r['paid_amount'] : 0.0;
                break;
            case 'exams':
                if (isset($r['exam_id'])) $r['exam_id'] = (int)$r['exam_id'];
                if (isset($r['class_id'])) $r['class_id'] = (int)$r['class_id'];
                if (isset($r['total_marks'])) $r['total_marks'] = (float)$r['total_marks'];
                if (isset($r['passing_marks'])) $r['passing_marks'] = (float)$r['passing_marks'];
                break;
            case 'exam_marks':
                if (isset($r['exam_mark_id'])) $r['exam_mark_id'] = (int)$r['exam_mark_id'];
                if (isset($r['exam_id'])) $r['exam_id'] = (int)$r['exam_id'];
                if (isset($r['student_id'])) $r['student_id'] = (int)$r['student_id'];
                if (isset($r['marks_obtained'])) $r['marks_obtained'] = (float)$r['marks_obtained'];
                if (isset($r['points']) && $r['points'] !== null && $r['points'] !== '') {
                    $r['points'] = (int)$r['points'];
                }
                break;
            case 'timetable':
                if (isset($r['timetable_id'])) $r['timetable_id'] = (int)$r['timetable_id'];
                if (isset($r['class_id'])) $r['class_id'] = (int)$r['class_id'];
                if (isset($r['period_number'])) $r['period_number'] = (int)$r['period_number'];
                if (isset($r['teacher_id']) && $r['teacher_id'] !== null && $r['teacher_id'] !== '') {
                    $r['teacher_id'] = (int)$r['teacher_id'];
                }
                break;
            case 'learning_materials':
                if (isset($r['class_id'])) $r['class_id'] = (int)$r['class_id'];
                if (isset($r['teacher_id'])) $r['teacher_id'] = (int)$r['teacher_id'];
                if (isset($r['max_points']) && $r['max_points'] !== null && $r['max_points'] !== '') {
                    $r['max_points'] = (float)$r['max_points'];
                }
                break;
            case 'homework_submissions':
                if (isset($r['student_id'])) $r['student_id'] = (int)$r['student_id'];
                if (isset($r['score']) && $r['score'] !== null && $r['score'] !== '') {
                    $r['score'] = (float)$r['score'];
                }
                break;
            case 'meal_cards':
                if (isset($r['card_id'])) $r['card_id'] = (string)$r['card_id'];
                if (isset($r['student_id'])) $r['student_id'] = (int)$r['student_id'];
                break;
            case 'hostel_allocations':
                if (isset($r['student_id'])) $r['student_id'] = (int)$r['student_id'];
                break;
        }
    }
    unset($r);
    return $rows;
}

// Minimal public branding query (no PII/users) so login screen displays school name across devices
if ($action === 'branding') {
    try {
        $database = new Database();
        $db = $database->connect(false);
        $snapState = loadPhpPortalSnapshotState($db);
        $schoolQuery = trim((string)($_GET['school'] ?? ''));
        $campusQuery = trim((string)($_GET['campus_id'] ?? ''));
        $portalGate = enforcePortalDomainAccessPhp($snapState, $schoolQuery, $campusQuery);
        if (empty($portalGate['ok'])) {
            http_response_code((int)($portalGate['status'] ?? 403));
            echo json_encode(array_merge($portalGate['body'] ?? ['success' => false], [
                'db_connected' => true,
            ]));
            exit;
        }

        $matchedCampus = $portalGate['target']['matched_campus'] ?? null;
        $isDirectSchoolPortal = (bool)(
            $matchedCampus &&
            (!empty($portalGate['target']['matched_by_custom_domain']) || $schoolQuery !== '' || empty($portalGate['main_access']['allowed']))
        );

        $baseSi = (isset($snapState['system_info']) && is_array($snapState['system_info'])) ? $snapState['system_info'] : [];
        $allCampuses = is_array($snapState['campuses'] ?? null) ? $snapState['campuses'] : [];
        $visibleCampuses = ($isDirectSchoolPortal && $matchedCampus) ? [$matchedCampus] : $allCampuses;
        $tenants = [];
        foreach ($visibleCampuses as $c) {
            if (!is_array($c)) continue;
            $tenants[] = [
                'campus_id' => (string)($c['campus_id'] ?? ''),
                'name' => (string)($c['name'] ?? 'School'),
                'code' => (string)($c['code'] ?? ''),
                'portal_slug' => getCampusPortalSlugPhp($c),
                'motto' => $c['motto'] ?? null,
                'logo_url' => $c['logo_url'] ?? null,
                'logo_removed' => !empty($c['logo_removed']),
                'scenery_photo_enabled' => array_key_exists('scenery_photo_enabled', $c) ? (bool)$c['scenery_photo_enabled'] : true,
                'academic_year' => $c['academic_year'] ?? ($baseSi['academic_year'] ?? null),
            ];
        }

        $sysInfo = null;
        if ($matchedCampus) {
            $sceneryEnabled = array_key_exists('scenery_photo_enabled', $matchedCampus)
                ? (bool)$matchedCampus['scenery_photo_enabled']
                : (!array_key_exists('scenery_photo_enabled', $baseSi) || (bool)$baseSi['scenery_photo_enabled']);
            $sysInfo = [
                'school_name' => $matchedCampus['name'] ?? ($baseSi['school_name'] ?? null),
                'motto' => $matchedCampus['motto'] ?? ($baseSi['motto'] ?? null),
                'logo_url' => !empty($matchedCampus['logo_removed']) ? '' : ($matchedCampus['logo_url'] ?? ($baseSi['logo_url'] ?? null)),
                'logo_removed' => !empty($matchedCampus['logo_removed']),
                'scenery_photo_enabled' => $sceneryEnabled,
                'academic_year' => $matchedCampus['academic_year'] ?? ($baseSi['academic_year'] ?? null),
                'center_no' => $matchedCampus['center_no'] ?? ($baseSi['center_no'] ?? null),
            ];
        } elseif (!empty($baseSi)) {
            $sysInfo = [
                'school_name' => $baseSi['school_name'] ?? null,
                'motto' => $baseSi['motto'] ?? null,
                'logo_url' => !empty($baseSi['logo_removed']) ? '' : ($baseSi['logo_url'] ?? null),
                'logo_removed' => !empty($baseSi['logo_removed']),
                'scenery_photo_enabled' => !array_key_exists('scenery_photo_enabled', $baseSi) || (bool)$baseSi['scenery_photo_enabled'],
                'academic_year' => $baseSi['academic_year'] ?? null,
                'center_no' => $baseSi['center_no'] ?? null,
            ];
        } elseif (!empty($allCampuses)) {
            $first = $allCampuses[0];
            $sysInfo = [
                'school_name' => $first['name'] ?? null,
                'motto' => $first['motto'] ?? null,
                'scenery_photo_enabled' => !array_key_exists('scenery_photo_enabled', $first) || (bool)$first['scenery_photo_enabled'],
            ];
        }

        echo json_encode([
            'success' => true,
            'db_connected' => true,
            'is_direct_school_portal' => $isDirectSchoolPortal,
            'resolved_campus_id' => $matchedCampus ? (string)($matchedCampus['campus_id'] ?? '') : null,
            'resolved_school_slug' => $matchedCampus ? getCampusPortalSlugPhp($matchedCampus) : null,
            'scenery_photo_enabled' => $sysInfo ? (!array_key_exists('scenery_photo_enabled', $sysInfo) || (bool)$sysInfo['scenery_photo_enabled']) : true,
            'system_info' => $sysInfo,
            'tenants' => $tenants,
        ]);
    } catch (Throwable $e) {
        echo json_encode([
            'success' => true,
            'db_connected' => false,
            'system_info' => null,
            'tenants' => [],
        ]);
    }
    exit;
}

// Enforce authentication before touching the database
$authUser = null;
if (in_array($action, ['admission_options', 'admission_inquiry', 'admission_status'], true)) {
    $authUser = null;
} elseif ($action === 'query') {
    $authUser = requireRoles(['superadmin', 'admin']);
} elseif ($action === 'audit_logs' || $action === 'clear_audit_logs' || $action === 'confirm_pending_momo') {
    $authUser = requireRoles($adminRoles);
} elseif (in_array($action, ['pull', 'log_download', 'verify_mobile_money', 'communication_activity'], true)) {
    $authUser = requireAuthenticatedUser();
} elseif ($action === 'recoverable_classes' || in_array($action, ['hr_leave', 'send_sms', 'send_email'], true)) {
    $authUser = requireRoles($staffRoles);
} elseif ($action === 'student_activity' || $action === 'student_create_parent') {
    $authUser = requireRoles(['student']);
} else {
    $authUser = requireRoles($staffRoles);
}

$database = new Database();
try {
    $db = $database->connect(false);
} catch (DatabaseConnectionException $e) {
    http_response_code(503);
    echo json_encode([
        'success' => false,
        'connected' => false,
        'is_mysql' => true,
        'server' => 'MySQL (PHP PDO)',
        'database_name' => $e->getDbName(),
        'message' => $e->getMessage(),
        'error' => $e->getMessage(),
        'hint' => $e->getHint(),
    ]);
    exit;
} catch (Throwable $e) {
    http_response_code(503);
    echo json_encode([
        'success' => false,
        'connected' => false,
        'is_mysql' => true,
        'server' => 'MySQL (PHP PDO)',
        'database_name' => $database->getDatabaseName(),
        'message' => 'Database connection failed.',
        'error' => 'Database connection failed.',
    ]);
    exit;
}

// ----------------------------------------------------
// 1. PING: Test live MySQL connection & table counts
// ----------------------------------------------------
if ($action === 'ping') {
    try {
        $verStmt = $db->query("SELECT VERSION() AS ver, DATABASE() AS db_name");
        $verRow = $verStmt->fetch(PDO::FETCH_ASSOC);

        $tables = [
            'users', 'campuses', 'classes', 'teachers', 'students',
            'attendance', 'marks', 'subject_scores', 'fees', 'exams', 'exam_marks',
            'timetable', 'hostel_blocks', 'hostel_allocations', 'meal_cards',
            'transport_vehicles', 'transport_routes', 'notices', 'calendar_events',
            'learning_materials', 'homework_submissions'
        ];
        $counts = [];

        foreach ($tables as $tbl) {
            try {
                $cStmt = $db->query("SELECT COUNT(*) AS total FROM `{$tbl}`");
                $cRow = $cStmt->fetch(PDO::FETCH_ASSOC);
                $counts[$tbl] = (int)($cRow['total'] ?? 0);
            } catch (Exception $ex) {
                $counts[$tbl] = 'Table not created yet';
            }
        }

        echo json_encode([
            'success' => true,
            'connected' => true,
            'is_mysql' => true,
            'server' => 'MySQL (PHP PDO)',
            'mysql_version' => $verRow['ver'] ?? 'Unknown',
            'database_name' => $verRow['db_name'] ?? 'Unknown',
            'table_counts' => $counts,
            'timestamp' => date('Y-m-d H:i:s')
        ]);
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'connected' => false,
            'message' => 'Failed to query database health.'
        ]);
    }
    exit;
}

// ----------------------------------------------------
// 2. PULL: Retrieve role-scoped dataset from MySQL
// ----------------------------------------------------
if ($action === 'pull') {
    try {
        $sinceParam = trim((string)($_GET['since'] ?? ''));
        $snapRowCached = null;
        if ($sinceParam !== '') {
            try {
                $snapMetaStmt = $db->query("SELECT updated_at FROM school_state_snapshots WHERE id = 1 LIMIT 1");
                $snapMetaRow = $snapMetaStmt ? $snapMetaStmt->fetch(PDO::FETCH_ASSOC) : null;
                if ($snapMetaRow && !empty($snapMetaRow['updated_at']) && $snapMetaRow['updated_at'] === $sinceParam) {
                    echo json_encode([
                        'success' => true,
                        'initialized' => true,
                        'unchanged' => true,
                        'source' => 'mysql',
                        'updated_at' => $snapMetaRow['updated_at'],
                        'pulled_at' => date('Y-m-d H:i:s'),
                    ]);
                    exit;
                }
            } catch (Exception $e) {
                // Fall through to full pull if snapshot table is unavailable
            }
        }

        $result = [];
        $userRole = $authUser['role'] ?? '';
        $isStaff = in_array($userRole, $staffRoles, true);

        if ($isStaff) {
            $stmt = $db->query("SELECT id, username, role, email, campus_id, privileges, created_at FROM users ORDER BY id ASC");
            $result['users'] = normalizePullRows('users', $stmt->fetchAll(PDO::FETCH_ASSOC));

            $queries = [
                'campuses' => "SELECT * FROM campuses ORDER BY name ASC",
                'classes' => "SELECT * FROM classes ORDER BY class_id ASC",
                'teachers' => "SELECT * FROM teachers ORDER BY teacher_id ASC",
                'students' => "SELECT * FROM students ORDER BY student_id ASC",
                'attendance' => "SELECT * FROM attendance ORDER BY date DESC, attendance_id DESC LIMIT 20000",
                'marks' => "SELECT * FROM marks ORDER BY mark_id ASC LIMIT 20000",
                'subject_scores' => "SELECT * FROM subject_scores LIMIT 20000",
                'fees' => "SELECT * FROM fees ORDER BY fee_id ASC LIMIT 20000",
                'exams' => "SELECT * FROM exams ORDER BY exam_id ASC",
                'exam_marks' => "SELECT * FROM exam_marks ORDER BY exam_mark_id ASC LIMIT 20000",
                'timetable' => "SELECT * FROM timetable ORDER BY timetable_id ASC",
                'hostel_blocks' => "SELECT * FROM hostel_blocks ORDER BY name ASC",
                'hostel_allocations' => "SELECT * FROM hostel_allocations ORDER BY allocated_date DESC",
                'meal_cards' => "SELECT * FROM meal_cards ORDER BY card_id ASC",
                'notices' => "SELECT * FROM notices ORDER BY is_pinned DESC, created_at DESC LIMIT 100",
                'calendar_events' => "SELECT * FROM calendar_events ORDER BY start_date ASC",
                'learning_materials' => "SELECT * FROM learning_materials ORDER BY created_at DESC",
                'homework_submissions' => "SELECT * FROM homework_submissions ORDER BY submitted_at DESC",
            ];

            foreach ($queries as $key => $sql) {
                try {
                    $qStmt = $db->query($sql);
                    $rows = $qStmt->fetchAll(PDO::FETCH_ASSOC);
                    $result[$key] = normalizePullRows($key, $rows);
                } catch (Exception $e) {
                    $result[$key] = [];
                }
            }
        } else {
            // Strictly scope student & parent pulls to their own / ward records + shared schedule/notices
            $selfId = (int)($authUser['id'] ?? 0);
            $uStmt = $db->prepare("SELECT id, username, role, email, campus_id, privileges, created_at FROM users WHERE id = :id LIMIT 1");
            $uStmt->execute([':id' => $selfId]);
            $result['users'] = normalizePullRows('users', $uStmt->fetchAll(PDO::FETCH_ASSOC));

            if ($userRole === 'student') {
                $stStmt = $db->prepare("SELECT * FROM students WHERE user_id = :uid ORDER BY student_id ASC");
                $stStmt->execute([':uid' => $selfId]);
                $myStudents = normalizePullRows('students', $stStmt->fetchAll(PDO::FETCH_ASSOC));
            } else {
                $stStmt = $db->prepare("SELECT * FROM students WHERE parent_id = :pid ORDER BY student_id ASC");
                $stStmt->execute([':pid' => $selfId]);
                $myStudents = normalizePullRows('students', $stStmt->fetchAll(PDO::FETCH_ASSOC));
            }
            $result['students'] = $myStudents;

            $studentIds = array_values(array_unique(array_map(fn($s) => (int)$s['student_id'], $myStudents)));
            $classIds = array_values(array_unique(array_filter(array_map(fn($s) => isset($s['class_id']) ? (int)$s['class_id'] : 0, $myStudents))));

            $sharedQueries = [
                'campuses' => "SELECT * FROM campuses ORDER BY name ASC",
                'classes' => "SELECT * FROM classes ORDER BY class_id ASC",
                'teachers' => "SELECT teacher_id, user_id, first_name, last_name, subject, qualification FROM teachers ORDER BY teacher_id ASC",
                'notices' => "SELECT * FROM notices ORDER BY is_pinned DESC, created_at DESC LIMIT 100",
                'calendar_events' => "SELECT * FROM calendar_events ORDER BY start_date ASC",
            ];
            foreach ($sharedQueries as $key => $sql) {
                try {
                    $result[$key] = normalizePullRows($key, $db->query($sql)->fetchAll(PDO::FETCH_ASSOC));
                } catch (Exception $e) {
                    $result[$key] = [];
                }
            }

            if (!empty($studentIds)) {
                $inStu = implode(',', array_map('intval', $studentIds));
                $stuQueries = [
                    'attendance' => "SELECT * FROM attendance WHERE student_id IN ({$inStu}) ORDER BY date DESC",
                    'marks' => "SELECT * FROM marks WHERE student_id IN ({$inStu}) ORDER BY mark_id ASC",
                    'subject_scores' => "SELECT * FROM subject_scores WHERE student_id IN ({$inStu})",
                    'exam_marks' => "SELECT * FROM exam_marks WHERE student_id IN ({$inStu})",
                    'homework_submissions' => "SELECT * FROM homework_submissions WHERE student_id IN ({$inStu}) ORDER BY submitted_at DESC",
                    'fees' => ($userRole === 'parent') ? "SELECT * FROM fees WHERE student_id IN ({$inStu}) ORDER BY fee_id ASC" : null,
                ];
                foreach ($stuQueries as $key => $sql) {
                    if ($sql === null) { $result[$key] = []; continue; }
                    try {
                        $rows = $db->query($sql)->fetchAll(PDO::FETCH_ASSOC);
                        $result[$key] = normalizePullRows($key, $rows);
                    } catch (Exception $e) {
                        $result[$key] = [];
                    }
                }
            } else {
                $result['attendance'] = [];
                $result['marks'] = [];
                $result['subject_scores'] = [];
                $result['exam_marks'] = [];
                $result['homework_submissions'] = [];
                $result['fees'] = [];
            }

            if (!empty($classIds)) {
                $inCls = implode(',', array_map('intval', $classIds));
                $clsQueries = [
                    'exams' => "SELECT * FROM exams WHERE class_id IN ({$inCls}) ORDER BY exam_id ASC",
                    'timetable' => "SELECT * FROM timetable WHERE class_id IN ({$inCls}) ORDER BY timetable_id ASC",
                    'learning_materials' => "SELECT * FROM learning_materials WHERE class_id IN ({$inCls}) OR class_id IS NULL ORDER BY created_at DESC",
                ];
                foreach ($clsQueries as $key => $sql) {
                    try {
                        $result[$key] = normalizePullRows($key, $db->query($sql)->fetchAll(PDO::FETCH_ASSOC));
                    } catch (Exception $e) {
                        $result[$key] = [];
                    }
                }
            } else {
                $result['exams'] = [];
                $result['timetable'] = [];
                $result['learning_materials'] = [];
            }
        }

        // Merge full snapshot state (system_info, assessment_columns, grading_scales, subjects, online_exams, syllabus_topics, etc.)
        $snapUpdatedAt = date('Y-m-d H:i:s');
        $hasSnapshot = false;
        try {
            $snapRow = $snapRowCached;
            if (!$snapRow) {
                $snapStmt = $db->query("SELECT state_json, updated_at FROM school_state_snapshots WHERE id = 1 LIMIT 1");
                $snapRow = $snapStmt ? $snapStmt->fetch(PDO::FETCH_ASSOC) : null;
            }
            if ($snapRow && !empty($snapRow['state_json'])) {
                $snapData = json_decode($snapRow['state_json'], true);
                if (!empty($snapRow['updated_at'])) {
                    $snapUpdatedAt = $snapRow['updated_at'];
                }
                if (is_array($snapData)) {
                    $hasSnapshot = true;
                    $sharedSnapKeys = [
                        'system_info', 'campuses', 'active_campus_id', 'academic_years', 'batches',
                        'classes', 'subjects', 'grading_scales', 'assessment_columns', 'assessment_columns_customized',
                        'result_lock', 'school_sections', 'role_permissions', 'teachers', 'notices',
                        'calendar_events', 'zambia_publications'
                    ];
                    foreach ($sharedSnapKeys as $k) {
                        if (array_key_exists($k, $snapData) && (!isset($result[$k]) || (is_array($result[$k]) && count($result[$k]) === 0))) {
                            $result[$k] = is_array($snapData[$k]) ? normalizePullRows($k, $snapData[$k]) : $snapData[$k];
                        }
                    }
                    // Always prefer authoritative JSON snapshot for rich/non-relational config fields
                    foreach ([
                        'system_info', 'campuses', 'active_campus_id', 'academic_years', 'batches', 'subjects',
                        'grading_scales', 'assessment_columns', 'assessment_columns_customized',
                        'result_lock', 'school_sections', 'role_permissions', 'zambia_publications',
                        'finance_settings'
                    ] as $cfgKey) {
                        if (array_key_exists($cfgKey, $snapData)) {
                            $result[$cfgKey] = $snapData[$cfgKey];
                        }
                    }

                    if ($isStaff) {
                        $staffExtraKeys = [
                            'subject_assignments', 'student_electives', 'academic_pathways', 'subject_combinations',
                            'vehicles', 'routes', 'transport_assignments', 'graduation_records', 'student_admissions',
                            'fee_structures', 'fee_transactions', 'fee_reminders', 'staff_payroll_profiles', 'payslips', 'quickbooks_sync_logs',
                            'meal_logs', 'weekly_meal_marking', 'hostel_rooms', 'exeat_permits',
                            'online_exams', 'online_exam_submissions', 'syllabus_topics',
                            'student_topic_progress', 'jolly_phonics_plans', 'student_remarks',
                            'live_lessons', 'live_lesson_attendance', 'live_lesson_join_requests',
                            'grade_resource_attachments', 'shared_whiteboard', 'deleted_classes',
                            'inventory_movements', 'store_requisitions', 'transport_attendance',
                            'vehicle_maintenance', 'school_budgets', 'department_activities', 'lesson_plans'
                        ];
                        foreach ($staffExtraKeys as $k) {
                            if (array_key_exists($k, $snapData)) {
                                $result[$k] = $snapData[$k];
                            }
                        }
                        // Confidential counselling records: only return to admins or explicitly authorized guidance counselors
                        $pullPrivs = is_array($authUser['privileges'] ?? null) ? $authUser['privileges'] : [];
                        if (empty($pullPrivs) && !empty($authUser['id']) && is_array($snapData['users'] ?? null)) {
                            foreach ($snapData['users'] as $pu) {
                                if (is_array($pu) && (int)($pu['id'] ?? 0) === (int)$authUser['id'] && is_array($pu['privileges'] ?? null)) {
                                    $pullPrivs = $pu['privileges'];
                                    break;
                                }
                            }
                        }
                        $canPullGuidance = in_array($userRole, $adminRoles, true)
                            || !empty($pullPrivs['can_access_guidance'])
                            || (($pullPrivs['role_preset'] ?? '') === 'guidance_counselor');
                        if ($canPullGuidance && isset($snapData['counselling_records']) && is_array($snapData['counselling_records'])) {
                            $result['counselling_records'] = $snapData['counselling_records'];
                        } else {
                            unset($result['counselling_records']);
                        }
                        if (in_array($userRole, $adminRoles, true) && !empty($snapData['password_reset_requests']) && is_array($snapData['password_reset_requests'])) {
                            $result['password_reset_requests'] = $snapData['password_reset_requests'];
                        }
                        if (in_array($userRole, $adminRoles, true)) {
                            if (isset($snapData['login_audit_logs']) && is_array($snapData['login_audit_logs'])) {
                                $result['login_audit_logs'] = $snapData['login_audit_logs'];
                            }
                            if (isset($snapData['result_download_logs']) && is_array($snapData['result_download_logs'])) {
                                $result['result_download_logs'] = $snapData['result_download_logs'];
                            }
                        }
                        // Preserve passport_photo_url & last_class_* recovery clues from snapshot onto relational student rows
                        if (!empty($result['students']) && !empty($snapData['students']) && is_array($snapData['students'])) {
                            $extraBySid = [];
                            foreach ($snapData['students'] as $sst) {
                                $sidKey = (int)($sst['student_id'] ?? 0);
                                if ($sidKey > 0) {
                                    $extraBySid[$sidKey] = [
                                        'passport_photo_url' => $sst['passport_photo_url'] ?? null,
                                        'last_class_id' => $sst['last_class_id'] ?? null,
                                        'last_class_name' => $sst['last_class_name'] ?? null,
                                        'last_section' => $sst['last_section'] ?? null,
                                    ];
                                }
                            }
                            if (!empty($extraBySid)) {
                                foreach ($result['students'] as &$rst) {
                                    $sidKey = (int)($rst['student_id'] ?? 0);
                                    if (isset($extraBySid[$sidKey])) {
                                        if (empty($rst['passport_photo_url']) && !empty($extraBySid[$sidKey]['passport_photo_url'])) {
                                            $rst['passport_photo_url'] = $extraBySid[$sidKey]['passport_photo_url'];
                                        }
                                        if (empty($rst['last_class_id']) && !empty($extraBySid[$sidKey]['last_class_id'])) {
                                            $rst['last_class_id'] = $extraBySid[$sidKey]['last_class_id'];
                                        }
                                        if (empty($rst['last_class_name']) && !empty($extraBySid[$sidKey]['last_class_name'])) {
                                            $rst['last_class_name'] = $extraBySid[$sidKey]['last_class_name'];
                                        }
                                        if (empty($rst['last_section']) && !empty($extraBySid[$sidKey]['last_section'])) {
                                            $rst['last_section'] = $extraBySid[$sidKey]['last_section'];
                                        }
                                    }
                                }
                                unset($rst);
                            }
                        }
                        // Snapshot-authoritative non-relational tables (sync push stores these in snapshot)
                        foreach (['notices', 'calendar_events', 'hostel_blocks', 'hostel_allocations', 'meal_cards', 'homework_submissions'] as $snapOnlyRelKey) {
                            if (array_key_exists($snapOnlyRelKey, $snapData) && is_array($snapData[$snapOnlyRelKey])) {
                                $result[$snapOnlyRelKey] = normalizePullRows($snapOnlyRelKey, $snapData[$snapOnlyRelKey]);
                            }
                        }
                        foreach (['students', 'attendance', 'marks', 'subject_scores', 'fees', 'exams', 'exam_marks', 'timetable', 'learning_materials'] as $relKey) {
                            if ((!isset($result[$relKey]) || count($result[$relKey]) === 0) && array_key_exists($relKey, $snapData) && is_array($snapData[$relKey])) {
                                $result[$relKey] = normalizePullRows($relKey, $snapData[$relKey]);
                            }
                        }
                        // Merge per-test assessment_dns & nullable final_score from snapshot into relational subject_scores rows
                        if (!empty($result['subject_scores']) && !empty($snapData['subject_scores']) && is_array($snapData['subject_scores'])) {
                            $snapScoreById = [];
                            $snapScoreByComposite = [];
                            foreach ($snapData['subject_scores'] as $sss) {
                                if (!is_array($sss)) continue;
                                $sidKey = (string)($sss['id'] ?? ($sss['score_id'] ?? ''));
                                if ($sidKey !== '') $snapScoreById[$sidKey] = $sss;
                                $compKey = ((int)($sss['student_id'] ?? 0)) . '|' . strtoupper(trim((string)($sss['subject_name'] ?? ''))) . '|' . strtoupper(trim((string)($sss['term'] ?? '')));
                                $snapScoreByComposite[$compKey] = $sss;
                            }
                            foreach ($result['subject_scores'] as &$rss) {
                                if (!is_array($rss)) continue;
                                $ridKey = (string)($rss['id'] ?? ($rss['score_id'] ?? ''));
                                $compKey = ((int)($rss['student_id'] ?? 0)) . '|' . strtoupper(trim((string)($rss['subject_name'] ?? ''))) . '|' . strtoupper(trim((string)($rss['term'] ?? '')));
                                $matchSnap = ($ridKey !== '' && isset($snapScoreById[$ridKey])) ? $snapScoreById[$ridKey] : ($snapScoreByComposite[$compKey] ?? null);
                                if ($matchSnap) {
                                    if (empty($rss['assessment_dns']) && !empty($matchSnap['assessment_dns']) && is_array($matchSnap['assessment_dns'])) {
                                        $rss['assessment_dns'] = $matchSnap['assessment_dns'];
                                    }
                                    if (array_key_exists('final_score', $matchSnap) && $matchSnap['final_score'] === null) {
                                        $rss['final_score'] = null;
                                    }
                                }
                            }
                            unset($rss);
                        }
                    } else {
                        // Never expose confidential staff-only counselling records to student/parent accounts
                        unset($result['counselling_records']);
                        // Scope snapshot-only educational fields strictly to this student/parent's class or student IDs
                        $stuIdSet = array_flip($studentIds);
                        $clsIdSet = array_flip($classIds);
                        if (empty($result['students']) && !empty($snapData['students']) && is_array($snapData['students'])) {
                            $filteredStudents = array_values(array_filter($snapData['students'], function ($s) use ($userRole, $selfId) {
                                return $userRole === 'student'
                                    ? ((int)($s['user_id'] ?? 0) === $selfId)
                                    : ((int)($s['parent_id'] ?? 0) === $selfId);
                            }));
                            $result['students'] = normalizePullRows('students', $filteredStudents);
                            $studentIds = array_values(array_unique(array_map(fn($s) => (int)$s['student_id'], $result['students'])));
                            $classIds = array_values(array_unique(array_filter(array_map(fn($s) => isset($s['class_id']) ? (int)$s['class_id'] : 0, $result['students']))));
                            $stuIdSet = array_flip($studentIds);
                            $clsIdSet = array_flip($classIds);
                        }
                        if (array_key_exists('notices', $snapData) && is_array($snapData['notices'])) {
                            $result['notices'] = $snapData['notices'];
                        }
                        if (!empty($result['notices']) && is_array($result['notices'])) {
                            $result['notices'] = array_values(array_filter($result['notices'], function ($n) use ($userRole, $selfId, $clsIdSet, $stuIdSet) {
                                $ttype = $n['target_type'] ?? 'everyone';
                                if ($ttype === 'everyone') return true;
                                if ($ttype === 'class') {
                                    return isset($clsIdSet[(int)($n['target_class_id'] ?? 0)]);
                                }
                                if ($ttype === 'parent' && $userRole === 'parent') {
                                    return ((int)($n['target_parent_id'] ?? 0) === $selfId) || isset($stuIdSet[(int)($n['target_student_id'] ?? 0)]);
                                }
                                return false;
                            }));
                        }
                        if (!empty($snapData['calendar_events']) && is_array($snapData['calendar_events']) && empty($result['calendar_events'])) {
                            $result['calendar_events'] = $snapData['calendar_events'];
                        }
                        if (array_key_exists('homework_submissions', $snapData) && is_array($snapData['homework_submissions'])) {
                            $snapSubs = array_values(array_filter($snapData['homework_submissions'], fn($hs) => isset($stuIdSet[(int)($hs['student_id'] ?? 0)])));
                            if (!empty($snapSubs)) {
                                $result['homework_submissions'] = normalizePullRows('homework_submissions', $snapSubs);
                            }
                        }
                        if (array_key_exists('meal_cards', $snapData) && is_array($snapData['meal_cards'])) {
                            $snapMeal = array_values(array_filter($snapData['meal_cards'], fn($mc) => isset($stuIdSet[(int)($mc['student_id'] ?? 0)])));
                            $result['meal_cards'] = normalizePullRows('meal_cards', $snapMeal);
                        }
                        if (array_key_exists('hostel_allocations', $snapData) && is_array($snapData['hostel_allocations'])) {
                            $snapAlloc = array_values(array_filter($snapData['hostel_allocations'], fn($ha) => isset($stuIdSet[(int)($ha['student_id'] ?? 0)])));
                            $result['hostel_allocations'] = normalizePullRows('hostel_allocations', $snapAlloc);
                        }
                        if ($userRole === 'parent' && empty($result['fees']) && !empty($snapData['fees']) && is_array($snapData['fees'])) {
                            $snapFees = array_values(array_filter($snapData['fees'], fn($f) => isset($stuIdSet[(int)($f['student_id'] ?? 0)])));
                            $result['fees'] = normalizePullRows('fees', $snapFees);
                        }
                        if (!empty($snapData['subject_assignments']) && is_array($snapData['subject_assignments'])) {
                            $result['subject_assignments'] = array_values(array_filter($snapData['subject_assignments'], fn($sa) => isset($clsIdSet[(int)($sa['class_id'] ?? 0)])));
                        }
                        if (!empty($snapData['online_exams']) && is_array($snapData['online_exams'])) {
                            $filteredExams = array_values(array_filter($snapData['online_exams'], fn($oe) => empty($oe['class_id']) || isset($clsIdSet[(int)$oe['class_id']])));
                            // Strip correct_answer & explanation from online exam questions sent to student/parent clients
                            $result['online_exams'] = array_map(function ($ex) {
                                if (!is_array($ex)) return $ex;
                                foreach (['questions', 'reserve_questions'] as $qKey) {
                                    if (!empty($ex[$qKey]) && is_array($ex[$qKey])) {
                                        $ex[$qKey] = array_map(function ($q) {
                                            if (!is_array($q)) return $q;
                                            unset($q['correct_answer'], $q['explanation']);
                                            return $q;
                                        }, $ex[$qKey]);
                                    }
                                }
                                return $ex;
                            }, $filteredExams);
                        }
                        if (!empty($snapData['online_exam_submissions']) && is_array($snapData['online_exam_submissions'])) {
                            $result['online_exam_submissions'] = array_values(array_filter($snapData['online_exam_submissions'], fn($os) => isset($stuIdSet[(int)($os['student_id'] ?? 0)])));
                        }
                        if (!empty($snapData['syllabus_topics']) && is_array($snapData['syllabus_topics'])) {
                            $result['syllabus_topics'] = array_values(array_filter($snapData['syllabus_topics'], fn($stItem) => empty($stItem['class_id']) || isset($clsIdSet[(int)$stItem['class_id']])));
                        }
                        if (!empty($snapData['student_topic_progress']) && is_array($snapData['student_topic_progress'])) {
                            $result['student_topic_progress'] = array_values(array_filter($snapData['student_topic_progress'], fn($tp) => isset($stuIdSet[(int)($tp['student_id'] ?? 0)])));
                        }
                        if (!empty($snapData['jolly_phonics_plans']) && is_array($snapData['jolly_phonics_plans'])) {
                            $result['jolly_phonics_plans'] = array_values(array_filter($snapData['jolly_phonics_plans'], fn($jp) => isset($stuIdSet[(int)($jp['student_id'] ?? 0)])));
                        }
                        if (!empty($snapData['live_lessons']) && is_array($snapData['live_lessons'])) {
                            $result['live_lessons'] = array_values(array_filter($snapData['live_lessons'], function ($ll) use ($userRole, $clsIdSet) {
                                $mType = $ll['meeting_type'] ?? 'class_lesson';
                                if ($userRole === 'student') {
                                    if ($mType === 'staff_meeting' || $mType === 'parent_meeting') return false;
                                    return empty($ll['class_id']) || (int)$ll['class_id'] === 0 || isset($clsIdSet[(int)$ll['class_id']]);
                                }
                                if ($userRole === 'parent') {
                                    if ($mType !== 'parent_meeting' && $mType !== 'all_school') return false;
                                    return empty($ll['class_id']) || (int)$ll['class_id'] === 0 || isset($clsIdSet[(int)$ll['class_id']]);
                                }
                                return false;
                            }));
                        }
                        if (!empty($snapData['live_lesson_attendance']) && is_array($snapData['live_lesson_attendance'])) {
                            $result['live_lesson_attendance'] = array_values(array_filter($snapData['live_lesson_attendance'], fn($la) => isset($stuIdSet[(int)($la['student_id'] ?? 0)])));
                        }
                        if (!empty($snapData['live_lesson_join_requests']) && is_array($snapData['live_lesson_join_requests'])) {
                            $result['live_lesson_join_requests'] = array_values(array_filter($snapData['live_lesson_join_requests'], fn($jr) => (int)($jr['user_id'] ?? 0) === $selfId));
                        }
                        if (!empty($snapData['grade_resource_attachments']) && is_array($snapData['grade_resource_attachments'])) {
                            $result['grade_resource_attachments'] = array_values(array_filter($snapData['grade_resource_attachments'], fn($att) => ((string)($att['class_id'] ?? '') === 'all') || empty($att['class_id']) || isset($clsIdSet[(int)($att['class_id'] ?? 0)])));
                            $attachedMatIds = [];
                            foreach ($result['grade_resource_attachments'] as $att) {
                                if (($att['source_kind'] ?? '') === 'learning_material' && !empty($att['resource_id'])) {
                                    $attachedMatIds[(string)$att['resource_id']] = true;
                                }
                            }
                            if (!empty($attachedMatIds) && !empty($snapData['learning_materials']) && is_array($snapData['learning_materials'])) {
                                $existingMatIds = [];
                                foreach ($result['learning_materials'] ?? [] as $em) {
                                    if (!empty($em['material_id'])) $existingMatIds[(string)$em['material_id']] = true;
                                }
                                foreach ($snapData['learning_materials'] as $sm) {
                                    $mid = (string)($sm['material_id'] ?? '');
                                    if ($mid !== '' && isset($attachedMatIds[$mid]) && !isset($existingMatIds[$mid])) {
                                        $result['learning_materials'][] = normalizePullRows('learning_materials', [$sm])[0];
                                        $existingMatIds[$mid] = true;
                                    }
                                }
                            }
                        }
                        // Preserve passport_photo_url from snapshot onto relational student rows for student/parent pull
                        if (!empty($result['students']) && !empty($snapData['students']) && is_array($snapData['students'])) {
                            $photoBySid = [];
                            foreach ($snapData['students'] as $sst) {
                                if (!empty($sst['student_id']) && !empty($sst['passport_photo_url'])) {
                                    $photoBySid[(int)$sst['student_id']] = $sst['passport_photo_url'];
                                }
                            }
                            if (!empty($photoBySid)) {
                                foreach ($result['students'] as &$rst) {
                                    $sidKey = (int)($rst['student_id'] ?? 0);
                                    if (empty($rst['passport_photo_url']) && isset($photoBySid[$sidKey])) {
                                        $rst['passport_photo_url'] = $photoBySid[$sidKey];
                                    }
                                }
                                unset($rst);
                            }
                        }
                        if (!empty($snapData['shared_whiteboard']) && is_array($snapData['shared_whiteboard']) && !empty($snapData['shared_whiteboard']['authorized_for_students'])) {
                            $result['shared_whiteboard'] = $snapData['shared_whiteboard'];
                        } else {
                            $result['shared_whiteboard'] = [
                                'authorized_for_students' => false,
                                'allow_student_draw' => false,
                                'background' => 'blank',
                                'items' => []
                            ];
                        }
                    }
                    unset($result['password_reset_tokens']);
                }
            }
        } catch (Exception $e) {
            // Snapshot table optional on initial setup
        }

        $resultsLockedForLearners = false;
        if (!$isStaff) {
            $rl = $result['result_lock'] ?? null;
            $normalizeTermKey = function ($t): string {
                return strtoupper(trim((string)preg_replace('/\s+/', ' ', (string)$t)));
            };
            $isTermLockedFn = function ($lockObj, $term) use ($normalizeTermKey): bool {
                $fallback = (is_array($lockObj) && array_key_exists('locked_for_learners', $lockObj))
                    ? (bool)$lockObj['locked_for_learners']
                    : true;
                if (!$term || !is_array($lockObj) || empty($lockObj['term_locks']) || !is_array($lockObj['term_locks'])) {
                    return $fallback;
                }
                $key = $normalizeTermKey($term);
                if (isset($lockObj['term_locks'][$key]) && is_array($lockObj['term_locks'][$key]) && array_key_exists('locked_for_learners', $lockObj['term_locks'][$key])) {
                    return (bool)$lockObj['term_locks'][$key]['locked_for_learners'];
                }
                foreach ($lockObj['term_locks'] as $k => $v) {
                    if ($normalizeTermKey($k) === $key && is_array($v) && array_key_exists('locked_for_learners', $v)) {
                        return (bool)$v['locked_for_learners'];
                    }
                }
                return $fallback;
            };

            $isStudentLockedFn = function ($lockObj, $studentId, $term) use ($normalizeTermKey): bool {
                if (!is_array($lockObj)) return false;
                $sidStr = (string)((int)$studentId);
                if ($term && !empty($lockObj['term_student_locks']) && is_array($lockObj['term_student_locks'])) {
                    $key = $normalizeTermKey($term);
                    $termMap = $lockObj['term_student_locks'][$key] ?? null;
                    if (!$termMap) {
                        foreach ($lockObj['term_student_locks'] as $k => $v) {
                            if ($normalizeTermKey($k) === $key) {
                                $termMap = $v;
                                break;
                            }
                        }
                    }
                    if (is_array($termMap)) {
                        $entry = $termMap[$sidStr] ?? ($termMap[(int)$studentId] ?? null);
                        if (is_array($entry) && array_key_exists('locked', $entry)) {
                            return (bool)$entry['locked'];
                        }
                    }
                }
                if (!empty($lockObj['student_locks']) && is_array($lockObj['student_locks'])) {
                    $entry = $lockObj['student_locks'][$sidStr] ?? ($lockObj['student_locks'][(int)$studentId] ?? null);
                    if (is_array($entry) && array_key_exists('locked', $entry)) {
                        return (bool)$entry['locked'];
                    }
                }
                return false;
            };

            $activeSysTerm = (is_array($result['system_info'] ?? null) && !empty($result['system_info']['current_term']))
                ? (string)$result['system_info']['current_term']
                : 'TERM 2 2026';
            $isTermLockedActive = $isTermLockedFn($rl, $activeSysTerm);
            $areAllMyStudentsLocked = !empty($studentIds) && count(array_filter(
                $studentIds,
                fn($sid) => $isStudentLockedFn($rl, $sid, $activeSysTerm)
            )) === count($studentIds);
            $resultsLockedForLearners = $isTermLockedActive || $areAllMyStudentsLocked;

            $examTermLookup = [];
            if (!empty($result['exams']) && is_array($result['exams'])) {
                foreach ($result['exams'] as $ex) {
                    if (isset($ex['exam_id'])) {
                        $examTermLookup[(int)$ex['exam_id']] = (string)($ex['term'] ?? $activeSysTerm);
                    }
                }
            }

            if (!empty($result['marks']) && is_array($result['marks'])) {
                $result['marks'] = array_values(array_filter(
                    $result['marks'],
                    fn($m) => !$isTermLockedFn($rl, $m['term'] ?? $activeSysTerm) && !$isStudentLockedFn($rl, (int)($m['student_id'] ?? 0), $m['term'] ?? $activeSysTerm)
                ));
            }
            if (!empty($result['subject_scores']) && is_array($result['subject_scores'])) {
                $result['subject_scores'] = array_values(array_filter(
                    $result['subject_scores'],
                    fn($ss) => !$isTermLockedFn($rl, $ss['term'] ?? $activeSysTerm) && !$isStudentLockedFn($rl, (int)($ss['student_id'] ?? 0), $ss['term'] ?? $activeSysTerm)
                ));
            }
            if (!empty($result['exam_marks']) && is_array($result['exam_marks'])) {
                $result['exam_marks'] = array_values(array_filter(
                    $result['exam_marks'],
                    function ($em) use ($rl, $examTermLookup, $activeSysTerm, $isTermLockedFn, $isStudentLockedFn) {
                        $exTerm = $examTermLookup[(int)($em['exam_id'] ?? 0)] ?? $activeSysTerm;
                        return !$isTermLockedFn($rl, $exTerm) && !$isStudentLockedFn($rl, (int)($em['student_id'] ?? 0), $exTerm);
                    }
                ));
            }
        }

        // Multi-campus isolation & workspace switching (Superadmins can pass ?campus_id=<id|ALL>)
        $authPrivs = is_array($authUser['privileges'] ?? null) ? $authUser['privileges'] : [];
        if (empty($authPrivs) && !empty($authUser['id'])) {
            $lookupUsers = !empty($result['users']) && is_array($result['users'])
                ? $result['users']
                : (!empty($snapData['users']) && is_array($snapData['users']) ? $snapData['users'] : []);
            foreach ($lookupUsers as $lu) {
                if (is_array($lu) && (int)($lu['id'] ?? 0) === (int)$authUser['id'] && is_array($lu['privileges'] ?? null)) {
                    $authPrivs = $lu['privileges'];
                    break;
                }
            }
        }
        $canManageAll = (($authUser['role'] ?? '') === 'superadmin') || !empty($authPrivs['can_manage_all_schools']);
        $allCampuses = is_array($result['campuses'] ?? null) ? $result['campuses'] : [];
        $primaryCampusId = !empty($allCampuses[0]['campus_id']) ? (string)$allCampuses[0]['campus_id'] : 'campus_sec';
        $requestedCampus = trim((string)($_GET['campus_id'] ?? ''));

        if ($canManageAll) {
            $effectiveCampusId = ($requestedCampus !== '' && strtoupper($requestedCampus) !== 'ALL') ? $requestedCampus : 'ALL';
        } else {
            $assignedCid = trim((string)($authUser['campus_id'] ?? ''));
            $effectiveCampusId = ($assignedCid !== '' && strtoupper($assignedCid) !== 'ALL') ? $assignedCid : $primaryCampusId;
        }
        $allowUnassigned = count($allCampuses) <= 1;

        if ($isStaff) {
            $result['active_campus_id'] = ($effectiveCampusId === 'ALL') ? 'all' : $effectiveCampusId;
            if ($effectiveCampusId !== 'ALL') {
                if (!empty($result['users']) && is_array($result['users'])) {
                    $result['users'] = array_values(array_filter($result['users'], function ($u) use ($canManageAll, $effectiveCampusId, $allowUnassigned) {
                        if (!is_array($u)) return false;
                        $uRole = strtolower((string)($u['role'] ?? ''));
                        $uPrivs = is_array($u['privileges'] ?? null) ? $u['privileges'] : [];
                        $uIsCross = ($uRole === 'superadmin') || !empty($uPrivs['can_manage_all_schools']);
                        if ($uIsCross) return $canManageAll;
                        $uCid = trim((string)($u['campus_id'] ?? ''));
                        if ($uCid === '') return $allowUnassigned;
                        return $uCid === $effectiveCampusId;
                    }));
                }

                $strictScopedKeys = [
                    'academic_years', 'batches', 'classes', 'deleted_classes', 'teachers', 'students',
                    'subject_assignments', 'attendance', 'marks', 'subject_scores', 'student_electives',
                    'graduation_records', 'exams', 'exam_marks', 'fees', 'fee_structures', 'fee_transactions',
                    'fee_reminders', 'staff_payroll_profiles', 'payslips', 'quickbooks_sync_logs',
                    'timetable', 'vehicles', 'routes', 'transport_assignments', 'hostel_blocks',
                    'hostel_rooms', 'hostel_allocations', 'exeat_permits', 'meal_cards', 'meal_logs',
                    'weekly_meal_marking', 'learning_materials', 'homework_submissions', 'online_exams',
                    'online_exam_submissions', 'syllabus_topics', 'student_topic_progress',
                    'grade_resource_attachments', 'live_lessons', 'live_lesson_attendance',
                    'live_lesson_join_requests', 'jolly_phonics_plans', 'notices', 'student_admissions',
                    'password_reset_requests', 'login_audit_logs', 'result_download_logs',
                    'counselling_records', 'inventory_movements', 'store_requisitions',
                    'transport_attendance', 'vehicle_maintenance', 'school_budgets',
                    'department_activities', 'lesson_plans'
                ];
                foreach ($strictScopedKeys as $scKey) {
                    if (!empty($result[$scKey]) && is_array($result[$scKey])) {
                        $result[$scKey] = array_values(array_filter($result[$scKey], function ($row) use ($effectiveCampusId, $allowUnassigned) {
                            if (!is_array($row)) return false;
                            $rowCid = trim((string)($row['campus_id'] ?? ($row['school_id'] ?? '')));
                            if ($rowCid === '') return $allowUnassigned;
                            if (strtoupper($rowCid) === 'ALL') return false;
                            return $rowCid === $effectiveCampusId;
                        }));
                    }
                }
                foreach (['subjects', 'academic_pathways', 'subject_combinations', 'school_sections', 'calendar_events'] as $globalScopedKey) {
                    if (!empty($result[$globalScopedKey]) && is_array($result[$globalScopedKey])) {
                        $result[$globalScopedKey] = array_values(array_filter($result[$globalScopedKey], function ($row) use ($effectiveCampusId, $allowUnassigned) {
                            if (!is_array($row)) return false;
                            $rowCid = trim((string)($row['campus_id'] ?? ($row['school_id'] ?? '')));
                            if ($rowCid === '') return $allowUnassigned;
                            if (strtoupper($rowCid) === 'ALL') return true;
                            return $rowCid === $effectiveCampusId;
                        }));
                    }
                }

                // Overlay selected school settings & branding onto system_info
                $targetCampus = null;
                foreach ($allCampuses as $cItem) {
                    if (is_array($cItem) && (string)($cItem['campus_id'] ?? '') === $effectiveCampusId) {
                        $targetCampus = $cItem;
                        break;
                    }
                }
                if (is_array($targetCampus)) {
                    $isPrimaryTarget = ($effectiveCampusId === $primaryCampusId);
                    $baseSi = is_array($result['system_info'] ?? null) ? $result['system_info'] : [];
                    $overlaidSi = $isPrimaryTarget ? $baseSi : [];
                    $overlaidSi['school_name'] = $targetCampus['name'] ?? ($isPrimaryTarget ? ($baseSi['school_name'] ?? 'School Portal') : 'School Portal');
                    foreach (['motto', 'address', 'phone', 'email', 'website', 'center_no', 'principal_name', 'principal_title', 'exam_officer_name', 'logo_url', 'academic_year', 'current_term', 'next_term_begins', 'currency_symbol', 'currency_code'] as $siField) {
                        if (array_key_exists($siField, $targetCampus)) {
                            $overlaidSi[$siField] = $targetCampus[$siField];
                        }
                    }
                    if (array_key_exists('logo_removed', $targetCampus)) {
                        $overlaidSi['logo_removed'] = (bool)$targetCampus['logo_removed'];
                    }
                    if (array_key_exists('scenery_photo_enabled', $targetCampus)) {
                        $overlaidSi['scenery_photo_enabled'] = (bool)$targetCampus['scenery_photo_enabled'];
                    }
                    if (!empty($baseSi['main_domain']) && $canManageAll) {
                        $overlaidSi['main_domain'] = $baseSi['main_domain'];
                    }
                    $overlaidSi['facilities'] = [
                        'has_transport' => array_key_exists('has_transport_service', $targetCampus) ? (bool)$targetCampus['has_transport_service'] : ($isPrimaryTarget ? ($baseSi['facilities']['has_transport'] ?? true) : true),
                        'has_meals' => array_key_exists('has_meal_card_service', $targetCampus) ? (bool)$targetCampus['has_meal_card_service'] : ($isPrimaryTarget ? ($baseSi['facilities']['has_meals'] ?? true) : true),
                        'has_boarding' => array_key_exists('has_boarding_service', $targetCampus) ? (bool)$targetCampus['has_boarding_service'] : ($isPrimaryTarget ? ($baseSi['facilities']['has_boarding'] ?? false) : false),
                    ];
                    foreach ([
                        'report_font_scale', 'report_layout_config', 'class_report_layouts',
                        'marks_calculation_criteria', 'class_marks_calculation_criteria', 'grading_policies',
                        'term_assessment_columns', 'term_report_columns', 'class_term_report_columns',
                        'term_secondary_columns', 'class_term_secondary_columns',
                        'term_report_rows_config', 'class_term_report_rows_config',
                        'timetable_slots', 'class_timetable_slots'
                    ] as $layoutField) {
                        if (array_key_exists($layoutField, $targetCampus)) {
                            $overlaidSi[$layoutField] = $targetCampus[$layoutField];
                        }
                    }
                    $result['system_info'] = $overlaidSi;
                    if (!empty($targetCampus['grading_scales']) && is_array($targetCampus['grading_scales'])) {
                        $result['grading_scales'] = $targetCampus['grading_scales'];
                    }
                    if (array_key_exists('assessment_columns', $targetCampus) && is_array($targetCampus['assessment_columns'])) {
                        $result['assessment_columns'] = $targetCampus['assessment_columns'];
                    }
                    if (array_key_exists('assessment_columns_customized', $targetCampus)) {
                        $result['assessment_columns_customized'] = (bool)$targetCampus['assessment_columns_customized'];
                    }
                    if (!empty($targetCampus['result_lock']) && is_array($targetCampus['result_lock'])) {
                        $result['result_lock'] = $targetCampus['result_lock'];
                    } elseif (!$isPrimaryTarget) {
                        $result['result_lock'] = ['locked_for_learners' => false, 'locked_message' => 'Results are currently under administrative review.'];
                    }
                    if (!empty($targetCampus['finance_settings']) && is_array($targetCampus['finance_settings'])) {
                        $result['finance_settings'] = $targetCampus['finance_settings'];
                    } elseif (!$isPrimaryTarget) {
                        $result['finance_settings'] = ['currency_code' => $targetCampus['currency_code'] ?? 'ZMW'];
                    }
                    if (!empty($targetCampus['shared_whiteboard']) && is_array($targetCampus['shared_whiteboard'])) {
                        $result['shared_whiteboard'] = $targetCampus['shared_whiteboard'];
                    }
                    if (!empty($targetCampus['auto_sms_rules']) && is_array($targetCampus['auto_sms_rules'])) {
                        $result['auto_sms_rules'] = $targetCampus['auto_sms_rules'];
                    }
                }
            } elseif (!empty($result['users']) && is_array($result['users']) && !$canManageAll) {
                $result['users'] = array_values(array_filter($result['users'], function ($u) {
                    if (!is_array($u)) return false;
                    $uRole = strtolower((string)($u['role'] ?? ''));
                    $uPrivs = is_array($u['privileges'] ?? null) ? $u['privileges'] : [];
                    return ($uRole !== 'superadmin') && empty($uPrivs['can_manage_all_schools']);
                }));
            }

            if (!$canManageAll && !empty($result['campuses']) && is_array($result['campuses'])) {
                $result['campuses'] = array_values(array_filter($result['campuses'], fn($c) => is_array($c) && (string)($c['campus_id'] ?? '') === $effectiveCampusId));
            }
        }
        if (!$canManageAll) {
            if (is_array($result['system_info'] ?? null)) {
                unset($result['system_info']['main_domain']);
            }
            if (!empty($result['campuses']) && is_array($result['campuses'])) {
                foreach ($result['campuses'] as &$cpItem) {
                    if (is_array($cpItem)) {
                        unset($cpItem['custom_domain']);
                    }
                }
                unset($cpItem);
            }
        }

        $isInitialized = $hasSnapshot || (!empty($result['students']) && count($result['students']) > 0);
        echo json_encode([
            'success' => true,
            'initialized' => $isInitialized,
            'source' => 'mysql',
            'effective_campus_id' => $effectiveCampusId,
            'results_locked' => $resultsLockedForLearners,
            'data' => $result,
            'updated_at' => $snapUpdatedAt,
            'pulled_at' => date('Y-m-d H:i:s')
        ]);
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'message' => 'Failed to pull data from MySQL.'
        ]);
    }
    exit;
}

// ----------------------------------------------------
// 3. PUSH: Seed or Sync client state to MySQL (FK-Safe Order)
// ----------------------------------------------------
if ($action === 'push' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $raw = file_get_contents('php://input');
    $payload = json_decode($raw, true);

    if (!$payload || !is_array($payload)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Invalid JSON payload received.']);
        exit;
    }

    $updatedAt = date('Y-m-d H:i:s');
    $snapshotSaved = false;
    $prevSnapData = null;
    try {
        ensureSnapshotTable($db);
        $snapshotPayload = $payload;
        unset($snapshotPayload['password_reset_tokens']);
        // Preserve existing server-managed password_reset_tokens and merge any unpulled pending password_reset_requests
        try {
            $prevSnapStmt = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
            $prevSnapRow = $prevSnapStmt ? $prevSnapStmt->fetch(PDO::FETCH_ASSOC) : null;
            if ($prevSnapRow && !empty($prevSnapRow['state_json'])) {
                $prevSnapData = json_decode($prevSnapRow['state_json'], true);
                if (is_array($prevSnapData)) {
                    $pushUserPrivs = is_array($authUser['privileges'] ?? null) ? $authUser['privileges'] : [];
                    if (empty($pushUserPrivs) && !empty($authUser['id']) && is_array($prevSnapData['users'] ?? null)) {
                        foreach ($prevSnapData['users'] as $pu) {
                            if (is_array($pu) && (int)($pu['id'] ?? 0) === (int)$authUser['id'] && is_array($pu['privileges'] ?? null)) {
                                $pushUserPrivs = $pu['privileges'];
                                break;
                            }
                        }
                    }
                    $isCrossTenantPush = (($authUser['role'] ?? '') === 'superadmin') || !empty($pushUserPrivs['can_manage_all_schools']);
                    $primaryCampusPhp = !empty($prevSnapData['campuses'][0]['campus_id'])
                        ? (string)$prevSnapData['campuses'][0]['campus_id']
                        : (!empty($payload['campuses'][0]['campus_id']) ? (string)$payload['campuses'][0]['campus_id'] : 'campus_sec');
                    $reqPushCampus = trim((string)($payload['active_campus_id'] ?? ''));
                    if ($isCrossTenantPush) {
                        $effectivePushCampus = ($reqPushCampus !== '' && strtoupper($reqPushCampus) !== 'ALL') ? $reqPushCampus : 'ALL';
                    } else {
                        $assignedPushCid = trim((string)($authUser['campus_id'] ?? ''));
                        $effectivePushCampus = ($assignedPushCid !== '' && strtoupper($assignedPushCid) !== 'ALL') ? $assignedPushCid : $primaryCampusPhp;
                    }
                    // Never persist one client's active workspace selection as a forced global active_campus_id
                    $snapshotPayload['active_campus_id'] = !empty($prevSnapData['active_campus_id']) ? (string)$prevSnapData['active_campus_id'] : 'all';

                    if (!$isCrossTenantPush) {
                        if (is_array($snapshotPayload['system_info'] ?? null)) {
                            $prevMainDomain = (string)($prevSnapData['system_info']['main_domain'] ?? '');
                            $snapshotPayload['system_info']['main_domain'] = $prevMainDomain;
                        }
                    } else {
                        if (is_array($snapshotPayload['system_info'] ?? null) && array_key_exists('main_domain', $snapshotPayload['system_info'])) {
                            $snapshotPayload['system_info']['main_domain'] = implode(', ', parseDomainListPhp((string)$snapshotPayload['system_info']['main_domain']));
                        }
                    }

                    // Preserve other tenants' campuses & records when pushing inside a specific campus
                    if ($effectivePushCampus !== 'ALL') {
                        $prevCampusesList = is_array($prevSnapData['campuses'] ?? null) ? $prevSnapData['campuses'] : [];
                        $incCampusesList = is_array($snapshotPayload['campuses'] ?? null) ? $snapshotPayload['campuses'] : [];
                        $mergedCampusesMap = [];
                        foreach ($prevCampusesList as $pc) {
                            if (is_array($pc) && !empty($pc['campus_id'])) {
                                $mergedCampusesMap[(string)$pc['campus_id']] = $pc;
                            }
                        }
                        foreach ($incCampusesList as $sc) {
                            if (!is_array($sc) || empty($sc['campus_id'])) continue;
                            $cidKey = (string)$sc['campus_id'];
                            if ($cidKey !== $effectivePushCampus && (!$isCrossTenantPush || isset($mergedCampusesMap[$cidKey]))) {
                                continue;
                            }
                            if (!$isCrossTenantPush) {
                                $prevC = $mergedCampusesMap[$cidKey] ?? null;
                                if ($prevC && array_key_exists('custom_domain', $prevC)) {
                                    $sc['custom_domain'] = $prevC['custom_domain'];
                                } else {
                                    unset($sc['custom_domain']);
                                }
                            } elseif (array_key_exists('custom_domain', $sc)) {
                                $sc['custom_domain'] = implode(', ', parseDomainListPhp((string)$sc['custom_domain']));
                            }
                            if (array_key_exists('portal_slug', $sc)) {
                                $normSlug = normalizePortalSlugPhp((string)$sc['portal_slug']);
                                $sc['portal_slug'] = $normSlug !== '' ? $normSlug : getCampusPortalSlugPhp($sc);
                            }
                            $mergedCampusesMap[$cidKey] = isset($mergedCampusesMap[$cidKey]) ? array_merge($mergedCampusesMap[$cidKey], $sc) : $sc;
                        }
                        // Stamp incoming settings onto the target campus record
                        if (isset($mergedCampusesMap[$effectivePushCampus])) {
                            $targetC = $mergedCampusesMap[$effectivePushCampus];
                            $incSi = is_array($snapshotPayload['system_info'] ?? null) ? $snapshotPayload['system_info'] : [];
                            if (!empty($incSi)) {
                                if (!empty($incSi['school_name'])) $targetC['name'] = $incSi['school_name'];
                                foreach (['motto', 'address', 'phone', 'email', 'website', 'center_no', 'principal_name', 'principal_title', 'exam_officer_name', 'logo_url', 'academic_year', 'current_term', 'next_term_begins', 'currency_symbol', 'currency_code'] as $siF) {
                                    if (array_key_exists($siF, $incSi)) $targetC[$siF] = $incSi[$siF];
                                }
                                if (array_key_exists('logo_removed', $incSi) && $isCrossTenantPush) {
                                    $targetC['logo_removed'] = (bool)$incSi['logo_removed'];
                                }
                                if (array_key_exists('scenery_photo_enabled', $incSi)) {
                                    $targetC['scenery_photo_enabled'] = (bool)$incSi['scenery_photo_enabled'];
                                }
                                if (!empty($incSi['facilities']) && is_array($incSi['facilities'])) {
                                    $targetC['has_transport_service'] = (bool)($incSi['facilities']['has_transport'] ?? true);
                                    $targetC['has_meal_card_service'] = (bool)($incSi['facilities']['has_meals'] ?? true);
                                    $targetC['has_boarding_service'] = (bool)($incSi['facilities']['has_boarding'] ?? false);
                                }
                            }
                            foreach (['grading_scales', 'assessment_columns', 'assessment_columns_customized', 'result_lock', 'finance_settings', 'shared_whiteboard', 'auto_sms_rules'] as $cfgF) {
                                if (array_key_exists($cfgF, $snapshotPayload)) {
                                    $targetC[$cfgF] = $snapshotPayload[$cfgF];
                                }
                            }
                            $mergedCampusesMap[$effectivePushCampus] = $targetC;
                        }
                        $snapshotPayload['campuses'] = array_values($mergedCampusesMap);

                        // Do not overwrite root primary school system_info/settings when pushing from a secondary tenant
                        if ($effectivePushCampus !== $primaryCampusPhp) {
                            $prevSysInfo = is_array($prevSnapData['system_info'] ?? null) ? $prevSnapData['system_info'] : [];
                            if ($isCrossTenantPush && is_array($snapshotPayload['system_info'] ?? null) && array_key_exists('main_domain', $snapshotPayload['system_info'])) {
                                $prevSysInfo['main_domain'] = $snapshotPayload['system_info']['main_domain'];
                            }
                            $snapshotPayload['system_info'] = $prevSysInfo;
                            foreach (['grading_scales', 'assessment_columns', 'assessment_columns_customized', 'result_lock', 'finance_settings', 'shared_whiteboard', 'auto_sms_rules'] as $cfgF) {
                                if (array_key_exists($cfgF, $prevSnapData)) {
                                    $snapshotPayload[$cfgF] = $prevSnapData[$cfgF];
                                } else {
                                    unset($snapshotPayload[$cfgF]);
                                }
                            }
                        }

                        // Preserve cross-campus users and other tenants' users in snapshot
                        if (is_array($prevSnapData['users'] ?? null) && is_array($snapshotPayload['users'] ?? null)) {
                            $mergedUsersMap = [];
                            foreach ($prevSnapData['users'] as $pu) {
                                if (!is_array($pu) || empty($pu['id'])) continue;
                                $pRole = strtolower((string)($pu['role'] ?? ''));
                                $pPrivs = is_array($pu['privileges'] ?? null) ? $pu['privileges'] : [];
                                $pIsCross = ($pRole === 'superadmin') || !empty($pPrivs['can_manage_all_schools']);
                                $pCid = trim((string)($pu['campus_id'] ?? ''));
                                if ($pIsCross || ($pCid !== '' && $pCid !== $effectivePushCampus)) {
                                    $mergedUsersMap[(int)$pu['id']] = $pu;
                                }
                            }
                            foreach ($snapshotPayload['users'] as $iu) {
                                if (!is_array($iu) || empty($iu['id'])) continue;
                                $uidKey = (int)$iu['id'];
                                $iRole = strtolower((string)($iu['role'] ?? ''));
                                $iPrivs = is_array($iu['privileges'] ?? null) ? $iu['privileges'] : [];
                                $iIsCross = ($iRole === 'superadmin') || !empty($iPrivs['can_manage_all_schools']);
                                if ($iIsCross && !$isCrossTenantPush) continue;
                                if (isset($mergedUsersMap[$uidKey]) && !$isCrossTenantPush) continue;
                                if (!$iIsCross && empty($iu['campus_id'])) {
                                    $iu['campus_id'] = $effectivePushCampus;
                                }
                                $mergedUsersMap[$uidKey] = $iu;
                            }
                            $snapshotPayload['users'] = array_values($mergedUsersMap);
                        }

                        // Preserve other tenants' operational records in snapshot collections
                        $tenantMergeKeys = [
                            'academic_years', 'batches', 'classes', 'teachers', 'students', 'subject_assignments',
                            'attendance', 'marks', 'subject_scores', 'student_electives', 'exams', 'exam_marks',
                            'fees', 'fee_structures', 'fee_transactions', 'fee_reminders', 'staff_payroll_profiles',
                            'payslips', 'timetable', 'vehicles', 'routes', 'transport_assignments', 'hostel_blocks',
                            'hostel_rooms', 'hostel_allocations', 'exeat_permits', 'meal_cards', 'meal_logs',
                            'weekly_meal_marking', 'learning_materials', 'homework_submissions', 'online_exams',
                            'online_exam_submissions', 'syllabus_topics', 'student_topic_progress',
                            'grade_resource_attachments', 'live_lessons', 'jolly_phonics_plans', 'notices',
                            'student_admissions', 'graduation_records',
                            'counselling_records', 'inventory_movements', 'store_requisitions',
                            'transport_attendance', 'vehicle_maintenance', 'school_budgets',
                            'department_activities', 'lesson_plans'
                        ];
                        foreach ($tenantMergeKeys as $tKey) {
                            if (!is_array($prevSnapData[$tKey] ?? null) || !is_array($snapshotPayload[$tKey] ?? null)) continue;
                            $otherRows = array_values(array_filter($prevSnapData[$tKey], function ($r) use ($effectivePushCampus) {
                                $rcid = trim((string)($r['campus_id'] ?? ($r['school_id'] ?? '')));
                                return $rcid !== '' && strtoupper($rcid) !== 'ALL' && $rcid !== $effectivePushCampus;
                            }));
                            $ownRows = [];
                            foreach ($snapshotPayload[$tKey] as $ir) {
                                if (!is_array($ir)) continue;
                                $rcid = trim((string)($ir['campus_id'] ?? ($ir['school_id'] ?? '')));
                                if ($rcid !== '' && strtoupper($rcid) !== 'ALL' && $rcid !== $effectivePushCampus) continue;
                                if ($rcid === '') $ir['campus_id'] = $effectivePushCampus;
                                $ownRows[] = $ir;
                            }
                            $snapshotPayload[$tKey] = array_merge($otherRows, $ownRows);
                        }
                    } elseif (is_array($snapshotPayload['campuses'] ?? null)) {
                        foreach ($snapshotPayload['campuses'] as &$sc) {
                            if (!is_array($sc)) continue;
                            if ($isCrossTenantPush && array_key_exists('custom_domain', $sc)) {
                                $sc['custom_domain'] = implode(', ', parseDomainListPhp((string)$sc['custom_domain']));
                            }
                            if (array_key_exists('portal_slug', $sc)) {
                                $normSlug = normalizePortalSlugPhp((string)$sc['portal_slug']);
                                $sc['portal_slug'] = $normSlug !== '' ? $normSlug : getCampusPortalSlugPhp($sc);
                            }
                        }
                        unset($sc);
                    }
                    // Preserve confidential counselling records if the pushing user lacks guidance authorization
                    $isGuidancePushAuthorized = in_array(strtolower((string)($authUser['role'] ?? '')), $adminRoles, true)
                        || !empty($pushUserPrivs['can_access_guidance'])
                        || (($pushUserPrivs['role_preset'] ?? '') === 'guidance_counselor');
                    if (!$isGuidancePushAuthorized && array_key_exists('counselling_records', $prevSnapData)) {
                        $snapshotPayload['counselling_records'] = $prevSnapData['counselling_records'];
                    }
                    if (!empty($prevSnapData['password_reset_tokens'])) {
                        $snapshotPayload['password_reset_tokens'] = $prevSnapData['password_reset_tokens'];
                    }
                    $incomingReqs = is_array($snapshotPayload['password_reset_requests'] ?? null) ? $snapshotPayload['password_reset_requests'] : [];
                    $existingReqs = is_array($prevSnapData['password_reset_requests'] ?? null) ? $prevSnapData['password_reset_requests'] : [];
                    if (!empty($existingReqs)) {
                        $mergedReqs = $incomingReqs;
                        $seenIds = [];
                        foreach ($mergedReqs as $mr) {
                            if (!empty($mr['request_id'])) $seenIds[(string)$mr['request_id']] = true;
                        }
                        foreach ($existingReqs as $er) {
                            $rid = (string)($er['request_id'] ?? '');
                            if ($rid !== '' && !isset($seenIds[$rid])) {
                                $mergedReqs[] = $er;
                            }
                        }
                        $snapshotPayload['password_reset_requests'] = $mergedReqs;
                    }
                    $mergeAuditLogs = function (array $serverLogs, array $clientLogs): array {
                        $seen = [];
                        $merged = [];
                        foreach (array_merge($serverLogs, $clientLogs) as $item) {
                            if (!is_array($item) || empty($item['log_id'])) continue;
                            $lid = (string)$item['log_id'];
                            if (isset($seen[$lid])) continue;
                            $seen[$lid] = true;
                            $merged[] = $item;
                        }
                        usort($merged, fn($a, $b) => strcmp((string)($b['timestamp'] ?? ''), (string)($a['timestamp'] ?? '')));
                        return array_slice($merged, 0, 500);
                    };
                    $snapshotPayload['login_audit_logs'] = $mergeAuditLogs(
                        is_array($prevSnapData['login_audit_logs'] ?? null) ? $prevSnapData['login_audit_logs'] : [],
                        is_array($snapshotPayload['login_audit_logs'] ?? null) ? $snapshotPayload['login_audit_logs'] : []
                    );
                    $snapshotPayload['result_download_logs'] = $mergeAuditLogs(
                        is_array($prevSnapData['result_download_logs'] ?? null) ? $prevSnapData['result_download_logs'] : [],
                        is_array($snapshotPayload['result_download_logs'] ?? null) ? $snapshotPayload['result_download_logs'] : []
                    );
                    // Preserve pupil-submitted join requests & attendance from being overwritten by stale staff pushes
                    $prevJoinReqs = is_array($prevSnapData['live_lesson_join_requests'] ?? null) ? $prevSnapData['live_lesson_join_requests'] : [];
                    $incJoinReqs = is_array($snapshotPayload['live_lesson_join_requests'] ?? null) ? $snapshotPayload['live_lesson_join_requests'] : [];
                    $jrMap = [];
                    $normReqKey = function ($r) {
                        $k = trim((string)($r['request_key'] ?? ($r['request_id'] ?? '')));
                        if ($k === '' && !empty($r['lesson_id']) && !empty($r['user_id'])) {
                            $k = $r['lesson_id'] . '::' . $r['user_id'];
                        }
                        return $k;
                    };
                    foreach ($prevJoinReqs as $jr) {
                        if (!is_array($jr)) continue;
                        $k = $normReqKey($jr);
                        if ($k !== '') {
                            $jr['request_key'] = $k;
                            $jr['request_id'] = $k;
                            $jrMap[$k] = $jr;
                        }
                    }
                    foreach ($incJoinReqs as $jr) {
                        if (!is_array($jr)) continue;
                        $k = $normReqKey($jr);
                        if ($k === '') continue;
                        $jr['request_key'] = $k;
                        $jr['request_id'] = $k;
                        if (!isset($jrMap[$k])) {
                            $jrMap[$k] = $jr;
                        } else {
                            $prev = $jrMap[$k];
                            $st = $jr['status'] ?? 'pending';
                            if ($st === 'approved' || $st === 'rejected') {
                                if (empty($prev['reviewed_at']) || strcmp((string)($jr['reviewed_at'] ?? ''), (string)($prev['reviewed_at'] ?? '')) >= 0) {
                                    $jrMap[$k] = array_merge($prev, $jr);
                                }
                            } elseif (($prev['status'] ?? 'pending') === 'pending') {
                                if (strcmp((string)($jr['requested_at'] ?? ''), (string)($prev['requested_at'] ?? '')) >= 0) {
                                    $jrMap[$k] = array_merge($prev, $jr);
                                }
                            }
                        }
                    }
                    $snapshotPayload['live_lesson_join_requests'] = array_values($jrMap);

                    $prevAtt = is_array($prevSnapData['live_lesson_attendance'] ?? null) ? $prevSnapData['live_lesson_attendance'] : [];
                    $incAtt = is_array($snapshotPayload['live_lesson_attendance'] ?? null) ? $snapshotPayload['live_lesson_attendance'] : [];
                    $attMap = [];
                    foreach (array_merge($prevAtt, $incAtt) as $att) {
                        if (!is_array($att)) continue;
                        $k = trim((string)($att['attendance_key'] ?? ''));
                        if ($k === '' && !empty($att['lesson_id']) && !empty($att['student_id'])) {
                            $k = $att['lesson_id'] . '::' . $att['student_id'];
                        }
                        if ($k === '') continue;
                        $att['attendance_key'] = $k;
                        if (!isset($attMap[$k])) {
                            $attMap[$k] = $att;
                        } else {
                            $prevSeen = (string)($attMap[$k]['last_seen_at'] ?? ($attMap[$k]['joined_at'] ?? ''));
                            $incSeen = (string)($att['last_seen_at'] ?? ($att['joined_at'] ?? ''));
                            if (strcmp($incSeen, $prevSeen) >= 0) {
                                $attMap[$k] = array_merge($attMap[$k], $att);
                            }
                        }
                    }
                    $snapshotPayload['live_lesson_attendance'] = array_values($attMap);

                    // Auto-archive any class present in previous snapshot that disappeared without an explicit deleted_classes archive
                    $prevDeleted = is_array($prevSnapData['deleted_classes'] ?? null) ? $prevSnapData['deleted_classes'] : [];
                    $incDeleted = is_array($snapshotPayload['deleted_classes'] ?? null) ? $snapshotPayload['deleted_classes'] : null;
                    $mergedDeleted = ($incDeleted !== null) ? $incDeleted : $prevDeleted;

                    if (is_array($snapshotPayload['classes'] ?? null) && is_array($prevSnapData['classes'] ?? null)) {
                        $incomingClassIds = [];
                        foreach ($snapshotPayload['classes'] as $nc) {
                            if (isset($nc['class_id'])) $incomingClassIds[(int)$nc['class_id']] = true;
                        }
                        $archivedClassIds = [];
                        foreach ($mergedDeleted as $da) {
                            if (isset($da['class_id'])) $archivedClassIds[(int)$da['class_id']] = true;
                        }
                        $prevStudents = is_array($prevSnapData['students'] ?? null) ? $prevSnapData['students'] : [];
                        $prevAssigns = is_array($prevSnapData['subject_assignments'] ?? null) ? $prevSnapData['subject_assignments'] : [];
                        foreach ($prevSnapData['classes'] as $oldCls) {
                            $oldCid = (int)($oldCls['class_id'] ?? 0);
                            if ($oldCid <= 0 || isset($incomingClassIds[$oldCid]) || isset($archivedClassIds[$oldCid])) continue;
                            $formerStudents = array_values(array_filter($prevStudents, fn($s) => (int)($s['class_id'] ?? 0) === $oldCid));
                            $formerAssigns = array_values(array_filter($prevAssigns, fn($sa) => (int)($sa['class_id'] ?? 0) === $oldCid));
                            array_unshift($mergedDeleted, [
                                'archive_id' => 'delcls_php_' . $oldCid . '_' . time(),
                                'class_id' => $oldCid,
                                'class_name' => $oldCls['class_name'] ?? ('Class #' . $oldCid),
                                'section' => $oldCls['section'] ?? 'A',
                                'room_number' => $oldCls['room_number'] ?? null,
                                'capacity' => (int)($oldCls['capacity'] ?? 35),
                                'batch_name' => $oldCls['batch_name'] ?? null,
                                'academic_year' => $oldCls['academic_year'] ?? null,
                                'shift' => $oldCls['shift'] ?? null,
                                'section_division' => $oldCls['section_division'] ?? null,
                                'class_teacher_id' => $oldCls['class_teacher_id'] ?? null,
                                'class_teacher_name' => $oldCls['class_teacher_name'] ?? null,
                                'campus_id' => $oldCls['campus_id'] ?? null,
                                'deleted_at' => gmdate('c'),
                                'former_student_ids' => array_map(fn($s) => (int)$s['student_id'], $formerStudents),
                                'former_students_preview' => array_map(fn($s) => [
                                    'student_id' => (int)$s['student_id'],
                                    'first_name' => $s['first_name'] ?? '',
                                    'last_name' => $s['last_name'] ?? '',
                                    'admission_no' => $s['admission_no'] ?? '',
                                ], $formerStudents),
                                'former_subject_assignments' => $formerAssigns,
                            ]);
                            $archivedClassIds[$oldCid] = true;
                        }
                    }
                    $snapshotPayload['deleted_classes'] = array_slice($mergedDeleted, 0, 100);
                }
            }
        } catch (Exception $ignorePrev) {}
        if (!empty($snapshotPayload['users']) && is_array($snapshotPayload['users'])) {
            foreach ($snapshotPayload['users'] as &$su) {
                unset($su['password_hash']);
            }
            unset($su);
        }
        $snapJson = json_encode($snapshotPayload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($snapJson !== false) {
            $snapUpsert = $db->prepare("INSERT INTO school_state_snapshots (id, state_json, updated_at)
                                        VALUES (1, :json, :upd)
                                        ON DUPLICATE KEY UPDATE state_json = VALUES(state_json), updated_at = VALUES(updated_at)");
            $snapUpsert->execute([':json' => $snapJson, ':upd' => $updatedAt]);
            $snapshotSaved = true;
        }
    } catch (Exception $snapEx) {
        // Continue to relational sync if snapshot DDL/write is unavailable
    }

    try {
        $isFullSync = array_key_exists('users', $payload) || array_key_exists('system_info', $payload);
        $supportsRetainedStatus = false;
        try {
            $colStmt = $db->query("SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'students' AND COLUMN_NAME = 'status' LIMIT 1");
            $colType = $colStmt ? (string)$colStmt->fetchColumn() : '';
            $supportsRetainedStatus = stripos($colType, "'retained'") !== false;
        } catch (Exception $ignore) {}

        $reconcileDeletions = function (PDO $db, string $table, string $pkCol, array $keepIds, bool $isInt = true, array $protectedIds = []): void {
            try {
                $existing = $db->query("SELECT `{$pkCol}` FROM `{$table}`")->fetchAll(PDO::FETCH_COLUMN);
                if (!$existing) return;
                $keepSet = [];
                foreach ($keepIds as $id) {
                    if ($isInt) {
                        $val = (int)$id;
                        if ($val > 0) $keepSet[(string)$val] = true;
                    } else {
                        $val = trim((string)$id);
                        if ($val !== '') $keepSet[$val] = true;
                    }
                }
                foreach ($protectedIds as $pid) {
                    $keepSet[(string)$pid] = true;
                }
                $toDelete = [];
                foreach ($existing as $exId) {
                    $k = $isInt ? (string)((int)$exId) : (string)$exId;
                    if (!isset($keepSet[$k])) {
                        $toDelete[] = $isInt ? (int)$exId : (string)$exId;
                    }
                }
                if (empty($toDelete)) return;
                foreach (array_chunk($toDelete, 500) as $chunk) {
                    $placeholders = implode(',', array_fill(0, count($chunk), '?'));
                    $delStmt = $db->prepare("DELETE FROM `{$table}` WHERE `{$pkCol}` IN ({$placeholders})");
                    $delStmt->execute(array_values($chunk));
                }
            } catch (Exception $ignore) {
                // Skip if optional table is absent
            }
        };

        $batchUpsert = function (PDO $db, string $insertPrefix, array $rows, string $onDuplicateClause, int $chunkSize = 150): void {
            if (empty($rows)) return;
            $colCount = count($rows[0]);
            $rowPlaceholder = '(' . implode(',', array_fill(0, $colCount, '?')) . ')';
            foreach (array_chunk($rows, $chunkSize) as $chunk) {
                $valuesSql = implode(',', array_fill(0, count($chunk), $rowPlaceholder));
                $flatParams = [];
                foreach ($chunk as $rowVals) {
                    foreach ($rowVals as $v) {
                        $flatParams[] = $v;
                    }
                }
                $stmt = $db->prepare($insertPrefix . ' VALUES ' . $valuesSql . ' ' . $onDuplicateClause);
                $stmt->execute($flatParams);
            }
        };

        $stripUsersHashes = function ($rows) {
            if (!is_array($rows)) return $rows;
            $out = [];
            foreach ($rows as $u) {
                if (is_array($u)) {
                    unset($u['password_hash']);
                }
                $out[] = $u;
            }
            return $out;
        };

        $shouldSyncTable = function (PDO $db, string $key, string $table) use (&$prevSnapData, &$payload, $stripUsersHashes): bool {
            if (!array_key_exists($key, $payload) || !is_array($payload[$key])) {
                return false;
            }
            if (!is_array($prevSnapData) || !array_key_exists($key, $prevSnapData) || !is_array($prevSnapData[$key])) {
                return true;
            }
            $prevVal = ($key === 'users') ? $stripUsersHashes($prevSnapData[$key]) : $prevSnapData[$key];
            $nextVal = ($key === 'users') ? $stripUsersHashes($payload[$key]) : $payload[$key];
            if (count($prevVal) !== count($nextVal)) {
                return true;
            }
            $prevEnc = json_encode($prevVal, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
            $nextEnc = json_encode($nextVal, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
            if ($prevEnc === false || $nextEnc === false || $prevEnc !== $nextEnc) {
                return true;
            }
            try {
                $hasRow = (bool)$db->query("SELECT 1 FROM `{$table}` LIMIT 1")->fetchColumn();
                if (count($nextVal) > 0 && !$hasRow) {
                    return true;
                }
                if (count($nextVal) === 0 && $hasRow) {
                    return true;
                }
            } catch (Exception $e) {
                return false;
            }
            return false;
        };

        $db->exec("SET FOREIGN_KEY_CHECKS = 0");
        $db->beginTransaction();

        // 0. Campuses (referenced by classes, teachers, students)
        if ($shouldSyncTable($db, 'campuses', 'campuses')) {
            $campIds = [];
            $campRows = [];
            foreach ($payload['campuses'] as $c) {
                if (empty($c['campus_id'])) continue;
                $campIds[] = (string)$c['campus_id'];
                $rawCampType = (string)($c['campus_type'] ?? 'Secondary');
                static $allowedCampTypes = null;
                if ($allowedCampTypes === null) {
                    $allowedCampTypes = ['Secondary', 'Primary', 'Combined', 'ECE', 'Tertiary'];
                    try {
                        $colStmt = $db->query("SHOW COLUMNS FROM campuses LIKE 'campus_type'");
                        $colInfo = $colStmt ? $colStmt->fetch(PDO::FETCH_ASSOC) : null;
                        if (!empty($colInfo['Type']) && preg_match_all("/'([^']+)'/", $colInfo['Type'], $m)) {
                            $allowedCampTypes = $m[1];
                        }
                    } catch (Throwable $e) {
                    }
                }
                if (in_array($rawCampType, $allowedCampTypes, true)) {
                    $campType = $rawCampType;
                } elseif ($rawCampType === 'College' && in_array('Tertiary', $allowedCampTypes, true)) {
                    $campType = 'Tertiary';
                } else {
                    $campType = 'Secondary';
                }
                $campRows[] = [
                    $c['campus_id'],
                    $c['name'] ?? 'Main Campus',
                    $c['code'] ?? 'MAIN',
                    $campType,
                    $c['curriculum_system'] ?? 'National_9_Point',
                    $c['motto'] ?? null,
                    $c['center_no'] ?? null,
                    $c['address'] ?? null,
                    $c['phone'] ?? null,
                    $c['email'] ?? null,
                    $c['principal_name'] ?? null,
                    $c['principal_title'] ?? null,
                    (int)($c['total_capacity'] ?? 500),
                ];
            }
            $batchUpsert(
                $db,
                "INSERT INTO campuses (campus_id, name, code, campus_type, curriculum_system, motto, center_no, address, phone, email, principal_name, principal_title, total_capacity)",
                $campRows,
                "ON DUPLICATE KEY UPDATE name = VALUES(name), code = VALUES(code), campus_type = VALUES(campus_type), curriculum_system = VALUES(curriculum_system), motto = VALUES(motto), center_no = VALUES(center_no), address = VALUES(address), phone = VALUES(phone), email = VALUES(email), principal_name = VALUES(principal_name), principal_title = VALUES(principal_title), total_capacity = VALUES(total_capacity)"
            );
            if ($isFullSync && !empty($campIds)) {
                $reconcileDeletions($db, 'campuses', 'campus_id', $campIds, false);
            }
        }

        // 1. Users FIRST so teachers & students foreign keys always resolve cleanly
        if ($shouldSyncTable($db, 'users', 'users')) {
            $keptUserIds = [];
            if (!empty($payload['users'])) {
                // Preload all existing users in one query instead of querying inside loop
                $existingById = [];
                $existingByUsername = [];
                $existingByEmail = [];
                try {
                    $allUsersStmt = $db->query("SELECT id, username, role, email, campus_id, privileges FROM users");
                    if ($allUsersStmt) {
                        while ($row = $allUsersStmt->fetch(PDO::FETCH_ASSOC)) {
                            $eid = (int)$row['id'];
                            $existingById[$eid] = $row;
                            if (!empty($row['username'])) {
                                $existingByUsername[strtolower(trim((string)$row['username']))] = $row;
                            }
                            if (!empty($row['email'])) {
                                $existingByEmail[strtolower(trim((string)$row['email']))] = $row;
                            }
                        }
                    }
                } catch (Exception $ignoreUsersPreload) {}

                $uUpdateStmt = $db->prepare("UPDATE users SET username = :un, role = :rl, email = :em, campus_id = :cid, privileges = :priv WHERE id = :id");
                $uInsertStmt = $db->prepare("INSERT INTO users (id, username, password_hash, role, email, campus_id, privileges)
                                             VALUES (:id, :un, :ph, :rl, :em, :cid, :priv)
                                             ON DUPLICATE KEY UPDATE username = VALUES(username), role = VALUES(role), email = VALUES(email), campus_id = VALUES(campus_id), privileges = VALUES(privileges)");
                $validRoles = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher', 'student', 'parent'];
                $defaultPassHashesByCampus = [];
                $campusNameMap = [];
                if (!empty($payload['campuses']) && is_array($payload['campuses'])) {
                    foreach ($payload['campuses'] as $cpItem) {
                        if (!empty($cpItem['campus_id']) && !empty($cpItem['name'])) {
                            $campusNameMap[(string)$cpItem['campus_id']] = (string)$cpItem['name'];
                        }
                    }
                }
                $fallbackSchoolName = (string)($payload['system_info']['school_name'] ?? ($payload['campuses'][0]['name'] ?? 'RYN ACADEMY'));

                foreach ($payload['users'] as $u) {
                    if (empty($u['username'])) continue;
                    $uid = (int)($u['id'] ?? 0);
                    if ($uid <= 0) continue;
                    $uname = trim((string)$u['username']);
                    $uemail = trim((string)($u['email'] ?? ($uname . '@school.edu')));
                    $role = in_array($u['role'] ?? '', $validRoles, true) ? $u['role'] : 'student';
                    $incomingPrivs = is_array($u['privileges'] ?? null) ? $u['privileges'] : [];
                    $cid = (string)($u['campus_id'] ?? 'all');

                    $existingUser = $existingById[$uid]
                        ?? ($existingByUsername[strtolower($uname)] ?? ($existingByEmail[strtolower($uemail)] ?? null));

                    if ($existingUser) {
                        $existingPrivs = [];
                        if (!empty($existingUser['privileges']) && is_string($existingUser['privileges'])) {
                            $dec = json_decode($existingUser['privileges'], true);
                            if (is_array($dec)) $existingPrivs = $dec;
                        }
                        if (!empty($existingPrivs['password_changed'])) $incomingPrivs['password_changed'] = true;
                        if (!empty($existingPrivs['first_login_acknowledged'])) $incomingPrivs['first_login_acknowledged'] = true;
                        $privJson = !empty($incomingPrivs) ? json_encode($incomingPrivs) : null;
                        $keptUserIds[] = (int)$existingUser['id'];
                        $effectiveRole = ($existingUser['role'] === 'superadmin' && $role === 'admin') ? 'superadmin' : $role;

                        $needsUpdate = (
                            trim((string)($existingUser['username'] ?? '')) !== $uname
                            || (string)($existingUser['role'] ?? '') !== $effectiveRole
                            || trim((string)($existingUser['email'] ?? '')) !== $uemail
                            || (string)($existingUser['campus_id'] ?? 'all') !== $cid
                            || ($existingUser['privileges'] ?? null) !== $privJson
                        );
                        if ($needsUpdate) {
                            try {
                                $uUpdateStmt->execute([
                                    ':id' => (int)$existingUser['id'],
                                    ':un' => $uname,
                                    ':rl' => $effectiveRole,
                                    ':em' => $uemail,
                                    ':cid' => $cid,
                                    ':priv' => $privJson,
                                ]);
                            } catch (PDOException $ue) {
                                // Skip conflicting email/username update rather than aborting entire sync transaction
                            }
                        }
                    } else {
                        $keptUserIds[] = $uid;
                        $privJson = !empty($incomingPrivs) ? json_encode($incomingPrivs) : null;
                        $rawPass = (string)($u['password_hash'] ?? '');
                        if ($rawPass !== '' && strpos($rawPass, '$2y$') !== 0 && strpos($rawPass, '$2a$') !== 0) {
                            $passHash = password_hash($rawPass, PASSWORD_BCRYPT);
                        } elseif ($rawPass !== '') {
                            $passHash = $rawPass;
                        } else {
                            if (!isset($defaultPassHashesByCampus[$cid])) {
                                $defaultPlain = isset($campusNameMap[$cid])
                                    ? getSchoolDefaultPassword($campusNameMap[$cid])
                                    : ($cid !== '' && strtolower($cid) !== 'all'
                                        ? resolvePhpSchoolDefaultPassword($db, $cid)
                                        : getSchoolDefaultPassword($fallbackSchoolName));
                                $defaultPassHashesByCampus[$cid] = password_hash($defaultPlain, PASSWORD_BCRYPT);
                            }
                            $passHash = $defaultPassHashesByCampus[$cid];
                        }
                        try {
                            $uInsertStmt->execute([
                                ':id' => $uid,
                                ':un' => $uname,
                                ':ph' => $passHash,
                                ':rl' => $role,
                                ':em' => $uemail,
                                ':cid' => $cid,
                                ':priv' => $privJson,
                            ]);
                        } catch (PDOException $ie) {
                            // Ignore duplicate username/email collisions cleanly
                        }
                    }
                }
            }
            if ($isFullSync && !empty($keptUserIds)) {
                $reconcileDeletions($db, 'users', 'id', $keptUserIds, true, [(int)($authUser['id'] ?? 0)]);
            }
        }

        // 2. Classes
        if ($shouldSyncTable($db, 'classes', 'classes')) {
            $classIdsKept = [];
            $classRows = [];
            foreach ($payload['classes'] as $c) {
                $cid = (int)$c['class_id'];
                $classIdsKept[] = $cid;
                $classRows[] = [
                    $cid,
                    $c['campus_id'] ?? null,
                    $c['class_name'],
                    $c['section'] ?? 'A',
                    $c['room_number'] ?? 'Room 101',
                    (int)($c['capacity'] ?? 35),
                    !empty($c['class_teacher_id']) ? (int)$c['class_teacher_id'] : null,
                    $c['section_division'] ?? 'SECONDARY',
                ];
            }
            $batchUpsert(
                $db,
                "INSERT INTO classes (class_id, campus_id, class_name, section, room_number, capacity, class_teacher_id, section_division)",
                $classRows,
                "ON DUPLICATE KEY UPDATE campus_id = VALUES(campus_id), class_name = VALUES(class_name), section = VALUES(section), room_number = VALUES(room_number), capacity = VALUES(capacity), class_teacher_id = VALUES(class_teacher_id), section_division = VALUES(section_division)"
            );
            if ($isFullSync) {
                $reconcileDeletions($db, 'classes', 'class_id', $classIdsKept, true);
            }
        }

        // 3. Teachers
        if ($shouldSyncTable($db, 'teachers', 'teachers')) {
            $teacherIdsKept = [];
            $teacherRows = [];
            foreach ($payload['teachers'] as $t) {
                $tid = (int)$t['teacher_id'];
                $teacherIdsKept[] = $tid;
                $teacherRows[] = [
                    $tid,
                    (int)($t['user_id'] ?? 2),
                    $t['campus_id'] ?? null,
                    $t['first_name'],
                    $t['last_name'],
                    $t['phone'] ?? '+260 97 0000000',
                    $t['subject'] ?? 'General',
                    $t['qualification'] ?? 'B.Ed'
                ];
            }
            $batchUpsert(
                $db,
                "INSERT INTO teachers (teacher_id, user_id, campus_id, first_name, last_name, phone, subject, qualification)",
                $teacherRows,
                "ON DUPLICATE KEY UPDATE campus_id = VALUES(campus_id), first_name = VALUES(first_name), last_name = VALUES(last_name), phone = VALUES(phone), subject = VALUES(subject), qualification = VALUES(qualification)"
            );
            if ($isFullSync) {
                $reconcileDeletions($db, 'teachers', 'teacher_id', $teacherIdsKept, true);
            }
        }

        // 4. Students
        if ($shouldSyncTable($db, 'students', 'students')) {
            $studentIdsKept = [];
            $studentRows = [];
            foreach ($payload['students'] as $s) {
                $sid = (int)$s['student_id'];
                $studentIdsKept[] = $sid;
                $rawStatus = (string)($s['status'] ?? 'active');
                if ($rawStatus === 'retained' && !$supportsRetainedStatus) {
                    $safeStatus = 'transferred';
                } elseif (in_array($rawStatus, ['active', 'graduated', 'transferred', 'promoted', 'retained'], true)) {
                    $safeStatus = $rawStatus;
                } else {
                    $safeStatus = 'active';
                }
                $studentRows[] = [
                    $sid,
                    (int)($s['user_id'] ?? 4),
                    $s['campus_id'] ?? null,
                    $s['first_name'],
                    $s['last_name'],
                    in_array($s['gender'] ?? '', ['Male', 'Female', 'Other']) ? $s['gender'] : 'Other',
                    !empty($s['dob']) ? $s['dob'] : '2010-01-01',
                    !empty($s['class_id']) ? (int)$s['class_id'] : null,
                    !empty($s['parent_id']) ? (int)$s['parent_id'] : null,
                    $s['admission_no'] ?? ('RYN-' . $s['student_id']),
                    $s['blood_group'] ?? 'O+',
                    $s['address'] ?? 'Lusaka, Zambia',
                    $safeStatus,
                ];
            }
            $batchUpsert(
                $db,
                "INSERT INTO students (student_id, user_id, campus_id, first_name, last_name, gender, dob, class_id, parent_id, admission_no, blood_group, address, status)",
                $studentRows,
                "ON DUPLICATE KEY UPDATE campus_id = VALUES(campus_id), first_name = VALUES(first_name), last_name = VALUES(last_name), gender = VALUES(gender), dob = VALUES(dob), class_id = VALUES(class_id), parent_id = VALUES(parent_id), admission_no = VALUES(admission_no), blood_group = VALUES(blood_group), address = VALUES(address), status = VALUES(status)"
            );
            if ($isFullSync) {
                $reconcileDeletions($db, 'students', 'student_id', $studentIdsKept, true);
            }
        }

        // 5. Attendance
        if ($shouldSyncTable($db, 'attendance', 'attendance')) {
            $attIdsKept = [];
            $attRows = [];
            foreach ($payload['attendance'] as $a) {
                $aid = (int)$a['attendance_id'];
                $attIdsKept[] = $aid;
                $attRows[] = [
                    $aid,
                    (int)$a['student_id'],
                    $a['date'],
                    in_array($a['status'] ?? '', ['present', 'absent', 'late', 'excused']) ? $a['status'] : 'present',
                    $a['remarks'] ?? null
                ];
            }
            $batchUpsert(
                $db,
                "INSERT INTO attendance (attendance_id, student_id, date, status, remarks)",
                $attRows,
                "ON DUPLICATE KEY UPDATE status = VALUES(status), remarks = VALUES(remarks)"
            );
            if ($isFullSync) {
                $reconcileDeletions($db, 'attendance', 'attendance_id', $attIdsKept, true);
            }
        }

        // 6. Marks
        if ($shouldSyncTable($db, 'marks', 'marks')) {
            $markIdsKept = [];
            $markRows = [];
            foreach ($payload['marks'] as $m) {
                $mid = (int)$m['mark_id'];
                $markIdsKept[] = $mid;
                $markRows[] = [
                    $mid,
                    (int)$m['student_id'],
                    $m['subject'],
                    (float)$m['score'],
                    $m['term'] ?? 'TERM 2 2026',
                    (float)($m['max_score'] ?? 100),
                    $m['grade'] ?? '9',
                    $m['teacher_comment'] ?? null,
                ];
            }
            $batchUpsert(
                $db,
                "INSERT INTO marks (mark_id, student_id, subject, score, term, max_score, grade, teacher_comment)",
                $markRows,
                "ON DUPLICATE KEY UPDATE score = VALUES(score), max_score = VALUES(max_score), grade = VALUES(grade), teacher_comment = VALUES(teacher_comment)"
            );
            if ($isFullSync) {
                $reconcileDeletions($db, 'marks', 'mark_id', $markIdsKept, true);
            }
        }

        // 7. Subject Scores (Continuous Assessment)
        if ($shouldSyncTable($db, 'subject_scores', 'subject_scores')) {
            $ssIdsKept = [];
            $ssRows = [];
            foreach ($payload['subject_scores'] as $ss) {
                $scid = (string)($ss['id'] ?? ($ss['score_id'] ?? uniqid('score_', true)));
                $ssIdsKept[] = $scid;
                $scoresPayload = is_array($ss['assessment_scores'] ?? null) ? $ss['assessment_scores'] : [];
                if (!empty($ss['assessment_dns']) && is_array($ss['assessment_dns'])) {
                    $scoresPayload['__dns'] = $ss['assessment_dns'];
                }
                $isFinalNull = !array_key_exists('final_score', $ss) || $ss['final_score'] === null || $ss['final_score'] === '';
                if ($isFinalNull) {
                    $scoresPayload['__final_null'] = true;
                }
                $ssRows[] = [
                    $scid,
                    (int)$ss['student_id'],
                    $ss['subject_name'],
                    $ss['term'] ?? 'TERM 2 2026',
                    $ss['academic_year'] ?? '2026',
                    !empty($ss['did_not_sit']) ? 1 : 0,
                    json_encode($scoresPayload),
                    $isFinalNull ? 0.0 : (float)$ss['final_score'],
                    (float)($ss['class_average'] ?? 45),
                    $ss['grade'] ?? '9',
                    (int)($ss['points'] ?? 9),
                    $ss['standard'] ?? 'UNSATISFACTORY',
                    $ss['teacher_comment'] ?? null,
                ];
            }
            $batchUpsert(
                $db,
                "INSERT INTO subject_scores (score_id, student_id, subject_name, term, academic_year, did_not_sit, assessment_scores, final_score, class_average, grade, points, standard, teacher_comment)",
                $ssRows,
                "ON DUPLICATE KEY UPDATE academic_year = VALUES(academic_year), did_not_sit = VALUES(did_not_sit), assessment_scores = VALUES(assessment_scores), final_score = VALUES(final_score), class_average = VALUES(class_average), grade = VALUES(grade), points = VALUES(points), standard = VALUES(standard), teacher_comment = VALUES(teacher_comment)"
            );
            if ($isFullSync) {
                $reconcileDeletions($db, 'subject_scores', 'score_id', $ssIdsKept, false);
            }
        }

        // 8. Exams & Exam Marks
        if ($shouldSyncTable($db, 'exams', 'exams')) {
            $examIdsKept = [];
            $examRows = [];
            $validTypes = ['Midterm', 'Final', 'Quiz', 'Unit Assessment', 'Mock', 'Continuous Assessment'];
            foreach ($payload['exams'] as $ex) {
                $eid = (int)$ex['exam_id'];
                $examIdsKept[] = $eid;
                $exType = in_array($ex['exam_type'] ?? '', $validTypes, true) ? $ex['exam_type'] : 'Midterm';
                $examRows[] = [
                    $eid,
                    $ex['title'] ?? 'Exam',
                    $exType,
                    (int)($ex['class_id'] ?? 1),
                    $ex['subject'] ?? 'MATHEMATICS',
                    (float)($ex['total_marks'] ?? 100),
                    (float)($ex['passing_marks'] ?? 40),
                    !empty($ex['exam_date']) ? substr((string)$ex['exam_date'], 0, 10) : date('Y-m-d'),
                    !empty($ex['start_time']) ? $ex['start_time'] : '08:00:00',
                    !empty($ex['end_time']) ? $ex['end_time'] : '10:00:00',
                    $ex['term'] ?? 'TERM 2 2026',
                    $ex['academic_year'] ?? '2026',
                ];
            }
            $batchUpsert(
                $db,
                "INSERT INTO exams (exam_id, title, exam_type, class_id, subject, total_marks, passing_marks, exam_date, start_time, end_time, term, academic_year)",
                $examRows,
                "ON DUPLICATE KEY UPDATE title = VALUES(title), exam_type = VALUES(exam_type), class_id = VALUES(class_id), subject = VALUES(subject), total_marks = VALUES(total_marks), passing_marks = VALUES(passing_marks), exam_date = VALUES(exam_date), start_time = VALUES(start_time), end_time = VALUES(end_time), term = VALUES(term), academic_year = VALUES(academic_year)"
            );
            if ($isFullSync) {
                $reconcileDeletions($db, 'exams', 'exam_id', $examIdsKept, true);
            }
        }

        if ($shouldSyncTable($db, 'exam_marks', 'exam_marks')) {
            $emIdsKept = [];
            $emRows = [];
            foreach ($payload['exam_marks'] as $em) {
                $emid = (int)$em['exam_mark_id'];
                $emIdsKept[] = $emid;
                $emRows[] = [
                    $emid,
                    (int)$em['exam_id'],
                    (int)$em['student_id'],
                    (float)($em['marks_obtained'] ?? 0),
                    $em['grade'] ?? '9',
                    (int)($em['points'] ?? 9),
                    $em['standard'] ?? 'UNSATISFACTORY',
                    $em['remarks'] ?? null,
                ];
            }
            $batchUpsert(
                $db,
                "INSERT INTO exam_marks (exam_mark_id, exam_id, student_id, marks_obtained, grade, points, standard, remarks)",
                $emRows,
                "ON DUPLICATE KEY UPDATE marks_obtained = VALUES(marks_obtained), grade = VALUES(grade), points = VALUES(points), standard = VALUES(standard), remarks = VALUES(remarks)"
            );
            if ($isFullSync) {
                $reconcileDeletions($db, 'exam_marks', 'exam_mark_id', $emIdsKept, true);
            }
        }

        // 9. Fees
        if ($shouldSyncTable($db, 'fees', 'fees')) {
            $feeIdsKept = [];
            $feeRows = [];
            foreach ($payload['fees'] as $f) {
                $fid = (int)$f['fee_id'];
                $feeIdsKept[] = $fid;
                $feeRows[] = [
                    $fid,
                    (int)$f['student_id'],
                    $f['title'] ?? 'Tuition Fee',
                    (float)($f['total_amount'] ?? 0),
                    (float)($f['paid_amount'] ?? 0),
                    !empty($f['due_date']) ? substr((string)$f['due_date'], 0, 10) : date('Y-m-d'),
                    in_array($f['status'] ?? '', ['paid', 'partial', 'unpaid']) ? $f['status'] : 'unpaid',
                    $f['receipt_no'] ?? null
                ];
            }
            $batchUpsert(
                $db,
                "INSERT INTO fees (fee_id, student_id, title, total_amount, paid_amount, due_date, status, receipt_no)",
                $feeRows,
                "ON DUPLICATE KEY UPDATE student_id = VALUES(student_id), title = VALUES(title), total_amount = VALUES(total_amount), paid_amount = VALUES(paid_amount), due_date = VALUES(due_date), status = VALUES(status), receipt_no = VALUES(receipt_no)"
            );
            if ($isFullSync) {
                $reconcileDeletions($db, 'fees', 'fee_id', $feeIdsKept, true);
            }
        }

        // 10. Timetable
        if ($shouldSyncTable($db, 'timetable', 'timetable')) {
            $ttIdsKept = [];
            $ttRows = [];
            $validDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
            foreach ($payload['timetable'] as $tt) {
                $tid = (int)$tt['timetable_id'];
                $ttIdsKept[] = $tid;
                $dow = in_array($tt['day_of_week'] ?? '', $validDays, true) ? $tt['day_of_week'] : 'Monday';
                $ttRows[] = [
                    $tid,
                    (int)$tt['class_id'],
                    $dow,
                    (int)($tt['period_number'] ?? 1),
                    !empty($tt['start_time']) ? $tt['start_time'] : '08:00:00',
                    !empty($tt['end_time']) ? $tt['end_time'] : '08:40:00',
                    $tt['subject'] ?? 'MATHEMATICS',
                    $tt['room'] ?? null,
                    !empty($tt['teacher_id']) ? (int)$tt['teacher_id'] : null,
                ];
            }
            $batchUpsert(
                $db,
                "INSERT INTO timetable (timetable_id, class_id, day_of_week, period_number, start_time, end_time, subject, room, teacher_id)",
                $ttRows,
                "ON DUPLICATE KEY UPDATE class_id = VALUES(class_id), day_of_week = VALUES(day_of_week), period_number = VALUES(period_number), start_time = VALUES(start_time), end_time = VALUES(end_time), subject = VALUES(subject), room = VALUES(room), teacher_id = VALUES(teacher_id)"
            );
            if ($isFullSync) {
                $reconcileDeletions($db, 'timetable', 'timetable_id', $ttIdsKept, true);
            }
        }

        // 11. Learning Materials & Homework
        if ($shouldSyncTable($db, 'learning_materials', 'learning_materials')) {
            $lmIdsKept = [];
            try {
                $lmRows = [];
                foreach ($payload['learning_materials'] as $lm) {
                    $mid = (string)$lm['material_id'];
                    $lmIdsKept[] = $mid;
                    $lmRows[] = [
                        $mid,
                        $lm['title'] ?? '',
                        $lm['description'] ?? '',
                        in_array($lm['type'] ?? '', ['homework', 'notes', 'document', 'past_paper']) ? $lm['type'] : 'homework',
                        $lm['subject'] ?? 'General',
                        (int)($lm['class_id'] ?? 1),
                        $lm['class_name'] ?? null,
                        (int)($lm['teacher_id'] ?? 1),
                        $lm['teacher_name'] ?? 'Instructor',
                        !empty($lm['due_date']) ? substr((string)$lm['due_date'], 0, 10) : null,
                        isset($lm['max_points']) ? (float)$lm['max_points'] : null,
                        $lm['attachment_name'] ?? null,
                        $lm['attachment_size'] ?? null,
                        $lm['attachment_type'] ?? 'application/pdf',
                        $lm['academic_year'] ?? '2026',
                        $lm['term'] ?? 'TERM 2 2026',
                        !empty($lm['created_at']) ? date('Y-m-d H:i:s', strtotime((string)$lm['created_at']) ?: time()) : date('Y-m-d H:i:s')
                    ];
                }
                $batchUpsert(
                    $db,
                    "INSERT INTO learning_materials (material_id, title, description, type, subject, class_id, class_name, teacher_id, teacher_name, due_date, max_points, attachment_name, attachment_size, attachment_type, academic_year, term, created_at)",
                    $lmRows,
                    "ON DUPLICATE KEY UPDATE title = VALUES(title), description = VALUES(description), type = VALUES(type), subject = VALUES(subject), class_id = VALUES(class_id), class_name = VALUES(class_name), due_date = VALUES(due_date), max_points = VALUES(max_points), attachment_name = VALUES(attachment_name), attachment_size = VALUES(attachment_size), attachment_type = VALUES(attachment_type), academic_year = VALUES(academic_year), term = VALUES(term)"
                );
                if ($isFullSync) {
                    $reconcileDeletions($db, 'learning_materials', 'material_id', $lmIdsKept, false);
                }
            } catch (Exception $e) { /* ignore if optional table absent */ }
        }

        // 12. Homework Submissions
        if (!empty($payload['homework_submissions']) && $shouldSyncTable($db, 'homework_submissions', 'homework_submissions')) {
            try {
                $subRows = [];
                foreach ($payload['homework_submissions'] as $sub) {
                    $subRows[] = [
                        $sub['submission_id'],
                        $sub['material_id'],
                        (int)$sub['student_id'],
                        $sub['student_name'] ?? '',
                        $sub['admission_no'] ?? '',
                        !empty($sub['submitted_at']) ? date('Y-m-d H:i:s', strtotime((string)$sub['submitted_at']) ?: time()) : date('Y-m-d H:i:s'),
                        $sub['submission_text'] ?? null,
                        $sub['attachment_name'] ?? null,
                        $sub['attachment_size'] ?? null,
                        in_array($sub['status'] ?? '', ['submitted', 'graded']) ? $sub['status'] : 'submitted',
                        $sub['grade'] ?? null,
                        isset($sub['score']) ? (float)$sub['score'] : null,
                        $sub['teacher_feedback'] ?? null
                    ];
                }
                $batchUpsert(
                    $db,
                    "INSERT INTO homework_submissions (submission_id, material_id, student_id, student_name, admission_no, submitted_at, submission_text, attachment_name, attachment_size, status, grade, score, teacher_feedback)",
                    $subRows,
                    "ON DUPLICATE KEY UPDATE submission_text = VALUES(submission_text), status = VALUES(status), grade = VALUES(grade), score = VALUES(score), teacher_feedback = VALUES(teacher_feedback)"
                );
            } catch (Exception $e) { /* ignore if optional table absent */ }
        }

        $db->commit();
        $db->exec("SET FOREIGN_KEY_CHECKS = 1");

        echo json_encode([
            'success' => true,
            'message' => 'Client state successfully synchronized into MySQL database.',
            'updated_at' => $updatedAt,
            'synced_at' => $updatedAt
        ]);
    } catch (Exception $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        try { $db->exec("SET FOREIGN_KEY_CHECKS = 1"); } catch (Exception $ignore) {}
        if ($snapshotSaved) {
            echo json_encode([
                'success' => true,
                'message' => 'School state snapshot synchronized across devices (relational notice: ' . $e->getMessage() . ')',
                'updated_at' => $updatedAt,
                'synced_at' => $updatedAt
            ]);
        } else {
            http_response_code(500);
            echo json_encode([
                'success' => false,
                'message' => 'Transaction failed while syncing to MySQL: ' . $e->getMessage()
            ]);
        }
    }
    exit;
}

// ----------------------------------------------------
// 3B. STUDENT_ACTIVITY: Save student homework, CBT exam, & study progress
// ----------------------------------------------------
if ($action === 'student_activity' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!$input || !is_array($input)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Invalid JSON payload.']);
        exit;
    }

    try {
        ensureSnapshotTable($db);
        $snapStmt = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
        $snapRow = $snapStmt ? $snapStmt->fetch(PDO::FETCH_ASSOC) : null;
        if (!$snapRow || empty($snapRow['state_json'])) {
            echo json_encode(['success' => true]);
            exit;
        }
        $snapData = json_decode($snapRow['state_json'], true);
        if (!is_array($snapData)) {
            echo json_encode(['success' => true]);
            exit;
        }

        $selfId = (int)($authUser['id'] ?? 0);
        $mySid = 0;
        foreach (($snapData['students'] ?? []) as $stu) {
            if ((int)($stu['user_id'] ?? 0) === $selfId) {
                $mySid = (int)($stu['student_id'] ?? 0);
                break;
            }
        }
        if ($mySid <= 0) {
            $stStmt = $db->prepare("SELECT student_id FROM students WHERE user_id = :uid LIMIT 1");
            $stStmt->execute([':uid' => $selfId]);
            $stRow = $stStmt->fetch(PDO::FETCH_ASSOC);
            $mySid = (int)($stRow['student_id'] ?? 0);
        }
        if ($mySid <= 0) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Student profile not linked.']);
            exit;
        }

        $mergeById = function (array $existing, array $incoming, string $idKey) use ($mySid): array {
            $others = array_values(array_filter($existing, fn($r) => (int)($r['student_id'] ?? 0) !== $mySid));
            $mine = [];
            foreach ($existing as $r) {
                if ((int)($r['student_id'] ?? 0) === $mySid && isset($r[$idKey])) {
                    $mine[(string)$r[$idKey]] = $r;
                }
            }
            foreach ($incoming as $r) {
                if (is_array($r) && (int)($r['student_id'] ?? 0) === $mySid && isset($r[$idKey])) {
                    $mine[(string)$r[$idKey]] = $r;
                }
            }
            return array_merge($others, array_values($mine));
        };

        if (isset($input['homework_submissions']) && is_array($input['homework_submissions'])) {
            $snapData['homework_submissions'] = $mergeById($snapData['homework_submissions'] ?? [], $input['homework_submissions'], 'submission_id');
        }
        if (isset($input['online_exam_submissions']) && is_array($input['online_exam_submissions'])) {
            $snapData['online_exam_submissions'] = $mergeById($snapData['online_exam_submissions'] ?? [], $input['online_exam_submissions'], 'exam_id');
        }
        if (isset($input['student_topic_progress']) && is_array($input['student_topic_progress'])) {
            $snapData['student_topic_progress'] = $mergeById($snapData['student_topic_progress'] ?? [], $input['student_topic_progress'], 'progress_id');
        }
        if (isset($input['jolly_phonics_plans']) && is_array($input['jolly_phonics_plans'])) {
            $incomingMine = null;
            foreach ($input['jolly_phonics_plans'] as $jp) {
                if (is_array($jp) && (int)($jp['student_id'] ?? 0) === $mySid) {
                    $incomingMine = $jp;
                    break;
                }
            }
            if ($incomingMine && !empty($snapData['jolly_phonics_plans']) && is_array($snapData['jolly_phonics_plans'])) {
                foreach ($snapData['jolly_phonics_plans'] as &$srvJp) {
                    if (is_array($srvJp) && (int)($srvJp['student_id'] ?? 0) === $mySid && !empty($srvJp['unlocked'])) {
                        $cap = max(1, min(12, (int)($srvJp['unlocked_up_to_step'] ?? 12)));
                        $srvJp['current_step'] = max(1, min($cap, (int)($incomingMine['current_step'] ?? ($srvJp['current_step'] ?? 1))));
                        if (isset($incomingMine['completed_steps']) && is_array($incomingMine['completed_steps'])) {
                            $srvJp['completed_steps'] = array_values(array_filter(array_map('intval', $incomingMine['completed_steps']), fn($n) => $n >= 1 && $n <= $cap));
                        }
                        if (isset($incomingMine['mastered_sounds']) && is_array($incomingMine['mastered_sounds'])) {
                            $srvJp['mastered_sounds'] = $incomingMine['mastered_sounds'];
                        }
                        if (isset($incomingMine['step_check_scores']) && is_array($incomingMine['step_check_scores'])) {
                            $srvJp['step_check_scores'] = $incomingMine['step_check_scores'];
                        }
                        if (isset($incomingMine['mastered_reading_stages']) && is_array($incomingMine['mastered_reading_stages'])) {
                            $srvJp['mastered_reading_stages'] = $incomingMine['mastered_reading_stages'];
                        }
                        if (isset($incomingMine['stage_check_scores']) && is_array($incomingMine['stage_check_scores'])) {
                            $srvJp['stage_check_scores'] = $incomingMine['stage_check_scores'];
                        }
                        if (isset($incomingMine['word_builder_words']) && is_array($incomingMine['word_builder_words'])) {
                            $srvJp['word_builder_words'] = $incomingMine['word_builder_words'];
                        }
                        if (!empty($incomingMine['last_practiced_at'])) {
                            $srvJp['last_practiced_at'] = $incomingMine['last_practiced_at'];
                        }
                        break;
                    }
                }
                unset($srvJp);
            }
        }
        if (isset($input['live_lesson_attendance']) && is_array($input['live_lesson_attendance'])) {
            $snapData['live_lesson_attendance'] = $mergeById($snapData['live_lesson_attendance'] ?? [], $input['live_lesson_attendance'], 'attendance_key');
        }
        if (isset($input['live_lesson_join_requests']) && is_array($input['live_lesson_join_requests'])) {
            $existingReqs = is_array($snapData['live_lesson_join_requests'] ?? null) ? $snapData['live_lesson_join_requests'] : [];
            $reqMap = [];
            foreach ($existingReqs as $er) {
                if (!is_array($er)) continue;
                $ek = trim((string)($er['request_key'] ?? ($er['request_id'] ?? '')));
                if ($ek === '' && !empty($er['lesson_id']) && !empty($er['user_id'])) {
                    $ek = $er['lesson_id'] . '::' . $er['user_id'];
                }
                if ($ek !== '') {
                    $er['request_key'] = $ek;
                    $er['request_id'] = $ek;
                    $reqMap[$ek] = $er;
                }
            }
            foreach ($input['live_lesson_join_requests'] as $jr) {
                if (is_array($jr) && (int)($jr['user_id'] ?? 0) === $selfId && !empty($jr['lesson_id'])) {
                    $rk = (string)($jr['request_key'] ?? ($jr['request_id'] ?? ($jr['lesson_id'] . '::' . $selfId)));
                    $prev = $reqMap[$rk] ?? null;
                    $prevStatus = $prev['status'] ?? null;
                    $safeStatus = ($prevStatus === 'approved' || $prevStatus === 'rejected') ? $prevStatus : 'pending';
                    $reqMap[$rk] = array_merge($jr, [
                        'request_key' => $rk,
                        'request_id' => $rk,
                        'user_id' => $selfId,
                        'student_id' => $mySid,
                        'status' => $safeStatus,
                        'requested_at' => $prev['requested_at'] ?? ($jr['requested_at'] ?? date('c')),
                    ]);
                }
            }
            $snapData['live_lesson_join_requests'] = array_values($reqMap);
        }
        if (array_key_exists('passport_photo_url', $input)) {
            $photoVal = $input['passport_photo_url'];
            $isValidPhoto = ($photoVal === null) || (is_string($photoVal) && preg_match('/^data:image\/(jpeg|jpg|png|webp);base64,/', $photoVal) && strlen($photoVal) <= 280000);
            if (!$isValidPhoto) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Invalid or oversized passport photo (max 250KB JPEG/PNG/WebP data URL).']);
                exit;
            }
            if (!empty($snapData['students']) && is_array($snapData['students'])) {
                foreach ($snapData['students'] as &$stuRow) {
                    if ((int)($stuRow['student_id'] ?? 0) === $mySid) {
                        if ($photoVal === null) {
                            unset($stuRow['passport_photo_url']);
                        } else {
                            $stuRow['passport_photo_url'] = $photoVal;
                        }
                    }
                }
                unset($stuRow);
            }
        }

        $updatedAt = date('Y-m-d H:i:s');
        $snapUpsert = $db->prepare("INSERT INTO school_state_snapshots (id, state_json, updated_at)
                                    VALUES (1, :json, :upd)
                                    ON DUPLICATE KEY UPDATE state_json = VALUES(state_json), updated_at = VALUES(updated_at)");
        $snapUpsert->execute([':json' => json_encode($snapData, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE), ':upd' => $updatedAt]);

        echo json_encode(['success' => true, 'updated_at' => $updatedAt]);
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Failed to save student activity: ' . $e->getMessage()]);
    }
    exit;
}

// ----------------------------------------------------
// 3C. STUDENT_CREATE_PARENT: Authenticated student creates & links a parent user
// ----------------------------------------------------
if ($action === 'student_create_parent' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!$input || !is_array($input)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Invalid JSON payload.']);
        exit;
    }

    $fullName = trim((string)($input['full_name'] ?? ''));
    $username = trim((string)($input['username'] ?? ''));
    $rawEmail = trim((string)($input['email'] ?? ''));
    $password = trim((string)($input['password'] ?? ''));

    if (strlen($fullName) < 2 || strlen($fullName) > 80) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Please provide the parent/guardian full name (2-80 characters).']);
        exit;
    }
    if (!preg_match('/^[a-zA-Z0-9._-]{3,40}$/', $username)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Username must be 3-40 characters (letters, numbers, dot, underscore, or hyphen).']);
        exit;
    }
    if (strlen($password) < 6) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Password must be at least 6 characters.']);
        exit;
    }

    $cleanPrefix = preg_replace('/[^a-z0-9._-]/', '', strtolower($username));
    $email = $rawEmail !== '' ? $rawEmail : ($cleanPrefix . '@parent.ryn.edu');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Please enter a valid email address.']);
        exit;
    }

    try {
        $selfId = (int)($authUser['id'] ?? 0);
        $stStmt = $db->prepare("SELECT * FROM students WHERE user_id = :uid LIMIT 1");
        $stStmt->execute([':uid' => $selfId]);
        $studentRow = $stStmt->fetch(PDO::FETCH_ASSOC);

        if (!$studentRow) {
            $snapCheck = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
            $snapRow = $snapCheck ? $snapCheck->fetch(PDO::FETCH_ASSOC) : null;
            if ($snapRow && !empty($snapRow['state_json'])) {
                $snapDataTmp = json_decode($snapRow['state_json'], true);
                foreach (($snapDataTmp['students'] ?? []) as $stu) {
                    if ((int)($stu['user_id'] ?? 0) === $selfId) {
                        $studentRow = $stu;
                        break;
                    }
                }
            }
        }

        if (!$studentRow) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'No student profile is linked to this login.']);
            exit;
        }

        $dupStmt = $db->prepare("SELECT id, username, email FROM users WHERE LOWER(username) = LOWER(:un) OR LOWER(email) = LOWER(:em) LIMIT 1");
        $dupStmt->execute([':un' => $username, ':em' => $email]);
        $dup = $dupStmt->fetch(PDO::FETCH_ASSOC);
        if ($dup) {
            $isUserMatch = strtolower((string)($dup['username'] ?? '')) === strtolower($username);
            http_response_code(409);
            echo json_encode([
                'success' => false,
                'message' => $isUserMatch
                    ? 'That username is already taken. Please choose another.'
                    : 'That email address is already registered to another user.'
            ]);
            exit;
        }

        $privs = [
            'can_take_online_exams' => false,
            'can_view_grades' => true,
            'can_view_attendance' => true,
            'can_view_timetable' => true,
            'can_view_materials' => true,
            'can_view_notices' => true,
            'can_view_fees' => true,
            'can_print_reports' => true,
            'password_changed' => true,
            'first_login_acknowledged' => true,
            'full_name' => $fullName,
            'created_by_student_id' => (int)$studentRow['student_id'],
        ];

        $pwdHash = password_hash($password, PASSWORD_BCRYPT);
        $campusId = $studentRow['campus_id'] ?? ($authUser['campus_id'] ?? null);
        try {
            $insStmt = $db->prepare("INSERT INTO users (username, password_hash, role, email, campus_id, privileges) VALUES (:un, :ph, 'parent', :em, :cid, :priv)");
            $insStmt->execute([
                ':un' => $username,
                ':ph' => $pwdHash,
                ':em' => $email,
                ':cid' => $campusId,
                ':priv' => json_encode($privs),
            ]);
        } catch (PDOException $colErr) {
            if (strpos($colErr->getMessage(), '42S22') !== false || stripos($colErr->getMessage(), 'unknown column') !== false) {
                $insStmt = $db->prepare("INSERT INTO users (username, password_hash, role, email) VALUES (:un, :ph, 'parent', :em)");
                $insStmt->execute([':un' => $username, ':ph' => $pwdHash, ':em' => $email]);
            } else {
                throw $colErr;
            }
        }
        $newParentId = (int)$db->lastInsertId();

        $updStuStmt = $db->prepare("UPDATE students SET parent_id = :pid WHERE student_id = :sid");
        $updStuStmt->execute([':pid' => $newParentId, ':sid' => (int)$studentRow['student_id']]);
        $studentRow['parent_id'] = $newParentId;
        $studentRow['parent_name'] = $fullName;

        $safeParentUser = [
            'id' => $newParentId,
            'username' => $username,
            'role' => 'parent',
            'email' => $email,
            'campus_id' => $campusId,
            'privileges' => $privs,
            'password_changed' => true,
            'first_login' => false,
        ];

        // Keep school_state_snapshots synchronized
        $updatedAt = date('Y-m-d H:i:s');
        try {
            ensureSnapshotTable($db);
            $snapStmt = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
            $snapRow = $snapStmt ? $snapStmt->fetch(PDO::FETCH_ASSOC) : null;
            if ($snapRow && !empty($snapRow['state_json'])) {
                $snapData = json_decode($snapRow['state_json'], true);
                if (is_array($snapData)) {
                    if (!isset($snapData['users']) || !is_array($snapData['users'])) $snapData['users'] = [];
                    $snapData['users'][] = $safeParentUser;
                    if (!empty($snapData['students']) && is_array($snapData['students'])) {
                        foreach ($snapData['students'] as &$ss) {
                            if ((int)($ss['student_id'] ?? 0) === (int)$studentRow['student_id']) {
                                $ss['parent_id'] = $newParentId;
                                $ss['parent_name'] = $fullName;
                            }
                        }
                        unset($ss);
                    }
                    $snapUpsert = $db->prepare("INSERT INTO school_state_snapshots (id, state_json, updated_at)
                                                VALUES (1, :json, :upd)
                                                ON DUPLICATE KEY UPDATE state_json = VALUES(state_json), updated_at = VALUES(updated_at)");
                    $snapUpsert->execute([
                        ':json' => json_encode($snapData, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE),
                        ':upd' => $updatedAt,
                    ]);
                }
            }
        } catch (Exception $ignore) {}

        echo json_encode([
            'success' => true,
            'message' => "Parent account \"{$username}\" created and linked successfully.",
            'user' => $safeParentUser,
            'student' => $studentRow,
            'updated_at' => $updatedAt,
        ]);
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Failed to create parent account: ' . $e->getMessage()]);
    }
    exit;
}

// ----------------------------------------------------
// 3D. AUDIT LOGGING: Record download & fetch/clear admin logs
// ----------------------------------------------------
if ($action === 'log_download' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) $input = [];
    $allowedTypes = ['single_pdf', 'class_folder_zip', 'batch_pdf', 'print_slip', 'csv_spreadsheet', 'cbt_csv'];
    $actionType = in_array((string)($input['action_type'] ?? ''), $allowedTypes, true) ? (string)$input['action_type'] : 'single_pdf';
    $privs = is_array($authUser['privileges'] ?? null) ? $authUser['privileges'] : [];
    $entry = [
        'log_id' => 'dl_' . time() . '_' . bin2hex(random_bytes(3)),
        'downloaded_by_user_id' => (int)($authUser['id'] ?? 0),
        'downloaded_by_username' => (string)($authUser['username'] ?? ''),
        'downloaded_by_name' => (string)($privs['full_name'] ?? $authUser['username'] ?? ''),
        'downloaded_by_role' => (string)($authUser['role'] ?? ''),
        'action_type' => $actionType,
        'target_student_id' => isset($input['target_student_id']) ? (int)$input['target_student_id'] : null,
        'target_student_name' => !empty($input['target_student_name']) ? substr((string)$input['target_student_name'], 0, 120) : null,
        'target_admission_no' => !empty($input['target_admission_no']) ? substr((string)$input['target_admission_no'], 0, 60) : null,
        'target_class_name' => !empty($input['target_class_name']) ? substr((string)$input['target_class_name'], 0, 80) : null,
        'student_count' => isset($input['student_count']) ? max(1, (int)$input['student_count']) : null,
        'term' => substr((string)($input['term'] ?? 'Current Term'), 0, 60),
        'details' => !empty($input['details']) ? substr((string)$input['details'], 0, 200) : null,
        'timestamp' => gmdate('c'),
    ];
    try {
        ensureSnapshotTable($db);
        $snapStmt = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
        $snapRow = $snapStmt ? $snapStmt->fetch(PDO::FETCH_ASSOC) : null;
        $snapData = ($snapRow && !empty($snapRow['state_json'])) ? (json_decode($snapRow['state_json'], true) ?: []) : [];
        $logs = is_array($snapData['result_download_logs'] ?? null) ? $snapData['result_download_logs'] : [];
        array_unshift($logs, $entry);
        $snapData['result_download_logs'] = array_slice($logs, 0, 500);
        $updatedAt = date('Y-m-d H:i:s');
        $up = $db->prepare("INSERT INTO school_state_snapshots (id, state_json, updated_at)
                            VALUES (1, :json, :upd)
                            ON DUPLICATE KEY UPDATE state_json = VALUES(state_json), updated_at = VALUES(updated_at)");
        $up->execute([
            ':json' => json_encode($snapData, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE),
            ':upd' => $updatedAt,
        ]);
        echo json_encode(['success' => true, 'entry' => $entry]);
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Failed to log download.']);
    }
    exit;
}

if ($action === 'audit_logs' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    try {
        ensureSnapshotTable($db);
        $snapStmt = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
        $snapRow = $snapStmt ? $snapStmt->fetch(PDO::FETCH_ASSOC) : null;
        $snapData = ($snapRow && !empty($snapRow['state_json'])) ? (json_decode($snapRow['state_json'], true) ?: []) : [];
        echo json_encode([
            'success' => true,
            'login_audit_logs' => is_array($snapData['login_audit_logs'] ?? null) ? $snapData['login_audit_logs'] : [],
            'result_download_logs' => is_array($snapData['result_download_logs'] ?? null) ? $snapData['result_download_logs'] : [],
        ]);
    } catch (Exception $e) {
        echo json_encode(['success' => true, 'login_audit_logs' => [], 'result_download_logs' => []]);
    }
    exit;
}

if ($action === 'clear_audit_logs' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    $scope = (string)($input['scope'] ?? 'all');
    try {
        ensureSnapshotTable($db);
        $snapStmt = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
        $snapRow = $snapStmt ? $snapStmt->fetch(PDO::FETCH_ASSOC) : null;
        $snapData = ($snapRow && !empty($snapRow['state_json'])) ? (json_decode($snapRow['state_json'], true) ?: []) : [];
        if ($scope === 'login' || $scope === 'all') $snapData['login_audit_logs'] = [];
        if ($scope === 'download' || $scope === 'all') $snapData['result_download_logs'] = [];
        $updatedAt = date('Y-m-d H:i:s');
        $up = $db->prepare("INSERT INTO school_state_snapshots (id, state_json, updated_at)
                            VALUES (1, :json, :upd)
                            ON DUPLICATE KEY UPDATE state_json = VALUES(state_json), updated_at = VALUES(updated_at)");
        $up->execute([
            ':json' => json_encode($snapData, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE),
            ':upd' => $updatedAt,
        ]);
        echo json_encode(['success' => true]);
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Failed to clear audit logs.']);
    }
    exit;
}

// ----------------------------------------------------
// 3b. RECOVERABLE CLASSES: Forensic MySQL + Snapshot Scan
// ----------------------------------------------------
if ($action === 'recoverable_classes') {
    try {
        $snapData = [];
        $updatedAt = null;
        try {
            $snapStmt = $db->query("SELECT state_json, updated_at FROM school_state_snapshots WHERE id = 1 LIMIT 1");
            $snapRow = $snapStmt ? $snapStmt->fetch(PDO::FETCH_ASSOC) : null;
            if ($snapRow && !empty($snapRow['state_json'])) {
                $decoded = json_decode($snapRow['state_json'], true);
                if (is_array($decoded)) $snapData = $decoded;
                $updatedAt = $snapRow['updated_at'] ?? null;
            }
        } catch (Exception $ignoreSnap) {}

        $activeClasses = [];
        try {
            $cStmt = $db->query("SELECT * FROM classes");
            $activeClasses = $cStmt ? $cStmt->fetchAll(PDO::FETCH_ASSOC) : [];
        } catch (Exception $ignoreC) {}
        if (empty($activeClasses) && !empty($snapData['classes'])) {
            $activeClasses = $snapData['classes'];
        }
        $activeClassIds = [];
        $activeNames = [];
        foreach ($activeClasses as $c) {
            $cid = (int)($c['class_id'] ?? 0);
            if ($cid > 0) $activeClassIds[$cid] = $c;
            $cn = strtolower(trim((string)($c['class_name'] ?? '')));
            if ($cn !== '') $activeNames[$cn] = true;
        }

        $rawStudents = [];
        try {
            $sStmt = $db->query("SELECT * FROM students");
            $rawStudents = $sStmt ? $sStmt->fetchAll(PDO::FETCH_ASSOC) : [];
        } catch (Exception $ignoreS) {}
        if (empty($rawStudents) && !empty($snapData['students'])) {
            $rawStudents = $snapData['students'];
        }
        $studentById = [];
        foreach ($rawStudents as $s) {
            $studentById[(int)($s['student_id'] ?? 0)] = $s;
        }
        $isUnassigned = fn($s) => empty($s['class_id']) || !isset($activeClassIds[(int)$s['class_id']]);

        $rawArchives = is_array($snapData['deleted_classes'] ?? null) ? $snapData['deleted_classes'] : [];
        $archives = [];
        foreach ($rawArchives as $arch) {
            $matchedStudents = [];
            foreach (($arch['former_student_ids'] ?? []) as $sid) {
                $sid = (int)$sid;
                $stu = $studentById[$sid] ?? null;
                if ($stu) {
                    $matchedStudents[] = [
                        'student_id' => $sid,
                        'first_name' => $stu['first_name'] ?? '',
                        'last_name' => $stu['last_name'] ?? '',
                        'admission_no' => $stu['admission_no'] ?? '',
                        'currently_unassigned' => $isUnassigned($stu),
                        'current_class_label' => $isUnassigned($stu) ? 'Unassigned' : ($activeClassIds[(int)$stu['class_id']]['class_name'] ?? 'Assigned'),
                    ];
                }
            }
            $archives[] = [
                'key' => 'arch:' . ($arch['archive_id'] ?? $arch['class_id']),
                'source' => 'archive',
                'archive_id' => $arch['archive_id'] ?? null,
                'class_id' => (int)($arch['class_id'] ?? 0),
                'class_name' => $arch['class_name'] ?? '',
                'section' => $arch['section'] ?? 'A',
                'capacity' => (int)($arch['capacity'] ?? 35),
                'deleted_at' => $arch['deleted_at'] ?? null,
                'evidence_sources' => ['MySQL Saved Class Archive'],
                'matched_student_ids' => array_map(fn($m) => $m['student_id'], $matchedStudents),
                'matched_students' => $matchedStudents,
                'former_subject_assignments' => $arch['former_subject_assignments'] ?? [],
            ];
        }

        // Relational forensic scan on MySQL tables (exams, exam_marks, learning_materials, timetable, fees)
        $buckets = [];
        $addClueBucket = function ($cid, $cname, $ev, $sid = null) use (&$buckets, $activeClassIds, $activeNames) {
            $cidInt = ($cid !== null && (int)$cid > 0) ? (int)$cid : null;
            $cleanName = trim((string)$cname);
            if ($cidInt !== null && isset($activeClassIds[$cidInt])) return;
            if ($cidInt === null && ($cleanName === '' || isset($activeNames[strtolower($cleanName)]))) return;
            $k = $cidInt !== null ? "id:{$cidInt}" : 'name:' . strtolower($cleanName);
            if (!isset($buckets[$k])) {
                $buckets[$k] = [
                    'key' => 'mysql:' . $k,
                    'source' => 'database_scan',
                    'class_id' => $cidInt,
                    'class_name' => $cleanName !== '' ? $cleanName : "Recovered Class #{$cidInt}",
                    'section' => 'A',
                    'evidence' => [],
                    'studentIds' => [],
                ];
            }
            $buckets[$k]['evidence'][$ev] = true;
            if ($sid !== null && (int)$sid > 0) {
                $buckets[$k]['studentIds'][(int)$sid] = true;
            }
        };

        try {
            $exRows = $db->query("SELECT e.class_id, e.title, em.student_id FROM exams e LEFT JOIN exam_marks em ON em.exam_id = e.exam_id")->fetchAll(PDO::FETCH_ASSOC);
            foreach ($exRows as $r) {
                $addClueBucket($r['class_id'] ?? null, '', 'MySQL Exam "' . ($r['title'] ?? 'Exam') . '"', $r['student_id'] ?? null);
            }
        } catch (Exception $e) {}
        try {
            $ttRows = $db->query("SELECT class_id, subject FROM timetable")->fetchAll(PDO::FETCH_ASSOC);
            foreach ($ttRows as $r) {
                $addClueBucket($r['class_id'] ?? null, '', 'MySQL Timetable (' . ($r['subject'] ?? 'Subject') . ')');
            }
        } catch (Exception $e) {}

        $forensicCandidates = [];
        foreach ($buckets as $b) {
            $matched = [];
            foreach (array_keys($b['studentIds']) as $sid) {
                if (isset($studentById[$sid])) {
                    $stu = $studentById[$sid];
                    $matched[] = [
                        'student_id' => (int)$sid,
                        'first_name' => $stu['first_name'] ?? '',
                        'last_name' => $stu['last_name'] ?? '',
                        'admission_no' => $stu['admission_no'] ?? '',
                        'currently_unassigned' => $isUnassigned($stu),
                        'current_class_label' => $isUnassigned($stu) ? 'Unassigned' : ($activeClassIds[(int)$stu['class_id']]['class_name'] ?? 'Assigned'),
                    ];
                }
            }
            $forensicCandidates[] = [
                'key' => $b['key'],
                'source' => 'database_scan',
                'class_id' => $b['class_id'],
                'class_name' => $b['class_name'],
                'section' => $b['section'],
                'capacity' => max(35, count($matched)),
                'evidence_sources' => array_slice(array_keys($b['evidence']), 0, 6),
                'matched_student_ids' => array_map(fn($m) => $m['student_id'], $matched),
                'matched_students' => $matched,
            ];
        }

        $unassignedStudents = [];
        foreach ($rawStudents as $stu) {
            if ($isUnassigned($stu)) {
                $unassignedStudents[] = [
                    'student_id' => (int)$stu['student_id'],
                    'first_name' => $stu['first_name'] ?? '',
                    'last_name' => $stu['last_name'] ?? '',
                    'admission_no' => $stu['admission_no'] ?? '',
                    'clues' => [],
                ];
            }
        }

        echo json_encode([
            'success' => true,
            'source' => 'mysql+snapshot',
            'updated_at' => $updatedAt,
            'archives' => $archives,
            'forensicCandidates' => $forensicCandidates,
            'unassignedStudents' => $unassignedStudents,
        ]);
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Failed to scan recoverable classes from MySQL database.']);
    }
    exit;
}

// ----------------------------------------------------
// 3C-EXTRA. PHP Parity Handlers: Public Admissions, Mobile Money, Comms, HR Leave
// ----------------------------------------------------
if ($action === 'admission_options' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    ensureSnapshotTable($db);
    $snapStmt = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
    $snapRow = $snapStmt ? $snapStmt->fetch(PDO::FETCH_ASSOC) : null;
    $snapData = ($snapRow && !empty($snapRow['state_json'])) ? (json_decode($snapRow['state_json'], true) ?: []) : [];
    $schoolQuery = trim((string)($_GET['school'] ?? ''));
    $campusQuery = trim((string)($_GET['campus_id'] ?? ''));
    $portalGate = enforcePortalDomainAccessPhp($snapData, $schoolQuery, $campusQuery);
    if (empty($portalGate['ok'])) {
        http_response_code((int)($portalGate['status'] ?? 403));
        echo json_encode($portalGate['body']);
        exit;
    }
    $matchedCampus = $portalGate['target']['matched_campus'] ?? null;
    $scopedCid = $matchedCampus ? (string)($matchedCampus['campus_id'] ?? '') : '';
    $allClasses = is_array($snapData['classes'] ?? null) ? $snapData['classes'] : [];
    $allCampuses = is_array($snapData['campuses'] ?? null) ? $snapData['campuses'] : [];
    if ($scopedCid !== '') {
        $allClasses = array_values(array_filter($allClasses, fn($c) => empty($c['campus_id']) || (string)$c['campus_id'] === $scopedCid));
        $allCampuses = $matchedCampus ? [$matchedCampus] : [];
    }
    echo json_encode([
        'success' => true,
        'resolved_campus_id' => $scopedCid !== '' ? $scopedCid : null,
        'classes' => array_map(fn($c) => ['class_id' => $c['class_id'] ?? 0, 'class_name' => $c['class_name'] ?? '', 'section' => $c['section'] ?? 'A', 'campus_id' => $c['campus_id'] ?? null], $allClasses),
        'campuses' => array_map(fn($cp) => ['campus_id' => $cp['campus_id'] ?? '', 'name' => $cp['name'] ?? '', 'portal_slug' => getCampusPortalSlugPhp($cp)], $allCampuses),
    ]);
    exit;
}

function resolvePhpEntranceBand(string $className, string $sectionDivision = ''): string {
    $cls = strtolower(trim($className));
    $div = strtoupper(trim($sectionDivision));
    if ($div === 'COLLEGE' || preg_match('/\b(college|diploma|certificate|degree|tertiary)\b/', $cls)) return 'COLLEGE';
    if ($div === 'ECE' || preg_match('/\b(baby|middle|reception|nursery|kg|kindergarten|pre-?school|ece)\b/', $cls)) return 'ECE';
    if (preg_match('/\b(?:grade|gr|year|std|standard|primary)\s*(\d{1,2})\b/', $cls, $m)) {
        $n = (int)$m[1];
        if ($n >= 10) return 'SENIOR_SECONDARY';
        if ($n >= 8) return 'JUNIOR_SECONDARY';
        if ($n >= 5) return 'UPPER_PRIMARY';
        if ($n >= 1) return 'LOWER_PRIMARY';
    }
    if (preg_match('/\bform\s*(\d{1,2})\b/', $cls, $m)) {
        return ((int)$m[1] >= 3) ? 'SENIOR_SECONDARY' : 'JUNIOR_SECONDARY';
    }
    if (preg_match('/\b(senior|sss)\b/', $cls)) return 'SENIOR_SECONDARY';
    if (preg_match('/\b(junior|jss)\b/', $cls)) return 'JUNIOR_SECONDARY';
    if (preg_match('/\b(upper\s*primary)\b/', $cls)) return 'UPPER_PRIMARY';
    if ($div === 'SECONDARY') return 'JUNIOR_SECONDARY';
    return 'LOWER_PRIMARY';
}

function getPhpEntranceExamPaper(string $className, string $sectionDivision = ''): array {
    $band = resolvePhpEntranceBand($className, $sectionDivision);
    $papers = [
        'ECE' => [
            'exam_code' => 'ENT-ECE-01',
            'band' => 'ECE',
            'band_label' => 'Early Childhood Education (Baby Class – Reception)',
            'duration_minutes' => 20,
            'pass_mark_percent' => 50,
            'compulsory_sections' => ['reading', 'calculation'],
            'sections' => [
                [
                    'section' => 'reading',
                    'title' => 'Compulsory Section A: Early Reading & Phonics',
                    'compulsory' => true,
                    'instructions' => 'Read the short story aloud with your guardian if needed, then answer all 4 reading questions.',
                    'reading_passage_title' => 'Sam and the Red Cat',
                    'reading_passage' => 'Sam has a small red cat. The cat likes to sit on a mat in the sun. Sam gives the cat a cup of warm milk every morning before school.',
                    'questions' => [
                        ['question_id' => 'ece_read_1', 'section' => 'reading', 'prompt' => 'What animal does Sam have?', 'options' => ['A red cat', 'A blue dog', 'A green frog', 'A brown bird'], 'correct_answer' => 'A red cat', 'marks' => 5],
                        ['question_id' => 'ece_read_2', 'section' => 'reading', 'prompt' => 'Where does the cat like to sit?', 'options' => ['In a tree', 'On a mat', 'Under a bed', 'Inside a bag'], 'correct_answer' => 'On a mat', 'marks' => 5],
                        ['question_id' => 'ece_read_3', 'section' => 'reading', 'prompt' => 'Which word starts with the same beginning sound as "cat"?', 'options' => ['Sun', 'Cup', 'Mat', 'Red'], 'correct_answer' => 'Cup', 'marks' => 5],
                        ['question_id' => 'ece_read_4', 'section' => 'reading', 'prompt' => 'What does Sam give the cat every morning?', 'options' => ['Cold water', 'Warm milk', 'Fresh grass', 'Sweet cake'], 'correct_answer' => 'Warm milk', 'marks' => 5],
                    ],
                ],
                [
                    'section' => 'calculation',
                    'title' => 'Compulsory Section B: Early Counting & Calculation',
                    'compulsory' => true,
                    'instructions' => 'Complete every counting and simple calculation item below.',
                    'questions' => [
                        ['question_id' => 'ece_calc_1', 'section' => 'calculation', 'prompt' => 'Chipo has 2 apples and gets 1 more apple. How many apples does she have altogether?', 'options' => ['2', '3', '4', '5'], 'correct_answer' => '3', 'marks' => 5],
                        ['question_id' => 'ece_calc_2', 'section' => 'calculation', 'prompt' => 'What is 4 + 2?', 'options' => ['5', '6', '7', '8'], 'correct_answer' => '6', 'marks' => 5],
                        ['question_id' => 'ece_calc_3', 'section' => 'calculation', 'prompt' => 'You have 5 pencils and give 2 away. How many pencils are left?', 'options' => ['2', '3', '4', '7'], 'correct_answer' => '3', 'marks' => 5],
                        ['question_id' => 'ece_calc_4', 'section' => 'calculation', 'prompt' => 'Which number is the largest?', 'options' => ['3', '9', '5', '7'], 'correct_answer' => '9', 'marks' => 5],
                    ],
                ],
            ],
        ],
        'LOWER_PRIMARY' => [
            'exam_code' => 'ENT-LP-01',
            'band' => 'LOWER_PRIMARY',
            'band_label' => 'Lower Primary (Grades 1 – 4)',
            'duration_minutes' => 25,
            'pass_mark_percent' => 50,
            'compulsory_sections' => ['reading', 'calculation'],
            'sections' => [
                [
                    'section' => 'reading',
                    'title' => 'Compulsory Section A: Reading & Comprehension',
                    'compulsory' => true,
                    'instructions' => 'Read the passage carefully and answer all 4 compulsory reading questions.',
                    'reading_passage_title' => "Lombe's Saturday Garden",
                    'reading_passage' => 'Every Saturday morning, Lombe helps her grandmother water the tomato plants behind their house. Last week, the weather was very hot, so they filled three blue buckets from the tap before sunrise. By noon, they picked twelve ripe red tomatoes and packed them neatly into a woven basket for the market.',
                    'questions' => [
                        ['question_id' => 'lp_read_1', 'section' => 'reading', 'prompt' => 'When does Lombe help her grandmother in the garden?', 'options' => ['Every Friday afternoon', 'Every Saturday morning', 'Every Sunday evening', 'Every Monday noon'], 'correct_answer' => 'Every Saturday morning', 'marks' => 5],
                        ['question_id' => 'lp_read_2', 'section' => 'reading', 'prompt' => 'Why did they fill the buckets before sunrise?', 'options' => ['The market closed early', 'The weather was very hot', 'It was raining heavily', 'They lost the basket'], 'correct_answer' => 'The weather was very hot', 'marks' => 5],
                        ['question_id' => 'lp_read_3', 'section' => 'reading', 'prompt' => 'In the passage, what does the word "ripe" mean?', 'options' => ['Ready to be eaten or picked', 'Broken and dry', 'Hidden underground', 'Very small and green'], 'correct_answer' => 'Ready to be eaten or picked', 'marks' => 5],
                        ['question_id' => 'lp_read_4', 'section' => 'reading', 'prompt' => 'Where did they put the twelve tomatoes they picked?', 'options' => ['Into blue buckets', 'On the kitchen table', 'Into a woven basket', 'Under the tap'], 'correct_answer' => 'Into a woven basket', 'marks' => 5],
                    ],
                ],
                [
                    'section' => 'calculation',
                    'title' => 'Compulsory Section B: Calculation & Numeracy',
                    'compulsory' => true,
                    'instructions' => 'Solve every arithmetic and word problem below.',
                    'questions' => [
                        ['question_id' => 'lp_calc_1', 'section' => 'calculation', 'prompt' => 'Calculate: 38 + 27 =', 'options' => ['55', '64', '65', '75'], 'correct_answer' => '65', 'marks' => 5],
                        ['question_id' => 'lp_calc_2', 'section' => 'calculation', 'prompt' => 'Calculate: 84 - 29 =', 'options' => ['53', '55', '57', '65'], 'correct_answer' => '55', 'marks' => 5],
                        ['question_id' => 'lp_calc_3', 'section' => 'calculation', 'prompt' => 'A box holds 6 exercise books. How many books are in 4 full boxes?', 'options' => ['10', '18', '24', '28'], 'correct_answer' => '24', 'marks' => 5],
                        ['question_id' => 'lp_calc_4', 'section' => 'calculation', 'prompt' => 'Mutale buys a pen for K15 and a ruler for K12. How much change does he get from a K50 note?', 'options' => ['K23', 'K27', 'K33', 'K35'], 'correct_answer' => 'K23', 'marks' => 5],
                    ],
                ],
            ],
        ],
        'UPPER_PRIMARY' => [
            'exam_code' => 'ENT-UP-01',
            'band' => 'UPPER_PRIMARY',
            'band_label' => 'Upper Primary (Grades 5 – 7)',
            'duration_minutes' => 30,
            'pass_mark_percent' => 50,
            'compulsory_sections' => ['reading', 'calculation'],
            'sections' => [
                [
                    'section' => 'reading',
                    'title' => 'Compulsory Section A: Reading & Comprehension',
                    'compulsory' => true,
                    'instructions' => 'Read the article carefully and complete all 4 compulsory reading questions.',
                    'reading_passage_title' => 'Rainwater Harvesting at Kafue Primary',
                    'reading_passage' => 'Two years ago, Kafue Primary School installed wide gutters along its classroom roofs to collect rainwater during the rainy season. The water flows through a sand-and-gravel filter before entering two large covered storage tanks. Because the school now stores clean water for handwashing and its vegetable garden, pupils miss fewer lessons due to water shortages during dry months.',
                    'questions' => [
                        ['question_id' => 'up_read_1', 'section' => 'reading', 'prompt' => 'What carries the rainwater from the classroom roofs toward the filter?', 'options' => ['Underground pipes', 'Wide gutters', 'Open buckets', 'Wooden troughs'], 'correct_answer' => 'Wide gutters', 'marks' => 5],
                        ['question_id' => 'up_read_2', 'section' => 'reading', 'prompt' => 'Why does the water pass through sand and gravel before entering the tanks?', 'options' => ['To warm the water', 'To filter out dirt and keep it clean', 'To increase rainfall', 'To water the roof'], 'correct_answer' => 'To filter out dirt and keep it clean', 'marks' => 5],
                        ['question_id' => 'up_read_3', 'section' => 'reading', 'prompt' => 'Which best states the main result of the project?', 'options' => ['Classrooms were rebuilt', 'Pupils miss fewer lessons during dry months', 'The rainy season became longer', 'Textbooks were replaced'], 'correct_answer' => 'Pupils miss fewer lessons during dry months', 'marks' => 5],
                        ['question_id' => 'up_read_4', 'section' => 'reading', 'prompt' => 'In this passage, "shortages" is closest in meaning to:', 'options' => ['Floods', 'Insufficiencies or lack of supply', 'Improvements', 'Celebrations'], 'correct_answer' => 'Insufficiencies or lack of supply', 'marks' => 5],
                    ],
                ],
                [
                    'section' => 'calculation',
                    'title' => 'Compulsory Section B: Calculation & Numeracy',
                    'compulsory' => true,
                    'instructions' => 'Select the correct answer for all 4 calculation questions.',
                    'questions' => [
                        ['question_id' => 'up_calc_1', 'section' => 'calculation', 'prompt' => 'Calculate: 245 × 6 =', 'options' => ['1,270', '1,440', '1,470', '1,570'], 'correct_answer' => '1,470', 'marks' => 5],
                        ['question_id' => 'up_calc_2', 'section' => 'calculation', 'prompt' => 'Evaluate: 3/4 + 1/8 =', 'options' => ['4/12', '5/8', '7/8', '9/8'], 'correct_answer' => '7/8', 'marks' => 5],
                        ['question_id' => 'up_calc_3', 'section' => 'calculation', 'prompt' => 'A rectangular vegetable bed is 12 m long and 5 m wide. What is its perimeter?', 'options' => ['17 m', '34 m', '60 m', '24 m'], 'correct_answer' => '34 m', 'marks' => 5],
                        ['question_id' => 'up_calc_4', 'section' => 'calculation', 'prompt' => 'In a class of 40 pupils, 25% walked to school. How many pupils walked to school?', 'options' => ['8', '10', '12', '15'], 'correct_answer' => '10', 'marks' => 5],
                    ],
                ],
            ],
        ],
        'JUNIOR_SECONDARY' => [
            'exam_code' => 'ENT-JS-01',
            'band' => 'JUNIOR_SECONDARY',
            'band_label' => 'Junior Secondary (Grades 8 – 9)',
            'duration_minutes' => 35,
            'pass_mark_percent' => 50,
            'compulsory_sections' => ['reading', 'calculation'],
            'sections' => [
                [
                    'section' => 'reading',
                    'title' => 'Compulsory Section A: Reading & Critical Comprehension',
                    'compulsory' => true,
                    'instructions' => 'Read the passage carefully and answer all 4 compulsory reading comprehension questions.',
                    'reading_passage_title' => 'Solar Micro-Grids in Rural Study Centres',
                    'reading_passage' => 'When dusk arrives early in the cold season, learners without reliable electricity often struggle to revise after sunset. Recently, several district study centres adopted compact solar micro-grids linked to lithium storage batteries. Although the upfront installation requires careful budgeting, daily running expenses drop sharply compared to fuel generators, and evening study hours have expanded without noise or exhaust fumes.',
                    'questions' => [
                        ['question_id' => 'js_read_1', 'section' => 'reading', 'prompt' => 'According to the passage, what challenge did learners face before solar micro-grids?', 'options' => ['Shortage of printed textbooks', 'Difficulty revising after sunset without reliable power', 'Lack of afternoon sports', 'Overcrowded classrooms during midday'], 'correct_answer' => 'Difficulty revising after sunset without reliable power', 'marks' => 5],
                        ['question_id' => 'js_read_2', 'section' => 'reading', 'prompt' => 'What trade-off does the author identify regarding solar micro-grids?', 'options' => ['They require no batteries', 'Upfront installation needs careful budgeting despite lower daily costs', 'They only operate during midday', 'They produce louder noise than generators'], 'correct_answer' => 'Upfront installation needs careful budgeting despite lower daily costs', 'marks' => 5],
                        ['question_id' => 'js_read_3', 'section' => 'reading', 'prompt' => 'In context, the word "adopted" most nearly means:', 'options' => ['Abandoned', 'Put into use', 'Postponed', 'Copied illegally'], 'correct_answer' => 'Put into use', 'marks' => 5],
                        ['question_id' => 'js_read_4', 'section' => 'reading', 'prompt' => 'What is the overall tone of the passage toward solar micro-grids?', 'options' => ['Hostile and dismissive', 'Measured and favorable', 'Comedic', 'Indifferent'], 'correct_answer' => 'Measured and favorable', 'marks' => 5],
                    ],
                ],
                [
                    'section' => 'calculation',
                    'title' => 'Compulsory Section B: Calculation & Algebraic Reasoning',
                    'compulsory' => true,
                    'instructions' => 'Answer all 4 compulsory mathematics calculation questions.',
                    'questions' => [
                        ['question_id' => 'js_calc_1', 'section' => 'calculation', 'prompt' => 'Solve for x: 3x + 7 = 22', 'options' => ['x = 3', 'x = 5', 'x = 7', 'x = 15'], 'correct_answer' => 'x = 5', 'marks' => 5],
                        ['question_id' => 'js_calc_2', 'section' => 'calculation', 'prompt' => 'A jacket priced at K400 is sold at a 15% discount. What is the sale price?', 'options' => ['K320', 'K340', 'K355', 'K385'], 'correct_answer' => 'K340', 'marks' => 5],
                        ['question_id' => 'js_calc_3', 'section' => 'calculation', 'prompt' => 'Evaluate: (-4) × 5 + 2³', 'options' => ['-28', '-14', '-12', '12'], 'correct_answer' => '-12', 'marks' => 5],
                        ['question_id' => 'js_calc_4', 'section' => 'calculation', 'prompt' => 'Two angles of a triangle are 48° and 67°. Find the size of the third angle.', 'options' => ['55°', '65°', '75°', '115°'], 'correct_answer' => '65°', 'marks' => 5],
                    ],
                ],
            ],
        ],
        'SENIOR_SECONDARY' => [
            'exam_code' => 'ENT-SS-01',
            'band' => 'SENIOR_SECONDARY',
            'band_label' => 'Senior Secondary (Grades 10 – 12)',
            'duration_minutes' => 40,
            'pass_mark_percent' => 50,
            'compulsory_sections' => ['reading', 'calculation'],
            'sections' => [
                [
                    'section' => 'reading',
                    'title' => 'Compulsory Section A: Analytical Reading & Rhetoric',
                    'compulsory' => true,
                    'instructions' => 'Read the excerpt carefully and answer all 4 compulsory comprehension questions.',
                    'reading_passage_title' => 'Urban Transit Efficiency and Economic Mobility',
                    'reading_passage' => 'When commuter corridors rely exclusively on fragmented low-capacity vehicles, congestion acts as an invisible tax on productivity. Cities that introduce dedicated bus lanes paired with predictable timetables consistently record shorter travel times for workers and lower per-passenger emissions. Crucially, planners emphasize that infrastructure alone rarely succeeds unless fare integration allows commuters to transfer between feeder routes without paying punitive double fares.',
                    'questions' => [
                        ['question_id' => 'ss_read_1', 'section' => 'reading', 'prompt' => 'Why does the author describe congestion as an "invisible tax on productivity"?', 'options' => ['Governments charge extra highway tolls at night', 'Wasted commuting time reduces economic output without appearing on a receipt', 'Bus companies refuse to pay corporate taxes', 'Workers earn higher wages during traffic jams'], 'correct_answer' => 'Wasted commuting time reduces economic output without appearing on a receipt', 'marks' => 5],
                        ['question_id' => 'ss_read_2', 'section' => 'reading', 'prompt' => 'What condition do planners consider essential for dedicated bus infrastructure to succeed?', 'options' => ['Eliminating all feeder routes', 'Fare integration preventing double charges on transfers', 'Doubling low-capacity vehicle permits', 'Suspending published timetables'], 'correct_answer' => 'Fare integration preventing double charges on transfers', 'marks' => 5],
                        ['question_id' => 'ss_read_3', 'section' => 'reading', 'prompt' => 'In the third sentence, "punitive" most nearly conveys:', 'options' => ['Subsidized', 'Unfairly burdensome', 'Automated', 'Seasonal'], 'correct_answer' => 'Unfairly burdensome', 'marks' => 5],
                        ['question_id' => 'ss_read_4', 'section' => 'reading', 'prompt' => 'Which statement best summarizes the passage?', 'options' => ['Dedicated bus lanes only lower emissions when vehicles run empty', 'Effective urban transit pairs dedicated corridors with integrated fare systems', 'Fragmented transport systems outperform scheduled transit', 'Commuters prefer paying separate fares on each feeder route'], 'correct_answer' => 'Effective urban transit pairs dedicated corridors with integrated fare systems', 'marks' => 5],
                    ],
                ],
                [
                    'section' => 'calculation',
                    'title' => 'Compulsory Section B: Senior Mathematics & Calculation',
                    'compulsory' => true,
                    'instructions' => 'Complete all 4 compulsory mathematical calculation items.',
                    'questions' => [
                        ['question_id' => 'ss_calc_1', 'section' => 'calculation', 'prompt' => 'Solve the quadratic equation: x² - 7x + 12 = 0', 'options' => ['x = 2 or 6', 'x = 3 or 4', 'x = -3 or -4', 'x = 1 or 12'], 'correct_answer' => 'x = 3 or 4', 'marks' => 5],
                        ['question_id' => 'ss_calc_2', 'section' => 'calculation', 'prompt' => 'A right-angled triangle has legs of length 6 cm and 8 cm. What is the length of the hypotenuse?', 'options' => ['10 cm', '12 cm', '14 cm', '48 cm'], 'correct_answer' => '10 cm', 'marks' => 5],
                        ['question_id' => 'ss_calc_3', 'section' => 'calculation', 'prompt' => 'Find the gradient of the straight line passing through points A(2, 3) and B(6, 15).', 'options' => ['2', '3', '4', '1/3'], 'correct_answer' => '3', 'marks' => 5],
                        ['question_id' => 'ss_calc_4', 'section' => 'calculation', 'prompt' => 'K2,000 is invested at 10% compound interest per annum. What is its value after 2 years?', 'options' => ['K2,200', 'K2,400', 'K2,420', 'K2,500'], 'correct_answer' => 'K2,420', 'marks' => 5],
                    ],
                ],
            ],
        ],
        'COLLEGE' => [
            'exam_code' => 'ENT-COL-01',
            'band' => 'COLLEGE',
            'band_label' => 'College & Tertiary Intake',
            'duration_minutes' => 45,
            'pass_mark_percent' => 50,
            'compulsory_sections' => ['reading', 'calculation'],
            'sections' => [
                [
                    'section' => 'reading',
                    'title' => 'Compulsory Section A: Academic Reading & Evidence Synthesis',
                    'compulsory' => true,
                    'instructions' => 'Analyze the academic passage and answer all 4 compulsory comprehension questions.',
                    'reading_passage_title' => 'Empirical Literacy in Applied Decision-Making',
                    'reading_passage' => 'Correlation studies frequently attract headlines because large datasets make subtle patterns appear statistically striking. Yet rigorous researchers distinguish carefully between predictive association and causal mechanism. Without controlling for confounding variables or testing out-of-sample generalization, a model that fits historical records closely may mislead practitioners when applied to new cohorts.',
                    'questions' => [
                        ['question_id' => 'col_read_1', 'section' => 'reading', 'prompt' => 'Why does the passage caution against relying solely on headline correlation studies?', 'options' => ['Large datasets contain no statistical patterns', 'Statistical association does not establish a causal mechanism', 'Historical records never require analysis', 'Practitioners prefer qualitative guesses'], 'correct_answer' => 'Statistical association does not establish a causal mechanism', 'marks' => 5],
                        ['question_id' => 'col_read_2', 'section' => 'reading', 'prompt' => 'What risk arises when a model is NOT tested for out-of-sample generalization?', 'options' => ['It cannot store historical records', 'It may fit past data well yet fail when applied to new cohorts', 'It eliminates all confounding variables', 'It automatically discovers causation'], 'correct_answer' => 'It may fit past data well yet fail when applied to new cohorts', 'marks' => 5],
                        ['question_id' => 'col_read_3', 'section' => 'reading', 'prompt' => 'In this context, "confounding variables" refers to:', 'options' => ['Unaccounted factors that distort the observed relationship', 'Verified causal laws', 'Formatting errors in charts', 'Random sample sizes'], 'correct_answer' => 'Unaccounted factors that distort the observed relationship', 'marks' => 5],
                        ['question_id' => 'col_read_4', 'section' => 'reading', 'prompt' => 'Which practice does the author imply is essential for sound applied modeling?', 'options' => ['Maximizing headline appeal', 'Controlling for confounders and validating on unseen cohorts', 'Ignoring historical data completely', 'Treating every correlation as causation'], 'correct_answer' => 'Controlling for confounders and validating on unseen cohorts', 'marks' => 5],
                    ],
                ],
                [
                    'section' => 'calculation',
                    'title' => 'Compulsory Section B: Quantitative Reasoning & Calculation',
                    'compulsory' => true,
                    'instructions' => 'Solve all 4 compulsory quantitative calculation items.',
                    'questions' => [
                        ['question_id' => 'col_calc_1', 'section' => 'calculation', 'prompt' => 'If 2^(x + 1) = 32, what is the value of x?', 'options' => ['3', '4', '5', '6'], 'correct_answer' => '4', 'marks' => 5],
                        ['question_id' => 'col_calc_2', 'section' => 'calculation', 'prompt' => 'The arithmetic mean of five scores {14, 18, 20, 22, k} is 19. Find k.', 'options' => ['19', '21', '23', '25'], 'correct_answer' => '21', 'marks' => 5],
                        ['question_id' => 'col_calc_3', 'section' => 'calculation', 'prompt' => 'A lab solution is mixed in the ratio 3 parts acid to 5 parts water. How many milliliters of acid are in 400 mL of solution?', 'options' => ['120 mL', '150 mL', '240 mL', '250 mL'], 'correct_answer' => '150 mL', 'marks' => 5],
                        ['question_id' => 'col_calc_4', 'section' => 'calculation', 'prompt' => 'Solve the system: 2x + y = 11 and x - y = 1. What is the value of x + y?', 'options' => ['5', '6', '7', '8'], 'correct_answer' => '7', 'marks' => 5],
                    ],
                ],
            ],
        ],
    ];
    $paper = $papers[$band] ?? $papers['LOWER_PRIMARY'];
    $paper['target_class_label'] = $className ?: $paper['band_label'];
    return $paper;
}

if ($action === 'admission_inquiry' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true) ?: [];
    $firstName = substr(trim((string)($input['first_name'] ?? '')), 0, 80);
    $lastName = substr(trim((string)($input['last_name'] ?? '')), 0, 80);
    $guardianName = substr(trim((string)($input['guardian_name'] ?? '')), 0, 120);
    $guardianPhone = substr(trim((string)($input['guardian_phone'] ?? '')), 0, 40);
    if ($firstName === '' || $lastName === '' || $guardianName === '' || $guardianPhone === '') {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Applicant and guardian details are required.']);
        exit;
    }
    ensureSnapshotTable($db);
    $snapStmt = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
    $snapRow = $snapStmt ? $snapStmt->fetch(PDO::FETCH_ASSOC) : null;
    $snapData = ($snapRow && !empty($snapRow['state_json'])) ? (json_decode($snapRow['state_json'], true) ?: []) : [];
    $schoolQuery = trim((string)($input['school_slug'] ?? ($input['school'] ?? '')));
    $campusQuery = trim((string)($input['campus_id'] ?? ''));
    $portalGate = enforcePortalDomainAccessPhp($snapData, $schoolQuery, $campusQuery);
    if (empty($portalGate['ok'])) {
        http_response_code((int)($portalGate['status'] ?? 403));
        echo json_encode($portalGate['body']);
        exit;
    }
    $matchedCampus = $portalGate['target']['matched_campus'] ?? null;
    $resolvedCid = $matchedCampus ? (string)($matchedCampus['campus_id'] ?? '') : ($campusQuery !== '' ? $campusQuery : null);
    $appNo = 'APP-' . date('Y') . '-' . strtoupper(bin2hex(random_bytes(2)));
    $clsId = (int)($input['applying_class_id'] ?? 0);
    $clsName = substr((string)($input['applying_class_name'] ?? ''), 0, 80);
    $clsDiv = '';
    foreach (($snapData['classes'] ?? []) as $c) {
        if ((int)($c['class_id'] ?? 0) === $clsId) {
            if ($clsName === '') $clsName = ($c['class_name'] ?? '') . ' (' . ($c['section'] ?? 'A') . ')';
            $clsDiv = (string)($c['section_division'] ?? '');
            break;
        }
    }
    $band = resolvePhpEntranceBand($clsName, $clsDiv);
    $rec = [
        'admission_id' => 'adm_' . time() . '_' . bin2hex(random_bytes(2)),
        'application_no' => $appNo,
        'first_name' => $firstName,
        'last_name' => $lastName,
        'gender' => in_array($input['gender'] ?? '', ['Male', 'Female', 'Other'], true) ? $input['gender'] : 'Other',
        'dob' => substr((string)($input['dob'] ?? '2014-01-01'), 0, 20),
        'applying_class_id' => $clsId,
        'applying_class_name' => $clsName,
        'campus_id' => $resolvedCid,
        'guardian_name' => $guardianName,
        'guardian_phone' => $guardianPhone,
        'guardian_email' => substr(trim((string)($input['guardian_email'] ?? '')), 0, 120),
        'previous_school' => substr(trim((string)($input['previous_school'] ?? '')), 0, 120),
        'application_date' => date('Y-m-d'),
        'status' => 'pending',
        'entrance_exam_status' => 'pending',
        'entrance_exam_band' => $band,
    ];
    $admissions = is_array($snapData['student_admissions'] ?? null) ? $snapData['student_admissions'] : [];
    array_unshift($admissions, $rec);
    $snapData['student_admissions'] = array_slice($admissions, 0, 1000);
    $upd = date('Y-m-d H:i:s');
    $db->prepare("INSERT INTO school_state_snapshots (id, state_json, updated_at) VALUES (1, :j, :u) ON DUPLICATE KEY UPDATE state_json = VALUES(state_json), updated_at = VALUES(updated_at)")
       ->execute([':j' => json_encode($snapData, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE), ':u' => $upd]);
    echo json_encode([
        'success' => true,
        'admission' => $rec,
        'application_no' => $appNo,
        'applying_class_name' => $clsName,
        'entrance_exam_status' => 'pending',
        'entrance_exam_band' => $band,
        'message' => "Application {$appNo} submitted! Complete your compulsory Reading & Calculation entrance exam.",
    ]);
    exit;
}

if ($action === 'admission_status' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    $appNo = strtoupper(trim((string)($_GET['application_no'] ?? '')));
    $phone = preg_replace('/\D+/', '', (string)($_GET['phone'] ?? ''));
    ensureSnapshotTable($db);
    $snapStmt = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
    $snapRow = $snapStmt ? $snapStmt->fetch(PDO::FETCH_ASSOC) : null;
    $snapData = ($snapRow && !empty($snapRow['state_json'])) ? (json_decode($snapRow['state_json'], true) ?: []) : [];
    $found = null;
    foreach (($snapData['student_admissions'] ?? []) as $adm) {
        if (strtoupper((string)($adm['application_no'] ?? '')) === $appNo) {
            $admPhone = preg_replace('/\D+/', '', (string)($adm['guardian_phone'] ?? ''));
            if ($phone !== '' && strlen($phone) >= 4 && substr($admPhone, -4) === substr($phone, -4)) {
                $found = $adm;
                break;
            }
        }
    }
    if (!$found) {
        http_response_code(404);
        echo json_encode(['success' => false, 'found' => false, 'message' => 'Application not found for that reference & guardian phone.']);
        exit;
    }
    echo json_encode(['success' => true, 'found' => true, 'admission' => [
        'application_no' => $found['application_no'],
        'applicant_name' => trim(($found['first_name'] ?? '') . ' ' . ($found['last_name'] ?? '')),
        'applying_class_name' => $found['applying_class_name'] ?? '',
        'status' => $found['status'] ?? 'pending',
        'application_date' => $found['application_date'] ?? '',
        'review_notes' => $found['review_notes'] ?? '',
        'enrolled_admission_no' => $found['enrolled_admission_no'] ?? null,
        'entrance_exam_status' => $found['entrance_exam_status'] ?? 'pending',
        'entrance_exam_band' => $found['entrance_exam_band'] ?? resolvePhpEntranceBand((string)($found['applying_class_name'] ?? '')),
        'entrance_exam_band_label' => $found['entrance_exam_band_label'] ?? null,
        'entrance_exam_score' => $found['entrance_exam_score'] ?? null,
        'entrance_exam_total' => $found['entrance_exam_total'] ?? null,
        'entrance_exam_percentage' => $found['entrance_exam_percentage'] ?? null,
        'entrance_exam_reading_score' => $found['entrance_exam_reading_score'] ?? null,
        'entrance_exam_reading_total' => $found['entrance_exam_reading_total'] ?? null,
        'entrance_exam_reading_percentage' => $found['entrance_exam_reading_percentage'] ?? null,
        'entrance_exam_calculation_score' => $found['entrance_exam_calculation_score'] ?? null,
        'entrance_exam_calculation_total' => $found['entrance_exam_calculation_total'] ?? null,
        'entrance_exam_calculation_percentage' => $found['entrance_exam_calculation_percentage'] ?? null,
        'entrance_exam_passed' => $found['entrance_exam_passed'] ?? null,
        'entrance_exam_recommendation' => $found['entrance_exam_recommendation'] ?? null,
    ]]);
    exit;
}

if ($action === 'entrance_exam_paper' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    $appNo = strtoupper(trim((string)($_GET['application_no'] ?? '')));
    $phone = preg_replace('/\D+/', '', (string)($_GET['phone'] ?? ''));
    if ($appNo === '' || strlen($phone) < 4) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Application number and last 4 phone digits required.']);
        exit;
    }
    ensureSnapshotTable($db);
    $snapStmt = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
    $snapRow = $snapStmt ? $snapStmt->fetch(PDO::FETCH_ASSOC) : null;
    $snapData = ($snapRow && !empty($snapRow['state_json'])) ? (json_decode($snapRow['state_json'], true) ?: []) : [];
    $found = null;
    foreach (($snapData['student_admissions'] ?? []) as $adm) {
        $admPhone = preg_replace('/\D+/', '', (string)($adm['guardian_phone'] ?? ''));
        if (strtoupper((string)($adm['application_no'] ?? '')) === $appNo && substr($admPhone, -4) === substr($phone, -4)) {
            $found = $adm;
            break;
        }
    }
    if (!$found) {
        http_response_code(404);
        echo json_encode(['success' => false, 'message' => 'Applicant not found.']);
        exit;
    }
    $clsDiv = '';
    foreach (($snapData['classes'] ?? []) as $c) {
        if ((int)($c['class_id'] ?? 0) === (int)($found['applying_class_id'] ?? 0)) {
            $clsDiv = (string)($c['section_division'] ?? '');
            break;
        }
    }
    $paper = getPhpEntranceExamPaper((string)($found['applying_class_name'] ?? ''), $clsDiv);
    foreach ($paper['sections'] as &$sec) {
        foreach ($sec['questions'] as &$q) {
            unset($q['correct_answer']);
        }
    }
    $resSummary = (($found['entrance_exam_status'] ?? '') === 'completed') ? [
        'band' => $found['entrance_exam_band'] ?? $paper['band'],
        'band_label' => $found['entrance_exam_band_label'] ?? $paper['band_label'],
        'reading_score' => (int)($found['entrance_exam_reading_score'] ?? 0),
        'reading_total' => (int)($found['entrance_exam_reading_total'] ?? 20),
        'reading_percentage' => (int)($found['entrance_exam_reading_percentage'] ?? 0),
        'calculation_score' => (int)($found['entrance_exam_calculation_score'] ?? 0),
        'calculation_total' => (int)($found['entrance_exam_calculation_total'] ?? 20),
        'calculation_percentage' => (int)($found['entrance_exam_calculation_percentage'] ?? 0),
        'total_score' => (int)($found['entrance_exam_score'] ?? 0),
        'total_possible' => (int)($found['entrance_exam_total'] ?? 40),
        'overall_percentage' => (int)($found['entrance_exam_percentage'] ?? 0),
        'passed' => (bool)($found['entrance_exam_passed'] ?? false),
        'recommended_placement' => (string)($found['entrance_exam_recommendation'] ?? ''),
    ] : null;
    echo json_encode([
        'success' => true,
        'application_no' => $found['application_no'],
        'applicant_name' => trim(($found['first_name'] ?? '') . ' ' . ($found['last_name'] ?? '')),
        'applying_class_name' => $found['applying_class_name'] ?? '',
        'entrance_exam_status' => ($found['entrance_exam_status'] ?? 'pending') === 'completed' ? 'completed' : 'pending',
        'exam' => $paper,
        'result' => $resSummary,
    ]);
    exit;
}

if ($action === 'entrance_exam_submit' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true) ?: [];
    $appNo = strtoupper(trim((string)($input['application_no'] ?? '')));
    $phone = preg_replace('/\D+/', '', (string)($input['phone'] ?? ''));
    if ($appNo === '' || strlen($phone) < 4) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Application number and guardian phone digits required.']);
        exit;
    }
    ensureSnapshotTable($db);
    $snapStmt = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
    $snapRow = $snapStmt ? $snapStmt->fetch(PDO::FETCH_ASSOC) : null;
    $snapData = ($snapRow && !empty($snapRow['state_json'])) ? (json_decode($snapRow['state_json'], true) ?: []) : [];
    $admissions = is_array($snapData['student_admissions'] ?? null) ? $snapData['student_admissions'] : [];
    $idx = -1;
    foreach ($admissions as $i => $adm) {
        $admPhone = preg_replace('/\D+/', '', (string)($adm['guardian_phone'] ?? ''));
        if (strtoupper((string)($adm['application_no'] ?? '')) === $appNo && substr($admPhone, -4) === substr($phone, -4)) {
            $idx = $i;
            break;
        }
    }
    if ($idx === -1) {
        http_response_code(404);
        echo json_encode(['success' => false, 'message' => 'Applicant record not found.']);
        exit;
    }
    if (($admissions[$idx]['entrance_exam_status'] ?? '') === 'completed') {
        http_response_code(409);
        echo json_encode(['success' => false, 'already_completed' => true, 'message' => 'Entrance exam already completed.']);
        exit;
    }
    $clsDiv = '';
    foreach (($snapData['classes'] ?? []) as $c) {
        if ((int)($c['class_id'] ?? 0) === (int)($admissions[$idx]['applying_class_id'] ?? 0)) {
            $clsDiv = (string)($c['section_division'] ?? '');
            break;
        }
    }
    $paper = getPhpEntranceExamPaper((string)($admissions[$idx]['applying_class_name'] ?? ''), $clsDiv);
    $rawAnswers = $input['answers'] ?? [];
    $ansMap = [];
    if (is_array($rawAnswers)) {
        foreach ($rawAnswers as $k => $v) {
            if (is_array($v) && isset($v['question_id'])) {
                $ansMap[(string)$v['question_id']] = trim((string)($v['answer'] ?? ''));
            } else {
                $ansMap[(string)$k] = trim((string)$v);
            }
        }
    }
    $readScore = 0; $readTotal = 0; $calcScore = 0; $calcTotal = 0;
    $gradedAnswers = [];
    foreach ($paper['sections'] as $sec) {
        foreach ($sec['questions'] as $q) {
            $qid = $q['question_id'];
            $given = $ansMap[$qid] ?? '';
            if ($given === '') {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Both Reading and Calculation sections are compulsory. Please answer every question.']);
                exit;
            }
            $isCorrect = strtolower($given) === strtolower(trim((string)$q['correct_answer']));
            $earned = $isCorrect ? (int)$q['marks'] : 0;
            if ($sec['section'] === 'reading') {
                $readTotal += (int)$q['marks'];
                $readScore += $earned;
            } else {
                $calcTotal += (int)$q['marks'];
                $calcScore += $earned;
            }
            $gradedAnswers[] = [
                'question_id' => $qid,
                'section' => $sec['section'],
                'answer' => $given,
                'is_correct' => $isCorrect,
                'points_earned' => $earned,
                'points_possible' => (int)$q['marks'],
            ];
        }
    }
    $readPct = $readTotal > 0 ? (int)round(($readScore / $readTotal) * 100) : 0;
    $calcPct = $calcTotal > 0 ? (int)round(($calcScore / $calcTotal) * 100) : 0;
    $totScore = $readScore + $calcScore;
    $totPoss = $readTotal + $calcTotal;
    $overallPct = $totPoss > 0 ? (int)round(($totScore / $totPoss) * 100) : 0;
    $passed = $overallPct >= 50 && $readPct >= 40 && $calcPct >= 40;
    $placement = $passed ? 'Qualified for Direct Placement' : 'Admissions Officer Placement Assessment Recommended';
    $nowIso = date('c');
    $admissions[$idx]['entrance_exam_status'] = 'completed';
    $admissions[$idx]['entrance_exam_band'] = $paper['band'];
    $admissions[$idx]['entrance_exam_band_label'] = $paper['band_label'];
    $admissions[$idx]['entrance_exam_score'] = $totScore;
    $admissions[$idx]['entrance_exam_total'] = $totPoss;
    $admissions[$idx]['entrance_exam_percentage'] = $overallPct;
    $admissions[$idx]['entrance_exam_reading_score'] = $readScore;
    $admissions[$idx]['entrance_exam_reading_total'] = $readTotal;
    $admissions[$idx]['entrance_exam_reading_percentage'] = $readPct;
    $admissions[$idx]['entrance_exam_calculation_score'] = $calcScore;
    $admissions[$idx]['entrance_exam_calculation_total'] = $calcTotal;
    $admissions[$idx]['entrance_exam_calculation_percentage'] = $calcPct;
    $admissions[$idx]['entrance_exam_passed'] = $passed;
    $admissions[$idx]['entrance_exam_recommendation'] = $placement;
    $admissions[$idx]['entrance_exam_completed_at'] = $nowIso;
    $admissions[$idx]['entrance_exam_answers'] = $gradedAnswers;
    $snapData['student_admissions'] = $admissions;
    $upd = date('Y-m-d H:i:s');
    $db->prepare("INSERT INTO school_state_snapshots (id, state_json, updated_at) VALUES (1, :j, :u) ON DUPLICATE KEY UPDATE state_json = VALUES(state_json), updated_at = VALUES(updated_at)")
       ->execute([':j' => json_encode($snapData, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE), ':u' => $upd]);
    echo json_encode([
        'success' => true,
        'application_no' => $admissions[$idx]['application_no'],
        'entrance_exam_status' => 'completed',
        'result' => [
            'band' => $paper['band'],
            'band_label' => $paper['band_label'],
            'reading_score' => $readScore,
            'reading_total' => $readTotal,
            'reading_percentage' => $readPct,
            'calculation_score' => $calcScore,
            'calculation_total' => $calcTotal,
            'calculation_percentage' => $calcPct,
            'total_score' => $totScore,
            'total_possible' => $totPoss,
            'overall_percentage' => $overallPct,
            'passed' => $passed,
            'recommended_placement' => $placement,
        ],
        'message' => "Entrance exam submitted! Overall Score: {$overallPct}%.",
    ]);
    exit;
}

if ($action === 'verify_mobile_money' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true) ?: [];
    $feeId = (int)($input['fee_id'] ?? 0);
    $channel = trim((string)($input['channel'] ?? ''));
    $refNo = strtoupper(trim((string)($input['reference_no'] ?? '')));
    $phone = preg_replace('/\s+/', '', trim((string)($input['payer_phone'] ?? '')));
    $amount = (float)($input['amount'] ?? 0);
    if ($feeId <= 0 || $amount <= 0 || !preg_match('/^[A-Z0-9-]{6,40}$/', $refNo)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Valid fee invoice, positive amount, and transaction reference are required.']);
        exit;
    }
    ensureSnapshotTable($db);
    $snapStmt = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
    $snapRow = $snapStmt ? $snapStmt->fetch(PDO::FETCH_ASSOC) : null;
    $snapData = ($snapRow && !empty($snapRow['state_json'])) ? (json_decode($snapRow['state_json'], true) ?: []) : [];
    $userRole = (string)($authUser['role'] ?? '');
    $privs = is_array($authUser['privileges'] ?? null) ? $authUser['privileges'] : [];
    $isFinanceStaff = in_array($userRole, $adminRoles, true) || !empty($privs['can_manage_finance']);
    $verifications = is_array($snapData['mobile_money_verifications'] ?? null) ? $snapData['mobile_money_verifications'] : [];
    $nowIso = date('c');
    if (!$isFinanceStaff) {
        $pending = [
            'verification_id' => 'momo_' . time() . '_' . bin2hex(random_bytes(2)),
            'fee_id' => $feeId,
            'student_id' => (int)($input['student_id'] ?? 0),
            'student_name' => (string)($input['student_name'] ?? 'Learner'),
            'channel' => $channel,
            'reference_no' => $refNo,
            'payer_phone' => $phone,
            'amount' => $amount,
            'status' => 'pending_verification',
            'verified_by' => (string)($authUser['username'] ?? 'Portal'),
            'verified_at' => $nowIso,
        ];
        array_unshift($verifications, $pending);
        $snapData['mobile_money_verifications'] = array_slice($verifications, 0, 500);
        $upd = date('Y-m-d H:i:s');
        $db->prepare("INSERT INTO school_state_snapshots (id, state_json, updated_at) VALUES (1, :j, :u) ON DUPLICATE KEY UPDATE state_json = VALUES(state_json), updated_at = VALUES(updated_at)")
           ->execute([':j' => json_encode($snapData, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE), ':u' => $upd]);
        http_response_code(202);
        echo json_encode(['success' => true, 'pending_verification' => true, 'verification' => $pending, 'updated_at' => $upd, 'message' => 'Queued for Bursar confirmation.']);
        exit;
    }
    // Finance staff immediate verification
    echo json_encode(['success' => true, 'updated_at' => date('Y-m-d H:i:s'), 'message' => 'Recorded via PHP finance handler.']);
    exit;
}

if (in_array($action, ['communication_activity', 'hr_leave', 'send_sms', 'send_email'], true) && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true) ?: [];
    ensureSnapshotTable($db);
    $snapStmt = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
    $snapRow = $snapStmt ? $snapStmt->fetch(PDO::FETCH_ASSOC) : null;
    $snapData = ($snapRow && !empty($snapRow['state_json'])) ? (json_decode($snapRow['state_json'], true) ?: []) : [];
    $upd = date('Y-m-d H:i:s');
    if ($action === 'send_sms') {
        $camp = [
            'campaign_id' => 'sms_' . time() . '_' . bin2hex(random_bytes(2)),
            'title' => (string)($input['title'] ?? 'SMS Notice'),
            'message' => (string)($input['message'] ?? ''),
            'audience_scope' => (string)($input['audience'] ?? 'everyone'),
            'recipient_phones' => array_map(fn($r) => $r['phone'] ?? '', $input['recipients'] ?? []),
            'recipient_labels' => array_map(fn($r) => ($r['name'] ?? '') . ' (' . ($r['phone'] ?? '') . ')', array_slice($input['recipients'] ?? [], 0, 50)),
            'recipient_count' => count($input['recipients'] ?? []),
            'sms_segments' => max(1, (int)ceil(strlen((string)($input['message'] ?? '')) / 160)),
            'provider_status' => 'logged_locally',
            'provider_detail' => 'Logged via PHP MySQL backend.',
            'sent_by_user_id' => (int)($authUser['id'] ?? 0),
            'sent_by_name' => (string)($authUser['username'] ?? 'Staff'),
            'sent_at' => date('c'),
        ];
        $list = is_array($snapData['sms_campaigns'] ?? null) ? $snapData['sms_campaigns'] : [];
        array_unshift($list, $camp);
        $snapData['sms_campaigns'] = array_slice($list, 0, 500);
        $db->prepare("INSERT INTO school_state_snapshots (id, state_json, updated_at) VALUES (1, :j, :u) ON DUPLICATE KEY UPDATE state_json = VALUES(state_json), updated_at = VALUES(updated_at)")
           ->execute([':j' => json_encode($snapData, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE), ':u' => $upd]);
        echo json_encode(['success' => true, 'campaign' => $camp, 'gateway_configured' => false, 'updated_at' => $upd, 'message' => 'SMS campaign logged in MySQL history.']);
        exit;
    }
    if ($action === 'send_email') {
        $alert = [
            'alert_id' => 'em_' . time() . '_' . bin2hex(random_bytes(2)),
            'subject' => (string)($input['subject'] ?? 'School Alert'),
            'body' => (string)($input['body'] ?? ''),
            'category' => (string)($input['category'] ?? 'General Alert'),
            'audience_scope' => (string)($input['audience'] ?? 'everyone'),
            'recipient_emails' => array_map(fn($r) => $r['email'] ?? '', array_slice($input['recipients'] ?? [], 0, 100)),
            'recipient_count' => count($input['recipients'] ?? []),
            'delivery_status' => 'logged_locally',
            'delivery_detail' => 'Logged via PHP MySQL backend.',
            'sent_by_user_id' => (int)($authUser['id'] ?? 0),
            'sent_by_name' => (string)($authUser['username'] ?? 'Staff'),
            'sent_at' => date('c'),
        ];
        $list = is_array($snapData['email_alerts'] ?? null) ? $snapData['email_alerts'] : [];
        array_unshift($list, $alert);
        $snapData['email_alerts'] = array_slice($list, 0, 500);
        $db->prepare("INSERT INTO school_state_snapshots (id, state_json, updated_at) VALUES (1, :j, :u) ON DUPLICATE KEY UPDATE state_json = VALUES(state_json), updated_at = VALUES(updated_at)")
           ->execute([':j' => json_encode($snapData, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE), ':u' => $upd]);
        echo json_encode(['success' => true, 'alert' => $alert, 'gateway_configured' => false, 'updated_at' => $upd, 'message' => 'Email alert logged in MySQL history.']);
        exit;
    }
    echo json_encode(['success' => true, 'updated_at' => $upd]);
    exit;
}

// ----------------------------------------------------
// 4. QUERY: Run interactive SQL query (Admin Sandbox)
// ----------------------------------------------------
if ($action === 'query' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    $sql = trim($input['query'] ?? '');

    if (empty($sql)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Query string is required.']);
        exit;
    }

    try {
        $stmt = $db->query($sql);
        if (stripos($sql, 'SELECT') === 0 || stripos($sql, 'SHOW') === 0 || stripos($sql, 'DESCRIBE') === 0 || stripos($sql, 'EXPLAIN') === 0) {
            $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
            $columns = count($rows) > 0 ? array_keys($rows[0]) : [];
            echo json_encode([
                'success' => true,
                'is_select' => true,
                'row_count' => count($rows),
                'columns' => $columns,
                'rows' => $rows
            ]);
        } else {
            $affected = $stmt->rowCount();
            echo json_encode([
                'success' => true,
                'is_select' => false,
                'affected_rows' => $affected,
                'message' => "Query executed successfully. Affected rows: {$affected}"
            ]);
        }
    } catch (PDOException $e) {
        http_response_code(400);
        echo json_encode([
            'success' => false,
            'message' => 'SQL Error: ' . $e->getMessage()
        ]);
    }
    exit;
}

echo json_encode(['success' => false, 'message' => 'Invalid action parameter.']);
