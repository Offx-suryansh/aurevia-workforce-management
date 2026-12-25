(() => {
  document.addEventListener("DOMContentLoaded", async () => {
    if (window.lucide) lucide.createIcons();

    // Prime CSRF cookie before login submission
    try { await API.ensureCsrf(true); } catch (_) {}

    const form = $("#loginForm");
    const errorBox = $("#loginError");
    const errorText = $("#loginErrorText");
    const submitBtn = $("#loginSubmitBtn");
    const passwordInput = $("#loginPassword");
    const toggleBtn = $("#passwordToggle");

    toggleBtn?.addEventListener("click", () => {
      const isPassword = passwordInput.type === "password";
      passwordInput.type = isPassword ? "text" : "password";
      toggleBtn.innerHTML = `<i data-lucide="${isPassword ? "eye-off" : "eye"}"></i>`;
      if (window.lucide) lucide.createIcons();
    });

    function showError(msg) {
      errorText.textContent = msg;
      errorBox.classList.add("show");
    }

    form?.addEventListener("submit", async e => {
      e.preventDefault();
      errorBox.classList.remove("show");

      const username = $("#loginUsername").value.trim();
      const password = passwordInput.value;

      if (!username || !password) {
        showError("Please enter both your username and password.");
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "Signing in…";

      try {
        await API.login(username, password);
        window.location.href = "/index.html";
      } catch (err) {
        showError(err.message || "Invalid username or password.");
        submitBtn.disabled = false;
        submitBtn.innerHTML = `<i data-lucide="log-in"></i> Sign in to workspace`;
        if (window.lucide) lucide.createIcons();
      }
    });
  });
})();
