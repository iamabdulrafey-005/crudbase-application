$(function () {
    'use strict';

    const AUTH_URL = '/api/auth';
    const STUDENTS_API_URL = '/api/students';

    let csrfToken = '';
    let studentsTable = null;
    let pendingDeleteId = null;

    const studentModalEl = document.getElementById('studentModal');
    const deleteModalEl = document.getElementById('deleteModal');
    const toastEl = document.getElementById('appToast');

    const studentModal = new bootstrap.Modal(studentModalEl);
    const deleteModal = new bootstrap.Modal(deleteModalEl);
    const appToast = new bootstrap.Toast(toastEl, { delay: 4000 });

    const $studentForm = $('#studentForm');
    const $modalAlert = $('#modalFormAlert');
    const $modalAlertText = $('#modalFormAlertText');
    const $deleteModalAlert = $('#deleteModalAlert');
    const $deleteModalAlertText = $('#deleteModalAlertText');

    const todayIso = new Date().toISOString().split('T')[0];
    $('#dob').attr('max', todayIso);

    $(document).ajaxError(function (_event, jqXHR) {
        if (jqXHR && jqXHR.status === 401) {
            window.location.replace('/login.html');
        }
    });

    function escapeHtml(value) {
        if (value === null || value === undefined) {
            return '';
        }
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function extractErrorMessage(xhr, fallbackMessage) {
        if (xhr && xhr.status === 401) {
            window.location.replace('/login.html');
            return 'Session expired. Redirecting to login...';
        }
        if (xhr && xhr.responseJSON && xhr.responseJSON.message) {
            return xhr.responseJSON.message;
        }
        if (xhr && xhr.responseText) {
            try {
                const parsed = JSON.parse(xhr.responseText);
                if (parsed && parsed.message) {
                    return parsed.message;
                }
            } catch (_e) {
                // Ignore non-JSON error body
            }
        }
        return xhr && xhr.status ? `${fallbackMessage} (HTTP ${xhr.status})` : fallbackMessage;
    }

    function showToast(message, type = 'success') {
        const $toast = $('#appToast');
        const $icon = $('#appToastIcon');

        $toast.removeClass('text-bg-success text-bg-danger');
        $icon.removeClass('bi-check-circle-fill bi-exclamation-circle-fill');

        if (type === 'danger' || type === 'error') {
            $toast.addClass('text-bg-danger');
            $icon.addClass('bi-exclamation-circle-fill');
        } else {
            $toast.addClass('text-bg-success');
            $icon.addClass('bi-check-circle-fill');
        }

        $('#appToastMessage').text(message);
        appToast.show();
    }

    function showModalAlert($alertBox, $alertText, message) {
        $alertText.text(message);
        $alertBox.removeClass('d-none').addClass('d-flex');
    }

    function hideModalAlert($alertBox, $alertText) {
        $alertText.text('');
        $alertBox.removeClass('d-flex').addClass('d-none');
    }

    function setButtonLoading($btn, $spinner, isLoading) {
        $btn.prop('disabled', isLoading);
        if (isLoading) {
            $spinner.removeClass('d-none');
        } else {
            $spinner.addClass('d-none');
        }
    }

    function updateKpiCards(tableInstance) {
        const rows = tableInstance.rows().data().toArray();
        const totalStudents = rows.length;

        let cgpaSum = 0;
        const departments = new Set();

        rows.forEach(function (row) {
            const numericCgpa = parseFloat(row.cgpa);
            if (!Number.isNaN(numericCgpa)) {
                cgpaSum += numericCgpa;
            }
            if (row.department) {
                departments.add(row.department);
            }
        });

        const avgCgpa = totalStudents > 0 ? (cgpaSum / totalStudents).toFixed(2) : '0.00';

        $('#kpiTotalStudents').text(totalStudents);
        $('#kpiAvgCgpa').text(avgCgpa);
        $('#kpiActiveDepts').text(departments.size);
    }

    function renderCgpaBadge(data, type) {
        const numeric = parseFloat(data);
        if (Number.isNaN(numeric)) {
            return type === 'display' ? '<span class="badge bg-secondary">N/A</span>' : 0;
        }

        const formatted = numeric.toFixed(2);
        if (type === 'sort' || type === 'type') {
            return numeric;
        }
        if (type !== 'display') {
            return formatted;
        }

        let badgeClass = 'bg-danger';
        if (numeric >= 3.5) {
            badgeClass = 'bg-success';
        } else if (numeric >= 2.5) {
            badgeClass = 'bg-primary';
        } else if (numeric >= 2.0) {
            badgeClass = 'bg-warning text-dark';
        }

        return `<span class="badge ${badgeClass}">${escapeHtml(formatted)}</span>`;
    }

    function initDashboardTable() {
        studentsTable = new DataTable('#studentsTable', {
            ajax: {
                url: `${STUDENTS_API_URL}?action=list`,
                type: 'GET',
                dataSrc: function (json) {
                    if (!json || json.success !== true || !Array.isArray(json.data)) {
                        showToast((json && json.message) || 'Failed to load student records.', 'danger');
                        return [];
                    }
                    return json.data;
                },
                error: function (xhr) {
                    const msg = extractErrorMessage(xhr, 'Unable to load student records.');
                    showToast(msg, 'danger');
                },
            },
            columns: [
                { data: 'roll_no', render: DataTable.render.text(), className: 'text-nowrap fw-semibold' },
                { data: 'full_name', render: DataTable.render.text(), className: 'text-nowrap' },
                { data: 'email', render: DataTable.render.text(), className: 'text-nowrap' },
                { data: 'phone', render: DataTable.render.text(), className: 'text-nowrap' },
                { data: 'gender', render: DataTable.render.text(), className: 'text-nowrap' },
                { data: 'dob', render: DataTable.render.text(), className: 'text-nowrap' },
                { data: 'department', render: DataTable.render.text(), className: 'text-nowrap' },
                { data: 'semester', render: DataTable.render.text(), className: 'text-center text-nowrap' },
                { data: 'cgpa', render: renderCgpaBadge, className: 'text-nowrap' },
                { data: 'city', render: DataTable.render.text(), className: 'text-nowrap' },
                {
                    data: null,
                    orderable: false,
                    searchable: false,
                    className: 'text-end text-nowrap',
                    render: function (_data, _type, row) {
                        const safeId = Number(row.id) || 0;
                        return (
                            '<div class="d-inline-flex gap-1">' +
                                `<button type="button" class="btn btn-outline-primary btn-sm btn-edit-student" data-id="${safeId}" title="Edit student" aria-label="Edit student">` +
                                    '<i class="bi bi-pencil-square"></i>' +
                                '</button>' +
                                `<button type="button" class="btn btn-outline-danger btn-sm btn-delete-student" data-id="${safeId}" title="Delete student" aria-label="Delete student">` +
                                    '<i class="bi bi-trash"></i>' +
                                '</button>' +
                            '</div>'
                        );
                    },
                },
            ],
            order: [],
            pageLength: 10,
            lengthMenu: [5, 10, 25, 50],
            language: {
                search: 'Search:',
                searchPlaceholder: 'Filter records...',
                emptyTable: 'No student records found. Click "Add Student" to create one.',
                zeroRecords: 'No matching students found.',
            },
        });

        studentsTable.on('draw.dt xhr.dt', function () {
            updateKpiCards(studentsTable);
        });
    }

    function openCreateModal() {
        $studentForm[0].reset();
        $studentForm.removeClass('was-validated');
        $('#studentId').val('');
        hideModalAlert($modalAlert, $modalAlertText);

        $('#studentModalLabel i')
            .removeClass('bi-pencil-square')
            .addClass('bi-person-plus-fill');
        $('#studentModalTitleText').text('Add Student');
        $('#saveBtnLabel').text('Save Student');

        studentModal.show();
    }

    $('#btnNavbarAdd, #btnTableAdd').on('click', openCreateModal);

    $('#btnRefreshTable').on('click', function () {
        if (!studentsTable) {
            return;
        }
        const $btn = $(this);
        $btn.prop('disabled', true);
        studentsTable.ajax.reload(function () {
            $btn.prop('disabled', false);
            showToast('Student directory refreshed.', 'success');
        }, false);
    });

    $('#btnLogout').on('click', function () {
        const $btn = $(this);
        $btn.prop('disabled', true);

        $.ajax({
            url: `${AUTH_URL}?action=logout`,
            method: 'POST',
            headers: { 'X-CSRF-Token': csrfToken },
            contentType: 'application/json',
            data: JSON.stringify({ csrf_token: csrfToken }),
            dataType: 'json',
        }).always(function () {
            window.location.replace('/login.html');
        });
    });

    $('#studentsTable tbody').on('click', '.btn-edit-student', function () {
        const $editBtn = $(this);
        const studentId = Number($editBtn.data('id'));
        if (!studentId) {
            showToast('Invalid student ID selected.', 'danger');
            return;
        }

        $editBtn.prop('disabled', true);

        $.ajax({
            url: STUDENTS_API_URL,
            method: 'GET',
            data: { action: 'get', id: studentId },
            dataType: 'json',
        })
            .done(function (res) {
                if (!res || !res.success || !res.data) {
                    showToast((res && res.message) || 'Failed to load student details.', 'danger');
                    return;
                }

                const s = res.data;
                $studentForm[0].reset();
                $studentForm.removeClass('was-validated');
                hideModalAlert($modalAlert, $modalAlertText);

                $('#studentId').val(s.id);
                $('#rollNo').val(s.roll_no);
                $('#fullName').val(s.full_name);
                $('#email').val(s.email);
                $('#phone').val(s.phone);
                $('#gender').val(s.gender);
                $('#dob').val(s.dob);
                $('#department').val(s.department);
                $('#semester').val(String(s.semester));
                $('#cgpa').val(Number(s.cgpa).toFixed(2));
                $('#city').val(s.city);

                $('#studentModalLabel i')
                    .removeClass('bi-person-plus-fill')
                    .addClass('bi-pencil-square');
                $('#studentModalTitleText').text('Edit Student');
                $('#saveBtnLabel').text('Update Student');

                studentModal.show();
            })
            .fail(function (xhr) {
                const msg = extractErrorMessage(xhr, 'Unable to fetch student details.');
                showToast(msg, 'danger');
            })
            .always(function () {
                $editBtn.prop('disabled', false);
            });
    });

    $studentForm.on('submit', function (event) {
        event.preventDefault();
        hideModalAlert($modalAlert, $modalAlertText);

        ['#rollNo', '#fullName', '#email', '#phone', '#city'].forEach(function (selector) {
            const $input = $(selector);
            $input.val($.trim($input.val()));
        });

        const formEl = $studentForm[0];
        if (!formEl.checkValidity()) {
            $studentForm.addClass('was-validated');
            return;
        }

        const studentId = $.trim($('#studentId').val());
        const isEdit = studentId !== '';
        const action = isEdit ? 'update' : 'create';

        const payload = {
            roll_no: $('#rollNo').val(),
            full_name: $('#fullName').val(),
            email: $('#email').val(),
            phone: $('#phone').val(),
            gender: $('#gender').val(),
            dob: $('#dob').val(),
            department: $('#department').val(),
            semester: $('#semester').val(),
            cgpa: $('#cgpa').val(),
            city: $('#city').val(),
        };

        if (isEdit) {
            payload.id = studentId;
        }

        const $saveBtn = $('#btnSaveStudent');
        const $saveSpinner = $('#saveSpinner');
        setButtonLoading($saveBtn, $saveSpinner, true);

        $.ajax({
            url: `${STUDENTS_API_URL}?action=${action}`,
            method: 'POST',
            headers: { 'X-CSRF-Token': csrfToken },
            contentType: 'application/json',
            data: JSON.stringify(payload),
            dataType: 'json',
        })
            .done(function (res) {
                if (!res || !res.success) {
                    showModalAlert(
                        $modalAlert,
                        $modalAlertText,
                        (res && res.message) || 'Could not save student record.'
                    );
                    return;
                }

                studentModal.hide();
                studentsTable.ajax.reload(null, false);
                showToast(
                    res.message || (isEdit ? 'Student updated successfully.' : 'Student created successfully.'),
                    'success'
                );
            })
            .fail(function (xhr) {
                const msg = extractErrorMessage(xhr, 'Failed to save student record.');
                showModalAlert($modalAlert, $modalAlertText, msg);
            })
            .always(function () {
                setButtonLoading($saveBtn, $saveSpinner, false);
            });
    });

    $('#studentsTable tbody').on('click', '.btn-delete-student', function () {
        if (!studentsTable) {
            return;
        }
        const rowData = studentsTable.row($(this).closest('tr')).data();
        if (!rowData || !rowData.id) {
            showToast('Unable to identify the selected student.', 'danger');
            return;
        }

        pendingDeleteId = Number(rowData.id);
        $('#deleteStudentName').text(rowData.full_name || '');
        $('#deleteStudentRoll').text(rowData.roll_no || '');
        hideModalAlert($deleteModalAlert, $deleteModalAlertText);

        deleteModal.show();
    });

    $('#btnConfirmDelete').on('click', function () {
        if (!pendingDeleteId) {
            return;
        }

        const $deleteBtn = $(this);
        const $deleteSpinner = $('#deleteSpinner');

        hideModalAlert($deleteModalAlert, $deleteModalAlertText);
        setButtonLoading($deleteBtn, $deleteSpinner, true);

        $.ajax({
            url: `${STUDENTS_API_URL}?action=delete`,
            method: 'POST',
            headers: { 'X-CSRF-Token': csrfToken },
            contentType: 'application/json',
            data: JSON.stringify({ id: pendingDeleteId }),
            dataType: 'json',
        })
            .done(function (res) {
                if (!res || !res.success) {
                    showModalAlert(
                        $deleteModalAlert,
                        $deleteModalAlertText,
                        (res && res.message) || 'Failed to delete student.'
                    );
                    return;
                }

                pendingDeleteId = null;
                deleteModal.hide();
                studentsTable.ajax.reload(null, false);
                showToast(res.message || 'Student deleted successfully.', 'success');
            })
            .fail(function (xhr) {
                const msg = extractErrorMessage(xhr, 'Unable to delete the student record.');
                showModalAlert($deleteModalAlert, $deleteModalAlertText, msg);
            })
            .always(function () {
                setButtonLoading($deleteBtn, $deleteSpinner, false);
            });
    });

    deleteModalEl.addEventListener('hidden.bs.modal', function () {
        pendingDeleteId = null;
        hideModalAlert($deleteModalAlert, $deleteModalAlertText);
    });

    studentModalEl.addEventListener('hidden.bs.modal', function () {
        $studentForm.removeClass('was-validated');
        hideModalAlert($modalAlert, $modalAlertText);
    });

    // Verify admin session first before revealing the dashboard
    $.ajax({
        url: `${AUTH_URL}?action=me`,
        method: 'GET',
        dataType: 'json',
    })
        .done(function (res) {
            if (!res || !res.success || !res.data || !res.data.admin) {
                window.location.replace('/login.html');
                return;
            }

            csrfToken = res.data.csrfToken || '';
            const admin = res.data.admin;
            $('#adminDisplayName').text(`${admin.full_name} (${admin.username})`);

            $('#authGateSpinner').removeClass('d-flex').addClass('d-none');
            $('#dashboardShell').removeClass('d-none').addClass('d-flex');

            initDashboardTable();
        })
        .fail(function () {
            window.location.replace('/login.html');
        });
});
