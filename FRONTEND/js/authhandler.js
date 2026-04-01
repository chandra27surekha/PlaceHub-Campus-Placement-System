document.addEventListener('DOMContentLoaded', () => {
    const signupForm = document.getElementById('studentSignupForm');
    const loginForm = document.getElementById('studentLoginForm');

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

    window.isMobileValid = function(mobile) {
        return /^[0-9]{10}$/.test(mobile);
    };

    window.isPasswordStrong = function(password) {
        // At least 6 chars, 1 uppercase, 1 digit, 1 special char
        return /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>\/?]).{6,}$/.test(password);
    };

    // --- SIGN UP LOGIC ---
    if (signupForm) {
        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            if (!window.validateConstraints('studentSignupForm')) {
                return;
            }
            
            const password = document.getElementById('regPass').value;
            const confirmPassword = document.getElementById('regConfirmPass').value;
            const mobile = document.getElementById('regMobile').value.trim();

            if (!isMobileValid(mobile)) {
                alert("❌ Mobile number must be exactly 10 digits.");
                return;
            }

            if (!isPasswordStrong(password)) {
                alert("❌ Password must be at least 6 characters, include 1 uppercase letter, 1 digit, and 1 special character.");
                return;
            }

            if (password !== confirmPassword) {
                alert("❌ Passwords do not match!");
                return;
            }

            const studentData = {
                name: document.getElementById('regName').value,
                collegeName: document.getElementById('regCollege').value,
                rollNumber: document.getElementById('regRoll').value,
                email: document.getElementById('regEmail').value,
                mobileNumber: document.getElementById('regMobile').value,
                password: password,
                role: 'student'
            };

            const response = await fetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(studentData)
            });

            const result = await response.json();

            if (response.ok) {
                alert("✅ Registration Successful! Please login.");
                // Redirect back to login view within the same page
                location.reload(); 
            } else {
                alert("❌ Error: " + result.message); // Backend will say "User already exists"
            }
        });
    }

    // --- LOGIN LOGIC ---
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const loginData = {
                collegeName: document.getElementById('logCollege').value,
                rollNumber: document.getElementById('logRoll').value,
                password: document.getElementById('logPass').value
            };

            const response = await fetch('/api/auth/student-login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(loginData)
            });

            const result = await response.json();

            if (response.ok) {
                // Save session info
                localStorage.setItem('userId', result.userId);
                localStorage.setItem('userRole', result.role);
                
                alert("✅ Login Successful!");
                // REDIRECT to student.html (which is in the same folder)
                window.location.href = "student.html"; 
            } else {
                alert("❌ " + result.message);
            }
        });
    }
});