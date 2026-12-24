const path = require('path');
const dotenv = require('dotenv');
const express = require('express');
const session = require('express-session');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { auth } = require('express-oauth2-jwt-bearer');

dotenv.config({ path: path.join(__dirname, '.env') });

const REQUIRED_ENV = [
    'SESSION_SECRET',
    'AUTH0_AUDIENCE',
    'AUTH0_ISSUER_BASE_URL',
    'DEMO_ADMIN_EMAIL',
    'DEMO_ADMIN_PASSWORD',
    'DEMO_USER_EMAIL',
    'DEMO_USER_PASSWORD',
    'DEMO_USER2_EMAIL',
    'DEMO_USER2_PASSWORD'
];

const missingEnv = REQUIRED_ENV.filter((name) => !process.env[name]);
if (missingEnv.length > 0) {
    console.error(`Missing required environment variables: ${missingEnv.join(', ')}`);
    console.error('Copy backend/.env.example to backend/.env and fill in the values.');
    process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 5000;
const BCRYPT_ROUNDS = 10;

const checkJwt = auth({
    audience: process.env.AUTH0_AUDIENCE,
    issuerBaseURL: process.env.AUTH0_ISSUER_BASE_URL,
    tokenSigningAlg: 'RS256'
});

app.use(cors({
    origin: 'http://localhost:3000',
    credentials: true
}));
app.use(express.json());
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false, // set to true if using https
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

function hashPassword(plainPassword) {
    return bcrypt.hashSync(plainPassword, BCRYPT_ROUNDS);
}

// In-memory demo users. Passwords are loaded from environment variables and stored as bcrypt hashes.
const users = [
    {
        email: process.env.DEMO_ADMIN_EMAIL,
        passwordHash: hashPassword(process.env.DEMO_ADMIN_PASSWORD),
        role: 'admin',
        internal: true
    },
    {
        email: process.env.DEMO_USER_EMAIL,
        passwordHash: hashPassword(process.env.DEMO_USER_PASSWORD),
        role: 'user',
        internal: true
    },
    {
        email: process.env.DEMO_USER2_EMAIL,
        passwordHash: hashPassword(process.env.DEMO_USER2_PASSWORD),
        role: 'user',
        internal: true
    }
];

app.post('/api/login', (req, res) => {
    const { email, password } = req.body;

    const user = users.find(u => u.email === email && u.internal);
    if (!user || !password || !bcrypt.compareSync(password, user.passwordHash)) {
        return res.status(401).json({ message: 'Invalid credentials' });
    }

    req.session.user = {
        email: user.email,
        role: user.role,
        isInternal: true
    };

    res.json({
        message: 'Logged in successfully',
        role: user.role
    });
});

app.post('/api/verify-auth0', checkJwt, (req, res) => {
    const { email, sub } = req.body;

    if (req.auth.payload.sub !== sub) {
        return res.status(401).json({ message: 'Invalid token' });
    }

    let user = users.find(u => u.email === email);

    if (!user) {
        user = {
            email: email,
            role: 'auth0user',
            internal: false
        };
        users.push(user);
    }

    req.session.user = {
        email: user.email,
        role: user.role,
        auth0Sub: sub,
        isInternal: false
    };

    res.json({
        message: 'Verified successfully',
        role: user.role
    });
});

app.get('/api/check-auth', (req, res) => {
    if (req.session.user) {
        res.json({
            authenticated: true,
            user: {
                email: req.session.user.email,
                role: req.session.user.role,
                isInternal: req.session.user.isInternal
            }
        });
    } else {
        res.json({ authenticated: false });
    }
});

app.post('/api/logout', (req, res) => {
    req.session.destroy();
    res.json({ message: 'Logged out successfully' });
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
