(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  window.$ = $;
  window.$$ = $$;

  window.currentUser = null;

  window.formatMoney = value => new Intl.NumberFormat(APP_CONFIG.LOCALE, {
    style: "currency",
    currency: APP_CONFIG.CURRENCY,
    maximumFractionDigits: 0
  }).format(Number(value) || 0);

  window.escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  window.initials = name => String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(x => x[0]?.toUpperCase() || "")
    .join("");

  window.isAdmin = () => window.currentUser?.role === "ADMIN";

  window.toast = (message, type = "success") => {
    const host = $("#toastHost");
    if (!host) return;
    const el = document.createElement("div");
    el.className = `toast ${type === "error" ? "error" : ""}`;
    el.innerHTML = `<i data-lucide="${type === "error" ? "alert-circle" : "check-circle-2"}"></i><span>${escapeHTML(message)}</span>`;
    host.appendChild(el);
    if (window.lucide) lucide.createIcons();
    setTimeout(() => el.remove(), 3800);
  };

  window.confirmAction = (title, message, confirmLabel = "Delete") => new Promise(resolve => {
    let backdrop = $("#aureviaConfirmModal");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "aureviaConfirmModal";
      backdrop.className = "modal-backdrop";
      backdrop.innerHTML = `
        <div class="modal modal-compact" role="alertdialog" aria-modal="true">
          <div class="modal-head">
            <div>
              <div class="eyebrow">CONFIRM ACTION</div>
              <h2 id="confirmTitle">Confirm</h2>
            </div>
            <button class="icon-btn" id="confirmCloseBtn" aria-label="Close"><i data-lucide="x"></i></button>
          </div>
          <p class="confirm-message" id="confirmBody"></p>
          <div class="modal-actions">
            <button class="btn btn-secondary" id="confirmCancelBtn">Cancel</button>
            <button class="btn btn-danger" id="confirmOkBtn">Confirm</button>
          </div>
        </div>`;
      document.body.appendChild(backdrop);
    }

    $("#confirmTitle", backdrop).textContent = title;
    $("#confirmBody", backdrop).textContent = message;
    $("#confirmOkBtn", backdrop).textContent = confirmLabel;
    backdrop.classList.add("open");
    if (window.lucide) lucide.createIcons();

    const cleanup = result => {
      backdrop.classList.remove("open");
      $("#confirmOkBtn", backdrop).onclick = null;
      $("#confirmCancelBtn", backdrop).onclick = null;
      $("#confirmCloseBtn", backdrop).onclick = null;
      backdrop.onclick = null;
      resolve(result);
    };

    $("#confirmOkBtn", backdrop).onclick = () => cleanup(true);
    $("#confirmCancelBtn", backdrop).onclick = () => cleanup(false);
    $("#confirmCloseBtn", backdrop).onclick = () => cleanup(false);
    backdrop.onclick = e => { if (e.target === backdrop) cleanup(false); };
  });

  window.setApiStatus = (online, detail = "") => {
    ["statusDot", "settingsStatusDot"].forEach(id => {
      const el = $("#" + id);
      if (el) el.className = `status-dot ${online ? "online" : "offline"}`;
    });
    ["apiStatus", "settingsApiStatus"].forEach(id => {
      const el = $("#" + id);
      if (el) el.textContent = online ? "System online" : (detail || "Connection lost");
    });
  };

  window.hideLoader = () => {
    const loader = $("#appLoader");
    if (loader) loader.classList.add("hidden");
  };

  window.loadWorkspace = async () => {
    const [employees, departments] = await Promise.all([API.getEmployees(), API.getDepartments()]);
    return {
      employees: Array.isArray(employees) ? employees : [],
      departments: Array.isArray(departments) ? departments : []
    };
  };

  window.employeeDepartmentId = e => e?.department?.id ?? e?.departmentId ?? "";
  window.employeeDepartmentName = e => e?.department?.name ?? e?.departmentName ?? "Unassigned";

  window.downloadCSV = (filename, rows) => {
    if (!rows.length) { toast("No records available to export", "error"); return; }
    const keys = Object.keys(rows[0]);
    const csv = [keys.join(","), ...rows.map(r => keys.map(k => `"${String(r[k] ?? "").replace(/"/g, '""')}"`).join(","))].join("\r\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
    toast(`Exported ${filename}`);
  };

  function applyUserToShell(user) {
    window.currentUser = user;
    const displayName = user.fullName || user.username;
    const roleLabel = user.role === "ADMIN" ? "Administrator" : "HR Manager";

    $$(".js-user-name").forEach(el => { el.textContent = displayName; });
    $$(".js-user-role").forEach(el => { el.textContent = roleLabel; });
    $$(".js-user-role-badge").forEach(el => { el.textContent = user.role; });
    $$(".js-user-initials").forEach(el => { el.textContent = initials(displayName); });

    $$(".admin-only").forEach(el => {
      el.classList.toggle("hidden-by-role", user.role !== "ADMIN");
    });

    document.dispatchEvent(new CustomEvent("aurevia:user-ready", { detail: user }));
  }

  window.bindCommon = async () => {
    if (window.lucide) lucide.createIcons();

    // Mobile sidebar drawer
    const sidebar = $("#sidebar");
    let overlay = $("#sidebarOverlay");
    if (sidebar && !overlay) {
      overlay = document.createElement("div");
      overlay.id = "sidebarOverlay";
      overlay.className = "sidebar-overlay";
      document.body.appendChild(overlay);
    }
    const toggleSidebar = open => {
      sidebar?.classList.toggle("open", open);
      overlay?.classList.toggle("open", open);
    };
    $("#menuToggle")?.addEventListener("click", () => toggleSidebar(!sidebar?.classList.contains("open")));
    overlay?.addEventListener("click", () => toggleSidebar(false));

    // Refresh
    $("#refreshBtn")?.addEventListener("click", () => {
      if (window.pageRefresh) window.pageRefresh();
      else location.reload();
    });

    // Logout
    $$(".js-logout-btn").forEach(btn => {
      btn.addEventListener("click", async () => {
        try {
          await API.logout();
        } catch (_) {}
        window.location.href = "/login.html";
      });
    });

    // Close modals
    $$("[data-close]").forEach(b => b.addEventListener("click", () => $("#" + b.dataset.close)?.classList.remove("open")));
    $$(".modal-backdrop").forEach(m => m.addEventListener("click", e => { if (e.target === m) m.classList.remove("open"); }));
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        $$(".modal-backdrop.open").forEach(m => {
          if (m.id !== "aureviaConfirmModal") m.classList.remove("open");
        });
      }
    });

    // Load authenticated user session
    try {
      const user = await API.me();
      applyUserToShell(user);
      setApiStatus(true);
    } catch (err) {
      if (err.status === 401) return; // Redirect already triggered
      setApiStatus(false, "Backend unavailable");
    }

    // Auto refresh
    const refresh = Number(localStorage.getItem("aureviaRefresh") ?? APP_CONFIG.AUTO_REFRESH_MS);
    if (refresh > 0) {
      window.autoRefreshTimer = setInterval(() => {
        if (window.pageRefresh && !document.hidden) window.pageRefresh();
      }, refresh);
    }

    // Ensure loader always clears gracefully
    setTimeout(hideLoader, 200);
  };

  document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page !== "login") {
      bindCommon();
    } else if (window.lucide) {
      lucide.createIcons();
    }
  });
})();
