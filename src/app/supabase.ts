import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://dgofnzolczhznsonpnin.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRnb2Zuem9sY3poem5zb25wbmluIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU0ODAyNDYsImV4cCI6MjA5MTA1NjI0Nn0.yQJcb1Tdhn4EYiVigSWXSscDl3fK1gStDHQgVjcP2AQ';

export const supabase = createClient(supabaseUrl, supabaseKey);