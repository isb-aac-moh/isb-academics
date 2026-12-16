import { COLOR, FONT } from "../../lib/theme";
import { UNDERGRAD_FIELDS, WORK_EX_DOMAINS, WORK_EX_ROLES } from "../../lib/options";
import type { StudentAcademicProfile, GatingCoreCourse, Course } from "../../types";

interface Props {
  profile: StudentAcademicProfile;
  save: (updates: Partial<StudentAcademicProfile>) => void;
  gatingCourses: GatingCoreCourse[];
  courses: Course[]; // the student's batch catalogue; Flexi Core options come from it
}

// Flexi Core choices for a term: the batch's non-core courses in that term, so each batch gets its own.
const flexiOptions = (courses: Course[], term: string) =>
  courses
    .filter((c) => c.term === term && !c.is_core)
    .map((c) => ({ code: c.code, label: c.name.replace(/\s*\(Flexi Core\)\s*$/, "") }));

const CONVERTED_FIELD: Record<"completed_term2_flexi" | "completed_term3_flexi", "term2_converted_elective" | "term3_converted_elective"> = {
  completed_term2_flexi: "term2_converted_elective",
  completed_term3_flexi: "term3_converted_elective",
};

// ISB only lets a student take one Business Analytics variant — picking both would
// be an invalid Term 3 Flexi Core plan even though the total-picks cap allows it.
const BUSINESS_ANALYTICS_CODES = new Set(["BACF2", "BANM2"]);

export default function StepBackground({ profile, save, gatingCourses, courses }: Props) {
  const term2Options = flexiOptions(courses, "Term 2");
  const term3Options = flexiOptions(courses, "Term 3");
  function toggle(list: string[], code: string, field: "completed_term2_flexi" | "completed_term3_flexi") {
    const convertedField = CONVERTED_FIELD[field];
    if (list.includes(code)) {
      const next = list.filter((c) => c !== code);
      const updates: Partial<StudentAcademicProfile> = { [field]: next };
      // Dropping below 3 picks means the mandatory-conversion rule no longer applies —
      // clear the mark whether or not the removed course was the one converted.
      if (next.length < 3) updates[convertedField] = null;
      save(updates);
      return;
    }
    if (list.length >= 3) return; // ISB caps Flexi Core picks at 3 per term (min 2, max 3)
    if (BUSINESS_ANALYTICS_CODES.has(code) && list.some((c) => BUSINESS_ANALYTICS_CODES.has(c))) return;
    save({ [field]: [...list, code] } as Partial<StudentAcademicProfile>);
  }

  return (
    <div className="space-y-8">
      <div>
        <p style={{ fontFamily: FONT.serif, fontSize: 15, color: COLOR.ink2, marginBottom: 20, lineHeight: 1.6 }}>
          A little about you first — this shapes how we read your credit progress later, nothing more.
        </p>
        <BackgroundFields profile={profile} save={save} />
        <label className="flex items-start gap-2" style={{ marginTop: 16, fontSize: 13, fontFamily: FONT.sans, color: COLOR.ink2, maxWidth: 640 }}>
          <input type="checkbox" checked={profile.share_bid_results === true} onChange={(e) => save({ share_bid_results: e.target.checked })} style={{ marginTop: 3 }} />
          <span>Let future batches see what I paid for courses as part of a range (only shown when 5 or more people shared; never my name).</span>
        </label>
      </div>

      <div>
        <p style={{ fontSize: 13, fontWeight: 700, color: COLOR.ink, fontFamily: FONT.sans, marginBottom: 4 }}>
          Term 2 Flexi Core — which did you take?
        </p>
        <p style={{ fontSize: 12, color: COLOR.ink3, fontFamily: FONT.sans, marginBottom: 10 }}>
          Pick 2 (required, no credit) or 3 — the 3rd is mandatorily converted to an elective and is the only one that counts toward your 18 elective credits / concentration.
        </p>
        <div className="flex flex-wrap gap-2">
          {term2Options.map((o) => (
            <Chip
              key={o.code}
              active={profile.completed_term2_flexi.includes(o.code)}
              disabled={profile.completed_term2_flexi.length >= 3 && !profile.completed_term2_flexi.includes(o.code)}
              onClick={() => toggle(profile.completed_term2_flexi, o.code, "completed_term2_flexi")}
              label={o.label}
            />
          ))}
        </div>
        <ConvertedElectivePicker
          codes={profile.completed_term2_flexi}
          options={term2Options}
          value={profile.term2_converted_elective}
          onChange={(code) => save({ term2_converted_elective: code })}
        />
      </div>

      <div>
        <p style={{ fontSize: 13, fontWeight: 700, color: COLOR.ink, fontFamily: FONT.sans, marginBottom: 4 }}>
          Term 3 Flexi Core — which did you take?
        </p>
        <p style={{ fontSize: 12, color: COLOR.ink3, fontFamily: FONT.sans, marginBottom: 10 }}>
          Pick 2 (required, no credit) or 3 — the 3rd is mandatorily converted to an elective and is the only one that counts toward your 18 elective credits / concentration.
          Only one Business Analytics variant is realistic — ISB only lets you take one of the two.
        </p>
        <div className="flex flex-wrap gap-2">
          {term3Options.map((o) => (
            <Chip
              key={o.code}
              active={profile.completed_term3_flexi.includes(o.code)}
              disabled={
                !profile.completed_term3_flexi.includes(o.code) &&
                (profile.completed_term3_flexi.length >= 3 ||
                  (BUSINESS_ANALYTICS_CODES.has(o.code) && profile.completed_term3_flexi.some((c) => BUSINESS_ANALYTICS_CODES.has(c))))
              }
              onClick={() => toggle(profile.completed_term3_flexi, o.code, "completed_term3_flexi")}
              label={o.label}
            />
          ))}
        </div>
        <ConvertedElectivePicker
          codes={profile.completed_term3_flexi}
          options={term3Options}
          value={profile.term3_converted_elective}
          onChange={(code) => save({ term3_converted_elective: code })}
        />
      </div>

      <div>
        <p style={{ fontSize: 13, fontWeight: 700, color: COLOR.ink, fontFamily: FONT.sans, marginBottom: 4 }}>
          Failed any of these core courses?
        </p>
        <p style={{ fontSize: 12, color: COLOR.ink3, fontFamily: FONT.sans, marginBottom: 10 }}>
          An F here permanently blocks the matching concentration — worth knowing before you pick a target.
        </p>
        <div className="flex flex-wrap gap-2">
          {gatingCourses.map((g) => {
            const checked = profile.failed_gating_courses.includes(g.id);
            return (
              <button
                key={g.id}
                onClick={() => {
                  const next = checked ? profile.failed_gating_courses.filter((id) => id !== g.id) : [...profile.failed_gating_courses, g.id];
                  save({ failed_gating_courses: next });
                }}
                style={{
                  padding: "6px 12px", borderRadius: 8, fontSize: 12, fontWeight: 600, fontFamily: FONT.sans,
                  border: `1px solid ${checked ? COLOR.red : COLOR.border}`,
                  background: checked ? COLOR.redTint : COLOR.surface,
                  color: checked ? COLOR.red : COLOR.ink2, cursor: "pointer",
                }}
              >
                {g.name} <span style={{ opacity: 0.7 }}>({g.term})</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Undergrad field, work-ex domain and role. Also used by first-sign-in onboarding. */
export function BackgroundFields({ profile, save }: Pick<Props, "profile" | "save">) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <Field label="Undergrad field">
        <select aria-label="Undergrad field" style={inputStyle} value={profile.undergrad_field} onChange={(e) => save({ undergrad_field: e.target.value })}>
          <option value="">Select…</option>
          {UNDERGRAD_FIELDS.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
      </Field>
      <Field label="Pre-ISB work-ex domain">
        <select aria-label="Pre-ISB work-ex domain" style={inputStyle} value={profile.work_ex_domain} onChange={(e) => save({ work_ex_domain: e.target.value })}>
          <option value="">Select…</option>
          {WORK_EX_DOMAINS.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
      </Field>
      <Field label="Your role / function in that domain">
        <select aria-label="Your role or function in that domain" style={inputStyle} value={profile.work_ex_role} onChange={(e) => save({ work_ex_role: e.target.value })}>
          <option value="">Select…</option>
          {WORK_EX_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </Field>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p style={{ fontSize: 11, fontWeight: 700, color: COLOR.ink3, fontFamily: FONT.sans, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>{label}</p>
      {children}
    </div>
  );
}

function Chip({ active, disabled, onClick, label }: { active: boolean; disabled?: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: "7px 13px", borderRadius: 8, fontSize: 12.5, fontWeight: 600, fontFamily: FONT.sans, cursor: disabled ? "default" : "pointer",
        border: `1px solid ${active ? COLOR.navyHero : COLOR.border}`, background: active ? COLOR.navyHero : COLOR.surface, color: active ? "#fff" : COLOR.ink2,
        maxWidth: "100%", whiteSpace: "normal", textAlign: "left", wordBreak: "break-word",
        opacity: disabled ? 0.4 : 1,
      }}
    >
      {label}
    </button>
  );
}

/** Shown once a student has picked 3 Flexi courses in a term — they must say which one is the mandatory conversion to elective. */
function ConvertedElectivePicker({
  codes, options, value, onChange,
}: {
  codes: string[]; options: readonly { code: string; label: string }[]; value: string | null; onChange: (code: string) => void;
}) {
  if (codes.length < 3) return null;
  const picked = options.filter((o) => codes.includes(o.code));
  return (
    <div style={{ marginTop: 10, padding: "10px 12px", borderRadius: 9, background: COLOR.amberTint }}>
      <p style={{ fontSize: 12, fontWeight: 700, color: "#8B5E00", fontFamily: FONT.sans, marginBottom: 8 }}>
        You picked 3 — which one converts to an elective?
      </p>
      <div className="flex flex-wrap gap-2">
        {picked.map((o) => (
          <Chip key={o.code} active={value === o.code} onClick={() => onChange(o.code)} label={o.label} />
        ))}
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%", padding: "10px 12px", borderRadius: 9, border: `1px solid ${COLOR.border}`,
  fontSize: 13, fontFamily: FONT.sans, color: COLOR.ink, background: COLOR.surface, outline: "none",
};
