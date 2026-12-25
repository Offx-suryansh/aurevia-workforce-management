(() => {
  let data = { employees: [], departments: [] };

  function summary() {
    const { employees, departments } = data;
    $("#rEmployees").textContent = employees.length;
    $("#rDepartments").textContent = departments.length;
    $("#rPayroll").textContent = formatMoney(employees.reduce((s, e) => s + Number(e.salary || 0), 0));

    const printDate = $("#printGeneratedAt");
    if (printDate) printDate.textContent = "Generated " + new Date().toLocaleString();

    $("#reportRows").innerHTML = departments.map(d => {
      const group = employees.filter(e => String(employeeDepartmentId(e)) === String(d.id));
      const deptPayroll = group.reduce((s, e) => s + Number(e.salary || 0), 0);
      const avg = group.length ? deptPayroll / group.length : 0;
      return `
        <tr>
          <td><b>${escapeHTML(d.name)}</b></td>
          <td>${group.length}</td>
          <td class="salary-cell">${formatMoney(avg)}</td>
          <td class="salary-cell">${formatMoney(deptPayroll)}</td>
        </tr>`;
    }).join("") || '<tr><td colspan="4" class="empty-cell">No departments available.</td></tr>';
  }

  async function refresh() {
    try {
      data = await loadWorkspace();
      summary();
      setApiStatus(true);
      hideLoader();
    } catch (e) {
      if (e.status === 401) return;
      setApiStatus(false);
      toast(e.message, "error");
      hideLoader();
    }
  }

  function employeeRows() {
    return data.employees.map(e => ({
      ID: e.id,
      Name: e.name,
      Email: e.email,
      Department: employeeDepartmentName(e),
      Salary: Number(e.salary) || 0
    }));
  }

  function deptRows() {
    return data.departments.map(d => {
      const g = data.employees.filter(e => String(employeeDepartmentId(e)) === String(d.id));
      const payroll = g.reduce((s, e) => s + Number(e.salary || 0), 0);
      return {
        ID: d.id,
        Department: d.name,
        Employees: g.length,
        AverageSalary: g.length ? Math.round(payroll / g.length) : 0,
        TotalPayroll: Math.round(payroll)
      };
    });
  }

  function exportXlsx(filename, rows, sheetName) {
    if (!window.XLSX) {
      toast("Excel export library could not load. Please check network access.", "error");
      return;
    }
    if (!rows.length) {
      toast("No records available to export", "error");
      return;
    }
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, filename);
    toast(`Exported ${filename}`);
  }

  document.addEventListener("DOMContentLoaded", () => {
    refresh();
    $("#refreshReport").addEventListener("click", refresh);
    $("#employeeCsv").addEventListener("click", () => downloadCSV("aurevia-employees.csv", employeeRows()));
    $("#employeeXlsx").addEventListener("click", () => exportXlsx("aurevia-employees.xlsx", employeeRows(), "AUREVIA Employees"));
    $("#departmentCsv").addEventListener("click", () => downloadCSV("aurevia-departments.csv", deptRows()));
    $("#departmentXlsx").addEventListener("click", () => exportXlsx("aurevia-departments.xlsx", deptRows(), "AUREVIA Departments"));
    $("#printReport").addEventListener("click", () => window.print());
  });

  window.pageRefresh = refresh;
})();
