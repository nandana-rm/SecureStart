import { createClient } from '@supabase/supabase-js';

// These will later be replaced by your actual .env variables
const supabaseUrl = 'https://your-project-url.supabase.co';
const supabaseKey = 'your-public-anon-key';

export const supabase = createClient(supabaseUrl, supabaseKey);

export async function signInWithGoogle() {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
  });
  
  if (error) {
    console.error('Error signing in:', error.message);
  }
  return data;
}