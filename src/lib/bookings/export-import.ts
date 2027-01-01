import type { AdminBookingSubmissionRow } from "./types";

export interface ExportBookingRecord {
  "এন্ট্রি আইডি (৪ সংখ্যার)": string;
  "আবেদন কোড": string;
  "ফর্ম": string;
  "সোর্স": string;
  "নাম": string;
  "পিতার নাম": string;
  "মোবাইল": string;
  "ইমেইল": string;
  "বর্তমান প্রতিষ্ঠান": string;
  "পূর্বের মাদরাসা": string;
  "ঠিকানা": string;
  "ক্যাটাগরি": string;
  "আইডি ধরন": string;
  "আইডি নাম্বার": string;
  "ছবি লিংক": string;
  "আইডি কার্ড লিংক": string;
  "মন্তব্য": string;
  "ফি (টাকা)": number;
  "সেন্ডার নাম্বার": string;
  "TrxID": string;
  "স্ট্যাটাস": string;
  "উপস্থিতি": string;
  "পার্টনার সিঙ্ক": string;
  "এডমিন নোট": string;
  "তারিখ": string;
  "স্বাক্ষরের ঘর": string;
  "নাশতা": string;
  "লাঞ্চ": string;
  "ক্রেস্ট": string;
}

export const BOOKING_EXPORT_FIELDS: (keyof ExportBookingRecord)[] = [
  "এন্ট্রি আইডি (৪ সংখ্যার)", "আবেদন কোড", "ফর্ম", "সোর্স", "নাম", "পিতার নাম",
  "মোবাইল", "ইমেইল", "বর্তমান প্রতিষ্ঠান", "পূর্বের মাদরাসা", "ঠিকানা",
  "ক্যাটাগরি", "আইডি ধরন", "আইডি নাম্বার", "ছবি লিংক", "আইডি কার্ড লিংক",
  "মন্তব্য", "ফি (টাকা)", "সেন্ডার নাম্বার", "TrxID", "স্ট্যাটাস", "উপস্থিতি",
  "পার্টনার সিঙ্ক", "এডমিন নোট", "তারিখ", "স্বাক্ষরের ঘর", "নাশতা", "লাঞ্চ", "ক্রেস্ট",
];

export const DEFAULT_BOOKING_EXPORT_FIELDS: (keyof ExportBookingRecord)[] = [
  "এন্ট্রি আইডি (৪ সংখ্যার)", "নাম", "মোবাইল",
];

export const ATTENDANCE_EXPORT_FIELDS: (keyof ExportBookingRecord)[] = [
  "এন্ট্রি আইডি (৪ সংখ্যার)", "নাম", "মোবাইল", "স্বাক্ষরের ঘর", "নাশতা", "লাঞ্চ", "ক্রেস্ট",
];

export function mapBookingToExportRow(r: AdminBookingSubmissionRow): ExportBookingRecord {
  return {
    "এন্ট্রি আইডি (৪ সংখ্যার)": r.confirmedSerial || "এন্ট্রি আইডি নেই",
    "আবেদন কোড": r.bookingCode,
    "ফর্ম": r.formTitle,
    "সোর্স":
      r.source === "partner"
        ? "পার্টনার সাইট"
        : r.source === "subdomain"
          ? "সাবডোমেন"
          : "আমাদের সাইট",
    "নাম": r.fullName,
    "পিতার নাম": r.fatherName ?? "",
    "মোবাইল": r.phone,
    "ইমেইল": r.email ?? "",
    "বর্তমান প্রতিষ্ঠান": r.institution ?? "",
    "পূর্বের মাদরাসা": r.previousInstitution ?? "",
    "ঠিকানা": r.address ?? "",
    "ক্যাটাগরি": r.category ?? "",
    "আইডি ধরন":
      r.idType === "nid"
        ? "ভোটার আইডি (NID)"
        : r.idType === "student_id"
          ? "স্টুডেন্ট আইডি"
          : "",
    "আইডি নাম্বার": r.idNumber ?? "",
    "ছবি লিংক": r.photoUrl ?? "",
    "আইডি কার্ড লিংক": r.idCardUrl ?? "",
    "মন্তব্য": r.notes ?? "",
    "ফি (টাকা)": r.feeAmount ?? 0,
    "সেন্ডার নাম্বার": r.senderNumber ?? "",
    "TrxID": r.transactionId ?? "",
    "স্ট্যাটাস": r.status,
    "উপস্থিতি": r.attended ? "উপস্থিত" : "",
    "পার্টনার সিঙ্ক": r.webhookStatus ?? "",
    "এডমিন নোট": r.adminNotes ?? "",
    "তারিখ": r.createdAt ? new Date(r.createdAt).toLocaleString("en-GB") : "",
    "স্বাক্ষরের ঘর": "",
    "নাশতা": "",
    "লাঞ্চ": "",
    "ক্রেস্ট": "",
  };
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Downloads a real Office Open XML workbook that opens in Excel and Google Sheets. */
export async function downloadBookingsExcel(
  rows: AdminBookingSubmissionRow[],
  filename = "registrations.xlsx",
  selectedFields: (keyof ExportBookingRecord)[] = BOOKING_EXPORT_FIELDS,
) {
  const mapped = rows.map(mapBookingToExportRow);
  if (mapped.length === 0 || selectedFields.length === 0) return;
  const headers = selectedFields;
  const attendanceLayout = headers.includes("স্বাক্ষরের ঘর");
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Registrations", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.addRow(headers.map((header) => attendanceLayout && header === "এন্ট্রি আইডি (৪ সংখ্যার)" ? "আইডি" : header));
  for (const record of mapped) {
    sheet.addRow(headers.map((header) => record[header]));
  }
  sheet.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF5E1F10" } };
    cell.alignment = { vertical: "middle" };
  });
  sheet.getRow(1).height = 27;
  sheet.columns.forEach((column, index) => {
    const header = headers[index];
    column.width = header === "স্বাক্ষরের ঘর" ? 32
      : header === "নাম" ? 30
      : header === "মোবাইল" ? 18
      : header === "নাশতা" || header === "লাঞ্চ" || header === "ক্রেস্ট" ? 12
      : Math.min(45, Math.max(16, String(header).length * 2));
    if (headers[index] !== "ফি (টাকা)") column.numFmt = "@";
  });
  if (attendanceLayout) {
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1) row.height = 34;
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.border = {
          top: { style: "thin", color: { argb: "FFCBD5E1" } },
          left: { style: "thin", color: { argb: "FFCBD5E1" } },
          bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
          right: { style: "thin", color: { argb: "FFCBD5E1" } },
        };
        cell.alignment = { vertical: "middle", wrapText: true };
      });
    });
    sheet.pageSetup = { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:1" };
  }
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } };
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerDownload(blob, filename);
}

/** Downloads a real Microsoft Word document containing the selected fields. */
export async function downloadBookingsWord(
  rows: AdminBookingSubmissionRow[],
  filename = "registrations.docx",
  selectedFields: (keyof ExportBookingRecord)[] = DEFAULT_BOOKING_EXPORT_FIELDS,
) {
  if (rows.length === 0 || selectedFields.length === 0) return;
  const { Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, HeightRule, PageOrientation, WidthType } = await import("docx");
  const mapped = rows.map(mapBookingToExportRow);
  const attendanceLayout = selectedFields.includes("স্বাক্ষরের ঘর");
  const isAttendancePreset = selectedFields.length === ATTENDANCE_EXPORT_FIELDS.length &&
    ATTENDANCE_EXPORT_FIELDS.every((field, index) => selectedFields[index] === field);
  const makeCell = (value: string, header = false) => new TableCell({
    ...(header ? { shading: { fill: "5E1F10" } } : {}),
    margins: { top: 90, bottom: 90, left: 100, right: 100 },
    children: [new Paragraph({
      children: [new TextRun({
        text: value,
        bold: header,
        color: header ? "FFFFFF" : "1F2937",
        size: 18,
      })],
    })],
  });
  const table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    ...(isAttendancePreset ? { columnWidths: [1600, 3300, 2400, 3500, 1500, 1500, 1500] } : {}),
    rows: [
      new TableRow({
        tableHeader: true,
        children: selectedFields.map((field) => makeCell(attendanceLayout && field === "এন্ট্রি আইডি (৪ সংখ্যার)" ? "আইডি" : field, true)),
      }),
      ...mapped.map((record) => new TableRow({
        ...(attendanceLayout ? { height: { value: 560, rule: HeightRule.ATLEAST } } : {}),
        children: selectedFields.map((field) => makeCell(String(record[field] ?? ""))),
      })),
    ],
  });
  const document = new Document({
    sections: [{
      properties: {
        page: {
          size: { orientation: selectedFields.length > 5 ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT },
          margin: { top: 720, right: 540, bottom: 720, left: 540 },
        },
      },
      children: [
        new Paragraph({ children: [new TextRun({ text: attendanceLayout ? "উপস্থিতি ও সামগ্রী বিতরণ তালিকা" : "নিবন্ধন তালিকা", bold: true, size: 28 })], spacing: { after: 240 } }),
        table,
      ],
    }],
  });
  triggerDownload(await Packer.toBlob(document), filename);
}

/** Downloads a UTF-8 BOM CSV file */
export function downloadBookingsCsv(rows: AdminBookingSubmissionRow[], filename = "registrations.csv") {
  const mapped = rows.map(mapBookingToExportRow);
  if (mapped.length === 0) return;
  const headers = Object.keys(mapped[0]) as (keyof ExportBookingRecord)[];
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [
    headers.map(esc).join(","),
    ...mapped.map((row) => headers.map((h) => esc(row[h])).join(",")),
  ].join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, filename);
}

/** Downloads a full JSON backup */
export function downloadBookingsJson(rows: AdminBookingSubmissionRow[], filename = "registrations-backup.json") {
  const blob = new Blob([JSON.stringify(rows, null, 2)], {
    type: "application/json;charset=utf-8;",
  });
  triggerDownload(blob, filename);
}

/** Downloads a blank sample CSV template for importing */
export function downloadImportTemplateCsv() {
  const headers = [
    "সিরিয়াল নম্বর",
    "নাম",
    "মোবাইল",
    "বর্তমান প্রতিষ্ঠান",
    "পূর্বের মাদরাসা",
    "ঠিকানা",
    "ক্যাটাগরি",
    "মন্তব্য",
  ];
  const sample = [
    "",
    "মো. আব্দুল্লাহ আল মামুন",
    "01712345678",
    "ঢাকা বিশ্ববিদ্যালয় (ইসলামিক স্টাডিজ)",
    "জামিয়া রাহমানিয়া আরাবিয়া, ঢাকা",
    "মিরপুর-১০, মিরপুর, ঢাকা, ঢাকা",
    "কওমি মাদরাসা থেকে দাওরায়ে হাদিস সম্পন্ন করে বিশ্ববিদ্যালয়ে অধ্যয়নরত শিক্ষার্থী।",
    "",
  ];
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), sample.map(esc).join(",")].join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, "registration-import-template.csv");
}

export interface ParsedImportRow {
  bookingCode: string;
  fullName: string;
  fatherName: string;
  phone: string;
  email: string;
  institution: string;
  previousInstitution: string;
  address: string;
  category: string;
  idType: string;
  idNumber: string;
  photoUrl: string;
  idCardUrl: string;
  notes: string;
  feeAmount: number;
  senderNumber: string;
  transactionId: string;
  source: string;
  status: "pending" | "confirmed" | "cancelled";
  adminNotes: string;
}

function parseCsvMatrix(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"' && cleaned[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell.trim());
        cell = "";
      } else if (ch === "\r" && cleaned[i + 1] === "\n") {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = "";
        i++;
      } else if (ch === "\n") {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

function normalizeObjectRow(raw: Record<string, unknown>): ParsedImportRow | null {
  const pick = (...keys: string[]) => {
    for (const k of keys) {
      const val = raw[k];
      if (val != null && String(val).trim().length > 0) return String(val).trim();
    }
    // Case-insensitive fallback
    const lowerMap = new Map(Object.entries(raw).map(([k, v]) => [k.toLowerCase().trim(), v]));
    for (const k of keys) {
      const val = lowerMap.get(k.toLowerCase());
      if (val != null && String(val).trim().length > 0) return String(val).trim();
    }
    return "";
  };

  const fullName = pick("fullName", "full_name", "name", "নাম", "আবেদনকারীর নাম");
  const phone = pick("phone", "mobile", "মোবাইল", "মোবাইল নাম্বার");
  if (!fullName || !phone) return null;

  const rawStatus = pick("status", "স্ট্যাটাস").toLowerCase();
  const status: "pending" | "confirmed" | "cancelled" =
    rawStatus === "confirmed" || rawStatus === "কনফার্মড"
      ? "confirmed"
      : rawStatus === "cancelled" || rawStatus === "বাতিল"
        ? "cancelled"
        : "pending";

  const feeRaw = Number(pick("feeAmount", "fee", "ফি (টাকা)") || 0);

  return {
    bookingCode: pick("bookingCode", "serial", "সিরিয়াল নম্বর", "রেজিস্ট্রেশন কোড"),
    fullName,
    fatherName: pick("fatherName", "father_name", "পিতার নাম"),
    phone,
    email: pick("email", "ইমেইল"),
    institution: pick("institution", "বর্তমান প্রতিষ্ঠান", "প্রতিষ্ঠান"),
    previousInstitution: pick("previousInstitution", "previous_institution", "পূর্বের মাদরাসা"),
    address: pick("address", "ঠিকানা"),
    category: pick("category", "ক্যাটাগরি"),
    idType: pick("idType", "id_type", "আইডি ধরন"),
    idNumber: pick("idNumber", "id_number", "আইডি নাম্বার"),
    photoUrl: pick("photoUrl", "photo_url", "ছবি লিংক"),
    idCardUrl: pick("idCardUrl", "id_card_url", "আইডি কার্ড লিংক"),
    notes: pick("notes", "মন্তব্য"),
    feeAmount: Number.isFinite(feeRaw) ? feeRaw : 0,
    senderNumber: pick("senderNumber", "সেন্ডার নাম্বার", "বিকাশ নাম্বার"),
    transactionId: pick("transactionId", "TrxID"),
    source: pick("source", "সোর্স") || "website",
    status,
    adminNotes: pick("adminNotes", "এডমিন নোট"),
  };
}

export async function parseImportedBookingsFile(file: File): Promise<ParsedImportRow[]> {
  const text = await file.text();
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (ext === "json" || text.trim().startsWith("[") || text.trim().startsWith("{")) {
    const parsed = JSON.parse(text);
    const list: Record<string, unknown>[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.rows)
        ? parsed.rows
        : Array.isArray(parsed?.data)
          ? parsed.data
          : [];
    return list.map(normalizeObjectRow).filter((x): x is ParsedImportRow => x !== null);
  }

  // Handle HTML-based .xls exported from our Excel exporter
  if (ext === "xls" && /<table[\s>]/i.test(text)) {
    const doc = new DOMParser().parseFromString(text, "text/html");
    const trs = Array.from(doc.querySelectorAll("tr"));
    if (trs.length < 2) return [];
    const headers = Array.from(trs[0].querySelectorAll("th,td")).map((el) =>
      (el.textContent ?? "").trim()
    );
    const results: ParsedImportRow[] = [];
    for (let i = 1; i < trs.length; i++) {
      const cells = Array.from(trs[i].querySelectorAll("td,th")).map((el) =>
        (el.textContent ?? "").trim()
      );
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        obj[h] = cells[idx] ?? "";
      });
      const norm = normalizeObjectRow(obj);
      if (norm) results.push(norm);
    }
    return results;
  }

  // Default: CSV
  const matrix = parseCsvMatrix(text);
  if (matrix.length < 2) return [];
  const headers = matrix[0];
  const results: ParsedImportRow[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = matrix[i][idx] ?? "";
    });
    const norm = normalizeObjectRow(obj);
    if (norm) results.push(norm);
  }
  return results;
}
