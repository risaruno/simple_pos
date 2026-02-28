import type { NextFunction, Request, Response } from "express";
import { env } from "../config.js";

export function requirePartnerApiKey(
  request: Request,
  response: Response,
  next: NextFunction
) {
  const providedKey = request.header("x-partner-api-key");
  if (!providedKey || providedKey !== env.PARTNER_API_KEY) {
    response.status(401).json({ error: "Unauthorized" });
    return;
  }

  next();
}