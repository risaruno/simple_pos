import { Router } from "express";
import { parse } from "csv-parse/sync";
import { supabaseAdmin } from "../supabase.js";

type ImportRow = {
  "Product ID": string;
  Category: string;
  "Sub-Category": string;
  "Product Name (KR)"?: string;
  "Product Name (EN)"?: string;
  "Product Name (ID)"?: string;
  "Display Name"?: string;
  "Net Weight": string;
  "Unit Type": string;
  "Purchase Cost / Box"?: string;
  "Cost / Unit"?: string;
  "WH Retail Price / Unit"?: string;
  "Margin %"?: string;
  "Stock (Box)"?: string;
  "Current Stock (EA)"?: string;
  "Storage Type": string;
  "Origin Country": string;
  Barcode?: string;
  "HS Code"?: string;
  Remarks?: string;
};

const router = Router();

function parseMoney(value: string | undefined): number | null {
  if (!value) {
    return null;
  }

  const parsed = Number(value.replace(/,/g, "").trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function parsePercent(value: string | undefined): number | null {
  if (!value) {
    return null;
  }

  const parsed = Number(value.replace("%", "").trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function calculateSellPrice(buyPrice: number | null, marginPercent: number | null): number | null {
  if (buyPrice == null || marginPercent == null) {
    return null;
  }

  const computed = buyPrice * (1 + marginPercent / 100);
  return Number(computed.toFixed(2));
}

router.post("/csv", async (request, response) => {
  const csvText = String(request.body?.csv ?? "");

  if (!csvText.trim()) {
    response.status(400).json({ error: "csv field is required" });
    return;
  }

  const rows = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    trim: true
  }) as ImportRow[];

  const results: unknown[] = [];

  for (const row of rows) {
    const buyPrice = parseMoney(row["Cost / Unit"]) ?? parseMoney(row["Purchase Cost / Box"]);
    const marginPercent = parsePercent(row["Margin %"]);
    const sellPrice = calculateSellPrice(buyPrice, marginPercent);

    const { data: productData, error: productError } = await supabaseAdmin.rpc(
      "upsert_product_with_names",
      {
        p_product_code: row["Product ID"],
        p_category_name: row.Category,
        p_sub_category_name: row["Sub-Category"],
        p_display_name: row["Display Name"] || row["Product Name (EN)"] || row["Product Name (KR)"] || row["Product ID"],
        p_unit_type: row["Unit Type"],
        p_net_weight: row["Net Weight"],
        p_storage_type: row["Storage Type"],
        p_origin_country: row["Origin Country"],
        p_buy_price: buyPrice,
        p_base_price: sellPrice,
        p_margin_percent: marginPercent,
        p_barcode: row.Barcode || null,
        p_hs_code: row["HS Code"] || null,
        p_remarks: row.Remarks || null,
        p_name_kr: row["Product Name (KR)"] || null,
        p_name_en: row["Product Name (EN)"] || null,
        p_name_id: row["Product Name (ID)"] || null
      }
    );

    if (productError) {
      response.status(500).json({ error: productError.message, row });
      return;
    }

    const stockEa = Number(row["Current Stock (EA)"] ?? 0);
    const stockBox = Number(row["Stock (Box)"] ?? 0);

    if (stockEa !== 0 || stockBox !== 0) {
      const { error: stockError } = await supabaseAdmin.rpc("apply_stock_adjustment", {
        p_product_code: row["Product ID"],
        p_quantity_ea_delta: stockEa,
        p_quantity_box_delta: stockBox,
        p_reason: "CSV import",
        p_reference: "initial_import"
      });

      if (stockError) {
        response.status(500).json({ error: stockError.message, row });
        return;
      }
    }

    results.push(productData);
  }

  response.status(201).json({ count: results.length, items: results });
});

export default router;