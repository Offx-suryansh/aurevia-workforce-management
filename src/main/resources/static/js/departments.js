(() => {
  let departments = [];
  let employees = [];

  function draw() {
    const q = $("#departmentSearch").value.trim().toLowerCase();
    const arr = departments.filter(d => d.name.toLowerCase().includes(q));
    const canManage = isAdmin();

    $("#departmentCount").textContent = `${arr.length} department${arr.length === 1 ? "" : "s"}`;
    $("#departmentCards").innerHTML = arr.map(d => {
      const members = employees.filter(e => String(employeeDepartmentId(e)) === String(d.id));
      const avg = members.length ? members.reduce((s, e) => s + Number(e.salary || 0), 0) / members.length : 0;
      const actions = canManage ? `
        <div class="dept-card-actions">
          <button class="table-action" title="Edit department" data-edit="${d.id}"><i data-lucide="pencil"></i></button>
          <button class="table-action danger" title="Delete department" data-delete="${d.id}"><i data-lucide="trash-2"></i></button>
        </div>` : "";
      return `
        <article class="panel department-card">
          <div class="dept-card-top">
            <span class="dept-symbol"><i data-lucide="building-2"></i></span>
            ${actions}
          </div>
          <h3>${escapeHTML(d.name)}</h3>
          <p>Department ID #${escapeHTML(d.id)}</p>
          <div class="dept-metrics">
            <span>Employees<b>${members.length}</b></span>
            <span>Average salary<b>${formatMoney(avg)}</b></span>
          </div>
        </article>`;
    }).join("") || '<div class="panel empty-state">No departments found. Create a department to organize your workforce.</div>';

    if (window.lucide) lucide.createIcons();
  }

  async function refresh() {
    try {
      const data = await loadWorkspace();
      departments = data.departments;
      employees = data.employees;
      draw();
      setApiStatus(true);
      hideLoader();
    } catch (e) {
      if (e.status === 401) return;
      setApiStatus(false);
      $("#departmentCards").innerHTML = '<div class="panel empty-state">Unable to load departments. Verify backend connectivity.</div>';
      toast(e.message, "error");
      hideLoader();
    }
  }

  function openEdit(d) {
    $("#departmentModalTitle").textContent = d ? "Edit department" : "Add department";
    $("#departmentId").value = d?.id || "";
    $("#departmentName").value = d?.name || "";
    $("#departmentModal").classList.add("open");
  }

  document.addEventListener("aurevia:user-ready", draw);

  document.addEventListener("DOMContentLoaded", () => {
    refresh();
    $("#addDepartmentBtn")?.addEventListener("click", () => openEdit(null));
    $("#departmentSearch").addEventListener("input", draw);

    $("#departmentCards").addEventListener("click", async e => {
      const b = e.target.closest("button");
      if (!b) return;
      const id = b.dataset.edit || b.dataset.delete;
      const d = departments.find(x => String(x.id) === String(id));
      if (b.dataset.edit) openEdit(d);
      if (b.dataset.delete) {
        const ok = await confirmAction(
          "Delete department",
          `Delete "${d?.name || "this department"}"? Departments with assigned employees cannot be removed.`,
          "Delete department"
        );
        if (ok) {
          try {
            await API.deleteDepartment(id);
            toast("Department deleted");
            await refresh();
          } catch (err) {
            toast(err.message, "error");
          }
        }
      }
    });

    $("#departmentForm").addEventListener("submit", async e => {
      e.preventDefault();
      const id = $("#departmentId").value;
      const name = $("#departmentName").value.trim();
      const btn = $("#saveDepartmentBtn");
      btn.disabled = true;
      try {
        if (id) await API.updateDepartment(id, name);
        else await API.createDepartment(name);
        $("#departmentModal").classList.remove("open");
        toast(id ? "Department updated" : "Department created");
        await refresh();
      } catch (err) {
        toast(err.message, "error");
      } finally {
        btn.disabled = false;
      }
    });
  });

  window.pageRefresh = refresh;
})();
