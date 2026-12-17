'use strict';

const crypto = require('crypto');
const { Pool, types } = require('pg');

// Keep Postgres DATE (OID 1082) as raw YYYY-MM-DD string without UTC timezone shifts
types.setTypeParser(1082, (val) => val);

let pool = null;
let schemaPromise = null;

function getDatabaseUrl() {
    const candidates = [
        process.env.DATABASE_URL,
        process.env.DATABASE_URL_UNPOOLED,
        process.env.POSTGRES_URL,
        process.env.POSTGRES_URL_NON_POOLING,
        process.env.POSTGRES_PRISMA_URL,
        process.env.STORAGE_DATABASE_URL,
        process.env.STORAGE_DATABASE_URL_UNPOOLED,
        process.env.STORAGE_POSTGRES_URL,
        process.env.STORAGE_URL,
        process.env.NEON_DATABASE_URL,
    ];

    for (const value of candidates) {
        if (typeof value === 'string' && value.trim() !== '') {
            return value.trim();
        }
    }

    for (const key of Object.keys(process.env)) {
        if (/^(DATABASE_URL|POSTGRES_URL|.*_(DATABASE_URL|DATABASE_URL_UNPOOLED|POSTGRES_URL|POSTGRES_URL_NON_POOLING))$/i.test(key)) {
            const val = process.env[key];
            if (typeof val === 'string' && val.trim() !== '') {
                return val.trim();
            }
        }
    }

    const pgHost = process.env.PGHOST || process.env.STORAGE_PGHOST;
    const pgUser = process.env.PGUSER || process.env.STORAGE_PGUSER;
    const pgPass = process.env.PGPASSWORD || process.env.STORAGE_PGPASSWORD;
    const pgDb = process.env.PGDATABASE || process.env.STORAGE_PGDATABASE;
    if (pgHost && pgUser && pgPass && pgDb) {
        return `postgresql://${encodeURIComponent(pgUser)}:${encodeURIComponent(pgPass)}@${pgHost}/${encodeURIComponent(pgDb)}?sslmode=require`;
    }

    return '';
}

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
    if (typeof storedHash !== 'string' || !storedHash.startsWith('scrypt:')) {
        return false;
    }
    const parts = storedHash.split(':');
    if (parts.length !== 3) {
        return false;
    }
    const salt = parts[1];
    const expectedHex = parts[2];
    const actualBuf = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (actualBuf.length !== expectedBuf.length) {
        return false;
    }
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function getPool() {
    if (pool) {
        return pool;
    }

    const connectionString = getDatabaseUrl();
    if (!connectionString) {
        const dbKeys = Object.keys(process.env).filter((k) => /(DATABASE|POSTGRES|NEON|PG|STORAGE)/i.test(k));
        const keyInfo = dbKeys.length > 0 ? ` Found env keys: ${dbKeys.join(', ')}.` : ' No database env keys found on this deployment.';
        const err = new Error(
            `Neon Postgres connection string missing.${keyInfo} Connect neon-orange-drum to Production in Vercel Storage and Redeploy.`
        );
        err.statusCode = 500;
        throw err;
    }

    const isLocal = /localhost|127\.0\.0\.1/i.test(connectionString);

    pool = new Pool({
        connectionString,
        max: 5,
        ssl: isLocal ? false : { rejectUnauthorized: false },
    });

    return pool;
}

async function seedAdmins(client) {
    const defaultAdmins = [
        {
            username: 'admin',
            email: 'admin@example.edu',
            fullName: 'System Administrator',
            password: 'Admin@12345',
        },
        {
            username: '24l-0043',
            email: '24l-0043@qu.edu.pk',
            fullName: 'Admin (24l-0043)',
            password: 'websitemaker',
        },
    ];

    for (const account of defaultAdmins) {
        const existing = await client.query(
            'SELECT id FROM admins WHERE username = $1 OR email = $2 LIMIT 1',
            [account.username, account.email]
        );
        if (existing.rows.length === 0) {
            await client.query(
                `INSERT INTO admins (username, email, full_name, password_hash)
                 VALUES ($1, $2, $3, $4)
                 ON CONFLICT DO NOTHING`,
                [account.username, account.email, account.fullName, hashPassword(account.password)]
            );
        }
    }
}

async function seedFiftyStudentsOnce(client) {
    const metaRes = await client.query(
        'SELECT meta_value FROM app_meta WHERE meta_key = $1 LIMIT 1',
        ['seeded_50_students']
    );
    if (metaRes.rows.length > 0) {
        return;
    }

    const firstNames = [
        'Aarav', 'Ayesha', 'Bilal', 'Clara', 'Danish', 'Elena', 'Farhan', 'Grace', 'Hamza', 'Hira',
        'Ibrahim', 'Jade', 'Kamran', 'Laila', 'Maya', 'Nadia', 'Omar', 'Priya', 'Qasim', 'Rania',
        'Saad', 'Sara', 'Tariq', 'Umaima', 'Usman', 'Vera', 'Waleed', 'Yasmin', 'Zain', 'Zara',
        'Ali', 'Amna', 'Daniyal', 'Eman', 'Faisal', 'Hania', 'Imran', 'Kiran', 'Liam', 'Maham',
        'Noah', 'Rida', 'Salman', 'Sana', 'Taha', 'Umer', 'Wajiha', 'Yousuf', 'Zoya', 'Zeeshan',
    ];
    const lastNames = [
        'Qureshi', 'Khan', 'Ahmed', 'Sharma', 'Lin', 'Al-Mansoor', 'Patel', 'Malik', 'Raza', 'Siddiqui',
        'Chaudhry', 'Sheikh', 'Farooq', 'Butt', 'Javed', 'Iqbal', 'Hassan', 'Tariq', 'Akram', 'Mirza',
        'OConnor', 'Alvarez', 'Brooks', 'Taylor', 'Nawaz', 'Aslam', 'Rehman', 'Zafar', 'Bhatti', 'Baig',
        'Kiani', 'Gillani', 'Abbasi', 'Mansoor', 'Nadeem', 'Saleem', 'Rashid', 'Saeed', 'Anwar', 'Ashraf',
        'Mahmood', 'Khalid', 'Hussain', 'Waheed', 'Awan', 'Rizvi', 'Shaheen', 'Jamil', 'Mughal', 'Dar',
    ];
    const departments = [
        ['Computer Science', 'CS'],
        ['Software Engineering', 'SE'],
        ['Information Technology', 'IT'],
        ['Data Science', 'DS'],
        ['Cyber Security', 'CY'],
        ['Business Administration', 'BA'],
    ];
    const genders = ['Male', 'Female', 'Other'];
    const cities = [
        'Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad',
        'Multan', 'Peshawar', 'Quetta', 'Sialkot', 'Hyderabad',
    ];
    const cgpas = [
        3.92, 3.85, 3.74, 3.68, 3.55, 3.42, 3.31, 3.19, 3.05, 2.94,
        2.82, 2.71, 2.58, 2.44, 2.31, 2.18, 2.05, 1.92, 1.78, 3.61,
    ];

    await client.query('BEGIN');
    try {
        for (let i = 1; i <= 50; i += 1) {
            const deptInfo = departments[(i - 1) % departments.length];
            const year = 2022 + ((i - 1) % 4);
            const rollNo = `${deptInfo[1]}-${year}-${String(i).padStart(3, '0')}`;
            const first = firstNames[i - 1];
            const last = lastNames[i - 1];
            const fullName = `${first} ${last}`;
            const slug = `${first}${last}`.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
            const email = `${slug}.${String(i).padStart(2, '0')}@qu.edu.pk`;
            const phone = `+92-300-${String(1000000 + i * 137).padStart(7, '0')}`;
            const gender = i % 15 === 0 ? genders[2] : genders[(i - 1) % 2];
            const birthYear = 2001 + ((i - 1) % 6);
            const birthMonth = 1 + ((i - 1) % 12);
            const birthDay = 1 + ((i * 3) % 28);
            const dob = `${birthYear}-${String(birthMonth).padStart(2, '0')}-${String(birthDay).padStart(2, '0')}`;
            const semester = 1 + ((i - 1) % 8);
            const cgpa = cgpas[(i - 1) % cgpas.length].toFixed(2);
            const city = cities[(i - 1) % cities.length];

            await client.query(
                `INSERT INTO students
                 (roll_no, full_name, email, phone, gender, dob, department, semester, cgpa, city)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                 ON CONFLICT DO NOTHING`,
                [rollNo, fullName, email, phone, gender, dob, deptInfo[0], semester, cgpa, city]
            );
        }

        await client.query(
            `INSERT INTO app_meta (meta_key, meta_value)
             VALUES ($1, $2)
             ON CONFLICT (meta_key) DO NOTHING`,
            ['seeded_50_students', '1']
        );

        await client.query('COMMIT');
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    }
}

async function ensureSchema() {
    const db = getPool();
    if (!schemaPromise) {
        schemaPromise = (async () => {
            const client = await db.connect();
            try {
                await client.query(`
                    CREATE TABLE IF NOT EXISTS admins (
                        id SERIAL PRIMARY KEY,
                        username VARCHAR(50) NOT NULL UNIQUE,
                        email VARCHAR(120) NOT NULL UNIQUE,
                        full_name VARCHAR(100) NOT NULL,
                        password_hash VARCHAR(255) NOT NULL,
                        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    )
                `);

                await client.query(`
                    CREATE TABLE IF NOT EXISTS students (
                        id SERIAL PRIMARY KEY,
                        roll_no VARCHAR(20) NOT NULL UNIQUE,
                        full_name VARCHAR(100) NOT NULL,
                        email VARCHAR(120) NOT NULL UNIQUE,
                        phone VARCHAR(25) NOT NULL,
                        gender VARCHAR(10) NOT NULL CHECK (gender IN ('Male', 'Female', 'Other')),
                        dob DATE NOT NULL,
                        department VARCHAR(60) NOT NULL,
                        semester SMALLINT NOT NULL CHECK (semester BETWEEN 1 AND 8),
                        cgpa NUMERIC(3,2) NOT NULL CHECK (cgpa BETWEEN 0.00 AND 4.00),
                        city VARCHAR(60) NOT NULL,
                        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    )
                `);

                await client.query(
                    'CREATE INDEX IF NOT EXISTS idx_students_department ON students (department)'
                );

                await client.query(`
                    CREATE TABLE IF NOT EXISTS app_meta (
                        meta_key VARCHAR(64) PRIMARY KEY,
                        meta_value VARCHAR(64) NOT NULL
                    )
                `);

                await seedAdmins(client);
                await seedFiftyStudentsOnce(client);
            } finally {
                client.release();
            }
        })().catch((err) => {
            schemaPromise = null;
            throw err;
        });
    }

    await schemaPromise;
    return db;
}

module.exports = {
    ensureSchema,
    getDatabaseUrl,
    hashPassword,
    verifyPassword,
};
