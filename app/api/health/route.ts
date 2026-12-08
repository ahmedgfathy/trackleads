import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Safe diagnostics for deployments. Reports which configuration is present
 * (booleans and hosts only — never values or credentials) plus a DB ping.
 */
export async function GET() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const authSecret = process.env.AUTH_SECRET ?? "";

  let dbHost = "";
  try {
    dbHost = databaseUrl ? new URL(databaseUrl).host : "";
  } catch {
    dbHost = "UNPARSEABLE";
  }

  let database: string;
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = "ok";
  } catch (error) {
    database = `error: ${error instanceof Error ? error.message.slice(0, 200) : "unknown"}`;
  }

  return NextResponse.json(
    {
      ok: database === "ok",
      env: {
        DATABASE_URL: databaseUrl ? `set (host: ${dbHost})` : "MISSING",
        AUTH_SECRET: authSecret ? "set" : "MISSING",
        RESEND_API_KEY: process.env.RESEND_API_KEY ? "set" : "not set (optional)",
      },
      database,
      node: process.version,
      time: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
