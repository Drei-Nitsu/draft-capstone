const { Pool } = require('pg');

// Initialize database connection pool
// Note: Ensure your environment variables are set correctly for PostgreSQL
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

/**
 * Handles the submission of a new incident report with duplicate detection.
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const submitReport = async (req, res) => {
  const {
    incidentType,
    severityLevel, // 1 (Low) to 4 (Critical)
    latitude,
    longitude,
    photoUrl,
    reporterId // ID of the verified resident
  } = req.body;

  // Basic validation
  if (!incidentType || !severityLevel || !latitude || !longitude || !reporterId) {
    return res.status(400).json({ error: 'Missing required report fields.' });
  }

  // Ensure coordinates are numbers
  const lat = parseFloat(latitude);
  const lng = parseFloat(longitude);

  // Validate coordinate ranges to prevent geographic anomalies
  if (isNaN(lat) || lat < -90 || lat > 90 || isNaN(lng) || lng < -180 || lng > 180) {
    return res.status(400).json({ error: 'Invalid coordinates provided.' });
  }

  // Validate severity level based on 1 (Low) to 4 (Critical) requirements
  const severity = parseInt(severityLevel, 10);
  if (isNaN(severity) || severity < 1 || severity > 4) {
    return res.status(400).json({ error: 'Severity level must be an integer between 1 and 4.' });
  }

  try {
    // 1. Duplicate Check using PostGIS
    // Criteria: Same type, within 50-meter radius, submitted in the last 30 minutes
    // We assume the 'location' column is of type GEOGRAPHY(Point, 4326)
    const duplicateCheckQuery = `
      SELECT id 
      FROM incidents 
      WHERE incident_type = $1 
        AND created_at >= NOW() - INTERVAL '30 minutes'
        AND ST_DWithin(
          location, 
          ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, 
          50
        )
      LIMIT 1;
    `;
    
    // Note: ST_MakePoint takes (longitude, latitude)
    const duplicateResult = await pool.query(duplicateCheckQuery, [incidentType, lng, lat]);
    const isDuplicate = duplicateResult.rows.length > 0;

    // 2. Conditional Workflow
    // If a similar report exists, flag it for review. Otherwise, set as active/approved.
    const status = isDuplicate ? 'flagged_for_review' : 'active';

    // 3. Save to Database
    const insertQuery = `
      INSERT INTO incidents (
        incident_type, 
        severity_level, 
        location, 
        photo_url, 
        reporter_id, 
        status, 
        created_at
      ) 
      VALUES (
        $1, 
        $2, 
        ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography, 
        $5, 
        $6, 
        $7, 
        NOW()
      ) 
      RETURNING id, status, ST_X(location::geometry) as longitude, ST_Y(location::geometry) as latitude, created_at;
    `;

    const insertValues = [
      incidentType,
      severity,
      lng,
      lat,
      photoUrl || null,
      reporterId,
      status
    ];

    const result = await pool.query(insertQuery, insertValues);
    const newReport = result.rows[0];

    // 4. Return response to the mobile app
    // The frontend can use the 'status' to inform the user and update the Leaflet map
    if (isDuplicate) {
      return res.status(201).json({
        message: 'Report submitted and flagged for review due to similar recent reports in the area.',
        report: newReport,
        flagged: true
      });
    } else {
      return res.status(201).json({
        message: 'Report submitted successfully and is now active on the map.',
        report: newReport,
        flagged: false
      });
    }

  } catch (error) {
    console.error('Error submitting report:', error);
    return res.status(500).json({ error: 'An internal server error occurred while submitting the report.' });
  }
};

module.exports = {
  submitReport
};
