import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../supabase.js";

const adjustmentSchema = z.object({
  productCode: z.string().min(1),
  quantityEaDelta: z.number().int(),
  quantityBoxDelta: z.number().int().default(0),
  reason: z.string().min(1),
  reference: z.string().optional()
});

const router = Router();

router.get("/balances", async (_request, response) => {
  const { data, error } = await supabaseAdmin
    .from("inventory_balances")
    .select("product_code, quantity_ea, quantity_box, updated_at")
    .order("product_code");

  if (error) {
    response.status(500).json({ error: error.message });
    return;
  }

  response.json(data ?? []);
});

router.post("/adjust", async (request, response) => {
  const parsedPayload = adjustmentSchema.safeParse(request.body);

  if (!parsedPayload.success) {
    response.status(400).json({ error: parsedPayload.error.flatten() });
    return;
  }

  const payload = parsedPayload.data;
  const { data, error } = await supabaseAdmin.rpc("apply_stock_adjustment", {
    p_product_code: payload.productCode,
    p_quantity_ea_delta: payload.quantityEaDelta,
    p_quantity_box_delta: payload.quantityBoxDelta,
    p_reason: payload.reason,
    p_reference: payload.reference ?? null
  });

  if (error) {
    response.status(500).json({ error: error.message });
    return;
  }

  response.status(201).json(data);
});

export default router;