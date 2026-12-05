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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      active_play: {
        Row: {
          balance_by_elo: boolean
          blue_players: string[]
          blue_preferences: string[]
          blue_score: number
          candidates: string[]
          id: boolean
          phase: string
          red_players: string[]
          red_preferences: string[]
          red_score: number
          revision: number
          round_id: string | null
          updated_at: string
        }
        Insert: {
          balance_by_elo?: boolean
          blue_players?: string[]
          blue_preferences?: string[]
          blue_score?: number
          candidates?: string[]
          id?: boolean
          phase?: string
          red_players?: string[]
          red_preferences?: string[]
          red_score?: number
          revision?: number
          round_id?: string | null
          updated_at?: string
        }
        Update: {
          balance_by_elo?: boolean
          blue_players?: string[]
          blue_preferences?: string[]
          blue_score?: number
          candidates?: string[]
          id?: boolean
          phase?: string
          red_players?: string[]
          red_preferences?: string[]
          red_score?: number
          revision?: number
          round_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      match_pick_candidates: {
        Row: {
          match_id: string
          player_id: string
        }
        Insert: {
          match_id: string
          player_id: string
        }
        Update: {
          match_id?: string
          player_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_pick_candidates_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_pick_candidates_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_rivalries"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "match_pick_candidates_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_statistics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_pick_candidates_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      match_players: {
        Row: {
          elo_before: number
          elo_delta: number
          match_id: string
          player_id: string
          team: Database["public"]["Enums"]["team_color"]
        }
        Insert: {
          elo_before: number
          elo_delta: number
          match_id: string
          player_id: string
          team: Database["public"]["Enums"]["team_color"]
        }
        Update: {
          elo_before?: number
          elo_delta?: number
          match_id?: string
          player_id?: string
          team?: Database["public"]["Enums"]["team_color"]
        }
        Relationships: [
          {
            foreignKeyName: "match_players_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_rivalries"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_statistics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          blue_score: number
          created_at: string
          created_by: string
          edited_at: string | null
          edited_by: string | null
          elo_locked: boolean
          elo_model_version: number
          id: string
          legacy_rules: boolean
          legacy_source_key: string | null
          played_at: string
          red_score: number
          source_round_id: string | null
        }
        Insert: {
          blue_score: number
          created_at?: string
          created_by: string
          edited_at?: string | null
          edited_by?: string | null
          elo_locked?: boolean
          elo_model_version?: number
          id?: string
          legacy_rules?: boolean
          legacy_source_key?: string | null
          played_at?: string
          red_score: number
          source_round_id?: string | null
        }
        Update: {
          blue_score?: number
          created_at?: string
          created_by?: string
          edited_at?: string | null
          edited_by?: string | null
          elo_locked?: boolean
          elo_model_version?: number
          id?: string
          legacy_rules?: boolean
          legacy_source_key?: string | null
          played_at?: string
          red_score?: number
          source_round_id?: string | null
        }
        Relationships: []
      }
      monthly_champions: {
        Row: {
          awarded_at: string
          elo_gained: number
          month_start: string
          player_id: string
        }
        Insert: {
          awarded_at?: string
          elo_gained: number
          month_start: string
          player_id: string
        }
        Update: {
          awarded_at?: string
          elo_gained?: number
          month_start?: string
          player_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "monthly_champions_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_rivalries"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "monthly_champions_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_statistics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "monthly_champions_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_exclusion_counts: {
        Row: {
          excluded_count: number
          player_id: string
          updated_at: string
        }
        Insert: {
          excluded_count?: number
          player_id: string
          updated_at?: string
        }
        Update: {
          excluded_count?: number
          player_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_exclusion_counts_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "player_rivalries"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "player_exclusion_counts_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "player_statistics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_exclusion_counts_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          active: boolean
          avatar_color: string
          created_at: string
          current_elo: number
          current_win_streak: number
          id: string
          name: string
          type: Database["public"]["Enums"]["avatar_type"]
          updated_at: string
        }
        Insert: {
          active?: boolean
          avatar_color?: string
          created_at?: string
          current_elo?: number
          current_win_streak?: number
          id?: string
          name: string
          type?: Database["public"]["Enums"]["avatar_type"]
          updated_at?: string
        }
        Update: {
          active?: boolean
          avatar_color?: string
          created_at?: string
          current_elo?: number
          current_win_streak?: number
          id?: string
          name?: string
          type?: Database["public"]["Enums"]["avatar_type"]
          updated_at?: string
        }
        Relationships: []
      }
      podium_trophies_2026: {
        Row: {
          player_id: string
          position: number
        }
        Insert: {
          player_id: string
          position: number
        }
        Update: {
          player_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "podium_trophies_2026_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "player_rivalries"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "podium_trophies_2026_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "player_statistics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "podium_trophies_2026_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email: string
          id: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          email: string
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string
          id?: string
        }
        Relationships: []
      }
    }
    Views: {
      active_play_with_draw_priorities: {
        Row: Database["public"]["Tables"]["active_play"]["Row"] & {
          draw_priorities: Json
        }
        Relationships: []
      }
      monthly_elo_rankings: {
        Row: {
          elo_gained: number | null
          month_start: string | null
          player_id: string | null
          rank: number | null
        }
        Relationships: [
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_rivalries"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_statistics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_rivalries: {
        Row: {
          best_enemy_elo_net: number | null
          best_enemy_id: string | null
          best_enemy_name: string | null
          best_friend_elo_net: number | null
          best_friend_id: string | null
          best_friend_name: string | null
          player_id: string | null
          worst_enemy_elo_net: number | null
          worst_enemy_id: string | null
          worst_enemy_name: string | null
          worst_friend_elo_net: number | null
          worst_friend_id: string | null
          worst_friend_name: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["worst_enemy_id"]
            isOneToOne: false
            referencedRelation: "player_rivalries"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["best_enemy_id"]
            isOneToOne: false
            referencedRelation: "player_rivalries"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["best_friend_id"]
            isOneToOne: false
            referencedRelation: "player_rivalries"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["worst_friend_id"]
            isOneToOne: false
            referencedRelation: "player_rivalries"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["worst_enemy_id"]
            isOneToOne: false
            referencedRelation: "player_statistics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["best_enemy_id"]
            isOneToOne: false
            referencedRelation: "player_statistics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["best_friend_id"]
            isOneToOne: false
            referencedRelation: "player_statistics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["worst_friend_id"]
            isOneToOne: false
            referencedRelation: "player_statistics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["worst_enemy_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["best_enemy_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["best_friend_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_players_player_id_fkey"
            columns: ["worst_friend_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_statistics: {
        Row: {
          avatar_color: string | null
          current_elo: number | null
          current_win_streak: number | null
          games: number | null
          goal_diff: number | null
          goals_against: number | null
          goals_for: number | null
          id: string | null
          losses: number | null
          name: string | null
          type: Database["public"]["Enums"]["avatar_type"] | null
          win_rate: number | null
          wins: number | null
        }
        Relationships: []
      }
      players_with_draw_priority: {
        Row: Database["public"]["Tables"]["players"]["Row"] & {
          daily_bonus: number | null
          draw_priority: number | null
          excluded_count: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      delete_match: { Args: { p_match_id: string }; Returns: undefined }
      finalize_monthly_champions: { Args: never; Returns: number }
      hook_restrict_signup_to_company: { Args: { event: Json }; Returns: Json }
      is_company_user: { Args: never; Returns: boolean }
      mutate_play: {
        Args: {
          p_action: string
          p_expected_revision: number
          p_round_id: string
          p_team?: Database["public"]["Enums"]["team_color"]
        }
        Returns: {
          balance_by_elo: boolean
          blue_players: string[]
          blue_preferences: string[]
          blue_score: number
          candidates: string[]
          id: boolean
          phase: string
          red_players: string[]
          red_preferences: string[]
          red_score: number
          revision: number
          round_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "active_play"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pick_teams: {
        Args: {
          p_balance_by_elo?: boolean
          p_blue_preferences?: string[]
          p_candidates: string[]
          p_red_preferences?: string[]
        }
        Returns: {
          excluded_count: number
          player_id: string
          team: Database["public"]["Enums"]["team_color"]
        }[]
      }
      recalculate_elo: { Args: never; Returns: undefined }
      recalculate_excluded_counts: { Args: never; Returns: undefined }
      recalculate_win_streaks: {
        Args: { p_player_ids: string[] }
        Returns: undefined
      }
      record_match: {
        Args: {
          p_blue_players: string[]
          p_blue_score: number
          p_candidates: string[]
          p_played_at?: string
          p_red_players: string[]
          p_red_score: number
        }
        Returns: string
      }
      start_play: {
        Args: {
          p_balance_by_elo: boolean
          p_blue_preferences: string[]
          p_candidates: string[]
          p_expected_revision: number
          p_red_preferences: string[]
        }
        Returns: {
          balance_by_elo: boolean
          blue_players: string[]
          blue_preferences: string[]
          blue_score: number
          candidates: string[]
          id: boolean
          phase: string
          red_players: string[]
          red_preferences: string[]
          red_score: number
          revision: number
          round_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "active_play"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      avatar_type: "male" | "female"
      team_color: "red" | "blue"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      avatar_type: ["male", "female"],
      team_color: ["red", "blue"],
    },
  },
} as const
