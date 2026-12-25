(() => {
  let charts = {};
  const palette = ["#111827", "#B99A68", "#3D5A80", "#1F8A6B", "#64748B", "#C8B189", "#2B4162", "#8E7142"];

  function tooltipStyle() {
    return {
      backgroundColor: "#111827",
      titleColor: "#FFFFFF",
      bodyColor: "#E5E7EB",
      padding: 11,
      cornerRadius: 8,
      displayColors: true
    };
  }

  function renderCharts(data) {
    const groups = data.departments.map(d => {
      const members = data.employees.filter(e => String(employeeDepartmentId(e)) === String(d.id));
      return {
        name: d.name,
        count: members.length,
        avgSalary: members.length ? members.reduce((a, e) => a + Number(e.salary || 0), 0) / members.length : 0
      };
    });

    const deptCanvas = $("#departmentChart");
    if (deptCanvas) {
      if (charts.dept) charts.dept.destroy();
      const hasData = groups.some(g => g.count > 0);
      charts.dept = new Chart(deptCanvas, {
        type: "doughnut",
        data: {
          labels: hasData ? groups.map(g => g.name) : ["No employees"],
          datasets: [{
            data: hasData ? groups.map(g => g.count) : [1],
            backgroundColor: hasData ? palette : ["#E7E9ED"],
            borderColor: "#FFFFFF",
            borderWidth: 3,
            hoverOffset: hasData ? 6 : 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "74%",
          plugins: {
            legend: { display: false },
            tooltip: hasData ? tooltipStyle() : { enabled: false }
          }
        }
      });
    }

    $("#chartTotal").textContent = data.employees.length;
    $("#departmentLegend").innerHTML = groups.map((g, i) =>
      `<span class="legend-item"><i class="legend-dot" style="background:${palette[i % palette.length]}"></i>${escapeHTML(g.name)} <b>${g.count}</b></span>`
    ).join("") || '<span class="muted">No departments configured yet</span>';

    const salaryCanvas = $("#salaryChart");
    if (salaryCanvas) {
      if (charts.salary) charts.salary.destroy();
      charts.salary = new Chart(salaryCanvas, {
        type: "bar",
        data: {
          labels: groups.map(g => g.name),
          datasets: [{
            label: "Average salary",
            data: groups.map(g => g.avgSalary),
            backgroundColor: groups.map((_, i) => i % 2 === 0 ? "#111827" : "#B99A68"),
            borderRadius: 6,
            maxBarThickness: 38
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              ...tooltipStyle(),
              callbacks: { label: c => " " + formatMoney(c.raw) }
            }
          },
          scales: {
            x: {
              ticks: { color: "#8490A0", font: { size: 11, family: "Inter" } },
              grid: { display: false },
              border: { display: false }
            },
            y: {
              beginAtZero: true,
              ticks: {
                color: "#8490A0",
                font: { size: 11, family: "Inter" },
                callback: v => formatMoney(v)
              },
              grid: { color: "#EEF0F4" },
              border: { display: false }
            }
          }
        }
      });
    }
  }

  async function refresh() {
    try {
      const data = await loadWorkspace();
      setApiStatus(true);

      const em = data.employees;
      const salaries = em.map(e => Number(e.salary) || 0);
      const totalPayroll = salaries.reduce((a, b) => a + b, 0);

      $("#totalEmployees").textContent = em.length;
      $("#totalDepartments").textContent = data.departments.length;
      $("#avgSalary").textContent = formatMoney(salaries.length ? totalPayroll / salaries.length : 0);
      $("#maxSalary").textContent = formatMoney(salaries.length ? Math.max(...salaries) : 0);

      $("#recentEmployees").innerHTML = em
        .slice()
        .sort((a, b) => Number(b.id) - Number(a.id))
        .slice(0, 6)
        .map(e => `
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
          </tr>
        `).join("") || '<tr><td colspan="4" class="empty-cell">No employees in the directory yet. Add your first employee to populate live insights.</td></tr>';

      renderCharts(data);
      const synced = $("#lastUpdated");
      if (synced) synced.textContent = "Last synced " + new Date().toLocaleTimeString();
      hideLoader();
    } catch (e) {
      if (e.status === 401) return;
      setApiStatus(false, "Backend unavailable");
      $("#recentEmployees").innerHTML = '<tr><td colspan="4" class="empty-cell">Unable to load workforce records. Check backend connectivity and refresh.</td></tr>';
      toast(e.message, "error");
      hideLoader();
    }
  }

  window.pageRefresh = refresh;
  document.addEventListener("DOMContentLoaded", () => {
    const eyebrow = $("#dashboardEyebrow");
    if (eyebrow) {
      const weekday = new Date().toLocaleDateString(undefined, { weekday: "long" }).toUpperCase();
      eyebrow.textContent = `${weekday} · WORKFORCE INTELLIGENCE`;
    }
    refresh();
  });
})();
