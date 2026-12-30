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
    setupDay2Wardrobe();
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

    // Interactive Truck <-> Robot Transform & Run Animation (10-frame sequence)
    const truckRig = document.getElementById("px-truck-rig");
    const robotSprite = document.getElementById("px-robot-sprite");
    if (truckRig && robotSprite) {
      const transformSeq = [
        { src: "assets/siba-robot-f1.webp?v=20261211a", dur: 95 },
        { src: "assets/siba-robot-f2.webp?v=20261211a", dur: 120 },
        { src: "assets/siba-robot-f3.webp?v=20261211a", dur: 125 },
        { src: "assets/siba-robot-f4.webp?v=20261211a", dur: 130 },
        { src: "assets/siba-robot-f5.webp?v=20261211a", dur: 140 },
        { src: "assets/siba-robot-f6.webp?v=20261211a", dur: 220 }
      ];
      const runFrames = [
        "assets/siba-robot-r1.webp?v=20261211a",
        "assets/siba-robot-r2.webp?v=20261211a",
        "assets/siba-robot-r3.webp?v=20261211a",
        "assets/siba-robot-r4.webp?v=20261211a"
      ];
      // Preload all sprites for zero-flicker frame stepping
      transformSeq.map((f) => f.src).concat(runFrames).forEach((src) => {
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
        robotSprite.src = transformSeq[0].src;
        truckRig.classList.add("is-robot-mode");

        let elapsed = 0;
        transformSeq.forEach((step) => {
          const delay = elapsed;
          setTimeout(() => {
            if (!isAnimatingRobot) return;
            robotSprite.src = step.src;
          }, delay);
          elapsed += step.dur;
        });

        setTimeout(() => {
          if (!isAnimatingRobot) return;
          runIdx = 0;
          robotSprite.src = runFrames[0];
          truckRig.classList.add("is-robot-running");
          runTimer = setInterval(() => {
            runIdx = (runIdx + 1) % runFrames.length;
            robotSprite.src = runFrames[runIdx];
          }, 115);
        }, elapsed);
      };

      truckRig.addEventListener("animationend", (e) => {
        if (e.animationName !== "pxRobotRunLap") return;
        clearTimers();
        truckRig.classList.remove("is-robot-running");
        const revFrames = transformSeq.map((f) => f.src).reverse();

        revFrames.forEach((src, i) => {
          setTimeout(() => {
            robotSprite.src = src;
          }, i * 115);
        });

        setTimeout(() => {
          truckRig.classList.remove("is-robot-mode");
          robotSprite.hidden = true;
          isAnimatingRobot = false;
        }, revFrames.length * 115);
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
        renderDressCodeModalContent(1);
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

    const openWardrobeFromLookbook = () => {
      closeModal("dresscode-modal");
      openModal("day2-wardrobe-modal");
    };

    const dcOpenWardrobeBtn = document.getElementById("dc-modal-open-wardrobe");
    if (dcOpenWardrobeBtn) {
      dcOpenWardrobeBtn.addEventListener("click", openWardrobeFromLookbook);
    }

    const dcModalFrame = document.getElementById("dc-modal-frame");
    if (dcModalFrame) {
      dcModalFrame.addEventListener("click", () => {
        if (dcModalFrame.classList.contains("is-wardrobe-link")) {
          openWardrobeFromLookbook();
        }
      });
      dcModalFrame.addEventListener("keydown", (e) => {
        if (dcModalFrame.classList.contains("is-wardrobe-link") && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          openWardrobeFromLookbook();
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

    // Open Spreadsheet Connector modal (always lock with admin password)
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
        if (pwdInput && pwdInput.value === "150794") {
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
    let isScrolled = false;
    let ticking = false;

    const update = () => {
      ticking = false;
      const y = window.scrollY;
      // Hysteresis deadband (16px..72px) prevents sticky header height-change flicker loops
      if (!isScrolled && y > 72) {
        isScrolled = true;
        header.classList.add("is-scrolled");
      } else if (isScrolled && y < 16) {
        isScrolled = false;
        header.classList.remove("is-scrolled");
      }
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    update();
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
    const openWardrobeBtn = document.getElementById("dc-modal-open-wardrobe");
    const modalFrame = document.getElementById("dc-modal-frame");
    const wardrobeBadge = document.getElementById("dc-modal-wardrobe-badge");
    const variantTabs = document.getElementById("dc-variant-tabs");

    const isSeragamDay = item.day === 1;
    const isWardrobeDay = item.day === 2;
    if (variantTabs) variantTabs.hidden = !isSeragamDay;
    if (openWardrobeBtn) openWardrobeBtn.hidden = !isWardrobeDay;
    if (wardrobeBadge) wardrobeBadge.hidden = !isWardrobeDay;
    if (modalFrame) {
      modalFrame.classList.toggle("is-wardrobe-link", isWardrobeDay);
      if (isWardrobeDay) {
        modalFrame.setAttribute("role", "button");
        modalFrame.setAttribute("tabindex", "0");
        modalFrame.setAttribute("aria-label", "Klik untuk masuk ke ruang 3D Wardrobe Day 2");
      } else {
        modalFrame.removeAttribute("role");
        modalFrame.removeAttribute("tabindex");
        modalFrame.removeAttribute("aria-label");
      }
    }
    if (jumpBtn) {
      jumpBtn.classList.toggle("btn-primary", !isWardrobeDay);
      jumpBtn.classList.toggle("btn-secondary", isWardrobeDay);
    }

    if (kicker) kicker.textContent = item.label;
    if (date) date.textContent = item.date;

    if (isSeragamDay) {
      const isLeader = activeDay2Variant === "leader";
      if (title) {
        title.classList.remove("is-split-headline");
        title.textContent = isLeader ? "Seragam Leader Pria dan Wanita" : "Seragam Karyawan Pria dan Wanita";
      }
      if (desc) {
        desc.textContent =
          (item && item.notes) ||
          (isLeader
            ? "Baju seragam leader + Celana hitam bahan kain polos eksekutif."
            : "Baju seragam karyawan + Celana hitam bahan kain polos eksekutif.");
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
        img.src = item.day === 2 ? "assets/wardrobe-window-front.webp?v=20261208i" : "assets/dresscode-day1.webp";
        img.alt = item.day === 2
          ? "Preview Ruang 3D Lemari Busana Adat Jawa — Klik untuk masuk Wardrobe"
          : "Preview model pria dan wanita mengenakan " + item.attire;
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

        const comingSoonHtml = item.comingSoon
          ? '<span class="memory-coming-soon-badge">COMING SOON!</span>'
          : "";

        return (
          '<button type="button" class="memory-polaroid' + (item.comingSoon ? " is-coming-soon" : "") + '" role="listitem" data-memory-idx="' + idx + '" ' +
          'style="--sway-dur:' + dur + ';--sway-delay:' + delay + ';" aria-label="Lihat ' + escapeHtml(item.location || "Memori Raker") + '">' +
          '<span class="memory-clip" aria-hidden="true"></span>' +
          '<div class="memory-photo-box">' + mediaHtml + comingSoonHtml + '</div>' +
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

  /* =========================================================================
     DAY 2 INTERACTIVE MODERN WARDROBE (KNOCK DOOR + ELASTIC DRAG & DROP)
     ========================================================================= */
  function setupDay2Wardrobe() {
    const modal = document.getElementById("day2-wardrobe-modal");
    const doorCard = document.querySelector("[data-open-wardrobe]");
    const doorCurtain = document.getElementById("wardrobe-door-curtain");
    const railAtasan = document.getElementById("wardrobe-rail-atasan");
    const railBawahan = document.getElementById("wardrobe-rail-bawahan");
    const dropAtasan = document.getElementById("wardrobe-drop-atasan");
    const dropBawahan = document.getElementById("wardrobe-drop-bawahan");
    const filledAtasan = document.getElementById("wardrobe-filled-atasan");
    const filledBawahan = document.getElementById("wardrobe-filled-bawahan");
    const summaryEl = document.getElementById("wardrobe-combo-summary");
    const resetBtn = document.getElementById("btn-wardrobe-reset");
    const routeBtn = document.getElementById("btn-wardrobe-route");
    const tetherSvg = document.getElementById("wardrobe-tether-svg");
    if (!modal || !railAtasan || !railBawahan) return;

    const WARDROBE_COLORS = [
      { key: "default", label: "Asli", hex: null },
      { key: "merah", label: "Merah Maroon", hex: "#7A1622" },
      { key: "biru", label: "Biru Navy", hex: "#1B3158" },
      { key: "hijau", label: "Hijau Botol", hex: "#144A34" },
      { key: "hitam", label: "Hitam", hex: "#1E1E22" },
      { key: "putih", label: "Putih", hex: "#F6F3EC", isLight: true }
    ];

    const WARDROBE_ITEMS = [
      // Top Rail — 6 Hanging Tops (3 Pria, 3 Wanita)
      {
        id: "p-beskap-navy",
        type: "atasan",
        gender: "pria",
        name: "Beskap Modern",
        note: "Beskap modern berkerah tegak dengan kancing menyamping. Warna: Bebas.",
        image: "assets/wardrobe-item-1.webp?v=20261208k",
        colors: {
          default: "assets/wardrobe-item-1.webp?v=20261208k",
          merah: "assets/wardrobe/wardrobe-item-1-merah.webp?v=20261215a",
          biru: "assets/wardrobe-item-1.webp?v=20261208k",
          hijau: "assets/wardrobe/wardrobe-item-1-hijau.webp?v=20261215a",
          hitam: "assets/wardrobe/wardrobe-item-1-hitam.webp?v=20261215a",
          putih: "assets/wardrobe/wardrobe-item-1-putih.webp?v=20261215a"
        }
      },
      {
        id: "p-surjan-biru",
        type: "atasan",
        gender: "pria",
        name: "Surjan Lurik Lengan Pendek",
        note: "Surjan lurik lengan pendek motif garis vertikal khas Yogyakarta. Warna: Bebas.",
        image: "assets/wardrobe-item-2.webp?v=20261208k",
        colors: {
          default: "assets/wardrobe-item-2.webp?v=20261208k",
          merah: "assets/wardrobe/wardrobe-item-2-merah.webp?v=20261215a",
          biru: "assets/wardrobe-item-2.webp?v=20261208k",
          hijau: "assets/wardrobe/wardrobe-item-2-hijau.webp?v=20261215a",
          hitam: "assets/wardrobe/wardrobe-item-2-hitam.webp?v=20261215a",
          putih: "assets/wardrobe/wardrobe-item-2-putih.webp?v=20261215a"
        }
      },
      {
        id: "p-surjan-cokelat",
        type: "atasan",
        gender: "pria",
        name: "Surjan Lurik Lengan Panjang",
        note: "Surjan lurik klasik tenun lengan panjang khas Jawa. Warna: Bebas.",
        image: "assets/wardrobe-item-4.webp?v=20261208k",
        colors: {
          default: "assets/wardrobe-item-4.webp?v=20261208k",
          merah: "assets/wardrobe/wardrobe-item-4-merah.webp?v=20261215a",
          biru: "assets/wardrobe/wardrobe-item-4-biru.webp?v=20261215a",
          hijau: "assets/wardrobe/wardrobe-item-4-hijau.webp?v=20261215a",
          hitam: "assets/wardrobe/wardrobe-item-4-hitam.webp?v=20261215a",
          putih: "assets/wardrobe/wardrobe-item-4-putih.webp?v=20261215a"
        }
      },
      {
        id: "w-kutubaru-pink",
        type: "atasan",
        gender: "wanita",
        name: "Kebaya Kutu Baru Floral",
        note: "Kebaya kutu baru motif bunga dengan lengan pendek anggun. Warna: Bebas.",
        image: "assets/wardrobe-item-5.webp?v=20261208k",
        colors: {
          default: "assets/wardrobe-item-5.webp?v=20261208k",
          merah: "assets/wardrobe/wardrobe-item-5-merah.webp?v=20261215a",
          biru: "assets/wardrobe/wardrobe-item-5-biru.webp?v=20261215a",
          hijau: "assets/wardrobe/wardrobe-item-5-hijau.webp?v=20261215a",
          hitam: "assets/wardrobe/wardrobe-item-5-hitam.webp?v=20261215a",
          putih: "assets/wardrobe/wardrobe-item-5-putih.webp?v=20261215a"
        }
      },
      {
        id: "w-kebaya-encim",
        type: "atasan",
        gender: "wanita",
        name: "Kebaya Encim Bordir",
        note: "Kebaya encim dengan detail bordir bunga & renda klasik. Warna: Bebas.",
        image: "assets/wardrobe-item-6.webp?v=20261208k",
        colors: {
          default: "assets/wardrobe-item-6.webp?v=20261208k",
          merah: "assets/wardrobe/wardrobe-item-6-merah.webp?v=20261215a",
          biru: "assets/wardrobe/wardrobe-item-6-biru.webp?v=20261215a",
          hijau: "assets/wardrobe/wardrobe-item-6-hijau.webp?v=20261215a",
          hitam: "assets/wardrobe/wardrobe-item-6-hitam.webp?v=20261215a",
          putih: "assets/wardrobe-item-6.webp?v=20261208k"
        }
      },
      {
        id: "w-janggan-biru",
        type: "atasan",
        gender: "wanita",
        name: "Kebaya Janggan Brokat",
        note: "Kebaya janggan brokat berkerah tinggi potongan menyamping. Warna: Bebas.",
        image: "assets/wardrobe-item-7.webp?v=20261208k",
        colors: {
          default: "assets/wardrobe-item-7.webp?v=20261208k",
          merah: "assets/wardrobe/wardrobe-item-7-merah.webp?v=20261215a",
          biru: "assets/wardrobe-item-7.webp?v=20261208k",
          hijau: "assets/wardrobe/wardrobe-item-7-hijau.webp?v=20261215a",
          hitam: "assets/wardrobe/wardrobe-item-7-hitam.webp?v=20261215a",
          putih: "assets/wardrobe/wardrobe-item-7-putih.webp?v=20261215a"
        }
      },
      // Bottom Rail — 2 Hanging Bottoms
      {
        id: "b-celana-hitam",
        type: "bawahan",
        gender: "unisex",
        name: "Celana Kain Formal",
        note: "Celana kain formal potongan lurus rapi untuk pria & wanita. Warna: Bebas.",
        image: "assets/wardrobe-item-8.webp?v=20261208k"
      },
      {
        id: "b-rok-batik",
        type: "bawahan",
        gender: "wanita",
        name: "Rok Kain Batik",
        note: "Rok lilit kain batik motif bunga klasik khas Jawa untuk dipadukan dengan kebaya. Warna: Bebas.",
        image: "assets/wardrobe-item-11.webp?v=20261208n"
      }
    ];

    function getGarmentSvg(icon, color, accent) {
      if (icon === "surjan") {
        return '<svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true">' +
          '<path d="M16 10 L20 7 H28 L32 10 L40 16 L36 24 L32 21 V40 H16 V21 L12 24 L8 16 Z" fill="' + color + '" stroke="#24140C" stroke-width="1.8" stroke-linejoin="round"/>' +
          '<path d="M20 11 V39 M24 11 V39 M28 11 V39" stroke="' + accent + '" stroke-width="1.3" stroke-dasharray="3 2" opacity="0.8"/>' +
          '<path d="M21 8 L24 15 L27 8" stroke="' + accent + '" stroke-width="1.6" fill="none"/>' +
          '</svg>';
      }
      if (icon === "beskap") {
        return '<svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true">' +
          '<path d="M16 10 L20 7 H28 L32 10 L40 16 L36 24 L32 21 V38 L24 41 L16 38 V21 L12 24 L8 16 Z" fill="' + color + '" stroke="#24140C" stroke-width="1.8" stroke-linejoin="round"/>' +
          '<path d="M20 9 L30 22 V38" stroke="' + accent + '" stroke-width="1.6" fill="none"/>' +
          '<circle cx="28" cy="24" r="1.4" fill="' + accent + '"/><circle cx="28" cy="30" r="1.4" fill="' + accent + '"/>' +
          '</svg>';
      }
      if (icon === "kebaya-janggan") {
        return '<svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true">' +
          '<path d="M17 11 L21 6 H27 L31 11 L39 17 L35 24 L31 21 L33 41 H15 L17 21 L13 24 L9 17 Z" fill="' + color + '" stroke="#24140C" stroke-width="1.8" stroke-linejoin="round"/>' +
          '<rect x="20.5" y="6" width="7" height="5" rx="1.5" fill="' + color + '" stroke="' + accent + '" stroke-width="1.3"/>' +
          '<path d="M24 12 L29 22 V39" stroke="' + accent + '" stroke-width="1.5" fill="none"/>' +
          '</svg>';
      }
      if (icon === "kebaya-kutubaru") {
        return '<svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true">' +
          '<path d="M16 11 L20 8 H28 L32 11 L39 17 L35 24 L31 21 L33 41 H15 L17 21 L13 24 L9 17 Z" fill="' + color + '" stroke="#24140C" stroke-width="1.8" stroke-linejoin="round"/>' +
          '<rect x="20.5" y="14" width="7" height="11" rx="1.5" fill="' + accent + '" opacity="0.88" stroke="#24140C" stroke-width="1.2"/>' +
          '</svg>';
      }
      if (icon === "rok") {
        return '<svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true">' +
          '<path d="M16 9 H32 L36 40 H12 Z" fill="' + color + '" stroke="#24140C" stroke-width="1.8" stroke-linejoin="round"/>' +
          '<path d="M16 14 H32 M22 14 L20 40 M27 14 L29 40" stroke="' + accent + '" stroke-width="1.4" opacity="0.85"/>' +
          '<path d="M15 26 L24 22 L33 26 M14 33 L24 29 L34 33" stroke="' + accent + '" stroke-width="1.2" opacity="0.7"/>' +
          '</svg>';
      }
      return '<svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true">' +
        '<path d="M15 9 H33 L35 40 H26 L24 23 L22 40 H13 Z" fill="' + color + '" stroke="#24140C" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<line x1="15" y1="14" x2="33" y2="14" stroke="' + accent + '" stroke-width="1.6"/>' +
        '</svg>';
    }

    const selected = { atasan: null, bawahan: null };
    const itemColors = {};
    let activeGender = "all";

    function getItemColorKey(item) {
      return (item && itemColors[item.id]) || "default";
    }

    function getItemImage(item) {
      if (!item) return "";
      if (item.colors) {
        const key = getItemColorKey(item);
        return item.colors[key] || item.image;
      }
      return item.image;
    }

    function getColorLabel(key) {
      const found = WARDROBE_COLORS.find((c) => c.key === key);
      return found ? found.label : "Asli";
    }

    function syncGlobalColorButtons() {
      const colorable = WARDROBE_ITEMS.filter((i) => i.colors);
      const firstKey = colorable.length ? getItemColorKey(colorable[0]) : "default";
      const allSame = colorable.every((i) => getItemColorKey(i) === firstKey);
      modal.querySelectorAll("[data-global-color]").forEach((btn) => {
        const key = btn.getAttribute("data-global-color");
        btn.classList.toggle("is-active", allSame && key === firstKey);
      });
    }

    function applyGarmentColor(itemId, colorKey) {
      const item = WARDROBE_ITEMS.find((i) => i.id === itemId);
      if (!item || !item.colors || !item.colors[colorKey]) return;
      itemColors[itemId] = colorKey;
      const newSrc = getItemImage(item);
      const rackImg = modal.querySelector('.wardrobe-garment[data-garment-id="' + itemId + '"] .wardrobe-garment-img');
      if (rackImg && rackImg.getAttribute("src") !== newSrc) {
        rackImg.src = newSrc;
      }
      if (selected[item.type] && selected[item.type].id === itemId) {
        updateDropZoneUI(item.type);
      }
      syncGlobalColorButtons();
    }

    function renderRails() {
      const renderItem = (item, idx) => {
        const dur = (4.8 + (idx % 3) * 0.7).toFixed(1) + "s";
        const delay = (-0.9 * idx).toFixed(1) + "s";
        const genderLabel = item.gender === "wanita" ? "Wanita" : item.gender === "pria" ? "Pria" : "Pria & Wanita";
        const imgSrc = getItemImage(item);
        return (
          '<div class="wardrobe-garment" role="listitem" tabindex="0" data-garment-id="' + item.id + '" ' +
          'data-garment-type="' + item.type + '" data-garment-gender="' + item.gender + '" ' +
          'style="--sway-dur:' + dur + ';--sway-delay:' + delay + ';" aria-label="' + escapeHtml(item.name) + ' (' + genderLabel + ')">' +
          '<span class="wardrobe-hook" aria-hidden="true"></span>' +
          '<div class="wardrobe-garment-art"><img src="' + escapeHtml(imgSrc) + '" alt="' + escapeHtml(item.name) + '" class="wardrobe-garment-img" loading="lazy" /></div>' +
          '<div class="wardrobe-garment-tag">' +
          '<span class="wardrobe-garment-name">' + escapeHtml(item.name) + "</span>" +
          '<span class="wardrobe-garment-meta is-' + item.gender + '">' + genderLabel + "</span>" +
          "</div>" +
          "</div>"
        );
      };

      railAtasan.innerHTML = WARDROBE_ITEMS.filter((i) => i.type === "atasan").map(renderItem).join("");
      railBawahan.innerHTML = WARDROBE_ITEMS.filter((i) => i.type === "bawahan").map(renderItem).join("");
    }

    function updateDropZoneUI(type) {
      const item = selected[type];
      const zone = type === "atasan" ? dropAtasan : dropBawahan;
      const filled = type === "atasan" ? filledAtasan : filledBawahan;
      if (!zone || !filled) return;

      if (!item) {
        zone.classList.remove("has-item");
        filled.hidden = true;
        filled.innerHTML = "";
      } else {
        zone.classList.add("has-item");
        filled.hidden = false;
        const genderLabel = item.gender === "wanita" ? "Wanita" : "Pria";
        filled.innerHTML =
          '<div class="wardrobe-filled-art"><img src="' + escapeHtml(getItemImage(item)) + '" alt="' + escapeHtml(item.name) + '" class="wardrobe-filled-img" /></div>' +
          '<div class="wardrobe-filled-info">' +
          '<span class="wardrobe-filled-kicker">' + (type === "atasan" ? "Atasan Terpilih" : "Bawahan Terpilih") + " · " + genderLabel + "</span>" +
          '<strong class="wardrobe-filled-title">' + escapeHtml(item.name) + "</strong>" +
          '<span class="wardrobe-filled-note">' + escapeHtml(item.note) + "</span>" +
          "</div>" +
          '<button type="button" class="wardrobe-filled-clear" data-clear-slot="' + type + '" aria-label="Hapus ' + type + '">×</button>';
      }

      modal.querySelectorAll(".wardrobe-garment").forEach((el) => {
        const id = el.getAttribute("data-garment-id");
        const isEq = (selected.atasan && selected.atasan.id === id) || (selected.bawahan && selected.bawahan.id === id);
        el.classList.toggle("is-equipped", Boolean(isEq));
      });

      if (summaryEl) {
        if (selected.atasan && selected.bawahan) {
          summaryEl.innerHTML =
            "<strong>Paduan Day 2:</strong> " + escapeHtml(selected.atasan.name) + " + " + escapeHtml(selected.bawahan.name);
        } else if (selected.atasan) {
          summaryEl.innerHTML =
            "<strong>Atasan:</strong> " + escapeHtml(selected.atasan.name) + " — tarik bawahan ke kotak bawah.";
        } else if (selected.bawahan) {
          summaryEl.innerHTML =
            "<strong>Bawahan:</strong> " + escapeHtml(selected.bawahan.name) + " — tarik atasan ke kotak atas.";
        } else {
          summaryEl.textContent = "Pilih atasan & bawahan untuk melihat paduan busana Day 2.";
        }
      }
    }

    function equipGarment(item) {
      if (!item) return;
      selected[item.type] = item;
      updateDropZoneUI(item.type);
    }

    renderRails();

    // Clear slot buttons
    modal.addEventListener("click", (e) => {
      const clearBtn = e.target.closest("[data-clear-slot]");
      if (!clearBtn) return;
      const slot = clearBtn.getAttribute("data-clear-slot");
      if (slot === "atasan" || slot === "bawahan") {
        selected[slot] = null;
        updateDropZoneUI(slot);
      }
    });

    // Gender filter tabs
    modal.querySelectorAll("[data-wardrobe-gender]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeGender = btn.getAttribute("data-wardrobe-gender") || "all";
        modal.querySelectorAll("[data-wardrobe-gender]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
        });
        modal.querySelectorAll(".wardrobe-garment").forEach((el) => {
          const g = el.getAttribute("data-garment-gender");
          el.hidden = activeGender !== "all" && g !== "unisex" && g !== activeGender;
        });
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        selected.atasan = null;
        selected.bawahan = null;
        updateDropZoneUI("atasan");
        updateDropZoneUI("bawahan");
      });
    }

    if (routeBtn) {
      routeBtn.addEventListener("click", () => {
        closeModal("day2-wardrobe-modal");
        window.RakerFieldMap.selectDay("Day 2");
        const mapSection = document.getElementById("peta-rute");
        if (mapSection) mapSection.scrollIntoView({ behavior: getScrollBehavior() });
      });
    }

    // Hooke's Law Elastic Tether Physics + Drag to Right Drop Zone
    const SPRING = { stiffness: 205, damping: 14, mass: 1.0, maxStretch: 640 };
    const states = new Map();
    let rafId = null;
    let lastTs = 0;

    function createCord() {
      if (!tetherSvg) return null;
      const ns = "http://www.w3.org/2000/svg";
      const g = document.createElementNS(ns, "g");
      g.style.opacity = "0";
      const shadow = document.createElementNS(ns, "path");
      shadow.setAttribute("fill", "none");
      shadow.setAttribute("stroke", "rgba(20, 10, 4, 0.28)");
      shadow.setAttribute("stroke-linecap", "round");
      const band = document.createElementNS(ns, "path");
      band.setAttribute("fill", "none");
      band.setAttribute("stroke", "#D9AF62");
      band.setAttribute("stroke-linecap", "round");
      const dotA = document.createElementNS(ns, "circle");
      dotA.setAttribute("r", "4.2");
      dotA.setAttribute("fill", "#D9AF62");
      dotA.setAttribute("stroke", "#3C2418");
      dotA.setAttribute("stroke-width", "1.5");
      const dotB = document.createElementNS(ns, "circle");
      dotB.setAttribute("r", "3.2");
      dotB.setAttribute("fill", "#EBC680");
      g.appendChild(shadow);
      g.appendChild(band);
      g.appendChild(dotA);
      g.appendChild(dotB);
      tetherSvg.appendChild(g);
      return { g, shadow, band, dotA, dotB };
    }

    function updateCord(st) {
      if (!st.cord || !tetherSvg) return;
      const dist = Math.hypot(st.x, st.y);
      if (dist < 1.5 && !st.dragging) {
        st.cord.g.style.opacity = "0";
        return;
      }
      const svgRect = tetherSvg.getBoundingClientRect();
      const hook = st.el.querySelector(".wardrobe-hook");
      const targetRect = hook ? hook.getBoundingClientRect() : st.el.getBoundingClientRect();
      const ax = st.anchorX - svgRect.left;
      const ay = st.anchorY - svgRect.top;
      const tx = targetRect.left + targetRect.width / 2 - svgRect.left;
      const ty = targetRect.top + (hook ? 4 : 2) - svgRect.top;

      const tension = Math.min(1, dist / 340);
      const width = Math.max(1.8, 4.4 - tension * 2.4);
      const midX = (ax + tx) / 2;
      const midY = (ay + ty) / 2;
      const slackSag = Math.max(0, 16 - dist * 0.04);
      const nx = dist > 0.001 ? -(ty - ay) / dist : 0;
      const ny = dist > 0.001 ? (tx - ax) / dist : 1;
      const whip = Math.max(-24, Math.min(24, (st.vx * nx + st.vy * ny) * 0.012));
      const cx = midX + nx * whip;
      const cy = midY + slackSag + ny * whip;

      const d = "M " + ax.toFixed(1) + " " + ay.toFixed(1) + " Q " + cx.toFixed(1) + " " + cy.toFixed(1) + " " + tx.toFixed(1) + " " + ty.toFixed(1);
      const sd = "M " + ax.toFixed(1) + " " + (ay + 3).toFixed(1) + " Q " + cx.toFixed(1) + " " + (cy + 4).toFixed(1) + " " + tx.toFixed(1) + " " + (ty + 3).toFixed(1);

      st.cord.g.style.opacity = "1";
      st.cord.shadow.setAttribute("d", sd);
      st.cord.shadow.setAttribute("stroke-width", (width + 1.2).toFixed(2));
      st.cord.band.setAttribute("d", d);
      st.cord.band.setAttribute("stroke-width", width.toFixed(2));
      st.cord.dotA.setAttribute("cx", ax.toFixed(1));
      st.cord.dotA.setAttribute("cy", ay.toFixed(1));
      st.cord.dotB.setAttribute("cx", tx.toFixed(1));
      st.cord.dotB.setAttribute("cy", ty.toFixed(1));
    }

    function stepWardrobePhysics(now) {
      if (!lastTs) lastTs = now;
      const dt = Math.min((now - lastTs) / 1000, 0.032);
      lastTs = now;
      let running = false;

      states.forEach((st) => {
        if (!st.active) return;
        if (!st.dragging) {
          const fx = -SPRING.stiffness * st.x - SPRING.damping * st.vx;
          const fy = -SPRING.stiffness * st.y - SPRING.damping * st.vy;
          st.vx += (fx / SPRING.mass) * dt;
          st.vy += (fy / SPRING.mass) * dt;
          st.x += st.vx * dt;
          st.y += st.vy * dt;

          if (Math.hypot(st.x, st.y) < 0.3 && Math.hypot(st.vx, st.vy) < 1.5) {
            st.x = 0;
            st.y = 0;
            st.vx = 0;
            st.vy = 0;
            st.active = false;
            st.el.classList.remove("is-physics-active");
            st.el.style.transform = "";
            if (st.cord) st.cord.g.style.opacity = "0";
            return;
          }
          running = true;
        } else {
          running = true;
        }

        const rot = Math.max(-14, Math.min(14, st.x * 0.035 + st.vx * 0.006));
        const sc = st.dragging ? 1.05 : 1;
        st.el.style.transform =
          "translate3d(" + st.x.toFixed(1) + "px, " + st.y.toFixed(1) + "px, 0) rotate(" + rot.toFixed(2) + "deg) scale(" + sc + ")";
        updateCord(st);
      });

      if (running) {
        rafId = requestAnimationFrame(stepWardrobePhysics);
      } else {
        rafId = null;
        lastTs = 0;
      }
    }

    function ensureLoop() {
      if (!rafId) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(stepWardrobePhysics);
      }
    }

    function isOverZone(clientX, clientY, zone) {
      if (!zone) return false;
      const r = zone.getBoundingClientRect();
      return clientX >= r.left - 12 && clientX <= r.right + 12 && clientY >= r.top - 12 && clientY <= r.bottom + 12;
    }

    // Garment Detail Preview Lightbox (Click/Tap)
    const previewOverlay = document.getElementById("wardrobe-item-preview");
    const wpImg = document.getElementById("wp-img");
    const wpTitle = document.getElementById("wp-title");
    const wpDesc = document.getElementById("wp-desc");
    const wpCat = document.getElementById("wp-cat");
    const wpGender = document.getElementById("wp-gender");
    const wpColorsBox = document.getElementById("wp-colors");
    const wpColorName = document.getElementById("wp-color-name");
    const wpSwatches = document.getElementById("wp-swatches");
    const wpClose = document.getElementById("wp-close");
    const wpPrev = document.getElementById("wp-prev");
    const wpNext = document.getElementById("wp-next");
    let activePreviewIdx = 0;

    function getVisibleWardrobeItems() {
      return WARDROBE_ITEMS.filter((it) => activeGender === "all" || it.gender === "unisex" || it.gender === activeGender);
    }

    function renderPreviewSwatches(cur) {
      if (!wpColorsBox || !wpSwatches) return;
      if (!cur || !cur.colors) {
        wpColorsBox.hidden = true;
        wpSwatches.innerHTML = "";
        return;
      }
      const activeKey = getItemColorKey(cur);
      wpColorsBox.hidden = false;
      if (wpColorName) wpColorName.textContent = getColorLabel(activeKey);
      wpSwatches.innerHTML = WARDROBE_COLORS.map((c) => {
        const isAct = c.key === activeKey ? " is-active" : "";
        const isReset = c.key === "default" ? " is-reset" : "";
        const isLight = c.isLight ? " is-light" : "";
        const styleAttr = c.hex ? ' style="--swatch:' + c.hex + '"' : "";
        const inner = c.key === "default" ? '<span class="swatch-reset-icon" aria-hidden="true">↺</span>' : "";
        return (
          '<button type="button" class="wardrobe-swatch' + isReset + isLight + isAct + '" ' +
          'data-preview-color="' + c.key + '" data-item-id="' + cur.id + '"' + styleAttr +
          ' title="' + escapeHtml(c.label) + '" aria-label="Pilih warna ' + escapeHtml(c.label) + '">' +
          inner +
          "</button>"
        );
      }).join("");
    }

    function showGarmentPreview(targetItem) {
      if (!previewOverlay || !targetItem) return;
      const list = getVisibleWardrobeItems();
      activePreviewIdx = Math.max(0, list.findIndex((i) => i.id === targetItem.id));
      const cur = list[activePreviewIdx] || targetItem;
      const genderLabel = cur.gender === "wanita" ? "Wanita" : cur.gender === "pria" ? "Pria" : "Pria & Wanita";
      if (wpImg) {
        wpImg.src = getItemImage(cur);
        wpImg.alt = cur.name;
      }
      if (wpTitle) wpTitle.textContent = cur.name;
      if (wpDesc) wpDesc.textContent = cur.note;
      if (wpCat) wpCat.textContent = cur.type === "atasan" ? "Atasan" : "Bawahan";
      if (wpGender) {
        wpGender.textContent = genderLabel;
        wpGender.className = "wardrobe-garment-meta is-" + cur.gender;
      }
      renderPreviewSwatches(cur);
      previewOverlay.hidden = false;
    }

    // Per-item color swatch clicks inside preview modal
    if (wpSwatches) {
      wpSwatches.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-preview-color]");
        if (!btn) return;
        const colorKey = btn.getAttribute("data-preview-color");
        const itemId = btn.getAttribute("data-item-id");
        if (!colorKey || !itemId) return;
        applyGarmentColor(itemId, colorKey);
        const cur = WARDROBE_ITEMS.find((i) => i.id === itemId);
        if (cur) {
          if (wpImg) wpImg.src = getItemImage(cur);
          renderPreviewSwatches(cur);
        }
      });
    }

    // Global color switcher in wardrobe header
    modal.querySelectorAll("[data-global-color]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const colorKey = btn.getAttribute("data-global-color") || "default";
        WARDROBE_ITEMS.forEach((item) => {
          if (item.colors) applyGarmentColor(item.id, colorKey);
        });
        if (previewOverlay && !previewOverlay.hidden) {
          const list = getVisibleWardrobeItems();
          const cur = list[activePreviewIdx];
          if (cur && cur.colors) {
            if (wpImg) wpImg.src = getItemImage(cur);
            renderPreviewSwatches(cur);
          }
        }
      });
    });

    function stepGarmentPreview(delta) {
      const list = getVisibleWardrobeItems();
      if (!list.length) return;
      activePreviewIdx = (activePreviewIdx + delta + list.length) % list.length;
      showGarmentPreview(list[activePreviewIdx]);
    }

    if (wpClose) {
      wpClose.addEventListener("click", () => { if (previewOverlay) previewOverlay.hidden = true; });
    }
    if (wpPrev) {
      wpPrev.addEventListener("click", () => stepGarmentPreview(-1));
    }
    if (wpNext) {
      wpNext.addEventListener("click", () => stepGarmentPreview(1));
    }
    if (previewOverlay) {
      previewOverlay.addEventListener("click", (ev) => {
        if (ev.target === previewOverlay) previewOverlay.hidden = true;
      });
    }
    document.addEventListener("keydown", (ev) => {
      if (!previewOverlay || previewOverlay.hidden) return;
      if (ev.key === "Escape") {
        ev.stopPropagation();
        previewOverlay.hidden = true;
      } else if (ev.key === "ArrowLeft") {
        stepGarmentPreview(-1);
      } else if (ev.key === "ArrowRight") {
        stepGarmentPreview(1);
      }
    }, true);

    modal.querySelectorAll(".wardrobe-garment").forEach((el) => {
      const id = el.getAttribute("data-garment-id");
      const item = WARDROBE_ITEMS.find((w) => w.id === id);
      if (!item) return;

      const st = {
        el,
        item,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        anchorX: 0,
        anchorY: 0,
        dragging: false,
        active: false,
        pointerId: null,
        startX: 0,
        startY: 0,
        startOffX: 0,
        startOffY: 0,
        lastMove: 0,
        maxDist: 0,
        cord: createCord()
      };
      states.set(el, st);

      const targetZone = item.type === "atasan" ? dropAtasan : dropBawahan;

      el.addEventListener("pointerdown", (e) => {
        if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
        e.preventDefault();
        const hook = el.querySelector(".wardrobe-hook");
        const baseRect = hook ? hook.getBoundingClientRect() : el.getBoundingClientRect();
        st.anchorX = baseRect.left + baseRect.width / 2 - st.x;
        st.anchorY = baseRect.top + (hook ? 4 : 2) - st.y;
        st.dragging = true;
        st.active = true;
        st.pointerId = e.pointerId;
        st.startX = e.clientX;
        st.startY = e.clientY;
        st.startOffX = st.x;
        st.startOffY = st.y;
        st.lastMove = performance.now();
        st.maxDist = 0;

        el.classList.add("is-physics-active", "is-dragging");
        if (targetZone) targetZone.classList.add("is-drop-ready");
        if (el.setPointerCapture) {
          try { el.setPointerCapture(e.pointerId); } catch (_) {}
        }
        ensureLoop();
      });

      el.addEventListener("pointermove", (e) => {
        if (!st.dragging || e.pointerId !== st.pointerId) return;
        const now = performance.now();
        const dx = e.clientX - st.startX;
        const dy = e.clientY - st.startY;
        st.maxDist = Math.max(st.maxDist, Math.hypot(dx, dy));

        const rawX = dx + st.startOffX;
        const rawY = dy + st.startOffY;
        const r = Math.hypot(rawX, rawY);
        let effX = rawX;
        let effY = rawY;
        if (r > 0.001) {
          const dampedR = SPRING.maxStretch * Math.tanh(r / SPRING.maxStretch);
          const ratio = dampedR / r;
          effX = rawX * ratio;
          effY = rawY * ratio;
        }

        const dt = Math.max(0.008, (now - st.lastMove) / 1000);
        st.vx = Math.max(-1600, Math.min(1600, (effX - st.x) / dt * 0.35 + st.vx * 0.65));
        st.vy = Math.max(-1600, Math.min(1600, (effY - st.y) / dt * 0.35 + st.vy * 0.65));
        st.x = effX;
        st.y = effY;
        st.lastMove = now;

        if (targetZone) {
          targetZone.classList.toggle("is-drop-hover", isOverZone(e.clientX, e.clientY, targetZone));
        }
      });

      function finishDrag(e) {
        if (!st.dragging || e.pointerId !== st.pointerId) return;
        const wasTap = st.maxDist < 7;
        st.dragging = false;
        st.pointerId = null;
        el.classList.remove("is-dragging");
        if (el.releasePointerCapture) {
          try { el.releasePointerCapture(e.pointerId); } catch (_) {}
        }
        ensureLoop();
        if (wasTap) {
          showGarmentPreview(item);
        }
      }

      el.addEventListener("pointerup", finishDrag);
      el.addEventListener("pointercancel", finishDrag);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          showGarmentPreview(item);
        }
      });
    });

    // 3D Parallax Room Preview inside Day 2 Card + Zoom-In Portal Dive
    const roomPortal = document.getElementById("dc-room-portal");
    if (doorCard && roomPortal && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let rmHover = false;
      doorCard.addEventListener("pointermove", (e) => {
        rmHover = true;
        const rect = roomPortal.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = Math.max(-0.5, Math.min(0.5, (e.clientX - rect.left) / rect.width - 0.5));
        const ny = Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top) / rect.height - 0.5));
        roomPortal.style.setProperty("--rm-bx", (-nx * 14).toFixed(1) + "px");
        roomPortal.style.setProperty("--rm-by", (-ny * 10).toFixed(1) + "px");
        roomPortal.style.setProperty("--rm-fx", (-nx * 26).toFixed(1) + "px");
        roomPortal.style.setProperty("--rm-fy", (-ny * 16).toFixed(1) + "px");
      });
      doorCard.addEventListener("pointerleave", () => {
        rmHover = false;
        roomPortal.style.setProperty("--rm-bx", "0px");
        roomPortal.style.setProperty("--rm-by", "0px");
        roomPortal.style.setProperty("--rm-fx", "0px");
        roomPortal.style.setProperty("--rm-fy", "0px");
      });

      // Gentle ambient 3D room drift when idle (mobile & desktop)
      const driftRoom = (now) => {
        if (!rmHover && !roomPortal.classList.contains("is-zooming-in")) {
          const t = now * 0.001;
          const ox = Math.sin(t * 0.9) * 0.25;
          const oy = Math.cos(t * 0.7) * 0.2;
          roomPortal.style.setProperty("--rm-bx", (ox * 10).toFixed(1) + "px");
          roomPortal.style.setProperty("--rm-by", (oy * 7).toFixed(1) + "px");
          roomPortal.style.setProperty("--rm-fx", (ox * 20).toFixed(1) + "px");
          roomPortal.style.setProperty("--rm-fy", (oy * 12).toFixed(1) + "px");
        }
        requestAnimationFrame(driftRoom);
      };
      requestAnimationFrame(driftRoom);
    }

    function openWardrobeWithZoom() {
      if (roomPortal) {
        roomPortal.classList.add("is-zooming-in");
      }
      setTimeout(() => {
        openModal("day2-wardrobe-modal");
        setTimeout(() => {
          if (roomPortal) roomPortal.classList.remove("is-zooming-in");
        }, 380);
      }, 240);
    }

    if (doorCard) {
      doorCard.addEventListener("click", (e) => {
        if (e.target.closest("[data-jump-day]")) return;
        openWardrobeWithZoom();
      });
      doorCard.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openWardrobeWithZoom();
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", bootstrap);
})();
