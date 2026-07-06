// Types generated to match the existing Supabase schema (introspected live from
// the project's PostgREST OpenAPI definition). Do not edit by hand without also
// updating the database. The schema is already applied; this file only describes it.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      calls: {
        Row: {
          id: string;
          user_id: string | null;
          target_number: string;
          objective: string;
          place_name: string | null;
          place_address: string | null;
          place_lat: number | null;
          place_lng: number | null;
          status: string | null;
          external_id: string | null;
          success: boolean | null;
          outcome: string | null;
          summary: string | null;
          result_details: string | null;
          confirmation_reference: string | null;
          follow_up_needed: string | null;
          recording_url: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          target_number: string;
          objective: string;
          place_name?: string | null;
          place_address?: string | null;
          place_lat?: number | null;
          place_lng?: number | null;
          status?: string | null;
          external_id?: string | null;
          success?: boolean | null;
          outcome?: string | null;
          summary?: string | null;
          result_details?: string | null;
          confirmation_reference?: string | null;
          follow_up_needed?: string | null;
          recording_url?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          target_number?: string;
          objective?: string;
          place_name?: string | null;
          place_address?: string | null;
          place_lat?: number | null;
          place_lng?: number | null;
          status?: string | null;
          external_id?: string | null;
          success?: boolean | null;
          outcome?: string | null;
          summary?: string | null;
          result_details?: string | null;
          confirmation_reference?: string | null;
          follow_up_needed?: string | null;
          recording_url?: string | null;
          created_at?: string | null;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          email: string | null;
          created_at: string | null;
        };
        Insert: {
          id: string;
          email?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          email?: string | null;
          created_at?: string | null;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string | null;
          subscription: Json;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          subscription: Json;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          subscription?: Json;
          created_at?: string | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

// Convenience aliases used across the app.
export type Call = Database["public"]["Tables"]["calls"]["Row"];
export type CallInsert = Database["public"]["Tables"]["calls"]["Insert"];
export type CallUpdate = Database["public"]["Tables"]["calls"]["Update"];

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export type PushSubscriptionRow =
  Database["public"]["Tables"]["push_subscriptions"]["Row"];

// The lifecycle status stored on a call row.
export type CallStatus = "queued" | "in-progress" | "ended" | "failed";

// The structured outcome extracted by ElevenLabs Data Collection.
export type CallOutcome = "completed" | "failed" | "follow_up";
