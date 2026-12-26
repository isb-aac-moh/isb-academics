-- Electives ASA dropped for low demand after Phase 1 bidding, from its "Bidding Update"
-- emails: Block Week 1 and 2 (2026-07-23), Term 4 (2026-08-12), Term 5 (2026-09-18) and
-- Term 6 (2026-11-10). Checked on 2026-12-25 against Registro's later seat lists for those
-- rounds: none came back. BPEX, switched on again in 20260911124637, is one of them.
--
-- Soft-disabled, never deleted: bids, enrolments, outlines and grading profiles stay, and a
-- course can be switched back on from Admin → Courses. Safe to rerun.

update public.courses set is_active = false
where cohort_id = 'pgp-2027-mohali'
  and code in (
    'CERP',                                                                          -- Block Week 1
    'AIMO', 'DIPP', 'FRDI', 'SEED3',                                                 -- Block Week 2
    'INEC', 'INVT', 'OPFR',                                                          -- Term 4
    'LOES', 'SMTD',                                                                  -- Term 5
    'AMCS', 'ARDA', 'BPEX', 'COEN', 'FINB', 'PMGT', 'RDFV', 'REMA', 'RMPL'           -- Term 6
  );
