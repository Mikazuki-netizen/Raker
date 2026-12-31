/**
 * Interactive Cinematic Expedition Map & Synchronized Rundown Timeline.
 * - One physical location = one marker (Location Grouping).
 * - Preserves Google Sheets dynamic data & existing API (init, setData, selectDay, stepBy).
 * - Progressive SVG route drawing, animated SIBA SURYA bus, and 800ms camera pan/zoom.
 */
window.RakerFieldMap = (function () {
  const PHASE_COLORS = {
    berangkat: "#B65A28",
    registrasi: "#2E6F8E",
    hotel: "#397B91",
    raker: "#287D65",
    ishoma: "#C49349",
    wisata: "#D97706",
    budaya: "#C49349",
    pulang: "#52647D"
  };

  const PHASE_LABELS = {
    berangkat: "Berangkat",
    registrasi: "Registrasi",
    hotel: "Hotel",
    raker: "Sesi Raker",
    ishoma: "Ishoma",
    wisata: "Wisata",
    budaya: "Wisata / Budaya",
    pulang: "Pulang"
  };

  // Physical venues on the 1:1 Roadmap Raker 2027 (1024 x 575)
  const VENUES = {
    SEM: {
      id: "SEM",
      name: "PT. SIBA SURYA",
      typeLabel: "Perjalanan Bus SMG - Jogja (Day1)",
      x: 375,
      y: 108,
      color: "#C8102E",
      confirmed: true
    },
    HOTEL: {
      id: "HOTEL",
      name: "De Djokja Hotel, Jogja",
      typeLabel: "Lokasi Utama Raker 2027 · Day 1–3",
      x: 505,
      y: 446,
      color: "#17365D",
      confirmed: true
    },
    RESTO: {
      id: "RESTO",
      name: "Makan Malam di Resto",
      typeLabel: "Amco Bakehouse Jogja · Day 2",
      x: 722,
      y: 416,
      color: "#C8102E",
      confirmed: true
    },
    MBAH_CARIK: {
      id: "MBAH_CARIK",
      name: "Jadah Tempe Mbah Carik",
      typeLabel: "Oleh-oleh Kaliurang · Day 3",
      x: 780,
      y: 120,
      color: "#17365D",
      confirmed: true
    },
    TOURISM_01: {
      id: "TOURISM_01",
      name: "ATV Oxygen Kaliurang",
      typeLabel: "Wisata ATV Kaliurang · Day 3",
      x: 194,
      y: 332,
      color: "#C8102E",
      confirmed: true
    },
    RAMINTEN: {
      id: "RAMINTEN",
      name: "The Waroeng of Raminten",
      typeLabel: "Makan Malam Kaliurang · Day 3",
      x: 822,
      y: 280,
      color: "#17365D",
      confirmed: true
    },
    BAKPIA: {
      id: "BAKPIA",
      name: "Bakpia JogKem",
      typeLabel: "Belanja Oleh-oleh & Pulang · Day 3",
      x: 294,
      y: 468,
      color: "#C8102E",
      confirmed: true
    },
    TOURISM_02: {
      id: "TOURISM_02",
      name: "Destinasi Tambahan",
      typeLabel: "Wisata Opsional",
      x: 570,
      y: 428,
      color: "#59616B",
      confirmed: false,
      statusText: "Opsional"
    }
  };

  const OVERVIEW_VIEWBOX = { x: 0, y: 0, w: 1024, h: 575 };
  let currentViewBox = { ...OVERVIEW_VIEWBOX };
  let cameraAnimId = null;
  let busAnimId = null;

  let allItems = [];
  let visibleItems = [];
  let locationGroups = [];
  let activeDay = "ALL";
  let searchQuery = "";
  let selectedId = null;
  let selectedLocationId = null;
  let panelDayFilter = "ALL";
  let liveItemId = null;
  let hasUserInteracted = false;

  const els = {};

  function cacheDom() {
    els.tabsContainer = document.getElementById("day-filter-tabs");
    els.tabIndicator = document.getElementById("day-tab-indicator");
    els.svg = document.getElementById("fieldmap-svg");
    els.pinsLayer = document.getElementById("map-pins-layer");
    els.basePath = document.getElementById("route-base-path");
    els.activePath = document.getElementById("route-active-path");
    els.unconfirmedPath = document.getElementById("route-unconfirmed-path");
    els.vehicleBus = document.getElementById("map-vehicle-bus");
    els.activeHalo = document.getElementById("active-pin-halo");
    els.stepCounter = document.getElementById("map-step-counter");
    els.prevBtn = document.getElementById("btn-prev-stop");
    els.nextBtn = document.getElementById("btn-next-stop");
    els.resetZoomBtn = document.getElementById("btn-reset-zoom");
    els.rundownList = document.getElementById("rundown-list");
    els.rundownCount = document.getElementById("rundown-visible-count");
    els.rundownSearch = document.getElementById("rundown-search");
    els.inspector = document.getElementById("checkpoint-inspector");
    els.inspDay = document.getElementById("insp-day");
    els.inspPhase = document.getElementById("insp-phase");
    els.inspTime = document.getElementById("insp-time");
    els.inspStatus = document.getElementById("insp-status");
    els.inspTitle = document.getElementById("insp-title");
    els.inspDesc = document.getElementById("insp-desc");
    els.inspLocation = document.getElementById("insp-location");
    els.inspPic = document.getElementById("insp-pic");
    els.inspDress = document.getElementById("insp-dress");
    // Location Detail Panel
    els.ldp = document.getElementById("location-detail-panel");
    els.ldpType = document.getElementById("ldp-type");
    els.ldpStatus = document.getElementById("ldp-status");
    els.ldpTitle = document.getElementById("ldp-title");
    els.ldpClose = document.getElementById("ldp-close");
    els.ldpDayTabs = document.getElementById("ldp-day-tabs");
    els.ldpList = document.getElementById("ldp-activity-list");
  }

  function init(items) {
    cacheDom();
    bindEvents();
    setData(items);
    updateTabIndicator();
    setInterval(refreshLiveHighlight, 30000);
  }

  function getNowDate() {
    try {
      const sim = new URLSearchParams(window.location.search).get("simTime");
      if (sim) {
        const d = new Date(sim);
        if (!Number.isNaN(d.getTime())) return d;
      }
    } catch (_) {}
    return new Date();
  }

  function parseTimeMins(str) {
    const m = String(str || "").match(/(\d{1,2})[:.](\d{2})/);
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  }

  function resolveDayNumberFromItem(item) {
    const t = String(item.tanggal || "").toLowerCase();
    if (t.includes("11")) return 1;
    if (t.includes("12")) return 2;
    if (t.includes("13")) return 3;
    const h = String(item.hari || "").match(/(\d+)/);
    return h ? Number(h[1]) : 0;
  }

  function findLiveSession() {
    const now = getNowDate();
    const y = now.getFullYear();
    const mo = now.getMonth() + 1;
    const d = now.getDate();
    if (y !== 2027 || mo !== 1 || d < 11 || d > 13) return null;

    const todayDayNum = d - 10; // 11->1, 12->2, 13->3
    const nowMins = now.getHours() * 60 + now.getMinutes();

    for (let i = 0; i < allItems.length; i++) {
      const item = allItems[i];
      if (resolveDayNumberFromItem(item) !== todayDayNum) continue;
      const parts = String(item.waktu || "").split(/\s*[-–]\s*/);
      const startMins = parseTimeMins(parts[0]);
      if (startMins === null) continue;
      let endMins = parts[1] ? parseTimeMins(parts[1]) : null;
      if (endMins === null) endMins = 24 * 60;
      if (endMins <= startMins) endMins = 24 * 60;
      if (nowMins >= startMins && nowMins < endMins) {
        return { id: item.id, hari: item.hari || "Day " + todayDayNum };
      }
    }
    return null;
  }

  function refreshLiveHighlight(autoFocus) {
    const live = findLiveSession();
    const nextId = live ? live.id : null;
    const changed = nextId !== liveItemId;
    liveItemId = nextId;

    if (live && (autoFocus || !hasUserInteracted)) {
      if (activeDay !== live.hari) {
        selectDay(live.hari);
      }
      if (selectedId !== live.id) {
        selectStop(live.id, true);
      }
      return;
    }

    if (changed) {
      renderList();
    }
  }

  function bindEvents() {
    if (els.tabsContainer) {
      els.tabsContainer.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-day]");
        if (!btn) return;
        hasUserInteracted = true;
        selectDay(btn.getAttribute("data-day"));
      });
    }

    if (els.rundownSearch) {
      els.rundownSearch.addEventListener("input", (e) => {
        searchQuery = e.target.value.trim().toLowerCase();
        applyFilter();
      });
    }

    if (els.prevBtn) els.prevBtn.addEventListener("click", () => stepBy(-1));
    if (els.nextBtn) els.nextBtn.addEventListener("click", () => stepBy(1));

    if (els.resetZoomBtn) {
      els.resetZoomBtn.addEventListener("click", () => {
        closeLocationPanel(true);
      });
    }

    if (els.ldpClose) {
      els.ldpClose.addEventListener("click", () => {
        closeLocationPanel(true);
      });
    }

    if (els.svg) {
      els.svg.querySelectorAll(".map-venue-card[data-venue-id]").forEach((card) => {
        const vId = card.getAttribute("data-venue-id");
        card.addEventListener("click", () => selectLocationMarker(vId));
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            selectLocationMarker(vId);
          }
        });
      });
    }

    window.addEventListener("resize", updateTabIndicator);
  }

  function setData(items) {
    allItems = Array.isArray(items) ? items : [];
    const live = findLiveSession();
    liveItemId = live ? live.id : null;
    if (live && !hasUserInteracted) {
      activeDay = live.hari;
      if (els.tabsContainer) {
        els.tabsContainer.querySelectorAll("[data-day]").forEach((btn) => {
          const isMatch = btn.getAttribute("data-day") === activeDay;
          btn.classList.toggle("is-active", isMatch);
          btn.setAttribute("aria-selected", isMatch ? "true" : "false");
        });
        updateTabIndicator();
      }
      selectedId = live.id;
    }
    applyFilter();
  }

  function selectDay(day) {
    activeDay = day || "ALL";
    if (els.tabsContainer) {
      const buttons = els.tabsContainer.querySelectorAll("[data-day]");
      buttons.forEach((btn) => {
        const isMatch = btn.getAttribute("data-day") === activeDay;
        btn.classList.toggle("is-active", isMatch);
        btn.setAttribute("aria-selected", isMatch ? "true" : "false");
      });
    }
    updateTabIndicator();
    applyFilter();
    focusDayCamera();
  }

  function updateTabIndicator() {
    if (!els.tabsContainer || !els.tabIndicator) return;
    const activeBtn = els.tabsContainer.querySelector(".segmented-tab.is-active");
    if (!activeBtn) return;
    const x = activeBtn.offsetLeft - 4;
    const w = activeBtn.offsetWidth;
    els.tabIndicator.style.width = w + "px";
    els.tabIndicator.style.transform = "translateX(" + x + "px)";
  }

  function resolveLocationId(item) {
    if (item.location_id && VENUES[item.location_id]) return item.location_id;
    const loc = (item.lokasi || "").toLowerCase();
    const title = (item.judul || "").toLowerCase();
    const text = title + " " + loc;
    if (text.includes("mbah carik") || text.includes("jadah tempe")) return "MBAH_CARIK";
    if (text.includes("raminten")) return "RAMINTEN";
    if (text.includes("bakpia") || text.includes("jogkem")) return "BAKPIA";
    if (text.includes("atv") || text.includes("oxygen")) return "TOURISM_01";
    if (item.fase === "berangkat" || item.fase === "pulang" || loc.includes("semarang") || title.includes("perjalanan bus")) return "SEM";
    if (title.includes("makan malam di resto") || loc.includes("amco") || loc.includes("allabun") || loc.includes("external") || loc.trim() === "resto") return "RESTO";
    if (loc.includes("tambahan") || title.includes("additional") || title.includes("opsional")) return "TOURISM_02";
    if (loc.includes("wisata") || loc.includes("tourism") || title.includes("wisata") || title.includes("oleh-oleh")) return "TOURISM_01";
    return "HOTEL";
  }

  function applyFilter() {
    visibleItems = allItems.filter((item) => {
      const matchesDay =
        activeDay === "ALL" ||
        (item.hari || "").toLowerCase() === activeDay.toLowerCase();
      if (!matchesDay) return false;
      if (!searchQuery) return true;
      const haystack = [item.judul, item.lokasi, item.pic, item.keterangan, item.hari]
        .join(" ")
        .toLowerCase();
      return haystack.includes(searchQuery);
    });

    if (!visibleItems.some((item) => item.id === selectedId)) {
      selectedId = visibleItems.length ? visibleItems[0].id : null;
    }

    const activeItem = visibleItems.find((i) => i.id === selectedId);
    selectedLocationId = activeItem ? resolveLocationId(activeItem) : null;

    locationGroups = buildLocationGroups(visibleItems);
    renderAll();
  }

  function buildLocationGroups(items) {
    const map = new Map();
    items.forEach((item) => {
      const locId = resolveLocationId(item);
      const venue = VENUES[locId] || VENUES.HOTEL;
      if (!map.has(locId)) {
        map.set(locId, {
          venue,
          items: [],
          days: new Set(),
          hasUnconfirmed: !venue.confirmed
        });
      }
      const grp = map.get(locId);
      grp.items.push(item);
      if (item.hari) grp.days.add(item.hari);
      if (
        item.location_status &&
        item.location_status !== "confirmed" &&
        item.location_status !== ""
      ) {
        grp.hasUnconfirmed = true;
      }
    });
    return Array.from(map.values());
  }

  function buildCurve(p1, p2, bend = -28) {
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2 + bend;
    return "M " + p1.x + " " + p1.y + " Q " + mx + " " + my + ", " + p2.x + " " + p2.y;
  }

  function renderAll() {
    renderRoutesAndVehicle();
    renderMarkers();
    renderList();
    renderInspector();
    if (els.ldp && !els.ldp.hidden && selectedLocationId) {
      renderLocationPanel(selectedLocationId);
    }
  }

  function renderRoutesAndVehicle() {
    if (!els.basePath || !els.activePath || !els.unconfirmedPath) return;

    const sem = VENUES.SEM;
    const hotel = VENUES.HOTEL;
    const resto = VENUES.RESTO;
    const t1 = VENUES.TOURISM_01;
    const t2 = VENUES.TOURISM_02;

    const hasSem = locationGroups.some((g) => g.venue.id === "SEM");
    const hasHotel = locationGroups.some((g) => g.venue.id === "HOTEL");
    const hasResto = locationGroups.some((g) => g.venue.id === "RESTO");
    const hasT1 = locationGroups.some((g) => g.venue.id === "TOURISM_01");
    const hasT2 = locationGroups.some((g) => g.venue.id === "TOURISM_02");

    // Illustrated Asphalt Road & Active Crimson Route
    let confirmedD = "";
    if (hasSem && hasHotel) {
      const isReturnOnly = activeDay === "Day 3";
      confirmedD = isReturnOnly
        ? buildCurve(hotel, sem, 36)
        : buildCurve(sem, hotel, -36);
    }
    if (hasHotel && hasResto) {
      confirmedD += (confirmedD ? " " : "") + buildCurve(hotel, resto, -18);
    }
    if (hasHotel && hasT1) {
      confirmedD += (confirmedD ? " " : "") + buildCurve(hotel, t1, 20);
    }
    els.basePath.setAttribute("d", confirmedD);
    els.activePath.setAttribute("d", confirmedD);

    // Progressive SVG path draw animation
    if (confirmedD && els.activePath.getTotalLength) {
      els.activePath.style.strokeDasharray = "8 7";
      els.activePath.style.strokeDashoffset = "0";
    }

    // Optional dashed segment only if TOURISM_02 exists
    let unconfD = "";
    if (hasT1 && hasT2) unconfD += buildCurve(t1, t2, 24) + " ";
    els.unconfirmedPath.setAttribute("d", unconfD.trim());

    // Animate SIBA SURYA Bus along confirmed route
    animateBusAlongRoute(confirmedD);
  }

  function animateBusAlongRoute(pathD) {
    if (busAnimId) {
      cancelAnimationFrame(busAnimId);
      busAnimId = null;
    }
    if (!els.vehicleBus || !els.activePath || !pathD || !els.activePath.getTotalLength) {
      if (els.vehicleBus) els.vehicleBus.style.opacity = "0";
      return;
    }
    els.vehicleBus.style.opacity = "1";
    const total = els.activePath.getTotalLength();
    if (!total) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      const mid = els.activePath.getPointAtLength(total * 0.5);
      els.vehicleBus.setAttribute("transform", "translate(" + mid.x + ", " + mid.y + ")");
      return;
    }

    const duration = 5200;
    let startTs = null;
    const step = (ts) => {
      if (!startTs) startTs = ts;
      const t = ((ts - startTs) % duration) / duration;
      const dist = t * total;
      const pt = els.activePath.getPointAtLength(dist);
      const ahead = els.activePath.getPointAtLength(Math.min(total, dist + 4));
      const angle = (Math.atan2(ahead.y - pt.y, ahead.x - pt.x) * 180) / Math.PI;
      // Keep bus upright if moving right-to-left (return leg)
      const flip = Math.abs(angle) > 90 ? " scale(1, -1)" : "";
      els.vehicleBus.setAttribute(
        "transform",
        "translate(" + pt.x.toFixed(1) + ", " + pt.y.toFixed(1) + ") rotate(" + angle.toFixed(1) + ")" + flip
      );
      busAnimId = requestAnimationFrame(step);
    };
    busAnimId = requestAnimationFrame(step);
  }

  function renderMarkers() {
    if (!els.pinsLayer) return;

    const activeVenue = selectedLocationId ? VENUES[selectedLocationId] : null;
    if (els.activeHalo && activeVenue) {
      els.activeHalo.style.opacity = "1";
      els.activeHalo.style.transform = "translate(" + activeVenue.x + "px, " + activeVenue.y + "px)";
    } else if (els.activeHalo) {
      els.activeHalo.style.opacity = "0";
    }

    els.pinsLayer.innerHTML = "";
    const svgNs = "http://www.w3.org/2000/svg";

    locationGroups.forEach((grp) => {
      const v = grp.venue;
      const isSelected = v.id === selectedLocationId;

      const g = document.createElementNS(svgNs, "g");
      g.setAttribute(
        "class",
        "map-pin" + (isSelected ? " is-active" : "") + (!v.confirmed ? " is-unconfirmed" : "")
      );
      g.setAttribute("transform", "translate(" + v.x + ", " + v.y + ")");
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.setAttribute("aria-label", v.name + " (" + grp.items.length + " agenda)");

      const hit = document.createElementNS(svgNs, "circle");
      hit.setAttribute("cy", "-16");
      hit.setAttribute("r", "24");
      hit.setAttribute("fill", "transparent");

      // Clean Teardrop Map Pin Icon (anchored at tip 0,0 so it never covers labels)
      const pinBody = document.createElementNS(svgNs, "path");
      pinBody.setAttribute("d", "M 0 0 C -7 -9 -11 -15 -11 -21 A 11 11 0 1 1 11 -21 C 11 -15 7 -9 0 0 Z");
      pinBody.setAttribute("fill", v.color);
      pinBody.setAttribute("class", "map-pin-circle");
      if (!v.confirmed) {
        pinBody.setAttribute("stroke-dasharray", "3 2");
      }

      const pinDot = document.createElementNS(svgNs, "circle");
      pinDot.setAttribute("cx", "0");
      pinDot.setAttribute("cy", "-21");
      pinDot.setAttribute("r", "4.2");
      pinDot.setAttribute("fill", "#FFFFFF");
      pinDot.setAttribute("pointer-events", "none");

      // Compact tooltip (only visible on hover or active pin)
      const tooltip = document.createElementNS(svgNs, "g");
      tooltip.setAttribute("class", "map-pin-tooltip");
      const labelText = v.name + (grp.items.length > 1 ? " · " + grp.items.length + " agenda" : "");
      const labelWidth = Math.max(84, labelText.length * 5.6 + 16);

      const labelBg = document.createElementNS(svgNs, "rect");
      labelBg.setAttribute("x", String(-labelWidth / 2));
      labelBg.setAttribute("y", "-54");
      labelBg.setAttribute("width", String(labelWidth));
      labelBg.setAttribute("height", "18");
      labelBg.setAttribute("rx", "6");
      labelBg.setAttribute("class", "map-pin-label-bg");

      const labelTxt = document.createElementNS(svgNs, "text");
      labelTxt.setAttribute("y", "-42");
      labelTxt.setAttribute("text-anchor", "middle");
      labelTxt.setAttribute("class", "map-pin-label");
      labelTxt.textContent = labelText;

      tooltip.appendChild(labelBg);
      tooltip.appendChild(labelTxt);

      g.appendChild(hit);
      g.appendChild(pinBody);
      g.appendChild(pinDot);
      g.appendChild(tooltip);

      const onSelectMarker = () => selectLocationMarker(v.id);
      g.addEventListener("click", onSelectMarker);
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelectMarker();
        }
      });

      els.pinsLayer.appendChild(g);
    });

    const selectedIdx = visibleItems.findIndex((i) => i.id === selectedId);
    if (els.stepCounter) {
      els.stepCounter.textContent = visibleItems.length
        ? "Pos " + (selectedIdx + 1) + " / " + visibleItems.length
        : "0 Pos";
    }
    if (els.prevBtn) els.prevBtn.disabled = selectedIdx <= 0;
    if (els.nextBtn) els.nextBtn.disabled = selectedIdx < 0 || selectedIdx >= visibleItems.length - 1;
  }

  function selectLocationMarker(locId) {
    selectedLocationId = locId;
    const grp = locationGroups.find((g) => g.venue.id === locId);
    if (grp && grp.items.length) {
      if (!grp.items.some((i) => i.id === selectedId)) {
        selectedId = grp.items[0].id;
      }
    }
    panelDayFilter = activeDay !== "ALL" ? activeDay : "ALL";
    renderAll();
    renderLocationPanel(locId);
    zoomToVenue(VENUES[locId]);
  }

  function renderLocationPanel(locId) {
    if (!els.ldp) return;
    const grp = locationGroups.find((g) => g.venue.id === locId);
    if (!grp) {
      els.ldp.hidden = true;
      return;
    }

    const v = grp.venue;
    els.ldp.hidden = false;
    if (els.resetZoomBtn) els.resetZoomBtn.hidden = false;

    if (els.ldpTitle) els.ldpTitle.textContent = v.name;
    if (els.ldpType) els.ldpType.textContent = v.typeLabel;
    if (els.ldpStatus) {
      if (!v.confirmed && v.statusText) {
        els.ldpStatus.textContent = v.statusText;
        els.ldpStatus.hidden = false;
      } else {
        els.ldpStatus.hidden = true;
      }
    }

    const days = Array.from(grp.days);
    if (els.ldpDayTabs) {
      if (days.length > 1) {
        els.ldpDayTabs.hidden = false;
        const tabOptions = ["ALL"].concat(days);
        els.ldpDayTabs.innerHTML = tabOptions
          .map((d) => {
            const label = d === "ALL" ? "Semua Hari" : d;
            const active = panelDayFilter === d ? " is-active" : "";
            return '<button type="button" class="ldp-day-btn' + active + '" data-ldp-day="' + escapeHtml(d) + '">' + escapeHtml(label) + "</button>";
          })
          .join("");
        els.ldpDayTabs.querySelectorAll("[data-ldp-day]").forEach((btn) => {
          btn.addEventListener("click", () => {
            panelDayFilter = btn.getAttribute("data-ldp-day");
            renderLocationPanel(locId);
          });
        });
      } else {
        els.ldpDayTabs.hidden = true;
        panelDayFilter = "ALL";
      }
    }

    if (els.ldpList) {
      const itemsToShow = panelDayFilter === "ALL"
        ? grp.items
        : grp.items.filter((i) => i.hari === panelDayFilter);

      els.ldpList.innerHTML = itemsToShow
        .map((item) => {
          const activeClass = item.id === selectedId ? " is-active" : "";
          return (
            '<li><button type="button" class="ldp-act-btn' + activeClass + '" data-ldp-item="' + escapeHtml(item.id) + '">' +
            '<span class="ldp-act-meta">' + escapeHtml(item.hari) + " · " + escapeHtml(item.waktu) + "</span>" +
            '<strong>' + escapeHtml(item.judul) + "</strong>" +
            "</button></li>"
          );
        })
        .join("");

      els.ldpList.querySelectorAll("[data-ldp-item]").forEach((btn) => {
        btn.addEventListener("click", () => {
          selectStop(btn.getAttribute("data-ldp-item"), true);
        });
      });
    }
  }

  function closeLocationPanel(resetCamera) {
    if (els.ldp) els.ldp.hidden = true;
    if (els.resetZoomBtn) els.resetZoomBtn.hidden = true;
    if (resetCamera) animateCameraTo(OVERVIEW_VIEWBOX, 800);
  }

  function zoomToVenue(venue) {
    if (!venue) return;
    const w = 480;
    const h = 272;
    const x = Math.max(0, Math.min(920 - w, venue.x - w / 2));
    const y = Math.max(0, Math.min(520 - h, venue.y - h / 2));
    animateCameraTo({ x, y, w, h }, 800);
  }

  function focusDayCamera() {
    if (activeDay === "ALL" || !locationGroups.length) {
      closeLocationPanel(false);
      animateCameraTo(OVERVIEW_VIEWBOX, 800);
      return;
    }
    const xs = locationGroups.map((g) => g.venue.x);
    const ys = locationGroups.map((g) => g.venue.y);
    const minX = Math.max(0, Math.min(...xs) - 140);
    const maxX = Math.min(920, Math.max(...xs) + 140);
    const minY = Math.max(0, Math.min(...ys) - 110);
    const maxY = Math.min(520, Math.max(...ys) + 110);
    let w = Math.max(460, maxX - minX);
    let h = (w * 520) / 920;
    if (minY + h < maxY) {
      h = Math.max(260, maxY - minY);
      w = (h * 920) / 520;
    }
    const x = Math.max(0, Math.min(920 - w, (minX + maxX) / 2 - w / 2));
    const y = Math.max(0, Math.min(520 - h, (minY + maxY) / 2 - h / 2));
    animateCameraTo({ x, y, w, h }, 800);
    if (els.resetZoomBtn) els.resetZoomBtn.hidden = false;
  }

  function animateCameraTo(target, duration) {
    if (!els.svg) return;
    if (cameraAnimId) {
      cancelAnimationFrame(cameraAnimId);
      cameraAnimId = null;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      currentViewBox = { ...target };
      els.svg.setAttribute("viewBox", `${target.x} ${target.y} ${target.w} ${target.h}`);
      return;
    }
    const start = { ...currentViewBox };
    let startTs = null;
    const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

    const frame = (ts) => {
      if (!startTs) startTs = ts;
      const raw = Math.min(1, (ts - startTs) / duration);
      const t = easeInOut(raw);
      currentViewBox = {
        x: start.x + (target.x - start.x) * t,
        y: start.y + (target.y - start.y) * t,
        w: start.w + (target.w - start.w) * t,
        h: start.h + (target.h - start.h) * t
      };
      els.svg.setAttribute(
        "viewBox",
        `${currentViewBox.x.toFixed(1)} ${currentViewBox.y.toFixed(1)} ${currentViewBox.w.toFixed(1)} ${currentViewBox.h.toFixed(1)}`
      );
      if (raw < 1) cameraAnimId = requestAnimationFrame(frame);
      else cameraAnimId = null;
    };
    cameraAnimId = requestAnimationFrame(frame);
  }

  function getCategoryIcon(item) {
    const fase = (item.fase || "").toLowerCase();
    const judul = (item.judul || "").toLowerCase();

    if (fase === "berangkat") {
      return (
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M19 17h2l.64-2.54A6 6 0 0 0 22 13V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7c0 .41.04.82.12 1.21L3 17h2"></path>' +
        '<circle cx="7" cy="17" r="2"></circle><path d="M9 17h6"></path><circle cx="17" cy="17" r="2"></circle>' +
        '</svg>'
      );
    }
    if (fase === "hotel") {
      if (judul.includes("check-out") || judul.includes("pulang") || judul.includes("persiapan")) {
        return (
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<rect x="3" y="7" width="18" height="13" rx="2"></rect><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>' +
          '<line x1="12" y1="12" x2="12" y2="12.01"></line>' +
          '</svg>'
        );
      }
      return (
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M3 7v13M21 7v13M3 13h18M6 7h12a3 3 0 0 1 3 3v3H3v-3a3 3 0 0 1 3-3z"></path>' +
        '</svg>'
      );
    }
    if (fase === "raker") {
      if (judul.includes("presentasi") || judul.includes("pleno") || judul.includes("roadmap")) {
        return (
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<rect x="2" y="3" width="20" height="14" rx="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line>' +
          '<path d="m7 10 3 3 7-7"></path>' +
          '</svg>'
        );
      }
      if (judul.includes("penandatanganan") || judul.includes("komitmen") || judul.includes("penutupan")) {
        return (
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline>' +
          '<line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line>' +
          '</svg>'
        );
      }
      return (
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle>' +
        '<path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>' +
        '</svg>'
      );
    }
    if (fase === "ishoma") {
      return (
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M18 8h1a4 4 0 0 1 0 8h-1"></path><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path>' +
        '<line x1="6" y1="1" x2="6" y2="4"></line><line x1="10" y1="1" x2="10" y2="4"></line><line x1="14" y1="1" x2="14" y2="4"></line>' +
        '</svg>'
      );
    }
    if (fase === "budaya") {
      return (
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle>' +
        '<path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>' +
        '</svg>'
      );
    }
    if (fase === "pulang") {
      return (
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<rect x="3" y="4" width="18" height="13" rx="2"></rect><circle cx="7" cy="18" r="2"></circle><circle cx="17" cy="18" r="2"></circle>' +
        '<line x1="3" y1="11" x2="21" y2="11"></line>' +
        '</svg>'
      );
    }
    return (
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline>' +
      '</svg>'
    );
  }

  function renderList() {
    if (!els.rundownList) return;
    if (els.rundownCount) {
      els.rundownCount.textContent = visibleItems.length + " agenda";
    }

    if (!visibleItems.length) {
      els.rundownList.innerHTML = '<div class="empty-state">Tidak ada agenda yang cocok dengan filter saat ini.</div>';
      return;
    }

    const fragment = document.createDocumentFragment();
    visibleItems.forEach((item, idx) => {
      const isLive = item.id === liveItemId;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rundown-item" + (item.id === selectedId ? " is-active" : "") + (isLive ? " is-live-now" : "");
      btn.setAttribute("data-rundown-id", item.id);
      btn.setAttribute("aria-pressed", item.id === selectedId ? "true" : "false");

      const color = PHASE_COLORS[item.fase] || "#287D65";
      const globalIdx = allItems.findIndex((x) => x.id === item.id);
      const seqNum = globalIdx >= 0 ? String(globalIdx + 1).padStart(2, "0") : String(idx + 1).padStart(2, "0");
      const dateParts = (item.tanggal || "").trim().split(/\s+/);
      const badgeDay = dateParts[0] && /^\d+$/.test(dateParts[0]) ? dateParts[0].padStart(2, "0") : seqNum;
      const month = (dateParts[1] || "JAN").toUpperCase();
      const cleanTime = (item.waktu || "").replace(/\s*-\s*/g, " – ");
      const dateDisplay = (item.hari || "Day 1") + (item.tanggal ? " • " + item.tanggal : "");

      btn.innerHTML =
        '<div class="ri-timeline-node" aria-hidden="true">' +
          '<span class="ri-dot" style="background:' + color + '"></span>' +
        '</div>' +
        '<div class="ri-badge" style="background:' + color + '">' +
          '<span class="ri-badge-num">' + escapeHtml(badgeDay) + '</span>' +
          '<span class="ri-badge-month">' + escapeHtml(month) + '</span>' +
        '</div>' +
        '<div class="ri-body">' +
          '<div class="ri-header-row">' +
            '<div class="ri-header-left">' +
              '<span class="ri-cat-icon" aria-hidden="true">' + getCategoryIcon(item) + '</span>' +
              '<span class="ri-date">' + escapeHtml(dateDisplay) + '</span>' +
            '</div>' +
            '<div class="ri-time-pill">' +
              (isLive ? '<span class="ri-live-dot" aria-hidden="true"></span><span class="ri-live-tag">LIVE</span>' : "") +
              '<svg class="ri-clock-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
                '<circle cx="12" cy="12" r="10"></circle>' +
                '<polyline points="12 6 12 12 16 14"></polyline>' +
              '</svg>' +
              '<span>' + escapeHtml(cleanTime) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="ri-title" title="' + escapeHtml(item.judul) + '">' + escapeHtml(item.judul) + '</div>' +
          '<div class="ri-loc" title="' + escapeHtml(item.lokasi) + '">' +
            '<svg class="ri-loc-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
              '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>' +
              '<circle cx="12" cy="10" r="3"></circle>' +
            '</svg>' +
            '<span>' + escapeHtml(item.lokasi) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="ri-flourish" aria-hidden="true">' +
          '<svg width="42" height="42" viewBox="0 0 44 44" fill="none">' +
            '<path d="M44 44 C26 44 44 26 22 22 C14 20 20 14 24 10 C28 6 36 8 36 14 C36 18 30 20 26 20 C18 20 12 14 12 6 C12 2 15 0 18 0" stroke="#C49349" stroke-width="1.2" stroke-linecap="round" opacity="0.35"/>' +
            '<path d="M44 32 C36 32 32 36 32 44" stroke="#C49349" stroke-width="1" stroke-linecap="round" opacity="0.25"/>' +
          '</svg>' +
        '</div>';

      btn.addEventListener("click", () => selectStop(item.id, false));
      fragment.appendChild(btn);
    });

    els.rundownList.innerHTML = "";
    els.rundownList.appendChild(fragment);
  }

  function renderInspector() {
    const item = visibleItems.find((i) => i.id === selectedId);
    if (!item) {
      els.inspTitle.textContent = "Tidak ada agenda terpilih";
      els.inspDesc.textContent = "Pilih hari atau reset pencarian untuk melihat rute acara.";
      els.inspDay.textContent = "-";
      els.inspPhase.textContent = "-";
      els.inspTime.textContent = "-";
      els.inspStatus.textContent = "-";
      els.inspLocation.textContent = "-";
      els.inspPic.textContent = "-";
      els.inspDress.textContent = "-";
      return;
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reducedMotion && els.inspector) {
      els.inspector.classList.add("is-swapping");
      requestAnimationFrame(() => {
        els.inspector.classList.remove("is-swapping");
      });
    }

    els.inspDay.textContent = item.hari + (item.tanggal ? " · " + item.tanggal : "");
    const rawPhase = String(item.fase || "").trim();
    els.inspPhase.textContent =
      PHASE_LABELS[rawPhase] ||
      (rawPhase ? rawPhase.charAt(0).toUpperCase() + rawPhase.slice(1) : "-");
    els.inspTime.textContent = item.waktu;
    els.inspStatus.textContent = item.status || "Terjadwal";
    els.inspTitle.textContent = item.judul;
    els.inspDesc.textContent = item.keterangan;
    els.inspLocation.textContent = item.lokasi;
    els.inspPic.textContent = item.pic;
    els.inspDress.textContent = getOfficialDressCode(item.hari, item.dress_code);
  }

  function getOfficialDressCode(hari, fallback) {
    const clean = String(fallback || "").trim();
    if (clean && clean !== "-") return clean;
    const m = String(hari || "").match(/(\d+)/);
    const dayNum = m ? Number(m[1]) : 0;
    const list = (window.RAKER_CONFIG && window.RAKER_CONFIG.event && window.RAKER_CONFIG.event.dressCodes) || [];
    const match = list.find((d) => Number(d.day) === dayNum);
    return (match && match.attire) || "-";
  }

  function selectStop(id, scrollListIntoView) {
    selectedId = id;
    const item = visibleItems.find((i) => i.id === id);
    if (item) {
      selectedLocationId = resolveLocationId(item);
    }
    renderAll();
    if (scrollListIntoView && els.rundownList) {
      const targetRow = els.rundownList.querySelector('[data-rundown-id="' + CSS.escape(id) + '"]');
      if (targetRow) {
        const listRect = els.rundownList.getBoundingClientRect();
        const rowRect = targetRow.getBoundingClientRect();
        const offsetTop = rowRect.top - listRect.top + els.rundownList.scrollTop;
        const targetTop = offsetTop - els.rundownList.clientHeight / 2 + targetRow.offsetHeight / 2;
        els.rundownList.scrollTo({
          top: Math.max(0, targetTop),
          behavior: "smooth"
        });
      }
    }
  }

  function stepBy(delta) {
    if (!visibleItems.length) return;
    const idx = visibleItems.findIndex((i) => i.id === selectedId);
    const nextIdx = Math.max(0, Math.min(visibleItems.length - 1, idx + delta));
    selectStop(visibleItems[nextIdx].id, true);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function focusEvent(opts) {
    const options = opts || {};
    const requestedDay = options.day || "ALL";
    const locId = options.locId || null;
    const matchers = Array.isArray(options.keywords) ? options.keywords : [];
    const pickLast = Boolean(options.pickLast);

    // Clear search so target item is never hidden
    if (searchQuery) {
      searchQuery = "";
      if (els.searchInput) els.searchInput.value = "";
    }

    // Apply day tab without hijacking camera
    activeDay = requestedDay;
    if (els.tabsContainer) {
      els.tabsContainer.querySelectorAll("[data-day]").forEach((btn) => {
        const isMatch = btn.getAttribute("data-day") === activeDay;
        btn.classList.toggle("is-active", isMatch);
        btn.setAttribute("aria-selected", isMatch ? "true" : "false");
      });
    }
    updateTabIndicator();
    applyFilter();

    function findBestItem(list) {
      if (!list.length) return null;
      const ordered = pickLast ? [...list].reverse() : list;

      if (matchers.length) {
        // Priority 1: Match directly in item title (judul)
        for (const kw of matchers) {
          const needle = kw.toLowerCase();
          const titleHit = ordered.find((item) => (item.judul || "").toLowerCase().includes(needle));
          if (titleHit) return titleHit;
        }
        // Priority 2: Match across combined fields
        for (const kw of matchers) {
          const needle = kw.toLowerCase();
          const hit = ordered.find((item) => {
            const hay = ((item.judul || "") + " " + (item.lokasi || "") + " " + (item.fase || "") + " " + (item.keterangan || "")).toLowerCase();
            return hay.includes(needle);
          });
          if (hit) return hit;
        }
      }

      if (locId) {
        const byLoc = ordered.find((item) => resolveLocationId(item) === locId);
        if (byLoc) return byLoc;
      }

      return pickLast ? list[list.length - 1] : list[0];
    }

    let targetItem = findBestItem(visibleItems);
    // If current day filter missed the venue/event, fall back to ALL days
    if (!targetItem && activeDay !== "ALL") {
      activeDay = "ALL";
      if (els.tabsContainer) {
        els.tabsContainer.querySelectorAll("[data-day]").forEach((btn) => {
          const isMatch = btn.getAttribute("data-day") === "ALL";
          btn.classList.toggle("is-active", isMatch);
          btn.setAttribute("aria-selected", isMatch ? "true" : "false");
        });
      }
      updateTabIndicator();
      applyFilter();
      targetItem = findBestItem(visibleItems);
    }

    const finalLocId = (targetItem && resolveLocationId(targetItem)) || (locId && VENUES[locId] ? locId : null);
    if (finalLocId) selectedLocationId = finalLocId;

    if (targetItem) {
      selectStop(targetItem.id, false);
      // Ensure inner rundown scroll runs after outer page smooth scroll starts
      const scrollId = targetItem.id;
      setTimeout(() => {
        if (!els.rundownList) return;
        const targetRow = els.rundownList.querySelector('[data-rundown-id="' + CSS.escape(scrollId) + '"]');
        if (targetRow) {
          const listRect = els.rundownList.getBoundingClientRect();
          const rowRect = targetRow.getBoundingClientRect();
          const offsetTop = rowRect.top - listRect.top + els.rundownList.scrollTop;
          const targetTop = Math.max(0, offsetTop - els.rundownList.clientHeight / 2 + targetRow.offsetHeight / 2);
          els.rundownList.scrollTo({ top: targetTop, behavior: "smooth" });
        }
      }, 180);
    } else {
      renderAll();
    }

    // Keep full overview map visible with glowing pin halo (no popup drawer covering the map)
    closeLocationPanel(false);
    animateCameraTo(OVERVIEW_VIEWBOX, 550);
  }

  function focusVenue(locId, day) {
    focusEvent({ locId, day: day || "ALL" });
  }

  function focusLastStop(day) {
    focusEvent({
      day: day || "Day 3",
      locId: "SEM",
      keywords: ["pulang", "jogjakarta - semarang", "jogja - semarang", "perjalanan bus jogja"],
      pickLast: true
    });
  }

  return {
    init,
    setData,
    selectDay,
    stepBy,
    focusEvent,
    focusVenue,
    focusLastStop
  };
})();
