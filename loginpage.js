document.addEventListener("DOMContentLoaded", () => {
    const loginForm = document.getElementById("loginForm");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const togglePassword = document.getElementById("togglePassword");
    const loginButton = loginForm?.querySelector(".login-button");

    if (!loginForm || !emailInput || !passwordInput || !loginButton) {
        console.error("Login form elements could not be found.");
        return;
    }

    if (togglePassword) {
        togglePassword.addEventListener("click", () => {
            const passwordIsHidden = passwordInput.type === "password";
            passwordInput.type = passwordIsHidden ? "text" : "password";
            togglePassword.setAttribute(
                "aria-label",
                passwordIsHidden ? "Hide password" : "Show password"
            );
        });
    }

    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        if (!email || !password) {
            alert("Please enter your email and password.");
            return;
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailPattern.test(email)) {
            alert("Please enter a valid email address.");
            return;
        }

        loginButton.disabled = true;
        loginButton.textContent = "Logging in...";

        try {
            const data = await window.BulkShareApi.request("/api/auth/login", {
                method: "POST",
                auth: false,
                body: { email, password }
            });
            window.BulkShareApi.saveSession(data.token, data.user);

            const destination = window.BulkShareApi.getReturnTo("./dashboard.html");
            window.location.assign(destination);
        } catch (error) {
            console.error("Login error:", error);
            alert(
                error.message ||
                "Unable to connect to BulkShare. Please try again."
            );
        } finally {
            loginButton.disabled = false;
            loginButton.textContent = "Log in";
        }
    });
});