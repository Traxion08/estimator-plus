import { Accessory, CustomerEnquiry, Vehicle } from "../data/store";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

export function formatINR(val: number): string {
  return "₹" + Math.round(val).toLocaleString("en-IN");
}

export function generateQuotationHtml({
  customerName,
  vehicle,
  selectedAccessories,
  grandTotal,
  dateString,
  salesRepName,
  branchName,
  vinNumber,
  deliveryDate,
}: {
  customerName: string;
  phone: string;
  email?: string;
  vehicle: Vehicle;
  selectedAccessories: Accessory[];
  subtotal: number;
  labourTotal: number;
  gstTotal: number;
  grandTotal: number;
  quoteId: string;
  dateString: string;
  salesRepName: string;
  branchName: string;
  notes?: string;
  vinNumber?: string;
  deliveryDate?: string;
  taxMode?: "intrastate" | "interstate";
  cgstTotal?: number;
  sgstTotal?: number;
  igstTotal?: number;
}): string {
  const rows = selectedAccessories
    .map(
      (acc, index) => `
    <tr>
      <td class="c-sl">${index + 1}</td>
      <td class="c-part">${acc.code || ""}</td>
      <td class="c-desc">${acc.name}</td>
      <td class="c-qty">1</td>
      <td class="c-rate">${Math.round(acc.price)}</td>
    </tr>
  `
    )
    .join("");

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>WORK ORDER - ${customerName || "Customer"}</title>
  <style>
    @page { margin: 16mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 16px; font-family: Calibri, Arial, Helvetica, sans-serif; color: #000000; background: #FFFFFF; }
    table.wo { width: 100%; border-collapse: collapse; border: 2px solid #000000; font-size: 13px; }
    table.wo th, table.wo td { border: 1.5px solid #000000; padding: 6px 10px; vertical-align: middle; }
    .wo-title { text-align: center; font-size: 26px; font-weight: 800; letter-spacing: 0.5px; padding: 10px !important; }
    .meta-label { font-weight: 700; text-align: center; width: 16%; white-space: nowrap; }
    .meta-val { text-align: center; width: 34%; }
    .tbl-head th { font-weight: 700; text-align: center; font-size: 13px; }
    .c-sl { text-align: center; font-weight: 700; width: 7%; }
    .c-part { text-align: center; width: 18%; }
    .c-desc { text-align: center; width: 51%; }
    .c-qty { text-align: center; width: 8%; }
    .c-rate { text-align: center; width: 16%; }
    .total-label { text-align: center; font-size: 24px; font-weight: 800; letter-spacing: 0.5px; padding: 10px !important; }
    .total-val { text-align: center; font-size: 22px; font-weight: 800; padding: 10px !important; }
  </style>
</head>
<body>
  <table class="wo">
    <tr><th colspan="5" class="wo-title">WORK ORDER</th></tr>
    <tr>
      <td class="meta-label">Customer Name</td>
      <td colspan="2" class="meta-val">${(customerName || "").toUpperCase()}</td>
      <td class="meta-label">Delivery Date</td>
      <td class="meta-val">${deliveryDate || dateString || ""}</td>
    </tr>
    <tr>
      <td class="meta-label">Sales Consultant</td>
      <td colspan="2" class="meta-val">${(salesRepName || "").toUpperCase()}</td>
      <td class="meta-label">Vin Number</td>
      <td class="meta-val">${(vinNumber || "").toUpperCase()}</td>
    </tr>
    <tr>
      <td class="meta-label">Location</td>
      <td colspan="2" class="meta-val">${branchName || ""}</td>
      <td class="meta-label">Model</td>
      <td class="meta-val">${vehicle?.model || ""}</td>
    </tr>
    <tr class="tbl-head">
      <th>SL NO</th>
      <th>Part Number</th>
      <th>Product Description</th>
      <th>Qty</th>
      <th>Rate</th>
    </tr>
    ${rows}
    <tr>
      <td colspan="4" class="total-label">BILLING AMOUNT</td>
      <td class="total-val">${Math.round(grandTotal)}</td>
    </tr>
  </table>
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
