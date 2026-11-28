(function () {
  const storageKey = "akuro-auth-session";

  function getSession() {
    const value = window.sessionStorage.getItem(storageKey);
    if (!value) return null;

    try {
      const session = JSON.parse(value);
      if (typeof session.access_token === "string" && typeof session.refresh_token === "string") {
        return session;
      }
    } catch (error) {
      console.error("Sesi AKURO tidak dapat dibaca:", error);
    }
    window.sessionStorage.removeItem(storageKey);
    return null;
  }

  function setSession(session) {
    if (!session || typeof session.access_token !== "string" || typeof session.refresh_token !== "string") {
      throw new Error("Respons autentikasi tidak berisi sesi yang valid.");
    }
    window.sessionStorage.setItem(storageKey, JSON.stringify(session));
    window.dispatchEvent(new CustomEvent("akuro:auth-updated"));
  }

  function clearSession() {
    window.sessionStorage.removeItem(storageKey);
    window.dispatchEvent(new CustomEvent("akuro:auth-updated"));
  }

  async function refreshSession(session) {
    const response = await fetch("/api/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: session.refresh_token })
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload || !payload.session) {
      clearSession();
      throw new Error((payload && payload.error) || "Sesi berakhir. Silakan masuk kembali.");
    }
    setSession(payload.session);
    return payload.session;
  }

  async function request(url, options) {
    let session = getSession();
    if (!session) throw new Error("Silakan masuk terlebih dahulu.");
    if (session.expires_at && session.expires_at * 1000 < Date.now() + 60000) {
      session = await refreshSession(session);
    }

    const headers = new Headers(options && options.headers ? options.headers : {});
    headers.set("Authorization", `Bearer ${session.access_token}`);
    const response = await fetch(url, { ...options, headers });
    if (response.status === 401) clearSession();
    return response;
  }

  async function updateHeaderLinks() {
    const links = Array.from(document.querySelectorAll("[data-auth-link]"));
    const adminLinks = Array.from(document.querySelectorAll("[data-admin-link]"));
    if (!links.length && !adminLinks.length) return;

    const restoreGuestLinks = () => {
      links.forEach((link) => {
        link.href = link.dataset.guestHref;
        link.dataset.authenticated = "false";
        const label = link.querySelector("[data-auth-label]");
        if (label) label.textContent = link.dataset.guestLabel;
      });
    };

    links.forEach((link) => {
      if (!link.dataset.guestHref) link.dataset.guestHref = link.getAttribute("href");
      const label = link.querySelector("[data-auth-label]");
      if (label && !link.dataset.guestLabel) link.dataset.guestLabel = label.textContent;
    });

    if (!getSession()) {
      restoreGuestLinks();
      adminLinks.forEach((link) => { link.hidden = true; });
      return;
    }

    try {
      const response = await request("/api/auth/me");
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload || !payload.user) {
        throw new Error((payload && payload.error) || "Sesi akun tidak dapat diverifikasi.");
      }
      const { user } = payload;
      adminLinks.forEach((link) => {
        link.hidden = user.role !== "admin";
      });
      links.forEach((link) => {
        link.href = "#logout";
        link.dataset.authenticated = "true";
        link.setAttribute("aria-label", `Keluar dari akun ${user.display_name || user.email}`);
        const label = link.querySelector("[data-auth-label]");
        if (label) label.textContent = "Keluar";
      });
    } catch (error) {
      console.error("Gagal memverifikasi sesi AKURO:", error);
      adminLinks.forEach((link) => { link.hidden = true; });
      if (!getSession()) restoreGuestLinks();
    }
  }

  document.addEventListener("click", async (event) => {
    const link = event.target.closest("[data-auth-link][data-authenticated='true']");
    if (!link) return;
    event.preventDefault();
    const session = getSession();
    try {
      if (session) {
        const response = await request("/api/auth/logout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: session.refresh_token })
        });
        if (!response.ok) throw new Error("Sesi server tidak dapat dicabut.");
      }
    } catch (error) {
      console.error("Logout server gagal; sesi lokal tetap dihapus:", error);
    } finally {
      clearSession();
      window.location.reload();
    }
  });

  window.addEventListener("akuro:auth-updated", updateHeaderLinks);
  document.addEventListener("DOMContentLoaded", updateHeaderLinks);
  window.AkuroAuth = { clearSession, getSession, request, setSession };
})();
