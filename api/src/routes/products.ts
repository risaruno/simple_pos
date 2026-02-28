import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../supabase.js";

const productPayloadSchema = z.object({
  productCode: z.string().min(1),
  category: z.string().min(1),
  subCategory: z.string().min(1),
  displayName: z.string().min(1),
  unitType: z.string().min(1),
  netWeight: z.string().min(1),
  storageType: z.string().min(1),
  originCountry: z.string().min(1),
  buyPrice: z.number().nonnegative().optional(),
  marginPercent: z.number().nonnegative().optional(),
  barcode: z.string().optional(),
  hsCode: z.string().optional(),
  remarks: z.string().optional(),
  names: z.object({
    kr: z.string().optional(),
    en: z.string().optional(),
    id: z.string().optional()
  })
});

const router = Router();

function calculateSellPrice(buyPrice?: number, marginPercent?: number): number | null {
  if (buyPrice == null || marginPercent == null) {
    return null;
  }

  const computed = buyPrice * (1 + marginPercent / 100);
  return Number(computed.toFixed(2));
}

router.get("/", async (_request, response) => {
  const { data, error } = await supabaseAdmin
    .from("product_view")
    .select("*")
    .order("product_code");

  if (error) {
    response.status(500).json({ error: error.message });
    return;
  }

  response.json(data ?? []);
});

router.post("/", async (request, response) => {
  const parsedPayload = productPayloadSchema.safeParse(request.body);

  if (!parsedPayload.success) {
    response.status(400).json({ error: parsedPayload.error.flatten() });
    return;
  }

  const payload = parsedPayload.data;
  const sellPrice = calculateSellPrice(payload.buyPrice, payload.marginPercent);
  const { data, error } = await supabaseAdmin.rpc("upsert_product_with_names", {
    p_product_code: payload.productCode,
    p_category_name: payload.category,
    p_sub_category_name: payload.subCategory,
    p_display_name: payload.displayName,
    p_unit_type: payload.unitType,
    p_net_weight: payload.netWeight,
    p_storage_type: payload.storageType,
    p_origin_country: payload.originCountry,
    p_buy_price: payload.buyPrice ?? null,
    p_base_price: sellPrice,
    p_margin_percent: payload.marginPercent ?? null,
    p_barcode: payload.barcode ?? null,
    p_hs_code: payload.hsCode ?? null,
    p_remarks: payload.remarks ?? null,
    p_name_kr: payload.names.kr ?? null,
    p_name_en: payload.names.en ?? null,
    p_name_id: payload.names.id ?? null
  });

  if (error) {
    response.status(500).json({ error: error.message });
    return;
  }

  response.status(201).json(data);
});

router.delete("/:productCode", async (request, response) => {
  const productCode = request.params.productCode;

  const { data, error } = await supabaseAdmin
    .from("products")
    .delete()
    .eq("product_code", productCode)
    .select("product_code")
    .maybeSingle();

  if (error) {
    response.status(500).json({ error: error.message });
    return;
  }

  if (!data) {
    response.status(404).json({ error: "Product not found" });
    return;
  }

  response.json({ success: true, productCode });
});

export default router;