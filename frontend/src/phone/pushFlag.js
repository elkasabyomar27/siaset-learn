// Server push (true background streak reminders) is designed but not wired: see supabase/README.md,
// "Streak reminders (push)". Keep this off until the migration, the VAPID secrets, the edge function and the
// schedule are in place. While it is off the app only shows reminders when it is opened or resumed.
export const SERVER_PUSH = false;
