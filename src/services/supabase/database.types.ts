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
      accommodations: {
        Row: {
          access_notes: string | null;
          amenities: NonNullable<Json>;
          change_xid: unknown;
          created_at: string;
          deleted_at: string | null;
          id: string;
          kind: string;
          max_height_m: number | null;
          max_length_m: number | null;
          max_weight_kg: number | null;
          place_id: string;
          reservation_info: string | null;
          season: string | null;
          updated_at: string;
          updated_by: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          access_notes?: string | null;
          amenities?: NonNullable<Json>;
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          kind: string;
          max_height_m?: number | null;
          max_length_m?: number | null;
          max_weight_kg?: number | null;
          place_id: string;
          reservation_info?: string | null;
          season?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Update: {
          access_notes?: string | null;
          amenities?: NonNullable<Json>;
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          kind?: string;
          max_height_m?: number | null;
          max_length_m?: number | null;
          max_weight_kg?: number | null;
          place_id?: string;
          reservation_info?: string | null;
          season?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "accommodations_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: true;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
        ];
      };
      activities: {
        Row: {
          ascent_m: number | null;
          change_xid: unknown;
          created_at: string;
          deleted_at: string | null;
          descent_m: number | null;
          difficulty: string | null;
          difficulty_scale: string | null;
          distance_m: number | null;
          duration_s: number | null;
          end_point: string | null;
          ends_at: string | null;
          id: string;
          kind: string;
          place_id: string | null;
          safety_notes: string | null;
          season: string | null;
          start_point: string | null;
          starts_at: string | null;
          title: string;
          track: Json | null;
          trip_day_id: string | null;
          trip_id: string;
          updated_at: string;
          updated_by: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          ascent_m?: number | null;
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          descent_m?: number | null;
          difficulty?: string | null;
          difficulty_scale?: string | null;
          distance_m?: number | null;
          duration_s?: number | null;
          end_point?: string | null;
          ends_at?: string | null;
          id?: string;
          kind: string;
          place_id?: string | null;
          safety_notes?: string | null;
          season?: string | null;
          start_point?: string | null;
          starts_at?: string | null;
          title: string;
          track?: Json | null;
          trip_day_id?: string | null;
          trip_id: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Update: {
          ascent_m?: number | null;
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          descent_m?: number | null;
          difficulty?: string | null;
          difficulty_scale?: string | null;
          distance_m?: number | null;
          duration_s?: number | null;
          end_point?: string | null;
          ends_at?: string | null;
          id?: string;
          kind?: string;
          place_id?: string | null;
          safety_notes?: string | null;
          season?: string | null;
          start_point?: string | null;
          starts_at?: string | null;
          title?: string;
          track?: Json | null;
          trip_day_id?: string | null;
          trip_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "activities_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activities_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activities_trip_id_trip_day_id_fkey";
            columns: ["trip_id", "trip_day_id"];
            isOneToOne: false;
            referencedRelation: "trip_days";
            referencedColumns: ["trip_id", "id"];
          },
        ];
      };
      ai_action_proposals: {
        Row: {
          created_at: string;
          decided_at: string | null;
          id: string;
          job_id: string | null;
          payload: NonNullable<Json>;
          status: Database["public"]["Enums"]["proposal_status"];
          tool: string;
          trip_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          decided_at?: string | null;
          id?: string;
          job_id?: string | null;
          payload: NonNullable<Json>;
          status?: Database["public"]["Enums"]["proposal_status"];
          tool: string;
          trip_id?: string | null;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          decided_at?: string | null;
          id?: string;
          job_id?: string | null;
          payload?: NonNullable<Json>;
          status?: Database["public"]["Enums"]["proposal_status"];
          tool?: string;
          trip_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_action_proposals_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_action_proposals_trip_id_job_id_fkey";
            columns: ["trip_id", "job_id"];
            isOneToOne: false;
            referencedRelation: "ai_research_jobs";
            referencedColumns: ["trip_id", "id"];
          },
          {
            foreignKeyName: "ai_action_proposals_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_research_jobs: {
        Row: {
          created_at: string;
          id: string;
          input_tokens: number;
          output_tokens: number;
          prompt: string;
          result: Json | null;
          status: Database["public"]["Enums"]["job_status"];
          trip_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          input_tokens?: number;
          output_tokens?: number;
          prompt: string;
          result?: Json | null;
          status?: Database["public"]["Enums"]["job_status"];
          trip_id: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          input_tokens?: number;
          output_tokens?: number;
          prompt?: string;
          result?: Json | null;
          status?: Database["public"]["Enums"]["job_status"];
          trip_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_research_jobs_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_research_jobs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          details: NonNullable<Json>;
          id: string;
          record_id: string;
          table_name: string;
          trip_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: string;
          record_id: string;
          table_name: string;
          trip_id: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: string;
          record_id?: string;
          table_name?: string;
          trip_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "audit_log_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
      bookings: {
        Row: {
          change_xid: unknown;
          created_at: string;
          currency: string | null;
          deleted_at: string | null;
          ends_at: string | null;
          id: string;
          kind: string;
          place_id: string | null;
          price: number | null;
          reference: string | null;
          starts_at: string | null;
          status: Database["public"]["Enums"]["booking_status"];
          title: string;
          trip_day_id: string | null;
          trip_id: string;
          updated_at: string;
          updated_by: string | null;
          url: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          change_xid?: unknown;
          created_at?: string;
          currency?: string | null;
          deleted_at?: string | null;
          ends_at?: string | null;
          id?: string;
          kind: string;
          place_id?: string | null;
          price?: number | null;
          reference?: string | null;
          starts_at?: string | null;
          status?: Database["public"]["Enums"]["booking_status"];
          title: string;
          trip_day_id?: string | null;
          trip_id: string;
          updated_at?: string;
          updated_by?: string | null;
          url?: string | null;
          version?: number;
        };
        Update: {
          change_xid?: unknown;
          created_at?: string;
          currency?: string | null;
          deleted_at?: string | null;
          ends_at?: string | null;
          id?: string;
          kind?: string;
          place_id?: string | null;
          price?: number | null;
          reference?: string | null;
          starts_at?: string | null;
          status?: Database["public"]["Enums"]["booking_status"];
          title?: string;
          trip_day_id?: string | null;
          trip_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          url?: string | null;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "bookings_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_trip_id_trip_day_id_fkey";
            columns: ["trip_id", "trip_day_id"];
            isOneToOne: false;
            referencedRelation: "trip_days";
            referencedColumns: ["trip_id", "id"];
          },
        ];
      };
      checklist_items: {
        Row: {
          category: string | null;
          change_xid: unknown;
          created_at: string;
          deleted_at: string | null;
          done: boolean;
          id: string;
          kind: string;
          title: string;
          trip_id: string;
          updated_at: string;
          updated_by: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          category?: string | null;
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          done?: boolean;
          id?: string;
          kind: string;
          title: string;
          trip_id: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Update: {
          category?: string | null;
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          done?: boolean;
          id?: string;
          kind?: string;
          title?: string;
          trip_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "checklist_items_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
      expense_shares: {
        Row: {
          amount: number;
          change_xid: unknown;
          created_at: string;
          deleted_at: string | null;
          expense_id: string;
          id: string;
          percent: number | null;
          trip_id: string;
          updated_at: string;
          updated_by: string | null;
          user_id: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          expense_id: string;
          id?: string;
          percent?: number | null;
          trip_id: string;
          updated_at?: string;
          updated_by?: string | null;
          user_id: string;
          version?: number;
        };
        Update: {
          amount?: number;
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          expense_id?: string;
          id?: string;
          percent?: number | null;
          trip_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          user_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "expense_shares_trip_id_expense_id_fkey";
            columns: ["trip_id", "expense_id"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["trip_id", "id"];
          },
          {
            foreignKeyName: "expense_shares_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expense_shares_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      expenses: {
        Row: {
          amount: number;
          booking_id: string | null;
          category: string;
          change_xid: unknown;
          created_at: string;
          created_by: string | null;
          currency: string;
          deleted_at: string | null;
          description: string | null;
          exchange_rate: number | null;
          id: string;
          is_repayment: boolean;
          paid_by: string | null;
          spent_on: string;
          trip_id: string;
          updated_at: string;
          updated_by: string | null;
          version: number;
          visibility: Database["public"]["Enums"]["visibility"];
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          booking_id?: string | null;
          category: string;
          change_xid?: unknown;
          created_at?: string;
          created_by?: string | null;
          currency: string;
          deleted_at?: string | null;
          description?: string | null;
          exchange_rate?: number | null;
          id?: string;
          is_repayment?: boolean;
          paid_by?: string | null;
          spent_on: string;
          trip_id: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
          visibility?: Database["public"]["Enums"]["visibility"];
        };
        Update: {
          amount?: number;
          booking_id?: string | null;
          category?: string;
          change_xid?: unknown;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          deleted_at?: string | null;
          description?: string | null;
          exchange_rate?: number | null;
          id?: string;
          is_repayment?: boolean;
          paid_by?: string | null;
          spent_on?: string;
          trip_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
          visibility?: Database["public"]["Enums"]["visibility"];
        };
        Relationships: [
          {
            foreignKeyName: "expenses_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_paid_by_fkey";
            columns: ["paid_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_trip_id_booking_id_fkey";
            columns: ["trip_id", "booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["trip_id", "id"];
          },
          {
            foreignKeyName: "expenses_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
      journal_entries: {
        Row: {
          body: string;
          change_xid: unknown;
          created_at: string;
          created_by: string | null;
          deleted_at: string | null;
          entry_at: string;
          id: string;
          location: unknown;
          place_id: string | null;
          trip_day_id: string | null;
          trip_id: string;
          updated_at: string;
          updated_by: string | null;
          version: number;
          visibility: Database["public"]["Enums"]["visibility"];
        };
        ComputedFields: never;
        Insert: {
          body?: string;
          change_xid?: unknown;
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          entry_at?: string;
          id?: string;
          location?: unknown;
          place_id?: string | null;
          trip_day_id?: string | null;
          trip_id: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
          visibility?: Database["public"]["Enums"]["visibility"];
        };
        Update: {
          body?: string;
          change_xid?: unknown;
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          entry_at?: string;
          id?: string;
          location?: unknown;
          place_id?: string | null;
          trip_day_id?: string | null;
          trip_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
          visibility?: Database["public"]["Enums"]["visibility"];
        };
        Relationships: [
          {
            foreignKeyName: "journal_entries_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "journal_entries_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "journal_entries_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "journal_entries_trip_id_trip_day_id_fkey";
            columns: ["trip_id", "trip_day_id"];
            isOneToOne: false;
            referencedRelation: "trip_days";
            referencedColumns: ["trip_id", "id"];
          },
        ];
      };
      media: {
        Row: {
          change_xid: unknown;
          created_at: string;
          created_by: string | null;
          deleted_at: string | null;
          id: string;
          journal_entry_id: string | null;
          kind: Database["public"]["Enums"]["media_kind"];
          mime_type: string | null;
          place_id: string | null;
          size_bytes: number | null;
          storage_path: string;
          trip_id: string;
          updated_at: string;
          updated_by: string | null;
          upload_status: Database["public"]["Enums"]["upload_status"];
          version: number;
          visibility: Database["public"]["Enums"]["visibility"];
        };
        ComputedFields: never;
        Insert: {
          change_xid?: unknown;
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          id?: string;
          journal_entry_id?: string | null;
          kind: Database["public"]["Enums"]["media_kind"];
          mime_type?: string | null;
          place_id?: string | null;
          size_bytes?: number | null;
          storage_path: string;
          trip_id: string;
          updated_at?: string;
          updated_by?: string | null;
          upload_status?: Database["public"]["Enums"]["upload_status"];
          version?: number;
          visibility?: Database["public"]["Enums"]["visibility"];
        };
        Update: {
          change_xid?: unknown;
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          id?: string;
          journal_entry_id?: string | null;
          kind?: Database["public"]["Enums"]["media_kind"];
          mime_type?: string | null;
          place_id?: string | null;
          size_bytes?: number | null;
          storage_path?: string;
          trip_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          upload_status?: Database["public"]["Enums"]["upload_status"];
          version?: number;
          visibility?: Database["public"]["Enums"]["visibility"];
        };
        Relationships: [
          {
            foreignKeyName: "media_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "media_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "media_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "media_trip_id_journal_entry_id_fkey";
            columns: ["trip_id", "journal_entry_id"];
            isOneToOne: false;
            referencedRelation: "journal_entries";
            referencedColumns: ["trip_id", "id"];
          },
        ];
      };
      notes: {
        Row: {
          body: string;
          change_xid: unknown;
          created_at: string;
          created_by: string | null;
          deleted_at: string | null;
          id: string;
          place_id: string | null;
          trip_day_id: string | null;
          trip_id: string;
          updated_at: string;
          updated_by: string | null;
          version: number;
          visibility: Database["public"]["Enums"]["visibility"];
        };
        ComputedFields: never;
        Insert: {
          body: string;
          change_xid?: unknown;
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          id?: string;
          place_id?: string | null;
          trip_day_id?: string | null;
          trip_id: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
          visibility?: Database["public"]["Enums"]["visibility"];
        };
        Update: {
          body?: string;
          change_xid?: unknown;
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          id?: string;
          place_id?: string | null;
          trip_day_id?: string | null;
          trip_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
          visibility?: Database["public"]["Enums"]["visibility"];
        };
        Relationships: [
          {
            foreignKeyName: "notes_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notes_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notes_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notes_trip_id_trip_day_id_fkey";
            columns: ["trip_id", "trip_day_id"];
            isOneToOne: false;
            referencedRelation: "trip_days";
            referencedColumns: ["trip_id", "id"];
          },
        ];
      };
      offline_packages: {
        Row: {
          attribution: string;
          coverage: unknown;
          created_at: string;
          files: NonNullable<Json>;
          id: string;
          max_zoom: number;
          min_zoom: number;
          name: string;
          size_bytes: number;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          attribution: string;
          coverage: unknown;
          created_at?: string;
          files?: NonNullable<Json>;
          id?: string;
          max_zoom: number;
          min_zoom: number;
          name: string;
          size_bytes: number;
          version: number;
        };
        Update: {
          attribution?: string;
          coverage?: unknown;
          created_at?: string;
          files?: NonNullable<Json>;
          id?: string;
          max_zoom?: number;
          min_zoom?: number;
          name?: string;
          size_bytes?: number;
          version?: number;
        };
        Relationships: [];
      };
      place_categories: {
        Row: {
          icon: string | null;
          id: string;
          key: string;
          label: string;
          parent_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          icon?: string | null;
          id?: string;
          key: string;
          label: string;
          parent_id?: string | null;
        };
        Update: {
          icon?: string | null;
          id?: string;
          key?: string;
          label?: string;
          parent_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "place_categories_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "place_categories";
            referencedColumns: ["id"];
          },
        ];
      };
      place_user_data: {
        Row: {
          change_xid: unknown;
          created_at: string;
          deleted_at: string | null;
          id: string;
          is_favorite: boolean;
          note: string | null;
          place_id: string;
          rating: number | null;
          updated_at: string;
          updated_by: string | null;
          user_id: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          is_favorite?: boolean;
          note?: string | null;
          place_id: string;
          rating?: number | null;
          updated_at?: string;
          updated_by?: string | null;
          user_id: string;
          version?: number;
        };
        Update: {
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          is_favorite?: boolean;
          note?: string | null;
          place_id?: string;
          rating?: number | null;
          updated_at?: string;
          updated_by?: string | null;
          user_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "place_user_data_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "place_user_data_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      places: {
        Row: {
          activity_kind: string | null;
          address: string | null;
          category_id: string | null;
          change_xid: unknown;
          confidence: number | null;
          contact: NonNullable<Json>;
          country_code: string | null;
          created_at: string;
          created_by: string | null;
          deleted_at: string | null;
          description: string | null;
          id: string;
          location: unknown;
          name: string;
          opening_hours: string | null;
          price_info: string | null;
          region: string | null;
          region_id: string | null;
          research_rating: number | null;
          research_summary: string | null;
          researched_at: string | null;
          season: string | null;
          updated_at: string;
          updated_by: string | null;
          verification_status: Database["public"]["Enums"]["verification_status"];
          verified_at: string | null;
          version: number;
          wild_spot: boolean | null;
        };
        ComputedFields: never;
        Insert: {
          activity_kind?: string | null;
          address?: string | null;
          category_id?: string | null;
          change_xid?: unknown;
          confidence?: number | null;
          contact?: NonNullable<Json>;
          country_code?: string | null;
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          description?: string | null;
          id?: string;
          location?: unknown;
          name: string;
          opening_hours?: string | null;
          price_info?: string | null;
          region?: string | null;
          region_id?: string | null;
          research_rating?: number | null;
          research_summary?: string | null;
          researched_at?: string | null;
          season?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          verification_status?: Database["public"]["Enums"]["verification_status"];
          verified_at?: string | null;
          version?: number;
          wild_spot?: boolean | null;
        };
        Update: {
          activity_kind?: string | null;
          address?: string | null;
          category_id?: string | null;
          change_xid?: unknown;
          confidence?: number | null;
          contact?: NonNullable<Json>;
          country_code?: string | null;
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          description?: string | null;
          id?: string;
          location?: unknown;
          name?: string;
          opening_hours?: string | null;
          price_info?: string | null;
          region?: string | null;
          region_id?: string | null;
          research_rating?: number | null;
          research_summary?: string | null;
          researched_at?: string | null;
          season?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          verification_status?: Database["public"]["Enums"]["verification_status"];
          verified_at?: string | null;
          version?: number;
          wild_spot?: boolean | null;
        };
        Relationships: [
          {
            foreignKeyName: "places_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "place_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "places_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "places_region_id_fkey";
            columns: ["region_id"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          change_xid: unknown;
          created_at: string;
          default_currency: string;
          deleted_at: string | null;
          display_name: string;
          id: string;
          locale: string;
          updated_at: string;
          updated_by: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          change_xid?: unknown;
          created_at?: string;
          default_currency?: string;
          deleted_at?: string | null;
          display_name?: string;
          id: string;
          locale?: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Update: {
          change_xid?: unknown;
          created_at?: string;
          default_currency?: string;
          deleted_at?: string | null;
          display_name?: string;
          id?: string;
          locale?: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Relationships: [];
      };
      regions: {
        Row: {
          area: unknown;
          country_code: string | null;
          created_at: string;
          id: string;
          name: string;
          parent_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          area?: unknown;
          country_code?: string | null;
          created_at?: string;
          id?: string;
          name: string;
          parent_id?: string | null;
        };
        Update: {
          area?: unknown;
          country_code?: string | null;
          created_at?: string;
          id?: string;
          name?: string;
          parent_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "regions_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["id"];
          },
        ];
      };
      route_stops: {
        Row: {
          change_xid: unknown;
          created_at: string;
          deleted_at: string | null;
          id: string;
          location: unknown;
          place_id: string | null;
          position: number;
          route_id: string;
          stay_duration_s: number | null;
          trip_id: string;
          updated_at: string;
          updated_by: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          location?: unknown;
          place_id?: string | null;
          position: number;
          route_id: string;
          stay_duration_s?: number | null;
          trip_id: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Update: {
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          location?: unknown;
          place_id?: string | null;
          position?: number;
          route_id?: string;
          stay_duration_s?: number | null;
          trip_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "route_stops_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "route_stops_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "route_stops_trip_id_route_id_fkey";
            columns: ["trip_id", "route_id"];
            isOneToOne: false;
            referencedRelation: "routes";
            referencedColumns: ["trip_id", "id"];
          },
        ];
      };
      routes: {
        Row: {
          activity_id: string | null;
          calculation_source: string | null;
          change_xid: unknown;
          created_at: string;
          deleted_at: string | null;
          distance_m: number | null;
          duration_s: number | null;
          has_ferry: boolean;
          id: string;
          input_key: string | null;
          kind: Database["public"]["Enums"]["route_kind"];
          path: unknown;
          profile_info: Json | null;
          trip_day_id: string | null;
          trip_id: string;
          unpaved_m: number | null;
          updated_at: string;
          updated_by: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          activity_id?: string | null;
          calculation_source?: string | null;
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          distance_m?: number | null;
          duration_s?: number | null;
          has_ferry?: boolean;
          id?: string;
          input_key?: string | null;
          kind?: Database["public"]["Enums"]["route_kind"];
          path?: unknown;
          profile_info?: Json | null;
          trip_day_id?: string | null;
          trip_id: string;
          unpaved_m?: number | null;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Update: {
          activity_id?: string | null;
          calculation_source?: string | null;
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          distance_m?: number | null;
          duration_s?: number | null;
          has_ferry?: boolean;
          id?: string;
          input_key?: string | null;
          kind?: Database["public"]["Enums"]["route_kind"];
          path?: unknown;
          profile_info?: Json | null;
          trip_day_id?: string | null;
          trip_id?: string;
          unpaved_m?: number | null;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "routes_trip_id_activity_id_fkey";
            columns: ["trip_id", "activity_id"];
            isOneToOne: false;
            referencedRelation: "activities";
            referencedColumns: ["trip_id", "id"];
          },
          {
            foreignKeyName: "routes_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "routes_trip_id_trip_day_id_fkey";
            columns: ["trip_id", "trip_day_id"];
            isOneToOne: false;
            referencedRelation: "trip_days";
            referencedColumns: ["trip_id", "id"];
          },
        ];
      };
      sources: {
        Row: {
          change_xid: unknown;
          created_at: string;
          deleted_at: string | null;
          id: string;
          is_official: boolean;
          place_id: string;
          publisher: string | null;
          retrieved_at: string;
          supported_fields: string[];
          updated_at: string;
          updated_by: string | null;
          url: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          is_official?: boolean;
          place_id: string;
          publisher?: string | null;
          retrieved_at: string;
          supported_fields?: string[];
          updated_at?: string;
          updated_by?: string | null;
          url: string;
          version?: number;
        };
        Update: {
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          is_official?: boolean;
          place_id?: string;
          publisher?: string | null;
          retrieved_at?: string;
          supported_fields?: string[];
          updated_at?: string;
          updated_by?: string | null;
          url?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "sources_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
        ];
      };
      sync_operations: {
        Row: {
          base_version: number | null;
          created_at: string;
          id: string;
          record_id: string;
          result: Json | null;
          table_name: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          base_version?: number | null;
          created_at?: string;
          id: string;
          record_id: string;
          result?: Json | null;
          table_name: string;
          user_id?: string;
        };
        Update: {
          base_version?: number | null;
          created_at?: string;
          id?: string;
          record_id?: string;
          result?: Json | null;
          table_name?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sync_operations_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      trip_days: {
        Row: {
          avoid_ferries: boolean;
          change_xid: unknown;
          created_at: string;
          date: string;
          deleted_at: string | null;
          end_place_id: string | null;
          id: string;
          notes: string | null;
          overnight_place_id: string | null;
          position: number;
          rain_place_id: string | null;
          route_profile: string | null;
          start_place_id: string | null;
          title: string | null;
          trip_id: string;
          updated_at: string;
          updated_by: string | null;
          use_unpaved: boolean;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          avoid_ferries?: boolean;
          change_xid?: unknown;
          created_at?: string;
          date: string;
          deleted_at?: string | null;
          end_place_id?: string | null;
          id?: string;
          notes?: string | null;
          overnight_place_id?: string | null;
          position?: number;
          rain_place_id?: string | null;
          route_profile?: string | null;
          start_place_id?: string | null;
          title?: string | null;
          trip_id: string;
          updated_at?: string;
          updated_by?: string | null;
          use_unpaved?: boolean;
          version?: number;
        };
        Update: {
          avoid_ferries?: boolean;
          change_xid?: unknown;
          created_at?: string;
          date?: string;
          deleted_at?: string | null;
          end_place_id?: string | null;
          id?: string;
          notes?: string | null;
          overnight_place_id?: string | null;
          position?: number;
          rain_place_id?: string | null;
          route_profile?: string | null;
          start_place_id?: string | null;
          title?: string | null;
          trip_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          use_unpaved?: boolean;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "trip_days_end_place_id_fkey";
            columns: ["end_place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trip_days_overnight_place_id_fkey";
            columns: ["overnight_place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trip_days_rain_place_id_fkey";
            columns: ["rain_place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trip_days_start_place_id_fkey";
            columns: ["start_place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trip_days_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
      trip_invitations: {
        Row: {
          accepted_at: string | null;
          accepted_by: string | null;
          created_at: string;
          created_by: string | null;
          email: string | null;
          expires_at: string;
          id: string;
          revoked_at: string | null;
          role: Database["public"]["Enums"]["trip_role"];
          token_hash: string;
          trip_id: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          email?: string | null;
          expires_at: string;
          id?: string;
          revoked_at?: string | null;
          role: Database["public"]["Enums"]["trip_role"];
          token_hash: string;
          trip_id: string;
        };
        Update: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          email?: string | null;
          expires_at?: string;
          id?: string;
          revoked_at?: string | null;
          role?: Database["public"]["Enums"]["trip_role"];
          token_hash?: string;
          trip_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trip_invitations_accepted_by_fkey";
            columns: ["accepted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trip_invitations_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trip_invitations_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
      trip_members: {
        Row: {
          change_xid: unknown;
          created_at: string;
          deleted_at: string | null;
          id: string;
          role: Database["public"]["Enums"]["trip_role"];
          trip_id: string;
          updated_at: string;
          updated_by: string | null;
          user_id: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          role: Database["public"]["Enums"]["trip_role"];
          trip_id: string;
          updated_at?: string;
          updated_by?: string | null;
          user_id: string;
          version?: number;
        };
        Update: {
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          role?: Database["public"]["Enums"]["trip_role"];
          trip_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          user_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "trip_members_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trip_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      trip_places: {
        Row: {
          change_xid: unknown;
          created_at: string;
          deleted_at: string | null;
          id: string;
          place_id: string;
          planning_status: Database["public"]["Enums"]["planning_status"];
          position: number;
          trip_day_id: string | null;
          trip_id: string;
          updated_at: string;
          updated_by: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          place_id: string;
          planning_status?: Database["public"]["Enums"]["planning_status"];
          position?: number;
          trip_day_id?: string | null;
          trip_id: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Update: {
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          place_id?: string;
          planning_status?: Database["public"]["Enums"]["planning_status"];
          position?: number;
          trip_day_id?: string | null;
          trip_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "trip_places_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trip_places_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trip_places_trip_id_trip_day_id_fkey";
            columns: ["trip_id", "trip_day_id"];
            isOneToOne: false;
            referencedRelation: "trip_days";
            referencedColumns: ["trip_id", "id"];
          },
        ];
      };
      trip_regions: {
        Row: {
          change_xid: unknown;
          created_at: string;
          deleted_at: string | null;
          id: string;
          name: string | null;
          region_id: string | null;
          trip_id: string;
          updated_at: string;
          updated_by: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          name?: string | null;
          region_id?: string | null;
          trip_id: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Update: {
          change_xid?: unknown;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          name?: string | null;
          region_id?: string | null;
          trip_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "trip_regions_region_id_fkey";
            columns: ["region_id"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trip_regions_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
      trips: {
        Row: {
          budget: number | null;
          budget_plan: Json | null;
          change_xid: unknown;
          country_codes: string[];
          cover_path: string | null;
          created_at: string;
          created_by: string | null;
          currency: string;
          deleted_at: string | null;
          description: string | null;
          end_date: string | null;
          id: string;
          name: string;
          route_profile: string;
          start_date: string | null;
          status: Database["public"]["Enums"]["trip_status"];
          travel_type: string | null;
          updated_at: string;
          updated_by: string | null;
          vehicle: Json | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          budget?: number | null;
          budget_plan?: Json | null;
          change_xid?: unknown;
          country_codes?: string[];
          cover_path?: string | null;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          deleted_at?: string | null;
          description?: string | null;
          end_date?: string | null;
          id?: string;
          name: string;
          route_profile?: string;
          start_date?: string | null;
          status?: Database["public"]["Enums"]["trip_status"];
          travel_type?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          vehicle?: Json | null;
          version?: number;
        };
        Update: {
          budget?: number | null;
          budget_plan?: Json | null;
          change_xid?: unknown;
          country_codes?: string[];
          cover_path?: string | null;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          deleted_at?: string | null;
          description?: string | null;
          end_date?: string | null;
          id?: string;
          name?: string;
          route_profile?: string;
          start_date?: string | null;
          status?: Database["public"]["Enums"]["trip_status"];
          travel_type?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          vehicle?: Json | null;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "trips_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      vehicles: {
        Row: {
          change_xid: unknown;
          consumption_l_100km: number | null;
          created_at: string;
          deleted_at: string | null;
          height_m: number;
          id: string;
          length_m: number | null;
          model: string | null;
          name: string;
          owner_id: string;
          roof_height_m: number;
          tank_l: number | null;
          trailer_height_m: number | null;
          trailer_length_m: number | null;
          trailer_max_speed_kmh: number | null;
          trailer_width_m: number | null;
          tyre_front_bar: number | null;
          tyre_rear_bar: number | null;
          tyre_size: string | null;
          updated_at: string;
          updated_by: string | null;
          version: number;
          width_m: number;
        };
        ComputedFields: never;
        Insert: {
          change_xid?: unknown;
          consumption_l_100km?: number | null;
          created_at?: string;
          deleted_at?: string | null;
          height_m: number;
          id?: string;
          length_m?: number | null;
          model?: string | null;
          name: string;
          owner_id?: string;
          roof_height_m?: number;
          tank_l?: number | null;
          trailer_height_m?: number | null;
          trailer_length_m?: number | null;
          trailer_max_speed_kmh?: number | null;
          trailer_width_m?: number | null;
          tyre_front_bar?: number | null;
          tyre_rear_bar?: number | null;
          tyre_size?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
          width_m: number;
        };
        Update: {
          change_xid?: unknown;
          consumption_l_100km?: number | null;
          created_at?: string;
          deleted_at?: string | null;
          height_m?: number;
          id?: string;
          length_m?: number | null;
          model?: string | null;
          name?: string;
          owner_id?: string;
          roof_height_m?: number;
          tank_l?: number | null;
          trailer_height_m?: number | null;
          trailer_length_m?: number | null;
          trailer_max_speed_kmh?: number | null;
          trailer_width_m?: number | null;
          tyre_front_bar?: number | null;
          tyre_rear_bar?: number | null;
          tyre_size?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
          width_m?: number;
        };
        Relationships: [
          {
            foreignKeyName: "vehicles_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_invitation: { Args: { p_token: string }; Returns: string };
      apply_sync_operations: { Args: { p_operations: Json }; Returns: Json };
      create_invitation: {
        Args: {
          p_email?: string;
          p_role: Database["public"]["Enums"]["trip_role"];
          p_trip_id: string;
          p_valid_for?: string;
        };
        Returns: {
          expires_at: string;
          invitation_id: string;
          token: string;
        }[];
      };
      create_trip: {
        Args: {
          p_budget?: number;
          p_country_codes?: string[];
          p_currency?: string;
          p_description?: string;
          p_end_date?: string;
          p_id?: string;
          p_name: string;
          p_start_date?: string;
          p_travel_type?: string;
        };
        Returns: {
          budget: number | null;
          budget_plan: Json | null;
          change_xid: unknown;
          country_codes: string[];
          cover_path: string | null;
          created_at: string;
          created_by: string | null;
          currency: string;
          deleted_at: string | null;
          description: string | null;
          end_date: string | null;
          id: string;
          name: string;
          route_profile: string;
          start_date: string | null;
          status: Database["public"]["Enums"]["trip_status"];
          travel_type: string | null;
          updated_at: string;
          updated_by: string | null;
          vehicle: Json | null;
          version: number;
        };
        SetofOptions: {
          from: "*";
          to: "trips";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      duplicate_trip: {
        Args: { p_name: string; p_start_date?: string; p_trip_id: string };
        Returns: string;
      };
      import_trip_plan: {
        Args: { p_new_trip: Json; p_operations: Json };
        Returns: undefined;
      };
      places_in_bounds: {
        Args: {
          p_east: number;
          p_north: number;
          p_south: number;
          p_west: number;
        };
        Returns: {
          activity_kind: string | null;
          address: string | null;
          category_id: string | null;
          change_xid: unknown;
          confidence: number | null;
          contact: NonNullable<Json>;
          country_code: string | null;
          created_at: string;
          created_by: string | null;
          deleted_at: string | null;
          description: string | null;
          id: string;
          location: unknown;
          name: string;
          opening_hours: string | null;
          price_info: string | null;
          region: string | null;
          region_id: string | null;
          research_rating: number | null;
          research_summary: string | null;
          researched_at: string | null;
          season: string | null;
          updated_at: string;
          updated_by: string | null;
          verification_status: Database["public"]["Enums"]["verification_status"];
          verified_at: string | null;
          version: number;
          wild_spot: boolean | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "places";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      places_within_radius: {
        Args: { p_lat: number; p_lng: number; p_radius_m: number };
        Returns: {
          activity_kind: string | null;
          address: string | null;
          category_id: string | null;
          change_xid: unknown;
          confidence: number | null;
          contact: NonNullable<Json>;
          country_code: string | null;
          created_at: string;
          created_by: string | null;
          deleted_at: string | null;
          description: string | null;
          id: string;
          location: unknown;
          name: string;
          opening_hours: string | null;
          price_info: string | null;
          region: string | null;
          region_id: string | null;
          research_rating: number | null;
          research_summary: string | null;
          researched_at: string | null;
          season: string | null;
          updated_at: string;
          updated_by: string | null;
          verification_status: Database["public"]["Enums"]["verification_status"];
          verified_at: string | null;
          version: number;
          wild_spot: boolean | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "places";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      pull_changes: { Args: { p_since?: string }; Returns: Json };
    };
    Enums: {
      booking_status: "planned" | "requested" | "confirmed" | "cancelled";
      job_status: "queued" | "running" | "succeeded" | "failed";
      media_kind: "photo" | "gpx" | "document";
      planning_status: "saved" | "planned" | "visited" | "discarded";
      proposal_status:
        "pending" | "confirmed" | "rejected" | "executed" | "failed";
      route_kind: "planned" | "alternative" | "actual";
      trip_role: "owner" | "editor" | "viewer";
      trip_status: "planning" | "active" | "completed" | "archived";
      upload_status: "pending" | "uploaded" | "failed";
      verification_status: "unverified" | "researched" | "verified";
      visibility: "shared" | "private";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      booking_status: ["planned", "requested", "confirmed", "cancelled"],
      job_status: ["queued", "running", "succeeded", "failed"],
      media_kind: ["photo", "gpx", "document"],
      planning_status: ["saved", "planned", "visited", "discarded"],
      proposal_status: [
        "pending",
        "confirmed",
        "rejected",
        "executed",
        "failed",
      ],
      route_kind: ["planned", "alternative", "actual"],
      trip_role: ["owner", "editor", "viewer"],
      trip_status: ["planning", "active", "completed", "archived"],
      upload_status: ["pending", "uploaded", "failed"],
      verification_status: ["unverified", "researched", "verified"],
      visibility: ["shared", "private"],
    },
  },
} as const;
