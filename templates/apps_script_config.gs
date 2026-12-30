/**
 * Google Apps Script (Opsional — Gratis 100% Tanpa Database Eksternal)
 * ------------------------------------------------------------------
 * Deploy sebagai Web App:
 * - Execute as: Me
 * - Who has access: Anyone
 * Lalu tempel URL Web App ke config.js -> appsScriptUrl
 */
const DEFAULT_SHEET_URL =
  "https://docs.google.com/spreadsheets/d/1VHLK_qjf_-vnhYYwoq3Qavz6yHXZoIyNeIjdbUtZODs/edit?usp=sharing";
const ADMIN_PASSWORD = "150794";
const MOMENTS_FOLDER_NAME = "RAKER_2027_MOMENTS";

function doGet() {
  const props = PropertiesService.getScriptProperties();
  const sheetUrl = props.getProperty("SPREADSHEET_URL") || DEFAULT_SHEET_URL;
  const rundownTab = props.getProperty("RUNDOWN_TAB") || "rundown";
  const pesertaTab = props.getProperty("PESERTA_TAB") || "peserta";
  const ucapanTab = props.getProperty("UCAPAN_TAB") || "ucapan";
  const momentsTab = props.getProperty("MOMENTS_TAB") || "moments";
  const persiapanAtvTab = props.getProperty("PERSIAPAN_ATV_TAB") || "persiapan_atv";
  const dresscodeTab = props.getProperty("DRESSCODE_TAB") || "dresscode";
  const heroTab = props.getProperty("HERO_TAB") || "hero";

  const ss = SpreadsheetApp.openByUrl(sheetUrl);
  return ContentService.createTextOutput(
    JSON.stringify({
      ok: true,
      spreadsheetUrl: sheetUrl,
      rundown: sheetToObjects(ss.getSheetByName(rundownTab)),
      peserta: sheetToObjects(ss.getSheetByName(pesertaTab)),
      ucapan: sheetToObjects(ss.getSheetByName(ucapanTab)),
      moments: sheetToObjects(ss.getSheetByName(momentsTab)),
      persiapan_atv: sheetToObjects(ss.getSheetByName(persiapanAtvTab)),
      dresscode: sheetToObjects(ss.getSheetByName(dresscodeTab)),
      hero: sheetToObjects(ss.getSheetByName(heroTab))
    })
  ).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  const props = PropertiesService.getScriptProperties();
  const sheetUrl = props.getProperty("SPREADSHEET_URL") || DEFAULT_SHEET_URL;
  const ucapanTab = props.getProperty("UCAPAN_TAB") || "ucapan";
  const momentsTab = props.getProperty("MOMENTS_TAB") || "moments";

  // 1. Tambah Kartu Pos Harapan (Publik — tanpa password)
  if (body.action === "add_ucapan") {
    const ss = SpreadsheetApp.openByUrl(sheetUrl);
    let sheet = ss.getSheetByName(ucapanTab);
    if (!sheet) {
      sheet = ss.insertSheet(ucapanTab);
      sheet.appendRow(["id", "waktu", "nama", "unit", "tag", "pesan"]);
    }
    const id = String(body.id || "ucp-" + Date.now());
    const waktu = String(body.waktu || new Date().toISOString());
    const nama = String(body.nama || "").trim().slice(0, 60);
    const unit = String(body.unit || "").trim().slice(0, 60);
    const tag = String(body.tag || "🚀 Akselerasi").trim().slice(0, 40);
    const pesan = String(body.pesan || "").trim().slice(0, 240);

    if (!nama || !pesan) {
      return jsonOut({ ok: false, error: "Nama dan pesan wajib diisi" });
    }
    sheet.appendRow([id, waktu, nama, unit, tag, pesan]);
    return jsonOut({ ok: true, id: id });
  }

  // 2. Hapus Kartu Pos Harapan (Khusus Admin)
  if (body.action === "delete_ucapan") {
    if (String(body.password || "") !== ADMIN_PASSWORD) {
      return jsonOut({ ok: false, error: "Password admin salah" });
    }
    const targetId = String(body.id || "").trim();
    if (!targetId) return jsonOut({ ok: false, error: "ID tidak valid" });

    const ss = SpreadsheetApp.openByUrl(sheetUrl);
    const sheet = ss.getSheetByName(ucapanTab);
    if (!sheet) return jsonOut({ ok: false, error: "Tab ucapan tidak ditemukan" });

    const values = sheet.getDataRange().getValues();
    for (let r = values.length - 1; r >= 1; r--) {
      if (String(values[r][0]).trim() === targetId) {
        sheet.deleteRow(r + 1);
        return jsonOut({ ok: true, deletedId: targetId });
      }
    }
    return jsonOut({ ok: false, error: "Kartu pos tidak ditemukan" });
  }

  // 3. Tambah Foto Momen ke Google Drive + Tab "moments" (Publik — tanpa password)
  if (body.action === "add_moment") {
    try {
      const rawB64 = String(body.imageBase64 || "");
      if (!rawB64) return jsonOut({ ok: false, error: "Foto kosong" });

      const cleanB64 = rawB64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
      const bytes = Utilities.base64Decode(cleanB64);
      const id = String(body.id || "mom-" + Date.now());
      const waktu = String(body.waktu || new Date().toISOString());
      const nama = String(body.nama || "Peserta Raker").trim().slice(0, 60);
      const caption = String(body.caption || "Momen Raker 2027").trim().slice(0, 120);

      const folder = getOrCreateMomentsFolder();
      const blob = Utilities.newBlob(bytes, "image/jpeg", id + ".jpg");
      const file = folder.createFile(blob);
      try {
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (_) {
        // Abaikan jika domain Google Workspace membatasi sharing publik
      }
      const fileId = file.getId();
      const thumbUrl = "https://drive.google.com/thumbnail?id=" + fileId + "&sz=w400";
      const fullUrl = "https://drive.google.com/thumbnail?id=" + fileId + "&sz=w1200";

      const ss = SpreadsheetApp.openByUrl(sheetUrl);
      let sheet = ss.getSheetByName(momentsTab);
      if (!sheet) {
        sheet = ss.insertSheet(momentsTab);
        sheet.appendRow(["id", "waktu", "nama", "caption", "file_id", "thumb_url", "full_url", "starred"]);
      }
      sheet.appendRow([id, waktu, nama, caption, fileId, thumbUrl, fullUrl, "false"]);
      return jsonOut({ ok: true, id: id, fileId: fileId, thumbUrl: thumbUrl, fullUrl: fullUrl, starred: false });
    } catch (err) {
      return jsonOut({ ok: false, error: err && err.message ? err.message : String(err) });
    }
  }

  // 4. Pin / Unpin Bintang Foto Momen (Khusus Admin, maks 5 bintang)
  if (body.action === "star_moment") {
    if (String(body.password || "") !== ADMIN_PASSWORD) {
      return jsonOut({ ok: false, error: "Password admin salah" });
    }
    const targetId = String(body.id || "").trim();
    const shouldStar = Boolean(body.starred);
    if (!targetId) return jsonOut({ ok: false, error: "ID tidak valid" });

    const ss = SpreadsheetApp.openByUrl(sheetUrl);
    const sheet = ss.getSheetByName(momentsTab);
    if (!sheet) return jsonOut({ ok: false, error: "Tab moments tidak ditemukan" });

    const values = sheet.getDataRange().getValues();
    if (values.length < 2) return jsonOut({ ok: false, error: "Belum ada data momen" });
    let headers = values[0].map((h) => String(h).trim().toLowerCase());
    let starCol = headers.indexOf("starred");
    if (starCol === -1) {
      starCol = headers.length;
      sheet.getRange(1, starCol + 1).setValue("starred");
    }

    let currentPinnedCount = 0;
    let targetRow = -1;
    for (let r = 1; r < values.length; r++) {
      const rowId = String(values[r][0] || "").trim();
      const rowStar = /^(true|1|yes|ya)$/i.test(String(values[r][starCol] || "").trim());
      if (rowId === targetId) {
        targetRow = r + 1;
      } else if (rowStar) {
        currentPinnedCount++;
      }
    }
    if (targetRow === -1) return jsonOut({ ok: false, error: "Momen tidak ditemukan" });
    if (shouldStar && currentPinnedCount >= 5) {
      return jsonOut({ ok: false, error: "Maksimal 5 foto berbintang yang dapat di-pin" });
    }
    sheet.getRange(targetRow, starCol + 1).setValue(shouldStar ? "true" : "false");
    return jsonOut({ ok: true, id: targetId, starred: shouldStar });
  }

  // 5. Hapus Foto Momen (Khusus Admin)
  if (body.action === "delete_moment") {
    if (String(body.password || "") !== ADMIN_PASSWORD) {
      return jsonOut({ ok: false, error: "Password admin salah" });
    }
    const targetId = String(body.id || "").trim();
    if (!targetId) return jsonOut({ ok: false, error: "ID tidak valid" });

    const ss = SpreadsheetApp.openByUrl(sheetUrl);
    const sheet = ss.getSheetByName(momentsTab);
    if (!sheet) return jsonOut({ ok: false, error: "Tab moments tidak ditemukan" });

    const values = sheet.getDataRange().getValues();
    for (let r = values.length - 1; r >= 1; r--) {
      if (String(values[r][0]).trim() === targetId) {
        const fileId = String(values[r][4] || "").trim();
        if (fileId) {
          try {
            DriveApp.getFileById(fileId).setTrashed(true);
          } catch (_) {}
        }
        sheet.deleteRow(r + 1);
        return jsonOut({ ok: true, deletedId: targetId });
      }
    }
    return jsonOut({ ok: false, error: "Momen tidak ditemukan" });
  }

  // 5. Simpan Pengaturan Spreadsheet (Khusus Admin)
  if (String(body.password || "") !== ADMIN_PASSWORD) {
    return jsonOut({ ok: false, error: "Password salah" });
  }
  if (body.spreadsheetUrl) props.setProperty("SPREADSHEET_URL", String(body.spreadsheetUrl).trim());
  if (body.rundownSheetName) props.setProperty("RUNDOWN_TAB", String(body.rundownSheetName).trim());
  if (body.pesertaSheetName) props.setProperty("PESERTA_TAB", String(body.pesertaSheetName).trim());
  if (body.ucapanSheetName) props.setProperty("UCAPAN_TAB", String(body.ucapanSheetName).trim());
  if (body.momentsSheetName) props.setProperty("MOMENTS_TAB", String(body.momentsSheetName).trim());
  if (body.persiapanAtvSheetName) props.setProperty("PERSIAPAN_ATV_TAB", String(body.persiapanAtvSheetName).trim());
  if (body.dresscodeSheetName) props.setProperty("DRESSCODE_TAB", String(body.dresscodeSheetName).trim());
  if (body.heroSheetName) props.setProperty("HERO_TAB", String(body.heroSheetName).trim());

  return jsonOut({ ok: true });
}

function getOrCreateMomentsFolder() {
  const folders = DriveApp.getFoldersByName(MOMENTS_FOLDER_NAME);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(MOMENTS_FOLDER_NAME);
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sheetToObjects(sheet) {
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map((h) => String(h).trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, ""));
  return values.slice(1).filter((r) => r.some((c) => c !== "")).map((row) => {
    const obj = {};
    headers.forEach((k, i) => {
      if (k) obj[k] = row[i] !== undefined ? String(row[i]) : "";
    });
    return obj;
  });
}
