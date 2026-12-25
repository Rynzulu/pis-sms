<?php
/**
 * Teachers & Subject Assignment API
 */
require_once __DIR__ . '/../config/AuthHelper.php';
require_once __DIR__ . '/../config/Database.php';

sendApiHeaders('GET, POST, PUT, DELETE, OPTIONS');
$authUser = requireAuthenticatedUser();

$database = new Database();
$db = $database->connect();
$method = $_SERVER['REQUEST_METHOD'];

$adminRoles = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher'];

if ($method === 'GET') {
    $action = $_GET['action'] ?? 'all';
    $scope = resolvePhpCampusScope($db, $authUser, $_GET['campus_id'] ?? null);
    $params = [];

    if ($action === 'assignments') {
        $campusSql = buildPhpCampusFilterSql('c', $scope, $params);
        $stmt = $db->prepare("SELECT sa.*, t.first_name, t.last_name, c.class_name, c.section 
                              FROM subject_assignments sa
                              JOIN teachers t ON sa.teacher_id = t.teacher_id
                              JOIN classes c ON sa.class_id = c.class_id
                              WHERE 1=1{$campusSql}
                              ORDER BY c.class_name, sa.subject_name");
        $stmt->execute($params);
        echo json_encode(['success' => true, 'data' => $stmt->fetchAll()]);
        exit;
    }

    $campusSql = buildPhpCampusFilterSql('t', $scope, $params);
    $stmt = $db->prepare("SELECT t.*, u.username, u.email 
                          FROM teachers t 
                          JOIN users u ON t.user_id = u.id 
                          WHERE 1=1{$campusSql}
                          ORDER BY t.teacher_id ASC");
    $stmt->execute($params);
    echo json_encode(['success' => true, 'data' => $stmt->fetchAll()]);
    exit;
}

if ($method === 'POST') {
    $postUser = requireRoles($adminRoles);
    $action = $_GET['action'] ?? 'create';
    $input = json_decode(file_get_contents('php://input'), true) ?: [];
    $postScope = resolvePhpCampusScope($db, $postUser, $input['campus_id'] ?? ($_GET['campus_id'] ?? null));

    if ($action === 'assign') {
        $teacher_id = (int)($input['teacher_id'] ?? 0);
        $class_id = (int)($input['class_id'] ?? 0);
        $subject_name = trim($input['subject_name'] ?? '');

        if ($teacher_id <= 0 || $class_id <= 0 || $subject_name === '') {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Teacher ID, class ID, and subject name are required.']);
            exit;
        }

        $tStmt = $db->prepare("SELECT teacher_id, campus_id FROM teachers WHERE teacher_id = :tid LIMIT 1");
        $tStmt->execute([':tid' => $teacher_id]);
        $tRow = $tStmt->fetch();
        $cStmt = $db->prepare("SELECT class_id, campus_id FROM classes WHERE class_id = :cid LIMIT 1");
        $cStmt->execute([':cid' => $class_id]);
        $cRow = $cStmt->fetch();

        if (!$tRow || !$cRow) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Teacher or class not found.']);
            exit;
        }
        if (!isRecordInPhpCampusScope($tRow['campus_id'] ?? null, $postScope) || !isRecordInPhpCampusScope($cRow['campus_id'] ?? null, $postScope)) {
            http_response_code(403);
            echo json_encode(['success' => false, 'message' => 'Forbidden: Teacher or class belongs to another school.']);
            exit;
        }

        $assignCampus = trim((string)($cRow['campus_id'] ?? '')) !== ''
            ? (string)$cRow['campus_id']
            : getWriteCampusIdPhp($postScope, $input['campus_id'] ?? null);

        $stmt = $db->prepare("INSERT INTO subject_assignments (campus_id, teacher_id, class_id, subject_name) 
                             VALUES (:scid, :tid, :cid, :sub) 
                             ON DUPLICATE KEY UPDATE subject_name = :sub_upd, campus_id = :scid_upd");
        $stmt->execute([
            ':scid' => $assignCampus,
            ':tid' => $teacher_id,
            ':cid' => $class_id,
            ':sub' => $subject_name,
            ':sub_upd' => $subject_name,
            ':scid_upd' => $assignCampus,
        ]);
        echo json_encode(['success' => true, 'message' => 'Subject assigned successfully.']);
        exit;
    }

    // Create Teacher
    $writeCampus = getWriteCampusIdPhp($postScope, $input['campus_id'] ?? null);
    $username = trim($input['username'] ?? '');
    $email = trim($input['email'] ?? '');
    $rawPassword = trim((string)($input['password'] ?? ''));
    $password = $rawPassword !== '' ? $rawPassword : resolvePhpSchoolDefaultPassword($db, $writeCampus);
    $first_name = trim($input['first_name'] ?? '');
    $last_name = trim($input['last_name'] ?? '');
    $phone = trim($input['phone'] ?? '');
    $subject = trim($input['subject'] ?? 'General');

    if (empty($first_name) || empty($last_name) || empty($username) || empty($email)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'First name, last name, username, and email are required.']);
        exit;
    }

    try {
        $db->beginTransaction();

        $pHash = password_hash($password, PASSWORD_BCRYPT);
        $uStmt = $db->prepare("INSERT INTO users (username, password_hash, role, email, campus_id) VALUES (:u, :p, 'teacher', :e, :cid)");
        $uStmt->execute([':u' => $username, ':p' => $pHash, ':e' => $email, ':cid' => $writeCampus]);
        $user_id = $db->lastInsertId();

        $tStmt = $db->prepare("INSERT INTO teachers (user_id, campus_id, first_name, last_name, phone, subject) VALUES (:uid, :cid, :fn, :ln, :ph, :sub)");
        $tStmt->execute([
            ':uid' => $user_id,
            ':cid' => $writeCampus,
            ':fn'  => $first_name,
            ':ln'  => $last_name,
            ':ph'  => $phone,
            ':sub' => $subject
        ]);

        $db->commit();
        echo json_encode(['success' => true, 'message' => 'Teacher profile created.', 'campus_id' => $writeCampus]);
    } catch (Exception $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Failed to create teacher profile: ' . $e->getMessage()]);
    }
    exit;
}

