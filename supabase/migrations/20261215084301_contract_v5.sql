-- Register contract siaset-v5: the answer options of 46 of the 56 multiple-choice questions (lesson
-- exercises and checks, plus the Tn5/Tn3 checkpoints) were rewritten so the right answer is not the
-- longest option and no option carries a reason the others lack. Option count, order and the correct
-- index of every question are unchanged, so saved answers still score. Changed question text changes
-- the lesson fingerprint. Same 20 lessons, 88 views.
-- siaset-v1 to v4 stay registered so operations already recorded under them keep a valid contract
-- reference. Values must match `npm run build:db2` output (supabase/seed.sql).
insert into private.contract_manifests (version, fingerprint, engine_sha256)
values ('siaset-v5', '948562e856f399c5b970b01946a72c8690a4f24a453385e9be2776c4baaee2da', '4020c786c78ac56e3a9fc7933c57710df241d94505945f7038a7fef9afcac2a5')
on conflict do nothing;
