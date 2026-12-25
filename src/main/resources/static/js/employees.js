(() => {
  let all = [];
  let departments = [];
  let page = 1;
  const pageSize = 8;

  const openModal = () => $("#employeeModal").classList.add("open");

  function fillDepartments() {
    const options = departments.map(d => `<option value="${escapeHTML(d.id)}">${escapeHTML(d.name)}</option>`).join("");
    $("#employeeDepartment").innerHTML = '<option value="">Select department</option>' + options;
    const prevFilter = $("#departmentFilter").value;
    $("#departmentFilter").innerHTML = '<option value="">All departments</option>' + options;
    $("#departmentFilter").value = prevFilter;
  }

  function filtered() {
    const q = $("#employeeSearch").value.trim().toLowerCase();
    const dep = $("#departmentFilter").value;
    const sort = $("#sortEmployees").value;
    const arr = all.filter(e =>
      (!q || [e.name, e.email, String(e.id)].some(v => String(v || "").toLowerCase().includes(q))) &&
      (!dep || String(employeeDepartmentId(e)) === dep)
    );
    arr.sort((a, b) =>
      sort === "salary-desc" ? Number(b.salary) - Number(a.salary) :
      sort === "salary-asc" ? Number(a.salary) - Number(b.salary) :
      sort === "id-desc" ? Number(b.id) - Number(a.id) :
      String(a.name).localeCompare(String(b.name))
    );
    return arr;
  }

  function draw() {
    const arr = filtered();
    const pages = Math.max(1, Math.ceil(arr.length / pageSize));
    page = Math.min(page, pages);
    const shown = arr.slice((page - 1) * pageSize, page * pageSize);
    const canDelete = isAdmin();

    $("#employeeRows").innerHTML = shown.map(e => `
      <tr>
        <td>
          <div class="employee-cell">
            <span class="mini-avatar">${escapeHTML(initials(e.name))}</span>
            <span><b>${escapeHTML(e.name)}</b><small>${escapeHTML(e.email)}</small></span>
          </div>
        </td>
        <td><span class="dept-tag">${escapeHTML(employeeDepartmentName(e))}</span></td>
        <td class="salary-cell">${formatMoney(e.salary)}</td>
        <td class="id-cell">#${escapeHTML(e.id)}</td>
        <td>
          <div class="action-group">
            <button class="table-action" title="View profile" data-view="${e.id}"><i data-lucide="eye"></i></button>
            <button class="table-action" title="Edit employee" data-edit="${e.id}"><i data-lucide="pencil"></i></button>
            ${canDelete ? `<button class="table-action danger" title="Delete employee" data-delete="${e.id}"><i data-lucide="trash-2"></i></button>` : ""}
          </div>
        </td>
      </tr>
    `).join("") || '<tr><td colspan="5" class="empty-cell">No matching employees found.</td></tr>';

    $("#employeeCount").textContent = `${arr.length} employee${arr.length === 1 ? "" : "s"} found`;
    $("#pageInfo").textContent = `Page ${page} of ${pages}`;
    $("#prevPage").disabled = page <= 1;
    $("#nextPage").disabled = page >= pages;
    if (window.lucide) lucide.createIcons();
  }

  async function refresh() {
    try {
      const data = await loadWorkspace();
      all = data.employees;
      departments = data.departments;
      fillDepartments();
      draw();
      setApiStatus(true);
      hideLoader();
    } catch (e) {
      if (e.status === 401) return;
      setApiStatus(false);
      $("#employeeRows").innerHTML = '<tr><td colspan="5" class="empty-cell">Unable to load employees. Verify backend connection and refresh.</td></tr>';
      toast(e.message, "error");
      hideLoader();
    }
  }

  function openEdit(e) {
    $("#employeeModalTitle").textContent = e ? "Edit employee" : "Add employee";
    $("#employeeId").value = e?.id || "";
    $("#employeeName").value = e?.name || "";
    $("#employeeEmail").value = e?.email || "";
    $("#employeeDepartment").value = e ? employeeDepartmentId(e) : "";
    $("#employeeSalary").value = e?.salary ?? "";
    openModal();
  }

  async function showProfile(id) {
    try {
      const e = await API.getEmployee(id);
      $("#profileContent").innerHTML = `
        <div class="profile-hero">
          <span class="mini-avatar">${escapeHTML(initials(e.name))}</span>
          <div>
            <h3>${escapeHTML(e.name)}</h3>
            <p>${escapeHTML(employeeDepartmentName(e))}</p>
          </div>
        </div>
        <div class="profile-details">
          <div class="profile-detail"><small>EMPLOYEE ID</small><b>#${escapeHTML(e.id)}</b></div>
          <div class="profile-detail"><small>ANNUAL SALARY</small><b>${formatMoney(e.salary)}</b></div>
          <div class="profile-detail" style="grid-column:1/-1"><small>EMAIL ADDRESS</small><b>${escapeHTML(e.email)}</b></div>
          <div class="profile-detail" style="grid-column:1/-1"><small>DEPARTMENT</small><b>${escapeHTML(employeeDepartmentName(e))}</b></div>
        </div>`;
      $("#profileModal").classList.add("open");
    } catch (err) {
      toast(err.message, "error");
    }
  }

  document.addEventListener("aurevia:user-ready", draw);

  document.addEventListener("DOMContentLoaded", () => {
    refresh();
    $("#addEmployeeBtn").addEventListener("click", () => openEdit(null));
    ["employeeSearch", "departmentFilter", "sortEmployees"].forEach(id =>
      $("#" + id).addEventListener(id === "employeeSearch" ? "input" : "change", () => { page = 1; draw(); })
    );
    $("#prevPage").addEventListener("click", () => { page--; draw(); });
    $("#nextPage").addEventListener("click", () => { page++; draw(); });

    $("#employeeRows").addEventListener("click", async e => {
      const b = e.target.closest("button");
      if (!b) return;
      const id = b.dataset.view || b.dataset.edit || b.dataset.delete;
      if (b.dataset.view) showProfile(id);
      if (b.dataset.edit) {
        const emp = all.find(x => String(x.id) === String(id));
        openEdit(emp);
      }
      if (b.dataset.delete) {
        const emp = all.find(x => String(x.id) === String(id));
        const ok = await confirmAction(
          "Delete employee",
          `Remove ${emp?.name || "this employee"} permanently from the directory? This action cannot be undone.`,
          "Delete employee"
        );
        if (ok) {
          try {
            await API.deleteEmployee(id);
            toast("Employee removed from directory");
            await refresh();
          } catch (err) {
            toast(err.message, "error");
          }
        }
      }
    });

    $("#employeeForm").addEventListener("submit", async e => {
      e.preventDefault();
      const id = $("#employeeId").value;
      const payload = {
        name: $("#employeeName").value.trim(),
        email: $("#employeeEmail").value.trim(),
        departmentId: Number($("#employeeDepartment").value),
        salary: Number($("#employeeSalary").value)
      };
      if (!payload.departmentId) {
        toast("Please select a department", "error");
        return;
      }
      const btn = $("#saveEmployeeBtn");
      btn.disabled = true;
      btn.textContent = "Saving…";
      try {
        if (id) await API.updateEmployee(id, payload);
        else await API.createEmployee(payload);
        $("#employeeModal").classList.remove("open");
        toast(id ? "Employee record updated" : "Employee added to directory");
        await refresh();
      } catch (err) {
        toast(err.message, "error");
      } finally {
        btn.disabled = false;
        btn.textContent = "Save employee";
      }
    });

    $("#exportEmployees").addEventListener("click", () =>
      downloadCSV("aurevia-employees.csv", all.map(e => ({
        ID: e.id,
        Name: e.name,
        Email: e.email,
        Department: employeeDepartmentName(e),
        Salary: e.salary
      })))
    );
  });

  window.pageRefresh = refresh;
})();
