"use client";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;
/** The Supabase client, or null when the site isn't connected to an account service yet. */
export function getSupabase(): SupabaseClient | null {
  if (!url || !key) return null;
  return (client ??= createClient(url, key));
}
export const accountsConfigured = Boolean(url && key);

/** Mirrors the database rule: no emails, links or phone numbers in handles or posts. */
export function unsafeText(t: string): boolean {
  return /(@|https?:|www\.|\.(com|net|org|io|gg|me|co|us)\b|[0-9]{3}[-. )]*[0-9]{3}[-. ]*[0-9]{4})/i.test(t);
}
