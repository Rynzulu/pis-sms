<?php
/**
 * Shared Authentication, RBAC & CORS Security Helper
 */

@ini_set('display_errors', '0');
@ini_set('html_errors', '0');

function isHttpsRequest(): bool {
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (strtolower($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https')
        || (strtolower($_SERVER['HTTP_X_FORWARDED_SSL'] ?? '') === 'on')
        || ((int)($_SERVER['SERVER_PORT'] ?? 0) === 443);
}

function sendApiHeaders(string $methods = 'GET, POST, OPTIONS'): void {
    if (!headers_sent()) {
        // Enable gzip compression on PHP JSON payloads when Apache mod_deflate is skipped for PHP-FPM
        $acceptEnc = strtolower((string)($_SERVER['HTTP_ACCEPT_ENCODING'] ?? ''));
        $zlibActive = filter_var((string)ini_get('zlib.output_compression'), FILTER_VALIDATE_BOOLEAN);
        if (!$zlibActive && strpos($acceptEnc, 'gzip') !== false && extension_loaded('zlib') && ob_get_level() === 0 && function_exists('ob_gzhandler')) {
            @ob_start('ob_gzhandler');
        }
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
        header('Pragma: no-cache');
        header('Vary: Accept-Encoding, Origin');
        header("Access-Control-Allow-Methods: {$methods}");
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Ryn-Token, X-Educore-Token, X-Auth-Token, X-Admin-Key');
        header('Access-Control-Allow-Credentials: true');

        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        if (!empty($origin)) {
            $parsed = parse_url($origin);
            $originHost = preg_replace('/^www\./i', '', $parsed['host'] ?? '');
            $serverHost = preg_replace('/^www\./i', '', explode(':', $_SERVER['HTTP_HOST'] ?? '')[0]);
            $allowedEnv = trim((string)(getenv('ALLOWED_ORIGIN') ?: ''));
            $isLocalPair = in_array(strtolower($originHost), ['localhost', '127.0.0.1'], true)
                && in_array(strtolower($serverHost), ['localhost', '127.0.0.1'], true);

            if (($originHost && $serverHost && strcasecmp($originHost, $serverHost) === 0)
                || $isLocalPair
                || ($allowedEnv && hash_equals($allowedEnv, $origin))) {
                header("Access-Control-Allow-Origin: {$origin}");
            }
        }
    }

    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
        http_response_code(200);
        exit;
    }
}

function startSecureSession(): void {
    if (session_status() === PHP_SESSION_NONE && !headers_sent()) {
        $isHttps = isHttpsRequest();
        @session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'secure' => $isHttps,
            'httponly' => true,
            'samesite' => $isHttps ? 'None' : 'Lax',
        ]);
        @session_start();
    }
}

function closeSessionLock(): void {
    if (session_status() === PHP_SESSION_ACTIVE) {
        @session_write_close();
    }
}

function getPhpAuthSecret(): string {
    static $cachedSecret = null;
    if ($cachedSecret !== null) {
        return $cachedSecret;
    }

    $envSecret = trim((string)(getenv('SESSION_SECRET') ?: ''));
    if (strlen($envSecret) >= 16) {
        return $cachedSecret = $envSecret;
    }

    // Store inside a .php file so Nginx/Apache executes it (empty output) rather than serving plain text
    $phpSecretFile = __DIR__ . '/.ryn_php_secret.php';
    if (is_file($phpSecretFile)) {
        $loaded = @include $phpSecretFile;
        if (is_string($loaded) && strlen(trim($loaded)) >= 32) {
            return $cachedSecret = trim($loaded);
        }
    }

    // Legacy secret file support
    $legacySecretPhp = __DIR__ . '/.educore_php_secret.php';
    if (is_file($legacySecretPhp)) {
        $loadedLegacy = @include $legacySecretPhp;
        if (is_string($loadedLegacy) && strlen(trim($loadedLegacy)) >= 32) {
            return $cachedSecret = trim($loadedLegacy);
        }
    }
    $legacySecretFile = __DIR__ . '/.educore_php_secret';
    if (is_file($legacySecretFile)) {
        $saved = trim((string)@file_get_contents($legacySecretFile));
        if (strlen($saved) >= 32) {
            return $cachedSecret = $saved;
        }
    }

    // Try system temp dir fallback if config directory is read-only
    $tmpSecretFile = rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'ryn_php_secret_' . substr(md5(__DIR__), 0, 12) . '.php';
    if (is_file($tmpSecretFile)) {
        $loadedTmp = @include $tmpSecretFile;
        if (is_string($loadedTmp) && strlen(trim($loadedTmp)) >= 32) {
            return $cachedSecret = trim($loadedTmp);
        }
    }

    try {
        $generated = bin2hex(random_bytes(32));
        $phpContent = "<?php\nreturn " . var_export($generated, true) . ";\n";
        foreach ([$phpSecretFile, $tmpSecretFile] as $target) {
            $written = @file_put_contents($target, $phpContent, LOCK_EX);
            @chmod($target, 0600);
            if ($written !== false && $written > 32) {
                $verify = @include $target;
                if (is_string($verify) && hash_equals($generated, $verify)) {
                    return $cachedSecret = $generated;
                }
            }
        }
    } catch (Exception $e) {
        // Fallback deterministic secret if both directories are read-only
    }

    return $cachedSecret = hash('sha256', __FILE__ . '|' . __DIR__ . '|' . php_uname('n'));
}

function createPhpAuthToken(array $user): string {
    $privs = [];
    if (!empty($user['privileges']) && is_string($user['privileges'])) {
        $dec = json_decode($user['privileges'], true);
        if (is_array($dec)) $privs = $dec;
    } elseif (is_array($user['privileges'] ?? null)) {
        $privs = $user['privileges'];
    }
    $canManageAll = (strtolower((string)($user['role'] ?? '')) === 'superadmin')
        || !empty($user['can_manage_all_schools'])
        || !empty($privs['can_manage_all_schools']);
    $payloadArr = [
        'uid' => (int)($user['id'] ?? 0),
        'username' => (string)($user['username'] ?? ''),
        'role' => (string)($user['role'] ?? 'student'),
        'email' => (string)($user['email'] ?? ''),
        'campus_id' => $user['campus_id'] ?? 'all',
        'can_manage_all_schools' => $canManageAll,
        'exp' => time() + (14 * 24 * 60 * 60),
    ];
    $payloadB64 = rtrim(strtr(base64_encode(json_encode($payloadArr)), '+/', '-_'), '=');
    $sig = hash_hmac('sha256', $payloadB64, getPhpAuthSecret(), true);
    $sigB64 = rtrim(strtr(base64_encode($sig), '+/', '-_'), '=');
    return $payloadB64 . '.' . $sigB64;
}

function verifyPhpAuthToken(string $token): ?array {
    $parts = explode('.', trim($token));
    if (count($parts) !== 2) return null;
    [$payloadB64, $sigB64] = $parts;
    $expectedSig = hash_hmac('sha256', $payloadB64, getPhpAuthSecret(), true);
    $expectedSigB64 = rtrim(strtr(base64_encode($expectedSig), '+/', '-_'), '=');
    if (!hash_equals($expectedSigB64, $sigB64)) {
        return null;
    }
    $padded = strtr($payloadB64, '-_', '+/');
    $mod = strlen($padded) % 4;
    if ($mod > 0) $padded .= str_repeat('=', 4 - $mod);
    $decoded = json_decode((string)base64_decode($padded), true);
    if (!is_array($decoded) || empty($decoded['uid']) || ((int)($decoded['exp'] ?? 0) < time())) {
        return null;
    }
    return [
        'id' => (int)$decoded['uid'],
        'username' => (string)($decoded['username'] ?? ''),
        'role' => (string)($decoded['role'] ?? 'student'),
        'email' => (string)($decoded['email'] ?? ''),
        'campus_id' => $decoded['campus_id'] ?? 'all',
        'can_manage_all_schools' => !empty($decoded['can_manage_all_schools']),
    ];
}

function setPhpAuthCookie(string $token, bool $remember = true): void {
    if (headers_sent()) return;
    $isHttps = isHttpsRequest();
    $maxAge = $remember ? (14 * 24 * 60 * 60) : 0;
    $cookieParts = [
        'ryn_auth=' . rawurlencode($token),
        'Path=/',
        'HttpOnly',
        $isHttps ? 'SameSite=None' : 'SameSite=Lax',
    ];
    if ($maxAge > 0) {
        $cookieParts[] = 'Max-Age=' . $maxAge;
        $cookieParts[] = 'Expires=' . gmdate('D, d M Y H:i:s T', time() + $maxAge);
    }
    if ($isHttps) {
        $cookieParts[] = 'Secure';
        $cookieParts[] = 'Partitioned';
    }
    header('Set-Cookie: ' . implode('; ', $cookieParts), false);
}

function clearPhpAuthCookie(): void {
    if (headers_sent()) return;
    $isHttps = isHttpsRequest();
    $cookieParts = [
        'ryn_auth=',
        'Path=/',
        'HttpOnly',
        $isHttps ? 'SameSite=None' : 'SameSite=Lax',
        'Max-Age=0',
        'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    ];
    if ($isHttps) {
        $cookieParts[] = 'Secure';
        $cookieParts[] = 'Partitioned';
    }
    header('Set-Cookie: ' . implode('; ', $cookieParts), false);
}

function getBearerTokenFromRequest(): ?string {
    $headers = function_exists('getallheaders') ? @getallheaders() : [];
    if (!is_array($headers)) $headers = [];

    // Custom header fallback for Nginx / FastCGI / proxies that strip Authorization
    $customToken = $headers['X-Ryn-Token']
        ?? $headers['x-ryn-token']
        ?? $headers['X-Educore-Token']
        ?? $headers['x-educore-token']
        ?? $headers['X-Auth-Token']
        ?? $headers['x-auth-token']
        ?? ($_SERVER['HTTP_X_RYN_TOKEN'] ?? ($_SERVER['HTTP_X_EDUCORE_TOKEN'] ?? ($_SERVER['HTTP_X_AUTH_TOKEN'] ?? '')));
    if (!empty($customToken)) {
        return trim((string)$customToken);
    }

    $authHeader = $headers['Authorization']
        ?? $headers['authorization']
        ?? ($_SERVER['HTTP_AUTHORIZATION'] ?? ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? ''));
    if (!empty($authHeader) && preg_match('/Bearer\s+(.+)$/i', $authHeader, $matches)) {
        return trim($matches[1]);
    }

    if (!empty($_COOKIE['ryn_auth'])) {
        return trim((string)$_COOKIE['ryn_auth']);
    }
    if (!empty($_COOKIE['educore_auth'])) {
        return trim((string)$_COOKIE['educore_auth']);
    }
    return null;
}

function getAuthenticatedUser(bool $keepSessionOpen = false): ?array {
    // Fast stateless HMAC verification avoids PHP session file locking across concurrent requests
    $bearer = getBearerTokenFromRequest();
    if ($bearer) {
        $tokenUser = verifyPhpAuthToken($bearer);
        if ($tokenUser) {
            if ($keepSessionOpen) {
                startSecureSession();
                if (session_status() === PHP_SESSION_ACTIVE) {
                    $_SESSION['user'] = $tokenUser;
                }
            }
            return $tokenUser;
        }
    }

    startSecureSession();
    if (!empty($_SESSION['user']) && is_array($_SESSION['user'])) {
        $sessUser = $_SESSION['user'];
        if (!$keepSessionOpen) {
            closeSessionLock();
        }
        return $sessUser;
    }

    $rawCookieToken = $_COOKIE['ryn_auth'] ?? ($_COOKIE['educore_auth'] ?? '');
    if (!empty($rawCookieToken)) {
        $cookieUser = verifyPhpAuthToken((string)$rawCookieToken);
        if ($cookieUser) {
            if (session_status() === PHP_SESSION_ACTIVE) {
                $_SESSION['user'] = $cookieUser;
            }
            if (!$keepSessionOpen) {
                closeSessionLock();
            }
            return $cookieUser;
        }
    }

    if (!$keepSessionOpen) {
        closeSessionLock();
    }
    return null;
}

function isValidConfiguredAdminKey(): bool {
    $configuredKey = trim((string)(getenv('ADMIN_API_KEY') ?: ''));
    if ($configuredKey === '') {
        return false;
    }

    $headers = function_exists('getallheaders') ? @getallheaders() : [];
    if (!is_array($headers)) $headers = [];
    $authHeader = $headers['Authorization'] ?? $headers['authorization'] ?? ($_SERVER['HTTP_AUTHORIZATION'] ?? '');
    $adminKey = $headers['X-Admin-Key'] ?? $headers['x-admin-key'] ?? ($_SERVER['HTTP_X_ADMIN_KEY'] ?? '');

    if (!empty($authHeader) && preg_match('/Bearer\s+(.*)$/i', $authHeader, $matches)) {
        if (hash_equals($configuredKey, trim($matches[1]))) {
            return true;
        }
    }

    if (!empty($adminKey) && hash_equals($configuredKey, trim($adminKey))) {
        return true;
    }

    return false;
}

function requireAuthenticatedUser(): array {
    $user = getAuthenticatedUser();
    if ($user) {
        return $user;
    }
    if (isValidConfiguredAdminKey()) {
        return ['id' => 0, 'username' => 'system_api_key', 'role' => 'superadmin'];
    }
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Authentication required. Please sign in first.']);
    exit;
}

function requireRoles(array $allowedRoles): array {
    $user = requireAuthenticatedUser();
    if (!in_array($user['role'] ?? '', $allowedRoles, true)) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Forbidden: You do not have permission for this operation.']);
        exit;
    }
    return $user;
}

function getSchoolInitialsFromName(?string $schoolName = null): string {
    $rawName = trim((string)($schoolName ?: 'RYN ACADEMY'));
    if ($rawName === '') {
        $rawName = 'RYN ACADEMY';
    }
    $stopWords = ['OF', 'THE', 'AND', 'FOR', 'IN', 'AT'];
    $cleaned = (string)preg_replace('/[^a-zA-Z0-9\s]/', ' ', $rawName);
    $parts = preg_split('/\s+/', trim($cleaned)) ?: [];
    $words = [];
    foreach ($parts as $w) {
        if ($w !== '' && !in_array(strtoupper($w), $stopWords, true)) {
            $words[] = $w;
        }
    }
    if (count($words) >= 2) {
        $initials = '';
        foreach ($words as $w) {
            $initials .= strtoupper($w[0]);
        }
        return substr($initials, 0, 6);
    }
    if (count($words) === 1) {
        $single = strtoupper((string)preg_replace('/[^a-zA-Z0-9]/', '', $words[0]));
        return $single !== '' ? substr($single, 0, 4) : 'SCH';
    }
    return 'SCH';
}

function getSchoolDefaultPassword(?string $schoolName = null): string {
    return getSchoolInitialsFromName($schoolName) . '123';
}

function resolvePhpSchoolDefaultPassword(PDO $db, ?string $campusId = null): string {
    $cid = trim((string)($campusId ?? ''));
    $schoolName = '';
    try {
        if ($cid !== '' && strtolower($cid) !== 'all') {
            $stmt = $db->prepare('SELECT name FROM campuses WHERE campus_id = :cid LIMIT 1');
            $stmt->execute([':cid' => $cid]);
            $row = $stmt->fetch();
            if ($row && !empty($row['name'])) {
                $schoolName = (string)$row['name'];
            }
        }
        if ($schoolName === '') {
            $stmt = $db->query('SELECT name FROM campuses ORDER BY campus_id ASC LIMIT 1');
            $row = $stmt ? $stmt->fetch() : false;
            if ($row && !empty($row['name'])) {
                $schoolName = (string)$row['name'];
            }
        }
    } catch (Exception $e) {
        // Fallback to primary school name when campuses table is unavailable
    }
    if ($schoolName === '') {
        $schoolName = 'RYN ACADEMY';
    }
    return getSchoolDefaultPassword($schoolName);
}

function normalizePortalSlugPhp(?string $raw): string {
    $cleaned = strtolower(trim((string)($raw ?? '')));
    $cleaned = (string)preg_replace('/[^a-z0-9]+/', '-', $cleaned);
    $cleaned = trim($cleaned, '-');
    return substr($cleaned, 0, 48);
}

function getCampusPortalSlugPhp(array $campus): string {
    foreach (['portal_slug', 'code', 'campus_id', 'name'] as $k) {
        $slug = normalizePortalSlugPhp(isset($campus[$k]) ? (string)$campus[$k] : '');
        if ($slug !== '') {
            return $slug;
        }
    }
    return 'school';
}

function normalizeDomainHostPhp(?string $raw): string {
    $val = trim((string)($raw ?? ''));
    if ($val === '') return '';
    if (strpos($val, ',') !== false) {
        $parts = explode(',', $val);
        $val = trim((string)$parts[0]);
    }
    $val = (string)preg_replace('/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//', '', $val);
    $val = explode('/', $val, 2)[0];
    $val = explode('?', $val, 2)[0];
    $val = explode('#', $val, 2)[0];
    $val = strtolower(trim($val));
    if ($val === '') return '';

    if (substr($val, 0, 1) === '[') {
        $endBracket = strpos($val, ']');
        if ($endBracket === false) return '';
        $ipv6 = substr($val, 0, $endBracket + 1);
        return preg_match('/^\[[a-f0-9:.]+\]$/i', $ipv6) ? $ipv6 : '';
    }

    $colonPos = strpos($val, ':');
    if ($colonPos !== false) {
        $val = substr($val, 0, $colonPos);
    }
    $val = rtrim($val, '.');
    if ($val === '' || strlen($val) > 253) return '';
    if (!preg_match('/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/', $val)) return '';
    return $val;
}

function parseDomainListPhp(?string $raw): array {
    $parts = preg_split('/[\s,;]+/', (string)($raw ?? '')) ?: [];
    $out = [];
    foreach ($parts as $p) {
        $h = normalizeDomainHostPhp($p);
        if ($h !== '' && !in_array($h, $out, true)) {
            $out[] = $h;
        }
    }
    return $out;
}

function getRequestHostPhp(): string {
    $fwd = (string)($_SERVER['HTTP_X_FORWARDED_HOST'] ?? '');
    if ($fwd !== '') {
        $parts = explode(',', $fwd);
        return trim((string)$parts[0]);
    }
    $host = (string)($_SERVER['HTTP_HOST'] ?? ($_SERVER['SERVER_NAME'] ?? ''));
    return trim($host);
}

function getEffectiveMainDomainsPhp(array $state): array {
    $envMain = getenv('MAIN_PORTAL_DOMAIN');
    $siMain = (is_array($state['system_info'] ?? null)) ? (string)($state['system_info']['main_domain'] ?? '') : '';
    $combined = array_merge(parseDomainListPhp($envMain ?: ''), parseDomainListPhp($siMain));
    return array_values(array_unique($combined));
}

function isMainPortalAccessAllowedPhp(string $requestHost, array $state): array {
    $configured = getEffectiveMainDomainsPhp($state);
    $normalizedHost = normalizeDomainHostPhp($requestHost);
    if (empty($configured)) {
        return [
            'allowed' => true,
            'configured_domains' => [],
            'request_host_normalized' => $normalizedHost,
        ];
    }
    $allowed = ($normalizedHost !== '' && in_array($normalizedHost, $configured, true));
    return [
        'allowed' => $allowed,
        'configured_domains' => $configured,
        'request_host_normalized' => $normalizedHost,
    ];
}

function resolvePortalTargetFromStatePhp(array $state, string $schoolQuery = '', string $campusIdQuery = '', string $requestHost = ''): array {
    $campuses = is_array($state['campuses'] ?? null) ? $state['campuses'] : [];
    $rawSchool = trim($schoolQuery);
    $rawCampus = trim($campusIdQuery);
    $hasCampusQuery = ($rawCampus !== '' && strtoupper($rawCampus) !== 'ALL');

    if ($rawSchool !== '') {
        $targetSlug = normalizePortalSlugPhp($rawSchool);
        $lowerRaw = strtolower($rawSchool);
        $matched = null;
        foreach ($campuses as $c) {
            if (!is_array($c)) continue;
            $cSlug = normalizePortalSlugPhp(isset($c['portal_slug']) ? (string)$c['portal_slug'] : '');
            $cCodeSlug = normalizePortalSlugPhp(isset($c['code']) ? (string)$c['code'] : '');
            $cId = strtolower(trim((string)($c['campus_id'] ?? '')));
            $cIdSlug = normalizePortalSlugPhp(isset($c['campus_id']) ? (string)$c['campus_id'] : '');
            if (($targetSlug !== '' && ($cSlug === $targetSlug || $cCodeSlug === $targetSlug || $cIdSlug === $targetSlug)) || $cId === $lowerRaw) {
                $matched = $c;
                break;
            }
        }
        return [
            'matched_campus' => $matched,
            'explicit_school_requested' => true,
            'matched_by_custom_domain' => false,
            'matched_by_direct_query' => ($matched !== null),
        ];
    }

    if ($hasCampusQuery) {
        $matched = null;
        foreach ($campuses as $c) {
            if (is_array($c) && trim((string)($c['campus_id'] ?? '')) === $rawCampus) {
                $matched = $c;
                break;
            }
        }
        return [
            'matched_campus' => $matched,
            'explicit_school_requested' => true,
            'matched_by_custom_domain' => false,
            'matched_by_direct_query' => ($matched !== null),
        ];
    }

    $normalizedHost = normalizeDomainHostPhp($requestHost);
    if ($normalizedHost !== '') {
        foreach ($campuses as $c) {
            if (!is_array($c)) continue;
            $domains = parseDomainListPhp(isset($c['custom_domain']) ? (string)$c['custom_domain'] : '');
            if (!empty($domains) && in_array($normalizedHost, $domains, true)) {
                return [
                    'matched_campus' => $c,
                    'explicit_school_requested' => false,
                    'matched_by_custom_domain' => true,
                    'matched_by_direct_query' => false,
                ];
            }
        }
    }

    return [
        'matched_campus' => null,
        'explicit_school_requested' => false,
        'matched_by_custom_domain' => false,
        'matched_by_direct_query' => false,
    ];
}

function enforcePortalDomainAccessPhp(array $state, string $schoolQuery = '', string $campusIdQuery = ''): array {
    $requestHost = getRequestHostPhp();
    $target = resolvePortalTargetFromStatePhp($state, $schoolQuery, $campusIdQuery, $requestHost);
    $mainAccess = isMainPortalAccessAllowedPhp($requestHost, $state);
    $matched = $target['matched_campus'];

    if (!empty($target['explicit_school_requested']) && !$matched) {
        return [
            'ok' => false,
            'status' => 404,
            'body' => [
                'success' => false,
                'school_not_found' => true,
                'main_portal_restricted' => !$mainAccess['allowed'],
                'system_info' => null,
                'tenants' => [],
                'message' => 'No active school portal matches this direct link.',
            ],
        ];
    }

    if ($matched && in_array((string)($matched['status'] ?? ''), ['inactive', 'suspended'], true)) {
        return [
            'ok' => false,
            'status' => 403,
            'body' => [
                'success' => false,
                'school_not_found' => true,
                'main_portal_restricted' => !$mainAccess['allowed'],
                'system_info' => null,
                'tenants' => [],
                'message' => 'This school portal is currently inactive.',
            ],
        ];
    }

    if (!$matched && !$mainAccess['allowed']) {
        return [
            'ok' => false,
            'status' => 403,
            'body' => [
                'success' => false,
                'main_portal_restricted' => true,
                'system_info' => null,
                'tenants' => [],
                'message' => 'The main login portal only responds on the authorized main domain. Please open your school direct link.',
            ],
        ];
    }

    return [
        'ok' => true,
        'target' => $target,
        'main_access' => $mainAccess,
        'request_host' => $requestHost,
    ];
}

function loadPhpPortalSnapshotState(PDO $db): array {
    try {
        $snapStmt = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
        $snapRow = $snapStmt ? $snapStmt->fetch(PDO::FETCH_ASSOC) : null;
        if ($snapRow && !empty($snapRow['state_json'])) {
            $decoded = json_decode($snapRow['state_json'], true);
            if (is_array($decoded)) {
                return $decoded;
            }
        }
    } catch (Throwable $e) {
        // Snapshot table optional
    }
    $fallbackCampuses = [];
    try {
        $cStmt = $db->query("SELECT * FROM campuses ORDER BY name ASC");
        if ($cStmt) {
            $fallbackCampuses = $cStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        }
    } catch (Throwable $e) {
        // Campuses table optional
    }
    return ['campuses' => $fallbackCampuses, 'system_info' => null];
}

function extractUserPrivilegesPhp($rawPrivs): array {
    if (is_array($rawPrivs)) {
        return $rawPrivs;
    }
    if (is_string($rawPrivs) && trim($rawPrivs) !== '') {
        $decoded = json_decode($rawPrivs, true);
        if (is_array($decoded)) {
            return $decoded;
        }
    }
    return [];
}

function hasCrossCampusAuthorityPhp(PDO $db, array $authUser, ?array $state = null): bool {
    if (strtolower((string)($authUser['role'] ?? '')) === 'superadmin') {
        return true;
    }
    if (!empty($authUser['can_manage_all_schools'])) {
        return true;
    }
    $privs = extractUserPrivilegesPhp($authUser['privileges'] ?? null);
    if (!empty($privs['can_manage_all_schools'])) {
        return true;
    }
    $uid = (int)($authUser['id'] ?? 0);
    if ($uid > 0) {
        try {
            $stmt = $db->prepare('SELECT role, privileges FROM users WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $uid]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            if ($row) {
                if (strtolower((string)($row['role'] ?? '')) === 'superadmin') {
                    return true;
                }
                $dbPrivs = extractUserPrivilegesPhp($row['privileges'] ?? null);
                if (!empty($dbPrivs['can_manage_all_schools'])) {
                    return true;
                }
            }
        } catch (Throwable $e) {
            // Ignore if DB columns unavailable
        }
        $snapState = $state ?? loadPhpPortalSnapshotState($db);
        if (!empty($snapState['users']) && is_array($snapState['users'])) {
            foreach ($snapState['users'] as $su) {
                if (!is_array($su) || (int)($su['id'] ?? 0) !== $uid) continue;
                if (strtolower((string)($su['role'] ?? '')) === 'superadmin') {
                    return true;
                }
                $sPrivs = extractUserPrivilegesPhp($su['privileges'] ?? null);
                if (!empty($sPrivs['can_manage_all_schools'])) {
                    return true;
                }
            }
        }
    }
    return false;
}

function resolvePhpCampusScope(PDO $db, array $authUser, ?string $requestedCampus = null): array {
    $state = loadPhpPortalSnapshotState($db);
    $campuses = is_array($state['campuses'] ?? null) ? $state['campuses'] : [];
    $primaryCampusId = !empty($campuses[0]['campus_id']) ? (string)$campuses[0]['campus_id'] : 'campus_sec';
    $canManageAll = hasCrossCampusAuthorityPhp($db, $authUser, $state);

    $assignedCid = trim((string)($authUser['campus_id'] ?? ''));
    if (($assignedCid === '' || strtoupper($assignedCid) === 'ALL') && !$canManageAll && !empty($authUser['id'])) {
        try {
            $stmt = $db->prepare('SELECT campus_id FROM users WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => (int)$authUser['id']]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            if ($row && !empty($row['campus_id'])) {
                $assignedCid = trim((string)$row['campus_id']);
            }
        } catch (Throwable $e) {
            // Ignore
        }
    }

    $req = trim((string)($requestedCampus ?? ''));
    if ($canManageAll) {
        $effectiveCampusId = ($req !== '' && strtoupper($req) !== 'ALL') ? $req : 'ALL';
    } else {
        $effectiveCampusId = ($assignedCid !== '' && strtoupper($assignedCid) !== 'ALL') ? $assignedCid : $primaryCampusId;
    }

    return [
        'can_manage_all' => $canManageAll,
        'assigned_campus_id' => $assignedCid,
        'primary_campus_id' => $primaryCampusId,
        'effective_campus_id' => $effectiveCampusId,
        'allow_unassigned' => count($campuses) <= 1,
    ];
}

function buildPhpCampusFilterSql(string $alias, array $scope, array &$params, string $paramName = ':sc_cid'): string {
    $effective = (string)($scope['effective_campus_id'] ?? 'ALL');
    if ($effective === '' || strtoupper($effective) === 'ALL') {
        return '';
    }
    $params[$paramName] = $effective;
    if (!empty($scope['allow_unassigned'])) {
        return " AND ({$alias}.campus_id = {$paramName} OR {$alias}.campus_id IS NULL OR {$alias}.campus_id = '')";
    }
    return " AND {$alias}.campus_id = {$paramName}";
}

function isRecordInPhpCampusScope(?string $recordCampusId, array $scope): bool {
    $effective = (string)($scope['effective_campus_id'] ?? 'ALL');
    if ($effective === '' || strtoupper($effective) === 'ALL') {
        return true;
    }
    $cid = trim((string)($recordCampusId ?? ''));
    if ($cid === '') {
        return !empty($scope['allow_unassigned']);
    }
    if (strtoupper($cid) === 'ALL') {
        return false;
    }
    return $cid === $effective;
}

function getWriteCampusIdPhp(array $scope, ?string $requestedCampus = null): string {
    if (empty($scope['can_manage_all'])) {
        return (string)($scope['effective_campus_id'] ?? $scope['primary_campus_id'] ?? 'campus_sec');
    }
    $req = trim((string)($requestedCampus ?? ''));
    if ($req !== '' && strtoupper($req) !== 'ALL') {
        return $req;
    }
    $eff = (string)($scope['effective_campus_id'] ?? 'ALL');
    if ($eff !== '' && strtoupper($eff) !== 'ALL') {
        return $eff;
    }
    return (string)($scope['primary_campus_id'] ?? 'campus_sec');
}

function getScopedResultLockPhp(PDO $db, ?string $campusId = null): ?array {
    try {
        $stmt = $db->query("SELECT state_json FROM school_state_snapshots WHERE id = 1 LIMIT 1");
        $row = $stmt ? $stmt->fetch(PDO::FETCH_ASSOC) : null;
        if ($row && !empty($row['state_json'])) {
            $data = json_decode($row['state_json'], true);
            if (is_array($data)) {
                $targetCid = trim((string)($campusId ?? ''));
                $campuses = is_array($data['campuses'] ?? null) ? $data['campuses'] : [];
                $primaryCid = !empty($campuses[0]['campus_id']) ? (string)$campuses[0]['campus_id'] : 'campus_sec';
                if ($targetCid !== '' && strtoupper($targetCid) !== 'ALL') {
                    foreach ($campuses as $c) {
                        if (is_array($c) && (string)($c['campus_id'] ?? '') === $targetCid) {
                            if (isset($c['result_lock']) && is_array($c['result_lock'])) {
                                return $c['result_lock'];
                            }
                            if ($targetCid !== $primaryCid) {
                                return ['locked_for_learners' => false];
                            }
                            break;
                        }
                    }
                }
                if (isset($data['result_lock']) && is_array($data['result_lock'])) {
                    return $data['result_lock'];
                }
            }
        }
    } catch (Throwable $e) {
        // Ignore if snapshot table is absent; callers fail closed
    }
    return null;
}


