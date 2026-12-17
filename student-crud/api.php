<?php
declare(strict_types=1);

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth.php';

requireAdminApi();

const ALLOWED_GENDERS = ['Male', 'Female', 'Other'];
const ALLOWED_DEPARTMENTS = [
    'Computer Science',
    'Software Engineering',
    'Information Technology',
    'Data Science',
    'Cyber Security',
    'Business Administration',
];

/**
 * Send a consistent JSON response and terminate execution.
 */
function sendJson(bool $success, string $message, $data = null, int $statusCode = 200): void
{
    http_response_code($statusCode);
    echo json_encode([
        'success' => $success,
        'message' => $message,
        'data'    => $data,
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Read POST payload from form-encoded body or JSON request body.
 */
function getPostPayload(): array
{
    if (!empty($_POST)) {
        return $_POST;
    }

    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($contentType, 'application/json') !== false) {
        $rawBody = file_get_contents('php://input');
        if (is_string($rawBody) && trim($rawBody) !== '') {
            $decoded = json_decode($rawBody, true);
            if (is_array($decoded)) {
                return $decoded;
            }
        }
    }

    return [];
}

/**
 * Parse and validate positive integer ID.
 */
function parsePositiveId($rawId): ?int
{
    if ($rawId === null || $rawId === '') {
        return null;
    }

    $id = filter_var($rawId, FILTER_VALIDATE_INT, [
        'options' => ['min_range' => 1],
    ]);

    return $id === false ? null : (int) $id;
}

/**
 * Validate and normalize all 10 student fields.
 *
 * @return array{0: array<string, string>, 1: array<string, mixed>}
 */
function validateStudentInput(array $input): array
{
    $errors = [];
    $clean = [];

    $rollNo = trim((string) ($input['roll_no'] ?? ''));
    if ($rollNo === '') {
        $errors['roll_no'] = 'Roll Number is required.';
    } elseif (mb_strlen($rollNo) > 20) {
        $errors['roll_no'] = 'Roll Number must not exceed 20 characters.';
    } elseif (!preg_match('/^[A-Za-z0-9\-_\/]{1,20}$/', $rollNo)) {
        $errors['roll_no'] = 'Roll Number may only contain letters, numbers, hyphens, underscores, or slashes.';
    } else {
        $clean['roll_no'] = $rollNo;
    }

    $fullName = trim((string) ($input['full_name'] ?? ''));
    if ($fullName === '') {
        $errors['full_name'] = 'Full Name is required.';
    } elseif (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 100) {
        $errors['full_name'] = 'Full Name must be between 2 and 100 characters.';
    } else {
        $clean['full_name'] = $fullName;
    }

    $email = trim((string) ($input['email'] ?? ''));
    if ($email === '') {
        $errors['email'] = 'Email is required.';
    } elseif (mb_strlen($email) > 120) {
        $errors['email'] = 'Email must not exceed 120 characters.';
    } elseif (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        $errors['email'] = 'Please enter a valid email address.';
    } else {
        $clean['email'] = $email;
    }

    $phone = trim((string) ($input['phone'] ?? ''));
    if ($phone === '') {
        $errors['phone'] = 'Phone number is required.';
    } elseif (mb_strlen($phone) < 7 || mb_strlen($phone) > 25) {
        $errors['phone'] = 'Phone number must be between 7 and 25 characters.';
    } elseif (!preg_match('/^[0-9+\-\s().]{7,25}$/', $phone)) {
        $errors['phone'] = 'Phone number contains invalid characters.';
    } else {
        $clean['phone'] = $phone;
    }

    $gender = trim((string) ($input['gender'] ?? ''));
    if (!in_array($gender, ALLOWED_GENDERS, true)) {
        $errors['gender'] = 'Gender must be Male, Female, or Other.';
    } else {
        $clean['gender'] = $gender;
    }

    $dob = trim((string) ($input['dob'] ?? ''));
    if ($dob === '') {
        $errors['dob'] = 'Date of Birth is required.';
    } elseif (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $dob)) {
        $errors['dob'] = 'Date of Birth must be in YYYY-MM-DD format.';
    } else {
        $dobObj = DateTimeImmutable::createFromFormat('!Y-m-d', $dob);
        $today = new DateTimeImmutable('today');
        $minDob = new DateTimeImmutable('1900-01-01');
        if (!$dobObj || $dobObj->format('Y-m-d') !== $dob) {
            $errors['dob'] = 'Date of Birth is not a valid calendar date.';
        } elseif ($dobObj > $today || $dobObj < $minDob) {
            $errors['dob'] = 'Date of Birth must be between 1900-01-01 and today.';
        } else {
            $clean['dob'] = $dob;
        }
    }

    $department = trim((string) ($input['department'] ?? ''));
    if (!in_array($department, ALLOWED_DEPARTMENTS, true)) {
        $errors['department'] = 'Please select a valid department.';
    } else {
        $clean['department'] = $department;
    }

    $semesterRaw = trim((string) ($input['semester'] ?? ''));
    $semester = filter_var($semesterRaw, FILTER_VALIDATE_INT);
    if ($semester === false || $semester < 1 || $semester > 8) {
        $errors['semester'] = 'Semester must be a whole number between 1 and 8.';
    } else {
        $clean['semester'] = (int) $semester;
    }

    $cgpaRaw = trim((string) ($input['cgpa'] ?? ''));
    if ($cgpaRaw === '' || !preg_match('/^\d+(\.\d{1,2})?$/', $cgpaRaw)) {
        $errors['cgpa'] = 'CGPA must be a number between 0.00 and 4.00 (up to 2 decimal places).';
    } else {
        $cgpaVal = (float) $cgpaRaw;
        if ($cgpaVal < 0.00 || $cgpaVal > 4.00) {
            $errors['cgpa'] = 'CGPA must be between 0.00 and 4.00.';
        } else {
            $clean['cgpa'] = number_format($cgpaVal, 2, '.', '');
        }
    }

    $city = trim((string) ($input['city'] ?? ''));
    if ($city === '') {
        $errors['city'] = 'City is required.';
    } elseif (mb_strlen($city) < 2 || mb_strlen($city) > 60) {
        $errors['city'] = 'City must be between 2 and 60 characters.';
    } else {
        $clean['city'] = $city;
    }

    return [$errors, $clean];
}

/**
 * Check for existing roll_no or email conflicts and return a descriptive message.
 */
function findDuplicateConflict(PDO $pdo, string $rollNo, string $email, ?int $excludeId = null): ?string
{
    $sql = 'SELECT roll_no, email FROM students WHERE (roll_no = :roll_no OR email = :email)';
    $params = [
        ':roll_no' => $rollNo,
        ':email'   => $email,
    ];

    if ($excludeId !== null) {
        $sql .= ' AND id != :exclude_id';
        $params[':exclude_id'] = $excludeId;
    }

    $sql .= ' LIMIT 1';
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $existing = $stmt->fetch();

    if (!$existing) {
        return null;
    }

    $rollConflict = strcasecmp((string) $existing['roll_no'], $rollNo) === 0;
    $emailConflict = strcasecmp((string) $existing['email'], $email) === 0;

    if ($rollConflict && $emailConflict) {
        return 'Both Roll Number and Email already belong to another student.';
    }
    if ($rollConflict) {
        return 'A student with this Roll Number already exists.';
    }
    return 'A student with this Email address already exists.';
}

/**
 * Fetch a single student row by ID.
 */
function fetchStudentById(PDO $pdo, int $id): ?array
{
    $stmt = $pdo->prepare(
        'SELECT id, roll_no, full_name, email, phone, gender, dob, department, semester, cgpa, city, created_at, updated_at
         FROM students
         WHERE id = :id
         LIMIT 1'
    );
    $stmt->execute([':id' => $id]);
    $row = $stmt->fetch();

    return $row ?: null;
}

try {
    $pdo = getDbConnection(true);
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    $postData = $method === 'POST' ? getPostPayload() : [];
    $action = strtolower(trim((string) ($_GET['action'] ?? $postData['action'] ?? '')));

    if ($action === '') {
        sendJson(false, 'Missing API action parameter.', null, 400);
    }

    $getActions = ['list', 'get'];
    $postActions = ['create', 'update', 'delete'];

    if (in_array($action, $getActions, true)) {
        if ($method !== 'GET') {
            header('Allow: GET');
            sendJson(false, 'Method not allowed. Use GET for this action.', null, 405);
        }
    } elseif (in_array($action, $postActions, true)) {
        if ($method !== 'POST') {
            header('Allow: POST');
            sendJson(false, 'Method not allowed. Use POST for this action.', null, 405);
        }

        $csrfToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($postData['csrf_token'] ?? '');
        if (!verifyCsrfToken(is_string($csrfToken) ? $csrfToken : '')) {
            sendJson(false, 'Invalid or expired CSRF token. Please refresh the page.', null, 403);
        }
    } else {
        sendJson(false, 'Unknown API action requested.', null, 400);
    }

    switch ($action) {
        case 'list':
            $stmt = $pdo->prepare(
                'SELECT id, roll_no, full_name, email, phone, gender, dob, department, semester, cgpa, city, created_at, updated_at
                 FROM students
                 ORDER BY id DESC'
            );
            $stmt->execute();
            $students = $stmt->fetchAll();
            sendJson(true, 'Students loaded successfully.', $students, 200);

        case 'get':
            $id = parsePositiveId($_GET['id'] ?? null);
            if ($id === null) {
                sendJson(false, 'A valid positive student ID is required.', null, 400);
            }

            $student = fetchStudentById($pdo, $id);
            if ($student === null) {
                sendJson(false, 'Student record not found.', null, 404);
            }

            sendJson(true, 'Student details retrieved successfully.', $student, 200);

        case 'create':
            [$errors, $clean] = validateStudentInput($postData);
            if (!empty($errors)) {
                sendJson(false, reset($errors), ['errors' => $errors], 400);
            }

            $conflictMessage = findDuplicateConflict($pdo, $clean['roll_no'], $clean['email']);
            if ($conflictMessage !== null) {
                sendJson(false, $conflictMessage, null, 409);
            }

            $stmt = $pdo->prepare(
                'INSERT INTO students (roll_no, full_name, email, phone, gender, dob, department, semester, cgpa, city)
                 VALUES (:roll_no, :full_name, :email, :phone, :gender, :dob, :department, :semester, :cgpa, :city)'
            );
            $stmt->execute([
                ':roll_no'    => $clean['roll_no'],
                ':full_name'  => $clean['full_name'],
                ':email'      => $clean['email'],
                ':phone'      => $clean['phone'],
                ':gender'     => $clean['gender'],
                ':dob'        => $clean['dob'],
                ':department' => $clean['department'],
                ':semester'   => $clean['semester'],
                ':cgpa'       => $clean['cgpa'],
                ':city'       => $clean['city'],
            ]);

            $newId = (int) $pdo->lastInsertId();
            $createdStudent = fetchStudentById($pdo, $newId);
            sendJson(true, 'Student created successfully.', $createdStudent, 201);

        case 'update':
            $id = parsePositiveId($postData['id'] ?? $_GET['id'] ?? null);
            if ($id === null) {
                sendJson(false, 'A valid positive student ID is required.', null, 400);
            }

            [$errors, $clean] = validateStudentInput($postData);
            if (!empty($errors)) {
                sendJson(false, reset($errors), ['errors' => $errors], 400);
            }

            $existingStudent = fetchStudentById($pdo, $id);
            if ($existingStudent === null) {
                sendJson(false, 'Student record not found.', null, 404);
            }

            $conflictMessage = findDuplicateConflict($pdo, $clean['roll_no'], $clean['email'], $id);
            if ($conflictMessage !== null) {
                sendJson(false, $conflictMessage, null, 409);
            }

            $stmt = $pdo->prepare(
                'UPDATE students
                 SET roll_no = :roll_no,
                     full_name = :full_name,
                     email = :email,
                     phone = :phone,
                     gender = :gender,
                     dob = :dob,
                     department = :department,
                     semester = :semester,
                     cgpa = :cgpa,
                     city = :city
                 WHERE id = :id'
            );
            $stmt->execute([
                ':roll_no'    => $clean['roll_no'],
                ':full_name'  => $clean['full_name'],
                ':email'      => $clean['email'],
                ':phone'      => $clean['phone'],
                ':gender'     => $clean['gender'],
                ':dob'        => $clean['dob'],
                ':department' => $clean['department'],
                ':semester'   => $clean['semester'],
                ':cgpa'       => $clean['cgpa'],
                ':city'       => $clean['city'],
                ':id'         => $id,
            ]);

            $updatedStudent = fetchStudentById($pdo, $id);
            sendJson(true, 'Student updated successfully.', $updatedStudent, 200);

        case 'delete':
            $id = parsePositiveId($postData['id'] ?? $_GET['id'] ?? null);
            if ($id === null) {
                sendJson(false, 'A valid positive student ID is required.', null, 400);
            }

            $existingStudent = fetchStudentById($pdo, $id);
            if ($existingStudent === null) {
                sendJson(false, 'Student record not found.', null, 404);
            }

            $stmt = $pdo->prepare('DELETE FROM students WHERE id = :id');
            $stmt->execute([':id' => $id]);

            sendJson(true, 'Student deleted successfully.', ['id' => $id], 200);
    }
} catch (PDOException $e) {
    $sqlState = $e->getCode();
    $driverCode = $e->errorInfo[1] ?? null;

    if ($sqlState === '23000' && (int) $driverCode === 1062) {
        $msg = $e->getMessage();
        if (stripos($msg, 'roll_no') !== false) {
            sendJson(false, 'A student with this Roll Number already exists.', null, 409);
        }
        if (stripos($msg, 'email') !== false) {
            sendJson(false, 'A student with this Email address already exists.', null, 409);
        }
        sendJson(false, 'Duplicate Roll Number or Email detected.', null, 409);
    }

    error_log('API PDOException: ' . $e->getMessage());
    sendJson(false, 'Database error: ' . $e->getMessage(), null, 500);
} catch (Throwable $e) {
    error_log('API Throwable: ' . $e->getMessage());
    sendJson(false, 'Server error: ' . $e->getMessage(), null, 500);
}
