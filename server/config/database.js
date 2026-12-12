const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

function createSupabaseWrapper() {
  if (supabaseUrl && supabaseKey) {
    return createClient(supabaseUrl, supabaseKey);
  }

  return {
    from() {
      throw new Error('SUPABASE_URL dan SUPABASE_ANON_KEY belum dikonfigurasi di .env');
    },
  };
}

const supabase = createSupabaseWrapper();

module.exports = supabase;
