<?php
declare(strict_types=1);

/**
 * Reusable PDO database connection for XAMPP MySQL/MariaDB.
 * Checks XAMPP port 3307 and falls back to 3306, ensures tables exist,
 * and seeds the initial admin account using PHP's password_hash() if admins is empty.
 */

const DB_HOST = '127.0.0.1';
const DB_PORTS = [3307, 3306];
const DB_NAME = 'student_crud_db';
const DB_USER = 'root';
const DB_PASS = '';
const DB_CHARSET = 'utf8mb4';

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
 * Ensure admins and students tables exist and match the required schema.
 */
function ensureDatabaseSchema(PDO $pdo): void
{
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS `admins` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
            `username` VARCHAR(50) NOT NULL,
            `email` VARCHAR(120) NOT NULL,
            `full_name` VARCHAR(100) NOT NULL,
            `password_hash` VARCHAR(255) NOT NULL,
            `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (`id`),
            UNIQUE KEY `uq_admins_username` (`username`),
            UNIQUE KEY `uq_admins_email` (`email`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );

    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS `students` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
            `roll_no` VARCHAR(20) NOT NULL,
            `full_name` VARCHAR(100) NOT NULL,
            `email` VARCHAR(120) NOT NULL,
            `phone` VARCHAR(25) NOT NULL,
            `gender` ENUM('Male', 'Female', 'Other') NOT NULL,
            `dob` DATE NOT NULL,
            `department` VARCHAR(60) NOT NULL,
            `semester` TINYINT UNSIGNED NOT NULL,
            `cgpa` DECIMAL(3,2) NOT NULL,
            `city` VARCHAR(60) NOT NULL,
            `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (`id`),
            UNIQUE KEY `uq_students_roll_no` (`roll_no`),
            UNIQUE KEY `uq_students_email` (`email`),
            KEY `idx_students_department` (`department`),
            CONSTRAINT `chk_students_semester` CHECK (`semester` BETWEEN 1 AND 8),
            CONSTRAINT `chk_students_cgpa` CHECK (`cgpa` BETWEEN 0.00 AND 4.00)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );

    // Ensure city column exists if migrating from an earlier schema variant
    $cityCheck = $pdo->query("SHOW COLUMNS FROM `students` LIKE 'city'");
    if ($cityCheck && $cityCheck->fetch() === false) {
        $pdo->exec("ALTER TABLE `students` ADD COLUMN `city` VARCHAR(60) NOT NULL DEFAULT '' AFTER `cgpa`");
    }

    // Track one-time seed migrations so deleted records stay deleted
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS `app_meta` (
            `meta_key` VARCHAR(64) NOT NULL,
            `meta_value` VARCHAR(64) NOT NULL,
            PRIMARY KEY (`meta_key`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );

    // Seed default admin accounts with real PHP password_hash() if missing
    $checkAdminStmt = $pdo->prepare(
        'SELECT id FROM `admins` WHERE `username` = :username OR `email` = :email LIMIT 1'
    );
    $insertAdminStmt = $pdo->prepare(
        'INSERT INTO `admins` (`username`, `email`, `full_name`, `password_hash`)
         VALUES (:username, :email, :full_name, :password_hash)'
    );

    $defaultAdmins = [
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

    foreach ($defaultAdmins as $account) {
        $checkAdminStmt->execute([
            ':username' => $account['username'],
            ':email'    => $account['email'],
        ]);
        if ($checkAdminStmt->fetch() === false) {
            $insertAdminStmt->execute([
                ':username'      => $account['username'],
                ':email'         => $account['email'],
                ':full_name'     => $account['full_name'],
                ':password_hash' => password_hash($account['password'], PASSWORD_DEFAULT),
            ]);
        }
    }

    seedFiftyStudentsOnce($pdo);
}

/**
 * Automatically seed 50 realistic students once without overwriting or re-inserting deleted rows later.
 */
function seedFiftyStudentsOnce(PDO $pdo): void
{
    $metaCheck = $pdo->prepare('SELECT `meta_value` FROM `app_meta` WHERE `meta_key` = :k LIMIT 1');
    $metaCheck->execute([':k' => 'seeded_50_students']);
    if ($metaCheck->fetch() !== false) {
        return;
    }

    $firstNames = [
        'Aarav', 'Ayesha', 'Bilal', 'Clara', 'Danish', 'Elena', 'Farhan', 'Grace', 'Hamza', 'Hira',
        'Ibrahim', 'Jade', 'Kamran', 'Laila', 'Maya', 'Nadia', 'Omar', 'Priya', 'Qasim', 'Rania',
        'Saad', 'Sara', 'Tariq', 'Umaima', 'Usman', 'Vera', 'Waleed', 'Yasmin', 'Zain', 'Zara',
        'Ali', 'Amna', 'Daniyal', 'Eman', 'Faisal', 'Hania', 'Imran', 'Kiran', 'Liam', 'Maham',
        'Noah', 'Rida', 'Salman', 'Sana', 'Taha', 'Umer', 'Wajiha', 'Yousuf', 'Zoya', 'Zeeshan',
    ];
    $lastNames = [
        'Qureshi', 'Khan', 'Ahmed', 'Sharma', 'Lin', 'Al-Mansoor', 'Patel', 'Malik', 'Raza', 'Siddiqui',
        'Chaudhry', 'Sheikh', 'Farooq', 'Butt', 'Javed', 'Iqbal', 'Hassan', 'Tariq', 'Akram', 'Mirza',
        'OConnor', 'Alvarez', 'Brooks', 'Taylor', 'Nawaz', 'Aslam', 'Rehman', 'Zafar', 'Bhatti', 'Baig',
        'Kiani', 'Gillani', 'Abbasi', 'Mansoor', 'Nadeem', 'Saleem', 'Rashid', 'Saeed', 'Anwar', 'Ashraf',
        'Mahmood', 'Khalid', 'Hussain', 'Waheed', 'Awan', 'Rizvi', 'Shaheen', 'Jamil', 'Mughal', 'Dar',
    ];
    $departments = [
        ['Computer Science', 'CS'],
        ['Software Engineering', 'SE'],
        ['Information Technology', 'IT'],
        ['Data Science', 'DS'],
        ['Cyber Security', 'CY'],
        ['Business Administration', 'BA'],
    ];
    $genders = ['Male', 'Female', 'Other'];
    $cities = [
        'Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad',
        'Multan', 'Peshawar', 'Quetta', 'Sialkot', 'Hyderabad',
    ];
    $cgpas = [
        3.92, 3.85, 3.74, 3.68, 3.55, 3.42, 3.31, 3.19, 3.05, 2.94,
        2.82, 2.71, 2.58, 2.44, 2.31, 2.18, 2.05, 1.92, 1.78, 3.61,
    ];

    $insertStmt = $pdo->prepare(
        'INSERT IGNORE INTO `students`
         (`roll_no`, `full_name`, `email`, `phone`, `gender`, `dob`, `department`, `semester`, `cgpa`, `city`)
         VALUES (:roll_no, :full_name, :email, :phone, :gender, :dob, :department, :semester, :cgpa, :city)'
    );

    $pdo->beginTransaction();
    try {
        for ($i = 1; $i <= 50; $i++) {
            $deptInfo = $departments[($i - 1) % count($departments)];
            $year = 2022 + (($i - 1) % 4);
            $rollNo = sprintf('%s-%d-%03d', $deptInfo[1], $year, $i);
            $first = $firstNames[$i - 1];
            $last = $lastNames[$i - 1];
            $fullName = $first . ' ' . $last;
            $slug = strtolower(preg_replace('/[^a-zA-Z0-9]/', '', $first . '.' . $last));
            $email = sprintf('%s.%02d@qu.edu.pk', $slug, $i);
            $phone = sprintf('+92-300-%07d', 1000000 + $i * 137);
            $gender = ($i % 15 === 0) ? $genders[2] : $genders[($i - 1) % 2];
            $birthYear = 2001 + (($i - 1) % 6);
            $birthMonth = 1 + (($i - 1) % 12);
            $birthDay = 1 + (($i * 3) % 28);
            $dob = sprintf('%04d-%02d-%02d', $birthYear, $birthMonth, $birthDay);
            $semester = 1 + (($i - 1) % 8);
            $cgpa = number_format($cgpas[($i - 1) % count($cgpas)], 2, '.', '');
            $city = $cities[($i - 1) % count($cities)];

            $insertStmt->execute([
                ':roll_no'    => $rollNo,
                ':full_name'  => $fullName,
                ':email'      => $email,
                ':phone'      => $phone,
                ':gender'     => $gender,
                ':dob'        => $dob,
                ':department' => $deptInfo[0],
                ':semester'   => $semester,
                ':cgpa'       => $cgpa,
                ':city'       => $city,
            ]);
        }

        $markStmt = $pdo->prepare(
            'INSERT IGNORE INTO `app_meta` (`meta_key`, `meta_value`) VALUES (:k, :v)'
        );
        $markStmt->execute([':k' => 'seeded_50_students', ':v' => '1']);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/**
 * Returns a configured PDO instance with emulated prepares disabled.
 */
function getDbConnection(bool $jsonOnError = true): PDO
{
    static $pdo = null;

    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];

    $lastException = null;

    foreach (DB_PORTS as $port) {
        try {
            $serverDsn = sprintf(
                'mysql:host=%s;port=%d;charset=%s',
                DB_HOST,
                $port,
                DB_CHARSET
            );
            $serverPdo = new PDO($serverDsn, DB_USER, DB_PASS, $options);
            $serverPdo->exec(
                sprintf(
                    'CREATE DATABASE IF NOT EXISTS `%s` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci',
                    DB_NAME
                )
            );
            $serverPdo = null;

            $dbDsn = sprintf(
                'mysql:host=%s;port=%d;dbname=%s;charset=%s',
                DB_HOST,
                $port,
                DB_NAME,
                DB_CHARSET
            );
            $pdo = new PDO($dbDsn, DB_USER, DB_PASS, $options);
            ensureDatabaseSchema($pdo);
            return $pdo;
        } catch (PDOException $e) {
            $lastException = $e;
        }
    }

    $detail = $lastException ? $lastException->getMessage() : 'Unknown connection error';
    error_log('Database connection failed: ' . $detail);

    if (!$jsonOnError) {
        throw new RuntimeException('Database connection failed: ' . $detail);
    }

    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
    }

    echo json_encode([
        'success' => false,
        'message' => 'Database connection failed: ' . $detail,
        'data'    => null,
    ], JSON_UNESCAPED_UNICODE);
    exit;
}
