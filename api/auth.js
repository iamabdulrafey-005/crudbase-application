'use strict';

const { ensureSchema, verifyPassword } = require('./_lib/db');
const {
    sendJson,
    setSessionCookies,
    clearSessionCookies,
    getAuthenticatedSession,
    verifyCsrf,
    readRequestBody,
} = require('./_lib/auth');

module.exports = async function handler(req, res) {
    try {
        const method = (req.method || 'GET').toUpperCase();
        const url = new URL(req.url, 'http://localhost');
        const body = method === 'POST' ? await readRequestBody(req) : {};
        const action = String(url.searchParams.get('action') || body.action || '').trim().toLowerCase();

        if (!action) {
            return sendJson(res, 400, false, 'Missing action parameter.');
        }

        if (action === 'me') {
            if (method !== 'GET') {
                res.setHeader('Allow', 'GET');
                return sendJson(res, 405, false, 'Method not allowed. Use GET for this action.');
            }

            const session = getAuthenticatedSession(req);
            if (!session) {
                return sendJson(res, 401, false, 'Unauthorized. Please log in.');
            }

            return sendJson(res, 200, true, 'Authenticated.', {
                admin: {
                    id: session.id,
                    username: session.username,
                    full_name: session.full_name,
                },
                csrfToken: session.csrf,
            });
        }

        if (action === 'login') {
            if (method !== 'POST') {
                res.setHeader('Allow', 'POST');
                return sendJson(res, 405, false, 'Method not allowed. Use POST for login.');
            }

            const identifier = String(body.identifier || '').trim();
            const password = String(body.password || '');

            if (!identifier || !password) {
                return sendJson(res, 400, false, 'Please enter both username/email and password.');
            }

            const pool = await ensureSchema();
            const result = await pool.query(
                `SELECT id, username, email, full_name, password_hash
                 FROM admins
                 WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1)
                 LIMIT 1`,
                [identifier]
            );

            const admin = result.rows[0];
            if (!admin || !verifyPassword(password, admin.password_hash)) {
                return sendJson(res, 401, false, 'Invalid username/email or password.');
            }

            const csrfToken = setSessionCookies(req, res, admin);
            return sendJson(res, 200, true, 'Signed in successfully.', {
                admin: {
                    id: Number(admin.id),
                    username: admin.username,
                    full_name: admin.full_name,
                },
                csrfToken,
            });
        }

        if (action === 'logout') {
            if (method !== 'POST') {
                res.setHeader('Allow', 'POST');
                return sendJson(res, 405, false, 'Method not allowed. Use POST for logout.');
            }

            const session = getAuthenticatedSession(req);
            if (session && !verifyCsrf(req, session, body)) {
                return sendJson(res, 403, false, 'Invalid or expired CSRF token.');
            }

            clearSessionCookies(req, res);
            return sendJson(res, 200, true, 'Logged out successfully.');
        }

        return sendJson(res, 400, false, 'Unknown auth action requested.');
    } catch (err) {
        console.error('Auth API error:', err);
        return sendJson(res, err.statusCode || 500, false, err.message || 'Authentication server error.');
    }
};
