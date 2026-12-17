<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth.php';

startSecureSession();

if (isAdminLoggedIn()) {
    header('Location: dashboard.php');
    exit;
}

$error = '';
$identifier = '';

if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    $submittedToken = $_POST['csrf_token'] ?? '';
    $identifier = trim((string) ($_POST['identifier'] ?? ''));
    $password = (string) ($_POST['password'] ?? '');

    if (!verifyCsrfToken(is_string($submittedToken) ? $submittedToken : '')) {
        $error = 'Invalid or expired security token. Please refresh the page and try again.';
    } elseif ($identifier === '' || $password === '') {
        $error = 'Please enter both username/email and password.';
    } else {
        try {
            $pdo = getDbConnection(false);
            $stmt = $pdo->prepare(
                'SELECT id, username, email, full_name, password_hash
                 FROM admins
                 WHERE username = :username OR email = :email
                 LIMIT 1'
            );
            $stmt->execute([
                ':username' => $identifier,
                ':email'    => $identifier,
            ]);
            $admin = $stmt->fetch();

            if ($admin && password_verify($password, (string) $admin['password_hash'])) {
                session_regenerate_id(true);
                $_SESSION['admin_id'] = (int) $admin['id'];
                $_SESSION['admin_username'] = (string) $admin['username'];
                $_SESSION['admin_name'] = (string) $admin['full_name'];
                regenerateCsrfToken();

                header('Location: dashboard.php');
                exit;
            }

            $error = 'Invalid username/email or password.';
        } catch (Throwable $e) {
            error_log('Login error: ' . $e->getMessage());
            $error = 'Unable to connect to the database. Please ensure MySQL is running in XAMPP.';
        }
    }
}

$csrfToken = getCsrfToken();
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Admin Login - Student Records Management System</title>

    <!-- Bootstrap 5 CSS (CDN; swap with local css/bootstrap.min.css if running offline) -->
    <link
        href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css"
        rel="stylesheet"
        integrity="sha384-QWTKZyjpPEjISv5WaRU9OFeRpok6YctnYmDr5pNlyT2bRjXh0JMhjY6hW+ALEwIH"
        crossorigin="anonymous"
    >
    <!-- Bootstrap Icons -->
    <link
        href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css"
        rel="stylesheet"
    >
</head>
<body class="bg-light min-vh-100 d-flex align-items-center justify-content-center py-4">

    <main class="container">
        <div class="row justify-content-center">
            <div class="col-12 col-sm-10 col-md-7 col-lg-5 col-xl-4">
                <div class="card border-0 shadow-sm">
                    <div class="card-header bg-primary text-white text-center py-4 border-0">
                        <div class="bg-white bg-opacity-25 rounded-3 d-inline-flex align-items-center justify-content-center p-3 fs-3 lh-1 mb-2">
                            <i class="bi bi-mortarboard-fill"></i>
                        </div>
                        <h1 class="h5 fw-bold mb-1">Student Records Management System</h1>
                        <p class="small mb-0 opacity-75">Academic Directory &amp; Admin Portal</p>
                    </div>

                    <div class="card-body p-4">
                        <h2 class="h6 text-uppercase text-muted fw-semibold mb-3">Administrator Sign In</h2>

                        <?php if ($error !== ''): ?>
                            <div class="alert alert-danger d-flex align-items-center gap-2" role="alert">
                                <i class="bi bi-exclamation-triangle-fill flex-shrink-0"></i>
                                <span><?= e($error) ?></span>
                            </div>
                        <?php endif; ?>

                        <form id="loginForm" method="POST" action="login.php" class="needs-validation" novalidate>
                            <input type="hidden" name="csrf_token" value="<?= e($csrfToken) ?>">

                            <div class="mb-3">
                                <label for="identifier" class="form-label fw-medium">Username or Email</label>
                                <div class="input-group has-validation">
                                    <span class="input-group-text bg-light">
                                        <i class="bi bi-person-fill text-muted"></i>
                                    </span>
                                    <input
                                        type="text"
                                        class="form-control"
                                        id="identifier"
                                        name="identifier"
                                        value="<?= e($identifier) ?>"
                                        placeholder="admin or admin@example.edu"
                                        autocomplete="username"
                                        required
                                    >
                                    <div class="invalid-feedback">
                                        Please enter your admin username or email.
                                    </div>
                                </div>
                            </div>

                            <div class="mb-4">
                                <label for="password" class="form-label fw-medium">Password</label>
                                <div class="input-group has-validation">
                                    <span class="input-group-text bg-light">
                                        <i class="bi bi-lock-fill text-muted"></i>
                                    </span>
                                    <input
                                        type="password"
                                        class="form-control"
                                        id="password"
                                        name="password"
                                        placeholder="Enter password"
                                        autocomplete="current-password"
                                        required
                                    >
                                    <button
                                        type="button"
                                        id="togglePassword"
                                        class="btn btn-outline-secondary"
                                        aria-label="Show password"
                                    >
                                        <i id="togglePasswordIcon" class="bi bi-eye"></i>
                                    </button>
                                    <div class="invalid-feedback">
                                        Please enter your password.
                                    </div>
                                </div>
                            </div>

                            <button type="submit" id="btnLoginSubmit" class="btn btn-primary w-100 fw-semibold py-2 d-inline-flex align-items-center justify-content-center gap-2">
                                <i class="bi bi-box-arrow-in-right"></i>
                                <span>Sign In to Dashboard</span>
                            </button>
                        </form>
                    </div>

                    <div class="card-footer bg-white border-top text-center py-3">
                        <small class="text-muted">
                            Sign in with <code>24l-0043@qu.edu.pk</code> or <code>admin</code>
                        </small>
                    </div>
                </div>
            </div>
        </div>
    </main>

    <!-- Bootstrap 5 JS Bundle -->
    <script
        src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"
        integrity="sha384-YvpcrYf0tY3lHB60NNkmXc5s9fDVZLESaAA55NDzOxhy9GkcIdslK1eN7N6jIeHz"
        crossorigin="anonymous"
    ></script>
    <script>
        (function () {
            'use strict';

            var toggleBtn = document.getElementById('togglePassword');
            var passwordInput = document.getElementById('password');
            var toggleIcon = document.getElementById('togglePasswordIcon');
            var loginForm = document.getElementById('loginForm');

            if (toggleBtn && passwordInput && toggleIcon) {
                toggleBtn.addEventListener('click', function () {
                    var isHidden = passwordInput.getAttribute('type') === 'password';
                    passwordInput.setAttribute('type', isHidden ? 'text' : 'password');
                    toggleIcon.classList.toggle('bi-eye', !isHidden);
                    toggleIcon.classList.toggle('bi-eye-slash', isHidden);
                    toggleBtn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
                });
            }

            if (loginForm) {
                loginForm.addEventListener('submit', function (event) {
                    var idInput = document.getElementById('identifier');
                    if (idInput) {
                        idInput.value = idInput.value.trim();
                    }
                    if (!loginForm.checkValidity()) {
                        event.preventDefault();
                        event.stopPropagation();
                    }
                    loginForm.classList.add('was-validated');
                });
            }
        })();
    </script>
</body>
</html>
