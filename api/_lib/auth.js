'use strict';

const crypto = require('crypto');
const { getDatabaseUrl } = require('./db');

const SESSION_COOKIE = 'sms_admin_session';
const CSRF_COOKIE = 'sms_csrf_token';

function getSigningSecret() {
    if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim() !== '') {
        return process.env.SESSION_SECRET.trim();
    }
    const seed = getDatabaseUrl() || 'local-dev-fallback-secret-change-me';
    return crypto.createHash('sha256').update(`sms-session:${seed}`).digest('hex');
}

function sendJson(res, statusCode, success, message, data = null) {
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(JSON.stringify({ success, message, data }));
}

function parseCookies(req) {
    const header = req.headers.cookie || '';
    const cookies = {};
    if (!header) {
        return cookies;
    }

    for (const pair of header.split(';')) {
        const idx = pair.indexOf('=');
        if (idx === -1) {
            continue;
        }
        const key = pair.slice(0, idx).trim();
        const val = pair.slice(idx + 1).trim();
        if (key) {
            try {
                cookies[key] = decodeURIComponent(val);
            } catch (_e) {
                cookies[key] = val;
            }
        }
    }
    return cookies;
}

function isHttpsRequest(req) {
    const proto = req.headers['x-forwarded-proto'];
    if (typeof proto === 'string') {
        return proto.split(',')[0].trim().toLowerCase() === 'https';
    }
    return Boolean(req.socket && req.socket.encrypted);
}

function signPayload(payloadObj) {
    const encoded = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
    const sig = crypto
        .createHmac('sha256', getSigningSecret())
        .update(encoded)
        .digest('base64url');
    return `${encoded}.${sig}`;
}

function verifySignedToken(token) {
    if (typeof token !== 'string' || !token.includes('.')) {
        return null;
    }
    const parts = token.split('.');
    if (parts.length !== 2) {
        return null;
    }

    const [encoded, providedSig] = parts;
    const expectedSig = crypto
        .createHmac('sha256', getSigningSecret())
        .update(encoded)
        .digest('base64url');

    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
        return null;
    }

    try {
        const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
        if (!payload || typeof payload !== 'object') {
            return null;
        }
        if (typeof payload.exp !== 'number' || Date.now() > payload.exp) {
            return null;
        }
        return payload;
    } catch (_e) {
        return null;
    }
}

function buildCookieString(name, value, options) {
    const parts = [`${name}=${encodeURIComponent(value)}`];
    parts.push(`Path=${options.path || '/'}`);
    if (typeof options.maxAge === 'number') {
        parts.push(`Max-Age=${options.maxAge}`);
    }
    if (options.httpOnly) {
        parts.push('HttpOnly');
    }
    if (options.sameSite) {
        parts.push(`SameSite=${options.sameSite}`);
    }
    if (options.secure) {
        parts.push('Secure');
    }
    return parts.join('; ');
}

function setSessionCookies(req, res, admin) {
    const secure = isHttpsRequest(req);
    const csrfToken = crypto.randomBytes(32).toString('hex');
    const sessionPayload = {
        id: Number(admin.id),
        username: String(admin.username),
        full_name: String(admin.full_name),
        csrf: csrfToken,
        exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
    };

    const signedSession = signPayload(sessionPayload);

    res.setHeader('Set-Cookie', [
        buildCookieString(SESSION_COOKIE, signedSession, {
            path: '/',
            maxAge: 60 * 60 * 12,
            httpOnly: true,
            sameSite: 'Lax',
            secure,
        }),
        buildCookieString(CSRF_COOKIE, csrfToken, {
            path: '/',
            maxAge: 60 * 60 * 12,
            httpOnly: false,
            sameSite: 'Lax',
            secure,
        }),
    ]);

    return csrfToken;
}

function clearSessionCookies(req, res) {
    const secure = isHttpsRequest(req);
    res.setHeader('Set-Cookie', [
        buildCookieString(SESSION_COOKIE, '', {
            path: '/',
            maxAge: 0,
            httpOnly: true,
            sameSite: 'Lax',
            secure,
        }),
        buildCookieString(CSRF_COOKIE, '', {
            path: '/',
            maxAge: 0,
            httpOnly: false,
            sameSite: 'Lax',
            secure,
        }),
    ]);
}

function getAuthenticatedSession(req) {
    const cookies = parseCookies(req);
    const session = verifySignedToken(cookies[SESSION_COOKIE]);
    if (!session || !session.id) {
        return null;
    }
    return session;
}

function verifyCsrf(req, session, body) {
    const headerToken = req.headers['x-csrf-token'];
    const bodyToken = body && typeof body.csrf_token === 'string' ? body.csrf_token : '';
    const submitted = typeof headerToken === 'string' && headerToken !== '' ? headerToken : bodyToken;

    if (!submitted || typeof session.csrf !== 'string' || session.csrf === '') {
        return false;
    }

    const subBuf = Buffer.from(submitted, 'utf8');
    const expBuf = Buffer.from(session.csrf, 'utf8');
    return subBuf.length === expBuf.length && crypto.timingSafeEqual(subBuf, expBuf);
}

async function readRequestBody(req) {
    if (req.body && typeof req.body === 'object') {
        return req.body;
    }

    const chunks = [];
    for await (const chunk of req) {
        chunks.push(chunk);
    }
    const raw = Buffer.concat(chunks).toString('utf8').trim();
    if (!raw) {
        return {};
    }

    const contentType = (req.headers['content-type'] || '').toLowerCase();
    if (contentType.includes('application/json')) {
        try {
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === 'object' ? parsed : {};
        } catch (_e) {
            return {};
        }
    }

    const params = new URLSearchParams(raw);
    const result = {};
    for (const [k, v] of params.entries()) {
        result[k] = v;
    }
    return result;
}

module.exports = {
    sendJson,
    setSessionCookies,
    clearSessionCookies,
    getAuthenticatedSession,
    verifyCsrf,
    readRequestBody,
};
