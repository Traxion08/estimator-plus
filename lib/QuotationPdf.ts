import { Accessory, CustomerEnquiry, Vehicle } from "../data/store";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

export function formatINR(val: number): string {
  return "₹" + Math.round(val).toLocaleString("en-IN");
}

function formatINRExact(val: number): string {
  const num = Number.isFinite(val) ? val : 0;
  const hasPaise = Math.abs(num - Math.round(num)) >= 0.005;
  return "₹" + num.toLocaleString("en-IN", {
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: hasPaise ? 2 : 0
  });
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeImageUrl(raw?: string): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (/^(https?:\/\/|data:image\/(png|jpe?g|webp|gif);base64,)/i.test(trimmed)) {
    return escapeHtml(trimmed);
  }
  return "";
}

export function generateQuotationHtml({
  customerName,
  phone,
  email,
  vehicle,
  selectedAccessories,
  subtotal,
  labourTotal,
  discountTotal = 0,
  gstTotal,
  grandTotal,
  quoteId,
  dateString,
  salesRepName,
  branchName,
  notes,
  taxMode = "intrastate",
  cgstTotal,
  sgstTotal,
  igstTotal
}: {
  customerName: string;
  phone: string;
  email?: string;
  vehicle: Vehicle;
  selectedAccessories: (Accessory & { quantity?: number; selectedVariantLabel?: string; selectedVariantSku?: string })[];
  subtotal: number;
  labourTotal: number;
  discountTotal?: number;
  gstTotal: number;
  grandTotal: number;
  quoteId: string;
  dateString: string;
  salesRepName: string;
  branchName: string;
  notes?: string;
  taxMode?: "intrastate" | "interstate";
  cgstTotal?: number;
  sgstTotal?: number;
  igstTotal?: number;
}): string {
  const rows = selectedAccessories
    .map((acc, index) => {
      const qty = Math.max(1, Math.floor(Number(acc.quantity) || 1));
      const lineBase = (Number(acc.price) + Number(acc.install)) * qty;
      const gstRate = Number.isFinite(Number(acc.gst)) ? Number(acc.gst) : 18;
      const lineIncGst = lineBase * (1 + gstRate / 100);
      const safeImg = safeImageUrl(acc.imageUrl);
      const skuText = acc.selectedVariantSku || acc.code;
      return `
    <tr>
      <td style="text-align:center;color:#64748B;">${index + 1}</td>
      <td>
        <div class="acc-row-cell">
          ${safeImg ? `<img src="${safeImg}" alt="${escapeHtml(acc.name)}" class="acc-thumb" />` : ""}
          <div>
            <strong style="color:#0F172A;font-size:14px;">${escapeHtml(acc.name)}${acc.selectedVariantLabel ? ` (${escapeHtml(acc.selectedVariantLabel)})` : ""}</strong><br/>
            <span style="color:#64748B;font-size:12px;">SKU: ${escapeHtml(skuText)} | Category: ${escapeHtml(acc.category)}</span>
          </div>
        </div>
      </td>
      <td style="text-align:center;color:#0F172A;font-weight:600;">${qty}</td>
      <td style="text-align:right;">${formatINR(acc.price)}</td>
      <td style="text-align:right;">${acc.install > 0 ? formatINR(acc.install) : '<span style="color:#059669;">FREE</span>'}</td>
      <td style="text-align:center;color:#64748B;">${gstRate}%</td>
      <td style="text-align:right;font-weight:700;color:#0F172A;">
        ${formatINRExact(lineIncGst)}
      </td>
    </tr>
  `;
    })
    .join("");

  const resolvedCgst = cgstTotal ?? Math.round((gstTotal / 2) * 100) / 100;
  const resolvedSgst = sgstTotal ?? Math.round((gstTotal - resolvedCgst) * 100) / 100;

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Accessories Quotation - ${escapeHtml(customerName)} - Autobahn Mahindra</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      margin: 0;
      padding: 36px;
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
      padding-bottom: 20px;
      margin-bottom: 24px;
    }
    .brand-title {
      font-size: 24px;
      font-weight: 900;
      letter-spacing: -0.5px;
      color: #DC2626;
      margin: 0;
    }
    .brand-subtitle {
      font-size: 12px;
      font-weight: 700;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-top: 2px;
    }
    .dealership-info {
      font-size: 11px;
      color: #64748B;
      margin-top: 6px;
      line-height: 1.4;
    }
    .quote-meta {
      text-align: right;
    }
    .quote-badge {
      display: inline-block;
      background: #FEF2F2;
      color: #DC2626;
      padding: 4px 10px;
      border-radius: 6px;
      font-weight: 800;
      font-size: 11px;
      letter-spacing: 0.5px;
      margin-bottom: 6px;
    }
    .quote-id {
      font-size: 18px;
      font-weight: 800;
      color: #0F172A;
    }
    .quote-date {
      font-size: 12px;
      color: #64748B;
      margin-top: 3px;
    }
    .acc-row-cell {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .acc-thumb {
      width: 48px;
      height: 48px;
      border-radius: 8px;
      object-fit: cover;
      border: 1px solid #E2E8F0;
      flex-shrink: 0;
    }
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 16px 20px;
      margin-bottom: 24px;
    }
    .info-block h4 {
      margin: 0 0 6px 0;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      color: #64748B;
      font-weight: 800;
    }
    .info-block p {
      margin: 0;
      font-size: 13px;
      color: #0F172A;
      font-weight: 600;
    }
    .info-block span {
      display: block;
      font-size: 12px;
      color: #64748B;
      font-weight: 400;
      margin-top: 2px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 24px;
    }
    th {
      background: #F1F5F9;
      color: #475569;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      padding: 10px 12px;
      border-bottom: 1px solid #CBD5E1;
    }
    td {
      padding: 12px;
      border-bottom: 1px solid #E2E8F0;
      vertical-align: middle;
    }
    .totals-area {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 30px;
    }
    .totals-box {
      width: 320px;
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 16px 20px;
    }
    .total-line {
      display: flex;
      justify-content: space-between;
      margin-bottom: 8px;
      font-size: 13px;
      color: #64748B;
    }
    .total-line.grand {
      border-top: 2px solid #E2E8F0;
      padding-top: 10px;
      margin-top: 10px;
      margin-bottom: 0;
      font-size: 17px;
      font-weight: 900;
      color: #DC2626;
    }
    .notes-box {
      background: #FFFBEB;
      border-left: 4px solid #F59E0B;
      padding: 12px 16px;
      border-radius: 4px;
      margin-bottom: 24px;
      font-size: 12px;
      color: #92400E;
    }
    .terms {
      border-top: 1px solid #E2E8F0;
      padding-top: 16px;
      font-size: 10.5px;
      color: #64748B;
      line-height: 1.6;
    }
    .signatures {
      display: flex;
      justify-content: space-between;
      margin-top: 40px;
      padding-top: 10px;
    }
    .signature-block {
      width: 200px;
      border-top: 1px dashed #CBD5E1;
      padding-top: 8px;
      text-align: center;
      font-size: 11px;
      color: #64748B;
      font-weight: 600;
    }
    @media print {
      body { padding: 16px; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="brand-title">AUTOBAHN MAHINDRA</h1>
      <div class="brand-subtitle">Official Genuine Accessories Department</div>
      <div class="dealership-info">
        <strong>${escapeHtml(branchName)}</strong><br/>
        Authorised Mahindra &amp; Mahindra Sales &amp; Service
      </div>
    </div>
    <div class="quote-meta">
      <div class="quote-badge">OFFICIAL ESTIMATE</div>
      <div class="quote-id">#${escapeHtml(quoteId)}</div>
      <div class="quote-date">Date: ${escapeHtml(dateString)}</div>
      <div class="quote-date">Sales Rep: ${escapeHtml(salesRepName)}</div>
    </div>
  </div>

  <div class="info-grid">
    <div class="info-block">
      <h4>Customer Details</h4>
      <p>${escapeHtml(customerName)}</p>
      <span>Phone: ${escapeHtml(phone)}</span>
      ${email ? `<span>Email: ${escapeHtml(email)}</span>` : ""}
    </div>
    <div class="info-block">
      <h4>Vehicle Details</h4>
      <p>${escapeHtml(vehicle.model)} - ${escapeHtml(vehicle.variant)}</p>
      <span>Model Year: ${escapeHtml(vehicle.year)} ${vehicle.fuel ? `• ${escapeHtml(vehicle.fuel)}` : ""} ${vehicle.transmission ? `• ${escapeHtml(vehicle.transmission)}` : ""}</span>
      <span>Compatibility Verified: Genuine Fitment</span>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:36px;text-align:center;">#</th>
        <th style="text-align:left;">Accessory Description</th>
        <th style="width:46px;text-align:center;">Qty</th>
        <th style="text-align:right;">Part Price</th>
        <th style="text-align:right;">Installation</th>
        <th style="width:60px;text-align:center;">GST</th>
        <th style="text-align:right;">Total (Inc. GST)</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>

  <div class="totals-area">
    <div class="totals-box">
      <div class="total-line">
        <span>Parts Subtotal:</span>
        <strong style="color:#0F172A;">${formatINRExact(subtotal)}</strong>
      </div>
      <div class="total-line">
        <span>Labour / Fitment:</span>
        <strong style="color:#0F172A;">${formatINRExact(labourTotal)}</strong>
      </div>
      ${
        discountTotal > 0
          ? `<div class="total-line">
        <span>Approved Discount:</span>
        <strong style="color:#059669;">-${formatINRExact(discountTotal)}</strong>
      </div>`
          : ""
      }
      ${
        taxMode === "interstate"
          ? `<div class="total-line">
        <span>IGST (Interstate):</span>
        <strong style="color:#0F172A;">${formatINRExact(igstTotal ?? gstTotal)}</strong>
      </div>`
          : `<div class="total-line">
        <span>CGST (Intrastate):</span>
        <strong style="color:#0F172A;">${formatINRExact(resolvedCgst)}</strong>
      </div>
      <div class="total-line">
        <span>SGST (Intrastate):</span>
        <strong style="color:#0F172A;">${formatINRExact(resolvedSgst)}</strong>
      </div>`
      }
      <div class="total-line grand">
        <span>Grand Total:</span>
        <span>${formatINR(grandTotal)}</span>
      </div>
    </div>
  </div>

  ${notes ? `<div class="notes-box"><strong>Special Notes:</strong> ${escapeHtml(notes)}</div>` : ""}

  <div class="terms">
    <strong>Terms &amp; Conditions:</strong><br/>
    1. All accessories listed are 100% Mahindra Genuine Accessories backed by standard manufacturer warranty.<br/>
    2. Prices are inclusive of applicable GST (as itemized per accessory above) and installation by certified technicians.<br/>
    3. Quotation is valid for 15 days from the date of issue.<br/>
    4. Fitment schedule will be confirmed upon vehicle allocation/PDI inspection.
  </div>

  <div class="signatures">
    <div class="signature-block">
      Customer Acceptance<br/>
      (Signature & Date)
    </div>
    <div class="signature-block">
      Authorised Signatory<br/>
      Autobahn Mahindra
    </div>
  </div>
</body>
</html>
`;
}

export async function printQuotation(params: Parameters<typeof generateQuotationHtml>[0]) {
  try {
    const html = generateQuotationHtml(params);
    if (Platform.OS === "web") {
      if (typeof window === "undefined") return;
      const printWindow = window.open("", "_blank", "width=900,height=960");
      if (!printWindow) {
        throw new Error("Popup window was blocked by browser. Please allow popups for quotation printing.");
      }
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        try {
          printWindow.print();
        } catch (e) {
          // Window closed or printing cancelled
        }
      }, 300);
    } else {
      await Print.printAsync({ html });
    }
  } catch (err) {
    console.warn("Print quotation caught:", err);
    throw err;
  }
}

/**
 * Generates and shares the complete quotation (including accessory photos) to customers.
 * - On native: creates a PDF via expo-print and opens the system share sheet (WhatsApp, Email, etc.).
 * - On web: uses Web Share API with an HTML quotation file (or downloads it + opens print view).
 */
export async function shareQuotationWithPictures(
  params: Parameters<typeof generateQuotationHtml>[0]
): Promise<"shared" | "downloaded"> {
  const html = generateQuotationHtml(params);
  const safeName = (params.customerName || "Customer").replace(/[^a-zA-Z0-9_-]/g, "_");
  const filename = `Autobahn_Quotation_${safeName}_${params.quoteId}.html`;

  if (Platform.OS === "web") {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return "downloaded";
    }
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    try {
      const file = new File([blob], filename, { type: "text/html" });
      const nav = window.navigator as any;
      if (nav?.share && nav?.canShare?.({ files: [file] })) {
        await nav.share({
          title: `Accessories Quotation - ${params.vehicle?.model || "Mahindra"}`,
          text: `Accessories quotation with photos (${formatINR(params.grandTotal)})`,
          files: [file]
        });
        return "shared";
      }
    } catch (err: any) {
      if (err?.name === "AbortError") {
        return "shared";
      }
    }

    // Fallback on desktop browsers: download the photo-illustrated quotation file
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return "downloaded";
  }

  // Native Android / iOS: generate PDF with embedded images and share via system share sheet
  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: "application/pdf",
      dialogTitle: `Share Quotation (${params.quoteId})`,
      UTI: "com.adobe.pdf"
    });
    return "shared";
  }
  await Print.printAsync({ html });
  return "shared";
}
