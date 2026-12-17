'use strict';

const { ensureSchema } = require('./_lib/db');
const {
    sendJson,
    getAuthenticatedSession,
    verifyCsrf,
    readRequestBody,
} = require('./_lib/auth');

const ALLOWED_GENDERS = ['Male', 'Female', 'Other'];
const ALLOWED_DEPARTMENTS = [
    'Computer Science',
    'Software Engineering',
    'Information Technology',
    'Data Science',
    'Cyber Security',
    'Business Administration',
];

function parsePositiveId(rawId) {
    if (rawId === null || rawId === undefined || rawId === '') {
        return null;
    }
    const str = String(rawId).trim();
    if (!/^\d+$/.test(str)) {
        return null;
    }
    const num = Number(str);
    return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function isValidCalendarDate(dob) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
        return false;
    }
    const [year, month, day] = dob.split('-').map(Number);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (
        dt.getUTCFullYear() !== year ||
        dt.getUTCMonth() !== month - 1 ||
        dt.getUTCDate() !== day
    ) {
        return false;
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    return dob >= '1900-01-01' && dob <= todayStr;
}

function validateStudentInput(input) {
    const errors = {};
    const clean = {};

    const rollNo = String(input.roll_no || '').trim();
    if (!rollNo) {
        errors.roll_no = 'Roll Number is required.';
    } else if (rollNo.length > 20 || !/^[A-Za-z0-9\-_/]{1,20}$/.test(rollNo)) {
        errors.roll_no = 'Roll Number must be 1-20 characters (letters, numbers, -, _, or /).';
    } else {
        clean.roll_no = rollNo;
    }

    const fullName = String(input.full_name || '').trim();
    if (!fullName || fullName.length < 2 || fullName.length > 100) {
        errors.full_name = 'Full Name must be between 2 and 100 characters.';
    } else {
        clean.full_name = fullName;
    }

    const email = String(input.email || '').trim();
    if (!email || email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.email = 'Please enter a valid email address (max 120 characters).';
    } else {
        clean.email = email;
    }

    const phone = String(input.phone || '').trim();
    if (!phone || phone.length < 7 || phone.length > 25 || !/^[0-9+\-\s().]{7,25}$/.test(phone)) {
        errors.phone = 'Phone number must be 7-25 valid characters.';
    } else {
        clean.phone = phone;
    }

    const gender = String(input.gender || '').trim();
    if (!ALLOWED_GENDERS.includes(gender)) {
        errors.gender = 'Gender must be Male, Female, or Other.';
    } else {
        clean.gender = gender;
    }

    const dob = String(input.dob || '').trim();
    if (!isValidCalendarDate(dob)) {
        errors.dob = 'Date of Birth must be a valid YYYY-MM-DD date between 1900-01-01 and today.';
    } else {
        clean.dob = dob;
    }

    const department = String(input.department || '').trim();
    if (!ALLOWED_DEPARTMENTS.includes(department)) {
        errors.department = 'Please select a valid department.';
    } else {
        clean.department = department;
    }

    const semesterStr = String(input.semester || '').trim();
    const semester = /^\d+$/.test(semesterStr) ? Number(semesterStr) : NaN;
    if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
        errors.semester = 'Semester must be a whole number between 1 and 8.';
    } else {
        clean.semester = semester;
    }

    const cgpaStr = String(input.cgpa || '').trim();
    const cgpaNum = Number(cgpaStr);
    if (!cgpaStr || !/^\d+(\.\d{1,2})?$/.test(cgpaStr) || Number.isNaN(cgpaNum) || cgpaNum < 0 || cgpaNum > 4) {
        errors.cgpa = 'CGPA must be a number between 0.00 and 4.00 (up to 2 decimal places).';
    } else {
        clean.cgpa = cgpaNum.toFixed(2);
    }

    const city = String(input.city || '').trim();
    if (!city || city.length < 2 || city.length > 60) {
        errors.city = 'City must be between 2 and 60 characters.';
    } else {
        clean.city = city;
    }

    return { errors, clean };
}

async function findDuplicateConflict(pool, rollNo, email, excludeId = null) {
    let sql = 'SELECT roll_no, email FROM students WHERE (LOWER(roll_no) = LOWER($1) OR LOWER(email) = LOWER($2))';
    const params = [rollNo, email];

    if (excludeId !== null) {
        sql += ' AND id != $3';
        params.push(excludeId);
    }

    sql += ' LIMIT 1';
    const res = await pool.query(sql, params);
    const existing = res.rows[0];
    if (!existing) {
        return null;
    }

    const rollConflict = existing.roll_no.toLowerCase() === rollNo.toLowerCase();
    const emailConflict = existing.email.toLowerCase() === email.toLowerCase();

    if (rollConflict && emailConflict) {
        return 'Both Roll Number and Email already belong to another student.';
    }
    if (rollConflict) {
        return 'A student with this Roll Number already exists.';
    }
    return 'A student with this Email address already exists.';
}

async function fetchStudentById(pool, id) {
    const res = await pool.query(
        `SELECT id, roll_no, full_name, email, phone, gender,
                TO_CHAR(dob, 'YYYY-MM-DD') AS dob,
                department, semester, cgpa::text AS cgpa, city, created_at, updated_at
         FROM students
         WHERE id = $1
         LIMIT 1`,
        [id]
    );
    return res.rows[0] || null;
}

module.exports = async function handler(req, res) {
    try {
        const session = getAuthenticatedSession(req);
        if (!session) {
            return sendJson(res, 401, false, 'Unauthorized. Please log in.');
        }

        const method = (req.method || 'GET').toUpperCase();
        const url = new URL(req.url, 'http://localhost');
        const body = method === 'POST' ? await readRequestBody(req) : {};
        const action = String(url.searchParams.get('action') || body.action || '').trim().toLowerCase();

        if (!action) {
            return sendJson(res, 400, false, 'Missing API action parameter.');
        }

        const getActions = ['list', 'get'];
        const postActions = ['create', 'update', 'delete'];

        if (getActions.includes(action)) {
            if (method !== 'GET') {
                res.setHeader('Allow', 'GET');
                return sendJson(res, 405, false, 'Method not allowed. Use GET for this action.');
            }
        } else if (postActions.includes(action)) {
            if (method !== 'POST') {
                res.setHeader('Allow', 'POST');
                return sendJson(res, 405, false, 'Method not allowed. Use POST for this action.');
            }
            if (!verifyCsrf(req, session, body)) {
                return sendJson(res, 403, false, 'Invalid or expired CSRF token. Please refresh the page.');
            }
        } else {
            return sendJson(res, 400, false, 'Unknown API action requested.');
        }

        const pool = await ensureSchema();

        if (action === 'list') {
            const result = await pool.query(
                `SELECT id, roll_no, full_name, email, phone, gender,
                        TO_CHAR(dob, 'YYYY-MM-DD') AS dob,
                        department, semester, cgpa::text AS cgpa, city, created_at, updated_at
                 FROM students
                 ORDER BY id DESC`
            );
            return sendJson(res, 200, true, 'Students loaded successfully.', result.rows);
        }

        if (action === 'get') {
            const id = parsePositiveId(url.searchParams.get('id'));
            if (!id) {
                return sendJson(res, 400, false, 'A valid positive student ID is required.');
            }
            const student = await fetchStudentById(pool, id);
            if (!student) {
                return sendJson(res, 404, false, 'Student record not found.');
            }
            return sendJson(res, 200, true, 'Student details retrieved successfully.', student);
        }

        if (action === 'create') {
            const { errors, clean } = validateStudentInput(body);
            const errorValues = Object.values(errors);
            if (errorValues.length > 0) {
                return sendJson(res, 400, false, errorValues[0], { errors });
            }

            const conflict = await findDuplicateConflict(pool, clean.roll_no, clean.email);
            if (conflict) {
                return sendJson(res, 409, false, conflict);
            }

            const insertRes = await pool.query(
                `INSERT INTO students (roll_no, full_name, email, phone, gender, dob, department, semester, cgpa, city)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                 RETURNING id`,
                [
                    clean.roll_no,
                    clean.full_name,
                    clean.email,
                    clean.phone,
                    clean.gender,
                    clean.dob,
                    clean.department,
                    clean.semester,
                    clean.cgpa,
                    clean.city,
                ]
            );

            const created = await fetchStudentById(pool, insertRes.rows[0].id);
            return sendJson(res, 201, true, 'Student created successfully.', created);
        }

        if (action === 'update') {
            const id = parsePositiveId(body.id !== undefined ? body.id : url.searchParams.get('id'));
            if (!id) {
                return sendJson(res, 400, false, 'A valid positive student ID is required.');
            }

            const { errors, clean } = validateStudentInput(body);
            const errorValues = Object.values(errors);
            if (errorValues.length > 0) {
                return sendJson(res, 400, false, errorValues[0], { errors });
            }

            const existing = await fetchStudentById(pool, id);
            if (!existing) {
                return sendJson(res, 404, false, 'Student record not found.');
            }

            const conflict = await findDuplicateConflict(pool, clean.roll_no, clean.email, id);
            if (conflict) {
                return sendJson(res, 409, false, conflict);
            }

            await pool.query(
                `UPDATE students
                 SET roll_no = $1,
                     full_name = $2,
                     email = $3,
                     phone = $4,
                     gender = $5,
                     dob = $6,
                     department = $7,
                     semester = $8,
                     cgpa = $9,
                     city = $10,
                     updated_at = NOW()
                 WHERE id = $11`,
                [
                    clean.roll_no,
                    clean.full_name,
                    clean.email,
                    clean.phone,
                    clean.gender,
                    clean.dob,
                    clean.department,
                    clean.semester,
                    clean.cgpa,
                    clean.city,
                    id,
                ]
            );

            const updated = await fetchStudentById(pool, id);
            return sendJson(res, 200, true, 'Student updated successfully.', updated);
        }

        if (action === 'delete') {
            const id = parsePositiveId(body.id !== undefined ? body.id : url.searchParams.get('id'));
            if (!id) {
                return sendJson(res, 400, false, 'A valid positive student ID is required.');
            }

            const existing = await fetchStudentById(pool, id);
            if (!existing) {
                return sendJson(res, 404, false, 'Student record not found.');
            }

            await pool.query('DELETE FROM students WHERE id = $1', [id]);
            return sendJson(res, 200, true, 'Student deleted successfully.', { id });
        }
    } catch (err) {
        if (err && err.code === '23505') {
            const detail = String(err.detail || err.message || '');
            if (detail.toLowerCase().includes('roll_no')) {
                return sendJson(res, 409, false, 'A student with this Roll Number already exists.');
            }
            if (detail.toLowerCase().includes('email')) {
                return sendJson(res, 409, false, 'A student with this Email address already exists.');
            }
            return sendJson(res, 409, false, 'Duplicate Roll Number or Email detected.');
        }

        console.error('Students API error:', err);
        return sendJson(res, err.statusCode || 500, false, err.message || 'Database server error.');
    }
};
