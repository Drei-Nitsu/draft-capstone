require('dotenv').config(); // Automatically loads the .env file
const express = require('express');
const path = require('path');
const { submitReport } = require('./src/controllers/reportController');
const { login, register } = require('./src/controllers/authController');

// Initialize Express
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware to parse JSON bodies
// Increased limit to 10mb to allow Base64 encoded photos to pass through
app.use(express.json({ limit: '10mb' }));

// Serve your static frontend files (HTML and JS)
// Pointing to where your index.html and app.js currently reside
app.use(express.static(path.join(__dirname, 'src', 'controllers')));

// Map the API Endpoint to your controller
app.post('/api/reports/submit', submitReport);

// Authentication Route
app.post('/api/auth/login', login);
app.post('/api/auth/register', register);

// Start the server
app.listen(PORT, () => {
  console.log(`🚀 Capstone Server running at http://localhost:${PORT}`);
});