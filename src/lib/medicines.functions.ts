import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { chatJSON } from "./ai.server";

// ---------- Prescription scan ----------
const ScanInput = z.object({ imageBase64: z.string().min(50) });

export const scanPrescription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ScanInput.parse(d))
  .handler(async ({ data }) => {
    const dataUrl = data.imageBase64.startsWith("data:")
      ? data.imageBase64
      : `data:image/jpeg;base64,${data.imageBase64}`;

    const result = await chatJSON({
      model: "gemini-1.5-pro",
      messages: [
        {
          role: "system",
          content:
            "You are a strict clinical assistant that reads handwritten or printed prescription images and extracts structured medication data. Carefully perform OCR. If any text, dosage, or frequency is blurry, ambiguous, or illegible, you MUST NOT guess or hallucinate it—leave that field blank or omit the medicine entirely. You may correct obvious handwritten typos for known generic/brand names (e.g. Amoxcilin to Amoxicillin), but never invent dosages or durations. Translate foreign names into English. Always return strict JSON.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Please read the attached prescription and extract all medications. For each, infer dosage, frequency (in plain English: "once daily", "twice daily", "every 8 hours", "three times daily", etc.), duration, and special instructions. Expand clinical abbreviations: BID=twice daily, TID=three times daily, QID=four times daily, QD=once daily, QHS=at bedtime, PRN=as needed. 

Confidence score should be "high" for clearly legible items, "medium" for minor spelling/readability assumptions, and "low" for highly illegible scribbles.

Return ONLY JSON of the form:
{
  "medicines": [
    { "name": "string", "dosage": "string", "frequency": "string", "duration": "string", "instructions": "string", "confidence": "high|medium|low" }
  ],
  "needs_review": boolean,
  "warnings": ["string"]
}

If you cannot read the image or identify any drugs, return {"medicines":[], "needs_review": true, "warnings":["Unable to read or parse prescription clearly"]}.`,
            },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
    });

    return result as {
      medicines: Array<{
        name: string;
        dosage: string;
        frequency: string;
        duration: string;
        instructions: string;
        confidence: "high" | "medium" | "low";
      }>;
      needs_review: boolean;
      warnings?: string[];
    };
  });

// ---------- Drug info (cached) ----------
const InfoInput = z.object({ name: z.string().min(1).max(120) });

// Returns cached drug info ONLY (no AI call). Used to show data without auto-fetching.
export const getCachedDrugInfo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => InfoInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const key = data.name.trim().toLowerCase();
    const { data: cached } = await supabase
      .from("drug_info_cache")
      .select("*")
      .eq("drug_key", key)
      .maybeSingle();
    return cached ?? null;
  });

export const getDrugInfo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => InfoInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const key = data.name.trim().toLowerCase();

    const { data: cached } = await supabase
      .from("drug_info_cache")
      .select("*")
      .eq("drug_key", key)
      .maybeSingle();

    if (cached) return cached;

    const ai = await chatJSON({
      model: "google/gemini-3.5-flash",
      messages: [
        {
          role: "system",
          content:
            "You are an expert clinical pharmacist. Analyze the medication name and retrieve real, accurate, and patient-friendly safety details using standard clinical guidelines. Never diagnose. If the drug name is not real, or is unknown, write 'Unknown — consult your pharmacist'. Keep explanations extremely brief, short, and to the point (no more than 8-12 words each). Always speak based on established medical facts.",
        },
        {
          role: "user",
          content: `Drug: "${data.name}". Analyze this medicine and return JSON of the schema:
{
  "what_for": "one extremely short sentence (under 10 words) stating what this drug is used for",
  "how_it_works": "one extremely short sentence (under 10 words) explaining its mechanism of action",
  "common_side_effects": ["very brief side effect 1", "very brief side effect 2", "very brief side effect 3"],
  "serious_side_effects": ["very brief serious side effect"],
  "missed_dose": "one very short sentence (under 12 words) instructions if missed",
  "interactions": ["one very short warning sentence"],
  "pregnancy_warning": "one very short safety guideline sentence (under 12 words)"
}`,
        },
      ],
    });

    const row = {
      drug_key: key,
      drug_name: data.name,
      what_for: ai.what_for ?? null,
      how_it_works: ai.how_it_works ?? null,
      common_side_effects: ai.common_side_effects ?? [],
      serious_side_effects: ai.serious_side_effects ?? [],
      missed_dose: ai.missed_dose ?? null,
      interactions: ai.interactions ?? [],
      pregnancy_warning: ai.pregnancy_warning ?? null,
      source: "AI_generated",
    };

    // Best-effort cache (ignore conflict)
    await supabase.from("drug_info_cache").upsert(row, { onConflict: "drug_key" });
    return row;
  });

// ---------- Identify any medicine from a photo (pill, box, bottle, label) ----------
const IdInput = z.object({ imageBase64: z.string().min(50) });

export const identifyMedicine = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => IdInput.parse(d))
  .handler(async ({ data }) => {
    const dataUrl = data.imageBase64.startsWith("data:")
      ? data.imageBase64
      : `data:image/jpeg;base64,${data.imageBase64}`;

    const ai = await chatJSON({
      model: "google/gemini-3.5-flash",
      messages: [
        {
          role: "system",
          content:
            "You are a strict clinical pharmacist. Identify a medicine from a photo of a pill, blister pack, box, bottle, or label. If the image is blurry, ambiguous, or does not clearly show an identifiable medicine, you MUST set confidence to 'low' and you MUST NOT guess or hallucinate the name, strength, or effects. Keep explanations extremely brief, short, and to the point (no more than 8-12 words per line). Return strict JSON. Never diagnose.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Identify the medicine in this photo. If you cannot identify with reasonable confidence, set confidence to "low" and explain why in 'note'. Return ONLY JSON:
{
  "name": "Brand or generic name (best guess)",
  "generic_name": "Active ingredient",
  "strength": "e.g. 500 mg, 10 mg/5 mL",
  "form": "tablet | capsule | syrup | injection | cream | other",
  "what_for": "one extremely short sentence — what it treats (under 10 words)",
  "how_it_works": "one extremely short sentence explaining how it works (under 10 words)",
  "common_side_effects": ["short side effect 1","short side effect 2","short side effect 3"],
  "serious_side_effects": ["short serious side effect"],
  "interactions": ["one very short warning sentence"],
  "missed_dose": "one very short sentence (under 12 words)",
  "pregnancy_warning": "one very short sentence (under 12 words)",
  "confidence": "high|medium|low",
  "note": "string"
}`,
            },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
    });

    return ai as {
      name: string;
      generic_name?: string;
      strength?: string;
      form?: string;
      what_for?: string;
      how_it_works?: string;
      common_side_effects?: string[];
      serious_side_effects?: string[];
      interactions?: string[];
      missed_dose?: string;
      pregnancy_warning?: string;
      confidence: "high" | "medium" | "low";
      note?: string;
    };
  });
