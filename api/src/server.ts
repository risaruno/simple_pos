import cors from "cors";
import express from "express";
import { env } from "./config.js";
import { requirePartnerApiKey } from "./middleware/auth.js";
import importRouter from "./routes/import.js";
import inventoryRouter from "./routes/inventory.js";
import ordersRouter from "./routes/orders.js";
import productsRouter from "./routes/products.js";

const app = express();

app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json());

app.get("/health", (_request, response) => {
  response.json({ ok: true });
});

app.use("/api/v1", requirePartnerApiKey);
app.use("/api/v1/products", productsRouter);
app.use("/api/v1/inventory", inventoryRouter);
app.use("/api/v1/orders", ordersRouter);
app.use("/api/v1/import", importRouter);

app.listen(env.PORT, () => {
  console.log(`Partner API running on port ${env.PORT}`);
});