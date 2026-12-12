import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY; // Publishable key(sb_publishable_...) 또는 anon key
export const supabase = url && key ? createClient(url, key) : null;
