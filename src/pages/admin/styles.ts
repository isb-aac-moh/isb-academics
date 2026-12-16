import type { CSSProperties } from "react";
import { COLOR, FONT } from "../../lib/theme";

// Shared look for the Batches, Term setup, Import and Team tabs, matching AdminPage's panels.

export const panel: CSSProperties = { padding: 16, borderRadius: 10, background: COLOR.surface, border: `1px solid ${COLOR.borderLight}`, marginBottom: 20 };
export const input: CSSProperties = { padding: "7px 10px", borderRadius: 7, border: `1px solid ${COLOR.border}`, fontSize: 13, fontFamily: FONT.sans, background: "#fff", width: "100%" };
export const cell: CSSProperties = { padding: "6px 8px", fontSize: 12.5, fontFamily: FONT.sans, color: COLOR.ink2, borderBottom: `1px solid ${COLOR.borderLight}`, textAlign: "left", verticalAlign: "top" };
export const head: CSSProperties = { ...cell, fontWeight: 700, color: COLOR.ink, fontSize: 11.5 };
