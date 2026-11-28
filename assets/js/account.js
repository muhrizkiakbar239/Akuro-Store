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

document.querySelectorAll("[data-password-toggle]").forEach((button) => {
  const input = document.getElementById(button.dataset.passwordToggle);
  if (!input) return;
  button.addEventListener("click", () => {
    const visible = input.type === "password";
    input.type = visible ? "text" : "password";
    button.textContent = visible ? "Sembunyikan" : "Tampilkan";
    button.setAttribute("aria-label", visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
    button.setAttribute("aria-pressed", String(visible));
  });
});

const forgotModal = document.querySelector("[data-forgot-modal]");
const forgotTrigger = document.querySelector("[data-forgot-password]");
const forgotClose = document.querySelector("[data-forgot-close]");
const resetForm = document.querySelector("[data-reset-form]");

function closeForgotModal() {
  if (!forgotModal) return;
  forgotModal.hidden = true;
  document.body.classList.remove("modal-open");
}

forgotTrigger?.addEventListener("click", () => {
  forgotModal.hidden = false;
  document.body.classList.add("modal-open");
  document.querySelector("#reset-email")?.focus();
});
forgotClose?.addEventListener("click", closeForgotModal);
forgotModal?.addEventListener("click", (event) => {
  if (event.target === forgotModal) closeForgotModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeForgotModal();
});

resetForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = resetForm.querySelector("[data-reset-status]");
  const submit = resetForm.querySelector("button[type=submit]");
  status.textContent = "";
  submit.disabled = true;
  try {
    const response = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: new FormData(resetForm).get("email") })
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.error || "Tautan reset password belum bisa dikirim.");
    status.textContent = result.message;
    resetForm.reset();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});
