
// Show and hide password

const passwordInput = document.getElementById("password");
const togglePassword = document.getElementById("togglePassword");

togglePassword.addEventListener("click", function () {

    if (passwordInput.type === "password") {
        passwordInput.type = "text";
        togglePassword.setAttribute("aria-label", "Hide password");
    } else {
        passwordInput.type = "password";
        togglePassword.setAttribute("aria-label", "Show password");
    }

});

// Login form

const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", function (event) {

    event.preventDefault();

    const phone = document.getElementById("phone").value.trim();
    const password = passwordInput.value;

    if (!phone || !password) {
        alert("Please enter your phone number and password.");
        return;
    }

    alert("Login form submitted successfully!");

});

// Forgot password

document.getElementById("forgotPassword").addEventListener("click", function (event) {

    event.preventDefault();

    alert("Password recovery will be available soon.");

});

// Google login

document.getElementById("googleLogin").addEventListener("click", function () {

    alert("Google sign-in will be connected soon.");

});

// Apple login

document.getElementById("appleLogin").addEventListener("click", function () {

    alert("Apple sign-in will be connected soon.");

});
