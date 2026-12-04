"use client";

import writeExcelFile from "write-excel-file/browser";
import type { Report } from "@/lib/reports";

type Cell = { value: string | number; fontWeight?: "bold" } | null;

export async function downloadReportXlsx(report: Report, title: string) {
  const margin = report.sales > 0 ? (report.profit / report.sales) * 100 : 0;

  const t = (value: string | number, bold = false): Cell =>
    bold ? { value, fontWeight: "bold" } : { value };

  const summary: Cell[][] = [
    [t(title, true), null],
    [t(report.label), null],
    [null, null],
    [t("Sales (MVR)"), t(report.sales.toFixed(2))],
    [t("Discounts given (MVR)"), t(report.discount.toFixed(2))],
    [t("Profit (MVR)"), t(report.profit.toFixed(2))],
    [t("Margin (%)"), t(margin.toFixed(1))],
    [t("Invoices"), t(report.rows.length)],
  ];

  const headers = [
    "Invoice #",
    "Date",
    "Customer",
    "Items",
    "Sales (MVR)",
    "Discount (MVR)",
    "Profit (MVR)",
  ];
  const details: Cell[][] = [
    headers.map((h) => t(h, true)),
    ...report.rows.map((r) => [
      t(r.invoice_no),
      t(r.date),
      t(r.customer_name),
      t(r.items),
      t(r.sales),
      t(r.discount),
      t(r.profit),
    ]),
  ];

  await writeExcelFile([
    { data: summary, sheet: "Summary", columns: [{ width: 24 }, { width: 18 }] },
    {
      data: details,
      sheet: "Invoices",
      columns: [10, 12, 20, 40, 12, 14, 12].map((width) => ({ width })),
      stickyRowsCount: 1,
    },
  ]).toFile(`etronic-report-${report.filenamePart}.xlsx`);
}
