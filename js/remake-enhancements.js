/**
 * RAKER 2027 — STITCH UI REMAKE ENHANCEMENTS
 * Scroll progress, live countdown, 3D ticket tilt, arcade controls + Web Audio telolet horn,
 * Auto-Play Field Map Tour, Memories Year Pills, and Raker Explorer Passport.
 */
(function () {
  "use strict";

  const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TARGET_EVENT_MS = new Date("2027-01-11T06:00:00+07:00").getTime();

  function init() {
    setupScrollProgress();
    setupCountdown();
    setup3DTicketTilt();
    setupClickableNavigationShortcuts();
    setupTicketRouteSync();
    setupHeroSync();
    setupDresscodeSync();
    setupArcadeControls();
    setupMapAutoTour();
    setupBackToTop();
    setupAtvFloatingBadge();
    setupPostcardWall();
    setupCaptureMoments();
    setupCopyStopInfo();
  }

  /* Sync Digital Event Pass Route Stops from Google Sheets tab "tiket" */
  async function setupTicketRouteSync() {
    const container = document.querySelector(".pass-route-preview");
    if (!container || !window.RakerSheets || typeof window.RakerSheets.loadTiketRoute !== "function") return;
    const esc = (s) =>
      String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    try {
      const res = await window.RakerSheets.loadTiketRoute();
      if (!res || res.mode !== "live" || !Array.isArray(res.items) || !res.items.length) return;
      container.innerHTML = res.items
        .map((item, idx) => {
          const line = idx > 0 ? '<div class="pass-route-line" aria-hidden="true"></div>' : "";
          const day = item.hari || "Day 1";
          const labelHtml = item.label ? "<small>" + esc(item.label) + "</small>" : "";
          return (
            line +
            '<div class="pass-route-stop is-clickable" data-ticket-day="' + esc(day) + '" role="button" tabindex="0" title="Lihat rute ' + esc(day) + '">' +
            '<span class="stop-dot is-' + esc(item.dotClass || "origin") + '"></span>' +
            "<div>" +
            labelHtml +
            "<strong>" + esc(item.judul) + "</strong>" +
            "</div>" +
            "</div>"
          );
        })
        .join("");
    } catch (err) {
      console.warn("[Ticket] Gagal sinkronisasi tab tiket:", err);
    }
  }

  /* Sync Hero Invitation copy (badge, judul, tema, deskripsi) from Google Sheets tab "hero" */
  async function setupHeroSync() {
    if (!window.RakerSheets || typeof window.RakerSheets.loadHeroContent !== "function") return;
    try {
      const res = await window.RakerSheets.loadHeroContent();
      if (!res || res.mode !== "live" || !res.data) return;
      const d = res.data;

      const badgeEl = document.getElementById("event-badge");
      const titleEl = document.querySelector(".hero-title");
      const subtitleEl = document.querySelector(".hero-subtitle-serif");
      const leadEl = document.querySelector(".hero-lead");

      if (badgeEl && d.badge) badgeEl.textContent = d.badge;

      if (titleEl && d.judul) {
        const subClone = subtitleEl ? subtitleEl.cloneNode(true) : null;
        titleEl.textContent = d.judul + " ";
        if (subClone) {
          if (d.tema) subClone.textContent = d.tema;
          titleEl.appendChild(subClone);
        }
      } else if (subtitleEl && d.tema) {
        subtitleEl.textContent = d.tema;
      }

      if (leadEl && d.deskripsi) leadEl.textContent = d.deskripsi;

      if (window.RAKER_CONFIG && window.RAKER_CONFIG.event) {
        if (d.badge) window.RAKER_CONFIG.event.badge = d.badge;
        if (d.judul) window.RAKER_CONFIG.event.title = d.judul;
        if (d.tema) window.RAKER_CONFIG.event.theme = d.tema;
      }
    } catch (err) {
      console.warn("[Hero] Gagal sinkronisasi tab hero:", err);
    }
  }

  /* Sync Dress Code Harian cards & config metadata from Google Sheets tab "dresscode" */
  async function setupDresscodeSync() {
    const grid = document.getElementById("dresscode-grid");
    if (!grid || !window.RakerSheets || typeof window.RakerSheets.loadDresscode !== "function") return;
    try {
      const res = await window.RakerSheets.loadDresscode();
      if (!res || res.mode !== "live" || !Array.isArray(res.items) || !res.items.length) return;

      const cards = Array.from(grid.querySelectorAll(".dresscode-card"));
      const cfgList =
        window.RAKER_CONFIG && window.RAKER_CONFIG.event && Array.isArray(window.RAKER_CONFIG.event.dressCodes)
          ? window.RAKER_CONFIG.event.dressCodes
          : null;

      res.items.forEach((item) => {
        const idx = Number(item.day) - 1;
        const card = cards[idx];
        if (card) {
          const pillEl = card.querySelector(".dc-day-pill");
          const dateEl = card.querySelector(".dc-date");
          const badgeEl = card.querySelector(".dc-thumb-badge");
          const titleEl = card.querySelector(".dc-attire");
          const descEl = card.querySelector(".dc-desc");
          const btnEl = card.querySelector(".dc-jump-btn");

          if (pillEl && item.hari) pillEl.textContent = item.hari;
          if (dateEl && item.tanggal) dateEl.textContent = item.tanggal;
          if (badgeEl && item.badge) badgeEl.textContent = item.badge;
          if (titleEl && item.judul) titleEl.textContent = item.judul;
          if (descEl && item.keterangan) descEl.textContent = item.keterangan;
          if (btnEl && item.tombol) btnEl.textContent = item.tombol;
        }

        if (cfgList) {
          const cfgItem = cfgList.find((d) => Number(d.day) === Number(item.day));
          if (cfgItem) {
            if (item.tanggal) cfgItem.date = item.tanggal;
            if (item.judul) cfgItem.attire = item.judul;
            if (item.keterangan) cfgItem.notes = item.keterangan;
          }
        }
      });
    } catch (err) {
      console.warn("[Dresscode] Gagal sinkronisasi tab dresscode:", err);
    }
  }

  /* 1. Sticky Header Scroll Progress Hairline */
  function setupScrollProgress() {
    const bar = document.getElementById("header-scroll-progress");
    if (!bar) return;

    let ticking = false;
    const update = () => {
      ticking = false;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      bar.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
    };

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    update();
  }

  /* 2. Live Event Countdown Ribbon */
  function setupCountdown() {
    const daysEl = document.getElementById("cd-days");
    const hoursEl = document.getElementById("cd-hours");
    const minsEl = document.getElementById("cd-mins");
    const secsEl = document.getElementById("cd-secs");
    if (!daysEl || !hoursEl || !minsEl || !secsEl) return;

    const pad = (n) => String(Math.max(0, Math.floor(n))).padStart(2, "0");

    const tick = () => {
      const diff = Math.max(0, TARGET_EVENT_MS - Date.now());
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);

      daysEl.textContent = pad(days);
      hoursEl.textContent = pad(hours);
      minsEl.textContent = pad(mins);
      secsEl.textContent = pad(secs);
    };

    tick();
    setInterval(tick, 1000);
  }

  /* 3. 3D Cursor-Reactive Tilt & Foil Sheen on Vintage Cinema Ticket */
  function setup3DTicketTilt() {
    if (REDUCED_MOTION || window.matchMedia("(pointer: coarse)").matches) return;
    const sheet = document.querySelector(".ticket-main-sheet");
    if (!sheet) return;

    sheet.addEventListener("pointermove", (e) => {
      const rect = sheet.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      const tiltY = (nx - 0.5) * 9;
      const tiltX = (0.5 - ny) * 9;

      sheet.classList.add("is-tilting");
      sheet.style.setProperty("--tilt-x", tiltX.toFixed(2) + "deg");
      sheet.style.setProperty("--tilt-y", tiltY.toFixed(2) + "deg");
      sheet.style.setProperty("--glare-x", (nx * 100).toFixed(1) + "%");
      sheet.style.setProperty("--glare-y", (ny * 100).toFixed(1) + "%");
    });

    sheet.addEventListener("pointerleave", () => {
      sheet.classList.remove("is-tilting");
      sheet.style.removeProperty("--tilt-x");
      sheet.style.removeProperty("--tilt-y");
    });
  }

  /* 4. Clickable Ticket Route Stops & Interactive Calendar Dates */
  function jumpToRouteDay(dayLabel, stopEl) {
    const stopText = stopEl ? (stopEl.textContent || "").toLowerCase() : "";
    const fm = window.RakerFieldMap;

    if (fm && typeof fm.focusEvent === "function") {
      if (stopText.includes("atv") || stopText.includes("oxygen") || stopText.includes("kaliurang")) {
        fm.focusEvent({
          day: "Day 3",
          locId: "TOURISM_01",
          keywords: ["wisata atv kaliurang", "wisata atv", "atv oxygen", "atv"]
        });
      } else if (stopText.includes("kepulangan") || stopText.includes("kembali") || stopText.includes("check-out")) {
        fm.focusEvent({
          day: "Day 3",
          locId: "SEM",
          keywords: ["pulang", "jogjakarta - semarang", "jogja - semarang", "perjalanan bus jogja"],
          pickLast: true
        });
      } else if (stopText.includes("pembicara") || stopText.includes("awakening") || stopText.includes("speaker")) {
        fm.focusEvent({
          day: "Day 3",
          locId: "HOTEL",
          keywords: ["pembicara", "digital awakening", "speaker"]
        });
      } else if (stopText.includes("titik kumpul") || stopText.includes("kantor") || stopText.includes("siba surya")) {
        fm.focusEvent({
          day: "Day 1",
          locId: "SEM",
          keywords: ["perjalanan bus semarang", "berangkat", "semarang"]
        });
      } else if (stopText.includes("djokja") || stopText.includes("venue utama") || stopText.includes("hotel")) {
        fm.focusEvent({
          day: "ALL",
          locId: "HOTEL",
          keywords: ["registrasi", "opening raker", "hotel"]
        });
      } else if (stopText.includes("raker")) {
        fm.focusEvent({
          day: dayLabel || "Day 1",
          locId: "HOTEL",
          keywords: ["opening raker", "pemaparan", "raker"]
        });
      } else if (typeof fm.selectDay === "function") {
        fm.selectDay(dayLabel);
      }
    } else if (fm && typeof fm.selectDay === "function") {
      fm.selectDay(dayLabel);
    }

    const mapSection = document.getElementById("peta-rute");
    if (mapSection) {
      mapSection.scrollIntoView({ behavior: REDUCED_MOTION ? "auto" : "smooth" });
    }
  }

  function setupClickableNavigationShortcuts() {
    const routePreview = document.querySelector(".pass-route-preview");
    if (routePreview) {
      routePreview.addEventListener("click", (e) => {
        const stop = e.target && e.target.closest("[data-ticket-day]");
        if (!stop) return;
        jumpToRouteDay(stop.getAttribute("data-ticket-day"), stop);
      });
      routePreview.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const stop = e.target && e.target.closest("[data-ticket-day]");
        if (!stop) return;
        e.preventDefault();
        jumpToRouteDay(stop.getAttribute("data-ticket-day"), stop);
      });
    } else {
      document.querySelectorAll("[data-ticket-day]").forEach((stop) => {
        const handler = () => jumpToRouteDay(stop.getAttribute("data-ticket-day"), stop);
        stop.addEventListener("click", handler);
        stop.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handler();
          }
        });
      });
    }

    document.querySelectorAll("[data-cal-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dayNum = btn.getAttribute("data-cal-day");
        jumpToRouteDay("Day " + dayNum);
      });
    });
  }

  /* 5. Memories Year Jump Pills removed per user request */

  /* 6. Interactive 8-Bit Arcade Controls & Web Audio Telolet Horn */
  let audioCtx = null;
  function playTeloletHorn() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();

      const now = audioCtx.currentTime;
      const notes = [
        { f: 523.25, t: 0.0, d: 0.11 },
        { f: 659.25, t: 0.12, d: 0.11 },
        { f: 783.99, t: 0.24, d: 0.14 },
        { f: 659.25, t: 0.4, d: 0.11 },
        { f: 783.99, t: 0.53, d: 0.11 },
        { f: 1046.5, t: 0.66, d: 0.26 }
      ];

      notes.forEach((n) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(n.f, now + n.t);
        gain.gain.setValueAtTime(0.001, now + n.t);
        gain.gain.exponentialRampToValueAtTime(0.08, now + n.t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + n.t);
        osc.stop(now + n.t + n.d + 0.02);
      });
    } catch (_) {
      // Ignore Web Audio errors on restricted devices
    }
  }

  function setupArcadeControls() {
    const robotBtn = document.getElementById("btn-arcade-robot");
    const busBtn = document.getElementById("btn-arcade-bus");
    const hornBtn = document.getElementById("btn-arcade-horn");
    const truckRig = document.getElementById("px-truck-rig");
    const busRig = document.getElementById("px-bus-rig");
    const stage = document.getElementById("pixel-journey-stage");
    const skyTabs = document.querySelectorAll("[data-sky]");

    if (robotBtn && truckRig) {
      robotBtn.addEventListener("click", () => {
        truckRig.click();
      });
    }

    if (busBtn && busRig) {
      busBtn.addEventListener("click", () => {
        busRig.click();
      });
    }

    if (hornBtn) {
      hornBtn.addEventListener("click", () => {
        playTeloletHorn();
      });
    }

    if (stage && skyTabs.length) {
      skyTabs.forEach((tab) => {
        tab.addEventListener("click", () => {
          const sky = tab.getAttribute("data-sky") || "day";
          stage.setAttribute("data-sky", sky);
          skyTabs.forEach((t) => {
            const active = t === tab;
            t.classList.toggle("is-active", active);
            t.setAttribute("aria-selected", active ? "true" : "false");
          });
        });
      });
    }
  }

  /* 7. Auto-Play Field Map Tour */
  function setupMapAutoTour() {
    const btn = document.getElementById("btn-autoplay-tour");
    const label = document.getElementById("tour-toggle-label");
    if (!btn || !label) return;

    let timer = null;

    const stopTour = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      btn.classList.remove("is-playing");
      label.textContent = "Putar Tur";
      const icon = btn.querySelector(".tour-play-icon");
      if (icon) icon.textContent = "▶";
    };

    const startTour = () => {
      stopTour();
      btn.classList.add("is-playing");
      label.textContent = "Jeda Tur";
      const icon = btn.querySelector(".tour-play-icon");
      if (icon) icon.textContent = "⏸";

      if (window.RakerFieldMap && typeof window.RakerFieldMap.stepBy === "function") {
        window.RakerFieldMap.stepBy(1);
      }

      timer = setInterval(() => {
        if (window.RakerFieldMap && typeof window.RakerFieldMap.stepBy === "function") {
          window.RakerFieldMap.stepBy(1);
        }
      }, 3200);
    };

    btn.addEventListener("click", () => {
      if (timer) stopTour();
      else startTour();
    });

    const prevBtn = document.getElementById("btn-prev-stop");
    const nextBtn = document.getElementById("btn-next-stop");
    if (prevBtn) prevBtn.addEventListener("click", stopTour);
    if (nextBtn) nextBtn.addEventListener("click", stopTour);
  }

  /* 8. Back to Top */
  function setupBackToTop() {
    const btn = document.getElementById("btn-back-to-top");
    if (!btn) return;
    btn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: REDUCED_MOTION ? "auto" : "smooth" });
    });
  }

  /* 9. Raker Explorer Passport removed per user request */

  /* 10. Ambient Canvas removed per user request */

  /* 12. Interactive ATV Triggers (Pass Reel Hub + Convoy ATV) + Race Animation + Persiapan ATV Box */
  function setupAtvFloatingBadge() {
    const floatBtn = document.getElementById("btn-atv-float");
    const convoyAtvBtn = document.getElementById("px-atv-rig");
    const overlay = document.getElementById("atv-race-overlay");
    const backdrop = document.getElementById("atv-race-backdrop");
    const closeBtn = document.getElementById("btn-atv-close");
    const doneBtn = document.getElementById("btn-atv-done");
    const prepList = overlay ? overlay.querySelector(".atv-prep-list") : null;
    if ((!floatBtn && !convoyAtvBtn) || !overlay) return;

    function escAtv(s) {
      return String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    async function syncPersiapanAtv() {
      if (!prepList || !window.RakerSheets || typeof window.RakerSheets.loadPersiapanAtv !== "function") return;
      try {
        const res = await window.RakerSheets.loadPersiapanAtv();
        if (res && res.mode === "live" && Array.isArray(res.items) && res.items.length) {
          prepList.innerHTML = res.items
            .map((item, idx) =>
              '<li><span class="atv-prep-num">' + escAtv(item.no || idx + 1) + '</span><span>' + escAtv(item.text) + "</span></li>"
            )
            .join("");
        }
      } catch (err) {
        console.warn("[PersiapanATV] Gagal sinkronisasi sheet:", err);
      }
    }

    syncPersiapanAtv();

    let snapTimer = null;
    let isAnimating = false;

    function clearTimers() {
      if (snapTimer) {
        clearTimeout(snapTimer);
        snapTimer = null;
      }
    }

    function openAtvRace() {
      clearTimers();
      syncPersiapanAtv();
      overlay.hidden = false;
      overlay.classList.remove("is-running", "is-snapped", "is-settled", "is-closing");

      // Force reflow so re-clicking replays the full race cleanly
      void overlay.offsetWidth;

      if (REDUCED_MOTION) {
        overlay.classList.add("is-snapped", "is-settled");
        isAnimating = false;
        return;
      }

      isAnimating = true;
      requestAnimationFrame(() => {
        overlay.classList.add("is-running");
      });

      // Rope snaps when the box reaches center (~1.65s)
      snapTimer = setTimeout(() => {
        overlay.classList.add("is-snapped");
        // Card settles cleanly & interactive buttons unlock
        setTimeout(() => {
          overlay.classList.add("is-settled");
          isAnimating = false;
        }, 420);
      }, 1650);
    }

    function closeAtvRace() {
      clearTimers();
      isAnimating = false;
      overlay.classList.add("is-closing");
      overlay.classList.remove("is-running", "is-snapped", "is-settled");
      setTimeout(() => {
        overlay.hidden = true;
        overlay.classList.remove("is-closing");
      }, 200);
    }

    if (floatBtn) floatBtn.addEventListener("click", openAtvRace);
    if (convoyAtvBtn) convoyAtvBtn.addEventListener("click", openAtvRace);
    if (closeBtn) closeBtn.addEventListener("click", closeAtvRace);
    if (doneBtn) doneBtn.addEventListener("click", closeAtvRace);
    if (backdrop) {
      backdrop.addEventListener("click", () => {
        if (!isAnimating) closeAtvRace();
      });
    }
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !overlay.hidden) closeAtvRace();
    });
  }

  /* 13. Postcard Wall / Dinding Harapan Raker 2027 (Online Google Sheets Live Sync) */
  function setupPostcardWall() {
    const form = document.getElementById("postcard-composer");
    const board = document.getElementById("postcard-board");
    const stampOpts = document.querySelectorAll(".pc-stamp-opt");
    const adminBtn = document.getElementById("btn-admin-ucapan");
    if (!form || !board) return;

    let selectedTag = "🚀 Akselerasi";
    let adminPassword = "";
    let isAdminUnlocked = false;
    let cards = [];

    function esc(s) {
      return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }

    function render() {
      if (!cards.length) {
        board.innerHTML =
          '<div class="pinned-postcard" style="grid-column:1/-1;transform:none;">' +
          '<p class="pc-msg" style="margin:0;text-align:center;color:#6e4e3a;">Belum ada kartu pos. Jadilah yang pertama menulis ucapan!</p>' +
          "</div>";
        return;
      }

      board.innerHTML = cards
        .map((c, i) => {
          const cardId = c.id || "ucp-" + i;
          return (
            '<article class="pinned-postcard" data-pc-id="' + esc(cardId) + '">' +
            (isAdminUnlocked
              ? '<button type="button" class="pc-delete-btn" data-delete-idx="' + i + '" data-delete-ucapan="' + esc(cardId) + '">✕ Hapus</button>'
              : "") +
            '<span class="pc-tag">' + esc(c.tag) + "</span>" +
            '<p class="pc-msg">“' + esc(c.msg) + '”</p>' +
            '<div class="pc-author"><strong>' + esc(c.name) + "</strong><span>" + esc(c.unit) + "</span></div>" +
            "</article>"
          );
        })
        .join("");

      if (isAdminUnlocked) {
        board.querySelectorAll("[data-delete-idx]").forEach((delBtn) => {
          delBtn.addEventListener("click", async () => {
            const idx = Number(delBtn.getAttribute("data-delete-idx"));
            const targetId = delBtn.getAttribute("data-delete-ucapan");
            if (Number.isNaN(idx) || idx < 0 || idx >= cards.length) return;

            cards.splice(idx, 1);
            render();

            if (targetId && window.RakerSheets && typeof window.RakerSheets.deleteUcapan === "function") {
              try {
                const res = await window.RakerSheets.deleteUcapan(targetId, adminPassword);
                if (!res || !res.ok) {
                  window.alert("Gagal menghapus kartu pos di server: " + ((res && res.error) || "Respons tidak valid"));
                }
                await syncFromSheet();
              } catch (err) {
                console.warn("[Ucapan] Gagal hapus di spreadsheet:", err);
                window.alert("Gagal terhubung ke Apps Script saat menghapus kartu pos.");
                await syncFromSheet();
              }
            }
          });
        });
      }
    }

    async function syncFromSheet() {
      if (!window.RakerSheets || typeof window.RakerSheets.loadUcapan !== "function") return;
      try {
        const res = await window.RakerSheets.loadUcapan();
        if (res && res.mode === "live" && Array.isArray(res.items)) {
          cards = res.items;
          render();
        }
      } catch (err) {
        console.warn("[Ucapan] Gagal sinkronisasi dari spreadsheet:", err);
      }
    }

    stampOpts.forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedTag = btn.getAttribute("data-stamp-tag") || "🚀 Akselerasi";
        stampOpts.forEach((b) => b.classList.toggle("is-active", b === btn));
      });
    });

    const ADMIN_PASSCODE = "150794";

    function openAdminPasswordModal(opts) {
      const modal = document.getElementById("admin-lock-modal");
      const form = document.getElementById("admin-lock-form");
      const kickerEl = document.getElementById("admin-lock-kicker");
      const titleEl = document.getElementById("admin-lock-title");
      const labelEl = document.getElementById("admin-lock-label");
      const inputEl = document.getElementById("input-admin-password");
      const errEl = document.getElementById("admin-lock-error");
      if (!modal || !form || !inputEl) return;

      if (kickerEl) kickerEl.textContent = (opts && opts.kicker) || "Mode Admin";
      if (titleEl) titleEl.textContent = (opts && opts.title) || "Verifikasi Sandi Admin";
      if (labelEl) labelEl.textContent = (opts && opts.label) || "Masukkan Sandi Admin";
      inputEl.value = "";
      if (errEl) errEl.hidden = true;

      modal.hidden = false;
      modal.classList.remove("is-closing");
      requestAnimationFrame(() => modal.classList.add("is-open"));
      setTimeout(() => inputEl.focus(), 60);

      form.onsubmit = (e) => {
        e.preventDefault();
        const val = String(inputEl.value || "").trim();
        if (val === ADMIN_PASSCODE) {
          modal.classList.remove("is-open");
          modal.hidden = true;
          if (errEl) errEl.hidden = true;
          if (opts && typeof opts.onSuccess === "function") {
            opts.onSuccess(val);
          }
        } else {
          if (errEl) errEl.hidden = false;
          inputEl.value = "";
          inputEl.focus();
        }
      };
    }

    if (adminBtn) {
      adminBtn.addEventListener("click", () => {
        if (isAdminUnlocked) {
          isAdminUnlocked = false;
          adminPassword = "";
          adminBtn.classList.remove("is-unlocked");
          adminBtn.title = "Mode Admin";
          render();
          return;
        }
        openAdminPasswordModal({
          kicker: "Mode Admin · Kartu Pos",
          title: "Moderasi Kartu Pos Harapan",
          label: "Masukkan Sandi Admin untuk moderasi kartu pos",
          onSuccess: (pwd) => {
            isAdminUnlocked = true;
            adminPassword = pwd;
            adminBtn.classList.add("is-unlocked");
            adminBtn.title = "Keluar Mode Admin";
            render();
          }
        });
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("pc-name").value.trim();
      const unit = document.getElementById("pc-unit").value.trim();
      const msg = document.getElementById("pc-message").value.trim();
      if (!name || !unit || !msg) return;

      const entry = {
        id: "ucp-" + Date.now(),
        waktu: new Date().toISOString(),
        name,
        unit,
        tag: selectedTag,
        msg
      };

      cards.unshift(entry);
      render();
      form.reset();

      if (window.RakerSheets && typeof window.RakerSheets.addUcapan === "function") {
        try {
          const res = await window.RakerSheets.addUcapan(entry);
          if (res && res.ok) {
            await syncFromSheet();
          }
        } catch (err) {
          console.warn("[Ucapan] Gagal simpan ke Apps Script:", err);
        }
      }
    });

    render();
    syncFromSheet();

    // Auto-sync online every 30s & when tab becomes active
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") syncFromSheet();
    });
    setInterval(() => {
      if (document.visibilityState === "visible") syncFromSheet();
    }, 30000);
  }

  /* 14. Capture Every Moment Raker 2027 (Hanging Photos + Camera + Drive Sync) */
  function setupCaptureMoments() {
    const stage = document.getElementById("moments-stage");
    const track = document.getElementById("moments-track");
    const countPill = document.getElementById("moments-count-pill");
    const pinPill = document.getElementById("moments-pin-pill");
    const pinPillText = document.getElementById("moments-pin-pill-text");
    const openCamBtn = document.getElementById("btn-open-camera");
    const prevScrollBtn = document.getElementById("moments-scroll-prev");
    const nextScrollBtn = document.getElementById("moments-scroll-next");
    const adminBtn = document.getElementById("btn-admin-moments");

    const camModal = document.getElementById("camera-capture-modal");
    const video = document.getElementById("camera-video");
    const canvas = document.getElementById("camera-canvas");
    const fallbackBox = document.getElementById("camera-fallback-box");
    const fallbackInput = document.getElementById("camera-fallback-input");
    const liveControls = document.getElementById("camera-live-controls");
    const switchBtn = document.getElementById("btn-switch-camera");
    const shutterBtn = document.getElementById("btn-shutter-snap");
    const retakeBtn = document.getElementById("btn-retake-photo");
    const saveForm = document.getElementById("camera-save-form");
    const submitBtn = document.getElementById("btn-submit-moment");

    const previewModal = document.getElementById("moment-preview-modal");
    const mpImg = document.getElementById("mp-img");
    const mpAuthor = document.getElementById("mp-author");
    const mpStarBadge = document.getElementById("mp-star-badge");
    const mpCaption = document.getElementById("mp-caption");
    const mpCounter = document.getElementById("mp-counter");
    const mpPrev = document.getElementById("mp-prev");
    const mpNext = document.getElementById("mp-next");

    if (!stage || !track) return;

    const BATCH_SIZE = 18;
    const MAX_PINNED_STARS = 5;
    const PINNED_STORAGE_KEY = "raker_moments_pinned_v1";
    const STAR_ICON_SVG =
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M12 2.2l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.09l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.2z" />' +
      "</svg>";

    let moments = [];
    let visibleLimit = BATCH_SIZE;
    let currentPreviewIdx = 0;
    let stream = null;
    let facingMode = "environment";
    let capturedDataUrl = "";
    let isAdminUnlocked = false;
    let adminPassword = "";
    let isUploading = false;
    let pinnedIds = loadLocalPinnedIds();
    let toastTimer = null;

    function loadLocalPinnedIds() {
      try {
        const raw = localStorage.getItem(PINNED_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(parsed)) return [];
        return parsed.filter((id) => typeof id === "string" && id.trim()).slice(0, MAX_PINNED_STARS);
      } catch (_) {
        return [];
      }
    }

    function saveLocalPinnedIds(ids) {
      pinnedIds = ids.slice(0, MAX_PINNED_STARS);
      try {
        localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(pinnedIds));
      } catch (_) {}
    }

    function isMomentStarred(m) {
      return Boolean(m && pinnedIds.includes(String(m.id)));
    }

    function getOrderedMoments() {
      const pinnedMap = new Map();
      const unpinned = [];
      moments.forEach((m) => {
        const id = String(m.id);
        if (pinnedIds.includes(id)) {
          pinnedMap.set(id, m);
        } else {
          unpinned.push(m);
        }
      });
      const pinned = [];
      pinnedIds.forEach((id) => {
        if (pinnedMap.has(id)) pinned.push(pinnedMap.get(id));
      });
      return pinned.concat(unpinned);
    }

    function getActivePinnedCount() {
      const validIds = new Set(moments.map((m) => String(m.id)));
      return pinnedIds.filter((id) => validIds.has(id)).length;
    }

    function showMomentsToast(message, isWarn) {
      let el = document.getElementById("moments-toast");
      if (!el) {
        el = document.createElement("div");
        el.id = "moments-toast";
        el.className = "moments-toast";
        el.setAttribute("role", "status");
        el.setAttribute("aria-live", "polite");
        document.body.appendChild(el);
      }
      el.textContent = message;
      el.classList.toggle("is-warn", Boolean(isWarn));
      el.classList.add("is-visible");
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        el.classList.remove("is-visible");
      }, 2800);
    }

    async function toggleMomentStar(id) {
      if (!isAdminUnlocked) return;
      const targetId = String(id || "");
      if (!targetId) return;

      const idx = pinnedIds.indexOf(targetId);
      let nextStarred = false;
      if (idx >= 0) {
        const nextIds = pinnedIds.filter((x) => x !== targetId);
        saveLocalPinnedIds(nextIds);
        nextStarred = false;
        showMomentsToast("Bintang dilepas dari foto.", false);
      } else {
        const activeCount = getActivePinnedCount();
        if (activeCount >= MAX_PINNED_STARS) {
          showMomentsToast("Maksimal 5 foto berbintang. Lepas bintang foto lain dulu.", true);
          return;
        }
        const validIds = new Set(moments.map((m) => String(m.id)));
        const cleaned = pinnedIds.filter((x) => validIds.has(x));
        cleaned.push(targetId);
        saveLocalPinnedIds(cleaned);
        nextStarred = true;
        showMomentsToast("Foto berhasil diberi bintang & dipin (" + cleaned.length + "/" + MAX_PINNED_STARS + ").", false);
      }

      renderMoments();

      if (nextStarred && track) {
        track.scrollTo({ left: 0, behavior: "smooth" });
      }

      if (window.RakerSheets && typeof window.RakerSheets.setMomentStar === "function") {
        try {
          const res = await window.RakerSheets.setMomentStar(targetId, nextStarred, adminPassword);
          if (res && res.ok === false && res.error) {
            console.warn("[Moments] Sync bintang ke server:", res.error);
          }
        } catch (err) {
          console.warn("[Moments] Sync bintang gagal (tersimpan lokal):", err);
        }
      }
    }

    function esc(s) {
      return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }

    function openModalEl(el) {
      if (!el) return;
      el.hidden = false;
      el.classList.remove("is-closing");
      requestAnimationFrame(() => el.classList.add("is-open"));
    }

    function closeModalEl(el) {
      if (!el || el.hidden) return;
      el.classList.remove("is-open");
      el.hidden = true;
    }

    function renderMoments() {
      const ordered = getOrderedMoments();
      const activePinCount = getActivePinnedCount();

      if (countPill) countPill.textContent = moments.length + " momen";
      if (pinPill && pinPillText) {
        const shouldShowPill = isAdminUnlocked || activePinCount > 0;
        pinPill.hidden = !shouldShowPill;
        pinPillText.textContent = activePinCount + "/" + MAX_PINNED_STARS;
      }

      if (!ordered.length) {
        track.innerHTML =
          '<div class="moment-polaroid" style="--sway-dur:5s;cursor:default;">' +
          '<div class="moment-thumb-wrap" style="display:grid;place-items:center;color:#6e4e3a;font-size:0.76rem;padding:10px;text-align:center;">Belum ada foto</div>' +
          '<div class="moment-polaroid-meta"><strong>Raker 2027</strong><span>Klik Jepret di kiri!</span></div>' +
          "</div>";
        return;
      }

      const slice = ordered.slice(0, visibleLimit);
      let html = slice
        .map((m, i) => {
          const starred = isMomentStarred(m);
          const dur = (3.8 + (i % 5) * 0.45).toFixed(2) + "s";
          const delay = ((i % 4) * -0.9).toFixed(2) + "s";
          const starDelay = ((i % 5) * -0.35).toFixed(2) + "s";
          const starBadgeHtml = !isAdminUnlocked && starred
            ? '<span class="moment-star-badge" aria-label="Foto Terpin Bintang" title="Foto Pilihan Terpin">' + STAR_ICON_SVG + "</span>"
            : "";
          const starBtnHtml = isAdminUnlocked
            ? '<button type="button" class="moment-star-btn' + (starred ? " is-starred" : "") + '" data-star-moment="' + esc(m.id) + '" aria-pressed="' + (starred ? "true" : "false") + '" title="' + (starred ? "Lepas Bintang Pin" : "Beri Bintang & Pin (maks 5)") + '" aria-label="' + (starred ? "Lepas Bintang Pin" : "Beri Bintang dan Pin") + '">' + STAR_ICON_SVG + "</button>"
            : "";
          const deleteBtnHtml = isAdminUnlocked
            ? '<button type="button" class="pc-delete-btn" data-del-moment="' + esc(m.id) + '" title="Hapus Foto">✕</button>'
            : "";
          return (
            '<article class="moment-polaroid' + (starred ? " is-starred" : "") + '" role="listitem" tabindex="0" data-moment-idx="' + i + '" style="--sway-dur:' + dur + ";--sway-delay:" + delay + ";--star-delay:" + starDelay + ';">' +
            starBadgeHtml +
            starBtnHtml +
            deleteBtnHtml +
            '<div class="moment-thumb-wrap"><img src="' + esc(m.thumbUrl || m.fullUrl) + '" alt="' + esc(m.caption) + '" loading="lazy" decoding="async" /></div>' +
            '<div class="moment-polaroid-meta"><strong>' + esc(m.nama) + "</strong><span>" + esc(m.caption) + "</span></div>" +
            "</article>"
          );
        })
        .join("");

      if (ordered.length > visibleLimit) {
        const remaining = ordered.length - visibleLimit;
        html +=
          '<button type="button" class="moment-load-more-card" id="btn-load-more-moments">' +
          "Muat " + Math.min(BATCH_SIZE, remaining) + " Foto Lagi<br><small>(" + remaining + " tersisa)</small>" +
          "</button>";
      }

      track.innerHTML = html;

      track.querySelectorAll("[data-moment-idx]").forEach((card) => {
        card.addEventListener("click", (e) => {
          if (e.target && (e.target.closest("[data-del-moment]") || e.target.closest("[data-star-moment]"))) return;
          openPreview(Number(card.getAttribute("data-moment-idx")));
        });
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openPreview(Number(card.getAttribute("data-moment-idx")));
          }
        });
      });

      const loadMoreBtn = document.getElementById("btn-load-more-moments");
      if (loadMoreBtn) {
        loadMoreBtn.addEventListener("click", () => {
          visibleLimit += BATCH_SIZE;
          renderMoments();
        });
      }

      if (isAdminUnlocked) {
        track.querySelectorAll("[data-star-moment]").forEach((starBtn) => {
          starBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const id = starBtn.getAttribute("data-star-moment");
            toggleMomentStar(id);
          });
        });

        track.querySelectorAll("[data-del-moment]").forEach((delBtn) => {
          delBtn.addEventListener("click", async (e) => {
            e.stopPropagation();
            const id = delBtn.getAttribute("data-del-moment");
            if (!id) return;
            const targetIdx = moments.findIndex((item) => String(item.id) === String(id));
            if (targetIdx >= 0) moments.splice(targetIdx, 1);
            if (pinnedIds.includes(String(id))) {
              saveLocalPinnedIds(pinnedIds.filter((x) => x !== String(id)));
            }
            renderMoments();
            if (window.RakerSheets && typeof window.RakerSheets.deleteMoment === "function") {
              try {
                const res = await window.RakerSheets.deleteMoment(id, adminPassword);
                if (!res || !res.ok) {
                  showMomentsToast("Gagal hapus di server: " + ((res && res.error) || "Respons tidak valid"), true);
                } else {
                  showMomentsToast("Foto berhasil dihapus.", false);
                }
                await syncMoments();
              } catch (err) {
                console.warn("[Moments] Gagal hapus:", err);
                showMomentsToast("Gagal terhubung ke Apps Script saat menghapus foto.", true);
                await syncMoments();
              }
            }
          });
        });
      }
    }

    function openPreview(idx) {
      const ordered = getOrderedMoments();
      if (!ordered.length || !previewModal) return;
      currentPreviewIdx = (idx + ordered.length) % ordered.length;
      const m = ordered[currentPreviewIdx];
      if (mpImg) mpImg.src = m.fullUrl || m.thumbUrl;
      if (mpAuthor) mpAuthor.textContent = m.nama || "Peserta Raker";
      if (mpStarBadge) mpStarBadge.hidden = !isMomentStarred(m);
      if (mpCaption) mpCaption.textContent = m.caption || "Momen Raker 2027";
      if (mpCounter) mpCounter.textContent = currentPreviewIdx + 1 + " / " + ordered.length;
      openModalEl(previewModal);
    }

    if (mpPrev) mpPrev.addEventListener("click", () => openPreview(currentPreviewIdx - 1));
    if (mpNext) mpNext.addEventListener("click", () => openPreview(currentPreviewIdx + 1));

    if (prevScrollBtn) {
      prevScrollBtn.addEventListener("click", () => track.scrollBy({ left: -340, behavior: "smooth" }));
    }
    if (nextScrollBtn) {
      nextScrollBtn.addEventListener("click", () => track.scrollBy({ left: 340, behavior: "smooth" }));
    }

    /* Pause sway animation when off-screen for zero CPU/GPU overhead */
    if ("IntersectionObserver" in window) {
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            stage.classList.toggle("is-paused", !entry.isIntersecting);
          });
        },
        { threshold: 0.05 }
      );
      obs.observe(stage);
    }

    /* Camera Handling */
    function stopCameraStream() {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
      if (video) video.srcObject = null;
    }

    async function startCamera() {
      stopCameraStream();
      capturedDataUrl = "";
      if (canvas) canvas.hidden = true;
      if (saveForm) saveForm.hidden = true;
      if (fallbackBox) fallbackBox.hidden = true;
      if (video) video.hidden = false;
      if (liveControls) liveControls.hidden = false;

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (video) video.hidden = true;
        if (liveControls) liveControls.hidden = true;
        if (fallbackBox) fallbackBox.hidden = false;
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facingMode, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false
        });
        if (video) {
          video.srcObject = stream;
          await video.play();
        }
      } catch (err) {
        console.warn("[Camera] Fallback ke file input:", err);
        if (video) video.hidden = true;
        if (liveControls) liveControls.hidden = true;
        if (fallbackBox) fallbackBox.hidden = false;
      }
    }

    function compressSourceToCanvas(sourceEl, srcW, srcH) {
      if (!canvas) return;
      const maxW = 1080;
      const scale = srcW > maxW ? maxW / srcW : 1;
      canvas.width = Math.round(srcW * scale);
      canvas.height = Math.round(srcH * scale);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(sourceEl, 0, 0, canvas.width, canvas.height);
      capturedDataUrl = canvas.toDataURL("image/jpeg", 0.82);

      stopCameraStream();
      if (video) video.hidden = true;
      if (liveControls) liveControls.hidden = true;
      if (fallbackBox) fallbackBox.hidden = true;
      canvas.hidden = false;
      if (saveForm) saveForm.hidden = false;
    }

    if (openCamBtn && camModal) {
      openCamBtn.addEventListener("click", () => {
        openModalEl(camModal);
        startCamera();
      });
    }

    if (switchBtn) {
      switchBtn.addEventListener("click", () => {
        facingMode = facingMode === "environment" ? "user" : "environment";
        startCamera();
      });
    }

    if (shutterBtn && video) {
      shutterBtn.addEventListener("click", () => {
        if (!video.videoWidth) return;
        compressSourceToCanvas(video, video.videoWidth, video.videoHeight);
      });
    }

    if (retakeBtn) {
      retakeBtn.addEventListener("click", () => startCamera());
    }

    if (fallbackInput) {
      fallbackInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          compressSourceToCanvas(img, img.naturalWidth, img.naturalHeight);
          URL.revokeObjectURL(url);
        };
        img.src = url;
      });
    }

    // Stop camera when modal closes
    if (camModal) {
      camModal.addEventListener("click", (e) => {
        if (e.target === camModal || e.target.closest('[data-close-modal="camera-capture-modal"]')) {
          stopCameraStream();
        }
      });
      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !camModal.hidden) stopCameraStream();
      });
    }

    if (saveForm) {
      saveForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!capturedDataUrl) return;
        const nama = (document.getElementById("mom-name").value || "").trim() || "Peserta Raker";
        const caption = (document.getElementById("mom-caption").value || "").trim() || "Momen Raker 2027";
        const id = "mom-" + Date.now();

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Mengunggah...";
        }
        isUploading = true;

        const localPreviewItem = {
          id,
          waktu: localPreviewItemTime(),
          nama,
          caption,
          thumbUrl: capturedDataUrl,
          fullUrl: capturedDataUrl
        };

        function localPreviewItemTime() {
          return new Date().toISOString();
        }

        moments.unshift(localPreviewItem);
        renderMoments();

        let uploadOk = false;
        let uploadErr = "";
        if (window.RakerSheets && typeof window.RakerSheets.addMoment === "function") {
          try {
            const res = await window.RakerSheets.addMoment({
              id,
              waktu: localPreviewItem.waktu,
              nama,
              caption,
              imageBase64: capturedDataUrl
            });
            if (res && res.ok) {
              uploadOk = true;
              localPreviewItem.thumbUrl = res.thumbUrl || capturedDataUrl;
              localPreviewItem.fullUrl = res.fullUrl || capturedDataUrl;
              renderMoments();
            } else {
              uploadErr = (res && res.error) || "Apps Script tidak merespons ok:true";
            }
          } catch (err) {
            uploadErr = err && err.message ? err.message : "Gagal terhubung ke Apps Script";
            console.warn("[Moments] Gagal unggah ke Drive/Sheets:", err);
          }
        } else {
          uploadErr = "Konektor RakerSheets belum siap";
        }

        isUploading = false;

        if (!uploadOk) {
          window.alert("Foto gagal tersimpan ke Google Drive: " + uploadErr + "\n\nPastikan Apps Script sudah di-Deploy ulang dengan izin Google Drive.");
        }

        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Gantungkan Foto ✦";
        }
        saveForm.reset();
        closeModalEl(camModal);
      });
    }

    if (adminBtn) {
      adminBtn.addEventListener("click", () => {
        if (isAdminUnlocked) {
          isAdminUnlocked = false;
          adminPassword = "";
          adminBtn.classList.remove("is-unlocked");
          renderMoments();
          return;
        }
        const modal = document.getElementById("admin-lock-modal");
        const form = document.getElementById("admin-lock-form");
        const kickerEl = document.getElementById("admin-lock-kicker");
        const titleEl = document.getElementById("admin-lock-title");
        const labelEl = document.getElementById("admin-lock-label");
        const inputEl = document.getElementById("input-admin-password");
        const errEl = document.getElementById("admin-lock-error");
        if (!modal || !form || !inputEl) return;

        if (kickerEl) kickerEl.textContent = "Mode Admin · Galeri Momen";
        if (titleEl) titleEl.textContent = "Moderasi Foto Momen";
        if (labelEl) labelEl.textContent = "Masukkan Sandi Admin untuk moderasi foto momen";
        inputEl.value = "";
        if (errEl) errEl.hidden = true;

        modal.hidden = false;
        modal.classList.remove("is-closing");
        requestAnimationFrame(() => modal.classList.add("is-open"));
        setTimeout(() => inputEl.focus(), 60);

        form.onsubmit = (e) => {
          e.preventDefault();
          const val = String(inputEl.value || "").trim();
          if (val === "150794") {
            modal.classList.remove("is-open");
            modal.hidden = true;
            if (errEl) errEl.hidden = true;
            isAdminUnlocked = true;
            adminPassword = val;
            adminBtn.classList.add("is-unlocked");
            renderMoments();
          } else {
            if (errEl) errEl.hidden = false;
            inputEl.value = "";
            inputEl.focus();
          }
        };
      });
    }

    async function syncMoments() {
      if (isUploading) return;
      if (!window.RakerSheets || typeof window.RakerSheets.loadMoments !== "function") return;
      try {
        const res = await window.RakerSheets.loadMoments();
        if (!isUploading && res && res.mode === "live" && Array.isArray(res.items)) {
          moments = res.items;
          const remoteUsesStars = moments.some((item) => item && item.hasStarField);
          if (remoteUsesStars) {
            const remotePinned = moments
              .filter((item) => item && item.starred)
              .map((item) => String(item.id))
              .slice(0, MAX_PINNED_STARS);
            saveLocalPinnedIds(remotePinned);
          }
          renderMoments();
        }
      } catch (err) {
        console.warn("[Moments] Gagal sinkronisasi:", err);
      }
    }

    renderMoments();
    syncMoments();

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") syncMoments();
    });
    setInterval(() => {
      if (document.visibilityState === "visible") syncMoments();
    }, 30000);
  }

  /* 15. Copy Field Map Stop Summary */
  function setupCopyStopInfo() {
    const btn = document.getElementById("btn-copy-stop");
    if (!btn) return;

    btn.addEventListener("click", async () => {
      const day = (document.getElementById("insp-day") || {}).textContent || "";
      const time = (document.getElementById("insp-time") || {}).textContent || "";
      const title = (document.getElementById("insp-title") || {}).textContent || "";
      const loc = (document.getElementById("insp-location") || {}).textContent || "";
      const text = "[RAKER 2027] " + day + " (" + time + ") — " + title + " @ " + loc;
      try {
        await navigator.clipboard.writeText(text);
        const orig = btn.textContent;
        btn.textContent = "Tersalin ✓";
        setTimeout(() => {
          btn.textContent = orig;
        }, 1600);
      } catch (_) { }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
