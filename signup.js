document.querySelectorAll(".eye-toggle").forEach((button) => {
  button.addEventListener("click", () => {
    const input = document.getElementById(button.dataset.target);
    const isVisible = input.type === "text";
    input.type = isVisible ? "password" : "text";
    button.classList.toggle("visible", !isVisible);
    button.setAttribute("aria-label", isVisible ? "Show password" : "Hide password");
  });
});

document.getElementById("signupForm").addEventListener("submit", (event) => {
  event.preventDefault();
});
