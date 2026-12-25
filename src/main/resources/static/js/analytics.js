(() => {
  let charts = {};
  const colors = ["#111827", "#B99A68", "#3D5A80", "#1F8A6B", "#64748B", "#C8B189", "#2B4162", "#8E7142"];

  function tooltip() {
    return {
      backgroundColor: "#111827",
      titleColor: "#FFFFFF",
      bodyColor: "#E5E7EB",
      padding: 10,
      cornerRadius: 8
    };
  }

  function baseScales() {
    return {
      x: {
        ticks: { color: "#8490A0", font: { size: 10.5, family: "Inter" } },
        grid: { display: false },
        border: { display: false }
      },
      y: {
        beginAtZero: true,
        ticks: { color: "#8490A0", font: { size: 10.5, family: "Inter" } },
        grid: { color: "#EEF0F4" },
        border: { display: false }
      }
    };
  }

  function setChart(id, type, labels, values, label, customOpts = {}) {
    const canvas = $("#" + id);
    if (!canvas) return;
    if (charts[id]) charts[id].destroy();

    const isCircular = type === "pie" || type === "doughnut";
    charts[id] = new Chart(canvas, {
      type,
      data: {
        labels,
        datasets: [{
          label,
          data: values,
          backgroundColor: type === "line"
            ? "rgba(185, 154, 104, 0.14)"
            : (type === "bar" ? labels.map((_, i) => colors[i % colors.length]) : colors),
          borderColor: type === "line" ? "#B99A68" : (isCircular ? "#FFFFFF" : "transparent"),
          borderWidth: type === "line" ? 2.5 : (isCircular ? 3 : 0),
          borderRadius: type === "bar" ? 6 : 0,
          maxBarThickness: 42,
          fill: type === "line",
          tension: 0.35,
          pointRadius: type === "line" ? 3.5 : 0,
          pointBackgroundColor: "#111827",
          pointBorderColor: "#B99A68",
          pointBorderWidth: 1.5
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: isCircular,
            position: "bottom",
            labels: {
              color: "#4A5568",
              usePointStyle: true,
              boxWidth: 8,
              font: { size: 11, family: "Inter" }
            }
          },
          tooltip: tooltip(),
          ...(customOpts.plugins || {})
        },
        ...(isCircular ? {} : { scales: baseScales() }),
        ...(customOpts.cutout ? { cutout: customOpts.cutout } : {})
      }
    });
  }

  async function refresh() {
    try {
      const d = await loadWorkspace();
      const e = d.employees;
      const salaries = e.map(x => Number(x.salary) || 0);
      const totalPayroll = salaries.reduce((a, b) => a + b, 0);
      const labels = d.departments.map(x => x.name);
      const counts = d.departments.map(dep => e.filter(x => String(employeeDepartmentId(x)) === String(dep.id)).length);
      const avgs = d.departments.map(dep => {
        const group = e.filter(x => String(employeeDepartmentId(x)) === String(dep.id));
        return group.length ? group.reduce((sum, x) => sum + Number(x.salary || 0), 0) / group.length : 0;
      });

      $("#aEmployees").textContent = e.length;
      $("#aDepartments").textContent = d.departments.length;
      $("#aAverage").textContent = formatMoney(salaries.length ? totalPayroll / salaries.length : 0);
      $("#aPayroll").textContent = formatMoney(totalPayroll);

      setChart("pieChart", "pie", labels, counts, "Employees");
      setChart("doughnutChart", "doughnut", labels, counts, "Employees", { cutout: "66%" });
      setChart("headcountChart", "bar", labels, counts, "Employees");
      setChart("salaryDeptChart", "bar", labels, avgs, "Average salary", {
        plugins: {
          legend: { display: false },
          tooltip: { ...tooltip(), callbacks: { label: c => " " + formatMoney(c.raw) } }
        }
      });

      const sorted = e.slice().sort((a, b) => String(a.name).localeCompare(String(b.name)));
      setChart("salaryLineChart", "line", sorted.map(x => x.name), sorted.map(x => Number(x.salary) || 0), "Salary", {
        plugins: {
          legend: { display: false },
          tooltip: { ...tooltip(), callbacks: { label: c => " " + formatMoney(c.raw) } }
        }
      });

      const bands = [0, 0, 0, 0, 0];
      const bandLabels = ["Below ₹3L", "₹3L–₹5L", "₹5L–₹8L", "₹8L–₹12L", "Above ₹12L"];
      salaries.forEach(v => {
        if (v < 300000) bands[0]++;
        else if (v < 500000) bands[1]++;
        else if (v < 800000) bands[2]++;
        else if (v < 1200000) bands[3]++;
        else bands[4]++;
      });
      setChart("salaryBandChart", "bar", bandLabels, bands, "Employees");

      setApiStatus(true);
      hideLoader();
    } catch (err) {
      if (err.status === 401) return;
      setApiStatus(false);
      toast(err.message, "error");
      hideLoader();
    }
  }

  window.pageRefresh = refresh;
  document.addEventListener("DOMContentLoaded", refresh);
})();
