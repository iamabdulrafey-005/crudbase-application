<?php
declare(strict_types=1);

require_once __DIR__ . '/auth.php';

requireAdminPage();

$admin = getCurrentAdmin();
$csrfToken = getCsrfToken();
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="<?= e($csrfToken) ?>">
    <title>Dashboard - Student Records Management System</title>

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
    <!-- DataTables 2.x Bootstrap 5 Integration CSS -->
    <link
        href="https://cdn.datatables.net/2.1.8/css/dataTables.bootstrap5.min.css"
        rel="stylesheet"
    >
</head>
<body class="bg-light min-vh-100 d-flex flex-column">

    <!-- Top Navigation Bar -->
    <nav class="navbar navbar-expand-lg navbar-dark bg-primary shadow-sm">
        <div class="container-fluid container-xl py-1">
            <a href="dashboard.php" class="navbar-brand fw-semibold d-flex align-items-center gap-2">
                <i class="bi bi-mortarboard-fill"></i>
                <span>Student Records Management System</span>
            </a>

            <div class="d-flex flex-wrap align-items-center gap-2 ms-auto">
                <button
                    type="button"
                    id="btnNavbarAdd"
                    class="btn btn-light btn-sm fw-semibold d-inline-flex align-items-center gap-1"
                >
                    <i class="bi bi-person-plus-fill"></i>
                    <span>Add Student</span>
                </button>

                <span class="badge bg-white bg-opacity-25 text-white fw-medium px-3 py-2 d-inline-flex align-items-center gap-1">
                    <i class="bi bi-person-circle"></i>
                    <span><?= e($admin['full_name']) ?> (<?= e($admin['username']) ?>)</span>
                </span>

                <form method="POST" action="logout.php" class="d-inline m-0">
                    <input type="hidden" name="csrf_token" value="<?= e($csrfToken) ?>">
                    <button
                        type="submit"
                        id="btnLogout"
                        class="btn btn-outline-light btn-sm d-inline-flex align-items-center gap-1"
                    >
                        <i class="bi bi-box-arrow-right"></i>
                        <span>Logout</span>
                    </button>
                </form>
            </div>
        </div>
    </nav>

    <!-- Main Content -->
    <main class="container-fluid container-xl py-4 flex-grow-1">

        <!-- Summary KPI Cards -->
        <section class="row g-3 mb-4" aria-label="Student Summary Metrics">
            <div class="col-12 col-md-4">
                <div class="card border-0 shadow-sm h-100">
                    <div class="card-body d-flex align-items-center justify-content-between py-3">
                        <div>
                            <p class="text-muted text-uppercase small fw-semibold mb-1">Total Students</p>
                            <h2 id="kpiTotalStudents" class="h3 fw-bold mb-0">0</h2>
                        </div>
                        <div class="bg-primary bg-opacity-10 text-primary rounded-3 p-3 fs-4 lh-1">
                            <i class="bi bi-people-fill"></i>
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-12 col-md-4">
                <div class="card border-0 shadow-sm h-100">
                    <div class="card-body d-flex align-items-center justify-content-between py-3">
                        <div>
                            <p class="text-muted text-uppercase small fw-semibold mb-1">Average CGPA</p>
                            <h2 id="kpiAvgCgpa" class="h3 fw-bold mb-0">0.00</h2>
                        </div>
                        <div class="bg-success bg-opacity-10 text-success rounded-3 p-3 fs-4 lh-1">
                            <i class="bi bi-award-fill"></i>
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-12 col-md-4">
                <div class="card border-0 shadow-sm h-100">
                    <div class="card-body d-flex align-items-center justify-content-between py-3">
                        <div>
                            <p class="text-muted text-uppercase small fw-semibold mb-1">Active Departments</p>
                            <h2 id="kpiActiveDepts" class="h3 fw-bold mb-0">0</h2>
                        </div>
                        <div class="bg-info bg-opacity-10 text-info rounded-3 p-3 fs-4 lh-1">
                            <i class="bi bi-building-fill"></i>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <!-- DataTable Card -->
        <section class="card border-0 shadow-sm">
            <div class="card-header bg-white py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
                <div>
                    <h2 class="h5 fw-bold mb-0 d-flex align-items-center gap-2">
                        <i class="bi bi-table text-primary"></i>
                        <span>Student Directory</span>
                    </h2>
                    <p class="small text-muted mb-0">Academic directory with search, sorting, and modal CRUD controls.</p>
                </div>

                <div class="d-flex flex-wrap gap-2">
                    <button
                        type="button"
                        id="btnRefreshTable"
                        class="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
                    >
                        <i class="bi bi-arrow-clockwise"></i>
                        <span>Refresh</span>
                    </button>
                    <button
                        type="button"
                        id="btnTableAdd"
                        class="btn btn-primary btn-sm fw-semibold d-inline-flex align-items-center gap-1"
                    >
                        <i class="bi bi-plus-lg"></i>
                        <span>Add Student</span>
                    </button>
                </div>
            </div>

            <div class="card-body">
                <div class="table-responsive">
                    <table id="studentsTable" class="table table-striped table-hover align-middle w-100">
                        <thead class="table-light text-uppercase small">
                            <tr>
                                <th scope="col" class="text-nowrap">Roll No</th>
                                <th scope="col" class="text-nowrap">Full Name</th>
                                <th scope="col" class="text-nowrap">Email</th>
                                <th scope="col" class="text-nowrap">Phone</th>
                                <th scope="col" class="text-nowrap">Gender</th>
                                <th scope="col" class="text-nowrap">DOB</th>
                                <th scope="col" class="text-nowrap">Department</th>
                                <th scope="col" class="text-nowrap">Semester</th>
                                <th scope="col" class="text-nowrap">CGPA</th>
                                <th scope="col" class="text-nowrap">City</th>
                                <th scope="col" class="text-end text-nowrap">Actions</th>
                            </tr>
                        </thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
        </section>
    </main>

    <!-- Add / Edit Student Modal -->
    <div
        class="modal fade"
        id="studentModal"
        tabindex="-1"
        aria-labelledby="studentModalLabel"
        aria-hidden="true"
    >
        <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <div class="modal-content border-0 shadow">
                <form id="studentForm" class="needs-validation" novalidate>
                    <div class="modal-header bg-primary text-white">
                        <h3 class="modal-title h5 fw-semibold d-flex align-items-center gap-2" id="studentModalLabel">
                            <i class="bi bi-person-plus-fill"></i>
                            <span id="studentModalTitleText">Add Student</span>
                        </h3>
                        <button
                            type="button"
                            class="btn-close btn-close-white"
                            data-bs-dismiss="modal"
                            aria-label="Close"
                        ></button>
                    </div>

                    <div class="modal-body">
                        <input type="hidden" id="studentId" name="id" value="">

                        <!-- Modal Error Alert -->
                        <div id="modalFormAlert" class="alert alert-danger d-none align-items-center gap-2" role="alert">
                            <i class="bi bi-exclamation-triangle-fill flex-shrink-0"></i>
                            <span id="modalFormAlertText"></span>
                        </div>

                        <div class="row g-3">
                            <!-- 1. roll_no -->
                            <div class="col-12 col-md-6">
                                <label for="rollNo" class="form-label fw-medium">
                                    Roll Number <span class="text-danger">*</span>
                                </label>
                                <input
                                    type="text"
                                    class="form-control"
                                    id="rollNo"
                                    name="roll_no"
                                    placeholder="e.g. CS-2025-001"
                                    maxlength="20"
                                    pattern="[A-Za-z0-9\-_/]{1,20}"
                                    required
                                >
                                <div class="invalid-feedback">
                                    Enter a valid Roll Number (1-20 letters, numbers, -, _, or /).
                                </div>
                            </div>

                            <!-- 2. full_name -->
                            <div class="col-12 col-md-6">
                                <label for="fullName" class="form-label fw-medium">
                                    Full Name <span class="text-danger">*</span>
                                </label>
                                <input
                                    type="text"
                                    class="form-control"
                                    id="fullName"
                                    name="full_name"
                                    placeholder="e.g. Aarav Sharma"
                                    minlength="2"
                                    maxlength="100"
                                    required
                                >
                                <div class="invalid-feedback">
                                    Full Name must be between 2 and 100 characters.
                                </div>
                            </div>

                            <!-- 3. email -->
                            <div class="col-12 col-md-6">
                                <label for="email" class="form-label fw-medium">
                                    Email Address <span class="text-danger">*</span>
                                </label>
                                <input
                                    type="email"
                                    class="form-control"
                                    id="email"
                                    name="email"
                                    placeholder="e.g. student@university.edu"
                                    maxlength="120"
                                    required
                                >
                                <div class="invalid-feedback">
                                    Please enter a valid email address (max 120 characters).
                                </div>
                            </div>

                            <!-- 4. phone -->
                            <div class="col-12 col-md-6">
                                <label for="phone" class="form-label fw-medium">
                                    Phone Number <span class="text-danger">*</span>
                                </label>
                                <input
                                    type="tel"
                                    class="form-control"
                                    id="phone"
                                    name="phone"
                                    placeholder="e.g. +1-555-0142"
                                    minlength="7"
                                    maxlength="25"
                                    pattern="[0-9+\-\s().]{7,25}"
                                    required
                                >
                                <div class="invalid-feedback">
                                    Enter a valid phone number (7-25 characters).
                                </div>
                            </div>

                            <!-- 5. gender -->
                            <div class="col-12 col-md-6">
                                <label for="gender" class="form-label fw-medium">
                                    Gender <span class="text-danger">*</span>
                                </label>
                                <select class="form-select" id="gender" name="gender" required>
                                    <option value="" selected disabled>Select gender...</option>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                    <option value="Other">Other</option>
                                </select>
                                <div class="invalid-feedback">
                                    Please select a gender.
                                </div>
                            </div>

                            <!-- 6. dob -->
                            <div class="col-12 col-md-6">
                                <label for="dob" class="form-label fw-medium">
                                    Date of Birth <span class="text-danger">*</span>
                                </label>
                                <input
                                    type="date"
                                    class="form-control"
                                    id="dob"
                                    name="dob"
                                    min="1900-01-01"
                                    required
                                >
                                <div class="invalid-feedback">
                                    Please select a valid date of birth (not in the future).
                                </div>
                            </div>

                            <!-- 7. department -->
                            <div class="col-12 col-md-6">
                                <label for="department" class="form-label fw-medium">
                                    Department <span class="text-danger">*</span>
                                </label>
                                <select class="form-select" id="department" name="department" required>
                                    <option value="" selected disabled>Select department...</option>
                                    <option value="Computer Science">Computer Science</option>
                                    <option value="Software Engineering">Software Engineering</option>
                                    <option value="Information Technology">Information Technology</option>
                                    <option value="Data Science">Data Science</option>
                                    <option value="Cyber Security">Cyber Security</option>
                                    <option value="Business Administration">Business Administration</option>
                                </select>
                                <div class="invalid-feedback">
                                    Please select a department.
                                </div>
                            </div>

                            <!-- 8. semester -->
                            <div class="col-12 col-md-3">
                                <label for="semester" class="form-label fw-medium">
                                    Semester <span class="text-danger">*</span>
                                </label>
                                <select class="form-select" id="semester" name="semester" required>
                                    <option value="" selected disabled>Select...</option>
                                    <option value="1">1</option>
                                    <option value="2">2</option>
                                    <option value="3">3</option>
                                    <option value="4">4</option>
                                    <option value="5">5</option>
                                    <option value="6">6</option>
                                    <option value="7">7</option>
                                    <option value="8">8</option>
                                </select>
                                <div class="invalid-feedback">
                                    Select semester (1-8).
                                </div>
                            </div>

                            <!-- 9. cgpa -->
                            <div class="col-12 col-md-3">
                                <label for="cgpa" class="form-label fw-medium">
                                    CGPA <span class="text-danger">*</span>
                                </label>
                                <input
                                    type="number"
                                    class="form-control"
                                    id="cgpa"
                                    name="cgpa"
                                    placeholder="0.00 - 4.00"
                                    min="0"
                                    max="4"
                                    step="0.01"
                                    required
                                >
                                <div class="invalid-feedback">
                                    Enter CGPA from 0.00 to 4.00.
                                </div>
                            </div>

                            <!-- 10. city -->
                            <div class="col-12">
                                <label for="city" class="form-label fw-medium">
                                    City <span class="text-danger">*</span>
                                </label>
                                <input
                                    type="text"
                                    class="form-control"
                                    id="city"
                                    name="city"
                                    placeholder="e.g. Austin"
                                    minlength="2"
                                    maxlength="60"
                                    required
                                >
                                <div class="invalid-feedback">
                                    City must be between 2 and 60 characters.
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="modal-footer bg-light">
                        <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">
                            Cancel
                        </button>
                        <button type="submit" id="btnSaveStudent" class="btn btn-primary d-inline-flex align-items-center gap-2">
                            <span id="saveSpinner" class="spinner-border spinner-border-sm d-none" role="status" aria-hidden="true"></span>
                            <span id="saveBtnLabel">Save Student</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <div
        class="modal fade"
        id="deleteModal"
        tabindex="-1"
        aria-labelledby="deleteModalLabel"
        aria-hidden="true"
    >
        <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content border-0 shadow">
                <div class="modal-header bg-danger text-white">
                    <h3 class="modal-title h5 fw-semibold d-flex align-items-center gap-2" id="deleteModalLabel">
                        <i class="bi bi-exclamation-octagon-fill"></i>
                        <span>Confirm Permanent Delete</span>
                    </h3>
                    <button
                        type="button"
                        class="btn-close btn-close-white"
                        data-bs-dismiss="modal"
                        aria-label="Close"
                    ></button>
                </div>

                <div class="modal-body">
                    <div id="deleteModalAlert" class="alert alert-danger d-none align-items-center gap-2" role="alert">
                        <i class="bi bi-exclamation-triangle-fill flex-shrink-0"></i>
                        <span id="deleteModalAlertText"></span>
                    </div>

                    <p class="mb-2">Are you sure you want to permanently delete this student record?</p>
                    <div class="bg-light border rounded p-3">
                        <div class="fw-semibold" id="deleteStudentName"></div>
                        <div class="small text-muted">
                            Roll No: <span id="deleteStudentRoll" class="fw-medium"></span>
                        </div>
                    </div>
                    <p class="text-danger small mt-2 mb-0">
                        This action cannot be undone and will remove the record from MySQL.
                    </p>
                </div>

                <div class="modal-footer bg-light">
                    <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">
                        Cancel
                    </button>
                    <button type="button" id="btnConfirmDelete" class="btn btn-danger d-inline-flex align-items-center gap-2">
                        <span id="deleteSpinner" class="spinner-border spinner-border-sm d-none" role="status" aria-hidden="true"></span>
                        <span>Delete Student</span>
                    </button>
                </div>
            </div>
        </div>
    </div>

    <!-- Bottom-Right Toast Notification -->
    <div class="toast-container position-fixed bottom-0 end-0 p-3">
        <div
            id="appToast"
            class="toast align-items-center text-bg-success border-0"
            role="alert"
            aria-live="assertive"
            aria-atomic="true"
        >
            <div class="d-flex">
                <div class="toast-body d-flex align-items-center gap-2">
                    <i id="appToastIcon" class="bi bi-check-circle-fill"></i>
                    <span id="appToastMessage">Action completed.</span>
                </div>
                <button
                    type="button"
                    class="btn-close btn-close-white me-2 m-auto"
                    data-bs-dismiss="toast"
                    aria-label="Close"
                ></button>
            </div>
        </div>
    </div>

    <!-- jQuery 3.7.x CDN (Offline fallback: replace src with local path e.g. "js/jquery.min.js") -->
    <script
        src="https://code.jquery.com/jquery-3.7.1.min.js"
        integrity="sha256-/JqT3SQfawRcv/BIHPThkBvs0OEvtFFmqPF/lYI/Cxo="
        crossorigin="anonymous"
    ></script>
    <!-- Bootstrap 5 JS Bundle (includes Popper) -->
    <script
        src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"
        integrity="sha384-YvpcrYf0tY3lHB60NNkmXc5s9fDVZLESaAA55NDzOxhy9GkcIdslK1eN7N6jIeHz"
        crossorigin="anonymous"
    ></script>
    <!-- DataTables 2.x Core & Bootstrap 5 Integration JS -->
    <script src="https://cdn.datatables.net/2.1.8/js/dataTables.min.js"></script>
    <script src="https://cdn.datatables.net/2.1.8/js/dataTables.bootstrap5.min.js"></script>
    <!-- Application Logic -->
    <script src="app.js?v=3"></script>
</body>
</html>
