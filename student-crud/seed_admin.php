<?php
declare(strict_types=1);

/**
 * One-time admin seeder script (use when PHP CLI is unavailable to generate a bcrypt hash).
 * Delete this file after visiting it once in your browser.
 */

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth.php';

$statusMessage = '';
$isSuccess = false;

try {
    $pdo = getDbConnection(false);
    $stmt = $pdo->prepare(
        'INSERT INTO `admins` (`username`, `email`, `full_name`, `password_hash`)
         VALUES (:username, :email, :full_name, :password_hash)
         ON DUPLICATE KEY UPDATE
             `full_name` = VALUES(`full_name`),
             `password_hash` = VALUES(`password_hash`)'
    );

    $accounts = [
        [
            'username'  => 'admin',
            'email'     => 'admin@example.edu',
            'full_name' => 'System Administrator',
            'password'  => 'Admin@12345',
        ],
        [
            'username'  => '24l-0043',
            'email'     => '24l-0043@qu.edu.pk',
            'full_name' => 'Admin (24l-0043)',
            'password'  => 'websitemaker',
        ],
    ];

    foreach ($accounts as $account) {
        $stmt->execute([
            ':username'      => $account['username'],
            ':email'         => $account['email'],
            ':full_name'     => $account['full_name'],
            ':password_hash' => password_hash($account['password'], PASSWORD_DEFAULT),
        ]);
    }

    $isSuccess = true;
    $statusMessage = 'Admin accounts seeded/updated successfully. Please delete seed_admin.php now before continuing.';
} catch (Throwable $e) {
    $statusMessage = 'Failed to seed admin account: ' . $e->getMessage();
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Seed Admin - Student Records Management System</title>
    <link
        href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css"
        rel="stylesheet"
        integrity="sha384-QWTKZyjpPEjISv5WaRU9OFeRpok6YctnYmDr5pNlyT2bRjXh0JMhjY6hW+ALEwIH"
        crossorigin="anonymous"
    >
</head>
<body class="bg-light min-vh-100 d-flex align-items-center justify-content-center p-3">
    <div class="card border-0 shadow-sm w-100 col-12 col-md-6 col-lg-5">
        <div class="card-body p-4">
            <h1 class="h5 fw-bold mb-3">Admin Account Seeder</h1>
            <div class="alert <?= $isSuccess ? 'alert-success' : 'alert-danger' ?> mb-3" role="alert">
                <?= e($statusMessage) ?>
            </div>
            <?php if ($isSuccess): ?>
                <p class="small text-muted mb-3">
                    Email: <code>24l-0043@qu.edu.pk</code> &middot; Password: <code>websitemaker</code><br>
                    Default: <code>admin</code> &middot; Password: <code>Admin@12345</code>
                </p>
            <?php endif; ?>
            <a href="login.php" class="btn btn-primary w-100">Go to Admin Login</a>
        </div>
    </div>
</body>
</html>
