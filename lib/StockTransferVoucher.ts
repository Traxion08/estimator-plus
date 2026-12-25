import { Platform } from "react-native";
import * as Print from "expo-print";

export type StockTransferMode = "branch" | "dealer";

export type StockTransferMeta = {
  transferMode: StockTransferMode;
  destination: string;
  remarks: string;
  proofImageUrl?: string;
  authorizedBy?: string;
};

const PREFIX = "__TRANSFER__:";

export function encodeTransferNotes(meta: StockTransferMeta): string {
  return `${PREFIX}${JSON.stringify(meta)}`;
}

export function parseTransferNotes(notes?: string): StockTransferMeta | null {
  if (!notes || !notes.startsWith(PREFIX)) return null;
  try {
    const parsed = JSON.parse(notes.slice(PREFIX.length));
    if (parsed && typeof parsed.destination === "string") {
      return {
        transferMode: parsed.transferMode === "dealer" ? "dealer" : "branch",
        destination: parsed.destination,
        remarks: typeof parsed.remarks === "string" ? parsed.remarks : "",
        proofImageUrl: typeof parsed.proofImageUrl === "string" ? parsed.proofImageUrl : undefined,
        authorizedBy: typeof parsed.authorizedBy === "string" ? parsed.authorizedBy : undefined
      };
    }
  } catch {}
  return null;
}

export function generateTransferVoucherHtml(params: {
  voucherId: string;
  reference: string;
  dateString: string;
  accessoryName: string;
  accessoryCode?: string;
  quantity: number;
  transferMode: StockTransferMode;
  destination: string;
  remarks: string;
  authorizedBy: string;
  proofImageUrl?: string;
}): string {
  const modeLabel =
    params.transferMode === "dealer" ? "Inter-Dealer Stock Transfer" : "Inter-Branch Stock Transfer";

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Stock Transfer Challan - ${escapeVoucherHtml(params.reference)}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      margin: 0;
      padding: 32px;
      color: #0F172A;
      background: #FFFFFF;
      font-size: 13px;
      line-height: 1.5;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #DC2626;
      padding-bottom: 16px;
      margin-bottom: 20px;
    }
    .brand {
      font-size: 22px;
      font-weight: 900;
      color: #DC2626;
      margin: 0;
    }
    .sub {
      font-size: 11px;
      font-weight: 700;
      color: #475569;
      letter-spacing: 1px;
      text-transform: uppercase;
      margin-top: 2px;
    }
    .badge {
      display: inline-block;
      background: #FEF2F2;
      color: #DC2626;
      padding: 4px 10px;
      border-radius: 6px;
      font-weight: 800;
      font-size: 11px;
      text-transform: uppercase;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 14px 18px;
      margin-bottom: 20px;
    }
    .meta-grid h4 {
      margin: 0 0 4px 0;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.7px;
      color: #64748B;
    }
    .meta-grid p {
      margin: 0;
      font-weight: 700;
      color: #0F172A;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
    }
    th {
      text-align: left;
      background: #F1F5F9;
      padding: 10px 12px;
      font-size: 11px;
      text-transform: uppercase;
      color: #475569;
      border-bottom: 1px solid #CBD5E1;
    }
    td {
      padding: 12px;
      border-bottom: 1px solid #E2E8F0;
    }
    .remarks-box {
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 14px 16px;
      margin-bottom: 20px;
      background: #FFFBEB;
    }
    .proof-box {
      border: 1px dashed #CBD5E1;
      border-radius: 10px;
      padding: 14px;
      margin-bottom: 24px;
      text-align: center;
    }
    .proof-box img {
      max-width: 100%;
      max-height: 260px;
      border-radius: 8px;
      margin-top: 8px;
    }
    .signatures {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 20px;
      margin-top: 40px;
    }
    .sig-line {
      border-top: 1px solid #64748B;
      padding-top: 6px;
      text-align: center;
      font-size: 11px;
      color: #475569;
      font-weight: 700;
    }
    @media print {
      body { padding: 16px; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="brand">AUTOBAHN MAHINDRA</h1>
      <div class="sub">Official Stock Transfer Challan &amp; Physical Proof</div>
    </div>
    <div style="text-align:right;">
      <div class="badge">${escapeVoucherHtml(modeLabel)}</div>
      <div style="font-size:16px;font-weight:800;margin-top:6px;">${escapeVoucherHtml(params.reference)}</div>
      <div style="font-size:11px;color:#64748B;">Date: ${escapeVoucherHtml(params.dateString)} • ID: ${escapeVoucherHtml(params.voucherId)}</div>
    </div>
  </div>

  <div class="meta-grid">
    <div>
      <h4>Destination (${params.transferMode === "dealer" ? "Dealer" : "Branch"})</h4>
      <p>${escapeVoucherHtml(params.destination)}</p>
    </div>
    <div>
      <h4>Authorized &amp; Issued By</h4>
      <p>${escapeVoucherHtml(params.authorizedBy)}</p>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Accessory Description</th>
        <th>SKU / Code</th>
        <th style="text-align:right;">Qty Transferred</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>${escapeVoucherHtml(params.accessoryName)}</strong></td>
        <td>${escapeVoucherHtml(params.accessoryCode || "—")}</td>
        <td style="text-align:right;font-weight:800;">${escapeVoucherHtml(params.quantity)} Units</td>
      </tr>
    </tbody>
  </table>

  <div class="remarks-box">
    <strong style="font-size:11px;text-transform:uppercase;color:#92400E;">Transfer Remarks / Dispatch Notes</strong>
    <p style="margin:6px 0 0 0;color:#0F172A;">${escapeVoucherHtml(params.remarks || "No remarks specified.")}</p>
  </div>

  ${
    safeVoucherImageUrl(params.proofImageUrl)
      ? `
  <div class="proof-box">
    <div style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;">Attached Physical Copy / Gate Pass Proof</div>
    <img src="${safeVoucherImageUrl(params.proofImageUrl)}" alt="Physical Transfer Proof" />
  </div>`
      : ""
  }

  <div class="signatures">
    <div class="sig-line">Issued By (Warehouse)</div>
    <div class="sig-line">Carried By (Driver / Courier)</div>
    <div class="sig-line">Received By (${escapeVoucherHtml(params.destination)})</div>
  </div>
</body>
</html>`;
}

function escapeVoucherHtml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeVoucherImageUrl(raw?: string): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (/^(https?:\/\/|data:image\/(png|jpe?g|webp|gif);base64,)/i.test(trimmed)) {
    return escapeVoucherHtml(trimmed);
  }
  return "";
}

export async function printStockTransferVoucher(
  params: Parameters<typeof generateTransferVoucherHtml>[0]
) {
  const html = generateTransferVoucherHtml(params);
  if (Platform.OS === "web") {
    if (typeof window === "undefined") return;
    const printWindow = window.open("", "_blank", "width=880,height=920");
    if (!printWindow) {
      throw new Error("Popup blocked. Please allow popups to print the transfer challan.");
    }
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      try {
        printWindow.print();
      } catch {}
    }, 300);
    return;
  }
  await Print.printAsync({ html });
}
