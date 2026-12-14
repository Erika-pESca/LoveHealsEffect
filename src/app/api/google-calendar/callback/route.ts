import { NextRequest, NextResponse } from "next/server";
import {
  exchangeGoogleCodeForTokens,
  getUserGoogleConnection,
  resolveRequestOrigin,
  saveUserGoogleConnection,
  syncGoogleCalendarForUser,
  verifyGoogleOAuthState,
} from "@/lib/google-calendar";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const origin = resolveRequestOrigin(req.url, req.headers);
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code") || "";
  const stateRaw = searchParams.get("state") || "";
  const oauthError = searchParams.get("error") || "";

  const state = verifyGoogleOAuthState(stateRaw);
  const fallbackReturn = state?.returnTo || "/paciente?tab=alertas";
  const sep = fallbackReturn.includes("?") ? "&" : "?";

  if (oauthError || !code || !state) {
    return NextResponse.redirect(
      new URL(
        `${fallbackReturn}${sep}gcal=${oauthError === "access_denied" ? "cancelled" : "error"}`,
        origin
      )
    );
  }

  try {
    const tokens = await exchangeGoogleCodeForTokens({ code, origin });
    const prev = await getUserGoogleConnection(state.userId);
    const refreshToken = tokens.refreshToken || prev.data.refreshToken || "";

    await saveUserGoogleConnection(state.userId, state.rol, {
      connected: Boolean(refreshToken || tokens.accessToken),
      googleEmail: tokens.email || prev.data.googleEmail || "",
      pilotStatus:
        prev.data.pilotStatus === "approved" ? "approved" : "requested",
      requestedEmail:
        tokens.email || prev.data.requestedEmail || prev.data.googleEmail || "",
      approvedAt: prev.data.approvedAt || new Date().toISOString(),
      refreshToken,
      accessToken: tokens.accessToken,
      expiresAt: Date.now() + tokens.expiresIn * 1000,
      dismissedPrompt: true,
      lastSyncError: "",
    });

    await syncGoogleCalendarForUser(state.userId, state.rol);

    return NextResponse.redirect(
      new URL(`${fallbackReturn}${sep}gcal=connected`, origin)
    );
  } catch (err: any) {
    const msg = encodeURIComponent(
      String(err?.message || "No se pudo conectar Google Calendar").slice(0, 120)
    );
    return NextResponse.redirect(
      new URL(`${fallbackReturn}${sep}gcal=error&gcalMsg=${msg}`, origin)
    );
  }
}
