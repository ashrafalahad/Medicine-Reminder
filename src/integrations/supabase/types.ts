export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      adherence_logs: {
        Row: {
          created_at: string;
          id: string;
          medicine_id: string;
          scheduled_for: string;
          skip_reason: string | null;
          status: string;
          taken_at: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          medicine_id: string;
          scheduled_for: string;
          skip_reason?: string | null;
          status: string;
          taken_at?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          medicine_id?: string;
          scheduled_for?: string;
          skip_reason?: string | null;
          status?: string;
          taken_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "adherence_logs_medicine_id_fkey";
            columns: ["medicine_id"];
            isOneToOne: false;
            referencedRelation: "medicines";
            referencedColumns: ["id"];
          },
        ];
      };
      doctors: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          notes: string | null;
          phone: string | null;
          specialty: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          notes?: string | null;
          phone?: string | null;
          specialty?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          notes?: string | null;
          phone?: string | null;
          specialty?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      drug_info_cache: {
        Row: {
          common_side_effects: string[] | null;
          drug_key: string;
          drug_name: string;
          how_it_works: string | null;
          interactions: string[] | null;
          missed_dose: string | null;
          pregnancy_warning: string | null;
          serious_side_effects: string[] | null;
          source: string | null;
          updated_at: string;
          what_for: string | null;
        };
        Insert: {
          common_side_effects?: string[] | null;
          drug_key: string;
          drug_name: string;
          how_it_works?: string | null;
          interactions?: string[] | null;
          missed_dose?: string | null;
          pregnancy_warning?: string | null;
          serious_side_effects?: string[] | null;
          source?: string | null;
          updated_at?: string;
          what_for?: string | null;
        };
        Update: {
          common_side_effects?: string[] | null;
          drug_key?: string;
          drug_name?: string;
          how_it_works?: string | null;
          interactions?: string[] | null;
          missed_dose?: string | null;
          pregnancy_warning?: string | null;
          serious_side_effects?: string[] | null;
          source?: string | null;
          updated_at?: string;
          what_for?: string | null;
        };
        Relationships: [];
      };
      medicines: {
        Row: {
          created_at: string;
          days_of_week: number[] | null;
          dosage: string;
          drug_key: string | null;
          end_date: string | null;
          form: string | null;
          frequency_type: string;
          id: string;
          instructions: string | null;
          is_active: boolean;
          name: string;
          notes: string | null;
          pill_color: string | null;
          prescription_image_url: string | null;
          reason: string | null;
          start_date: string;
          times: string[];
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          days_of_week?: number[] | null;
          dosage: string;
          drug_key?: string | null;
          end_date?: string | null;
          form?: string | null;
          frequency_type?: string;
          id?: string;
          instructions?: string | null;
          is_active?: boolean;
          name: string;
          notes?: string | null;
          pill_color?: string | null;
          prescription_image_url?: string | null;
          reason?: string | null;
          start_date?: string;
          times?: string[];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          days_of_week?: number[] | null;
          dosage?: string;
          drug_key?: string | null;
          end_date?: string | null;
          form?: string | null;
          frequency_type?: string;
          id?: string;
          instructions?: string | null;
          is_active?: boolean;
          name?: string;
          notes?: string | null;
          pill_color?: string | null;
          prescription_image_url?: string | null;
          reason?: string | null;
          start_date?: string;
          times?: string[];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          disclaimer_accepted_at: string | null;
          display_name: string | null;
          doctor_name: string | null;
          doctor_phone: string | null;
          id: string;
          pharmacy_contact: string | null;
          quiet_hours_end: string | null;
          quiet_hours_start: string | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          disclaimer_accepted_at?: string | null;
          display_name?: string | null;
          doctor_name?: string | null;
          doctor_phone?: string | null;
          id: string;
          pharmacy_contact?: string | null;
          quiet_hours_end?: string | null;
          quiet_hours_start?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          disclaimer_accepted_at?: string | null;
          display_name?: string | null;
          doctor_name?: string | null;
          doctor_phone?: string | null;
          id?: string;
          pharmacy_contact?: string | null;
          quiet_hours_end?: string | null;
          quiet_hours_start?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
