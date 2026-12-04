/**
 * Main Application Orchestrator — Raker 2027
 */
(function () {
  const MODAL_CLOSE_MS = 190;
  let activeModalId = null;

  const dom = {
    refreshBtn: document.getElementById("btn-refresh-data"),
    openSheetBtn: document.getElementById("btn-open-sheet-modal"),
    footerSheetBtn: document.getElementById("btn-footer-sheet"),
    syncDot: document.getElementById("sync-dot"),
    syncLabel: document.getElementById("sync-label"),
    heroSyncNote: document.getElementById("hero-sync-note"),
    rundownSourceTag: document.getElementById("rundown-source-tag"),
    pesertaSourceTag: document.getElementById("peserta-source-tag"),
    statSessions: document.getElementById("stat-total-sessions"),
    statParticipants: document.getElementById("stat-total-participants"),
    modalSyncStatus: document.getElementById("modal-sync-status"),
    sheetForm: document.getElementById("sheet-config-form"),
    inputSheetUrl: document.getElementById("input-sheet-url"),
    inputRundownTab: document.getElementById("input-rundown-tab"),
    inputPesertaTab: document.getElementById("input-peserta-tab"),
    inputRundownCsv: document.getElementById("input-rundown-csv"),
    inputPesertaCsv: document.getElementById("input-peserta-csv"),
    resetDemoBtn: document.getElementById("btn-reset-demo"),
    toastContainer: document.getElementById("toast-container")
  };

  async function bootstrap() {
    window.RakerFieldMap.init(window.RAKER_DEFAULT_DATA.rundown);
    window.RakerParticipants.init(window.RAKER_DEFAULT_DATA.peserta, openParticipantModal);

    setupOpeningCurtain();
    setupBackgroundAudio();
    setupMemoriesGallery();
    bindGlobalInteractions();
    populateSheetFormFromSettings();
    setupScrollMotion();
    await syncSpreadsheetData(false);
    setupAutoSync();
  }

  let lastSyncAt = 0;

  function setupAutoSync() {
    lastSyncAt = Date.now();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && Date.now() - lastSyncAt > 15000) {
        lastSyncAt = Date.now();
        syncSpreadsheetData(false);
      }
    });
    setInterval(() => {
      if (document.visibilityState === "visible") {
        lastSyncAt = Date.now();
        syncSpreadsheetData(false);
      }
    }, 60000);
  }

  function bindGlobalInteractions() {
    // Interactive Bus Overtake Animation (Click bus to speed up & overtake truck)
    const busRig = document.getElementById("px-bus-rig");
    if (busRig) {
      const triggerOvertake = () => {
        if (busRig.classList.contains("is-overtaking")) return;
        busRig.classList.add("is-overtaking");
      };
      busRig.addEventListener("click", triggerOvertake);
      busRig.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          triggerOvertake();
        }
      });
      busRig.addEventListener("animationend", (e) => {
        if (e.animationName === "pxBusOvertake") {
          busRig.classList.remove("is-overtaking");
        }
      });
    }

    // Interactive 8-Bit Truck <-> Robot Transform & Run Animation
    const truckRig = document.getElementById("px-truck-rig");
    const robotSprite = document.getElementById("px-robot-sprite");
    if (truckRig && robotSprite) {
      const transformFrames = [
        "assets/siba-robot-f2.webp?v=20261204s",
        "assets/siba-robot-f3.webp?v=20261204s",
        "assets/siba-robot-f4.webp?v=20261204s",
        "assets/siba-robot-f5.webp?v=20261204s"
      ];
      const runFrames = [
        "assets/siba-robot-r1.webp?v=20261204s",
        "assets/siba-robot-r2.webp?v=20261204s"
      ];
      // Preload all 8-bit sprites for zero-flicker frame stepping
      transformFrames.concat(runFrames).forEach((src) => {
        const pre = new Image();
        pre.src = src;
      });

      let isAnimatingRobot = false;
      let runTimer = null;
      let runIdx = 0;

      const clearTimers = () => {
        if (runTimer) {
          clearInterval(runTimer);
          runTimer = null;
        }
      };

      const startRobotCycle = () => {
        if (isAnimatingRobot) return;
        isAnimatingRobot = true;
        clearTimers();

        robotSprite.hidden = false;
        robotSprite.src = transformFrames[0];
        truckRig.classList.add("is-robot-mode");

        transformFrames.forEach((src, i) => {
          setTimeout(() => {
            if (!isAnimatingRobot) return;
            robotSprite.src = src;
          }, i * 135);
        });

        setTimeout(() => {
          if (!isAnimatingRobot) return;
          runIdx = 0;
          robotSprite.src = runFrames[0];
          truckRig.classList.add("is-robot-running");
          runTimer = setInterval(() => {
            runIdx = (runIdx + 1) % runFrames.length;
            robotSprite.src = runFrames[runIdx];
          }, 180);
        }, transformFrames.length * 135);
      };

      truckRig.addEventListener("animationend", (e) => {
        if (e.animationName !== "pxRobotRunLap") return;
        clearTimers();
        truckRig.classList.remove("is-robot-running");
        const revFrames = transformFrames.slice().reverse();

        revFrames.forEach((src, i) => {
          setTimeout(() => {
            robotSprite.src = src;
          }, i * 125);
        });

        setTimeout(() => {
          truckRig.classList.remove("is-robot-mode");
          robotSprite.hidden = true;
          isAnimatingRobot = false;
        }, revFrames.length * 125);
      });

      truckRig.addEventListener("click", startRobotCycle);
      truckRig.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          startRobotCycle();
        }
      });
    }

    // Dress Code jump-to-route buttons (stop propagation so card preview doesn't open)
    document.querySelectorAll("[data-jump-day]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const day = btn.getAttribute("data-jump-day");
        window.RakerFieldMap.selectDay(day);
        const mapSection = document.getElementById("peta-rute");
        if (mapSection) {
          mapSection.scrollIntoView({ behavior: getScrollBehavior() });
        }
      });
    });

    // Dress Code Lookbook Preview Cards
    document.querySelectorAll("[data-preview-day]").forEach((card) => {
      const openPreview = () => {
        const dayNum = Number(card.getAttribute("data-preview-day")) || 1;
        openDressCodeModal(dayNum);
      };
      card.addEventListener("click", openPreview);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openPreview();
        }
      });
    });

    document.querySelectorAll("[data-dc-tab]").forEach((tab) => {
      tab.addEventListener("click", () => {
        const dayNum = Number(tab.getAttribute("data-dc-tab")) || 1;
        renderDressCodeModalContent(dayNum);
      });
    });

    document.querySelectorAll("[data-dc-variant]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeDay2Variant = btn.getAttribute("data-dc-variant") || "karyawan";
        renderDressCodeModalContent(2);
      });
    });

    const dcJumpBtn = document.getElementById("dc-modal-jump-route");
    if (dcJumpBtn) {
      dcJumpBtn.addEventListener("click", () => {
        const day = dcJumpBtn.getAttribute("data-target-day") || "Day 1";
        closeModal("dresscode-modal");
        window.RakerFieldMap.selectDay(day);
        const mapSection = document.getElementById("peta-rute");
        if (mapSection) {
          mapSection.scrollIntoView({ behavior: getScrollBehavior() });
        }
      });
    }

    // Refresh data button
    if (dom.refreshBtn) {
      dom.refreshBtn.addEventListener("click", () => syncSpreadsheetData(true));
    }

    // Open Hotel Polaroid Preview Modal
    const polaroidTrigger = document.getElementById("polaroid-hotel-trigger");
    if (polaroidTrigger) {
      polaroidTrigger.addEventListener("click", () => {
        openModal("hotel-photo-modal");
      });
      polaroidTrigger.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openModal("hotel-photo-modal");
        }
      });
    }

    // Open Spreadsheet Connector modal (always lock with password 5555)
    if (dom.openSheetBtn) {
      dom.openSheetBtn.addEventListener("click", () => {
        const lockForm = document.getElementById("sheet-lock-form");
        const settingsView = document.getElementById("sheet-settings-view");
        const pwdInput = document.getElementById("input-sheet-password");
        const lockErr = document.getElementById("sheet-lock-error");
        if (lockForm) lockForm.hidden = false;
        if (settingsView) settingsView.hidden = true;
        if (pwdInput) pwdInput.value = "";
        if (lockErr) lockErr.hidden = true;
        openModal("spreadsheet-modal");
        if (pwdInput) setTimeout(() => pwdInput.focus(), 60);
      });
    }

    let unlockedSheetPassword = "";
    const lockForm = document.getElementById("sheet-lock-form");
    if (lockForm) {
      lockForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const pwdInput = document.getElementById("input-sheet-password");
        const lockErr = document.getElementById("sheet-lock-error");
        const settingsView = document.getElementById("sheet-settings-view");
        if (pwdInput && pwdInput.value === "5555") {
          unlockedSheetPassword = pwdInput.value;
          lockForm.hidden = true;
          if (settingsView) settingsView.hidden = false;
          if (lockErr) lockErr.hidden = true;
        } else {
          if (lockErr) lockErr.hidden = false;
          if (pwdInput) {
            pwdInput.value = "";
            pwdInput.focus();
          }
        }
      });
    }

    // Close modal buttons & backdrop clicks
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close-modal")));
    });

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

    // Keyboard shortcuts: Esc closes modal, Left/Right arrows step route
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && activeModalId) {
        closeModal(activeModalId);
        return;
      }
      if (activeModalId) return;
      const tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft") window.RakerFieldMap.stepBy(-1);
      if (e.key === "ArrowRight") window.RakerFieldMap.stepBy(1);
    });

    // Spreadsheet form submit
    if (dom.sheetForm) {
      dom.sheetForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const nextSettings = {
          spreadsheetUrl: dom.inputSheetUrl.value.trim(),
          rundownSheetName: dom.inputRundownTab.value.trim() || "rundown",
          pesertaSheetName: dom.inputPesertaTab.value.trim() || "peserta",
          rundownCsvUrl: dom.inputRundownCsv.value.trim(),
          pesertaCsvUrl: dom.inputPesertaCsv.value.trim(),
          appsScriptUrl: (window.RAKER_CONFIG && window.RAKER_CONFIG.appsScriptUrl) || ""
        };
        window.RakerSheets.saveSettings(nextSettings);
        const ok = await syncSpreadsheetData(true);
        if (ok) closeModal("spreadsheet-modal");
      });
    }

    // Reset to Demo Mode
    if (dom.resetDemoBtn) {
      dom.resetDemoBtn.addEventListener("click", async () => {
        window.RakerSheets.clearSavedSettings();
        populateSheetFormFromSettings();
        await syncSpreadsheetData(true);
        closeModal("spreadsheet-modal");
      });
    }

    // Scroll-spy for sticky navigation links
    setupScrollSpy();
    setupDressCodeDeck();
    setupStickyScrollNav();
  }

  function setupStickyScrollNav() {
    const header = document.getElementById("site-header");
    if (!header) return;
    const onScroll = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 30);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  let currentDeckDay = 1;

  window.selectDressCodeDeck = function (activeDayNum) {
    const cards = Array.from(document.querySelectorAll("#dresscode-grid .dresscode-card"));
    const indicator = document.getElementById("dc-deck-indicator");
    if (!cards.length) return;

    currentDeckDay = ((activeDayNum - 1 + cards.length) % cards.length) + 1;
    if (indicator) indicator.textContent = currentDeckDay + " / " + cards.length;

    cards.forEach((card, idx) => {
      const dayNum = Number(card.getAttribute("data-preview-day")) || (idx + 1);
      card.classList.remove("is-deck-front", "is-deck-mid", "is-deck-back");
      const offset = (dayNum - currentDeckDay + cards.length) % cards.length;
      if (offset === 0) card.classList.add("is-deck-front");
      else if (offset === 1) card.classList.add("is-deck-mid");
      else card.classList.add("is-deck-back");
    });
  };

  window.stepDressCodeDeck = function (delta) {
    window.selectDressCodeDeck(currentDeckDay + delta);
  };

  function setupDressCodeDeck() {
    window.selectDressCodeDeck(1);
    setupDressCodeParallax();
    setupDressCodeModalParallax();
  }

  function setupDressCodeModalParallax() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const modal = document.getElementById("dresscode-modal");
    const frame = modal ? modal.querySelector(".torn-paper-frame") : null;
    const img = document.getElementById("dc-modal-img");
    const tape = modal ? modal.querySelector(".paper-tape") : null;
    const sheen = modal ? modal.querySelector(".dc-3d-sheen") : null;
    if (!modal || !frame || !img) return;

    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let isPointerActive = false;
    let rafId = null;

    function updateFromClient(clientX, clientY) {
      const rect = frame.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetX = Math.max(-0.5, Math.min(0.5, (clientX - rect.left) / rect.width - 0.5)) * 2;
      targetY = Math.max(-0.5, Math.min(0.5, (clientY - rect.top) / rect.height - 0.5)) * 2;
    }

    frame.addEventListener("pointerenter", () => {
      isPointerActive = true;
    });

    frame.addEventListener("pointermove", (e) => {
      isPointerActive = true;
      updateFromClient(e.clientX, e.clientY);
    });

    frame.addEventListener("pointerleave", () => {
      isPointerActive = false;
    });

    frame.addEventListener("pointerup", () => {
      isPointerActive = false;
    });

    frame.addEventListener("pointercancel", () => {
      isPointerActive = false;
    });

    function tick(now) {
      if (modal.hidden) {
        rafId = null;
        return;
      }

      if (!isPointerActive) {
        // Gentle ambient 3D breathing parallax when idle (desktop & mobile)
        const t = now * 0.001;
        targetX = Math.sin(t * 0.85) * 0.28;
        targetY = Math.cos(t * 0.65) * 0.24;
      }

      // Smooth lerp interpolation
      curX += (targetX - curX) * 0.09;
      curY += (targetY - curY) * 0.09;

      const rx = (-curY * 7.5).toFixed(2);
      const ry = (curX * 8.5).toFixed(2);
      const baseTilt = window.innerWidth <= 768 ? 0 : -1;

      frame.style.transform =
        `rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${baseTilt}deg)`;
      frame.style.boxShadow =
        `${(-curX * 16).toFixed(1)}px ${(14 - curY * 12).toFixed(1)}px 34px rgba(20, 25, 31, 0.2), 0 0 0 1px oklch(0 0 0 / 0.06)`;

      // Inner photo shifts in opposite direction for true 3D window depth
      img.style.transform =
        `translate3d(${(-curX * 12).toFixed(1)}px, ${(-curY * 10).toFixed(1)}px, 14px) scale(1.07)`;

      if (tape) {
        const stretchY = (1 + curY * 0.08).toFixed(3);
        const shearX = (-curX * 3.5).toFixed(2);
        const bendX = (-curY * 6).toFixed(2);
        tape.style.transform =
          `translate3d(-50%, 0, 2px) rotate(2deg) rotateX(${bendX}deg) skewX(${shearX}deg) scaleY(${stretchY})`;
      }

      if (sheen) {
        const sx = (50 + curX * 28).toFixed(1);
        const sy = (35 + curY * 26).toFixed(1);
        sheen.style.background =
          `radial-gradient(circle at ${sx}% ${sy}%, rgba(255, 255, 255, 0.28) 0%, transparent 62%)`;
      }

      rafId = requestAnimationFrame(tick);
    }

    // Start loop whenever dresscode-modal becomes visible
    const observer = new MutationObserver(() => {
      if (!modal.hidden && !rafId) {
        curX = 0;
        curY = 0;
        rafId = requestAnimationFrame(tick);
      }
    });
    observer.observe(modal, { attributes: true, attributeFilter: ["hidden"] });
  }

  function setupDressCodeParallax() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cards = Array.from(document.querySelectorAll("#dresscode-grid .dresscode-card"));
    if (!cards.length) return;

    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (canHover) {
      cards.forEach((card) => {
        const imgs = Array.from(card.querySelectorAll(".dc-thumb-strip img"));
        if (!imgs.length) return;

        card.addEventListener("mousemove", (e) => {
          const rect = card.getBoundingClientRect();
          const nx = (e.clientX - rect.left) / rect.width - 0.5;
          const ny = (e.clientY - rect.top) / rect.height - 0.5;
          card.style.transform = `perspective(900px) rotateX(${(-ny * 4).toFixed(2)}deg) rotateY(${(nx * 5).toFixed(2)}deg) translateY(-4px)`;
          imgs.forEach((img) => {
            img.style.transform = `translate3d(${(-nx * 14).toFixed(1)}px, ${(-ny * 12).toFixed(1)}px, 0) scale(1.07)`;
          });
        });

        card.addEventListener("mouseleave", () => {
          card.style.transform = "";
          imgs.forEach((img) => {
            img.style.transform = "";
          });
        });
      });
    }

    let ticking = false;
    window.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const vh = window.innerHeight || 800;
        cards.forEach((card) => {
          if (card.matches(":hover")) return;
          const rect = card.getBoundingClientRect();
          if (rect.bottom < 0 || rect.top > vh) return;
          const progress = ((rect.top + rect.height / 2) / vh) - 0.5;
          const offsetY = Math.max(-10, Math.min(10, progress * -14));
          card.querySelectorAll(".dc-thumb-strip img").forEach((img) => {
            img.style.transform = `translate3d(0, ${offsetY.toFixed(1)}px, 0) scale(1.03)`;
          });
        });
      });
    }, { passive: true });
  }

  function populateSheetFormFromSettings() {
    const s = window.RakerSheets.getSettings();
    if (dom.inputSheetUrl) dom.inputSheetUrl.value = s.spreadsheetUrl || "";
    if (dom.inputRundownTab) dom.inputRundownTab.value = s.rundownSheetName || "Rundown";
    if (dom.inputPesertaTab) dom.inputPesertaTab.value = s.pesertaSheetName || "Peserta";
    if (dom.inputRundownCsv) dom.inputRundownCsv.value = s.rundownCsvUrl || "";
    if (dom.inputPesertaCsv) dom.inputPesertaCsv.value = s.pesertaCsvUrl || "";
  }

  async function syncSpreadsheetData(showFeedback) {
    if (dom.refreshBtn) dom.refreshBtn.classList.add("is-loading");

    try {
      const data = await window.RakerSheets.loadAllData();
      window.RakerFieldMap.setData(data.rundown);
      window.RakerParticipants.setData(data.peserta);
      if (data.activeSettings) {
        if (dom.inputSheetUrl) dom.inputSheetUrl.value = data.activeSettings.spreadsheetUrl || "";
        if (dom.inputRundownTab) dom.inputRundownTab.value = data.activeSettings.rundownSheetName || "rundown";
        if (dom.inputPesertaTab) dom.inputPesertaTab.value = data.activeSettings.pesertaSheetName || "peserta";
      }

      if (dom.statSessions) dom.statSessions.textContent = String(data.rundown.length);
      if (dom.statParticipants) dom.statParticipants.textContent = String(data.peserta.length);

      const isLive = data.mode === "live";
      if (dom.syncDot) {
        dom.syncDot.classList.toggle("is-live", isLive);
        dom.syncDot.classList.remove("is-error");
      }
      if (dom.syncLabel) dom.syncLabel.textContent = isLive ? "Google Sheets Live" : "Mode Demo";

      const timeStr = data.syncedAt.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
      if (dom.heroSyncNote) {
        dom.heroSyncNote.textContent = isLive
          ? "Live Google Sheets · Sinkron pukul " + timeStr
          : "Mode Demo · Hubungkan Google Sheet di kanan atas";
      }
      if (dom.modalSyncStatus) {
        dom.modalSyncStatus.textContent = isLive
          ? "Terhubung ke Google Sheets (" + data.rundown.length + " rundown, " + data.peserta.length + " peserta)."
          : "Menggunakan data template bawaan (Demo Mode).";
      }

      if (showFeedback) {
        showToast(
          isLive
            ? "Data berhasil disinkronkan dari Google Spreadsheet."
            : "Menampilkan data template bawaan (Mode Demo)."
        );
      }
      return true;
    } catch (err) {
      if (dom.syncDot) {
        dom.syncDot.classList.remove("is-live");
        dom.syncDot.classList.add("is-error");
      }
      if (dom.syncLabel) dom.syncLabel.textContent = "Gagal Sinkron";
      if (dom.modalSyncStatus) {
        dom.modalSyncStatus.textContent = "Error: " + (err && err.message ? err.message : "Gagal membaca spreadsheet.");
      }
      if (showFeedback) {
        showToast(err && err.message ? err.message : "Gagal memuat data spreadsheet.", true);
      }
      return false;
    } finally {
      if (dom.refreshBtn) dom.refreshBtn.classList.remove("is-loading");
    }
  }

  let activeDay2Variant = "karyawan";

  function openDressCodeModal(dayNum) {
    renderDressCodeModalContent(dayNum);
    openModal("dresscode-modal");
  }

  function renderDressCodeModalContent(dayNum) {
    const list = (window.RAKER_CONFIG && window.RAKER_CONFIG.event && window.RAKER_CONFIG.event.dressCodes) || [];
    const item = list.find((d) => d.day === dayNum) || list[0];
    if (!item) return;

    const kicker = document.getElementById("dc-modal-kicker");
    const title = document.getElementById("dc-modal-title");
    const date = document.getElementById("dc-modal-date");
    const desc = document.getElementById("dc-modal-desc");
    const img = document.getElementById("dc-modal-img");
    const jumpBtn = document.getElementById("dc-modal-jump-route");
    const variantTabs = document.getElementById("dc-variant-tabs");

    const isDay2 = item.day === 2;
    if (variantTabs) variantTabs.hidden = !isDay2;

    if (kicker) kicker.textContent = item.label;
    if (date) date.textContent = item.date;

    if (isDay2) {
      const isLeader = activeDay2Variant === "leader";
      if (title) {
        title.classList.remove("is-split-headline");
        title.textContent = isLeader ? "Seragam Leader Pria dan Wanita" : "Seragam Karyawan Pria dan Wanita";
      }
      if (desc) {
        desc.textContent = isLeader
          ? "Baju seragam leader + Celana hitam bahan kain polos eksekutif."
          : "Baju seragam karyawan + Celana hitam bahan kain polos eksekutif.";
      }
      if (img) {
        img.src = isLeader ? "assets/dresscode-day2-leader.webp" : "assets/dresscode-day2-karyawan.webp";
        img.alt = isLeader
          ? "Preview model Pria dan Wanita mengenakan Seragam Leader"
          : "Preview model Pria dan Wanita mengenakan Seragam Karyawan";
      }
      document.querySelectorAll("[data-dc-variant]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.getAttribute("data-dc-variant") === activeDay2Variant);
      });
    } else {
      if (title) {
        const parts = String(item.attire || "").split(/\s*·\s*/).filter(Boolean);
        if (parts.length > 1) {
          title.classList.add("is-split-headline");
          title.innerHTML = parts
            .map((part) => '<span class="dc-headline-line">' + escapeHtml(part) + "</span>")
            .join("");
        } else {
          title.classList.remove("is-split-headline");
          title.textContent = item.attire;
        }
      }
      if (desc) desc.textContent = item.notes;
      if (img) {
        img.src = "assets/dresscode-day" + item.day + ".webp";
        img.alt = "Preview model pria dan wanita mengenakan " + item.attire;
      }
    }

    if (jumpBtn) {
      jumpBtn.setAttribute("data-target-day", "Day " + item.day);
    }

    const tabsWrap = document.getElementById("dc-modal-tabs");
    if (tabsWrap) {
      tabsWrap.setAttribute("data-active-day", String(item.day));
    }

    document.querySelectorAll("[data-dc-tab]").forEach((tab) => {
      tab.classList.toggle("is-active", Number(tab.getAttribute("data-dc-tab")) === item.day);
    });
  }

  function openParticipantModal(p) {
    const avatar = document.getElementById("pm-avatar");
    const genderChip = document.getElementById("pm-gender-chip");
    const name = document.getElementById("pm-name");
    const role = document.getElementById("pm-role");
    const roleBadgeWrap = document.getElementById("pm-role-badge-wrap");
    const grid = document.getElementById("pm-detail-grid");
    const serial = document.getElementById("pm-card-serial");

    const genderRaw = String(p.gender || "").trim();
    const isFemale =
      genderRaw.toLowerCase().includes("f") ||
      genderRaw.toLowerCase().includes("perempuan") ||
      genderRaw.toLowerCase().includes("wanita");
    const genderLabel = genderRaw || (isFemale ? "Female" : "Male");

    if (avatar) {
      avatar.className = "pm-avatar " + (isFemale ? "is-female" : "is-male");
      avatar.innerHTML = isFemale
        ? '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M8 8c0-2.8 1.8-4.5 4-4.5s4 1.7 4 4.5v2.5c0 .8.4 1.5 1 2"/><path d="M8 8v2.5c0 .8-.4 1.5-1 2"/><path d="M5.5 21a6.5 6.5 0 0 1 13 0"/></svg>'
        : '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M8.5 5.5c1-1.2 2.2-1.8 3.5-1.8 2 0 3.3 1 3.8 2.4"/><path d="M5.5 21a6.5 6.5 0 0 1 13 0"/></svg>';
    }

    if (genderChip) {
      genderChip.textContent = genderLabel;
      genderChip.className = "pm-gender-chip " + (isFemale ? "is-female" : "is-male");
    }

    if (name) name.textContent = p.nama;
    if (role) role.textContent = (p.jabatan || "-") + " · " + (p.divisi || "-");

    const roleText = p.peran || p.status || "Peserta";
    const isPanitia = roleText.toLowerCase().includes("panitia");
    if (roleBadgeWrap) {
      if (isPanitia) {
        roleBadgeWrap.innerHTML =
          '<span class="status-pill is-panitia">' + escapeHtml(roleText) +
          '<svg class="panitia-crown-icon" width="15" height="15" viewBox="0 0 24 24" fill="#EAB308" stroke="#422006" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 18h20l-2-11-5 4-3-6-3 6-5-4-2 11z"/><line x1="2" y1="21" x2="22" y2="21"/></svg></span>';
      } else {
        roleBadgeWrap.innerHTML = '<span class="pm-role-pill">' + escapeHtml(roleText) + "</span>";
      }
    }

    if (grid) {
      grid.innerHTML =
        detailField("NIP", escapeHtml(p.nip || "-")) +
        detailField("No. Urut", "#" + escapeHtml(p.no)) +
        detailField("Kantor", escapeHtml(p.kantor || p.kelompok_transport || "-")) +
        detailField("Departemen", escapeHtml(p.divisi || "-")) +
        '<div class="pm-field is-full"><span>Job Position</span><strong>' + escapeHtml(p.jabatan || "-") + "</strong></div>";
    }

    if (serial) {
      serial.textContent = "ID #" + String(p.no || "1").padStart(3, "0");
    }

    openModal("participant-modal");
  }

  function detailField(label, value) {
    return '<div class="pm-field"><span>' + label + "</span><strong>" + value + "</strong></div>";
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    activeModalId = id;
    el.hidden = false;
    el.classList.remove("is-closing");
    requestAnimationFrame(() => {
      el.classList.add("is-open");
    });
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el || el.hidden) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.classList.remove("is-open");
    if (reduced) {
      el.hidden = true;
      if (activeModalId === id) activeModalId = null;
      return;
    }
    el.classList.add("is-closing");
    setTimeout(() => {
      el.hidden = true;
      el.classList.remove("is-closing");
      if (activeModalId === id) activeModalId = null;
    }, MODAL_CLOSE_MS);
  }

  function showToast(message, isError) {
    if (!dom.toastContainer) return;
    const toast = document.createElement("div");
    toast.className = "toast" + (isError ? " is-error" : "");
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add("is-visible");
    });

    setTimeout(() => {
      toast.classList.remove("is-visible");
      setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 220);
    }, 3400);
  }

  function setupScrollSpy() {
    const sections = ["undangan", "peta-rute", "peserta"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    const navLinks = document.querySelectorAll("[data-nav]");
    if (!sections.length || !navLinks.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          navLinks.forEach((link) => {
            link.classList.toggle("is-active", link.getAttribute("data-nav") === id);
          });
        });
      },
      { rootMargin: "-35% 0px -55% 0px" }
    );

    sections.forEach((sec) => observer.observe(sec));
  }

  function getScrollBehavior() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function setupOpeningCurtain() {
    const curtain = document.getElementById("opening-curtain");
    if (!curtain) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      curtain.classList.add("is-done");
      return;
    }
    let dismissed = false;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      curtain.classList.add("is-opening");
      setTimeout(() => {
        curtain.classList.add("is-done");
      }, 900);
    };
    curtain.addEventListener("click", dismiss, { once: true });
    setTimeout(dismiss, 2000);
  }

  function setupBackgroundAudio() {
    const audio = document.getElementById("bgm-audio");
    const toggleBtn = document.getElementById("bgm-toggle-btn");
    if (!audio || !toggleBtn) return;

    const AMBIENT_VOLUME = 0.16;
    let userMuted = false;
    let fadeTimer = null;

    const updateBtnState = (playing) => {
      toggleBtn.classList.toggle("is-playing", playing);
      toggleBtn.setAttribute("aria-pressed", playing ? "true" : "false");
    };

    const fadeInPlay = () => {
      if (userMuted || !audio.paused) return;
      audio.volume = 0;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            updateBtnState(true);
            clearInterval(fadeTimer);
            fadeTimer = setInterval(() => {
              if (audio.paused || userMuted) {
                clearInterval(fadeTimer);
                return;
              }
              if (audio.volume + 0.02 >= AMBIENT_VOLUME) {
                audio.volume = AMBIENT_VOLUME;
                clearInterval(fadeTimer);
              } else {
                audio.volume += 0.02;
              }
            }, 90);
          })
          .catch(() => {
            updateBtnState(false);
          });
      }
    };

    // Attempt immediate ambient playback; fall back to first user interaction if browser blocks autoplay
    fadeInPlay();

    const unlockOnInteract = (e) => {
      if (e.target && toggleBtn.contains(e.target)) return;
      if (!userMuted && audio.paused) {
        fadeInPlay();
      }
      if (!audio.paused) {
        document.removeEventListener("click", unlockOnInteract);
        document.removeEventListener("touchstart", unlockOnInteract);
        document.removeEventListener("keydown", unlockOnInteract);
      }
    };

    document.addEventListener("click", unlockOnInteract);
    document.addEventListener("touchstart", unlockOnInteract, { passive: true });
    document.addEventListener("keydown", unlockOnInteract);

    toggleBtn.addEventListener("click", () => {
      if (audio.paused) {
        userMuted = false;
        fadeInPlay();
      } else {
        userMuted = true;
        clearInterval(fadeTimer);
        audio.pause();
        updateBtnState(false);
      }
    });
  }

  let activeMemoryIdx = 0;

  function setupMemoriesGallery() {
    const track = document.getElementById("memories-track");
    const memories = (window.RAKER_CONFIG && window.RAKER_CONFIG.event && window.RAKER_CONFIG.event.memories) || [];
    if (!track || !memories.length) return;

    track.innerHTML = memories
      .map((item, idx) => {
        const dur = (4.6 + (idx % 3) * 0.8).toFixed(1) + "s";
        const delay = (-1.1 * idx).toFixed(1) + "s";
        const mediaHtml = item.image
          ? '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.caption || item.location) + '" loading="lazy" />'
          : '<div class="memory-placeholder-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg><span>Slot Foto</span></div>';

        return (
          '<button type="button" class="memory-polaroid" role="listitem" data-memory-idx="' + idx + '" ' +
          'style="--sway-dur:' + dur + ';--sway-delay:' + delay + ';" aria-label="Lihat ' + escapeHtml(item.location || "Memori Raker") + '">' +
          '<span class="memory-clip" aria-hidden="true"></span>' +
          '<div class="memory-photo-box">' + mediaHtml + '</div>' +
          '<div class="memory-caption-bar">' +
          '<span class="memory-year-tag">' + escapeHtml(item.year || "Arsip") + '</span>' +
          '<span class="memory-loc-tag">' + escapeHtml(item.location || "") + '</span>' +
          '</div>' +
          '</button>'
        );
      })
      .join("");

    // Elastic Spring Physics & Rubber-Band Tether for Memory Polaroids (Hooke's Law)
    const stage = document.getElementById("memories-clothesline");
    const strip = document.getElementById("raker-memories");
    const SPRING_CONFIG = {
      stiffness: 190,   // Hooke's Law spring constant (k)
      damping: 12.5,    // Viscous damping (c) for soft overshoot & settling
      mass: 1.0,        // Card mass (m)
      maxStretch: 175   // Soft max radial stretch (px)
    };

    let tetherSvg = stage ? stage.querySelector(".elastic-tethers-svg") : null;
    if (stage && !tetherSvg) {
      tetherSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      tetherSvg.setAttribute("class", "elastic-tethers-svg");
      tetherSvg.setAttribute("aria-hidden", "true");
      stage.appendChild(tetherSvg);
    }

    const cards = Array.from(track.querySelectorAll(".memory-polaroid"));
    const cardStates = new Map();
    let rafId = null;
    let lastTime = 0;
    let suppressNextClickCard = null;
    let trackOffsetX = 0;

    function getMaxTrackOffset() {
      const containerWidth = stage ? stage.clientWidth : track.clientWidth;
      return Math.max(0, track.scrollWidth - containerWidth);
    }

    window.addEventListener("resize", () => {
      const maxOffset = getMaxTrackOffset();
      if (maxOffset <= 2) {
        trackOffsetX = 0;
        track.style.transform = "";
      } else if (trackOffsetX > maxOffset) {
        trackOffsetX = maxOffset;
        track.style.transform = "translate3d(" + (-trackOffsetX).toFixed(1) + "px, 0, 0)";
      }
    });

    function createTetherEls() {
      if (!tetherSvg) return null;
      const ns = "http://www.w3.org/2000/svg";
      const g = document.createElementNS(ns, "g");
      g.style.opacity = "0";

      const shadowPath = document.createElementNS(ns, "path");
      shadowPath.setAttribute("fill", "none");
      shadowPath.setAttribute("stroke", "rgba(48, 32, 23, 0.22)");
      shadowPath.setAttribute("stroke-linecap", "round");

      const bandPath = document.createElementNS(ns, "path");
      bandPath.setAttribute("fill", "none");
      bandPath.setAttribute("stroke", "#89502E");
      bandPath.setAttribute("stroke-linecap", "round");

      const innerHighlight = document.createElementNS(ns, "path");
      innerHighlight.setAttribute("fill", "none");
      innerHighlight.setAttribute("stroke", "rgba(255, 245, 227, 0.55)");
      innerHighlight.setAttribute("stroke-linecap", "round");

      const anchorDot = document.createElementNS(ns, "circle");
      anchorDot.setAttribute("r", "4");
      anchorDot.setAttribute("fill", "#6E3D22");
      anchorDot.setAttribute("stroke", "#FBF5E8");
      anchorDot.setAttribute("stroke-width", "1.5");

      const attachDot = document.createElementNS(ns, "circle");
      attachDot.setAttribute("r", "3");
      attachDot.setAttribute("fill", "#89502E");

      g.appendChild(shadowPath);
      g.appendChild(bandPath);
      g.appendChild(innerHighlight);
      g.appendChild(anchorDot);
      g.appendChild(attachDot);
      tetherSvg.appendChild(g);

      return { g, shadowPath, bandPath, innerHighlight, anchorDot, attachDot };
    }

    function getAnchorPoint(card) {
      if (!stage) return { x: 0, y: 0 };
      const stageRect = stage.getBoundingClientRect();
      const clip = card.querySelector(".memory-clip");
      const targetRect = clip ? clip.getBoundingClientRect() : card.getBoundingClientRect();
      const state = cardStates.get(card);
      const curX = state ? state.x : 0;
      const curY = state ? state.y : 0;
      return {
        x: targetRect.left - stageRect.left + targetRect.width / 2 - curX,
        y: targetRect.top - stageRect.top + (clip ? targetRect.height * 0.45 : 2) - curY
      };
    }

    function updateTetherVisual(state) {
      if (!state.tether || !stage) return;
      const dist = Math.hypot(state.x, state.y);
      if (dist < 1.2 && !state.dragging) {
        state.tether.g.style.opacity = "0";
        return;
      }

      const stageRect = stage.getBoundingClientRect();
      const clip = state.card.querySelector(".memory-clip");
      const targetRect = clip ? clip.getBoundingClientRect() : state.card.getBoundingClientRect();
      const ax = state.anchorX;
      const ay = state.anchorY;
      // Exact center of the wooden clip on the rotated/moved polaroid
      const tx = targetRect.left - stageRect.left + targetRect.width / 2;
      const ty = targetRect.top - stageRect.top + (clip ? targetRect.height * 0.45 : 2);

      const tension = Math.min(1, dist / SPRING_CONFIG.maxStretch);
      const width = Math.max(1.7, 4.6 - tension * 2.7);

      // Dynamic curvature: gravity sag when slack + velocity whip lag
      const midX = (ax + tx) / 2;
      const midY = (ay + ty) / 2;
      const slackSag = Math.max(0, 14 - dist * 0.06);
      const nx = dist > 0.001 ? -(ty - ay) / dist : 0;
      const ny = dist > 0.001 ? (tx - ax) / dist : 1;
      const whip = Math.max(-22, Math.min(22, (state.vx * nx + state.vy * ny) * 0.014));
      const cx = midX + nx * whip;
      const cy = midY + slackSag + ny * whip;

      const d = "M " + ax.toFixed(1) + " " + ay.toFixed(1) + " Q " + cx.toFixed(1) + " " + cy.toFixed(1) + " " + tx.toFixed(1) + " " + ty.toFixed(1);
      const shadowD = "M " + ax.toFixed(1) + " " + (ay + 3).toFixed(1) + " Q " + cx.toFixed(1) + " " + (cy + 4).toFixed(1) + " " + tx.toFixed(1) + " " + (ty + 3).toFixed(1);

      // Shift color smoothly from warm brown to taut terracotta-red under tension
      const r = Math.round(137 + tension * 52);
      const gCol = Math.round(80 - tension * 34);
      const b = Math.round(46 - tension * 10);

      state.tether.g.style.opacity = "1";
      state.tether.shadowPath.setAttribute("d", shadowD);
      state.tether.shadowPath.setAttribute("stroke-width", (width + 1.2).toFixed(2));
      state.tether.bandPath.setAttribute("d", d);
      state.tether.bandPath.setAttribute("stroke", "rgb(" + r + "," + gCol + "," + b + ")");
      state.tether.bandPath.setAttribute("stroke-width", width.toFixed(2));
      state.tether.innerHighlight.setAttribute("d", d);
      state.tether.innerHighlight.setAttribute("stroke-width", Math.max(0.7, width * 0.28).toFixed(2));
      state.tether.anchorDot.setAttribute("cx", ax.toFixed(1));
      state.tether.anchorDot.setAttribute("cy", ay.toFixed(1));
      state.tether.anchorDot.setAttribute("r", (3.8 + tension * 1.4).toFixed(2));
      state.tether.attachDot.setAttribute("cx", tx.toFixed(1));
      state.tether.attachDot.setAttribute("cy", ty.toFixed(1));
    }

    function updateStageActiveClass() {
      let anyActive = false;
      cardStates.forEach((s) => {
        if (s.active) anyActive = true;
      });
      if (stage) stage.classList.toggle("is-elastic-active", anyActive);
      if (strip) strip.classList.toggle("is-elastic-active", anyActive);
    }

    function stepPhysics(now) {
      if (!lastTime) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.032);
      lastTime = now;

      let keepRunning = false;
      const { stiffness, damping, mass } = SPRING_CONFIG;

      cardStates.forEach((state) => {
        if (!state.active) return;

        if (!state.dragging) {
          // Hooke's Law: F = -k*x - c*v
          const fx = -stiffness * state.x - damping * state.vx;
          const fy = -stiffness * state.y - damping * state.vy;
          const ax = fx / mass;
          const ay = fy / mass;

          state.vx += ax * dt;
          state.vy += ay * dt;
          state.x += state.vx * dt;
          state.y += state.vy * dt;

          const speed = Math.hypot(state.vx, state.vy);
          const dist = Math.hypot(state.x, state.y);

          if (dist < 0.25 && speed < 1.2) {
            state.x = 0;
            state.y = 0;
            state.vx = 0;
            state.vy = 0;
            state.active = false;
            state.card.classList.remove("is-physics-active");
            state.card.style.transform = "";
            if (state.tether) state.tether.g.style.opacity = "0";
            updateStageActiveClass();
            return;
          }
          keepRunning = true;
        } else {
          keepRunning = true;
        }

        const rot = Math.max(-18, Math.min(18, state.x * 0.09 + state.vx * 0.008));
        const scale = state.dragging ? 1.03 : 1;
        state.card.style.transform =
          "translate3d(" + state.x.toFixed(2) + "px, " + state.y.toFixed(2) + "px, 0) rotate(" + rot.toFixed(2) + "deg) scale(" + scale + ")";
        updateTetherVisual(state);
      });

      if (keepRunning) {
        rafId = requestAnimationFrame(stepPhysics);
      } else {
        rafId = null;
        lastTime = 0;
      }
    }

    function ensurePhysicsLoop() {
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(stepPhysics);
      }
    }

    cards.forEach((card) => {
      const state = {
        card,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        anchorX: 0,
        anchorY: 0,
        dragging: false,
        active: false,
        pointerId: null,
        startClientX: 0,
        startClientY: 0,
        startOffsetX: 0,
        startOffsetY: 0,
        lastClientX: 0,
        lastClientY: 0,
        lastMoveTime: 0,
        maxDragDist: 0,
        tether: createTetherEls()
      };
      cardStates.set(card, state);

      card.addEventListener("pointerdown", (e) => {
        if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
        e.preventDefault();

        const anchor = getAnchorPoint(card);
        state.baseAnchorX = anchor.x;
        state.anchorX = anchor.x;
        state.anchorY = anchor.y;
        state.startTrackOffsetX = trackOffsetX;
        state.dragging = true;
        state.active = true;
        state.pointerId = e.pointerId;
        state.startClientX = e.clientX;
        state.startClientY = e.clientY;
        state.startOffsetX = state.x;
        state.startOffsetY = state.y;
        state.lastClientX = e.clientX;
        state.lastClientY = e.clientY;
        state.lastMoveTime = performance.now();
        state.maxDragDist = 0;

        card.classList.add("is-physics-active", "is-dragging");
        updateStageActiveClass();
        if (card.setPointerCapture) {
          try { card.setPointerCapture(e.pointerId); } catch (_) {}
        }
        ensurePhysicsLoop();
      });

      card.addEventListener("pointermove", (e) => {
        if (!state.dragging || e.pointerId !== state.pointerId) return;
        const now = performance.now();
        const pointerDx = e.clientX - state.startClientX;
        const pointerDy = e.clientY - state.startClientY;
        state.maxDragDist = Math.max(state.maxDragDist, Math.hypot(pointerDx, pointerDy));

        const maxOffset = getMaxTrackOffset();
        let rawDx = pointerDx + state.startOffsetX;
        const rawDy = pointerDy + state.startOffsetY;

        if (maxOffset > 2) {
          const desiredOffset = state.startTrackOffsetX - pointerDx;
          const clampedOffset = Math.max(0, Math.min(maxOffset, desiredOffset));
          trackOffsetX = clampedOffset;
          track.style.transform = "translate3d(" + (-trackOffsetX).toFixed(1) + "px, 0, 0)";
          const offsetDelta = clampedOffset - state.startTrackOffsetX;
          state.anchorX = state.baseAnchorX - offsetDelta;
          const overscrollX = clampedOffset - desiredOffset;
          rawDx = overscrollX + state.startOffsetX;
        }

        // Asymptotic rubber-band resistance near maxStretch
        const r = Math.hypot(rawDx, rawDy);
        let effX = rawDx;
        let effY = rawDy;
        if (r > 0.001) {
          const dampedR = SPRING_CONFIG.maxStretch * Math.tanh(r / SPRING_CONFIG.maxStretch);
          const ratio = dampedR / r;
          effX = rawDx * ratio;
          effY = rawDy * ratio;
        }

        const dt = Math.max(0.008, (now - state.lastMoveTime) / 1000);
        state.vx = Math.max(-1400, Math.min(1400, (effX - state.x) / dt * 0.35 + state.vx * 0.65));
        state.vy = Math.max(-1400, Math.min(1400, (effY - state.y) / dt * 0.35 + state.vy * 0.65));
        state.x = effX;
        state.y = effY;
        state.lastClientX = e.clientX;
        state.lastClientY = e.clientY;
        state.lastMoveTime = now;
      });

      function endDrag(e) {
        if (!state.dragging || e.pointerId !== state.pointerId) return;
        state.dragging = false;
        state.pointerId = null;
        card.classList.remove("is-dragging");
        if (card.releasePointerCapture) {
          try { card.releasePointerCapture(e.pointerId); } catch (_) {}
        }
        if (state.maxDragDist >= 6) {
          suppressNextClickCard = card;
          setTimeout(() => {
            if (suppressNextClickCard === card) suppressNextClickCard = null;
          }, 120);
        }
        ensurePhysicsLoop();
      }

      card.addEventListener("pointerup", endDrag);
      card.addEventListener("pointercancel", endDrag);
    });

    track.addEventListener("click", (e) => {
      const card = e.target.closest("[data-memory-idx]");
      if (!card) return;
      if (suppressNextClickCard === card) {
        suppressNextClickCard = null;
        e.preventDefault();
        return;
      }
      openMemoryLightbox(Number(card.getAttribute("data-memory-idx")) || 0);
    });

    const prevBtn = document.getElementById("ml-prev");
    const nextBtn = document.getElementById("ml-next");
    if (prevBtn) prevBtn.addEventListener("click", () => stepMemoryLightbox(-1));
    if (nextBtn) nextBtn.addEventListener("click", () => stepMemoryLightbox(1));
  }

  function openMemoryLightbox(idx) {
    renderMemoryLightbox(idx);
    openModal("memory-lightbox-modal");
  }

  function stepMemoryLightbox(delta) {
    const memories = (window.RAKER_CONFIG && window.RAKER_CONFIG.event && window.RAKER_CONFIG.event.memories) || [];
    if (!memories.length) return;
    renderMemoryLightbox((activeMemoryIdx + delta + memories.length) % memories.length);
  }

  function renderMemoryLightbox(idx) {
    const memories = (window.RAKER_CONFIG && window.RAKER_CONFIG.event && window.RAKER_CONFIG.event.memories) || [];
    if (!memories.length) return;
    activeMemoryIdx = ((idx % memories.length) + memories.length) % memories.length;
    const item = memories[activeMemoryIdx];

    const kicker = document.getElementById("ml-kicker");
    const title = document.getElementById("ml-title");
    const img = document.getElementById("ml-img");
    const empty = document.getElementById("ml-empty");
    const year = document.getElementById("ml-year");
    const caption = document.getElementById("ml-caption");
    const counter = document.getElementById("ml-counter");

    if (kicker) kicker.textContent = "Raker Memories · " + (item.year || "Arsip");
    if (title) title.textContent = item.location || "Dokumentasi Raker";
    if (year) year.textContent = (item.year || "Arsip") + " · " + (item.location || "");
    if (caption) caption.textContent = item.caption || "";
    if (counter) counter.textContent = (activeMemoryIdx + 1) + " / " + memories.length;

    if (item.image && img && empty) {
      img.src = item.image;
      img.alt = item.caption || item.location || "Dokumentasi Raker";
      img.hidden = false;
      empty.hidden = true;
    } else if (img && empty) {
      img.hidden = true;
      empty.hidden = false;
    }
  }

  function setupScrollMotion() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const revealEls = document.querySelectorAll(".reveal-on-scroll");

    if (reduced || !("IntersectionObserver" in window)) {
      revealEls.forEach((el) => el.classList.add("is-revealed"));
    } else if (revealEls.length) {
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-revealed");
              obs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.14 }
      );
      revealEls.forEach((el) => obs.observe(el));
    }
  }

  document.addEventListener("DOMContentLoaded", bootstrap);
})();
