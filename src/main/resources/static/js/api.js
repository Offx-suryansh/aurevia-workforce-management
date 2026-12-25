(() => {
  const base = (window.APP_CONFIG?.API_BASE_URL || "").replace(/\/$/, "");
  let cachedCsrf = null;

  function readCookie(name) {
    const match = document.cookie.match(new RegExp("(?:^|; )" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "=([^;]*)"));
    return match ? decodeURIComponent(match[1]) : null;
  }

  async function ensureCsrf(force = false) {
    const cookieToken = readCookie("XSRF-TOKEN");
    if (!force && cookieToken) {
      cachedCsrf = cookieToken;
      return cookieToken;
    }
    if (!force && cachedCsrf) {
      return cachedCsrf;
    }
    const res = await fetch(`${base}/api/auth/csrf`, {
      method: "GET",
      credentials: "same-origin",
      headers: { "Accept": "application/json" }
    });
    if (res.ok) {
      const data = await res.json();
      cachedCsrf = data.token || readCookie("XSRF-TOKEN");
      return cachedCsrf;
    }
    return readCookie("XSRF-TOKEN");
  }

  async function request(path, options = {}, retriedCsrf = false) {
    const method = (options.method || "GET").toUpperCase();
    const isMutation = !["GET", "HEAD", "OPTIONS"].includes(method);
    const headers = {
      "Accept": "application/json",
      "X-Requested-With": "XMLHttpRequest",
      ...(options.headers || {})
    };

    if (!(options.body instanceof URLSearchParams) && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    if (isMutation) {
      const token = await ensureCsrf(retriedCsrf);
      if (token) headers["X-XSRF-TOKEN"] = token;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const response = await fetch(`${base}${path}`, {
        ...options,
        method,
        headers,
        credentials: "same-origin",
        signal: controller.signal
      });

      // Handle expired CSRF token once automatically
      if (response.status === 403 && isMutation && !retriedCsrf) {
        const text = await response.clone().text();
        if (text.toLowerCase().includes("csrf") || text === "") {
          cachedCsrf = null;
          return request(path, options, true);
        }
      }

      if (response.status === 401 && !path.startsWith("/api/auth/login")) {
        if (!window.location.pathname.endsWith("/login.html")) {
          window.location.href = "/login.html";
        }
      }

      const raw = await response.text();
      let data = raw;
      try { data = raw ? JSON.parse(raw) : null; } catch (_) {}

      if (!response.ok) {
        const message = typeof data === "string"
          ? (data || `Request failed (${response.status})`)
          : (data?.message || data?.error || `Request failed (${response.status})`);
        const error = new Error(message);
        error.status = response.status;
        error.fieldErrors = data?.fieldErrors || null;
        throw error;
      }

      return data;
    } finally {
      clearTimeout(timeout);
    }
  }

  window.API = {
    base,
    ensureCsrf,
    login: async (username, password) => {
      const params = new URLSearchParams({ username, password });
      const result = await request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params
      });
      cachedCsrf = null;
      return result;
    },
    logout: async () => {
      const result = await request("/api/auth/logout", { method: "POST" });
      cachedCsrf = null;
      return result;
    },
    me: () => request("/api/auth/me"),
    changePassword: (currentPassword, newPassword) =>
      request("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword })
      }),
    listUsers: () => request("/api/users"),
    createUser: (payload) =>
      request("/api/users", { method: "POST", body: JSON.stringify(payload) }),
    deleteUser: (id) =>
      request(`/api/users/${encodeURIComponent(id)}`, { method: "DELETE" }),

    getEmployees: () => request("/emp"),
    getEmployee: (id) => request(`/emp/${encodeURIComponent(id)}`),
    createEmployee: (payload) => request("/emp", { method: "POST", body: JSON.stringify(payload) }),
    updateEmployee: (id, payload) => request(`/emp/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(payload) }),
    deleteEmployee: (id) => request(`/emp/${encodeURIComponent(id)}`, { method: "DELETE" }),

    getDepartments: () => request("/departments"),
    createDepartment: (name) => request("/departments", { method: "POST", body: JSON.stringify({ name }) }),
    updateDepartment: (id, name) => request(`/departments/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ name }) }),
    deleteDepartment: (id) => request(`/departments/${encodeURIComponent(id)}`, { method: "DELETE" }),

    health: () => request("/api/health"),
    check: async () => {
      await Promise.all([request("/api/health"), request("/emp"), request("/departments")]);
      return true;
    }
  };
})();
