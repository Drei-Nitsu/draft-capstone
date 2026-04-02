// Initialize Leaflet Map centered on Lipa City (Default View)
const map = L.map('map').setView([13.9419, 121.1644], 13);

// Use free OpenStreetMap tiles as requested
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '© OpenStreetMap contributors'
}).addTo(map);

let currentLat = null;
let currentLng = null;

// Fetch precise user location using HTML5 Geolocation API
if ('geolocation' in navigator) {
  navigator.geolocation.getCurrentPosition(
    (position) => {
      currentLat = position.coords.latitude;
      currentLng = position.coords.longitude;
      
      // Drop a blue marker for the user's current location and center map
      L.marker([currentLat, currentLng])
        .addTo(map)
        .bindPopup('Your Current Location')
        .openPopup();
        
      map.setView([currentLat, currentLng], 16);
    },
    (error) => {
      console.error('Error getting location:', error);
      alert('Please enable Location Services to report incidents accurately.');
    },
    { enableHighAccuracy: true } // Crucial for precise street-level GPS mapping
  );
}

// -----------------------------------------------------------------
// RBAC (Role-Based Access Control) UI Logic
// -----------------------------------------------------------------
const currentRole = localStorage.getItem('user_role') || 'non-resident';
const token = localStorage.getItem('jwt_token');

if (currentRole === 'resident' || currentRole === 'official') {
  document.getElementById('reportForm').classList.remove('hidden'); // Show report form
  document.getElementById('loginLink').classList.add('hidden'); // Hide login link
  document.getElementById('logoutBtn').classList.remove('hidden'); // Show logout
}

if (currentRole === 'official') {
  document.getElementById('adminDashboardLink').classList.remove('hidden'); // Show Admin link
}

document.getElementById('logoutBtn').addEventListener('click', () => {
  localStorage.clear(); // Wipe JWT and role on logout
  window.location.reload();
});

// Handle Incident Submission Form
document.getElementById('reportForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  if (!currentLat || !currentLng) {
    alert('Waiting for GPS coordinates. Please ensure location services are enabled.');
    return;
  }

  // Map the frontend data exactly to what reportController.js expects
  const reportData = {
    incidentType: document.getElementById('incidentType').value,
    severityLevel: document.getElementById('severityLevel').value,
    latitude: currentLat,
    longitude: currentLng,
    photoUrl: null, // Ready for Object Storage Integration later
    reporterId: document.getElementById('reporterId').value
  };

  try {
    // Adjust the URL based on how you mapped your Express routes
    const response = await fetch('/api/reports/submit', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}` // Attach JWT for backend validation
      },
      body: JSON.stringify(reportData)
    });

    const data = await response.json();

    if (response.ok) {
      if (data.flagged) {
        alert(`⚠️ Pending Official Review: ${data.message}`);
      } else {
        alert(`✅ Approved: ${data.message}`);
        // Plot the newly approved incident immediately as a distinct red circle marker
        L.circleMarker([data.report.latitude, data.report.longitude], { color: 'red', radius: 8 })
          .addTo(map)
          .bindPopup(`<b>${reportData.incidentType}</b><br>Severity: ${reportData.severityLevel}`)
          .openPopup();
      }
    } else {
      alert(`Error: ${data.error}`);
    }
  } catch (error) {
    console.error('Submission failed:', error);
    alert('Failed to connect to the backend server.');
  }
});