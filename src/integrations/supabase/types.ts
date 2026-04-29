export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      gapfill_sessions: {
        Row: {
          created_at: string
          id: string
          score: number | null
          user_id: string
          words_used: Json | null
        }
        Insert: {
          created_at?: string
          id?: string
          score?: number | null
          user_id: string
          words_used?: Json | null
        }
        Update: {
          created_at?: string
          id?: string
          score?: number | null
          user_id?: string
          words_used?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "gapfill_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          last_active: string | null
          learning_path: string | null
          name: string | null
          streak: number
          updated_at: string
          xp: number
        }
        Insert: {
          created_at?: string
          id: string
          last_active?: string | null
          learning_path?: string | null
          name?: string | null
          streak?: number
          updated_at?: string
          xp?: number
        }
        Update: {
          created_at?: string
          id?: string
          last_active?: string | null
          learning_path?: string | null
          name?: string | null
          streak?: number
          updated_at?: string
          xp?: number
        }
        Relationships: []
      }
      review_queue: {
        Row: {
          ease_factor: number
          id: string
          interval_days: number
          last_rating: number | null
          next_review_date: string
          repetitions: number
          updated_at: string
          user_id: string
          vocab_id: string
        }
        Insert: {
          ease_factor?: number
          id?: string
          interval_days?: number
          last_rating?: number | null
          next_review_date?: string
          repetitions?: number
          updated_at?: string
          user_id: string
          vocab_id: string
        }
        Update: {
          ease_factor?: number
          id?: string
          interval_days?: number
          last_rating?: number | null
          next_review_date?: string
          repetitions?: number
          updated_at?: string
          user_id?: string
          vocab_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_queue_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_queue_vocab_id_fkey"
            columns: ["vocab_id"]
            isOneToOne: false
            referencedRelation: "vocabulary_deck"
            referencedColumns: ["id"]
          },
        ]
      }
      roleplay_sessions: {
        Row: {
          ai_feedback: string | null
          conversation: Json | null
          created_at: string
          id: string
          scenario: string | null
          user_id: string
          words_used: Json | null
        }
        Insert: {
          ai_feedback?: string | null
          conversation?: Json | null
          created_at?: string
          id?: string
          scenario?: string | null
          user_id: string
          words_used?: Json | null
        }
        Update: {
          ai_feedback?: string | null
          conversation?: Json | null
          created_at?: string
          id?: string
          scenario?: string | null
          user_id?: string
          words_used?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "roleplay_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vocabulary_deck: {
        Row: {
          context_vn: string | null
          created_at: string
          example_en: string | null
          id: string
          image_prompt: string | null
          image_url: string | null
          ipa: string | null
          meaning_vn: string | null
          mnemonic_vi: string | null
          priority: boolean
          related_words: Json | null
          source: string | null
          topic: string | null
          user_id: string
          word: string
          word_type: string | null
        }
        Insert: {
          context_vn?: string | null
          created_at?: string
          example_en?: string | null
          id?: string
          image_prompt?: string | null
          image_url?: string | null
          ipa?: string | null
          meaning_vn?: string | null
          mnemonic_vi?: string | null
          priority?: boolean
          related_words?: Json | null
          source?: string | null
          topic?: string | null
          user_id: string
          word: string
          word_type?: string | null
        }
        Update: {
          context_vn?: string | null
          created_at?: string
          example_en?: string | null
          id?: string
          image_prompt?: string | null
          image_url?: string | null
          ipa?: string | null
          meaning_vn?: string | null
          mnemonic_vi?: string | null
          priority?: boolean
          related_words?: Json | null
          source?: string | null
          topic?: string | null
          user_id?: string
          word?: string
          word_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vocabulary_deck_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      seed_demo_words: { Args: { _user_id: string }; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
