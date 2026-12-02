
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

// ==========================================
// REDIS CONFIGURATION
// ==========================================

const redis = Redis.fromEnv();

const visitorLimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(5, "1 m"),
  prefix: "spacefolio:visitor",
  timeout: 0,
});

const globalDailyLimit = new Ratelimit({
  redis,
  limiter: Ratelimit.fixedWindow(200, "1 d"),
  prefix: "spacefolio:daily",
  timeout: 0,
});

// ==========================================
// VISITOR IP
// ==========================================

export function getVisitorIP(req) {
  const ip = req.headers["x-vercel-forwarded-for"];

  if (typeof ip === "string" && ip.trim()) {
    return ip.split(",")[0].trim();
  }

  return req.socket?.remoteAddress || "unknown";
}

// ==========================================
// CLOUDFLARE TURNSTILE VERIFICATION
// ==========================================

export async function verifyTurnstile(token, ip) {
  const secret = process.env.TURNSTILE_SECRET_KEY;

  const TEST_SECRET =
    "1x0000000000000000000000000000000AA";

  const isTestSecret = secret === TEST_SECRET;

  const isDeployed =
  process.env.VERCEL_ENV === "production" ||
  process.env.VERCEL_ENV === "preview" ||
  process.env.VERCEL_TARGET_ENV === "production" ||
  process.env.VERCEL_TARGET_ENV === "preview";

  const isLocalTest =
  process.env.TURNSTILE_LOCAL_TEST === "true" &&
  !isDeployed &&
  isTestSecret;

  if (
    !secret ||
    typeof token !== "string" ||
    !token ||
    token.length > 2048
  ) {
    return false;
  }

  // Never accept test credentials in deployed environments.
  if (isTestSecret && !isLocalTest) {
    console.error("Turnstile test credentials rejected.");
    return false;
  }

  const form = new URLSearchParams({
    secret,
    response: token,
  });

  if (ip && ip !== "unknown") {
    form.set("remoteip", ip);
  }

  const response = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) {
    return false;
  }

  const result = await response.json();

  console.log("Turnstile verification:", {
    success: result.success,
    hostname: result.hostname,
    action: result.action,
    errorCodes: result["error-codes"],
    isLocalTest,
  });

  if (result.success !== true) {
    return false;
  }

  // Cloudflare test responses use dummy metadata.
  // Only relax metadata validation in explicit local test mode.
  if (isLocalTest) {
    console.log("Turnstile local test verification passed.");
    return true;
  }

  // ==========================================
  // STRICT PRODUCTION VERIFICATION
  // ==========================================

  const allowedHostnames = (
    process.env.TURNSTILE_ALLOWED_HOSTNAMES ||
    "ayushportfolio-tau.vercel.app"
  )
    .split(",")
    .map((hostname) => hostname.trim())
    .filter(Boolean);

  return (
    result.action === "portfolio-chat" &&
    allowedHostnames.includes(result.hostname)
  );
}

// ==========================================
// REDIS RATE LIMITING
// ==========================================

export async function checkUsageLimits(ip) {
  const visitor = await visitorLimit.limit(ip);

  if (!visitor.success) {
    return {
      allowed: false,
      reason: "Too many requests. Please wait a minute.",
    };
  }

  const global = await globalDailyLimit.limit("all-visitors");

  if (!global.success) {
    return {
      allowed: false,
      reason: "The AI assistant has reached its daily limit.",
    };
  }

  return {
    allowed: true,
  };
}
