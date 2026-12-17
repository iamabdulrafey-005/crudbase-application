<?php
declare(strict_types=1);

require_once __DIR__ . '/auth.php';

startSecureSession();

if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    header('Location: ' . (isAdminLoggedIn() ? 'dashboard.php' : 'login.php'));
    exit;
}

$submittedToken = $_POST['csrf_token'] ?? '';
if (!verifyCsrfToken(is_string($submittedToken) ? $submittedToken : '')) {
    http_response_code(403);
    header('Location: ' . (isAdminLoggedIn() ? 'dashboard.php' : 'login.php'));
    exit;
}

$_SESSION = [];

if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();
    setcookie(
        session_name(),
        '',
        time() - 42000,
        $params['path'] ?? '/',
        $params['domain'] ?? '',
        (bool) ($params['secure'] ?? false),
        (bool) ($params['httponly'] ?? true)
    );
}

session_destroy();

header('Location: login.php');
exit;
