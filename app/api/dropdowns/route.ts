import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { hasPermission } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { loadList } from "@/lib/dropdowns";

/**
 * GET /api/dropdowns        → active values (any signed-in user, for forms/filters)
 * GET /api/dropdowns?all=1  → + inactive values + lead counts (needs dropdowns.manage)
 */
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.status !== "ACTIVE") {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const url = new URL(req.url);
    const wantAll = url.searchParams.get("all") === "1";

    if (wantAll && !(await hasPermission(session, "dropdowns.manage"))) {
      await audit({
        action: "DROPDOWN_ACCESS_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        actor: { id: session.sub, email: session.email, role: session.role },
        entity: "Dropdown",
        details: { reason: "dropdowns.manage", view: "all" },
        request: req,
      });
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const [statuses, sources] = await Promise.all([
      loadList("status", wantAll),
      loadList("source", wantAll),
    ]);

    return NextResponse.json({ statuses, sources });
  } catch (error) {
    console.error("[dropdowns list]", error);
    await audit({
      action: "ERROR_DROPDOWN_LIST",
      category: "ERROR",
      result: "FAILURE",
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
