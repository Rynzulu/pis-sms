<?php
/**
 * Exams & Grading Scale API
 * Endpoints:
 *   GET  /api/exams.php (list exams or marks or analytics)
 *   POST /api/exams.php (create exam or save marks)
 */

require_once __DIR__ . '/../config/AuthHelper.php';
require_once __DIR__ . '/../config/Database.php';

sendApiHeaders('GET, POST, DELETE, OPTIONS');
$authUser = requireAuthenticatedUser();

$database = new Database();
$db = $database->connect();
$method = $_SERVER['REQUEST_METHOD'];

$staffRoles = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher'];

function convertScoreTo9Point($score) {
    if ($score >= 75.0) return ['grade' => '1', 'points' => 1, 'standard' => 'DISTINCTION'];
    if ($score >= 70.0) return ['grade' => '2', 'points' => 2, 'standard' => 'DISTINCTION'];
    if ($score >= 65.0) return ['grade' => '3', 'points' => 3, 'standard' => 'MERIT'];
    if ($score >= 60.0) return ['grade' => '4', 'points' => 4, 'standard' => 'MERIT'];
    if ($score >= 55.0) return ['grade' => '5', 'points' => 5, 'standard' => 'CREDIT'];
    if ($score >= 50.0) return ['grade' => '6', 'points' => 6, 'standard' => 'CREDIT'];
    if ($score >= 45.0) return ['grade' => '7', 'points' => 7, 'standard' => 'SATISFACTORY'];
    if ($score >= 40.0) return ['grade' => '8', 'points' => 8, 'standard' => 'SATISFACTORY'];
    return ['grade' => '9', 'points' => 9, 'standard' => 'UNSATISFACTORY'];
}

function normalizeExamTermKey(string $term): string {
    return strtoupper(trim((string)preg_replace('/\s+/', ' ', $term)));
}

function isExamResultsLockedForLearners(PDO $db, ?string $term = null, ?string $campusId = null): bool {
    $rl = getScopedResultLockPhp($db, $campusId);
    if (!$rl) {
        return true;
    }
    $fallback = array_key_exists('locked_for_learners', $rl) ? (bool)$rl['locked_for_learners'] : true;
    if ($term === null || trim($term) === '' || empty($rl['term_locks']) || !is_array($rl['term_locks'])) {
        return $fallback;
    }
    $key = normalizeExamTermKey($term);
    if (isset($rl['term_locks'][$key]) && is_array($rl['term_locks'][$key]) && array_key_exists('locked_for_learners', $rl['term_locks'][$key])) {
        return (bool)$rl['term_locks'][$key]['locked_for_learners'];
    }
    foreach ($rl['term_locks'] as $k => $v) {
        if (normalizeExamTermKey((string)$k) === $key && is_array($v) && array_key_exists('locked_for_learners', $v)) {
            return (bool)$v['locked_for_learners'];
        }
    }
    return $fallback;
}

if ($method === 'GET') {
    $role = $authUser['role'] ?? '';
    $action = $_GET['action'] ?? 'list';
    $exam_id = $_GET['exam_id'] ?? null;
    $class_id = $_GET['class_id'] ?? null;
    $isLearnerRole = in_array($role, ['student', 'parent'], true);
    $scope = !$isLearnerRole
        ? resolvePhpCampusScope($db, $authUser, $_GET['campus_id'] ?? null)
        : null;

    if ($action === 'marks' && $exam_id) {
        $exStmt = $db->prepare("SELECT term, campus_id FROM exams WHERE exam_id = :eid LIMIT 1");
        $exStmt->execute([':eid' => (int)$exam_id]);
        $exRow = $exStmt->fetch(PDO::FETCH_ASSOC);
        if (!$exRow) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Exam not found.']);
            exit;
        }
        if ($scope !== null && !isRecordInPhpCampusScope($exRow['campus_id'] ?? null, $scope)) {
            http_response_code(403);
            echo json_encode(['success' => false, 'message' => 'Forbidden: Exam belongs to another school.']);
            exit;
        }
        if ($isLearnerRole) {
            $examTerm = !empty($exRow['term']) ? (string)$exRow['term'] : null;
            $examCampus = !empty($exRow['campus_id']) ? (string)$exRow['campus_id'] : ($authUser['campus_id'] ?? null);
            if (isExamResultsLockedForLearners($db, $examTerm, $examCampus)) {
                echo json_encode([
                    'success' => true,
                    'locked' => true,
                    'data' => [],
                    'message' => 'Examination results are pending authorization and release by Headteacher or Administrator.'
                ]);
                exit;
            }
        }

        $sql = "SELECT em.*, s.first_name, s.last_name, s.admission_no 
                FROM exam_marks em 
                JOIN students s ON em.student_id = s.student_id 
                WHERE em.exam_id = :eid";
        $params = [':eid' => (int)$exam_id];

        if ($role === 'student') {
            $sql .= " AND s.user_id = :auth_uid";
            $params[':auth_uid'] = (int)$authUser['id'];
        } elseif ($role === 'parent') {
            $sql .= " AND s.parent_id = :auth_pid";
            $params[':auth_pid'] = (int)$authUser['id'];
        } elseif (!in_array($role, $staffRoles, true)) {
            http_response_code(403);
            echo json_encode(['success' => false, 'message' => 'Forbidden.']);
            exit;
        }

        $sql .= " ORDER BY s.first_name, s.last_name";
        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        echo json_encode(['success' => true, 'data' => $stmt->fetchAll()]);
        exit;
    }

    if ($action === 'analytics' && $exam_id) {
        $anUser = requireRoles($staffRoles);
        $anScope = resolvePhpCampusScope($db, $anUser, $_GET['campus_id'] ?? null);
        $exStmt = $db->prepare("SELECT campus_id FROM exams WHERE exam_id = :eid LIMIT 1");
        $exStmt->execute([':eid' => (int)$exam_id]);
        $exRow = $exStmt->fetch();
        if (!$exRow) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Exam not found.']);
            exit;
        }
        if (!isRecordInPhpCampusScope($exRow['campus_id'] ?? null, $anScope)) {
            http_response_code(403);
            echo json_encode(['success' => false, 'message' => 'Forbidden: Exam belongs to another school.']);
            exit;
        }

        $stmt = $db->prepare("SELECT marks_obtained, grade FROM exam_marks WHERE exam_id = :eid");
        $stmt->execute([':eid' => (int)$exam_id]);
        $rows = $stmt->fetchAll();

        $scores = array_map(fn($r) => (float)$r['marks_obtained'], $rows);
        $count = count($scores);
        $avg = $count > 0 ? round(array_sum($scores) / $count, 1) : 0;
        $max = $count > 0 ? max($scores) : 0;
        $min = $count > 0 ? min($scores) : 0;
        $passed = count(array_filter($scores, fn($s) => $s >= 40));

        echo json_encode([
            'success' => true,
            'analytics' => [
                'total_students' => $count,
                'average' => $avg,
                'highest' => $max,
                'lowest' => $min,
                'passed' => $passed,
                'failed' => $count - $passed,
                'pass_ratio' => $count > 0 ? round(($passed / $count) * 100) . '%' : '0%'
            ]
        ]);
        exit;
    }

    // List exams scoped to active campus (or learner's own campus/class)
    $sql = "SELECT e.*, c.class_name, c.section 
            FROM exams e 
            JOIN classes c ON e.class_id = c.class_id 
            WHERE 1=1";
    $params = [];
    if ($role === 'student') {
        $sLookup = $db->prepare("SELECT class_id, campus_id FROM students WHERE user_id = :uid LIMIT 1");
        $sLookup->execute([':uid' => (int)$authUser['id']]);
        $sRow = $sLookup->fetch();
        if (!$sRow) {
            echo json_encode(['success' => true, 'data' => []]);
            exit;
        }
        $sql .= " AND e.class_id = :own_cid";
        $params[':own_cid'] = (int)$sRow['class_id'];
        if (!empty($sRow['campus_id'])) {
            $sql .= " AND e.campus_id = :own_scid";
            $params[':own_scid'] = (string)$sRow['campus_id'];
        }
    } elseif ($role === 'parent') {
        $pLookup = $db->prepare("SELECT DISTINCT class_id, campus_id FROM students WHERE parent_id = :pid AND class_id IS NOT NULL");
        $pLookup->execute([':pid' => (int)$authUser['id']]);
        $pRows = $pLookup->fetchAll();
        if (empty($pRows)) {
            echo json_encode(['success' => true, 'data' => []]);
            exit;
        }
        $cids = array_values(array_unique(array_map(fn($r) => (int)$r['class_id'], $pRows)));
        $inPh = [];
        foreach ($cids as $idx => $cidVal) {
            $k = ":pcid_{$idx}";
            $inPh[] = $k;
            $params[$k] = $cidVal;
        }
        $sql .= " AND e.class_id IN (" . implode(',', $inPh) . ")";
    } else {
        if (!in_array($role, $staffRoles, true)) {
            http_response_code(403);
            echo json_encode(['success' => false, 'message' => 'Forbidden.']);
            exit;
        }
        $sql .= buildPhpCampusFilterSql('e', $scope, $params);
        if ($class_id) {
            $sql .= " AND e.class_id = :cid";
            $params[':cid'] = (int)$class_id;
        }
    }
    $sql .= " ORDER BY e.exam_date DESC, e.exam_id DESC";
    $stmt = $db->prepare($sql);
    $stmt->execute($params);
    echo json_encode(['success' => true, 'data' => $stmt->fetchAll()]);
    exit;
}

if ($method === 'POST') {
    $postUser = requireRoles($staffRoles);
    $action = $_GET['action'] ?? 'create';
    $input = json_decode(file_get_contents('php://input'), true) ?: [];
    $postScope = resolvePhpCampusScope($db, $postUser, $input['campus_id'] ?? ($_GET['campus_id'] ?? null));

    if ($action === 'save_marks') {
        $exam_id = (int)($input['exam_id'] ?? 0);
        $marks = $input['marks'] ?? [];

        if ($exam_id <= 0 || empty($marks) || !is_array($marks)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Exam ID and marks array are required.']);
            exit;
        }

        $exStmt = $db->prepare("SELECT exam_id, campus_id FROM exams WHERE exam_id = :eid LIMIT 1");
        $exStmt->execute([':eid' => $exam_id]);
        $exRow = $exStmt->fetch();
        if (!$exRow) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Exam not found.']);
            exit;
        }
        if (!isRecordInPhpCampusScope($exRow['campus_id'] ?? null, $postScope)) {
            http_response_code(403);
            echo json_encode(['success' => false, 'message' => 'Forbidden: Exam belongs to another school.']);
            exit;
        }

        $studentIds = array_values(array_unique(array_filter(array_map(fn($m) => (int)($m['student_id'] ?? 0), $marks), fn($id) => $id > 0)));
        if (!empty($studentIds)) {
            $placeholders = implode(',', array_fill(0, count($studentIds), '?'));
            $sChk = $db->prepare("SELECT student_id, campus_id FROM students WHERE student_id IN ({$placeholders})");
            $sChk->execute($studentIds);
            $stuMap = [];
            foreach ($sChk->fetchAll() as $sr) {
                $stuMap[(int)$sr['student_id']] = (string)($sr['campus_id'] ?? '');
            }
            $exScope = !empty($exRow['campus_id'])
                ? ['effective_campus_id' => (string)$exRow['campus_id'], 'allow_unassigned' => $postScope['allow_unassigned']]
                : $postScope;
            foreach ($studentIds as $sid) {
                if (!array_key_exists($sid, $stuMap) || !isRecordInPhpCampusScope($stuMap[$sid], $exScope)) {
                    http_response_code(403);
                    echo json_encode(['success' => false, 'message' => 'Forbidden: One or more students do not belong to this exam\'s school.']);
                    exit;
                }
            }
        }

        $examCampus = trim((string)($exRow['campus_id'] ?? '')) !== ''
            ? (string)$exRow['campus_id']
            : getWriteCampusIdPhp($postScope, $input['campus_id'] ?? null);

        $stmt = $db->prepare("INSERT INTO exam_marks (campus_id, exam_id, student_id, marks_obtained, grade, points, standard, remarks) 
                              VALUES (:scid, :eid, :sid, :marks, :gr, :pts, :std, :rem) 
                              ON DUPLICATE KEY UPDATE marks_obtained = :marks_upd, grade = :gr_upd, points = :pts_upd, standard = :std_upd, remarks = :rem_upd, campus_id = :scid_upd");

        $db->beginTransaction();
        try {
            foreach ($marks as $m) {
                $score = max(0.0, min(100.0, (float)$m['marks_obtained']));
                $converted = convertScoreTo9Point($score);
                $remarks = $m['remarks'] ?? null;
                $stmt->execute([
                    ':scid'      => $examCampus,
                    ':eid'       => $exam_id,
                    ':sid'       => (int)$m['student_id'],
                    ':marks'     => $score,
                    ':gr'        => $converted['grade'],
                    ':pts'       => $converted['points'],
                    ':std'       => $converted['standard'],
                    ':rem'       => $remarks,
                    ':marks_upd' => $score,
                    ':gr_upd'    => $converted['grade'],
                    ':pts_upd'   => $converted['points'],
                    ':std_upd'   => $converted['standard'],
                    ':rem_upd'   => $remarks,
                    ':scid_upd'  => $examCampus,
                ]);
            }
            $db->commit();
            echo json_encode(['success' => true, 'message' => 'Exam marks recorded successfully.']);
        } catch (Exception $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
        exit;
    }

    // Create exam
    $classId = (int)($input['class_id'] ?? 0);
    $cStmt = $db->prepare("SELECT class_id, campus_id FROM classes WHERE class_id = :cid LIMIT 1");
    $cStmt->execute([':cid' => $classId]);
    $cRow = $cStmt->fetch();
    if (!$cRow) {
        http_response_code(404);
        echo json_encode(['success' => false, 'message' => 'Selected class not found.']);
        exit;
    }
    if (!isRecordInPhpCampusScope($cRow['campus_id'] ?? null, $postScope)) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Forbidden: Class belongs to another school.']);
        exit;
    }

    $writeCampus = trim((string)($cRow['campus_id'] ?? '')) !== ''
        ? (string)$cRow['campus_id']
        : getWriteCampusIdPhp($postScope, $input['campus_id'] ?? null);

    $validTypes = ['Midterm', 'Final', 'Quiz', 'Unit Assessment', 'Mock', 'Continuous Assessment'];
    $examType = in_array($input['exam_type'] ?? '', $validTypes, true) ? $input['exam_type'] : 'Midterm';

    $stmt = $db->prepare("INSERT INTO exams (campus_id, title, exam_type, class_id, subject, total_marks, passing_marks, exam_date, start_time, end_time, term, academic_year) 
                          VALUES (:scid, :title, :type, :cid, :sub, :total, :pass, :dt, :start, :end, :term, :yr)");
    $stmt->execute([
        ':scid'  => $writeCampus,
        ':title' => $input['title'],
        ':type'  => $examType,
        ':cid'   => $classId,
        ':sub'   => $input['subject'],
        ':total' => (float)($input['total_marks'] ?? 100),
        ':pass'  => (float)($input['passing_marks'] ?? 40),
        ':dt'    => $input['exam_date'],
        ':start' => $input['start_time'] ?? '09:00:00',
        ':end'   => $input['end_time'] ?? '11:00:00',
        ':term'  => $input['term'] ?? 'TERM 2 2026',
        ':yr'    => $input['academic_year'] ?? '2026'
    ]);

    echo json_encode(['success' => true, 'exam_id' => $db->lastInsertId(), 'campus_id' => $writeCampus, 'message' => 'Exam created.']);
    exit;
}

