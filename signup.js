document.addEventListener("DOMContentLoaded", () => {
    const signupForm = document.getElementById("signupForm");
    const message = document.getElementById("formMessage");
    const submitButton = signupForm?.querySelector(".submit-button");
    const password = document.getElementById("password");
    const confirmPassword = document.getElementById("confirmPassword");

    if (!signupForm || !message || !submitButton) {
        console.error("Sign-up form elements could not be found.");
        return;
    }

    document.querySelectorAll(".eye-toggle").forEach(button => {
        button.addEventListener("click", () => {
            const input = document.getElementById(button.dataset.target);
            if (!input) return;

            input.type = input.type === "password" ? "text" : "password";
            button.setAttribute(
                "aria-label",
                input.type === "password" ? "Show password" : "Hide password"
            );
        });
    });

    signupForm.addEventListener("submit", async event => {
        event.preventDefault();
        message.textContent = "";

        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();

        if (!name || !email || !password.value) {
            message.textContent = "Enter your name, email, and password.";
            return;
        }

        if (password.value !== confirmPassword.value) {
            message.textContent = "Passwords do not match.";
            confirmPassword.focus();
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = "Creating account...";

        try {
            await window.BulkShareApi.request("/api/auth/register", {
                method: "POST",
                auth: false,
                body: { name, email, password: password.value }
            });

            message.textContent = "Account created. Signing you in...";
            const login = await window.BulkShareApi.request("/api/auth/login", {
                method: "POST",
                auth: false,
                body: { email, password: password.value }
            });
            window.BulkShareApi.saveSession(login.token, login.user);

            const destination = window.BulkShareApi.getReturnTo("./dashboard.html");
            window.location.assign(destination);
        } catch (error) {
            console.error("Sign-up error:", error);
            message.textContent = error.message || "Unable to create your account.";
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "Sign up";
        }
    });
});