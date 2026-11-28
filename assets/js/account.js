document.querySelectorAll("[data-account-form]").forEach((form) => {
  const password = form.querySelector('input[name="password"]');
  const confirmation = form.querySelector('input[name="confirm-password"]');
  const status = form.querySelector("[data-account-status]");
  const submitButton = form.querySelector('button[type="submit"]');
  const action = form.dataset.accountForm === "register" ? "register" : "login";

  function redirectAfterLogin() {
    const next = new URLSearchParams(window.location.search).get("next");
    window.location.assign(next === "cart" ? "cart.html" : "../index.html");
  }

  if (confirmation) {
    const validateConfirmation = () => {
      confirmation.setCustomValidity(
        confirmation.value && confirmation.value !== password.value
          ? "Kata sandi belum sama."
          : ""
      );
    };
    password.addEventListener("input", validateConfirmation);
    confirmation.addEventListener("input", validateConfirmation);
    validateConfirmation();
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "";
    submitButton.disabled = true;

    const formData = new FormData(form);
    const payload = {
      email: formData.get("email"),
      password: formData.get("password")
    };
    if (action === "register") payload.name = formData.get("name");

    try {
      const response = await fetch(`/api/auth/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => null);
      if (!result) throw new Error("Layanan akun belum tersedia. Coba lagi nanti.");
      if (!response.ok) throw new Error(result.error || "Autentikasi gagal. Coba lagi.");

      if (result.session) {
        window.AkuroAuth.setSession(result.session);
        redirectAfterLogin();
        return;
      }

      form.reset();
      status.textContent = result.message || "Periksa email untuk melanjutkan pendaftaran.";
    } catch (error) {
      status.textContent = error.message || "Layanan akun tidak tersedia. Coba lagi nanti.";
      console.error(`AKURO ${action} request failed:`, error);
    } finally {
      submitButton.disabled = false;
    }
  });
});
