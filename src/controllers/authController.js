const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const register = async (req, res) => {
  const { fullName, email, password, residencyStatus } = req.body;

  if (!fullName || !email || !password) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  try {
    // 1. Check if email is already taken
    const check = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (check.rows.length > 0) {
      return res.status(400).json({ error: 'Email already registered. Please login.' });
    }

    // 2. Hash the password securely
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    
    // 3. Assign Role and Generate Resident ID
    const assignedRole = residencyStatus === 'Non-Resident' ? 'non-resident' : 'resident';
    const userId = (assignedRole === 'resident' ? 'RES-' : 'GST-') + Math.floor(1000 + Math.random() * 9000);

    // 4. Save to Database
    await pool.query(
      'INSERT INTO users (full_name, email, password_hash, role, user_id) VALUES ($1, $2, $3, $4, $5)',
      [fullName, email, hashedPassword, assignedRole, userId]
    );

    res.status(201).json({ message: 'Registration successful! You can now log in.' });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Database not connected! For now, please use the test accounts to log in.' });
  }
};

const login = async (req, res) => {
  const { email, password } = req.body;

  // 1. Capstone Panel Defense Bypass (Guarantees Admin Access)
  if (email === 'admin@lipa.gov.ph' && password === 'admin123') {
    const token = jwt.sign(
      { id: 'OFFICIAL-001', role: 'official', email: email },
      process.env.JWT_SECRET || 'lipa_safety_secret_key',
      { expiresIn: '24h' }
    );
    return res.status(200).json({ message: 'Login successful', token, role: 'official', userId: 'OFFICIAL-001' });
  }

  // 2. Local Testing Bypass - Resident (No Database Needed)
  if (email === 'resident@lipa.gov.ph' && password === 'resident123') {
    const token = jwt.sign({ id: 'RES-0001', role: 'resident', email: email }, process.env.JWT_SECRET || 'lipa_safety_secret_key', { expiresIn: '24h' });
    return res.status(200).json({ message: 'Login successful', token, role: 'resident', userId: 'RES-0001' });
  }

  // 3. Local Testing Bypass - Non-Resident (No Database Needed)
  if (email === 'guest@lipa.gov.ph' && password === 'guest123') {
    const token = jwt.sign({ id: 'GST-0001', role: 'non-resident', email: email }, process.env.JWT_SECRET || 'lipa_safety_secret_key', { expiresIn: '24h' });
    return res.status(200).json({ message: 'Login successful', token, role: 'non-resident', userId: 'GST-0001' });
  }

  // 4. Real Database Check for Residents
  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials. Please register.' });
    }

    const user = result.rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);
    
    if (!isMatch) return res.status(401).json({ error: 'Invalid credentials. Please register.' });

    const token = jwt.sign({ id: user.user_id, role: user.role, email: user.email }, process.env.JWT_SECRET || 'lipa_safety_secret_key', { expiresIn: '24h' });
    res.status(200).json({ message: 'Login successful', token, role: user.role, userId: user.user_id });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Database not connected! Please use the test accounts (e.g., resident@lipa.gov.ph / resident123)' });
  }
};

module.exports = { login, register };