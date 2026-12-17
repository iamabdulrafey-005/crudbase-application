<?php
declare(strict_types=1);

/**
 * Session management, CSRF protection, and admin authentication helpers.
 */

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    http_response_code(403);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'success' => false,
        'message' => 'Direct access to this file is not permitted.',
        'data'    => null,
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Escape text safely for HTML output.
 */
function e($value): string
{
    return htmlspecialchars((string) ($value ?? ''), ENT_QUOTES, 'UTF-8');
}

/**
 * Start a hardened PHP session once per request.
 */
function startSecureSession(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');

    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (int) ($_SERVER['SERVER_PORT'] ?? 80) === 443;

    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'domain'   => '',
        'secure'   => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);

    session_start();
}

/**
 * Return the current session CSRF token, generating one if absent.
 */
function getCsrfToken(): string
{
    startSecureSession();

    if (empty($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }

    return $_SESSION['csrf_token'];
}

/**
 * Rotate the CSRF token (e.g., immediately after authentication).
 */
function regenerateCsrfToken(): string
{
    startSecureSession();
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf_token'];
}

/**
 * Constant-time verification of a submitted CSRF token.
 */
function verifyCsrfToken(?string $token): bool
{
    startSecureSession();

    $sessionToken = $_SESSION['csrf_token'] ?? '';
    if (!is_string($sessionToken) || $sessionToken === '' || !is_string($token) || $token === '') {
        return false;
    }

    return hash_equals($sessionToken, $token);
}

/**
 * Check whether an admin session is currently authenticated.
 */
function isAdminLoggedIn(): bool
{
    startSecureSession();

    return isset($_SESSION['admin_id']) && is_int($_SESSION['admin_id']) && $_SESSION['admin_id'] > 0;
}

/**
 * Return basic metadata for the authenticated admin.
 */
function getCurrentAdmin(): array
{
    startSecureSession();

    return [
        'id'        => (int) ($_SESSION['admin_id'] ?? 0),
        'username'  => (string) ($_SESSION['admin_username'] ?? ''),
        'full_name' => (string) ($_SESSION['admin_name'] ?? 'Admin'),
    ];
}

/**
 * Guard protected HTML/PHP pages; redirects unauthenticated visitors to login.php.
 */
function requireAdminPage(): void
{
    if (!isAdminLoggedIn()) {
        header('Location: login.php');
        exit;
    }
}

/**
 * Guard API endpoints; returns 401 JSON when unauthenticated.
 */
function requireAdminApi(): void
{
    if (!isAdminLoggedIn()) {
        if (!headers_sent()) {
            http_response_code(401);
            header('Content-Type: application/json; charset=utf-8');
        }
        echo json_encode([
            'success' => false,
            'message' => 'Unauthorized. Please log in.',
            'data'    => null,
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }
}
