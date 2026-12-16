import { COLOR, FONT } from "../lib/theme";

// Shown when the signed-in account matches no batch in the cohorts table, so a page never
// shows another batch's dates or points rules.
export default function NoCohortNotice() {
  return (
    <div style={{ maxWidth: 520, margin: "48px auto", padding: 20, borderRadius: 10, background: COLOR.surface, border: `1px solid ${COLOR.borderLight}` }}>
      <p style={{ fontSize: 15, fontWeight: 700, fontFamily: FONT.sans, color: COLOR.ink, marginBottom: 6 }}>Your batch isn't set up yet</p>
      <p style={{ fontSize: 13, fontFamily: FONT.sans, color: COLOR.ink2 }}>
        This page needs your batch's term dates and bidding rules. Ask AAC to add your batch, then reload.
      </p>
    </div>
  );
}
