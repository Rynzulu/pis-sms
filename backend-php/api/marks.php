<?php
/**
 * Marks / Gradebook API (Aligned to Zambian ECZ 9-Point Grading Scale)
 */
require_once __DIR__ . '/../config/AuthHelper.php';
require_once __DIR__ . '/../config/Database.php';

sendApiHeaders('GET, POST, OPTIONS');
$authUser = requireAuthenticatedUser();

$database = new Database();
$db = $database->connect();
$method = $_SERVER['REQUEST_METHOD'];

function calculateGrade(float $score): string {
    if ($score >= 75.0) return '1';
    if ($score >= 70.0) return '2';
    if ($score >= 65.0) return '3';
    if ($score >= 60.0) return '4';
    if ($score >= 55.0) return '5';
    if ($score >= 50.0) return '6';
    if ($score >= 45.0) return '7';
    if ($score >= 40.0) return '8';
    return '9';
}

function normalizeMarkTermKey(string $term): string {
    return strtoupper(trim((string)preg_replace('/\s+/', ' ', $term)));
}

function getResultLockSnapshot(PDO $db, ?string $campusId = null): ?array {
    return getScopedResultLockPhp($db, $campusId);
}

function isResultsLockedForLearners(PDO $db, ?string $term = null, ?string $campusId = null): bool {
    $rl = getResultLockSnapshot($db, $campusId);
    if (!$rl) {
        return true;
    }
    $fallback = array_key_exists('locked_for_learners', $rl) ? (bool)$rl['locked_for_learners'] : true;
    if ($term === null || trim($term) === '' || empty($rl['term_locks']) || !is_array($rl['term_locks'])) {
        return $fallback;
    }
    $key = normalizeMarkTermKey($term);
    if (isset($rl['term_locks'][$key]) && is_array($rl['term_locks'][$key]) && array_key_exists('locked_for_learners', $rl['term_locks'][$key])) {
        return (bool)$rl['term_locks'][$key]['locked_for_learners'];
    }
    foreach ($rl['term_locks'] as $k => $v) {
        if (normalizeMarkTermKey((string)$k) === $key && is_array($v) && array_key_exists('locked_for_learners', $v)) {
            return (bool)$v['locked_for_learners'];
        }
    }
    return $fallback;
}

if ($method === 'GET') {
    $role = $authUser['role'] ?? '';
    $staffRoles = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher'];
    $student_id = $_GET['student_id'] ?? null;
    $class_id = $_GET['class_id'] ?? null;
    $term = $_GET['term'] ?? null;
    $subject = $_GET['subject'] ?? null;
    $isLearnerRole = in_array($role, ['student', 'parent'], true);
    $learnerCampusId = null;

    if (!$isLearnerRole && !in_array($role, $staffRoles, true)) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Forbidden.']);
        exit;
    }

    // Students and parents may only inspect their own / their children's marks
    if ($role === 'student') {
        $sLookup = $db->prepare("SELECT student_id, campus_id FROM students WHERE user_id = :uid LIMIT 1");
        $sLookup->execute([':uid' => (int)$authUser['id']]);
        $sRow = $sLookup->fetch();
        $student_id = $sRow ? $sRow['student_id'] : -1;
        $learnerCampusId = $sRow ? ($sRow['campus_id'] ?? ($authUser['campus_id'] ?? null)) : ($authUser['campus_id'] ?? null);
        $class_id = null;
    } elseif ($role === 'parent') {
        $pLookup = $db->prepare("SELECT student_id, campus_id FROM students WHERE parent_id = :pid");
        $pLookup->execute([':pid' => (int)$authUser['id']]);
        $children = $pLookup->fetchAll();
        $childIds = array_map(fn($r) => (int)$r['student_id'], $children);
        if ($student_id && !in_array((int)$student_id, $childIds, true)) {
            http_response_code(403);
            echo json_encode(['success' => false, 'message' => 'Forbidden: Student is not linked to your parent account.']);
            exit;
        }
        if (!$student_id) {
            $student_id = $childIds[0] ?? -1;
        }
        foreach ($children as $ch) {
            if ((int)$ch['student_id'] === (int)$student_id) {
                $learnerCampusId = $ch['campus_id'] ?? ($authUser['campus_id'] ?? null);
                break;
            }
        }
        $class_id = null;
    }

    if ($isLearnerRole && $term && isResultsLockedForLearners($db, (string)$term, $learnerCampusId)) {
        echo json_encode([
            'success' => true,
            'locked' => true,
            'data' => [],
            'summary' => [
                'total_subjects' => 0,
                'average_score' => 0,
                'overall_grade' => 'Pending'
            ],
            'message' => 'Results for ' . $term . ' are pending authorization and release by Headteacher or Administrator.'
        ]);
        exit;
    }

    $scope = !$isLearnerRole
        ? resolvePhpCampusScope($db, $authUser, $_GET['campus_id'] ?? null)
        : null;

    if ($student_id !== null) {
        if ($scope !== null && (int)$student_id > 0) {
            $stuChk = $db->prepare("SELECT campus_id FROM students WHERE student_id = :sid LIMIT 1");
            $stuChk->execute([':sid' => (int)$student_id]);
            $stuRow = $stuChk->fetch();
            if ($stuRow && !isRecordInPhpCampusScope($stuRow['campus_id'] ?? null, $scope)) {
                http_response_code(403);
                echo json_encode(['success' => false, 'message' => 'Forbidden: Student belongs to another school.']);
                exit;
            }
        }

        $sql = "SELECT m.*, s.first_name, s.last_name, s.campus_id AS student_campus_id, c.class_name, c.section 
                FROM marks m
                JOIN students s ON m.student_id = s.student_id
                LEFT JOIN classes c ON s.class_id = c.class_id
                WHERE m.student_id = :sid";
        $params = [':sid' => (int)$student_id];
        if ($term) {
            $sql .= " AND m.term = :term";
            $params[':term'] = $term;
        }
        $sql .= " ORDER BY m.term, m.subject";
        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        if ($isLearnerRole) {
            $rows = array_values(array_filter(
                $rows,
                fn($r) => !isResultsLockedForLearners($db, isset($r['term']) ? (string)$r['term'] : null, $r['student_campus_id'] ?? $learnerCampusId)
            ));
        }

        $totalScore = 0;
        $count = count($rows);
        foreach ($rows as $r) { $totalScore += (float)$r['score']; }
        $avg = $count > 0 ? round($totalScore / $count, 2) : 0;

        echo json_encode([
            'success' => true,
            'data' => $rows,
            'summary' => [
                'total_subjects' => $count,
                'average_score' => $avg,
                'overall_grade' => $count > 0 ? calculateGrade($avg) : 'Pending'
            ]
        ]);
        exit;
    }

    if ($class_id && $subject) {
        if ($scope !== null) {
            $cChk = $db->prepare("SELECT campus_id FROM classes WHERE class_id = :cid LIMIT 1");
            $cChk->execute([':cid' => (int)$class_id]);
            $cRow = $cChk->fetch();
            if ($cRow && !isRecordInPhpCampusScope($cRow['campus_id'] ?? null, $scope)) {
                http_response_code(403);
                echo json_encode(['success' => false, 'message' => 'Forbidden: Class belongs to another school.']);
                exit;
            }
        }

        $stmt = $db->prepare("SELECT s.student_id, s.first_name, s.last_name, s.admission_no,
                                     m.mark_id, m.score, m.grade, m.teacher_comment, m.term
                              FROM students s
                              LEFT JOIN marks m ON s.student_id = m.student_id AND m.subject = :sub AND m.term = :term
                              WHERE s.class_id = :cid
                              ORDER BY s.first_name, s.last_name");
        $stmt->execute([':sub' => $subject, ':term' => $term ?? 'TERM 2 2026', ':cid' => (int)$class_id]);
        echo json_encode(['success' => true, 'data' => $stmt->fetchAll()]);
        exit;
    }

    $params = [];
    $campusSql = $scope !== null ? buildPhpCampusFilterSql('s', $scope, $params) : '';
    $stmt = $db->prepare("SELECT m.*, s.first_name, s.last_name
                          FROM marks m
                          JOIN students s ON m.student_id = s.student_id
                          WHERE 1=1{$campusSql}
                          ORDER BY m.mark_id DESC LIMIT 100");
    $stmt->execute($params);
    echo json_encode(['success' => true, 'data' => $stmt->fetchAll()]);
    exit;
}

if ($method === 'POST') {
    $postUser = requireRoles(['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher']);

    $input = json_decode(file_get_contents('php://input'), true) ?: [];
    $postScope = resolvePhpCampusScope($db, $postUser, $input['campus_id'] ?? ($_GET['campus_id'] ?? null));
    $records = $input['records'] ?? [];
    $term = $input['term'] ?? 'TERM 2 2026';
    $subject = trim($input['subject'] ?? '');

    if (empty($records) || empty($subject) || !is_array($records)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Records and subject are required.']);
        exit;
    }

    $studentIds = array_values(array_unique(array_filter(array_map(fn($r) => (int)($r['student_id'] ?? 0), $records), fn($id) => $id > 0)));
    $studentCampuses = [];
    if (!empty($studentIds)) {
        $placeholders = implode(',', array_fill(0, count($studentIds), '?'));
        $sChk = $db->prepare("SELECT student_id, campus_id FROM students WHERE student_id IN ({$placeholders})");
        $sChk->execute($studentIds);
        foreach ($sChk->fetchAll() as $sr) {
            $studentCampuses[(int)$sr['student_id']] = (string)($sr['campus_id'] ?? '');
        }
        foreach ($studentIds as $sid) {
            if (!array_key_exists($sid, $studentCampuses)) {
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => "Student #{$sid} not found."]);
                exit;
            }
            if (!isRecordInPhpCampusScope($studentCampuses[$sid], $postScope)) {
                http_response_code(403);
                echo json_encode(['success' => false, 'message' => 'Forbidden: Cannot enter marks for students from another school.']);
                exit;
            }
        }
    }

    if ($postUser['role'] === 'teacher') {
        $tCheck = $db->prepare("SELECT t.teacher_id FROM teachers t WHERE t.user_id = :uid LIMIT 1");
        $tCheck->execute([':uid' => (int)$postUser['id']]);
        $tRow = $tCheck->fetch();
        if ($tRow) {
            $asCheck = $db->prepare("SELECT COUNT(*) as cnt FROM subject_assignments WHERE teacher_id = :tid AND UPPER(subject_name) = UPPER(:sub)");
            $asCheck->execute([':tid' => (int)$tRow['teacher_id'], ':sub' => $subject]);
            $asRow = $asCheck->fetch();
            if ((int)($asRow['cnt'] ?? 0) === 0) {
                http_response_code(403);
                echo json_encode([
                    'success' => false,
                    'message' => 'Access Restricted: You are only permitted to enter marks for subjects and classes assigned to you.'
                ]);
                exit;
            }
        }
    }

    $defaultWriteCampus = getWriteCampusIdPhp($postScope, $input['campus_id'] ?? null);
    $stmt = $db->prepare("INSERT INTO marks (campus_id, student_id, subject, score, term, grade, teacher_comment)
                          VALUES (:scid, :sid, :sub, :score, :term, :gr, :com)
                          ON DUPLICATE KEY UPDATE score = :score_upd, grade = :gr_upd, teacher_comment = :com_upd, campus_id = :scid_upd");

    $db->beginTransaction();
    try {
        foreach ($records as $r) {
            $sid = (int)($r['student_id'] ?? 0);
            if ($sid <= 0) continue;
            $rowCid = ($studentCampuses[$sid] ?? '') !== '' ? $studentCampuses[$sid] : $defaultWriteCampus;
            $score = max(0, min(100, (float)$r['score']));
            $grade = calculateGrade($score);
            $comment = $r['teacher_comment'] ?? null;
            $stmt->execute([
                ':scid'      => $rowCid,
                ':sid'       => $sid,
                ':sub'       => $subject,
                ':score'     => $score,
                ':term'      => $term,
                ':gr'        => $grade,
                ':com'       => $comment,
                ':score_upd' => $score,
                ':gr_upd'    => $grade,
                ':com_upd'   => $comment,
                ':scid_upd'  => $rowCid,
            ]);
        }
        $db->commit();
        echo json_encode(['success' => true, 'message' => 'Grades saved successfully.']);
    } catch (Exception $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Failed to save marks.']);
    }
    exit;
}

