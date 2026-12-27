/* HANI Loans Books – settings.
   Fill these two after creating the Supabase project (Project Settings → API).
   Both are public by design; NEVER put a secret key (Razorpay secret, Supabase service_role) here. */
window.HANI_CONFIG = {
  SUPABASE_URL: "",        // e.g. "https://abcdxyz.supabase.co"
  SUPABASE_ANON_KEY: "",   // the long "anon public" key
  GOOGLE_LOGIN: false      // true only after Google sign-in is set up in Supabase
};
