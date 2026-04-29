// Helper function for API calls
async function apiCall(url, data) {
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        const result = await response.json();
        console.log('API Response from', url, ':', result);
        return result;
    } catch (error) {
        console.error('API Error:', error);
        return { success: false, message: 'Network error: ' + error.message };
    }
}

// Registration
async function register() {
    console.log('Register function called');
    
    const name = document.getElementById('regName')?.value;
    const email = document.getElementById('regEmail')?.value;
    const password = document.getElementById('regPassword')?.value;
    const role = document.getElementById('regRole')?.value;
    
    console.log('Form data:', { name, email, password, role });
    
    if (!name || !email || !password || !role) {
        alert('Please fill all fields');
        return;
    }
    
    const result = await apiCall('/auth-system/api/register.php', { name, email, password, role });
    
    if (result.success) {
        const qrContainer = document.getElementById('qrContainer');
        const qrImage = document.getElementById('qrCodeImage');
        const secretSpan = document.getElementById('secretKey');
        
        qrContainer.style.display = 'block';
        
        if (qrImage) {
            qrImage.src = result.qrCodeUrl + '&t=' + new Date().getTime();
            qrImage.onerror = function() {
                console.log('QR image failed to load, showing fallback');
                const fallback = document.getElementById('qrFallback');
                if (fallback) fallback.style.display = 'block';
            };
            qrImage.onload = function() {
                console.log('QR image loaded successfully');
                const fallback = document.getElementById('qrFallback');
                if (fallback) fallback.style.display = 'none';
            };
        }
        
        if (secretSpan) {
            secretSpan.innerText = result.secret;
        }
        
        alert('Registration successful! Scan QR code with Google Authenticator');
    } else {
        alert('Registration failed: ' + (result.message || 'Unknown error'));
    }
}

// Login step 1
async function login() {
    console.log('Login function called');
    
    const email = document.getElementById('loginEmail')?.value;
    const password = document.getElementById('loginPassword')?.value;
    
    console.log('Login data:', { email, password });
    
    if (!email || !password) {
        alert('Please enter email and password');
        return;
    }
    
    const result = await apiCall('/auth-system/api/login.php', { email, password });
    
    if (result.success && result.requires2FA) {
        document.getElementById('loginForm').style.display = 'none';
        document.getElementById('twofaForm').style.display = 'block';
    } else {
        alert('Login failed: ' + (result.message || 'Invalid credentials'));
    }
}

// Verify 2FA
async function verify2FA() {
    const code = document.getElementById('twofaCode')?.value;
    
    if (!code || code.length !== 6) {
        alert('Please enter 6-digit code');
        return;
    }
    
    const result = await apiCall('/auth-system/api/verify-2fa.php', { code });
    
    if (result.success) {
        localStorage.setItem('token', result.token);
        localStorage.setItem('user', JSON.stringify(result.user));
        console.log('Redirect URL:', result.redirect);  // 🔴 شوف إيش بيظهر هنا
        window.location.href = result.redirect;
    } else {
        alert('2FA failed: ' + (result.message || 'Invalid code'));
    }
}

// Logout
function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/auth-system/public/index.html';
}

// Get token
function getToken() {
    return localStorage.getItem('token');
}

// Check if authenticated
function isAuthenticated() {
    const token = localStorage.getItem('token');
    if (!token) return false;
    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        return payload.exp > Date.now() / 1000;
    } catch {
        return false;
    }
}

// Fetch protected endpoint
async function fetchProtected(url) {
    const token = getToken();
    if (!token) {
        window.location.href = '/auth-system/public/index.html';
        return null;
    }
    
    try {
        const response = await fetch(url, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.status === 401) {
            logout();
            return null;
        }
        
        if (response.status === 403) {
            return { error: 'Access denied. You do not have permission to view this page.' };
        }
        
        return await response.json();
    } catch (error) {
        console.error('Fetch protected error:', error);
        return { error: 'Network error: ' + error.message };
    }
}

// Display dashboard info
async function loadDashboard() {
    if (!isAuthenticated()) {
        window.location.href = '/auth-system/public/index.html';
        return;
    }
    
    const user = JSON.parse(localStorage.getItem('user'));
    const userNameSpan = document.getElementById('userName');
    const userRoleSpan = document.getElementById('userRole');
    const jwtTokenSpan = document.getElementById('jwtTokenDisplay');
    
    if (userNameSpan) userNameSpan.innerText = user.name;
    if (userRoleSpan) userRoleSpan.innerText = user.role;
    if (jwtTokenSpan) jwtTokenSpan.innerText = getToken();
    
    const adminBtn = document.getElementById('adminBtn');
    const managerBtn = document.getElementById('managerBtn');
    
    if (adminBtn) adminBtn.style.display = user.role === 'admin' ? 'inline-block' : 'none';
    if (managerBtn) managerBtn.style.display = (user.role === 'admin' || user.role === 'manager') ? 'inline-block' : 'none';
}

// Load profile
async function loadProfile() {
    const contentDiv = document.getElementById('dashboardContent');
    if (contentDiv) {
        contentDiv.innerHTML = '<div style="text-align:center;">Loading profile...</div>';
    }
    
    const data = await fetchProtected('/auth-system/api/profile.php');
    
    if (contentDiv) {
        if (data && data.profile) {
            const profileHtml = `
                <h2>👤 My Profile</h2>
                <div style="background:#f8f9fa; padding:20px; border-radius:10px;">
                    <p><strong>Name:</strong> ${data.profile.name}</p>
                    <p><strong>Email:</strong> ${data.profile.email}</p>
                    <p><strong>Role:</strong> <span style="color:#667eea;">${data.profile.role}</span></p>
                    <p><strong>Member since:</strong> ${data.profile.created_at}</p>
                </div>
            `;
            contentDiv.innerHTML = profileHtml;
        } else if (data && data.error) {
            contentDiv.innerHTML = `<div style="color:red; padding:20px;">❌ ${data.error}</div>`;
        } else {
            contentDiv.innerHTML = `<div style="color:red; padding:20px;">❌ Failed to load profile</div>`;
        }
    }
}

// Load admin page
async function loadAdminPage() {
    const contentDiv = document.getElementById('dashboardContent');
    if (contentDiv) {
        contentDiv.innerHTML = '<div style="text-align:center;">Loading admin panel...</div>';
    }
    
    const data = await fetchProtected('/auth-system/api/admin.php');
    
    if (contentDiv) {
        if (data && data.success && data.users) {
            let html = '<h2>👑 Admin Panel - All Users</h2>';
            html += '<table style="width:100%; border-collapse:collapse; margin-top:20px;">';
            html += '<tr style="background:#667eea; color:white;">';
            html += '<th style="padding:12px; text-align:left;">ID</th>';
            html += '<th style="padding:12px; text-align:left;">Name</th>';
            html += '<th style="padding:12px; text-align:left;">Email</th>';
            html += '<th style="padding:12px; text-align:left;">Role</th>';
            html += '<th style="padding:12px; text-align:left;">Created At</th>';
            html += '</tr>';
            
            data.users.forEach(user => {
                html += `<tr style="border-bottom:1px solid #ddd;">`;
                html += `<td style="padding:10px;">${user.id}</td>`;
                html += `<td style="padding:10px;">${user.name}</td>`;
                html += `<td style="padding:10px;">${user.email}</td>`;
                html += `<td style="padding:10px;">${user.role}</td>`;
                html += `<td style="padding:10px;">${user.created_at}</td>`;
                html += `</tr>`;
            });
            html += '</table>';
            contentDiv.innerHTML = html;
        } else if (data && data.error) {
            contentDiv.innerHTML = `<div style="color:red; padding:20px; background:#ffe6e6; border-radius:10px;">❌ ${data.error}</div>`;
        } else {
            contentDiv.innerHTML = `<div style="color:red; padding:20px;">❌ Unexpected response from server</div>`;
        }
    }
}

// Load manager page
async function loadManagerPage() {
    const contentDiv = document.getElementById('dashboardContent');
    if (contentDiv) {
        contentDiv.innerHTML = '<div style="text-align:center;">📊 Loading manager panel...</div>';
    }
    
    try {
        const token = localStorage.getItem('token');
        console.log('Manager page - Token:', token);
        
        const response = await fetch('/auth-system/api/manager.php', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        console.log('Manager page - Response status:', response.status);
        
        const data = await response.json();
        console.log('Manager page - Response data:', data);
        
        if (contentDiv) {
            if (data && data.success) {
                let html = `
                    <h2>📊 Manager Dashboard</h2>
                    <div style="background:#e8f4fd; padding:20px; border-radius:10px;">
                        <p><strong>✅ ${data.message}</strong></p>
                        <hr>
                        <h3>👤 Your Information:</h3>
                        <ul>
                            <li><strong>Name:</strong> ${data.user.name}</li>
                            <li><strong>Email:</strong> ${data.user.email}</li>
                            <li><strong>Role:</strong> <span style="color:#667eea;">${data.user.role}</span></li>
                        </ul>
                `;
                
                if (data.stats) {
                    html += `<hr><h3>📈 System Statistics:</h3>`;
                    html += `<ul>`;
                    html += `<li><strong>Total Users:</strong> ${data.stats.total_users}</li>`;
                    html += `</ul>`;
                    
                    if (data.stats.roles_distribution && data.stats.roles_distribution.length > 0) {
                        html += `<h4>Roles Distribution:</h4><ul>`;
                        data.stats.roles_distribution.forEach(role => {
                            html += `<li>${role.role}: ${role.count} user(s)</li>`;
                        });
                        html += `</ul>`;
                    }
                }
                
                html += `</div>`;
                contentDiv.innerHTML = html;
            } else if (data && data.error) {
                contentDiv.innerHTML = `<div style="color:red; padding:20px; background:#ffe6e6; border-radius:10px;">❌ ${data.error}</div>`;
            } else {
                contentDiv.innerHTML = `<div style="color:red; padding:20px;">❌ Failed to load manager panel: Unexpected response</div>`;
            }
        }
    } catch (error) {
        console.error('Manager page error:', error);
        if (contentDiv) {
            contentDiv.innerHTML = `<div style="color:red; padding:20px;">❌ Error: ${error.message}</div>`;
        }
    }
}

// Load user page
async function loadUserPage() {
    const contentDiv = document.getElementById('dashboardContent');
    const user = JSON.parse(localStorage.getItem('user'));
    
    const html = `
        <h2>👤 User Dashboard</h2>
        <div style="background:#e8f4fd; padding:20px; border-radius:10px;">
            <h3>Welcome ${user.name}!</h3>
            <p>This is your personal user area.</p>
            <hr>
            <p><strong>Your Information:</strong></p>
            <ul>
                <li>Name: ${user.name}</li>
                <li>Email: ${user.email}</li>
                <li>Role: <span style="color:#667eea;">${user.role}</span></li>
            </ul>
            <p style="color:#666; font-size:14px; margin-top:20px;">🔒 This page is protected and only accessible to authenticated users.</p>
        </div>
    `;
    
    if (contentDiv) contentDiv.innerHTML = html;
}

// Make functions globally available with API suffix to avoid conflicts
window.register = register;
window.login = login;
window.verify2FA = verify2FA;
window.logout = logout;
window.loadDashboard = loadDashboard;

// These are the ones used by dashboard.html
window.loadProfileAPI = loadProfile;
window.loadUserPageAPI = loadUserPage;
window.loadManagerPageAPI = loadManagerPage;
window.loadAdminPageAPI = loadAdminPage;