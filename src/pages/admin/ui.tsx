import type { ReactNode } from "react";
import { COLOR, FONT } from "../../lib/theme";

// Small shared pieces for the Batches, Term setup, Import and Team tabs (styles in styles.ts).

export function Title({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <p style={{ fontSize: 13, fontWeight: 700, fontFamily: FONT.sans, color: COLOR.ink }}>{children}</p>
      {sub && <p style={{ fontSize: 11.5, color: COLOR.ink3, fontFamily: FONT.sans, marginTop: 3, maxWidth: 760 }}>{sub}</p>}
    </div>
  );
}

export function Button({ children, onClick, disabled, quiet }: { children: ReactNode; onClick: () => void; disabled?: boolean; quiet?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: "7px 14px", borderRadius: 7, fontSize: 12.5, fontWeight: 700, fontFamily: FONT.sans,
        border: quiet ? `1px solid ${COLOR.border}` : "none", background: quiet ? "#fff" : COLOR.navyHero,
        color: quiet ? COLOR.ink : "#fff", cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.6 : 1,
      }}
    >
      {children}
    </button>
  );
}

export function Note({ children, tone = "quiet" }: { children: ReactNode; tone?: "quiet" | "error" | "ok" }) {
  const color = tone === "error" ? COLOR.red : tone === "ok" ? COLOR.green : COLOR.ink3;
  return <p role={tone === "error" ? "alert" : undefined} style={{ fontSize: 12, fontFamily: FONT.sans, color, marginTop: 8 }}>{children}</p>;
}
