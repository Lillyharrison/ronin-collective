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
      access_check_log: {
        Row: {
          admin_id: string
          checked_at: string
          id: string
          target_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          checked_at?: string
          id?: string
          target_id: string
        }
        Update: {
          admin_id?: string
          checked_at?: string
          id?: string
          target_id?: string
        }
        Relationships: []
      }
      access_scan_findings: {
        Row: {
          detail: NonNullable<Json>
          first_seen: string
          id: string
          last_seen: string
          person_id: string
          person_name: string | null
          resolved_at: string | null
          rule: string
          signature: string
          status: string
        }
        ComputedFields: never
        Insert: {
          detail: NonNullable<Json>
          first_seen?: string
          id?: string
          last_seen?: string
          person_id: string
          person_name?: string | null
          resolved_at?: string | null
          rule: string
          signature: string
          status?: string
        }
        Update: {
          detail?: NonNullable<Json>
          first_seen?: string
          id?: string
          last_seen?: string
          person_id?: string
          person_name?: string | null
          resolved_at?: string | null
          rule?: string
          signature?: string
          status?: string
        }
        Relationships: []
      }
      access_scan_snapshot: {
        Row: {
          checked_at: string
          is_admin_level: boolean
          issues: NonNullable<Json>
          ok: boolean
          person: NonNullable<Json>
          person_id: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          is_admin_level?: boolean
          issues?: NonNullable<Json>
          ok?: boolean
          person: NonNullable<Json>
          person_id: string
        }
        Update: {
          checked_at?: string
          is_admin_level?: boolean
          issues?: NonNullable<Json>
          ok?: boolean
          person?: NonNullable<Json>
          person_id?: string
        }
        Relationships: []
      }
      achievements: {
        Row: {
          category: string
          created_at: string
          description_en: string | null
          description_es: string | null
          icon: string
          id: string
          key: string
          points: number
          title_en: string
          title_es: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description_en?: string | null
          description_es?: string | null
          icon?: string
          id?: string
          key: string
          points?: number
          title_en: string
          title_es?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          description_en?: string | null
          description_es?: string | null
          icon?: string
          id?: string
          key?: string
          points?: number
          title_en?: string
          title_es?: string | null
        }
        Relationships: []
      }
      admin_action_log: {
        Row: {
          action: string
          admin_id: string
          at: string
          detail: NonNullable<Json>
          id: string
          target_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          at?: string
          detail?: NonNullable<Json>
          id?: string
          target_id?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          at?: string
          detail?: NonNullable<Json>
          id?: string
          target_id?: string | null
        }
        Relationships: []
      }
      assets: {
        Row: {
          category: Database["public"]["Enums"]["asset_category"]
          created_at: string
          current_property_id: string | null
          description: string | null
          id: string
          last_serviced_at: string | null
          make: string | null
          model: string | null
          name: string
          notes: string | null
          photo_url: string | null
          purchase_date: string | null
          purchase_value: number | null
          qr_code_id: string | null
          serial_number: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: Database["public"]["Enums"]["asset_category"]
          created_at?: string
          current_property_id?: string | null
          description?: string | null
          id?: string
          last_serviced_at?: string | null
          make?: string | null
          model?: string | null
          name: string
          notes?: string | null
          photo_url?: string | null
          purchase_date?: string | null
          purchase_value?: number | null
          qr_code_id?: string | null
          serial_number?: string | null
          updated_at?: string
        }
        Update: {
          category?: Database["public"]["Enums"]["asset_category"]
          created_at?: string
          current_property_id?: string | null
          description?: string | null
          id?: string
          last_serviced_at?: string | null
          make?: string | null
          model?: string | null
          name?: string
          notes?: string | null
          photo_url?: string | null
          purchase_date?: string | null
          purchase_value?: number | null
          qr_code_id?: string | null
          serial_number?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assets_current_property_id_fkey"
            columns: ["current_property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_events: {
        Row: {
          all_day: boolean
          assigned_staff_ids: string[] | null
          calendar_source: string | null
          created_at: string
          created_by: string | null
          description: string | null
          end_date: string | null
          event_type: string
          external_uid: string | null
          id: string
          is_private: boolean
          keywords: string[] | null
          location: string | null
          notes: string | null
          property_id: string | null
          start_date: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          assigned_staff_ids?: string[] | null
          calendar_source?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          event_type?: string
          external_uid?: string | null
          id?: string
          is_private?: boolean
          keywords?: string[] | null
          location?: string | null
          notes?: string | null
          property_id?: string | null
          start_date: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          all_day?: boolean
          assigned_staff_ids?: string[] | null
          calendar_source?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          event_type?: string
          external_uid?: string | null
          id?: string
          is_private?: boolean
          keywords?: string[] | null
          location?: string | null
          notes?: string | null
          property_id?: string | null
          start_date?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      car_wash_bookings: {
        Row: {
          assigned_staff_id: string | null
          completed_at: string | null
          created_at: string
          id: string
          location_property_id: string | null
          notes: string | null
          requested_by: string | null
          requested_date: string
          requested_time: string | null
          status: string
          updated_at: string
          vehicle_id: string
          wash_type: string
        }
        ComputedFields: never
        Insert: {
          assigned_staff_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          location_property_id?: string | null
          notes?: string | null
          requested_by?: string | null
          requested_date: string
          requested_time?: string | null
          status?: string
          updated_at?: string
          vehicle_id: string
          wash_type?: string
        }
        Update: {
          assigned_staff_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          location_property_id?: string | null
          notes?: string | null
          requested_by?: string | null
          requested_date?: string
          requested_time?: string | null
          status?: string
          updated_at?: string
          vehicle_id?: string
          wash_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "car_wash_bookings_location_property_id_fkey"
            columns: ["location_property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "car_wash_bookings_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_threads: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_pinned: boolean
          last_message_at: string | null
          participant_ids: string[] | null
          property_id: string | null
          title: string | null
          type: Database["public"]["Enums"]["thread_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_pinned?: boolean
          last_message_at?: string | null
          participant_ids?: string[] | null
          property_id?: string | null
          title?: string | null
          type?: Database["public"]["Enums"]["thread_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_pinned?: boolean
          last_message_at?: string | null
          participant_ids?: string[] | null
          property_id?: string | null
          title?: string | null
          type?: Database["public"]["Enums"]["thread_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_threads_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          property_id: string | null
          session_date: string
          template_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          property_id?: string | null
          session_date?: string
          template_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          property_id?: string | null
          session_date?: string
          template_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_comments_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_comments_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_items: {
        Row: {
          color: string
          container: string | null
          created_at: string
          icon: string
          id: string
          is_required: boolean
          notes: string | null
          photo_url: string | null
          section: string | null
          sort_order: number
          template_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          container?: string | null
          created_at?: string
          icon?: string
          id?: string
          is_required?: boolean
          notes?: string | null
          photo_url?: string | null
          section?: string | null
          sort_order?: number
          template_id: string
          title: string
          updated_at?: string
        }
        Update: {
          color?: string
          container?: string | null
          created_at?: string
          icon?: string
          id?: string
          is_required?: boolean
          notes?: string | null
          photo_url?: string | null
          section?: string | null
          sort_order?: number
          template_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_public_sessions: {
        Row: {
          assignee_name: string | null
          checked_item_ids: string[]
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          property_id: string | null
          share_token: string
          status: string
          submitted_at: string | null
          template_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee_name?: string | null
          checked_item_ids?: string[]
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          property_id?: string | null
          share_token: string
          status?: string
          submitted_at?: string | null
          template_id: string
          updated_at?: string
        }
        Update: {
          assignee_name?: string | null
          checked_item_ids?: string[]
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          property_id?: string | null
          share_token?: string
          status?: string
          submitted_at?: string | null
          template_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      checklist_sessions: {
        Row: {
          completed_at: string
          completed_by: string
          id: string
          item_id: string
          property_id: string | null
          session_date: string
          template_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          completed_by: string
          id?: string
          item_id: string
          property_id?: string | null
          session_date?: string
          template_id: string
        }
        Update: {
          completed_at?: string
          completed_by?: string
          id?: string
          item_id?: string
          property_id?: string | null
          session_date?: string
          template_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_sessions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "checklist_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_sessions_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_sessions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_templates: {
        Row: {
          assigned_department: string | null
          assigned_role: string | null
          card_images: NonNullable<Json>
          category: string
          color: string
          cover_image_url: string | null
          created_at: string
          created_by: string | null
          icon: string
          id: string
          is_published: boolean
          is_universal: boolean
          kind: string
          location: string | null
          manual_link_label: string | null
          manual_link_url: string | null
          notify_on_day: boolean | null
          only_when_occupied: boolean
          order_recipient_ids: string[]
          products: Json | null
          property_id: string | null
          recurrence: string | null
          recurrence_day: number | null
          sections: NonNullable<Json>
          sort_order: number
          subcategory: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_department?: string | null
          assigned_role?: string | null
          card_images?: NonNullable<Json>
          category?: string
          color?: string
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          icon?: string
          id?: string
          is_published?: boolean
          is_universal?: boolean
          kind?: string
          location?: string | null
          manual_link_label?: string | null
          manual_link_url?: string | null
          notify_on_day?: boolean | null
          only_when_occupied?: boolean
          order_recipient_ids?: string[]
          products?: Json | null
          property_id?: string | null
          recurrence?: string | null
          recurrence_day?: number | null
          sections?: NonNullable<Json>
          sort_order?: number
          subcategory?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          assigned_department?: string | null
          assigned_role?: string | null
          card_images?: NonNullable<Json>
          category?: string
          color?: string
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          icon?: string
          id?: string
          is_published?: boolean
          is_universal?: boolean
          kind?: string
          location?: string | null
          manual_link_label?: string | null
          manual_link_url?: string | null
          notify_on_day?: boolean | null
          only_when_occupied?: boolean
          order_recipient_ids?: string[]
          products?: Json | null
          property_id?: string | null
          recurrence?: string | null
          recurrence_day?: number | null
          sections?: NonNullable<Json>
          sort_order?: number
          subcategory?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_templates_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      gantt_shared_boards: {
        Row: {
          created_at: string
          id: string
          next_id: number
          projects: NonNullable<Json>
          share_token: string
          total_months: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          next_id?: number
          projects?: NonNullable<Json>
          share_token: string
          total_months?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          next_id?: number
          projects?: NonNullable<Json>
          share_token?: string
          total_months?: number
          updated_at?: string
        }
        Relationships: []
      }
      impersonation_log: {
        Row: {
          admin_id: string
          ended_at: string | null
          ended_how: string | null
          id: string
          started_at: string
          target_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          ended_at?: string | null
          ended_how?: string | null
          id?: string
          started_at?: string
          target_id: string
        }
        Update: {
          admin_id?: string
          ended_at?: string | null
          ended_how?: string | null
          id?: string
          started_at?: string
          target_id?: string
        }
        Relationships: []
      }
      job_title_suggestions: {
        Row: {
          created_at: string
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
        }
        Relationships: []
      }
      maintenance_categories: {
        Row: {
          color: string
          created_at: string
          icon: string
          id: string
          is_custom: boolean
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          icon?: string
          id?: string
          is_custom?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          color?: string
          created_at?: string
          icon?: string
          id?: string
          is_custom?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      maintenance_issues: {
        Row: {
          ack_required: boolean
          acknowledged_at: string | null
          acknowledged_by: string | null
          acknowledged_note: string | null
          assigned_to: string | null
          category: string
          close_out_photo_url: string | null
          created_at: string
          description: string | null
          id: string
          is_archived: boolean
          is_draft: boolean
          location_detail: string | null
          photo_url: string | null
          photo_urls: string[]
          priority: string
          progress_note: string | null
          progress_note_at: string | null
          progress_note_by: string | null
          property_id: string | null
          related_issue_id: string | null
          reported_by: string
          resolved_at: string | null
          scheduled_date: string | null
          source: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ack_required?: boolean
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          acknowledged_note?: string | null
          assigned_to?: string | null
          category?: string
          close_out_photo_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          is_draft?: boolean
          location_detail?: string | null
          photo_url?: string | null
          photo_urls?: string[]
          priority?: string
          progress_note?: string | null
          progress_note_at?: string | null
          progress_note_by?: string | null
          property_id?: string | null
          related_issue_id?: string | null
          reported_by: string
          resolved_at?: string | null
          scheduled_date?: string | null
          source?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          ack_required?: boolean
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          acknowledged_note?: string | null
          assigned_to?: string | null
          category?: string
          close_out_photo_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          is_draft?: boolean
          location_detail?: string | null
          photo_url?: string | null
          photo_urls?: string[]
          priority?: string
          progress_note?: string | null
          progress_note_at?: string | null
          progress_note_by?: string | null
          property_id?: string | null
          related_issue_id?: string | null
          reported_by?: string
          resolved_at?: string | null
          scheduled_date?: string | null
          source?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_issues_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_issues_related_issue_id_fkey"
            columns: ["related_issue_id"]
            isOneToOne: false
            referencedRelation: "maintenance_issues"
            referencedColumns: ["id"]
          },
        ]
      }
      manuals: {
        Row: {
          category: string
          content_en: string | null
          content_es: string | null
          cover_image_url: string | null
          created_at: string
          created_by: string | null
          file_url: string | null
          id: string
          is_universal: boolean
          property_id: string | null
          title_en: string
          title_es: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          content_en?: string | null
          content_es?: string | null
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          file_url?: string | null
          id?: string
          is_universal?: boolean
          property_id?: string | null
          title_en: string
          title_es?: string | null
          updated_at?: string
        }
        Update: {
          category?: string
          content_en?: string | null
          content_es?: string | null
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          file_url?: string | null
          id?: string
          is_universal?: boolean
          property_id?: string | null
          title_en?: string
          title_es?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "manuals_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reactions: {
        Row: {
          created_at: string
          emoji: string
          id: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          audio_duration_sec: number | null
          content_media_url: string | null
          content_text: string | null
          created_at: string
          delivery_status: string
          id: string
          is_ai_generated: boolean
          is_starred: boolean
          media_type: string | null
          reactions: Json | null
          reply_to_id: string | null
          seen_by: string[] | null
          sender_id: string | null
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          audio_duration_sec?: number | null
          content_media_url?: string | null
          content_text?: string | null
          created_at?: string
          delivery_status?: string
          id?: string
          is_ai_generated?: boolean
          is_starred?: boolean
          media_type?: string | null
          reactions?: Json | null
          reply_to_id?: string | null
          seen_by?: string[] | null
          sender_id?: string | null
          thread_id: string
        }
        Update: {
          audio_duration_sec?: number | null
          content_media_url?: string | null
          content_text?: string | null
          created_at?: string
          delivery_status?: string
          id?: string
          is_ai_generated?: boolean
          is_starred?: boolean
          media_type?: string | null
          reactions?: Json | null
          reply_to_id?: string | null
          seen_by?: string[] | null
          sender_id?: string | null
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          acknowledged_by: string[]
          action_url: string | null
          actor_id: string | null
          body: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          history: NonNullable<Json>
          id: string
          is_read: boolean
          property_id: string | null
          receipt_sent_at: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_by?: string[]
          action_url?: string | null
          actor_id?: string | null
          body?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          history?: NonNullable<Json>
          id?: string
          is_read?: boolean
          property_id?: string | null
          receipt_sent_at?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          acknowledged_by?: string[]
          action_url?: string | null
          actor_id?: string | null
          body?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          history?: NonNullable<Json>
          id?: string
          is_read?: boolean
          property_id?: string | null
          receipt_sent_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      order_library_items: {
        Row: {
          asin: string | null
          category: string
          created_at: string
          created_by: string | null
          default_quantity: string | null
          id: string
          image_url: string | null
          name: string
          not_available_in_uk: boolean
          notes: string | null
          property_ids: string[]
          purchase: string | null
          search_aliases: string[]
          send_on_plane: boolean
          size: string | null
          status: string
          substitutions_allowed: boolean
          uk_asin: string | null
          uk_website_url: string | null
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          asin?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          default_quantity?: string | null
          id?: string
          image_url?: string | null
          name: string
          not_available_in_uk?: boolean
          notes?: string | null
          property_ids?: string[]
          purchase?: string | null
          search_aliases?: string[]
          send_on_plane?: boolean
          size?: string | null
          status?: string
          substitutions_allowed?: boolean
          uk_asin?: string | null
          uk_website_url?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          asin?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          default_quantity?: string | null
          id?: string
          image_url?: string | null
          name?: string
          not_available_in_uk?: boolean
          notes?: string | null
          property_ids?: string[]
          purchase?: string | null
          search_aliases?: string[]
          send_on_plane?: boolean
          size?: string | null
          status?: string
          substitutions_allowed?: boolean
          uk_asin?: string | null
          uk_website_url?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      order_list_draft_lines: {
        Row: {
          comment: string | null
          id: string
          library_item_id: string
          photo_url: string | null
          quantity: string | null
          template_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          id?: string
          library_item_id: string
          photo_url?: string | null
          quantity?: string | null
          template_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          comment?: string | null
          id?: string
          library_item_id?: string
          photo_url?: string | null
          quantity?: string | null
          template_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_list_draft_lines_library_item_id_fkey"
            columns: ["library_item_id"]
            isOneToOne: false
            referencedRelation: "order_library_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_list_draft_lines_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      order_list_items: {
        Row: {
          created_at: string
          id: string
          library_item_id: string
          sort_order: number
          template_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          library_item_id: string
          sort_order?: number
          template_id: string
        }
        Update: {
          created_at?: string
          id?: string
          library_item_id?: string
          sort_order?: number
          template_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_list_items_library_item_id_fkey"
            columns: ["library_item_id"]
            isOneToOne: false
            referencedRelation: "order_library_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_list_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      order_list_submissions: {
        Row: {
          created_at: string
          id: string
          lines: NonNullable<Json>
          order_id: string | null
          property_id: string | null
          submitted_by: string
          template_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lines?: NonNullable<Json>
          order_id?: string | null
          property_id?: string | null
          submitted_by: string
          template_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          lines?: NonNullable<Json>
          order_id?: string | null
          property_id?: string | null
          submitted_by?: string
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_list_submissions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          assigned_to: string | null
          carrier: string | null
          created_at: string
          created_by: string | null
          delivered_at: string | null
          description: string | null
          expected_delivery: string | null
          id: string
          notes: string | null
          packing_list: string | null
          property_id: string | null
          source_task_id: string | null
          status: string
          title: string
          tracking_number: string | null
          tracking_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          carrier?: string | null
          created_at?: string
          created_by?: string | null
          delivered_at?: string | null
          description?: string | null
          expected_delivery?: string | null
          id?: string
          notes?: string | null
          packing_list?: string | null
          property_id?: string | null
          source_task_id?: string | null
          status?: string
          title: string
          tracking_number?: string | null
          tracking_url?: string | null
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          carrier?: string | null
          created_at?: string
          created_by?: string | null
          delivered_at?: string | null
          description?: string | null
          expected_delivery?: string | null
          id?: string
          notes?: string | null
          packing_list?: string | null
          property_id?: string | null
          source_task_id?: string | null
          status?: string
          title?: string
          tracking_number?: string | null
          tracking_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      planned_maintenance: {
        Row: {
          assigned_to: string | null
          calendar_event_id: string | null
          created_at: string
          created_by: string | null
          date_type: string
          description: string | null
          id: string
          last_service_date: string | null
          property_id: string | null
          recurrence_months: number | null
          reminder_days: number
          scheduled_date: string | null
          scheduled_end_date: string | null
          scheduled_month: number | null
          scheduled_time: string | null
          scheduled_year: number | null
          status: string
          title: string
          updated_at: string
          vendor_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          calendar_event_id?: string | null
          created_at?: string
          created_by?: string | null
          date_type?: string
          description?: string | null
          id?: string
          last_service_date?: string | null
          property_id?: string | null
          recurrence_months?: number | null
          reminder_days?: number
          scheduled_date?: string | null
          scheduled_end_date?: string | null
          scheduled_month?: number | null
          scheduled_time?: string | null
          scheduled_year?: number | null
          status?: string
          title: string
          updated_at?: string
          vendor_id?: string | null
        }
        Update: {
          assigned_to?: string | null
          calendar_event_id?: string | null
          created_at?: string
          created_by?: string | null
          date_type?: string
          description?: string | null
          id?: string
          last_service_date?: string | null
          property_id?: string | null
          recurrence_months?: number | null
          reminder_days?: number
          scheduled_date?: string | null
          scheduled_end_date?: string | null
          scheduled_month?: number | null
          scheduled_time?: string | null
          scheduled_year?: number | null
          status?: string
          title?: string
          updated_at?: string
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "planned_maintenance_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planned_maintenance_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      private_config: {
        Row: {
          created_at: string
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
          value: string
        }
        Update: {
          created_at?: string
          key?: string
          value?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          annual_leave_days: number | null
          archive_note: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_property_ids: string[] | null
          avatar_url: string | null
          birthday: string | null
          contracted_days_per_week: number | null
          contracted_hours_per_week: number | null
          created_at: string
          department: string | null
          full_name: string | null
          id: string
          is_archived: boolean
          is_draft: boolean
          is_schedulable: boolean
          job_title: string | null
          keep_until: string | null
          language_pref: Database["public"]["Enums"]["language_pref"]
          left_on: string | null
          level: string | null
          notes: string | null
          phone: string | null
          quick_actions: string[]
          section_permissions: Json | null
          start_date: string | null
          text_size: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          annual_leave_days?: number | null
          archive_note?: string | null
          archived_at?: string | null
          archived_by?: string | null
          assigned_property_ids?: string[] | null
          avatar_url?: string | null
          birthday?: string | null
          contracted_days_per_week?: number | null
          contracted_hours_per_week?: number | null
          created_at?: string
          department?: string | null
          full_name?: string | null
          id: string
          is_archived?: boolean
          is_draft?: boolean
          is_schedulable?: boolean
          job_title?: string | null
          keep_until?: string | null
          language_pref?: Database["public"]["Enums"]["language_pref"]
          left_on?: string | null
          level?: string | null
          notes?: string | null
          phone?: string | null
          quick_actions?: string[]
          section_permissions?: Json | null
          start_date?: string | null
          text_size?: string
          updated_at?: string
        }
        Update: {
          annual_leave_days?: number | null
          archive_note?: string | null
          archived_at?: string | null
          archived_by?: string | null
          assigned_property_ids?: string[] | null
          avatar_url?: string | null
          birthday?: string | null
          contracted_days_per_week?: number | null
          contracted_hours_per_week?: number | null
          created_at?: string
          department?: string | null
          full_name?: string | null
          id?: string
          is_archived?: boolean
          is_draft?: boolean
          is_schedulable?: boolean
          job_title?: string | null
          keep_until?: string | null
          language_pref?: Database["public"]["Enums"]["language_pref"]
          left_on?: string | null
          level?: string | null
          notes?: string | null
          phone?: string | null
          quick_actions?: string[]
          section_permissions?: Json | null
          start_date?: string | null
          text_size?: string
          updated_at?: string
        }
        Relationships: []
      }
      properties: {
        Row: {
          address: string
          city: string | null
          country: string | null
          created_at: string
          geofence_radius_m: number
          id: string
          image_url: string | null
          is_primary: boolean
          latitude: number | null
          longitude: number | null
          name: string
          occupied_by: string | null
          occupied_by_profile_id: string | null
          occupied_by_profile_ids: string[]
          sort_order: number
          status: Database["public"]["Enums"]["property_status"]
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          city?: string | null
          country?: string | null
          created_at?: string
          geofence_radius_m?: number
          id?: string
          image_url?: string | null
          is_primary?: boolean
          latitude?: number | null
          longitude?: number | null
          name: string
          occupied_by?: string | null
          occupied_by_profile_id?: string | null
          occupied_by_profile_ids?: string[]
          sort_order?: number
          status?: Database["public"]["Enums"]["property_status"]
          timezone?: string
          updated_at?: string
        }
        Update: {
          address?: string
          city?: string | null
          country?: string | null
          created_at?: string
          geofence_radius_m?: number
          id?: string
          image_url?: string | null
          is_primary?: boolean
          latitude?: number | null
          longitude?: number | null
          name?: string
          occupied_by?: string | null
          occupied_by_profile_id?: string | null
          occupied_by_profile_ids?: string[]
          sort_order?: number
          status?: Database["public"]["Enums"]["property_status"]
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "properties_occupied_by_profile_id_fkey"
            columns: ["occupied_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      property_rooms: {
        Row: {
          created_at: string
          id: string
          name: string
          property_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          property_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          property_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "property_rooms_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      property_rules: {
        Row: {
          applies_to_roles: string[]
          color: string
          created_at: string
          created_by: string | null
          description: string | null
          enacted_event_types: string[]
          enacted_keywords: string[]
          enacted_occupant_ids: string[]
          icon: string
          id: string
          is_active: boolean
          is_universal: boolean
          only_when_occupied: boolean
          property_id: string | null
          rejection_reason: string | null
          status: string
          submitted_by: string | null
          submitted_source: string
          title: string
          updated_at: string
          visible_to_user_ids: string[]
        }
        ComputedFields: never
        Insert: {
          applies_to_roles?: string[]
          color?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          enacted_event_types?: string[]
          enacted_keywords?: string[]
          enacted_occupant_ids?: string[]
          icon?: string
          id?: string
          is_active?: boolean
          is_universal?: boolean
          only_when_occupied?: boolean
          property_id?: string | null
          rejection_reason?: string | null
          status?: string
          submitted_by?: string | null
          submitted_source?: string
          title: string
          updated_at?: string
          visible_to_user_ids?: string[]
        }
        Update: {
          applies_to_roles?: string[]
          color?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          enacted_event_types?: string[]
          enacted_keywords?: string[]
          enacted_occupant_ids?: string[]
          icon?: string
          id?: string
          is_active?: boolean
          is_universal?: boolean
          only_when_occupied?: boolean
          property_id?: string | null
          rejection_reason?: string | null
          status?: string
          submitted_by?: string | null
          submitted_source?: string
          title?: string
          updated_at?: string
          visible_to_user_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "property_rules_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      report_baselines: {
        Row: {
          baseline_at: string
          kind: string
          set_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          baseline_at: string
          kind: string
          set_by?: string | null
          updated_at?: string
        }
        Update: {
          baseline_at?: string
          kind?: string
          set_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ronin_memories: {
        Row: {
          category: string
          content: string
          created_at: string
          id: string
          importance: number
          last_referenced_at: string | null
          property_id: string | null
          reference_count: number
          source: string
          subject_user_id: string | null
          summary: string
          tags: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          content: string
          created_at?: string
          id?: string
          importance?: number
          last_referenced_at?: string | null
          property_id?: string | null
          reference_count?: number
          source?: string
          subject_user_id?: string | null
          summary: string
          tags?: string[]
          updated_at?: string
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          id?: string
          importance?: number
          last_referenced_at?: string | null
          property_id?: string | null
          reference_count?: number
          source?: string
          subject_user_id?: string | null
          summary?: string
          tags?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ronin_memories_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      shopping_list_items: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          batch_id: string | null
          category: string
          created_at: string
          created_by: string | null
          id: string
          is_checked: boolean
          library_item_id: string | null
          name: string
          notes: string | null
          order_id: string | null
          ordered_at: string | null
          photo_url: string | null
          property_id: string | null
          quantity: string | null
          received_at: string | null
          received_by: string | null
          sent_at: string | null
          status: string
          updated_at: string
          urgent: boolean
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_checked?: boolean
          library_item_id?: string | null
          name: string
          notes?: string | null
          order_id?: string | null
          ordered_at?: string | null
          photo_url?: string | null
          property_id?: string | null
          quantity?: string | null
          received_at?: string | null
          received_by?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
          urgent?: boolean
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_checked?: boolean
          library_item_id?: string | null
          name?: string
          notes?: string | null
          order_id?: string | null
          ordered_at?: string | null
          photo_url?: string | null
          property_id?: string | null
          quantity?: string | null
          received_at?: string | null
          received_by?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
          urgent?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "shopping_list_items_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_items_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_leave_requests: {
        Row: {
          created_at: string
          created_by: string | null
          end_date: string
          id: string
          leave_type: string
          reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          staff_id: string
          start_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          end_date: string
          id?: string
          leave_type?: string
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          staff_id: string
          start_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          end_date?: string
          id?: string
          leave_type?: string
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          staff_id?: string
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      staff_schedule_publications: {
        Row: {
          id: string
          published_at: string
          published_by: string | null
          week_start: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          published_at?: string
          published_by?: string | null
          week_start: string
        }
        Update: {
          id?: string
          published_at?: string
          published_by?: string | null
          week_start?: string
        }
        Relationships: []
      }
      staff_schedule_shares: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          label: string | null
          revoked_at: string | null
          share_token: string
          updated_at: string
          week_end: string | null
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string | null
          revoked_at?: string | null
          share_token: string
          updated_at?: string
          week_end?: string | null
          week_start: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string | null
          revoked_at?: string | null
          share_token?: string
          updated_at?: string
          week_end?: string | null
          week_start?: string
        }
        Relationships: []
      }
      staff_schedules: {
        Row: {
          created_at: string
          created_by: string | null
          day_of_week: number
          effective_from: string
          effective_to: string | null
          end_time: string
          id: string
          is_active: boolean
          notes: string | null
          property_id: string | null
          staff_id: string
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          day_of_week: number
          effective_from?: string
          effective_to?: string | null
          end_time?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          property_id?: string | null
          staff_id: string
          start_time?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          day_of_week?: number
          effective_from?: string
          effective_to?: string | null
          end_time?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          property_id?: string | null
          staff_id?: string
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_schedules_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_shifts: {
        Row: {
          checklist_template_id: string | null
          created_at: string
          created_by: string | null
          end_time: string | null
          id: string
          notes: string | null
          property_id: string | null
          schedule_id: string | null
          shift_date: string
          staff_id: string
          start_time: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checklist_template_id?: string | null
          created_at?: string
          created_by?: string | null
          end_time?: string | null
          id?: string
          notes?: string | null
          property_id?: string | null
          schedule_id?: string | null
          shift_date: string
          staff_id: string
          start_time?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          checklist_template_id?: string | null
          created_at?: string
          created_by?: string | null
          end_time?: string | null
          id?: string
          notes?: string | null
          property_id?: string | null
          schedule_id?: string | null
          shift_date?: string
          staff_id?: string
          start_time?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_shifts_checklist_template_id_fkey"
            columns: ["checklist_template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_shifts_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_shifts_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "staff_schedules"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_time_settings: {
        Row: {
          address: string | null
          created_at: string
          currency: string
          daily_rate: number | null
          hourly_rate: number | null
          pay_basis: string
          payee_name: string | null
          rounding_minutes: number
          social_security_number: string | null
          staff_id: string
          time_tracking: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          currency?: string
          daily_rate?: number | null
          hourly_rate?: number | null
          pay_basis?: string
          payee_name?: string | null
          rounding_minutes?: number
          social_security_number?: string | null
          staff_id: string
          time_tracking?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          currency?: string
          daily_rate?: number | null
          hourly_rate?: number | null
          pay_basis?: string
          payee_name?: string | null
          rounding_minutes?: number
          social_security_number?: string | null
          staff_id?: string
          time_tracking?: string
          updated_at?: string
        }
        Relationships: []
      }
      system_events: {
        Row: {
          ai_response: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          event_type: string
          id: string
          payload: Json | null
          processed_by_ai: boolean
          property_id: string | null
          triggered_by: string | null
        }
        ComputedFields: never
        Insert: {
          ai_response?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          event_type: string
          id?: string
          payload?: Json | null
          processed_by_ai?: boolean
          property_id?: string | null
          triggered_by?: string | null
        }
        Update: {
          ai_response?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          event_type?: string
          id?: string
          payload?: Json | null
          processed_by_ai?: boolean
          property_id?: string | null
          triggered_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "system_events_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      tasks: {
        Row: {
          ack_required: boolean
          acknowledged_at: string | null
          acknowledged_by: string | null
          acknowledged_note: string | null
          ai_suggested: boolean
          assigned_department: string | null
          assigned_role: string | null
          assigned_to: string | null
          attachments: NonNullable<Json>
          category: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          description_en: string | null
          description_es: string | null
          due_date: string | null
          id: string
          is_draft: boolean
          linked_checklist_id: string | null
          linked_inventory_ids: string[]
          linked_planned_maintenance_id: string | null
          linked_shift_id: string | null
          photo_url: string | null
          priority: number
          property_id: string | null
          status: Database["public"]["Enums"]["task_status"]
          title_en: string
          title_es: string | null
          updated_at: string
          voice_note_url: string | null
        }
        ComputedFields: never
        Insert: {
          ack_required?: boolean
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          acknowledged_note?: string | null
          ai_suggested?: boolean
          assigned_department?: string | null
          assigned_role?: string | null
          assigned_to?: string | null
          attachments?: NonNullable<Json>
          category?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description_en?: string | null
          description_es?: string | null
          due_date?: string | null
          id?: string
          is_draft?: boolean
          linked_checklist_id?: string | null
          linked_inventory_ids?: string[]
          linked_planned_maintenance_id?: string | null
          linked_shift_id?: string | null
          photo_url?: string | null
          priority?: number
          property_id?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          title_en: string
          title_es?: string | null
          updated_at?: string
          voice_note_url?: string | null
        }
        Update: {
          ack_required?: boolean
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          acknowledged_note?: string | null
          ai_suggested?: boolean
          assigned_department?: string | null
          assigned_role?: string | null
          assigned_to?: string | null
          attachments?: NonNullable<Json>
          category?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description_en?: string | null
          description_es?: string | null
          due_date?: string | null
          id?: string
          is_draft?: boolean
          linked_checklist_id?: string | null
          linked_inventory_ids?: string[]
          linked_planned_maintenance_id?: string | null
          linked_shift_id?: string | null
          photo_url?: string | null
          priority?: number
          property_id?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          title_en?: string
          title_es?: string | null
          updated_at?: string
          voice_note_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_linked_checklist_id_fkey"
            columns: ["linked_checklist_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_linked_planned_maintenance_id_fkey"
            columns: ["linked_planned_maintenance_id"]
            isOneToOne: false
            referencedRelation: "planned_maintenance"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_linked_shift_id_fkey"
            columns: ["linked_shift_id"]
            isOneToOne: false
            referencedRelation: "staff_shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entries: {
        Row: {
          adj_in: string | null
          adj_out: string | null
          adj_reason: string | null
          approved_at: string | null
          approved_by: string | null
          clock_in: string
          clock_out: string | null
          created_at: string
          created_by: string | null
          flags: string[]
          id: string
          in_distance_m: number | null
          in_status: string | null
          note: string | null
          out_distance_m: number | null
          out_status: string | null
          property_id: string
          reason: string | null
          rounded_hours: number | null
          schedule_id: string | null
          scheduled_end: string | null
          scheduled_start: string | null
          shift_id: string | null
          source: string
          staff_id: string
          status: string
          timesheet_id: string | null
          updated_at: string
          visit_date: string
        }
        ComputedFields: never
        Insert: {
          adj_in?: string | null
          adj_out?: string | null
          adj_reason?: string | null
          approved_at?: string | null
          approved_by?: string | null
          clock_in: string
          clock_out?: string | null
          created_at?: string
          created_by?: string | null
          flags?: string[]
          id?: string
          in_distance_m?: number | null
          in_status?: string | null
          note?: string | null
          out_distance_m?: number | null
          out_status?: string | null
          property_id: string
          reason?: string | null
          rounded_hours?: number | null
          schedule_id?: string | null
          scheduled_end?: string | null
          scheduled_start?: string | null
          shift_id?: string | null
          source?: string
          staff_id: string
          status?: string
          timesheet_id?: string | null
          updated_at?: string
          visit_date: string
        }
        Update: {
          adj_in?: string | null
          adj_out?: string | null
          adj_reason?: string | null
          approved_at?: string | null
          approved_by?: string | null
          clock_in?: string
          clock_out?: string | null
          created_at?: string
          created_by?: string | null
          flags?: string[]
          id?: string
          in_distance_m?: number | null
          in_status?: string | null
          note?: string | null
          out_distance_m?: number | null
          out_status?: string | null
          property_id?: string
          reason?: string | null
          rounded_hours?: number | null
          schedule_id?: string | null
          scheduled_end?: string | null
          scheduled_start?: string | null
          shift_id?: string | null
          source?: string
          staff_id?: string
          status?: string
          timesheet_id?: string | null
          updated_at?: string
          visit_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "staff_shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entry_events: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          detail: NonNullable<Json>
          entry_id: string | null
          id: string
          staff_id: string | null
          timesheet_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          entry_id?: string | null
          id?: string
          staff_id?: string | null
          timesheet_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          entry_id?: string | null
          id?: string
          staff_id?: string | null
          timesheet_id?: string | null
        }
        Relationships: []
      }
      time_reminders_sent: {
        Row: {
          dedupe_key: string
          id: string
          kind: string
          sent_at: string
          staff_id: string | null
        }
        ComputedFields: never
        Insert: {
          dedupe_key: string
          id?: string
          kind: string
          sent_at?: string
          staff_id?: string | null
        }
        Update: {
          dedupe_key?: string
          id?: string
          kind?: string
          sent_at?: string
          staff_id?: string | null
        }
        Relationships: []
      }
      timesheet_adjustments: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          description: string
          id: string
          kind: string
          occurred_on: string | null
          period_start: string
          staff_id: string
          timesheet_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          description: string
          id?: string
          kind: string
          occurred_on?: string | null
          period_start: string
          staff_id: string
          timesheet_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          kind?: string
          occurred_on?: string | null
          period_start?: string
          staff_id?: string
          timesheet_id?: string | null
        }
        Relationships: []
      }
      timesheets: {
        Row: {
          adjustments_amount: number
          currency: string
          day_rate: number | null
          days_paid: number | null
          file_path: string | null
          hourly_rate: number | null
          hours_amount: number
          id: string
          issued_at: string
          issued_by: string | null
          lines: NonNullable<Json>
          paid_marked_at: string | null
          paid_marked_by: string | null
          paid_on: string | null
          pay_basis: string
          payee_name: string | null
          period_end: string
          period_start: string
          reopen_reason: string | null
          rounding_minutes: number
          staff_id: string
          status: string
          superseded_at: string | null
          supersedes_id: string | null
          total_amount: number
          total_hours: number
          version: number
        }
        ComputedFields: never
        Insert: {
          adjustments_amount?: number
          currency: string
          day_rate?: number | null
          days_paid?: number | null
          file_path?: string | null
          hourly_rate?: number | null
          hours_amount: number
          id?: string
          issued_at?: string
          issued_by?: string | null
          lines: NonNullable<Json>
          paid_marked_at?: string | null
          paid_marked_by?: string | null
          paid_on?: string | null
          pay_basis?: string
          payee_name?: string | null
          period_end: string
          period_start: string
          reopen_reason?: string | null
          rounding_minutes: number
          staff_id: string
          status?: string
          superseded_at?: string | null
          supersedes_id?: string | null
          total_amount: number
          total_hours: number
          version?: number
        }
        Update: {
          adjustments_amount?: number
          currency?: string
          day_rate?: number | null
          days_paid?: number | null
          file_path?: string | null
          hourly_rate?: number | null
          hours_amount?: number
          id?: string
          issued_at?: string
          issued_by?: string | null
          lines?: NonNullable<Json>
          paid_marked_at?: string | null
          paid_marked_by?: string | null
          paid_on?: string | null
          pay_basis?: string
          payee_name?: string | null
          period_end?: string
          period_start?: string
          reopen_reason?: string | null
          rounding_minutes?: number
          staff_id?: string
          status?: string
          superseded_at?: string | null
          supersedes_id?: string | null
          total_amount?: number
          total_hours?: number
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "timesheets_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "timesheets"
            referencedColumns: ["id"]
          },
        ]
      }
      user_preferences: {
        Row: {
          id: string
          key: string
          updated_at: string
          user_id: string
          value: Json | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          key: string
          updated_at?: string
          user_id: string
          value?: Json | null
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string
          user_id?: string
          value?: Json | null
        }
        Relationships: []
      }
      user_presence: {
        Row: {
          is_online: boolean
          last_seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          is_online?: boolean
          last_seen_at?: string
          user_id: string
        }
        Update: {
          is_online?: boolean
          last_seen_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_section_permissions: {
        Row: {
          can_add: boolean
          can_edit: boolean
          can_view: boolean
          id: string
          notifications: boolean
          scope: string | null
          section: string
          see_drafts: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          can_add?: boolean
          can_edit?: boolean
          can_view?: boolean
          id?: string
          notifications?: boolean
          scope?: string | null
          section: string
          see_drafts?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          can_add?: boolean
          can_edit?: boolean
          can_view?: boolean
          id?: string
          notifications?: boolean
          scope?: string | null
          section?: string
          see_drafts?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_section_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_stats: {
        Row: {
          badges_earned: string[] | null
          created_at: string
          current_streak: number
          id: string
          last_activity_date: string | null
          longest_streak: number
          points_total: number
          tasks_completed: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badges_earned?: string[] | null
          created_at?: string
          current_streak?: number
          id?: string
          last_activity_date?: string | null
          longest_streak?: number
          points_total?: number
          tasks_completed?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          badges_earned?: string[] | null
          created_at?: string
          current_streak?: number
          id?: string
          last_activity_date?: string | null
          longest_streak?: number
          points_total?: number
          tasks_completed?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_thread_settings: {
        Row: {
          id: string
          is_archived: boolean
          is_muted: boolean
          thread_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_archived?: boolean
          is_muted?: boolean
          thread_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          is_archived?: boolean
          is_muted?: boolean
          thread_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_thread_settings_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicles: {
        Row: {
          colour: string | null
          created_at: string
          created_by: string | null
          id: string
          make: string
          model: string
          notes: string | null
          owner_profile_id: string | null
          photo_url: string | null
          property_id: string | null
          sort_order: number
          updated_at: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          colour?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          make: string
          model: string
          notes?: string | null
          owner_profile_id?: string | null
          photo_url?: string | null
          property_id?: string | null
          sort_order?: number
          updated_at?: string
          year?: number | null
        }
        Update: {
          colour?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          make?: string
          model?: string
          notes?: string | null
          owner_profile_id?: string | null
          photo_url?: string | null
          property_id?: string | null
          sort_order?: number
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_contacts: {
        Row: {
          created_at: string
          email: string | null
          id: string
          is_primary: boolean
          job_title: string | null
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          job_title?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          vendor_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          job_title?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_contacts_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendors: {
        Row: {
          address: string | null
          category: string
          company: string | null
          created_at: string
          created_by: string | null
          description: string | null
          email: string | null
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          notes: string | null
          phone: string | null
          property_ids: string[]
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          category?: string
          company?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          property_ids?: string[]
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          category?: string
          company?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          property_ids?: string[]
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      checklist_completion_log: {
        Row: {
          checklist_title: string | null
          completed_at: string | null
          completion_date: string | null
          id: string | null
          items_done: number | null
          items_total: number | null
          person_id: string | null
          person_name: string | null
          property_id: string | null
          property_name: string | null
          source: string | null
          template_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      access_issues_from_report: { Args: { r: Json }; Returns: Json }
      access_snapshot_save: {
        Args: { _report: Json; _target: string }
        Returns: Json
      }
      acknowledge_entry: {
        Args: { _id: string; _kind: string; _note?: string }
        Returns: Json
      }
      acknowledge_notification: {
        Args: { _notif_id: string }
        Returns: undefined
      }
      acknowledge_notification_receipt: {
        Args: { _notification_id: string }
        Returns: Json
      }
      activate_draft_profile: {
        Args: { _draft_id: string; _new_id: string }
        Returns: Json
      }
      add_manual_time_entry: {
        Args: {
          _in: string
          _note: string
          _out: string
          _property: string
          _staff: string
          _visit_reason: string
          _why: string
        }
        Returns: string
      }
      add_request_to_library:
        | {
            Args: {
              _aliases?: string[]
              _all_houses?: boolean
              _asin?: string
              _category?: string
              _default_quantity?: string
              _name: string
              _notes?: string
              _request_id: string
              _size?: string
              _substitutions_allowed?: boolean
              _use_existing_item?: string
              _website_url?: string
            }
            Returns: Json
          }
        | {
            Args: {
              _aliases: string[]
              _all_houses: boolean
              _asin: string
              _category: string
              _default_quantity: string
              _fields: Json
              _name: string
              _notes: string
              _request_id: string
              _size: string
              _substitutions_allowed: boolean
              _use_existing_item: string
              _website_url: string
            }
            Returns: Json
          }
      admin_access_check_person: { Args: { _target: string }; Returns: Json }
      admin_access_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_clear_duplicate_notifications: {
        Args: { _target: string }
        Returns: number
      }
      admin_clear_notifications: {
        Args: { _only_read?: boolean; _target: string }
        Returns: number
      }
      admin_delete_notifications: {
        Args: { _ids: string[]; _target: string }
        Returns: number
      }
      admin_their_view: { Args: { _target: string }; Returns: Json }
      admin_visibility_report: {
        Args: { _log?: boolean; _target: string }
        Returns: Json
      }
      approve_time_entries: { Args: { _ids: string[] }; Returns: number }
      archive_blockers: { Args: { _profile_id: string }; Returns: Json }
      archive_profile: {
        Args: {
          _keep_until?: string
          _left_on: string
          _note?: string
          _profile_id: string
        }
        Returns: Json
      }
      archive_profile_core: {
        Args: {
          _actor: string
          _keep_until: string
          _left_on: string
          _note: string
          _profile_id: string
        }
        Returns: Json
      }
      batch_mark_messages_seen: {
        Args: { _message_ids: string[]; _user_id: string }
        Returns: undefined
      }
      can_clock_in: { Args: { _uid: string }; Returns: boolean }
      can_edit_contacts: { Args: { _user_id: string }; Returns: boolean }
      can_edit_maintenance: { Args: { _user_id: string }; Returns: boolean }
      can_edit_orders: { Args: { _user_id: string }; Returns: boolean }
      can_edit_properties: { Args: { _user_id: string }; Returns: boolean }
      can_see_schedule_drafts: { Args: { _uid: string }; Returns: boolean }
      can_see_section: {
        Args: { _section: string; _user_id: string }
        Returns: boolean
      }
      can_see_staff_member: {
        Args: { _staff: string; _viewer: string }
        Returns: boolean
      }
      can_user_see_checklist: {
        Args: {
          _template_assigned_dept: string
          _template_assigned_role: string
        }
        Returns: boolean
      }
      clock_in: {
        Args: {
          _accuracy_m?: number
          _client_time?: string
          _lat?: number
          _lng?: number
          _manual_time?: boolean
          _property_id?: string
        }
        Returns: Json
      }
      clock_out: {
        Args: {
          _accuracy_m?: number
          _client_time?: string
          _lat?: number
          _lng?: number
          _manual_time?: boolean
          _reason?: string
        }
        Returns: Json
      }
      confirm_items_received: { Args: { _ids: string[] }; Returns: number }
      create_checklist_tasks_for_todays_shifts: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      create_order_from_requests: {
        Args: { _expected_delivery?: string; _ids: string[]; _title?: string }
        Returns: string
      }
      distance_m: {
        Args: { _lat1: number; _lat2: number; _lng1: number; _lng2: number }
        Returns: number
      }
      edit_time_entry: {
        Args: {
          _adj_in: string
          _adj_out: string
          _id: string
          _note?: string
          _visit_reason?: string
          _why: string
        }
        Returns: undefined
      }
      effective_visits: {
        Args: { _from: string; _staff: string; _to: string }
        Returns: {
          end_time: string
          notes: string
          property_id: string
          property_name: string
          schedule_id: string
          shift_id: string
          source: string
          start_time: string
          visit_date: string
        }[]
      }
      end_impersonation: {
        Args: { _how?: string; _log_id: string }
        Returns: undefined
      }
      get_staff_schedule_profiles: {
        Args: Record<PropertyKey, never>
        Returns: {
          annual_leave_days: number
          assigned_property_ids: string[]
          avatar_url: string
          contracted_days_per_week: number
          contracted_hours_per_week: number
          department: string
          full_name: string
          id: string
          is_draft: boolean
          job_title: string
          start_date: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      ids_with_login: { Args: { _ids: string[] }; Returns: string[] }
      is_admin_user: { Args: { _uid: string }; Returns: boolean }
      is_team_member: { Args: { _uid: string }; Returns: boolean }
      issue_timesheet:
        | {
            Args: { _period_start: string; _staff_id: string }
            Returns: string
          }
        | {
            Args: { _early: boolean; _period_start: string; _staff_id: string }
            Returns: string
          }
      library_similar_items: {
        Args: { _name: string; _property_id?: string }
        Returns: {
          asin: string
          id: string
          image_url: string
          name: string
          property_ids: string[]
          score: number
          size: string
        }[]
      }
      mark_time_entry_not_worked: {
        Args: { _id: string; _why: string }
        Returns: undefined
      }
      mark_timesheet_paid: {
        Args: { _paid_on?: string; _timesheet_id: string }
        Returns: undefined
      }
      my_clock_status: { Args: Record<PropertyKey, never>; Returns: Json }
      notify_ronin_overdue_tasks: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      notify_todays_birthdays: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      people_with_login: { Args: Record<PropertyKey, never>; Returns: string[] }
      profile_ids_who_can_see: {
        Args: { _sections: string[] }
        Returns: string[]
      }
      prune_old_notifications: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      prune_old_system_events: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      reopen_timesheet: {
        Args: { _reason: string; _timesheet_id: string }
        Returns: undefined
      }
      request_repeat_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          last_at: string
          name_key: string
          times: number
        }[]
      }
      revoke_user_sessions: { Args: { _uid: string }; Returns: number }
      round_work_hours: {
        Args: { _minutes: number; _step?: number }
        Returns: number
      }
      run_access_scan: { Args: Record<PropertyKey, never>; Returns: number }
      safe_tz: { Args: { _tz: string }; Returns: string }
      schedule_week_is_draft: { Args: { _d: string }; Returns: boolean }
      section_can_add: {
        Args: { _section: string; _uid: string }
        Returns: boolean
      }
      send_request_list: {
        Args: { _ids?: string[]; _property_id: string }
        Returns: Json
      }
      set_property_location: {
        Args: {
          _lat: number
          _lng: number
          _property_id: string
          _radius_m?: number
        }
        Returns: undefined
      }
      set_report_baseline: {
        Args: { _at?: string; _kind: string }
        Returns: string
      }
      set_timesheet_file: {
        Args: { _path: string; _timesheet_id: string }
        Returns: undefined
      }
      set_visit_reason: {
        Args: { _entry_id: string; _reason: string }
        Returns: undefined
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      similar_open_repairs: {
        Args: { _property_id: string; _title: string }
        Returns: {
          created_at: string
          id: string
          minutes_ago: number
          score: number
          status: string
          title: string
        }[]
      }
      team_contact_emails: {
        Args: { _ids: string[] }
        Returns: {
          email: string
          id: string
        }[]
      }
      timesheet_overview: {
        Args: { _period_start: string }
        Returns: {
          attention_count: number
          full_name: string
          payee_name: string
          pending_count: number
          staff_id: string
          timesheet_id: string
          timesheet_status: string
          timesheet_version: number
          total_hours: number
          visits: number
        }[]
      }
      unarchive_profile: { Args: { _profile_id: string }; Returns: undefined }
      undo_items_received: { Args: { _ids: string[] }; Returns: number }
      user_can_access_property: {
        Args: { _property_id: string; _user_id: string }
        Returns: boolean
      }
      visible_staff_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      visit_reason_label: { Args: { _c: string }; Returns: string }
    }
    Enums: {
      app_role: "master_admin" | "admin" | "manager" | "staff" | "principal"
      asset_category:
        | "vehicle"
        | "appliance"
        | "art"
        | "tech"
        | "furniture"
        | "other"
      language_pref: "en" | "es"
      property_status:
        | "occupied"
        | "vacant"
        | "maintenance"
        | "under_construction"
        | "for_sale"
      task_status: "pending" | "in_progress" | "completed" | "urgent"
      thread_type: "private" | "group" | "system_ai" | "property"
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
      app_role: ["master_admin", "admin", "manager", "staff", "principal"],
      asset_category: [
        "vehicle",
        "appliance",
        "art",
        "tech",
        "furniture",
        "other",
      ],
      language_pref: ["en", "es"],
      property_status: [
        "occupied",
        "vacant",
        "maintenance",
        "under_construction",
        "for_sale",
      ],
      task_status: ["pending", "in_progress", "completed", "urgent"],
      thread_type: ["private", "group", "system_ai", "property"],
    },
  },
} as const
