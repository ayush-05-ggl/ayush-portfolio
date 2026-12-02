
import { GoogleGenAI } from "@google/genai";
import { PORTFOLIO_KNOWLEDGE } from "./portfolioKnowledge.js";
import {
  verifyTurnstile,
  checkUsageLimits,
  getVisitorIP,
} from "./security.js";

const MODEL = "gemini-3.5-flash-lite";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      error: "Method not allowed",
    });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: "AI service is not configured.",
    });
  }

  const { message } = req.body ?? {};

  if (
    typeof message !== "string" ||
    !message.trim() ||
    message.length > 1000
  ) {
    return res.status(400).json({
      error: "Message must contain 1–1000 characters.",
    });
  }


const { turnstileToken } = req.body ?? {};
const ip = getVisitorIP(req);

try {
  const verified = await verifyTurnstile(
    turnstileToken,
    ip
  );

  if (!verified) {
    return res.status(403).json({
      error: "Security verification failed. Please retry.",
    });
  }

  const usage = await checkUsageLimits(ip);

  if (!usage.allowed) {
    return res.status(429).json({
      error: usage.reason,
    });
  }
} catch (error) {
  console.error("Security service unavailable:", error.name);

  return res.status(503).json({
    error: "Security verification is temporarily unavailable.",
  });
}


  try {
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: message.trim(),
      config: {
        systemInstruction: PORTFOLIO_KNOWLEDGE,
        temperature: 0.3,
        maxOutputTokens: 500,
      },
    });

    return res.status(200).json({
      reply:
        response.text?.trim() ||
        "I couldn't generate a response. Please try again.",
    });
  } catch (error) {
    console.error("Gemini request failed:", {
      status: error.status,
      name: error.name,
    });

    if (error.status === 429) {
      return res.status(429).json({
        error:
          "The AI assistant has reached its usage limit. Please try again later.",
      });
    }

    return res.status(502).json({
      error: "The AI assistant is temporarily unavailable.",
    });
  }
}
