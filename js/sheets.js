/**
 * Konektor Database Google Spreadsheet untuk Rundown & Daftar Peserta.
 * Mendukung:
 * 1. JSONP langsung ke Google Sheets (Bypass browser CORS secara native tanpa server/proxy)
 * 2. Vercel Serverless Function Proxy (/api/sheets)
 * 3. Direct CSV fetch ("Publish to web" / gviz CSV)
 * 4. Google Apps Script Web App JSON
 * 5. Fallback otomatis ke RAKER_DEFAULT_DATA (93 Peserta & 13 Agenda Rundown)
 */
window.RakerSheets = (function () {
  const STORAGE_KEY = "raker2027_sheet_settings_v1";
  const DEFAULT_SHEET_URL =
    "https://docs.google.com/spreadsheets/d/1VHLK_qjf_-vnhYYwoq3Qavz6yHXZoIyNeIjdbUtZODs/edit?usp=sharing";

  function getSettings() {
    const base = window.RAKER_CONFIG || {};
    let saved = {};
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch (_) {
      saved = {};
    }

    const spreadsheetUrl = saved.spreadsheetUrl || base.spreadsheetUrl || DEFAULT_SHEET_URL;

    return {
      spreadsheetUrl: spreadsheetUrl,
      rundownSheetName: saved.rundownSheetName || base.rundownSheetName || "rundown",
      pesertaSheetName: saved.pesertaSheetName || base.pesertaSheetName || "peserta",
      ucapanSheetName: saved.ucapanSheetName || base.ucapanSheetName || "ucapan",
      momentsSheetName: saved.momentsSheetName || base.momentsSheetName || "moments",
      tiketSheetName: saved.tiketSheetName || base.tiketSheetName || "tiket",
      persiapanAtvSheetName: saved.persiapanAtvSheetName || base.persiapanAtvSheetName || "persiapan_atv",
      dresscodeSheetName: saved.dresscodeSheetName || base.dresscodeSheetName || "dresscode",
      heroSheetName: saved.heroSheetName || base.heroSheetName || "hero",
      rundownCsvUrl: saved.rundownCsvUrl || base.rundownCsvUrl || "",
      pesertaCsvUrl: saved.pesertaCsvUrl || base.pesertaCsvUrl || "",
      appsScriptUrl: saved.appsScriptUrl || base.appsScriptUrl || ""
    };
  }

  function saveSettings(next) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function clearSavedSettings() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {
      // Ignore
    }
  }

  function isConfigured(settings) {
    return Boolean(
      settings.appsScriptUrl ||
      settings.rundownCsvUrl ||
      settings.pesertaCsvUrl ||
      window.RakerCsv.extractSpreadsheetId(settings.spreadsheetUrl)
    );
  }

  function pick(obj, keys, fallback = "") {
    if (!obj) return fallback;
    for (let i = 0; i < keys.length; i += 1) {
      const val = obj[keys[i]];
      if (val !== undefined && val !== null && String(val).trim() !== "") {
        return String(val).trim();
      }
    }
    return fallback;
  }

  function formatSheetDate(val) {
    if (!val) return "";
    val = String(val).trim();
    if (val.startsWith("Date(") && val.endsWith(")")) {
      const parts = val.slice(5, -1).split(",").map(Number);
      if (parts.length >= 3) {
        const d = new Date(parts[0], parts[1], parts[2]);
        return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
      }
    }
    if (/GMT|UTC|\d{4}-\d{2}-\d{2}T/i.test(val)) {
      const parsed = Date.parse(val);
      if (!Number.isNaN(parsed)) {
        return new Date(parsed).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
      }
    }
    return val;
  }

  function resolveOfficialDressCode(hari, rawValue) {
    const clean = String(rawValue || "").trim();
    if (clean && clean !== "-") return clean;
    const m = String(hari || "").match(/(\d+)/);
    const dayNum = m ? Number(m[1]) : 0;
    const list = (window.RAKER_CONFIG && window.RAKER_CONFIG.event && window.RAKER_CONFIG.event.dressCodes) || [];
    const match = list.find((d) => Number(d.day) === dayNum);
    return (match && match.attire) || "-";
  }

  function normalizeRundownRow(raw, idx) {
    const hariRaw = pick(raw, ["hari", "day", "hari_ke"], "Day 1");
    const hari = /^[123]$/.test(hariRaw) ? "Day " + hariRaw : hariRaw;
    const faseRaw = pick(raw, ["fase", "phase", "kategori", "tahap"], "raker").toLowerCase();

    return {
      id: pick(raw, ["id", "no", "urutan"], String(idx + 1)),
      hari,
      tanggal: formatSheetDate(pick(raw, ["tanggal", "date", "tgl"], "")),
      waktu: pick(raw, ["waktu", "jam", "time", "pukul"], "-"),
      fase: normalizePhase(faseRaw),
      location_id: pick(raw, ["location_id", "lokasi_id", "venue_id"], ""),
      location_status: pick(raw, ["location_status", "status_lokasi"], ""),
      judul: pick(raw, ["judul", "agenda", "kegiatan", "acara", "title", "aktivitas"], "Agenda " + (idx + 1)),
      lokasi: pick(raw, ["lokasi", "tempat", "ruangan", "location", "venue"], "De Djokja Hotel"),
      pic: pick(raw, ["pic", "pembicara", "koordinator", "speaker", "penanggung_jawab"], "-"),
      dress_code: resolveOfficialDressCode(hari, pick(raw, ["dress_code", "dresscode", "busana", "pakaian", "seragam"], "-")),
      keterangan: pick(raw, ["keterangan", "deskripsi", "catatan", "notes", "detail"], "-"),
      status: pick(raw, ["status", "state"], "Terjadwal"),
      koordinat_x: parseFloat(pick(raw, ["koordinat_x", "x"], "")) || null,
      koordinat_y: parseFloat(pick(raw, ["koordinat_y", "y"], "")) || null
    };
  }

  function normalizePhase(raw) {
    const clean = String(raw || "").trim().toLowerCase();
    if (!clean) return "raker";
    if (clean.includes("registrasi") || clean.includes("daftar")) return "registrasi";
    if (clean.includes("wisata") || clean.includes("tour") || clean.includes("oleh")) return "wisata";
    if (clean.includes("berangkat") || clean.includes("kumpul") || clean.includes("perjalanan")) return "berangkat";
    if (clean.includes("pulang") || clean.includes("kembali")) return "pulang";
    if (clean.includes("hotel") || clean.includes("check") || clean.includes("kamar")) return "hotel";
    if (clean.includes("budaya") || clean.includes("gala") || clean.includes("hiburan")) return "budaya";
    if (clean.includes("ishoma") || clean.includes("makan") || clean.includes("break") || clean.includes("lunch") || clean.includes("dinner") || clean.includes("breakfast")) return "ishoma";
    if (clean.includes("raker")) return "raker";
    return clean;
  }

  function normalizePesertaRow(raw, idx) {
    const nama = pick(raw, ["nama", "nama_peserta", "name", "full_name"]);
    if (!nama) return null;

    const kantor = pick(raw, ["kantor", "office", "cabang", "kelompok_transport", "transport", "bus"], "-");
    const departemen = pick(raw, ["departemen", "divisi", "unit", "unit_kerja", "department"], "-");
    const jabatan = pick(raw, ["job_position", "jabatan", "posisi", "role", "title"], "-");
    const nip = pick(raw, ["nip", "nik", "employee_id", "no_kamar", "kamar"], "-");
    const gender = pick(raw, ["gender", "jenis_kelamin", "kelamin"], "-");
    const peran = pick(raw, ["peran", "status", "kehadiran", "konfirmasi"], "Peserta");

    return {
      no: pick(raw, ["no", "id", "nomor", "urutan"], String(idx + 1)),
      nama: nama,
      nip: nip,
      kantor: kantor,
      jabatan: jabatan,
      divisi: departemen,
      gender: gender,
      peran: peran,
      kelompok_transport: pick(raw, ["kelompok_transport", "transport", "bus", "kelompok", "armada"], kantor),
      no_kamar: pick(raw, ["no_kamar", "kamar", "room", "room_no"], nip),
      kontak: pick(raw, ["kontak", "hp", "no_hp", "wa", "whatsapp", "telepon", "phone"], "-"),
      ukuran_seragam: pick(raw, ["ukuran_seragam", "ukuran", "size", "baju"], "-"),
      status: peran,
      catatan: pick(raw, ["catatan", "keterangan", "notes", "alergi"], "-")
    };
  }

  /**
   * JSONP Fetch ke Google Sheets.
   * Sangat andal di lingkungan browser karena tag <script> tidak terkena batasan CORS.
   */
  function fetchGvizJsonp(sheetId, tabName, timeoutMs = 8000) {
    return new Promise((resolve, reject) => {
      if (typeof document === "undefined") {
        return reject(new Error("Lingkungan non-browser tidak mendukung JSONP."));
      }

      const callbackName = "rakerGvizCb_" + Math.random().toString(36).slice(2, 10);
      const script = document.createElement("script");
      let finished = false;

      const timer = setTimeout(() => {
        cleanup();
        reject(new Error("Timeout memuat tab '" + tabName + "' dari Google Sheets via JSONP."));
      }, timeoutMs);

      function cleanup() {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        try {
          delete window[callbackName];
        } catch (_) {
          window[callbackName] = undefined;
        }
        if (script.parentNode) {
          script.parentNode.removeChild(script);
        }
      }

      window[callbackName] = function (data) {
        cleanup();
        try {
          if (!data || !data.table) {
            return reject(new Error("Format tabel Google Sheets tidak valid."));
          }
          const rawRows = data.table.rows || [];
          const hasLabels = data.table.cols.some((c) => c && c.label && String(c.label).trim() !== "");
          let cols = [];
          let startIdx = 0;

          if (hasLabels) {
            cols = data.table.cols.map((c) =>
              window.RakerCsv.normalizeKey((c && (c.label || c.id)) || "")
            );
          } else if (rawRows.length > 0 && rawRows[0] && Array.isArray(rawRows[0].c)) {
            cols = rawRows[0].c.map((cell, idx) => {
              const txt = cell && cell.v !== null && cell.v !== undefined ? String(cell.v).trim() : "";
              return window.RakerCsv.normalizeKey(txt || (data.table.cols[idx] && data.table.cols[idx].id) || "");
            });
            startIdx = 1;
          } else {
            cols = data.table.cols.map((c) =>
              window.RakerCsv.normalizeKey((c && c.id) || "")
            );
          }

          const rows = [];
          for (let ri = startIdx; ri < rawRows.length; ri += 1) {
            const r = rawRows[ri];
            if (!r || !Array.isArray(r.c)) continue;
            const obj = {};
            let hasValue = false;
            r.c.forEach((cell, idx) => {
              const key = cols[idx];
              if (!key) return;
              let val = "";
              if (cell && cell.v !== null && cell.v !== undefined) {
                val = String(cell.v).trim();
                hasValue = true;
              }
              obj[key] = val;
            });
            if (hasValue) rows.push(obj);
          }
          resolve(rows);
        } catch (err) {
          reject(err);
        }
      };

      script.onerror = function () {
        cleanup();
        reject(new Error("Gagal mengeksekusi script Google Sheets JSONP."));
      };

      script.src =
        "https://docs.google.com/spreadsheets/d/" +
        encodeURIComponent(sheetId) +
        "/gviz/tq?tqx=responseHandler:" +
        callbackName +
        "&sheet=" +
        encodeURIComponent(tabName) +
        "&headers=1" +
        "&_ts=" +
        Date.now();

      document.head.appendChild(script);
    });
  }

  async function fetchCsvRows(url) {
    const separator = url.includes("?") ? "&" : "?";
    const bustUrl = url + separator + "_ts=" + Date.now();
    const res = await fetch(bustUrl);
    if (!res.ok) {
      throw new Error("HTTP " + res.status + " saat mengambil data CSV.");
    }
    const text = await res.text();
    if (text.trim().startsWith("<!DOCTYPE") || text.trim().startsWith("<html")) {
      throw new Error("Google Sheet belum dibagikan publik ('Anyone with the link -> Viewer').");
    }
    return window.RakerCsv.parse(text);
  }

  /**
   * Mengambil data satu tab dengan waterfall fallback multi-layer:
   * 1. URL CSV khusus (jika ada)
   * 2. JSONP langsung Google Sheets (No CORS issue di browser)
   * 3. Vercel Serverless Function Proxy (/api/sheets)
   * 4. Direct gviz CSV fetch
   */
  async function loadSheetTab(sheetId, tabName, directCsvUrl) {
    if (directCsvUrl) {
      try {
        const rows = await fetchCsvRows(directCsvUrl);
        if (rows && rows.length > 0) return rows;
      } catch (err) {
        console.warn("[RakerSheets] Direct CSV gagal, mencoba fallback:", err);
      }
    }

    if (sheetId && typeof document !== "undefined") {
      try {
        const rows = await fetchGvizJsonp(sheetId, tabName);
        if (rows && rows.length > 0) return rows;
      } catch (err) {
        console.warn("[RakerSheets] JSONP gagal untuk tab '" + tabName + "', mencoba proxy:", err);
      }
    }

    if (sheetId && typeof window !== "undefined" && window.location && window.location.origin) {
      try {
        const proxyUrl = window.location.origin + "/api/sheets?sheetId=" + encodeURIComponent(sheetId) + "&sheet=" + encodeURIComponent(tabName);
        const rows = await fetchCsvRows(proxyUrl);
        if (rows && rows.length > 0) return rows;
      } catch (err) {
        console.warn("[RakerSheets] Proxy /api/sheets gagal, mencoba direct CSV:", err);
      }
    }

    if (sheetId) {
      const fallbackUrl = window.RakerCsv.buildGvizCsvUrl(sheetId, tabName);
      return await fetchCsvRows(fallbackUrl);
    }

    return null;
  }

  async function loadAllData() {
    const settings = getSettings();

    // Mode Apps Script JSON
    if (settings.appsScriptUrl) {
      try {
        const res = await fetch(settings.appsScriptUrl, { cache: "no-store" });
        if (res.ok) {
          const json = await res.json();
          const rundownRaw = Array.isArray(json.rundown) ? json.rundown : [];
          const pesertaRaw = Array.isArray(json.peserta) ? json.peserta : [];
          return {
            mode: "live",
            sourceLabel: "Google Sheets (Apps Script)",
            rundown: rundownRaw.map(normalizeRundownRow),
            peserta: pesertaRaw.map(normalizePesertaRow).filter(Boolean),
            syncedAt: new Date()
          };
        }
      } catch (e) {
        console.warn("[RakerSheets] Apps Script gagal:", e);
      }
    }

    const sheetId = window.RakerCsv.extractSpreadsheetId(settings.spreadsheetUrl);

    if (!sheetId && !settings.rundownCsvUrl && !settings.pesertaCsvUrl) {
      return {
        mode: "demo",
        sourceLabel: "Default Template (Demo)",
        rundown: window.RAKER_DEFAULT_DATA.rundown.slice(),
        peserta: window.RAKER_DEFAULT_DATA.peserta.slice(),
        syncedAt: new Date()
      };
    }

    const [rundownSet, pesertaSet] = await Promise.allSettled([
      loadSheetTab(sheetId, settings.rundownSheetName, settings.rundownCsvUrl),
      loadSheetTab(sheetId, settings.pesertaSheetName, settings.pesertaCsvUrl)
    ]);

    const rundownResult = rundownSet.status === "fulfilled" ? rundownSet.value : null;
    const pesertaResult = pesertaSet.status === "fulfilled" ? pesertaSet.value : null;

    const finalRundown = rundownResult && rundownResult.length
      ? rundownResult.map(normalizeRundownRow)
      : window.RAKER_DEFAULT_DATA.rundown.slice();

    const finalPeserta = pesertaResult && pesertaResult.length
      ? pesertaResult.map(normalizePesertaRow).filter(Boolean)
      : window.RAKER_DEFAULT_DATA.peserta.slice();

    const isLive = Boolean(
      (rundownResult && rundownResult.length > 0) ||
      (pesertaResult && pesertaResult.length > 0)
    );

    return {
      mode: isLive ? "live" : "demo",
      sourceLabel: isLive ? "Google Sheets Live" : "Default Template (Demo)",
      activeSettings: settings,
      rundown: finalRundown,
      peserta: finalPeserta,
      syncedAt: new Date()
    };
  }

  function normalizeUcapanRow(raw, idx) {
    const msg = pick(raw, ["pesan", "ucapan", "message", "msg", "harapan"], "");
    const nama = pick(raw, ["nama", "name", "pengirim"], "");
    if (!msg && !nama) return null;
    return {
      id: pick(raw, ["id"], "ucp-" + (idx + 1)),
      waktu: pick(raw, ["waktu", "timestamp", "tanggal"], ""),
      name: nama || "Peserta Raker",
      unit: pick(raw, ["unit", "cabang", "divisi", "departemen"], "PT SIBA SURYA"),
      tag: pick(raw, ["tag", "stempel", "kategori"], "🚀 Akselerasi"),
      msg: msg
    };
  }

  async function loadUcapan() {
    const settings = getSettings();
    if (settings.appsScriptUrl) {
      try {
        const res = await fetch(settings.appsScriptUrl, { cache: "no-store" });
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json.ucapan)) {
            return {
              mode: "live",
              items: json.ucapan.map(normalizeUcapanRow).filter(Boolean).reverse()
            };
          }
        }
      } catch (e) {
        console.warn("[RakerSheets] loadUcapan Apps Script gagal:", e);
      }
    }

    const sheetId = window.RakerCsv.extractSpreadsheetId(settings.spreadsheetUrl);
    if (sheetId) {
      try {
        const rows = await loadSheetTab(sheetId, settings.ucapanSheetName || "ucapan", "");
        if (rows && rows.length) {
          return {
            mode: "live",
            items: rows.map(normalizeUcapanRow).filter(Boolean).reverse()
          };
        }
      } catch (e) {
        console.warn("[RakerSheets] loadUcapan tab gagal:", e);
      }
    }
    return { mode: "local", items: null };
  }

  async function addUcapan(entry) {
    const settings = getSettings();
    if (!settings.appsScriptUrl) {
      return { ok: false, reason: "no_apps_script" };
    }
    const res = await fetch(settings.appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "add_ucapan",
        id: entry.id,
        waktu: entry.waktu || new Date().toISOString(),
        nama: entry.name,
        unit: entry.unit,
        tag: entry.tag,
        pesan: entry.msg
      })
    });
    return res.json();
  }

  async function deleteUcapan(id, password) {
    const settings = getSettings();
    if (!settings.appsScriptUrl) {
      return { ok: false, reason: "no_apps_script" };
    }
    const res = await fetch(settings.appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "delete_ucapan",
        id: id,
        password: password
      })
    });
    return res.json();
  }

  function normalizeMomentRow(raw, idx) {
    const thumb = pick(raw, ["thumb_url", "thumbnail", "full_url", "url", "image"], "");
    const full = pick(raw, ["full_url", "url", "thumb_url", "image"], thumb);
    if (!thumb && !full) return null;
    const rawStar = pick(raw, ["starred", "pinned", "bintang", "pin"], "");
    const hasStarField =
      raw &&
      (Object.prototype.hasOwnProperty.call(raw, "starred") ||
        Object.prototype.hasOwnProperty.call(raw, "pinned") ||
        Object.prototype.hasOwnProperty.call(raw, "bintang") ||
        Object.prototype.hasOwnProperty.call(raw, "pin"));
    const starred = /^(true|1|yes|ya|★|pinned|starred)$/i.test(String(rawStar).trim());
    return {
      id: pick(raw, ["id"], "mom-" + (idx + 1)),
      waktu: pick(raw, ["waktu", "timestamp", "tanggal"], ""),
      nama: pick(raw, ["nama", "name", "pengirim"], "Peserta Raker"),
      caption: pick(raw, ["caption", "judul", "keterangan"], "Momen Raker 2027"),
      fileId: pick(raw, ["file_id"], ""),
      thumbUrl: thumb,
      fullUrl: full,
      starred: starred,
      hasStarField: Boolean(hasStarField)
    };
  }

  async function loadMoments() {
    const settings = getSettings();
    if (settings.appsScriptUrl) {
      try {
        const res = await fetch(settings.appsScriptUrl, { cache: "no-store" });
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json.moments)) {
            return {
              mode: "live",
              items: json.moments.map(normalizeMomentRow).filter(Boolean).reverse()
            };
          }
        }
      } catch (e) {
        console.warn("[RakerSheets] loadMoments Apps Script gagal:", e);
      }
    }

    const sheetId = window.RakerCsv.extractSpreadsheetId(settings.spreadsheetUrl);
    if (sheetId) {
      try {
        const rows = await loadSheetTab(sheetId, settings.momentsSheetName || "moments", "");
        if (rows && rows.length) {
          return {
            mode: "live",
            items: rows.map(normalizeMomentRow).filter(Boolean).reverse()
          };
        }
      } catch (e) {
        console.warn("[RakerSheets] loadMoments tab gagal:", e);
      }
    }
    return { mode: "local", items: null };
  }

  async function addMoment(entry) {
    const settings = getSettings();
    if (!settings.appsScriptUrl) {
      return { ok: false, reason: "no_apps_script" };
    }
    const res = await fetch(settings.appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "add_moment",
        id: entry.id,
        waktu: entry.waktu || new Date().toISOString(),
        nama: entry.nama,
        caption: entry.caption,
        imageBase64: entry.imageBase64
      })
    });
    return res.json();
  }

  async function deleteMoment(id, password) {
    const settings = getSettings();
    if (!settings.appsScriptUrl) {
      return { ok: false, reason: "no_apps_script" };
    }
    const res = await fetch(settings.appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "delete_moment",
        id: id,
        password: password
      })
    });
    return res.json();
  }

  async function setMomentStar(id, starred, password) {
    const settings = getSettings();
    if (!settings.appsScriptUrl) {
      return { ok: false, reason: "no_apps_script" };
    }
    const res = await fetch(settings.appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "star_moment",
        id: id,
        starred: Boolean(starred),
        password: password
      })
    });
    return res.json();
  }

  function normalizeTiketRow(raw, idx) {
    const judul = pick(raw, ["judul", "title", "nama", "lokasi", "kegiatan"], "").trim();
    const label = pick(raw, ["label", "subjudul", "subtitle", "tanggal", "keterangan", "waktu"], "").trim();
    if (!judul && !label) return null;
    const rawHari = pick(raw, ["hari", "day", "target_hari", "target"], "Day 1").trim();
    let hari = rawHari;
    if (/^[123]$/.test(rawHari)) hari = "Day " + rawHari;
    const rawWarna = pick(raw, ["warna", "tipe", "type", "color", "dot"], "").toLowerCase().trim();
    const allowedColors = ["origin", "venue", "raker", "speaker", "wisata", "return"];
    const fallbackCycle = ["origin", "venue", "raker", "speaker", "wisata", "return"];
    let dotClass = fallbackCycle[idx % fallbackCycle.length];
    if (allowedColors.includes(rawWarna)) {
      dotClass = rawWarna;
    } else if (rawWarna.includes("kumpul") || rawWarna.includes("berangkat")) {
      dotClass = "origin";
    } else if (rawWarna.includes("venue") || rawWarna.includes("hotel")) {
      dotClass = "venue";
    } else if (rawWarna.includes("raker")) {
      dotClass = "raker";
    } else if (rawWarna.includes("pembicara") || rawWarna.includes("speaker")) {
      dotClass = "speaker";
    } else if (rawWarna.includes("wisata")) {
      dotClass = "wisata";
    } else if (rawWarna.includes("pulang") || rawWarna.includes("return")) {
      dotClass = "return";
    }
    return {
      id: pick(raw, ["id", "no", "urutan"], String(idx + 1)),
      label: label,
      judul: judul || label,
      hari: hari,
      dotClass: dotClass
    };
  }

  async function loadTiketRoute() {
    const settings = getSettings();
    if (settings.appsScriptUrl) {
      try {
        const res = await fetch(settings.appsScriptUrl, { method: "GET", cache: "no-store" });
        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.tiket) && json.tiket.length) {
            return {
              mode: "live",
              items: json.tiket.map(normalizeTiketRow).filter(Boolean)
            };
          }
        }
      } catch (err) {
        console.warn("[Sheets] Apps Script tiket fallback ke CSV:", err);
      }
    }
    const sheetId = window.RakerCsv.extractSpreadsheetId(settings.spreadsheetUrl);
    if (sheetId) {
      try {
        const rows = await loadSheetTab(sheetId, settings.tiketSheetName || "tiket", "");
        if (Array.isArray(rows) && rows.length) {
          const items = rows.map(normalizeTiketRow).filter(Boolean);
          if (items.length) {
            return { mode: "live", items: items };
          }
        }
      } catch (err) {
        console.warn("[Sheets] Tab '" + settings.tiketSheetName + "' belum tersedia atau kosong:", err);
      }
    }
    return { mode: "default", items: null };
  }

  function normalizePersiapanAtvRow(raw, idx) {
    let noRaw = pick(raw, ["no", "urutan", "id"], "").trim();
    let text = pick(raw, ["item", "nama", "judul", "persiapan", "keterangan", "teks", "perlengkapan"], "").trim();

    // Handle single-column paste format like "no,item" -> "1,Jas hujan instant"
    if (!text && raw && typeof raw === "object") {
      const firstVal = String(Object.values(raw).find((v) => String(v || "").trim()) || "").trim();
      const commaMatch = firstVal.match(/^(\d+)\s*[,;|\t]\s*(.+)$/);
      if (commaMatch) {
        noRaw = commaMatch[1].trim();
        text = commaMatch[2].trim();
      } else if (firstVal && !/^no\s*[,;|]?\s*item$/i.test(firstVal)) {
        text = firstVal;
      }
    }

    if (!text) return null;
    return {
      no: noRaw || String(idx + 1),
      text: text
    };
  }

  async function loadPersiapanAtv() {
    const settings = getSettings();
    if (settings.appsScriptUrl) {
      try {
        const res = await fetch(settings.appsScriptUrl, { method: "GET", cache: "no-store" });
        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.persiapan_atv) && json.persiapan_atv.length) {
            const items = json.persiapan_atv.map(normalizePersiapanAtvRow).filter(Boolean);
            if (items.length) {
              return { mode: "live", items: items };
            }
          }
        }
      } catch (err) {
        console.warn("[Sheets] Apps Script persiapan_atv fallback ke CSV:", err);
      }
    }
    const sheetId = window.RakerCsv.extractSpreadsheetId(settings.spreadsheetUrl);
    if (sheetId) {
      try {
        const rows = await loadSheetTab(sheetId, settings.persiapanAtvSheetName || "persiapan_atv", "");
        if (Array.isArray(rows) && rows.length) {
          const items = rows.map(normalizePersiapanAtvRow).filter(Boolean);
          if (items.length) {
            return { mode: "live", items: items };
          }
        }
      } catch (err) {
        console.warn("[Sheets] Tab '" + settings.persiapanAtvSheetName + "' belum tersedia atau kosong:", err);
      }
    }
    return { mode: "default", items: null };
  }

  function normalizeDresscodeRow(raw, idx) {
    const dayRaw = pick(raw, ["day", "hari_ke", "no", "urutan"], String(idx + 1)).trim();
    const dayMatch = dayRaw.match(/[123]/);
    const day = dayMatch ? Number(dayMatch[0]) : idx + 1;
    const hari = pick(raw, ["hari", "label_hari"], "Day " + day).trim();
    const tanggal = formatSheetDate(pick(raw, ["tanggal", "date", "tgl"], "").trim());
    const badge = pick(raw, ["badge", "label_foto", "label_gambar", "tag"], "").trim();
    const judul = pick(raw, ["judul", "attire", "busana", "dresscode", "dress_code", "pakaian"], "").trim();
    const keterangan = pick(raw, ["keterangan", "notes", "deskripsi", "detail", "catatan"], "").trim();
    const tombol = pick(raw, ["tombol", "button", "cta", "rute"], "").trim();
    if (!judul && !keterangan && !tanggal && !badge) return null;
    return {
      day,
      hari,
      tanggal,
      badge,
      judul,
      keterangan,
      tombol
    };
  }

  async function loadDresscode() {
    const settings = getSettings();
    if (settings.appsScriptUrl) {
      try {
        const res = await fetch(settings.appsScriptUrl, { method: "GET", cache: "no-store" });
        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.dresscode) && json.dresscode.length) {
            const items = json.dresscode.map(normalizeDresscodeRow).filter(Boolean);
            if (items.length) {
              return { mode: "live", items: items };
            }
          }
        }
      } catch (err) {
        console.warn("[Sheets] Apps Script dresscode fallback ke CSV:", err);
      }
    }
    const sheetId = window.RakerCsv.extractSpreadsheetId(settings.spreadsheetUrl);
    if (sheetId) {
      try {
        const rows = await loadSheetTab(sheetId, settings.dresscodeSheetName || "dresscode", "");
        if (Array.isArray(rows) && rows.length) {
          // Guard: gviz returns the FIRST tab ("tiket") if "dresscode" tab doesn't exist yet
          const firstRow = rows[0] || {};
          const hasDresscodeCols =
            Object.prototype.hasOwnProperty.call(firstRow, "day") ||
            Object.prototype.hasOwnProperty.call(firstRow, "tanggal") ||
            Object.prototype.hasOwnProperty.call(firstRow, "keterangan") ||
            Object.prototype.hasOwnProperty.call(firstRow, "badge") ||
            Object.prototype.hasOwnProperty.call(firstRow, "attire") ||
            Object.prototype.hasOwnProperty.call(firstRow, "dress_code");
          if (hasDresscodeCols) {
            const items = rows.map(normalizeDresscodeRow).filter(Boolean);
            if (items.length) {
              return { mode: "live", items: items };
            }
          }
        }
      } catch (err) {
        console.warn("[Sheets] Tab '" + settings.dresscodeSheetName + "' belum tersedia atau kosong:", err);
      }
    }
    return { mode: "default", items: null };
  }

  function parseHeroRows(rows) {
    if (!Array.isArray(rows) || !rows.length) return null;
    const first = rows[0] || {};
    const out = {};

    // Guard against gviz returning the first tab ("tiket") when "hero" tab doesn't exist yet
    const isTiketTab =
      Object.prototype.hasOwnProperty.call(first, "label") &&
      Object.prototype.hasOwnProperty.call(first, "warna");
    if (isTiketTab) return null;

    // Mode 1: Horizontal single-row table (badge | judul | tema | deskripsi)
    if (
      Object.prototype.hasOwnProperty.call(first, "badge") ||
      Object.prototype.hasOwnProperty.call(first, "judul") ||
      Object.prototype.hasOwnProperty.call(first, "tema") ||
      Object.prototype.hasOwnProperty.call(first, "deskripsi")
    ) {
      out.badge = pick(first, ["badge", "eyebrow", "label_atas"], "").trim();
      out.judul = pick(first, ["judul", "title", "heading"], "").trim();
      out.tema = pick(first, ["tema", "subjudul", "subtitle", "tagline"], "").trim();
      out.deskripsi = pick(first, ["deskripsi", "description", "lead", "isi"], "").trim();
    } else {
      // Mode 2: Vertical key-value table (bagian | teks)
      // Fallback to first 2 column values when gviz leaves cols[].label empty
      rows.forEach((row) => {
        const vals = row && typeof row === "object" ? Object.values(row) : [];
        const key = (pick(row, ["bagian", "key", "field", "nama", "item"], "") || String(vals[0] || ""))
          .trim()
          .toLowerCase();
        const val = (pick(row, ["teks", "isi", "value", "konten", "text"], "") || String(vals[1] || "")).trim();
        if (!key || !val || key === "bagian") return;
        if (key.includes("badge") || key.includes("eyebrow") || key.includes("header")) out.badge = val;
        else if (key.includes("judul") || key.includes("title")) out.judul = val;
        else if (key.includes("tema") || key.includes("subjudul") || key.includes("subtitle") || key.includes("tagline")) out.tema = val;
        else if (key.includes("deskrip") || key.includes("lead") || key.includes("paragraf") || key.includes("isi")) out.deskripsi = val;
      });
    }

    if (!out.badge && !out.judul && !out.tema && !out.deskripsi) return null;
    return out;
  }

  async function loadHeroContent() {
    const settings = getSettings();
    if (settings.appsScriptUrl) {
      try {
        const res = await fetch(settings.appsScriptUrl, { method: "GET", cache: "no-store" });
        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.hero) && json.hero.length) {
            const parsed = parseHeroRows(json.hero);
            if (parsed) return { mode: "live", data: parsed };
          }
        }
      } catch (err) {
        console.warn("[Sheets] Apps Script hero fallback ke CSV:", err);
      }
    }
    const sheetId = window.RakerCsv.extractSpreadsheetId(settings.spreadsheetUrl);
    if (sheetId) {
      try {
        const rows = await loadSheetTab(sheetId, settings.heroSheetName || "hero", "");
        if (Array.isArray(rows) && rows.length) {
          const parsed = parseHeroRows(rows);
          if (parsed) return { mode: "live", data: parsed };
        }
      } catch (err) {
        console.warn("[Sheets] Tab '" + settings.heroSheetName + "' belum tersedia atau kosong:", err);
      }
    }
    return { mode: "default", data: null };
  }

  return {
    getSettings,
    saveSettings,
    clearSavedSettings,
    isConfigured,
    loadAllData,
    loadUcapan,
    addUcapan,
    deleteUcapan,
    loadMoments,
    addMoment,
    deleteMoment,
    setMomentStar,
    loadTiketRoute,
    loadPersiapanAtv,
    loadDresscode,
    loadHeroContent
  };
})();
