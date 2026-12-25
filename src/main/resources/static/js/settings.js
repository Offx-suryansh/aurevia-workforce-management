(() => {
  async function loadUsers() {
    if (!isAdmin()) return;
    const tbody = $("#userRows");
    if (!tbody) return;
    try {
      const users = await API.listUsers();
      tbody.innerHTML = users.map(u => `
        <tr>
          <td>
            <div class="employee-cell">
              <span class="mini-avatar">${escapeHTML(initials(u.fullName || u.username))}</span>
              <span><b>${escapeHTML(u.fullName)}</b><small>@${escapeHTML(u.username)} · ${escapeHTML(u.email)}</small></span>
            </div>
          </td>
          <td><span class="pill ${u.role === "ADMIN" ? "" : "pill-neutral"}">${escapeHTML(u.role)}</span></td>
          <td>${u.active ? '<span class="badge-live">Active</span>' : '<span class="muted">Disabled</span>'}</td>
          <td class="align-right">
            ${u.username.toLowerCase() === window.currentUser?.username?.toLowerCase()
              ? '<span class="muted" style="font-size:11.5px;">Current session</span>'
              : `<button class="table-action danger" title="Remove user" data-delete-user="${u.id}" data-user-name="${escapeHTML(u.username)}"><i data-lucide="trash-2"></i></button>`}
          </td>
        </tr>`).join("") || '<tr><td colspan="4" class="empty-cell">No users found.</td></tr>';
      if (window.lucide) lucide.createIcons();
    } catch (err) {
      tbody.innerHTML = '<tr><td colspan="4" class="empty-cell">Could not load workspace accounts.</td></tr>';
    }
  }

  function populateProfile(user) {
    $("#profileFullName").textContent = user.fullName || user.username;
    $("#profileUsername").textContent = "@" + user.username;
    $("#profileEmail").textContent = user.email;
    $("#profileRole").textContent = user.role;
    if (user.role === "ADMIN") {
      loadUsers();
    }
  }

  document.addEventListener("aurevia:user-ready", e => {
    populateProfile(e.detail);
  });

  document.addEventListener("DOMContentLoaded", () => {
    $("#apiEndpoint").textContent = API.base || window.location.origin;

    const interval = $("#refreshInterval");
    interval.value = localStorage.getItem("aureviaRefresh") ?? String(APP_CONFIG.AUTO_REFRESH_MS);
    interval.addEventListener("change", () => {
      localStorage.setItem("aureviaRefresh", interval.value);
      toast("Refresh preference saved. Reload to apply.");
    });

    $("#changePasswordForm")?.addEventListener("submit", async e => {
      e.preventDefault();
      const current = $("#currentPassword").value;
      const next = $("#newPassword").value;
      const confirm = $("#confirmPassword").value;
      if (next !== confirm) {
        toast("New passwords do not match", "error");
        return;
      }
      if (next.length < 10) {
        toast("New password must be at least 10 characters", "error");
        return;
      }
      const btn = $("#savePasswordBtn");
      btn.disabled = true;
      try {
        await API.changePassword(current, next);
        $("#changePasswordForm").reset();
        toast("Password updated successfully");
      } catch (err) {
        toast(err.message, "error");
      } finally {
        btn.disabled = false;
      }
    });

    $("#openAddUserBtn")?.addEventListener("click", () => {
      $("#createUserForm").reset();
      $("#userModal").classList.add("open");
    });

    $("#createUserForm")?.addEventListener("submit", async e => {
      e.preventDefault();
      const payload = {
        username: $("#newUserUsername").value.trim(),
        fullName: $("#newUserFullName").value.trim(),
        email: $("#newUserEmail").value.trim(),
        password: $("#newUserPassword").value,
        role: $("#newUserRole").value
      };
      const btn = $("#saveUserBtn");
      btn.disabled = true;
      try {
        await API.createUser(payload);
        $("#userModal").classList.remove("open");
        toast(`Account "${payload.username}" created`);
        await loadUsers();
      } catch (err) {
        toast(err.message, "error");
      } finally {
        btn.disabled = false;
      }
    });

    $("#userRows")?.addEventListener("click", async e => {
      const btn = e.target.closest("button[data-delete-user]");
      if (!btn) return;
      const ok = await confirmAction(
        "Remove account",
        `Revoke workspace access for "${btn.dataset.userName}"?`,
        "Remove user"
      );
      if (ok) {
        try {
          await API.deleteUser(btn.dataset.deleteUser);
          toast("Account removed");
          await loadUsers();
        } catch (err) {
          toast(err.message, "error");
        }
      }
    });
  });

  window.pageRefresh = loadUsers;
})();
