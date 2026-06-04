import { supabase } from "./src/integrations/supabase/client";

async function test() {
  const result = await supabase
    .from("adherence_logs")
    .upsert([{ medicine_id: "1", scheduled_for: "2024-01-01", status: "taken", user_id: "u1" }]);
  console.log("Upsert result:", result);
}
test();
