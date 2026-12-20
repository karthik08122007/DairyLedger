import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
export function invoice(
  shop: string,
  contact: string,
  customer: string,
  period: string,
  summary: string[][],
  totals: string[][],
  history: string[][],
) {
  const pdf = new jsPDF();
  const clean = (t: string) => t.replaceAll("₹", "Rs. ").replaceAll("–", "-");
  const group = (head: string[], rows: string[][], y?: number) =>
    autoTable(pdf, {
      startY: y,
      head: [head],
      body: rows.map((row) => row.map(clean)),
      theme: "striped",
      headStyles: { fillColor: [41, 71, 202] },
      styles: { fontSize: 10, cellPadding: 3 },
      rowPageBreak: "avoid",
    });
  pdf.setTextColor(26, 52, 150).setFontSize(19).text(shop.slice(0, 50), 14, 19);
  pdf
    .setFontSize(11)
    .setTextColor(30, 44, 68)
    .text(contact.slice(0, 80), 14, 28)
    .text(customer.slice(0, 70), 14, 39)
    .text("Account statement  |  " + clean(period), 14, 46);
  group(["Product", "Volume", "Rate", "Amount"], summary, 54);
  group(["Account", "Amount"], totals);
  if (history.length) group(history[0], history.slice(1));
  for (let i = 1; i <= pdf.getNumberOfPages(); i++)
    pdf
      .setPage(i)
      .setFontSize(9)
      .text(
        "DairyLedger   /   " + i + " of " + pdf.getNumberOfPages(),
        14,
        292,
      );
  pdf.save("DairyLedger-" + period.replace(/[^a-z0-9]+/gi, "-") + ".pdf");
}
