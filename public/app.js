$(function () {
    'use strict';

    const AUTH_URL = '/api/auth';
    const STUDENTS_API_URL = '/api/students';

    const GENDERS = ['Male', 'Female', 'Other'];
    const DEPARTMENTS = [
        'Computer Science',
        'Software Engineering',
        'Information Technology',
        'Data Science',
        'Cyber Security',
        'Business Administration',
    ];
    const SEMESTERS = ['1', '2', '3', '4', '5', '6', '7', '8'];

    let csrfToken = '';
    let studentsTable = null;
    let pendingDeleteId = null;

    const deleteModalEl = document.getElementById('deleteModal');
    const toastEl = document.getElementById('appToast');

    const deleteModal = new bootstrap.Modal(deleteModalEl);
    const appToast = new bootstrap.Toast(toastEl, { delay: 4000 });

    const $tableAlert = $('#tableAlert');
    const $tableAlertText = $('#tableAlertText');
    const $deleteModalAlert = $('#deleteModalAlert');
    const $deleteModalAlertText = $('#deleteModalAlertText');

    const todayIso = new Date().toISOString().split('T')[0];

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

    function showBannerAlert($box, $textEl, message) {
        $textEl.text(message);
        $box.removeClass('d-none').addClass('d-flex');
    }

    function hideBannerAlert($box, $textEl) {
        $textEl.text('');
        $box.removeClass('d-flex').addClass('d-none');
    }

    $('#btnCloseTableAlert').on('click', function () {
        hideBannerAlert($tableAlert, $tableAlertText);
    });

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

    function buildSelectOptions(items, selectedValue, placeholder) {
        let html = `<option value="">${escapeHtml(placeholder)}</option>`;
        items.forEach(function (item) {
            const selectedAttr = String(selectedValue) === String(item) ? ' selected' : '';
            html += `<option value="${escapeHtml(item)}"${selectedAttr}>${escapeHtml(item)}</option>`;
        });
        return html;
    }

    /**
     * Build inline editable <td> cells matching the exact 11 columns of #studentsTable.
     */
    function buildInlineRowCells(studentData) {
        const s = studentData || {
            roll_no: '',
            full_name: '',
            email: '',
            phone: '',
            gender: '',
            dob: '',
            department: '',
            semester: '',
            cgpa: '',
            city: '',
        };

        const formattedCgpa = s.cgpa !== '' && s.cgpa !== null && s.cgpa !== undefined
            ? Number(s.cgpa).toFixed(2)
            : '';

        return [
            `<td><input type="text" name="roll_no" class="form-control form-control-sm" size="11" maxlength="20" placeholder="CS-2025-001" value="${escapeHtml(s.roll_no)}" required></td>`,
            `<td><input type="text" name="full_name" class="form-control form-control-sm" size="18" maxlength="100" placeholder="Full Name" value="${escapeHtml(s.full_name)}" required></td>`,
            `<td><input type="email" name="email" class="form-control form-control-sm" size="22" maxlength="120" placeholder="student@qu.edu.pk" value="${escapeHtml(s.email)}" required></td>`,
            `<td><input type="tel" name="phone" class="form-control form-control-sm" size="15" maxlength="25" placeholder="+92-300-1000137" value="${escapeHtml(s.phone)}" required></td>`,
            `<td><select name="gender" class="form-select form-select-sm w-auto" required>${buildSelectOptions(GENDERS, s.gender, 'Select...')}</select></td>`,
            `<td><input type="date" name="dob" class="form-control form-control-sm" min="1900-01-01" max="${todayIso}" value="${escapeHtml(s.dob)}" required></td>`,
            `<td><select name="department" class="form-select form-select-sm w-auto" required>${buildSelectOptions(DEPARTMENTS, s.department, 'Select...')}</select></td>`,
            `<td><select name="semester" class="form-select form-select-sm w-auto" required>${buildSelectOptions(SEMESTERS, s.semester, 'Select...')}</select></td>`,
            `<td><input type="number" name="cgpa" class="form-control form-control-sm" min="0" max="4" step="0.01" placeholder="0.00" value="${escapeHtml(formattedCgpa)}" required></td>`,
            `<td><input type="text" name="city" class="form-control form-control-sm" size="12" maxlength="60" placeholder="Lahore" value="${escapeHtml(s.city)}" required></td>`,
            `<td class="text-end text-nowrap">
                <div class="d-inline-flex gap-1">
                    <button type="button" class="btn btn-success btn-sm d-inline-flex align-items-center gap-1 btn-inline-save">
                        <span class="spinner-border spinner-border-sm d-none inline-save-spinner" role="status" aria-hidden="true"></span>
                        <span>Save</span>
                    </button>
                    <button type="button" class="btn btn-outline-secondary btn-sm btn-inline-cancel">Cancel</button>
                </div>
            </td>`,
        ].join('');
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
                                `<button type="button" class="btn btn-outline-primary btn-sm btn-edit-student" data-id="${safeId}" title="Edit student inline" aria-label="Edit student">` +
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
                emptyTable: 'No student records found. Click "+ Add New Student" to add one directly in the table.',
                zeroRecords: 'No matching students found.',
            },
        });

        studentsTable.on('draw.dt xhr.dt', function () {
            updateKpiCards(studentsTable);
        });
    }

    function cancelInlineEdit($tr) {
        const originalRow = $tr.data('originalRow');
        $tr.removeAttr('data-editing-id').removeClass('table-warning');
        $tr.removeData('originalRow');
        if (originalRow && studentsTable) {
            studentsTable.row($tr).data(originalRow).draw(false);
        } else if (studentsTable) {
            studentsTable.ajax.reload(null, false);
        }
    }

    function removeInlineCreateRow() {
        const $createRow = $('#inlineCreateRow');
        if ($createRow.length) {
            $createRow.remove();
            $('#studentsTable tbody td.dt-empty').closest('tr').removeClass('d-none');
        }
    }

    function openInlineCreateRow() {
        hideBannerAlert($tableAlert, $tableAlertText);

        const $existingEdit = $('#studentsTable tbody tr[data-editing-id]');
        if ($existingEdit.length) {
            cancelInlineEdit($existingEdit);
        }

        const $existingCreate = $('#inlineCreateRow');
        if ($existingCreate.length) {
            $existingCreate.find('input[name="roll_no"]').trigger('focus');
            return;
        }

        $('#studentsTable tbody td.dt-empty').closest('tr').addClass('d-none');

        const $newRow = $('<tr>', {
            id: 'inlineCreateRow',
            class: 'table-warning',
        }).html(buildInlineRowCells(null));

        $('#studentsTable tbody').prepend($newRow);
        $newRow.find('input[name="roll_no"]').trigger('focus');
    }

    $('#btnNavbarAdd, #btnTableAdd').on('click', openInlineCreateRow);

    $('#btnRefreshTable').on('click', function () {
        if (!studentsTable) {
            return;
        }
        const $btn = $(this);
        $btn.prop('disabled', true);
        hideBannerAlert($tableAlert, $tableAlertText);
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

    function collectAndValidateInlineRow($tr) {
        const $rollNo = $tr.find('input[name="roll_no"]');
        const $fullName = $tr.find('input[name="full_name"]');
        const $email = $tr.find('input[name="email"]');
        const $phone = $tr.find('input[name="phone"]');
        const $gender = $tr.find('select[name="gender"]');
        const $dob = $tr.find('input[name="dob"]');
        const $department = $tr.find('select[name="department"]');
        const $semester = $tr.find('select[name="semester"]');
        const $cgpa = $tr.find('input[name="cgpa"]');
        const $city = $tr.find('input[name="city"]');

        [$rollNo, $fullName, $email, $phone, $gender, $dob, $department, $semester, $cgpa, $city].forEach(function ($el) {
            $el.removeClass('is-invalid is-valid');
        });

        const rollNo = $.trim($rollNo.val());
        const fullName = $.trim($fullName.val());
        const email = $.trim($email.val());
        const phone = $.trim($phone.val());
        const gender = $.trim($gender.val());
        const dob = $.trim($dob.val());
        const department = $.trim($department.val());
        const semester = $.trim($semester.val());
        const cgpa = $.trim($cgpa.val());
        const city = $.trim($city.val());

        $rollNo.val(rollNo);
        $fullName.val(fullName);
        $email.val(email);
        $phone.val(phone);
        $city.val(city);

        let firstError = null;
        function markInvalid($el, message) {
            $el.addClass('is-invalid');
            if (!firstError) {
                firstError = { $el, message };
            }
        }

        if (!rollNo || rollNo.length > 20 || !/^[A-Za-z0-9\-_/]{1,20}$/.test(rollNo)) {
            markInvalid($rollNo, 'Roll Number is required (1-20 letters, numbers, -, _, or /).');
        }
        if (fullName.length < 2 || fullName.length > 100) {
            markInvalid($fullName, 'Full Name must be between 2 and 100 characters.');
        }
        if (!email || email.length > 120 || !$email[0].checkValidity()) {
            markInvalid($email, 'Please enter a valid Email Address.');
        }
        if (phone.length < 7 || phone.length > 25 || !/^[0-9+\-\s().]{7,25}$/.test(phone)) {
            markInvalid($phone, 'Phone Number must be 7-25 valid characters.');
        }
        if (GENDERS.indexOf(gender) === -1) {
            markInvalid($gender, 'Please select a Gender.');
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || dob < '1900-01-01' || dob > todayIso) {
            markInvalid($dob, 'Please enter a valid Date of Birth (not in the future).');
        }
        if (DEPARTMENTS.indexOf(department) === -1) {
            markInvalid($department, 'Please select a Department.');
        }
        if (SEMESTERS.indexOf(semester) === -1) {
            markInvalid($semester, 'Please select a Semester (1-8).');
        }
        const numericCgpa = Number(cgpa);
        if (cgpa === '' || !/^\d+(\.\d{1,2})?$/.test(cgpa) || Number.isNaN(numericCgpa) || numericCgpa < 0 || numericCgpa > 4) {
            markInvalid($cgpa, 'CGPA must be between 0.00 and 4.00 (up to 2 decimal places).');
        }
        if (city.length < 2 || city.length > 60) {
            markInvalid($city, 'City must be between 2 and 60 characters.');
        }

        if (firstError) {
            showBannerAlert($tableAlert, $tableAlertText, firstError.message);
            firstError.$el.trigger('focus');
            return null;
        }

        return {
            roll_no: rollNo,
            full_name: fullName,
            email: email,
            phone: phone,
            gender: gender,
            dob: dob,
            department: department,
            semester: semester,
            cgpa: numericCgpa.toFixed(2),
            city: city,
        };
    }

    $('#studentsTable tbody').on('click', '.btn-edit-student', function () {
        const $editBtn = $(this);
        const $tr = $editBtn.closest('tr');
        const studentId = Number($editBtn.data('id'));
        if (!studentId) {
            showToast('Invalid student ID selected.', 'danger');
            return;
        }

        hideBannerAlert($tableAlert, $tableAlertText);
        removeInlineCreateRow();

        const $existingEdit = $('#studentsTable tbody tr[data-editing-id]');
        if ($existingEdit.length && $existingEdit[0] !== $tr[0]) {
            cancelInlineEdit($existingEdit);
        }

        const originalRow = studentsTable.row($tr).data();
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

                $tr.data('originalRow', originalRow || res.data);
                $tr.attr('data-editing-id', String(res.data.id)).addClass('table-warning');
                $tr.html(buildInlineRowCells(res.data));
                $tr.find('input[name="full_name"]').trigger('focus');
            })
            .fail(function (xhr) {
                const msg = extractErrorMessage(xhr, 'Unable to fetch student details.');
                showBannerAlert($tableAlert, $tableAlertText, msg);
                showToast(msg, 'danger');
            })
            .always(function () {
                $editBtn.prop('disabled', false);
            });
    });

    $('#studentsTable tbody').on('click', '.btn-inline-cancel', function () {
        const $tr = $(this).closest('tr');
        hideBannerAlert($tableAlert, $tableAlertText);

        if ($tr.attr('id') === 'inlineCreateRow') {
            removeInlineCreateRow();
            return;
        }

        cancelInlineEdit($tr);
    });

    $('#studentsTable tbody').on('click', '.btn-inline-save', function () {
        const $saveBtn = $(this);
        const $tr = $saveBtn.closest('tr');
        const $cancelBtn = $tr.find('.btn-inline-cancel');
        const $spinner = $saveBtn.find('.inline-save-spinner');

        hideBannerAlert($tableAlert, $tableAlertText);

        const payload = collectAndValidateInlineRow($tr);
        if (!payload) {
            return;
        }

        const editingId = $tr.attr('data-editing-id');
        const isEdit = Boolean(editingId);
        const action = isEdit ? 'update' : 'create';
        if (isEdit) {
            payload.id = editingId;
        }

        $saveBtn.prop('disabled', true);
        $cancelBtn.prop('disabled', true);
        $spinner.removeClass('d-none');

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
                    const msg = (res && res.message) || 'Could not save student record.';
                    showBannerAlert($tableAlert, $tableAlertText, msg);
                    showToast(msg, 'danger');
                    return;
                }

                hideBannerAlert($tableAlert, $tableAlertText);
                studentsTable.ajax.reload(null, false);
                showToast(
                    res.message || (isEdit ? 'Student updated successfully.' : 'Student created successfully.'),
                    'success'
                );
            })
            .fail(function (xhr) {
                const msg = extractErrorMessage(xhr, 'Failed to save student record.');
                if (msg.toLowerCase().indexOf('roll number') !== -1) {
                    $tr.find('input[name="roll_no"]').addClass('is-invalid').trigger('focus');
                } else if (msg.toLowerCase().indexOf('email') !== -1) {
                    $tr.find('input[name="email"]').addClass('is-invalid').trigger('focus');
                }
                showBannerAlert($tableAlert, $tableAlertText, msg);
                showToast(msg, 'danger');
            })
            .always(function () {
                $saveBtn.prop('disabled', false);
                $cancelBtn.prop('disabled', false);
                $spinner.addClass('d-none');
            });
    });

    $('#studentsTable tbody').on('keydown', '#inlineCreateRow input, tr[data-editing-id] input', function (event) {
        if (event.key === 'Enter') {
            event.preventDefault();
            $(this).closest('tr').find('.btn-inline-save').trigger('click');
        } else if (event.key === 'Escape') {
            event.preventDefault();
            $(this).closest('tr').find('.btn-inline-cancel').trigger('click');
        }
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
        hideBannerAlert($deleteModalAlert, $deleteModalAlertText);

        deleteModal.show();
    });

    $('#btnConfirmDelete').on('click', function () {
        if (!pendingDeleteId) {
            return;
        }

        const $deleteBtn = $(this);
        const $deleteSpinner = $('#deleteSpinner');

        hideBannerAlert($deleteModalAlert, $deleteModalAlertText);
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
                    showBannerAlert(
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
                showBannerAlert($deleteModalAlert, $deleteModalAlertText, msg);
            })
            .always(function () {
                setButtonLoading($deleteBtn, $deleteSpinner, false);
            });
    });

    deleteModalEl.addEventListener('hidden.bs.modal', function () {
        pendingDeleteId = null;
        hideBannerAlert($deleteModalAlert, $deleteModalAlertText);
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
