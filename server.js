
const session = require('express-session');
const mysqlPromise = require('mysql2/promise');
const MySQLStore = require('express-mysql-session')(session);
const express = require('express');
const db = require('./db');
const sessionDbPool = mysqlPromise.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: process.env.DB_SSL === 'true'
    ? { minVersion: 'TLSv1.2' }
    : undefined,
    waitForConnections: true,
    connectionLimit: 1,
    queueLimit: 0
});

const sessionStore = new MySQLStore({}, sessionDbPool);

const app = express();
const PORT = process.env.PORT || 3000;

// Read JSON data from webpage
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.set('trust proxy', 1);

app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60
    }
}));

// Connect frontend files from public folder
app.use(express.static('public'));

// Test MySQL connection
db.query('SELECT 1 AS test', (err, result) => {
    if (err) {
        console.log('MySQL connection failed:', err.message);
    } else {
        console.log('MySQL connected successfully!');
    }
});

const bcrypt = require('bcrypt');

// Signup route
app.post('/api/signup', async (req, res) => {
    try {
        const { name, email, roll_no, password, role } = req.body;

        // Basic validation
        if (!name || !email || !password || !role) {
            return res.status(400).json({
                message: 'Please fill all required fields.'
            });
        }

        // Public signup is for students only
        if (role !== 'student') {
            return res.status(403).json({
                message: 'Admin accounts cannot be created through signup.'
            });
        }

        if (!roll_no) {
            return res.status(400).json({
                message: 'Roll number is required.'
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                message: 'Password must be at least 6 characters.'
            });
        }

        // Encrypt password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Insert student into MySQL
        const sql = `
            INSERT INTO users (name, email, roll_no, password, role)
            VALUES (?, ?, ?, ?, ?)
        `;

        db.query(
            sql,
            [name, email, roll_no, hashedPassword, 'student'],
            (err, result) => {
                if (err) {
                    if (err.code === 'ER_DUP_ENTRY') {
                        return res.status(409).json({
                            message: 'Email or roll number already exists.'
                        });
                    }

                    return res.status(500).json({
                        message: 'Database error while registering.'
                    });
                }

                res.status(201).json({
                    message: 'Student account created successfully!'
                });
            }
        );

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: 'Server error.'
        });
    }
});


app.post('/api/login', (req, res) => {

    const { email, password, role } = req.body;

    if (!email || !password || !role) {
        return res.status(400).json({
            message: 'Please fill all fields.'
        });
    }

    if (!['student', 'admin'].includes(role)) {
        return res.status(400).json({
            message: 'Invalid account type.'
        });
    }

    const sql = 'SELECT * FROM users WHERE email = ? AND role = ?';

    db.query(sql, [email, role], async (err, results) => {

        if (err) {
            console.error(err);
            return res.status(500).json({
                message: 'Database error.'
            });
        }

        if (results.length === 0) {
            return res.status(401).json({
                message: 'Invalid email, password or account type.'
            });
        }

        const user = results[0];

        const passwordMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: 'Invalid email, password or account type.'
            });
        }

        // Save user information in session
        req.session.user = {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role
        };

        res.json({
            message: 'Login successful!',
            role: user.role
        });
    });
});


function requireStudent(req, res, next) {
    if (!req.session.user || req.session.user.role !== 'student') {
        return res.status(401).json({
            message: 'Please log in as a student.'
        });
    }

    next();
}

// Get student profile
app.get('/api/student/me', requireStudent, (req, res) => {
    res.json(req.session.user);
});

// Get department notices
app.get('/api/student/notices', requireStudent, (req, res) => {
    db.query(
        'SELECT * FROM notices ORDER BY created_at DESC',
        (err, results) => {
            if (err) {
                return res.status(500).json({
                    message: 'Unable to fetch notices.'
                });
            }

            res.json(results);
        }
    );
});

// Get examination schedule
app.get('/api/student/exams', requireStudent, (req, res) => {
    db.query(
        'SELECT * FROM exams ORDER BY exam_date ASC',
        (err, results) => {
            if (err) {
                return res.status(500).json({
                    message: 'Unable to fetch exams.'
                });
            }

            res.json(results);
        }
    );
});

// Student logout
app.post('/api/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) {
            return res.status(500).json({
                message: 'Logout failed.'
            });
        }

        res.clearCookie('connect.sid');
        res.json({ message: 'Logged out successfully.' });
    });
});
// Admin authentication middleware
function requireAdmin(req, res, next) {
    if (!req.session.user || req.session.user.role !== 'admin') {
        return res.status(401).json({
            message: 'Admin login required.'
        });
    }

    next();
}

// Get all registered students
app.get('/api/admin/students', requireAdmin, (req, res) => {
    db.query(
        "SELECT id, name, email, roll_no, created_at FROM users WHERE role = 'student' ORDER BY id DESC",
        (err, results) => {
            if (err) {
                return res.status(500).json({
                    message: 'Unable to fetch students.'
                });
            }

            res.json(results);
        }
    );
});
// Admin: Post a new notice
app.post('/api/admin/notices', requireAdmin, (req, res) => {
    const { title, message } = req.body;

    if (!title || !message) {
        return res.status(400).json({
            message: 'Title and message are required.'
        });
    }

    const postedBy = req.session.user.id;

    db.query(
        'INSERT INTO notices (title, message, posted_by) VALUES (?, ?, ?)',
        [title, message, postedBy],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    message: 'Unable to post notice.'
                });
            }

            res.json({
                message: 'Notice posted successfully!'
            });
        }
    );
});

// Admin: Add examination schedule
app.post('/api/admin/exams', requireAdmin, (req, res) => {
    const { subject, exam_date, exam_time, room, details } = req.body;

    if (!subject || !exam_date) {
        return res.status(400).json({
            message: 'Subject and exam date are required.'
        });
    }

    db.query(
        'INSERT INTO exams (subject, exam_date, exam_time, room, details) VALUES (?, ?, ?, ?, ?)',
        [subject, exam_date, exam_time || null, room || null, details || null],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    message: 'Unable to add examination.'
                });
            }

            res.json({
                message: 'Examination schedule added successfully!'
            });
        }
    );
});

// Public API: Get latest department notices
app.get('/api/public/notices', (req, res) => {

    db.query(
        'SELECT title, message, created_at FROM notices ORDER BY created_at DESC',
        (err, results) => {

            if (err) {
                return res.status(500).json({
                    message: 'Unable to fetch notices.'
                });
            }

            res.json(results);
        }
    );

});

// Admin: Post Department Achievement
app.post('/api/admin/achievements', requireAdmin, (req, res) => {

    const { title, description, achievement_date } = req.body;

    if (!title || !description) {
        return res.status(400).json({
            message: 'Title and description are required.'
        });
    }

    const postedBy = req.session.user.id;

    db.query(
        'INSERT INTO achievements (title, description, achievement_date, posted_by) VALUES (?, ?, ?, ?)',
        [title, description, achievement_date || null, postedBy],
        (err, result) => {

            if (err) {
                return res.status(500).json({
                    message: 'Unable to post achievement.'
                });
            }

            res.json({
                message: 'Achievement posted successfully!'
            });

        }
    );

});

// Public API: Get Department Achievements
app.get('/api/public/achievements', (req, res) => {

    db.query(
        'SELECT title, description, achievement_date, created_at FROM achievements ORDER BY created_at DESC',
        (err, results) => {

            if (err) {
                return res.status(500).json({
                    message: 'Unable to fetch achievements.'
                });
            }

            res.json(results);

        }
    );

});

// Admin: Get all notices
app.get('/api/admin/notices', requireAdmin, (req, res) => {
    db.query(
        'SELECT * FROM notices ORDER BY created_at DESC',
        (err, results) => {
            if (err) {
                return res.status(500).json({
                    message: 'Unable to fetch notices.'
                });
            }
            res.json(results);
        }
    );
});

// Admin: Edit a notice
app.put('/api/admin/notices/:id', requireAdmin, (req, res) => {
    const { title, message } = req.body;
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0 || !title || !message) {
        return res.status(400).json({
            message: 'Valid notice ID, title and message are required.'
        });
    }

    db.query(
        'UPDATE notices SET title = ?, message = ? WHERE id = ?',
        [title, message, id],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    message: 'Unable to update notice.'
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: 'Notice not found.'
                });
            }

            res.json({ message: 'Notice updated successfully!' });
        }
    );
});

// Admin: Delete a notice
app.delete('/api/admin/notices/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            message: 'Invalid notice ID.'
        });
    }

    db.query(
        'DELETE FROM notices WHERE id = ?',
        [id],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    message: 'Unable to delete notice.'
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: 'Notice not found.'
                });
            }

            res.json({ message: 'Notice deleted successfully!' });
        }
    );
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

