// ==========================================
// 0. HELPER FUNCTIONS FOR DATE VALIDATION
// ==========================================
window.isJobExpired = function(examDate) {
    if (!examDate) return false;
    const deadline = new Date(examDate);
    const now = new Date();
    return deadline < now;
};

window.cleanupExpiredJobs = async function() {
    try {
        const res = await fetch('/api/jobs/cleanup/expired', { method: 'DELETE' });
        const data = await res.json();
        if (data.deletedCount > 0) {
            console.log(`Cleaned up ${data.deletedCount} expired jobs`);
        }
    } catch (err) {
        console.error("Cleanup error:", err);
    }
};

// ==========================================
// 1. GLOBAL UI & NAVIGATION
// ==========================================
window.validateConstraints = function(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return true;
    const inputs = container.querySelectorAll('input');
    for (let input of inputs) {
        if (input.disabled || input.type === 'hidden') continue;
        const value = input.value ? input.value.trim() : '';
        if (input.hasAttribute('required') && value === '') {
            input.focus();
            alert('❌ Please fill all required fields.');
            return false;
        }
        if (value !== '' && !input.checkValidity()) {
            input.reportValidity();
            return false;
        }
    }
    return true;
};
// ==========================================
// 1. GLOBAL UI & NAVIGATION
// ==========================================
window.showSection = function(sectionId) {
    const sections = ['availableJobsSec', 'expiredJobsSec', 'appliedJobsSec', 'viewProfileSec', 'profileFormSec'];
    sections.forEach(id => {
        const section = document.getElementById(id);
        if (section) {
            section.classList.add('hidden');
            section.style.display = 'none'; 
        }
    });
    const target = document.getElementById(sectionId);
    if (target) {
        target.classList.remove('hidden');
        target.style.display = 'block';
    }
    const backdrops = document.querySelectorAll('.modal-backdrop');
    backdrops.forEach(b => b.remove());
    document.body.classList.remove('modal-open');
    document.body.style.overflow = 'auto'; 
    document.body.style.filter = "none";      
};

window.logoutStudent = () => { localStorage.clear(); window.location.replace('../index.html'); };
window.logoutAdmin = () => { localStorage.clear(); alert("Logged out successfully."); window.location.replace('../index.html'); };

window.prepareEditForm = function() {
    if (!window.currentUser) return alert("User data loading...");
    const u = window.currentUser;
    document.getElementById('stdName').value = u.name || '';
    document.getElementById('stdEmail').value = u.email || '';
    document.getElementById('stdMobile').value = u.phone || u.mobileNumber || '';
    document.getElementById('stdCollege').value = u.collegeName || '';
    document.getElementById('stdBranch').value = u.branch || '';
    document.getElementById('stdCGPA').value = u.cgpa || '';
    if (document.getElementById('stdPassword')) document.getElementById('stdPassword').value = "";
    window.showSection('profileFormSec');
};

// ==========================================
// 2. INITIALIZATION (UNIFIED)
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {
    const userId = localStorage.getItem('userId');
    const path = window.location.pathname;

    // --- CLEANUP: Delete expired jobs only for Student pages ---
    // Admin keeps expired jobs visible for audit, Company shows "Last date Exceeded"
    // if (path.includes('student.html') || path.includes('studenthandler.html')) {
    //     await cleanupExpiredJobs();
    // }

    // --- A. DATA LOADING BY ROUTE ---
    if (path.includes('admin.html')) {
        const adminContainer = document.getElementById('jobData');
        if (adminContainer) await loadJobs(adminContainer);
    }

    if (path.includes('postedjobs.html')) {
        const companyId = localStorage.getItem('userId');
        const container = document.getElementById('companyJobData'); 
        if (container && companyId) {
            fetch(`/api/jobs/company-jobs/${companyId}`)
                .then(res => res.json())
                .then(jobs => {
                    if (jobs.length === 0) {
                        container.innerHTML = '<tr><td colspan="5" style="text-align:center;">No jobs posted yet.</td></tr>';
                    } else {
                        container.innerHTML = jobs.map(job => {
                            const isExpired = window.isJobExpired(job.examDate);
                            const dateDisplay = isExpired 
                                ? '<span style="color:#dc2626; font-weight:bold;">DATE EXCEEDED</span>'
                                : new Date(job.examDate).toLocaleDateString();
                            
                            return `
                                <tr>
                                    <td><strong>${job.jobRole}</strong></td>
                                    <td>${job.package || 'N/A'}</td>
                                    <td>${dateDisplay}</td>
                                    <td><span class="badge">${job.applicants ? job.applicants.length : 0} Applied</span></td>
                                    <td><button class="btn" style="background:#ef4444; color:white;" onclick="deleteJob('${job._id}')">Delete</button></td>
                                </tr>`;
                        }).join('');
                    }
                });
        }
    }

    if (userId && (path.includes('student.html') || path.includes('studenthandler.html'))) {
        await initDashboard(userId);
    }

    // --- B. UNIFIED FORM VALIDATION ---
    
    // 1. Student Signup
    const studentSignupForm = document.getElementById('studentSignupForm');
    if (studentSignupForm) {
        studentSignupForm.addEventListener('submit', function(e) {
            if (!window.validateConstraints('studentSignupForm')) {
                e.preventDefault(); e.stopImmediatePropagation(); return;
            }
            if (document.getElementById('regPass').value !== document.getElementById('regConfirmPass').value) {
                e.preventDefault(); e.stopImmediatePropagation(); return alert("❌ Passwords do not match!");
            }
        });
    }

    // 2. Admin Auth
    const adminForm = document.getElementById('adminAuthForm');
    if (adminForm) {
        adminForm.addEventListener('submit', function(e) {
            if (window.isSignup) {
                if (!window.validateConstraints('adminAuthForm')) { e.preventDefault(); return; }
                if (document.getElementById('admPass').value !== document.getElementById('admConfirmPass').value) {
                    e.preventDefault(); return alert("❌ Passwords do not match!");
                }
            }
        });
    }

    // 3. Setup Jobs & Profile
    const jobForm = document.getElementById('jobForm');
    if (jobForm) setupJobPosting(jobForm);
    setupProfileUpdate();
});

// ==========================================
// 3. CORE LOGIC
// ==========================================
// ==========================================
// COMPANY SIGNUP WITH CONSTRAINTS
// ==========================================
async function handleSignup() {
    // 1. RUN UNIVERSAL VALIDATION
    // This triggers the "10 digits" and "Special Character" browser popups
    if (!window.validateConstraints('signupSection')) {
        return; // Stop immediately if HTML5 patterns (regex) fail
    }

    const password = document.getElementById('sPass').value;
    const confirm = document.getElementById('sConf').value;

    // 2. CHECK IF PASSWORDS MATCH
    if (password !== confirm) {
        alert("❌ Passwords do not match!");
        return;
    }

    // 3. PREPARE DATA (Only runs if validation passes)
    const signupData = {
        companyName: document.getElementById('sCompany').value,
        companyMail: document.getElementById('sCMail').value,
        companyContact: document.getElementById('sCContact').value,
        hrName: document.getElementById('sHRName').value,
        personId: document.getElementById('sPersonId').value,
        email: document.getElementById('sPMail').value, 
        personContact: document.getElementById('sPContact').value,
        password: password
    };

    try {
        const res = await fetch('/api/auth/company-register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(signupData)
        });

        const data = await res.json();
        if (res.ok) {
            alert("✅ Company Registration Successful!");
            // Call the toggle function if it exists to switch to Login view
            if (typeof toggle === "function") toggle(); 
        } else {
            alert("❌ Registration failed: " + data.message);
        }
    } catch (err) {
        console.error("Signup Error:", err);
        alert("Network error. Please check if the server is running.");
    }
}

// ... Keep your existing loadJobs, initDashboard, handleApply, deleteJob functions exactly as they were ...

// ==========================================
// 3. CORE LOGIC
// ==========================================
async function initDashboard(userId) {
    try {
        const res = await fetch(`/api/auth/profile/${userId}`);
        const user = await res.json();
        window.currentUser = user; 
        
        renderProfileCard(user);

        if (!user.branch || !user.cgpa) {
            window.showSection('profileFormSec');
        } else {
            window.showSection('availableJobsSec');
            await loadJobs(document.getElementById('availableJobs'));
            await loadJobs(document.getElementById('expiredJobs'));
            await loadAppliedJobs();
        }
    } catch (err) { console.error("Dashboard Init Error:", err); }
}

// Separate function to render the profile so it can be called after updates
function renderProfileCard(user) {
    const greeting = document.getElementById('userGreeting');
    if (greeting) greeting.innerHTML = `Hello, ${user.name}!`;

    const profileDetailsContainer = document.getElementById('viewProfileSec'); 
    if (profileDetailsContainer) {
        profileDetailsContainer.innerHTML = `
            <h3>Profile Details</h3>
            <div class="profile-card">
                <p><strong>Name:</strong> ${user.name || 'N/A'}</p>
                <p><strong>Email:</strong> ${user.email || 'N/A'}</p>
                <p><strong>Phone:</strong> ${user.mobileNumber || user.phone || 'Not Provided'}</p> 
                <p><strong>College:</strong> ${user.collegeName || 'Not Provided'}</p>
                <p><strong>Branch:</strong> ${user.branch || 'Not Provided'}</p>
                <p><strong>CGPA:</strong> ${user.cgpa || 'Not Provided'}</p>
                <p><strong>Resume:</strong> <a href="/${user.resumePath}" target="_blank" class="resume-link">📄 View Current Resume</a></p>
                <hr>
                <button class="btn" onclick="prepareEditForm()">Edit All Details / Change Password</button>
            </div>
        `;
    }
}

async function loadJobs(container) {
    if (!container) return;
    try {
        // Fetch all jobs from the server
        const response = await fetch('/api/jobs/all'); 
        const jobs = await response.json();
        
        container.innerHTML = jobs.map(job => {
            // MATCHING LOGIC: Uses the length of the applicants array
            const appliedCount = (job.applicants && Array.isArray(job.applicants)) ? job.applicants.length : 0;
            const isExpired = window.isJobExpired(job.examDate);

            if (container.id === 'availableJobs') {
                // STUDENT VIEW: Only show non-expired jobs
                if (isExpired) {
                    return ''; // Skip expired jobs
                }
                return `<tr>
                    <td>${job.companyName}</td>
                    <td>${job.jobRole}</td>
                    <td>${job.package}</td>
                    <td><button class="btn" onclick="handleApply(event, '${job._id}')">Apply</button></td>
                </tr>`;
            } else if (container.id === 'expiredJobs') {
                // STUDENT VIEW: Only show expired jobs
                if (!isExpired) {
                    return ''; // Skip non-expired jobs
                }
                return `<tr>
                    <td>${job.companyName}</td>
                    <td>${job.jobRole}</td>
                    <td>${job.package}</td>
                    <td><span style="color:#dc2626; font-weight:bold;">Date Exceeded</span></td>
                </tr>`;
            } else {
                // ADMIN VIEW: Show all jobs including expired ones with visual indicator
                const dateDisplay = isExpired 
                    ? '<span style="color:#dc2626; font-weight:bold;">DATE EXCEEDED</span>'
                    : new Date(job.examDate).toLocaleDateString();
                
                return `<tr>
                    <td>${job.companyName}</td>
                    <td>${job.jobRole}</td>
                    <td>${dateDisplay}</td>
                    <td>
                        <span class="badge" style="background:#3b82f6; color:white; padding:5px 10px; border-radius:15px;">
                            ${appliedCount} Applied
                        </span>
                    </td> 
                </tr>`;
            }
        }).filter(row => row !== '').join('');
    } catch (err) { 
        console.error("Admin Load Error:", err); 
        container.innerHTML = '<tr><td colspan="4" style="text-align:center; color:red;">Error loading job data.</td></tr>';
    }
}
// ==========================================
// 3. CORE LOGIC (Updated Apply Function)
// ==========================================

window.handleApply = async function(event, jobId) {
    // Note: event is passed first, then jobId
    const btn = event.target;
    const userId = localStorage.getItem('userId');
    const user = window.currentUser;

    if (!userId || !user) {
        alert("Session expired or user data not loaded. Please login again.");
        window.location.href = 'studenthandler.html';
        return;
    }

    // Check if resume exists before allowing application
    if (!user.resumePath) {
        alert("❌ Please upload your resume in the Profile section before applying.");
        window.showSection('profileFormSec');
        return;
    }

    // Confirm with the user
    if (!confirm("Are you sure you want to apply for this position?")) return;

    // UI Feedback: Disable button and show processing
    const originalText = btn.innerText;
    btn.innerText = "Processing...";
    btn.disabled = true;

    try {
        const res = await fetch('/api/jobs/apply', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                userId: userId, 
                jobId: jobId, 
                cgpa: user.cgpa, // Using the live CGPA from your profile
                name: user.name,
                email: user.email
            })
        });

        const data = await res.json();
        
        if (res.ok) {
            alert("✅ Success: " + data.message);
            // Refresh the lists to show the new application status
            await loadAppliedJobs(); 
            const availableJobsContainer = document.getElementById('availableJobs');
            if (availableJobsContainer) await loadJobs(availableJobsContainer);
        } else {
            alert("❌ " + data.message);
        }
    } catch (err) { 
        console.error("Apply Error:", err);
        alert("Network error. Please check your connection.");
    } finally {
        // Reset button state
        btn.innerText = originalText;
        btn.disabled = false;
    }
};
async function loadAppliedJobs() {
    const userId = localStorage.getItem('userId');
    const container = document.getElementById('appliedList');
    if (!container || !userId) return;
    try {
        const res = await fetch(`/api/jobs/applied/${userId}`);
        const apps = await res.json();
        
        // Filter out expired job applications
        const validApps = apps.filter(app => {
            if (!app.jobId) return false; // Job doesn't exist
            return !window.isJobExpired(app.jobId.examDate);
        });
        
        if (validApps.length === 0) {
            container.innerHTML = '<tr><td colspan="3">You haven\'t applied to any active jobs or all applications have expired.</td></tr>';
            return;
        }
        container.innerHTML = validApps.map(app => `
            <tr>
                <td>${app.jobId ? app.jobId.companyName : '<span style="color:red">Job No Longer Exists</span>'}</td>
                <td>${app.jobId ? app.jobId.jobRole : 'N/A'}</td>
                <td><span class="status-badge ${app.status.toLowerCase()}">${app.status || 'Applied'}</span></td>
            </tr>
        `).join('');
    } catch (err) { console.error("Error loading applied jobs:", err); }
}

function setupProfileUpdate() {
    const profileForm = document.getElementById('profileForm');
    if (!profileForm) return;

    profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const userId = localStorage.getItem('userId');
        
        // FormData automatically packages text AND the resume file
        const formData = new FormData(profileForm);

        try {
            const response = await fetch(`/api/auth/update-profile/${userId}`, {
                method: 'POST',
                body: formData // CRITICAL: No headers! Let the browser set them for files.
            });

            const result = await response.json();

            if (response.ok) {
                alert("✅ Profile & Resume updated!");
                
                // 1. Update the global data so 'Apply' button sees new info
                window.currentUser = result.user; 
                
                // 2. Refresh the visual profile card
                renderProfileCard(result.user); 
                
                // 3. Go back to the view screen
                window.showSection('viewProfileSec');
            } else {
                alert("❌ Update failed: " + result.message);
            }
        } catch (err) {
            console.error("Update Error:", err);
            alert("Connection error. Is the server running?");
        }
    });
}
// Inside script.js
function setupJobPosting(jobForm) {
    if (jobForm.dataset.initialized) return;
    jobForm.dataset.initialized = "true";

    jobForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        // 1. Get the company/admin ID more reliably
        // We check 'userId' first (common for companies) then fallback to 'adminUser' object
        const userId = localStorage.getItem('userId');
        const adminData = JSON.parse(localStorage.getItem('adminUser'));
        const finalId = userId || (adminData ? adminData.userId : null);
        
        if (!finalId) {
            alert("❌ Session expired. Please login again.");
            // Redirect to the appropriate login page
            window.location.href = "login.html"; 
            return;
        }

        const jobData = {
            companyName: document.getElementById('companyName').value,
            jobRole: document.getElementById('jobRole').value,
            minCGPA: parseFloat(document.getElementById('minCGPA').value) || 0,
            examDate: document.getElementById('examDate').value,
            package: document.getElementById('package').value,
            // Split by comma and remove empty strings/whitespace
            keywords: document.getElementById('keywords').value.split(',')
                        .map(k => k.trim())
                        .filter(k => k !== ""),
            postedBy: finalId 
        };

        try {
            const response = await fetch('/api/jobs/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(jobData)
            });

            const result = await response.json();

            if (response.ok) {
                alert('✅ Job posted successfully!');
                jobForm.reset();
                
                // 2. Navigation: If a company posted this, send them to their list
                if (window.location.pathname.includes('company')) {
                    window.location.href = "postedjobs.html";
                } else {
                    // Otherwise, refresh the table if it's an admin view
                    const adminTable = document.getElementById('jobData');
                    if (adminTable) await loadJobs(adminTable);
                }
            } else {
                alert("❌ Server Error: " + (result.message || "Invalid Data"));
            }
        } catch (error) {
            console.error("Connection Error:", error);
            alert("❌ Network Error: Is the server running?");
        }
    });
}
// GLOBAL DELETE FUNCTION - Place this at the bottom of js/script.js
window.deleteJob = async function(jobId) {
    if (!confirm("Are you sure? This will delete the job and all student applications.")) return;
    
    try {
        const res = await fetch(`/api/jobs/${jobId}`, { 
            method: 'DELETE' 
        });

        if (res.ok) {
            alert("✅ Job deleted successfully");
            location.reload(); // Refresh to update the UI
        } else {
            const errData = await res.json();
            alert("❌ Delete failed: " + (errData.message || "Unknown error"));
        }
    } catch (err) {
        console.error("Delete Error:", err);
        alert("Network error. Could not connect to server.");
    }
};