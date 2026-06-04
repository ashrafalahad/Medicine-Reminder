import { supabase } from "./src/integrations/supabase/client";

const channel = supabase.channel("test");
console.log(typeof channel.on);
console.log(typeof channel.subscribe);
