/**
 * Interactive Participant Table:
 * Search, multi-filter (Divisi, Transport, Status), column sorting,
 * participant detail modal, KPI summary, and CSV export.
 */
window.RakerParticipants = (function () {
  let allParticipants = [];
  let filteredParticipants = [];
  let sortKey = "no";
  let sortDir = "asc";
  let onRowInspect = null;

  const filters = {
    query: "",
    divisi: "ALL",
    transport: "ALL",
    status: "ALL"
  };

  const els = {};

  function cacheDom() {
    els.tbody = document.getElementById("peserta-tbody");
    els.table = document.getElementById("peserta-table");
    els.search = document.getElementById("peserta-search");
    els.divisi = document.getElementById("filter-divisi");
    els.transport = document.getElementById("filter-transport");
    els.status = document.getElementById("filter-status");
    els.showing = document.getElementById("table-showing-text");
    els.resetBtn = document.getElementById("btn-reset-filters");
    els.exportBtn = document.getElementById("btn-export-peserta");
    els.kpiTotal = document.getElementById("kpi-total");
    els.kpiConfirmed = document.getElementById("kpi-confirmed");
    els.kpiPending = document.getElementById("kpi-pending");
    els.kpiDivisions = document.getElementById("kpi-divisions");
  }

  function init(items, inspectCallback) {
    onRowInspect = inspectCallback;
    cacheDom();
    bindEvents();
    setData(items);
  }

  function bindEvents() {
    if (els.search) {
      els.search.addEventListener("input", (e) => {
        filters.query = e.target.value.trim().toLowerCase();
        applyAndRender();
      });
    }

    if (els.divisi) {
      els.divisi.addEventListener("change", (e) => {
        filters.divisi = e.target.value;
        applyAndRender();
      });
    }

    if (els.transport) {
      els.transport.addEventListener("change", (e) => {
        filters.transport = e.target.value;
        applyAndRender();
      });
    }

    if (els.status) {
      els.status.addEventListener("change", (e) => {
        filters.status = e.target.value;
        applyAndRender();
      });
    }

    if (els.resetBtn) {
      els.resetBtn.addEventListener("click", resetFilters);
    }

    if (els.exportBtn) {
      els.exportBtn.addEventListener("click", exportCurrentCsv);
    }

    if (els.table) {
      const headers = els.table.querySelectorAll("th.sortable");
      headers.forEach((th) => {
        th.addEventListener("click", () => {
          const key = th.getAttribute("data-sort");
          if (sortKey === key) {
            sortDir = sortDir === "asc" ? "desc" : "asc";
          } else {
            sortKey = key;
            sortDir = "asc";
          }
          updateSortIndicators();
          applyAndRender();
        });
      });
    }
  }

  function setData(items) {
    allParticipants = Array.isArray(items) ? items : [];
    populateFilterOptions();
    updateKpis();
    applyAndRender();
  }

  function populateFilterOptions() {
    fillSelect(els.divisi, "Semua Departemen", uniqueValues("divisi"));
    fillSelect(els.transport, "Semua Kantor", uniqueValues("kantor"));
    fillSelect(els.status, "Semua Peran", uniqueValues("peran"));
  }

  function uniqueValues(key) {
    const set = new Set();
    allParticipants.forEach((p) => {
      const val = String(p[key] || "").trim();
      if (val && val !== "-") set.add(val);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  function fillSelect(selectEl, defaultLabel, values) {
    if (!selectEl) return;
    const prev = selectEl.value;
    selectEl.innerHTML = '<option value="ALL">' + defaultLabel + "</option>";
    values.forEach((v) => {
      const opt = document.createElement("option");
      opt.value = v;
      opt.textContent = v;
      selectEl.appendChild(opt);
    });
    if (values.includes(prev)) selectEl.value = prev;
  }

  function updateKpis() {
    const total = allParticipants.length;
    const confirmed = allParticipants.filter((p) => {
      const s = String(p.status || p.peran || "").toLowerCase();
      return s.includes("konfirm") || s.includes("hadir") || s.includes("peserta") || s.includes("panitia") || s.includes("bod");
    }).length;
    const pending = total - confirmed;
    const divisions = uniqueValues("divisi").length;

    if (els.kpiTotal) els.kpiTotal.textContent = String(total);
    if (els.kpiConfirmed) els.kpiConfirmed.textContent = String(confirmed);
    if (els.kpiPending) els.kpiPending.textContent = String(pending);
    if (els.kpiDivisions) els.kpiDivisions.textContent = String(divisions);
  }

  function updateSortIndicators() {
    if (!els.table) return;
    els.table.querySelectorAll("th.sortable").forEach((th) => {
      const key = th.getAttribute("data-sort");
      const arrow = th.querySelector(".sort-arrow");
      th.classList.remove("is-sorted-asc", "is-sorted-desc");
      if (key === sortKey) {
        th.classList.add(sortDir === "asc" ? "is-sorted-asc" : "is-sorted-desc");
        if (arrow) arrow.textContent = sortDir === "asc" ? "↑" : "↓";
      } else if (arrow) {
        arrow.textContent = "↕";
      }
    });
  }

  function applyAndRender() {
    filteredParticipants = allParticipants.filter((p) => {
      if (filters.divisi !== "ALL" && p.divisi !== filters.divisi) return false;
      if (filters.transport !== "ALL" && (p.kantor || p.kelompok_transport) !== filters.transport) return false;
      if (filters.status !== "ALL" && (p.peran || p.status) !== filters.status) return false;

      if (!filters.query) return true;
      const haystack = [
        p.no,
        p.nama,
        p.nip,
        p.kantor,
        p.jabatan,
        p.divisi,
        p.gender,
        p.peran,
        p.kelompok_transport,
        p.no_kamar,
        p.status,
        p.catatan
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(filters.query);
    });

    filteredParticipants.sort((a, b) => {
      const valA = String(a[sortKey] || "");
      const valB = String(b[sortKey] || "");
      const numA = Number(valA);
      const numB = Number(valB);
      let cmp = 0;
      if (!Number.isNaN(numA) && !Number.isNaN(numB) && valA !== "" && valB !== "") {
        cmp = numA - numB;
      } else {
        cmp = valA.localeCompare(valB, "id", { numeric: true, sensitivity: "base" });
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    renderTable();
  }

  function renderTable() {
    if (!els.tbody) return;

    const hasActiveFilter =
      filters.query !== "" ||
      filters.divisi !== "ALL" ||
      filters.transport !== "ALL" ||
      filters.status !== "ALL";

    if (els.resetBtn) {
      els.resetBtn.hidden = !hasActiveFilter;
    }

    if (els.showing) {
      if (filteredParticipants.length > 15) {
        els.showing.innerHTML =
          'Menampilkan <strong>15</strong> baris pertama dari <strong>' +
          filteredParticipants.length +
          '</strong> peserta <span class="table-scroll-hint">(Scroll ke bawah untuk melihat semua ' +
          filteredParticipants.length +
          ' peserta)</span>';
      } else {
        els.showing.innerHTML =
          'Menampilkan <strong>' +
          filteredParticipants.length +
          '</strong> dari <strong>' +
          allParticipants.length +
          '</strong> peserta';
      }
    }

    if (!filteredParticipants.length) {
      els.tbody.innerHTML =
        '<tr><td colspan="8" class="empty-state">Tidak ada peserta yang sesuai dengan pencarian atau filter.</td></tr>';
      return;
    }

    const fragment = document.createDocumentFragment();
    filteredParticipants.forEach((p) => {
      const tr = document.createElement("tr");
      tr.className = "participant-main-row";
      tr.setAttribute("tabindex", "0");
      tr.setAttribute("aria-expanded", "false");
      tr.setAttribute("aria-label", "Lihat detail " + p.nama);

      const roleText = p.peran || p.status || "Peserta";
      const statusClass = getStatusClass(roleText);
      const crownHtml =
        statusClass === "is-panitia"
          ? '<svg class="panitia-crown-icon" width="15" height="15" viewBox="0 0 24 24" fill="#EAB308" stroke="#422006" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 18h20l-2-11-5 4-3-6-3 6-5-4-2 11z"/><line x1="2" y1="21" x2="22" y2="21"/></svg>'
          : "";
      const isFemale =
        String(p.gender || "").toLowerCase().includes("f") ||
        String(p.gender || "").toLowerCase().includes("perempuan") ||
        String(p.gender || "").toLowerCase().includes("wanita");
      const genderClass = isFemale ? "is-female" : "is-male";
      const genderLabel = p.gender || (isFemale ? "Female" : "Male");
      const genderSymbol = isFemale ? "♀" : "♂";
      const genderHtml =
        '<span class="gender-pill ' + genderClass + '" title="' + escapeHtml(genderLabel) + '" aria-label="' + escapeHtml(genderLabel) + '">' + genderSymbol + "</span>";
      const nipLabel = p.nip || p.no_kamar || "-";
      const kantorLabel = p.kantor || p.kelompok_transport || "-";

      tr.innerHTML =
        '<td class="td-mono td-center">' + escapeHtml(p.no) + "</td>" +
        '<td><div class="participant-name-cell"><strong class="participant-name">' + escapeHtml(p.nama) + '</strong><span class="mobile-job-sub">' + escapeHtml(p.jabatan || "-") + "</span></div></td>" +
        '<td class="td-mono">' + escapeHtml(nipLabel) + "</td>" +
        '<td><div class="office-cell-wrap"><span class="office-text">' + escapeHtml(kantorLabel) + '</span><svg class="mobile-acc-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg></div></td>' +
        '<td><span class="dept-text">' + escapeHtml(p.divisi) + "</span></td>" +
        '<td><span class="job-position-text">' + escapeHtml(p.jabatan) + "</span></td>" +
        '<td class="td-center">' + genderHtml + "</td>" +
        '<td class="td-center"><span class="status-pill ' + statusClass + '">' + escapeHtml(roleText) + crownHtml + "</span></td>";

      const detailTr = document.createElement("tr");
      detailTr.className = "participant-accordion-row";
      detailTr.hidden = true;
      detailTr.innerHTML =
        '<td colspan="3" class="mobile-acc-cell">' +
        '<div class="mobile-acc-drawer">' +
        '<div class="mobile-acc-grid">' +
        '<div class="mobile-acc-item"><span class="mobile-acc-label">NIP</span><strong class="mobile-acc-val">' + escapeHtml(nipLabel) + "</strong></div>" +
        '<div class="mobile-acc-item"><span class="mobile-acc-label">Departemen</span><strong class="mobile-acc-val">' + escapeHtml(p.divisi || "-") + "</strong></div>" +
        '<div class="mobile-acc-item"><span class="mobile-acc-label">Gender</span>' + genderHtml + "</div>" +
        '<div class="mobile-acc-item"><span class="mobile-acc-label">Peran</span><span class="status-pill ' + statusClass + '">' + escapeHtml(roleText) + crownHtml + "</span></div>" +
        "</div>" +
        '<button type="button" class="btn-open-idcard">Buka ID Card Peserta →</button>' +
        "</div>" +
        "</td>";

      const openModal = () => {
        if (typeof onRowInspect === "function") onRowInspect(p);
      };

      const idCardBtn = detailTr.querySelector(".btn-open-idcard");
      if (idCardBtn) {
        idCardBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          openModal();
        });
      }

      const handleRowAction = () => {
        if (window.matchMedia("(max-width: 768px)").matches) {
          const isOpen = tr.classList.toggle("is-expanded");
          tr.setAttribute("aria-expanded", String(isOpen));
          detailTr.hidden = !isOpen;
        } else {
          openModal();
        }
      };

      tr.addEventListener("click", handleRowAction);
      tr.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleRowAction();
        }
      });

      fragment.appendChild(tr);
      fragment.appendChild(detailTr);
    });

    els.tbody.innerHTML = "";
    els.tbody.appendChild(fragment);
  }

  function resetFilters() {
    filters.query = "";
    filters.divisi = "ALL";
    filters.transport = "ALL";
    filters.status = "ALL";
    if (els.search) els.search.value = "";
    if (els.divisi) els.divisi.value = "ALL";
    if (els.transport) els.transport.value = "ALL";
    if (els.status) els.status.value = "ALL";
    applyAndRender();
  }

  function exportCurrentCsv() {
    const headers = [
      "no",
      "nama",
      "nip",
      "kantor",
      "divisi",
      "jabatan",
      "gender",
      "peran"
    ];
    const csv = window.RakerCsv.stringify(headers, filteredParticipants);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "daftar-peserta-raker-2027.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function getInitials(name) {
    const parts = String(name || "").trim().split(/\s+/);
    if (!parts.length || !parts[0]) return "PS";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function getStatusClass(status) {
    const s = String(status || "").toLowerCase();
    if (s.includes("bod") || s.includes("direksi") || s.includes("komisaris")) return "is-bod";
    if (s.includes("panitia")) return "is-panitia";
    if (s.includes("peserta")) return "is-peserta";
    if (s.includes("konfirm") || s.includes("hadir")) return "is-confirmed";
    if (s.includes("batal") || s.includes("berhalangan") || s.includes("tidak")) return "is-absent";
    return "is-pending";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  return {
    init,
    setData,
    getInitials,
    getStatusClass
  };
})();
