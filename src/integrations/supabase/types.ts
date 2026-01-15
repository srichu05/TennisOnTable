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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          id: string
          match_id: string | null
          tournament_id: string | null
          type: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description: string
          id?: string
          match_id?: string | null
          tournament_id?: string | null
          type: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          match_id?: string | null
          tournament_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      match_points: {
        Row: {
          created_at: string
          id: string
          is_deuce: boolean
          match_id: string
          player1_score_after: number
          player2_score_after: number
          point_number: number
          scorer: string
          set_id: string
          timestamp: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_deuce?: boolean
          match_id: string
          player1_score_after: number
          player2_score_after: number
          point_number: number
          scorer: string
          set_id: string
          timestamp?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_deuce?: boolean
          match_id?: string
          player1_score_after?: number
          player2_score_after?: number
          point_number?: number
          scorer?: string
          set_id?: string
          timestamp?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_points_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_points_set_id_fkey"
            columns: ["set_id"]
            isOneToOne: false
            referencedRelation: "match_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      match_sets: {
        Row: {
          created_at: string
          duration_seconds: number | null
          ended_at: string | null
          id: string
          match_id: string
          player1_score: number
          player2_score: number
          set_number: number
          started_at: string | null
          winner_id: string | null
        }
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          match_id: string
          player1_score?: number
          player2_score?: number
          set_number: number
          started_at?: string | null
          winner_id?: string | null
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          match_id?: string
          player1_score?: number
          player2_score?: number
          set_number?: number
          started_at?: string | null
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_sets_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          actual_start_time: string | null
          court: string | null
          created_at: string
          end_time: string | null
          id: string
          match_order: number
          player1_id: string | null
          player2_id: string | null
          round: string
          scheduled_time: string | null
          status: Database["public"]["Enums"]["match_status"]
          team1_id: string | null
          team2_id: string | null
          tournament_id: string
          updated_at: string
          winner_id: string | null
        }
        Insert: {
          actual_start_time?: string | null
          court?: string | null
          created_at?: string
          end_time?: string | null
          id?: string
          match_order?: number
          player1_id?: string | null
          player2_id?: string | null
          round: string
          scheduled_time?: string | null
          status?: Database["public"]["Enums"]["match_status"]
          team1_id?: string | null
          team2_id?: string | null
          tournament_id: string
          updated_at?: string
          winner_id?: string | null
        }
        Update: {
          actual_start_time?: string | null
          court?: string | null
          created_at?: string
          end_time?: string | null
          id?: string
          match_order?: number
          player1_id?: string | null
          player2_id?: string | null
          round?: string
          scheduled_time?: string | null
          status?: Database["public"]["Enums"]["match_status"]
          team1_id?: string | null
          team2_id?: string | null
          tournament_id?: string
          updated_at?: string
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_player1_id_fkey"
            columns: ["player1_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_player1_id_fkey"
            columns: ["player1_id"]
            isOneToOne: false
            referencedRelation: "public_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_player2_id_fkey"
            columns: ["player2_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_player2_id_fkey"
            columns: ["player2_id"]
            isOneToOne: false
            referencedRelation: "public_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_team1_id_fkey"
            columns: ["team1_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_team2_id_fkey"
            columns: ["team2_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      participants: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          id: string
          matches_played: number
          matches_won: number
          name: string
          phone: string | null
          preferred_categories:
            | Database["public"]["Enums"]["tournament_type"][]
            | null
          skill_level: Database["public"]["Enums"]["skill_level"]
          updated_at: string
          user_id: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          id?: string
          matches_played?: number
          matches_won?: number
          name: string
          phone?: string | null
          preferred_categories?:
            | Database["public"]["Enums"]["tournament_type"][]
            | null
          skill_level?: Database["public"]["Enums"]["skill_level"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          id?: string
          matches_played?: number
          matches_won?: number
          name?: string
          phone?: string | null
          preferred_categories?:
            | Database["public"]["Enums"]["tournament_type"][]
            | null
          skill_level?: Database["public"]["Enums"]["skill_level"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      team_members: {
        Row: {
          created_at: string
          id: string
          is_substitute: boolean
          participant_id: string
          position: number
          team_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_substitute?: boolean
          participant_id: string
          position?: number
          team_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_substitute?: boolean
          participant_id?: string
          position?: number
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "public_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          captain_id: string
          created_at: string
          id: string
          matches_played: number
          matches_won: number
          name: string
          tournament_id: string
          updated_at: string
        }
        Insert: {
          captain_id: string
          created_at?: string
          id?: string
          matches_played?: number
          matches_won?: number
          name: string
          tournament_id: string
          updated_at?: string
        }
        Update: {
          captain_id?: string
          created_at?: string
          id?: string
          matches_played?: number
          matches_won?: number
          name?: string
          tournament_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_captain_id_fkey"
            columns: ["captain_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_captain_id_fkey"
            columns: ["captain_id"]
            isOneToOne: false
            referencedRelation: "public_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      tournament_participants: {
        Row: {
          created_at: string
          id: string
          participant_id: string
          registration_date: string
          seed_number: number | null
          status: Database["public"]["Enums"]["registration_status"]
          tournament_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          participant_id: string
          registration_date?: string
          seed_number?: number | null
          status?: Database["public"]["Enums"]["registration_status"]
          tournament_id: string
        }
        Update: {
          created_at?: string
          id?: string
          participant_id?: string
          registration_date?: string
          seed_number?: number | null
          status?: Database["public"]["Enums"]["registration_status"]
          tournament_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournament_participants_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_participants_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "public_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tournament_participants_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      tournaments: {
        Row: {
          created_at: string
          current_participants: number
          end_date: string
          id: string
          max_participants: number
          name: string
          number_of_sets: number
          organizer_id: string
          points_per_set: number
          start_date: string
          status: Database["public"]["Enums"]["tournament_status"]
          tournament_number: string
          type: Database["public"]["Enums"]["tournament_type"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          current_participants?: number
          end_date: string
          id?: string
          max_participants?: number
          name: string
          number_of_sets?: number
          organizer_id: string
          points_per_set?: number
          start_date: string
          status?: Database["public"]["Enums"]["tournament_status"]
          tournament_number: string
          type?: Database["public"]["Enums"]["tournament_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_participants?: number
          end_date?: string
          id?: string
          max_participants?: number
          name?: string
          number_of_sets?: number
          organizer_id?: string
          points_per_set?: number
          start_date?: string
          status?: Database["public"]["Enums"]["tournament_status"]
          tournament_number?: string
          type?: Database["public"]["Enums"]["tournament_type"]
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      public_participants: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          id: string | null
          matches_played: number | null
          matches_won: number | null
          name: string | null
          preferred_categories:
            | Database["public"]["Enums"]["tournament_type"][]
            | null
          skill_level: Database["public"]["Enums"]["skill_level"] | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          id?: string | null
          matches_played?: number | null
          matches_won?: number | null
          name?: string | null
          preferred_categories?:
            | Database["public"]["Enums"]["tournament_type"][]
            | null
          skill_level?: Database["public"]["Enums"]["skill_level"] | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          id?: string | null
          matches_played?: number | null
          matches_won?: number | null
          name?: string | null
          preferred_categories?:
            | Database["public"]["Enums"]["tournament_type"][]
            | null
          skill_level?: Database["public"]["Enums"]["skill_level"] | null
        }
        Relationships: []
      }
    }
    Functions: {
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      record_point: {
        Args: {
          p_match_id: string
          p_points_to_win?: number
          p_scorer: string
          p_sets_to_win?: number
        }
        Returns: {
          current_set_id: string
          match_completed: boolean
          match_status: Database["public"]["Enums"]["match_status"]
          new_set_id: string
          set_completed: boolean
        }[]
      }
      start_match: {
        Args: { p_match_id: string }
        Returns: {
          actual_start_time: string | null
          court: string | null
          created_at: string
          end_time: string | null
          id: string
          match_order: number
          player1_id: string | null
          player2_id: string | null
          round: string
          scheduled_time: string | null
          status: Database["public"]["Enums"]["match_status"]
          team1_id: string | null
          team2_id: string | null
          tournament_id: string
          updated_at: string
          winner_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "matches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      toggle_match_pause: {
        Args: { p_match_id: string }
        Returns: {
          actual_start_time: string | null
          court: string | null
          created_at: string
          end_time: string | null
          id: string
          match_order: number
          player1_id: string | null
          player2_id: string | null
          round: string
          scheduled_time: string | null
          status: Database["public"]["Enums"]["match_status"]
          team1_id: string | null
          team2_id: string | null
          tournament_id: string
          updated_at: string
          winner_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "matches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      undo_last_point: {
        Args: { p_match_id: string }
        Returns: {
          previous_set_restored: boolean
          restored_set_id: string
          success: boolean
        }[]
      }
      verify_match_organizer: { Args: { p_match_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "organizer" | "participant"
      match_status:
        | "scheduled"
        | "in_progress"
        | "paused"
        | "completed"
        | "cancelled"
      registration_status: "registered" | "confirmed" | "withdrawn"
      skill_level: "beginner" | "intermediate" | "advanced" | "professional"
      tournament_status: "draft" | "active" | "completed" | "cancelled"
      tournament_type: "singles" | "doubles" | "teams"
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
    Enums: {
      app_role: ["organizer", "participant"],
      match_status: [
        "scheduled",
        "in_progress",
        "paused",
        "completed",
        "cancelled",
      ],
      registration_status: ["registered", "confirmed", "withdrawn"],
      skill_level: ["beginner", "intermediate", "advanced", "professional"],
      tournament_status: ["draft", "active", "completed", "cancelled"],
      tournament_type: ["singles", "doubles", "teams"],
    },
  },
} as const
