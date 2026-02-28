import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../supabase.js";

const orderSchema = z.object({
  orderNumber: z.string().min(1),
  paymentMethod: z.enum(["cash", "card", "transfer"]),
  paidAmount: z.number().nonnegative(),
  cashierName: z.string().min(1),
  items: z
    .array(
      z.object({
        productCode: z.string().min(1),
        quantityEa: z.number().int().positive(),
        unitPrice: z.number().nonnegative()
      })
    )
    .min(1)
});

const router = Router();

router.get("/:orderNumber", async (request, response) => {
  const orderNumber = request.params.orderNumber;

  const { data, error } = await supabaseAdmin
    .from("sales_order_detail_view")
    .select("*")
    .eq("order_number", orderNumber)
    .maybeSingle();

  if (error) {
    response.status(500).json({ error: error.message });
    return;
  }

  if (!data) {
    response.status(404).json({ error: "Order not found" });
    return;
  }

  response.json(data);
});

router.post("/", async (request, response) => {
  const parsedPayload = orderSchema.safeParse(request.body);

  if (!parsedPayload.success) {
    response.status(400).json({ error: parsedPayload.error.flatten() });
    return;
  }

  const payload = parsedPayload.data;
  const { data, error } = await supabaseAdmin.rpc("create_pos_order", {
    p_order_number: payload.orderNumber,
    p_payment_method: payload.paymentMethod,
    p_paid_amount: payload.paidAmount,
    p_cashier_name: payload.cashierName,
    p_items: payload.items
  });

  if (error) {
    response.status(500).json({ error: error.message });
    return;
  }

  response.status(201).json(data);
});

export default router;