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
const ADMIN_PASSWORD = "5555";

function doGet() {
  const props = PropertiesService.getScriptProperties();
  const sheetUrl = props.getProperty("SPREADSHEET_URL") || DEFAULT_SHEET_URL;
  const rundownTab = props.getProperty("RUNDOWN_TAB") || "rundown";
  const pesertaTab = props.getProperty("PESERTA_TAB") || "peserta";
  const ucapanTab = props.getProperty("UCAPAN_TAB") || "ucapan";

  const ss = SpreadsheetApp.openByUrl(sheetUrl);
  return ContentService.createTextOutput(
    JSON.stringify({
      ok: true,
      spreadsheetUrl: sheetUrl,
      rundown: sheetToObjects(ss.getSheetByName(rundownTab)),
      peserta: sheetToObjects(ss.getSheetByName(pesertaTab)),
      ucapan: sheetToObjects(ss.getSheetByName(ucapanTab))
    })
  ).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  const props = PropertiesService.getScriptProperties();
  const sheetUrl = props.getProperty("SPREADSHEET_URL") || DEFAULT_SHEET_URL;
  const ucapanTab = props.getProperty("UCAPAN_TAB") || "ucapan";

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

  // 3. Simpan Pengaturan Spreadsheet (Khusus Admin)
  if (String(body.password || "") !== ADMIN_PASSWORD) {
    return jsonOut({ ok: false, error: "Password salah" });
  }
  if (body.spreadsheetUrl) props.setProperty("SPREADSHEET_URL", String(body.spreadsheetUrl).trim());
  if (body.rundownSheetName) props.setProperty("RUNDOWN_TAB", String(body.rundownSheetName).trim());
  if (body.pesertaSheetName) props.setProperty("PESERTA_TAB", String(body.pesertaSheetName).trim());
  if (body.ucapanSheetName) props.setProperty("UCAPAN_TAB", String(body.ucapanSheetName).trim());

  return jsonOut({ ok: true });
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
