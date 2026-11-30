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
    PostgrestVersion: "14.18"
  }
  facodi: {
    Tables: {
      analysis_job_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          job_id: string
          message: string | null
          metadata: Json
        }
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          job_id: string
          message?: string | null
          metadata?: Json
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          job_id?: string
          message?: string | null
          metadata?: Json
        }
        Relationships: [
          {
            foreignKeyName: "analysis_job_events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "analysis_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      analysis_jobs: {
        Row: {
          attempts: number
          completed_at: string | null
          created_at: string
          current_step: string
          error_code: string | null
          error_message: string | null
          id: string
          input_payload: Json
          input_url: string | null
          job_type: string
          learning_object_id: string | null
          lease_expires_at: string | null
          lease_token: string | null
          next_attempt_at: string
          request_source: string
          requested_by: string | null
          resource_suggestion_id: string | null
          result_payload: Json
          started_at: string | null
          status: string
          updated_at: string
          video_id: string | null
          youtube_video_id: string | null
        }
        Insert: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          current_step?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          input_payload?: Json
          input_url?: string | null
          job_type?: string
          learning_object_id?: string | null
          lease_expires_at?: string | null
          lease_token?: string | null
          next_attempt_at?: string
          request_source?: string
          requested_by?: string | null
          resource_suggestion_id?: string | null
          result_payload?: Json
          started_at?: string | null
          status?: string
          updated_at?: string
          video_id?: string | null
          youtube_video_id?: string | null
        }
        Update: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          current_step?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          input_payload?: Json
          input_url?: string | null
          job_type?: string
          learning_object_id?: string | null
          lease_expires_at?: string | null
          lease_token?: string | null
          next_attempt_at?: string
          request_source?: string
          requested_by?: string | null
          resource_suggestion_id?: string | null
          result_payload?: Json
          started_at?: string | null
          status?: string
          updated_at?: string
          video_id?: string | null
          youtube_video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analysis_jobs_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analysis_jobs_resource_suggestion_id_fkey"
            columns: ["resource_suggestion_id"]
            isOneToOne: false
            referencedRelation: "resource_suggestions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analysis_jobs_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "youtube_videos"
            referencedColumns: ["id"]
          },
        ]
      }
      analysis_results: {
        Row: {
          confidence_score: number | null
          created_at: string
          id: string
          job_id: string | null
          learning_object_id: string
          payload: Json
          provider: string | null
          provider_model: string | null
          result_type: string
          summary: string | null
        }
        Insert: {
          confidence_score?: number | null
          created_at?: string
          id?: string
          job_id?: string | null
          learning_object_id: string
          payload?: Json
          provider?: string | null
          provider_model?: string | null
          result_type: string
          summary?: string | null
        }
        Update: {
          confidence_score?: number | null
          created_at?: string
          id?: string
          job_id?: string | null
          learning_object_id?: string
          payload?: Json
          provider?: string | null
          provider_model?: string | null
          result_type?: string
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analysis_results_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "analysis_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analysis_results_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      community_participation_requests: {
        Row: {
          consent_to_contact: boolean
          created_at: string
          id: string
          interest: string
          motivation: string
          portfolio_url: string | null
          review_note: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          submitted_by: string
        }
        Insert: {
          consent_to_contact?: boolean
          created_at?: string
          id?: string
          interest: string
          motivation: string
          portfolio_url?: string | null
          review_note?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          submitted_by: string
        }
        Update: {
          consent_to_contact?: boolean
          created_at?: string
          id?: string
          interest?: string
          motivation?: string
          portfolio_url?: string | null
          review_note?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          submitted_by?: string
        }
        Relationships: []
      }
      competencies: {
        Row: {
          code: string | null
          created_at: string
          description: string | null
          id: string
          learning_object_id: string | null
          level: string | null
          metadata: Json
          title: string
          updated_at: string
        }
        Insert: {
          code?: string | null
          created_at?: string
          description?: string | null
          id?: string
          learning_object_id?: string | null
          level?: string | null
          metadata?: Json
          title: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          description?: string | null
          id?: string
          learning_object_id?: string | null
          level?: string | null
          metadata?: Json
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "competencies_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      course_curriculum_archives: {
        Row: {
          academic_year: string
          comparison: Json
          course_id: string
          created_at: string
          id: string
          metadata: Json
          official_source_url: string
          plan: Json
          programme_ects: number | null
          published: boolean
          status: string
          unique_unit_count: number
          updated_at: string
        }
        Insert: {
          academic_year: string
          comparison?: Json
          course_id: string
          created_at?: string
          id: string
          metadata?: Json
          official_source_url: string
          plan?: Json
          programme_ects?: number | null
          published?: boolean
          status: string
          unique_unit_count: number
          updated_at?: string
        }
        Update: {
          academic_year?: string
          comparison?: Json
          course_id?: string
          created_at?: string
          id?: string
          metadata?: Json
          official_source_url?: string
          plan?: Json
          programme_ects?: number | null
          published?: boolean
          status?: string
          unique_unit_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_curriculum_archives_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "course_unit_content_coverage"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "course_curriculum_archives_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_editorial_review_decisions: {
        Row: {
          course_id: string
          decision: string
          id: string
          issue_key: string
          issue_kind: string
          metadata: Json
          review_note: string
          reviewed_at: string
          reviewed_by: string
          target_object_id: string
        }
        Insert: {
          course_id: string
          decision: string
          id?: string
          issue_key: string
          issue_kind: string
          metadata?: Json
          review_note: string
          reviewed_at?: string
          reviewed_by: string
          target_object_id: string
        }
        Update: {
          course_id?: string
          decision?: string
          id?: string
          issue_key?: string
          issue_kind?: string
          metadata?: Json
          review_note?: string
          reviewed_at?: string
          reviewed_by?: string
          target_object_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_editorial_review_decisions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "course_unit_content_coverage"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "course_editorial_review_decisions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_editorial_review_decisions_target_object_id_fkey"
            columns: ["target_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          code: string | null
          created_at: string
          degree_type: string | null
          description_html: string | null
          duration_semesters: number | null
          ects_total: number | null
          external_id: string | null
          external_source: string
          id: string
          institution: string | null
          language: string | null
          learning_object_id: string | null
          metadata: Json
          normalized_title: string | null
          plan_url: string | null
          published: boolean
          school: string | null
          slug: string
          source_url: string | null
          status: string
          summary: string | null
          synced_at: string | null
          title: string
          updated_at: string
        }
        Insert: {
          code?: string | null
          created_at?: string
          degree_type?: string | null
          description_html?: string | null
          duration_semesters?: number | null
          ects_total?: number | null
          external_id?: string | null
          external_source?: string
          id?: string
          institution?: string | null
          language?: string | null
          learning_object_id?: string | null
          metadata?: Json
          normalized_title?: string | null
          plan_url?: string | null
          published?: boolean
          school?: string | null
          slug: string
          source_url?: string | null
          status?: string
          summary?: string | null
          synced_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          degree_type?: string | null
          description_html?: string | null
          duration_semesters?: number | null
          ects_total?: number | null
          external_id?: string | null
          external_source?: string
          id?: string
          institution?: string | null
          language?: string | null
          learning_object_id?: string | null
          metadata?: Json
          normalized_title?: string | null
          plan_url?: string | null
          published?: boolean
          school?: string | null
          slug?: string
          source_url?: string | null
          status?: string
          summary?: string | null
          synced_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: true
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      curricular_units: {
        Row: {
          code: string | null
          course_id: string
          created_at: string
          description_html: string | null
          ects: number | null
          external_id: string | null
          external_source: string
          id: string
          language: string | null
          learning_object_id: string | null
          metadata: Json
          normalized_title: string | null
          plan_url: string | null
          position: number | null
          published: boolean
          semester: number | null
          slug: string | null
          source_url: string | null
          status: string
          summary: string | null
          synced_at: string | null
          title: string
          updated_at: string
          year: number | null
        }
        Insert: {
          code?: string | null
          course_id: string
          created_at?: string
          description_html?: string | null
          ects?: number | null
          external_id?: string | null
          external_source?: string
          id?: string
          language?: string | null
          learning_object_id?: string | null
          metadata?: Json
          normalized_title?: string | null
          plan_url?: string | null
          position?: number | null
          published?: boolean
          semester?: number | null
          slug?: string | null
          source_url?: string | null
          status?: string
          summary?: string | null
          synced_at?: string | null
          title: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          code?: string | null
          course_id?: string
          created_at?: string
          description_html?: string | null
          ects?: number | null
          external_id?: string | null
          external_source?: string
          id?: string
          language?: string | null
          learning_object_id?: string | null
          metadata?: Json
          normalized_title?: string | null
          plan_url?: string | null
          position?: number | null
          published?: boolean
          semester?: number | null
          slug?: string | null
          source_url?: string | null
          status?: string
          summary?: string | null
          synced_at?: string | null
          title?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "curricular_units_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "course_unit_content_coverage"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "curricular_units_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curricular_units_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: true
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          checksum: string | null
          created_at: string
          id: string
          language: string
          learning_object_id: string | null
          metadata: Json
          mime_type: string | null
          source_url: string | null
          storage_path: string | null
          title: string
          updated_at: string
        }
        Insert: {
          checksum?: string | null
          created_at?: string
          id?: string
          language?: string
          learning_object_id?: string | null
          metadata?: Json
          mime_type?: string | null
          source_url?: string | null
          storage_path?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          checksum?: string | null
          created_at?: string
          id?: string
          language?: string
          learning_object_id?: string | null
          metadata?: Json
          mime_type?: string | null
          source_url?: string | null
          storage_path?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      editorial_playlist_progress: {
        Row: {
          completed_at: string | null
          completion_source: string
          created_at: string
          last_position_seconds: number
          playlist_id: string
          updated_at: string
          user_id: string
          video_id: string
        }
        Insert: {
          completed_at?: string | null
          completion_source?: string
          created_at?: string
          last_position_seconds?: number
          playlist_id: string
          updated_at?: string
          user_id: string
          video_id: string
        }
        Update: {
          completed_at?: string | null
          completion_source?: string
          created_at?: string
          last_position_seconds?: number
          playlist_id?: string
          updated_at?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "editorial_playlist_progress_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "editorial_playlist_progress_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      email_outbox: {
        Row: {
          attempts: number
          created_at: string
          event_key: string
          event_payload: Json
          failure_code: string | null
          first_attempt_at: string | null
          id: string
          locked_at: string | null
          next_attempt_at: string
          playlist_id: string | null
          provider_message_id: string | null
          recipient_user_id: string | null
          sent_at: string | null
          state: string
          suggestion_id: string | null
          template_name: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          event_key: string
          event_payload?: Json
          failure_code?: string | null
          first_attempt_at?: string | null
          id?: string
          locked_at?: string | null
          next_attempt_at?: string
          playlist_id?: string | null
          provider_message_id?: string | null
          recipient_user_id?: string | null
          sent_at?: string | null
          state?: string
          suggestion_id?: string | null
          template_name: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          event_key?: string
          event_payload?: Json
          failure_code?: string | null
          first_attempt_at?: string | null
          id?: string
          locked_at?: string | null
          next_attempt_at?: string
          playlist_id?: string | null
          provider_message_id?: string | null
          recipient_user_id?: string | null
          sent_at?: string | null
          state?: string
          suggestion_id?: string | null
          template_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_outbox_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "playlists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_outbox_suggestion_id_fkey"
            columns: ["suggestion_id"]
            isOneToOne: false
            referencedRelation: "resource_suggestions"
            referencedColumns: ["id"]
          },
        ]
      }
      email_template_catalog: {
        Row: {
          audience: string
          body_html: string
          delivery_enabled: boolean
          locale: string
          review_status: string
          site_origin: string
          subject: string
          template_key: string
          template_source_path: string
          updated_at: string
          version: number
        }
        Insert: {
          audience?: string
          body_html: string
          delivery_enabled?: boolean
          locale?: string
          review_status?: string
          site_origin?: string
          subject: string
          template_key: string
          template_source_path: string
          updated_at?: string
          version?: number
        }
        Update: {
          audience?: string
          body_html?: string
          delivery_enabled?: boolean
          locale?: string
          review_status?: string
          site_origin?: string
          subject?: string
          template_key?: string
          template_source_path?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      embeddings: {
        Row: {
          content_hash: string | null
          created_at: string
          dimensions: number | null
          embedding: Json
          id: string
          learning_object_id: string
          metadata: Json
          model: string
          provider: string
        }
        Insert: {
          content_hash?: string | null
          created_at?: string
          dimensions?: number | null
          embedding: Json
          id?: string
          learning_object_id: string
          metadata?: Json
          model: string
          provider: string
        }
        Update: {
          content_hash?: string | null
          created_at?: string
          dimensions?: number | null
          embedding?: Json
          id?: string
          learning_object_id?: string
          metadata?: Json
          model?: string
          provider?: string
        }
        Relationships: [
          {
            foreignKeyName: "embeddings_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          course_id: string
          enrolled_at: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          course_id: string
          enrolled_at?: string
          id?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          course_id?: string
          enrolled_at?: string
          id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "course_unit_content_coverage"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      external_sources: {
        Row: {
          created_at: string
          external_id: string | null
          id: string
          imported_at: string | null
          learning_object_id: string | null
          metadata: Json
          source_type: string
          source_url: string | null
          title: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          external_id?: string | null
          id?: string
          imported_at?: string | null
          learning_object_id?: string | null
          metadata?: Json
          source_type: string
          source_url?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          external_id?: string | null
          id?: string
          imported_at?: string | null
          learning_object_id?: string | null
          metadata?: Json
          source_type?: string
          source_url?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "external_sources_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      external_url_checks: {
        Row: {
          check_method: string
          check_status: string
          checked_at: string
          id: string
          learning_object_id: string
          metadata: Json
          notes: string
          observed_title: string | null
        }
        Insert: {
          check_method: string
          check_status: string
          checked_at?: string
          id?: string
          learning_object_id: string
          metadata?: Json
          notes?: string
          observed_title?: string | null
        }
        Update: {
          check_method?: string
          check_status?: string
          checked_at?: string
          id?: string
          learning_object_id?: string
          metadata?: Json
          notes?: string
          observed_title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "external_url_checks_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      generated_structures: {
        Row: {
          created_at: string
          created_by: string | null
          generated_by: string | null
          id: string
          prompt: Json
          result: Json
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          root_object_id: string | null
          status: string
          structure_type: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          generated_by?: string | null
          id?: string
          prompt?: Json
          result?: Json
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          root_object_id?: string | null
          status?: string
          structure_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          generated_by?: string | null
          id?: string
          prompt?: Json
          result?: Json
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          root_object_id?: string | null
          status?: string
          structure_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "generated_structures_root_object_id_fkey"
            columns: ["root_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      keywords: {
        Row: {
          created_at: string
          id: string
          keyword: string
          language: string
          learning_object_id: string
          metadata: Json
          normalized_keyword: string
          source: string
          weight: number
        }
        Insert: {
          created_at?: string
          id?: string
          keyword: string
          language?: string
          learning_object_id: string
          metadata?: Json
          normalized_keyword: string
          source?: string
          weight?: number
        }
        Update: {
          created_at?: string
          id?: string
          keyword?: string
          language?: string
          learning_object_id?: string
          metadata?: Json
          normalized_keyword?: string
          source?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "keywords_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_challenge_progress: {
        Row: {
          challenge_id: string
          completed_at: string
          model_kind: string
          user_id: string
        }
        Insert: {
          challenge_id: string
          completed_at?: string
          model_kind: string
          user_id?: string
        }
        Update: {
          challenge_id?: string
          completed_at?: string
          model_kind?: string
          user_id?: string
        }
        Relationships: []
      }
      learner_profiles: {
        Row: {
          adult_attested: boolean
          age_band: string | null
          created_at: string
          digital_confidence: number | null
          education_level: string | null
          employment_status: string | null
          impact_consented_at: string | null
          impact_notice_version: string | null
          impact_opt_in: boolean
          institution_type: string | null
          learning_context: string | null
          primary_goal: string | null
          region_group: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          adult_attested?: boolean
          age_band?: string | null
          created_at?: string
          digital_confidence?: number | null
          education_level?: string | null
          employment_status?: string | null
          impact_consented_at?: string | null
          impact_notice_version?: string | null
          impact_opt_in?: boolean
          institution_type?: string | null
          learning_context?: string | null
          primary_goal?: string | null
          region_group?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          adult_attested?: boolean
          age_band?: string | null
          created_at?: string
          digital_confidence?: number | null
          education_level?: string | null
          employment_status?: string | null
          impact_consented_at?: string | null
          impact_notice_version?: string | null
          impact_opt_in?: boolean
          institution_type?: string | null
          learning_context?: string | null
          primary_goal?: string | null
          region_group?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      learning_object_relations: {
        Row: {
          child_object_id: string
          confidence_score: number | null
          created_at: string
          created_by: string | null
          created_by_mechanism: string | null
          id: string
          metadata: Json
          parent_object_id: string
          position: number | null
          relation_type: string
          updated_at: string
          weight: number | null
        }
        Insert: {
          child_object_id: string
          confidence_score?: number | null
          created_at?: string
          created_by?: string | null
          created_by_mechanism?: string | null
          id?: string
          metadata?: Json
          parent_object_id: string
          position?: number | null
          relation_type: string
          updated_at?: string
          weight?: number | null
        }
        Update: {
          child_object_id?: string
          confidence_score?: number | null
          created_at?: string
          created_by?: string | null
          created_by_mechanism?: string | null
          id?: string
          metadata?: Json
          parent_object_id?: string
          position?: number | null
          relation_type?: string
          updated_at?: string
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_object_relations_child_object_id_fkey"
            columns: ["child_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_object_relations_parent_object_id_fkey"
            columns: ["parent_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_object_tags: {
        Row: {
          created_at: string
          learning_object_id: string
          tag_id: string
        }
        Insert: {
          created_at?: string
          learning_object_id: string
          tag_id: string
        }
        Update: {
          created_at?: string
          learning_object_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_object_tags_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_object_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_objects: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          keywords: string[]
          language: string
          metadata: Json
          object_type: string
          objectives: Json
          published: boolean
          slug: string
          source_id: string | null
          source_type: string
          source_url: string | null
          status: string
          tags: string[]
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          keywords?: string[]
          language?: string
          metadata?: Json
          object_type: string
          objectives?: Json
          published?: boolean
          slug: string
          source_id?: string | null
          source_type?: string
          source_url?: string | null
          status?: string
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          keywords?: string[]
          language?: string
          metadata?: Json
          object_type?: string
          objectives?: Json
          published?: boolean
          slug?: string
          source_id?: string | null
          source_type?: string
          source_url?: string | null
          status?: string
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      learning_outcomes: {
        Row: {
          competency_id: string | null
          created_at: string
          id: string
          learning_object_id: string
          metadata: Json
          position: number | null
          statement: string
          updated_at: string
        }
        Insert: {
          competency_id?: string | null
          created_at?: string
          id?: string
          learning_object_id: string
          metadata?: Json
          position?: number | null
          statement: string
          updated_at?: string
        }
        Update: {
          competency_id?: string | null
          created_at?: string
          id?: string
          learning_object_id?: string
          metadata?: Json
          position?: number | null
          statement?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_outcomes_competency_id_fkey"
            columns: ["competency_id"]
            isOneToOne: false
            referencedRelation: "competencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_outcomes_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_object_links: {
        Row: {
          created_at: string
          id: string
          learning_object_id: string
          legacy_id: string
          legacy_schema: string
          legacy_table: string
          metadata: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          learning_object_id: string
          legacy_id: string
          legacy_schema: string
          legacy_table: string
          metadata?: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          learning_object_id?: string
          legacy_id?: string
          legacy_schema?: string
          legacy_table?: string
          metadata?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "legacy_object_links_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      playlist_items: {
        Row: {
          created_at: string
          id: string
          playlist_id: string
          position: number
          review_status: string
          updated_at: string
          video_id: string | null
          youtube_video_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          playlist_id: string
          position: number
          review_status?: string
          updated_at?: string
          video_id?: string | null
          youtube_video_id: string
        }
        Update: {
          created_at?: string
          id?: string
          playlist_id?: string
          position?: number
          review_status?: string
          updated_at?: string
          video_id?: string | null
          youtube_video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "playlist_items_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      playlists: {
        Row: {
          course_id: string
          curricular_unit_id: string
          description: string | null
          id: string
          import_status: string
          language: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          source_url: string | null
          status: string
          submitted_at: string
          submitted_by: string
          title: string
          updated_at: string
          youtube_playlist_id: string
        }
        Insert: {
          course_id: string
          curricular_unit_id: string
          description?: string | null
          id?: string
          import_status?: string
          language?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_url?: string | null
          status?: string
          submitted_at?: string
          submitted_by: string
          title: string
          updated_at?: string
          youtube_playlist_id: string
        }
        Update: {
          course_id?: string
          curricular_unit_id?: string
          description?: string | null
          id?: string
          import_status?: string
          language?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_url?: string | null
          status?: string
          submitted_at?: string
          submitted_by?: string
          title?: string
          updated_at?: string
          youtube_playlist_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "facodi_playlist_course_unit_fk"
            columns: ["course_id", "curricular_unit_id"]
            isOneToOne: false
            referencedRelation: "curricular_units"
            referencedColumns: ["course_id", "id"]
          },
          {
            foreignKeyName: "playlists_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "course_unit_content_coverage"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "playlists_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      project_credit_approvals: {
        Row: {
          consent_basis: string
          id: string
          profile_id: string
          review_note: string
          reviewed_at: string
          reviewed_by: string
        }
        Insert: {
          consent_basis: string
          id?: string
          profile_id: string
          review_note: string
          reviewed_at?: string
          reviewed_by: string
        }
        Update: {
          consent_basis?: string
          id?: string
          profile_id?: string
          review_note?: string
          reviewed_at?: string
          reviewed_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_credit_approvals_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "project_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_credit_revocations: {
        Row: {
          id: string
          profile_id: string
          reason: string
          revoked_at: string
          revoked_by: string
        }
        Insert: {
          id?: string
          profile_id: string
          reason: string
          revoked_at?: string
          revoked_by: string
        }
        Update: {
          id?: string
          profile_id?: string
          reason?: string
          revoked_at?: string
          revoked_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_credit_revocations_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "project_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_milestones: {
        Row: {
          created_at: string
          date_label: string
          event_date: string | null
          id: string
          public_source_url: string
          publication_state: string
          slug: string
          sort_order: number
          summary: string
          title: string
          translations: Json
          updated_at: string
          verification_state: string
        }
        Insert: {
          created_at?: string
          date_label: string
          event_date?: string | null
          id?: string
          public_source_url: string
          publication_state?: string
          slug: string
          sort_order?: number
          summary: string
          title: string
          translations?: Json
          updated_at?: string
          verification_state?: string
        }
        Update: {
          created_at?: string
          date_label?: string
          event_date?: string | null
          id?: string
          public_source_url?: string
          publication_state?: string
          slug?: string
          sort_order?: number
          summary?: string
          title?: string
          translations?: Json
          updated_at?: string
          verification_state?: string
        }
        Relationships: []
      }
      project_profiles: {
        Row: {
          consent_for_public_credit: boolean
          created_at: string
          description: string
          display_name: string
          editorial_metadata: Json
          entity_kind: string
          headline: string
          id: string
          public_source_url: string | null
          publication_state: string
          relationship_kind: string
          reviewed_at: string | null
          reviewed_by: string | null
          role_label: string
          slug: string
          sort_order: number
          translations: Json
          updated_at: string
          verification_state: string
          website_url: string | null
        }
        Insert: {
          consent_for_public_credit?: boolean
          created_at?: string
          description: string
          display_name: string
          editorial_metadata?: Json
          entity_kind: string
          headline: string
          id?: string
          public_source_url?: string | null
          publication_state?: string
          relationship_kind: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          role_label: string
          slug: string
          sort_order?: number
          translations?: Json
          updated_at?: string
          verification_state?: string
          website_url?: string | null
        }
        Update: {
          consent_for_public_credit?: boolean
          created_at?: string
          description?: string
          display_name?: string
          editorial_metadata?: Json
          entity_kind?: string
          headline?: string
          id?: string
          public_source_url?: string | null
          publication_state?: string
          relationship_kind?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          role_label?: string
          slug?: string
          sort_order?: number
          translations?: Json
          updated_at?: string
          verification_state?: string
          website_url?: string | null
        }
        Relationships: []
      }
      recommendations: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          metadata: Json
          reason: string | null
          recommendation_type: string
          recommended_object_id: string
          score: number
          subject_object_id: string
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          metadata?: Json
          reason?: string | null
          recommendation_type: string
          recommended_object_id: string
          score: number
          subject_object_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          metadata?: Json
          reason?: string | null
          recommendation_type?: string
          recommended_object_id?: string
          score?: number
          subject_object_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recommendations_recommended_object_id_fkey"
            columns: ["recommended_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendations_subject_object_id_fkey"
            columns: ["subject_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_suggestions: {
        Row: {
          attribution_declared: boolean
          author: string | null
          canonical_url: string
          course_id: string | null
          created_at: string
          curricular_unit_id: string | null
          id: string
          language: string | null
          learning_object_id: string | null
          license: string | null
          license_declared: boolean
          note: string | null
          object_type: string
          provider: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          screening: Json
          status: string
          submitted_by: string
          tags: string[]
          thumbnail_url: string | null
          title: string
          updated_at: string
          url: string
        }
        Insert: {
          attribution_declared: boolean
          author?: string | null
          canonical_url: string
          course_id?: string | null
          created_at?: string
          curricular_unit_id?: string | null
          id?: string
          language?: string | null
          learning_object_id?: string | null
          license?: string | null
          license_declared: boolean
          note?: string | null
          object_type?: string
          provider?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          screening?: Json
          status?: string
          submitted_by?: string
          tags?: string[]
          thumbnail_url?: string | null
          title: string
          updated_at?: string
          url: string
        }
        Update: {
          attribution_declared?: boolean
          author?: string | null
          canonical_url?: string
          course_id?: string | null
          created_at?: string
          curricular_unit_id?: string | null
          id?: string
          language?: string | null
          learning_object_id?: string | null
          license?: string | null
          license_declared?: boolean
          note?: string | null
          object_type?: string
          provider?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          screening?: Json
          status?: string
          submitted_by?: string
          tags?: string[]
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_suggestions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "course_unit_content_coverage"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "resource_suggestions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_suggestions_curricular_unit_id_fkey"
            columns: ["curricular_unit_id"]
            isOneToOne: false
            referencedRelation: "course_unit_content_coverage"
            referencedColumns: ["curricular_unit_id"]
          },
          {
            foreignKeyName: "resource_suggestions_curricular_unit_id_fkey"
            columns: ["curricular_unit_id"]
            isOneToOne: false
            referencedRelation: "curricular_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_suggestions_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      semantic_matches: {
        Row: {
          algorithm_version: string | null
          confidence_score: number | null
          created_at: string
          created_by_mechanism: string | null
          evidence: Json
          explanation: string | null
          id: string
          match_type: string
          metadata: Json
          score: number
          source_object_id: string
          target_object_id: string
          updated_at: string
        }
        Insert: {
          algorithm_version?: string | null
          confidence_score?: number | null
          created_at?: string
          created_by_mechanism?: string | null
          evidence?: Json
          explanation?: string | null
          id?: string
          match_type?: string
          metadata?: Json
          score: number
          source_object_id: string
          target_object_id: string
          updated_at?: string
        }
        Update: {
          algorithm_version?: string | null
          confidence_score?: number | null
          created_at?: string
          created_by_mechanism?: string | null
          evidence?: Json
          explanation?: string | null
          id?: string
          match_type?: string
          metadata?: Json
          score?: number
          source_object_id?: string
          target_object_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "semantic_matches_source_object_id_fkey"
            columns: ["source_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "semantic_matches_target_object_id_fkey"
            columns: ["target_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      community_review_results: {
        Row: {
          correct_count: number
          course_id: string
          missed_module_ids: string[]
          question_count: number
          updated_at: string
          user_id: string
        }
        Insert: {
          correct_count: number
          course_id: string
          missed_module_ids?: string[]
          question_count: number
          updated_at?: string
          user_id: string
        }
        Update: {
          correct_count?: number
          course_id?: string
          missed_module_ids?: string[]
          question_count?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_review_results_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      study_module_progress: {
        Row: {
          completed_at: string | null
          completion_source: string
          module_id: string
          started_at: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          completion_source?: string
          module_id: string
          started_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          completion_source?: string
          module_id?: string
          started_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_module_progress_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      study_notes: {
        Row: {
          body: string
          created_at: string
          id: string
          learning_object_id: string
          owner_id: string
          pinned: boolean
          tags: string[]
          timestamp_seconds: number | null
          title: string
          updated_at: string
        }
        Insert: {
          body?: string
          created_at?: string
          id?: string
          learning_object_id: string
          owner_id?: string
          pinned?: boolean
          tags?: string[]
          timestamp_seconds?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          learning_object_id?: string
          owner_id?: string
          pinned?: boolean
          tags?: string[]
          timestamp_seconds?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_notes_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      suggestion_pipeline_settings: {
        Row: {
          ai_fallback_enabled: boolean
          auto_publish_enabled: boolean
          id: boolean
          notification_email_enabled: boolean
          notification_recipient: string
          notify_on_auto_publish: boolean
          notify_on_review: boolean
          updated_at: string
        }
        Insert: {
          ai_fallback_enabled?: boolean
          auto_publish_enabled?: boolean
          id?: boolean
          notification_email_enabled?: boolean
          notification_recipient?: string
          notify_on_auto_publish?: boolean
          notify_on_review?: boolean
          updated_at?: string
        }
        Update: {
          ai_fallback_enabled?: boolean
          auto_publish_enabled?: boolean
          id?: boolean
          notification_email_enabled?: boolean
          notification_recipient?: string
          notify_on_auto_publish?: boolean
          notify_on_review?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      tags: {
        Row: {
          created_at: string
          id: string
          label: string
          language: string
          metadata: Json
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          label: string
          language?: string
          metadata?: Json
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          language?: string
          metadata?: Json
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      unit_videos: {
        Row: {
          created_at: string
          created_by: string | null
          curricular_unit_id: string
          id: string
          metadata: Json
          position: number
          title_override: string | null
          video_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          curricular_unit_id: string
          id?: string
          metadata?: Json
          position?: number
          title_override?: string | null
          video_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          curricular_unit_id?: string
          id?: string
          metadata?: Json
          position?: number
          title_override?: string | null
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unit_videos_curricular_unit_id_fkey"
            columns: ["curricular_unit_id"]
            isOneToOne: false
            referencedRelation: "course_unit_content_coverage"
            referencedColumns: ["curricular_unit_id"]
          },
          {
            foreignKeyName: "unit_videos_curricular_unit_id_fkey"
            columns: ["curricular_unit_id"]
            isOneToOne: false
            referencedRelation: "curricular_units"
            referencedColumns: ["id"]
          },
        ]
      }
      video_classifications: {
        Row: {
          confidence: number
          confidence_level: string | null
          course_id: string | null
          created_at: string
          curricular_unit_id: string | null
          evidence: Json
          id: string
          justification: string | null
          metadata: Json
          model_run_id: string | null
          needs_review: boolean
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          video_id: string
        }
        Insert: {
          confidence?: number
          confidence_level?: string | null
          course_id?: string | null
          created_at?: string
          curricular_unit_id?: string | null
          evidence?: Json
          id?: string
          justification?: string | null
          metadata?: Json
          model_run_id?: string | null
          needs_review?: boolean
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          video_id: string
        }
        Update: {
          confidence?: number
          confidence_level?: string | null
          course_id?: string | null
          created_at?: string
          curricular_unit_id?: string | null
          evidence?: Json
          id?: string
          justification?: string | null
          metadata?: Json
          model_run_id?: string | null
          needs_review?: boolean
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_classifications_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "course_unit_content_coverage"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "video_classifications_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_classifications_curricular_unit_id_fkey"
            columns: ["curricular_unit_id"]
            isOneToOne: false
            referencedRelation: "course_unit_content_coverage"
            referencedColumns: ["curricular_unit_id"]
          },
          {
            foreignKeyName: "video_classifications_curricular_unit_id_fkey"
            columns: ["curricular_unit_id"]
            isOneToOne: false
            referencedRelation: "curricular_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_classifications_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "youtube_videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_progress: {
        Row: {
          completed_at: string | null
          last_position_seconds: number
          unit_video_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          last_position_seconds?: number
          unit_video_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          last_position_seconds?: number
          unit_video_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_progress_unit_video_id_fkey"
            columns: ["unit_video_id"]
            isOneToOne: false
            referencedRelation: "unit_videos"
            referencedColumns: ["id"]
          },
        ]
      }
      youtube_channels: {
        Row: {
          canonical_url: string | null
          created_at: string
          description: string | null
          id: string
          language: string | null
          learning_object_id: string | null
          metadata: Json
          title: string | null
          updated_at: string
          youtube_channel_id: string
        }
        Insert: {
          canonical_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          language?: string | null
          learning_object_id?: string | null
          metadata?: Json
          title?: string | null
          updated_at?: string
          youtube_channel_id: string
        }
        Update: {
          canonical_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          language?: string | null
          learning_object_id?: string | null
          metadata?: Json
          title?: string | null
          updated_at?: string
          youtube_channel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "youtube_channels_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      youtube_video_metadata_checks: {
        Row: {
          checked_at: string
          id: string
          metadata: Json
          method: string
          observed_thumbnail_url: string | null
          observed_title: string
          reviewer_notes: string | null
          source_url: string
          verification_result: string
          youtube_video_id: string
        }
        Insert: {
          checked_at?: string
          id?: string
          metadata?: Json
          method: string
          observed_thumbnail_url?: string | null
          observed_title: string
          reviewer_notes?: string | null
          source_url: string
          verification_result: string
          youtube_video_id: string
        }
        Update: {
          checked_at?: string
          id?: string
          metadata?: Json
          method?: string
          observed_thumbnail_url?: string | null
          observed_title?: string
          reviewer_notes?: string | null
          source_url?: string
          verification_result?: string
          youtube_video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "youtube_video_metadata_checks_youtube_video_id_fkey"
            columns: ["youtube_video_id"]
            isOneToOne: false
            referencedRelation: "youtube_videos"
            referencedColumns: ["youtube_video_id"]
          },
        ]
      }
      youtube_videos: {
        Row: {
          canonical_url: string
          channel_id: string | null
          channel_title: string | null
          created_at: string
          description: string | null
          duration_seconds: number | null
          id: string
          language: string | null
          learning_object_id: string | null
          metadata: Json
          published_at: string | null
          status: string
          tags: string[]
          thumbnails: Json
          title: string | null
          updated_at: string
          youtube_video_id: string
        }
        Insert: {
          canonical_url: string
          channel_id?: string | null
          channel_title?: string | null
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          id?: string
          language?: string | null
          learning_object_id?: string | null
          metadata?: Json
          published_at?: string | null
          status?: string
          tags?: string[]
          thumbnails?: Json
          title?: string | null
          updated_at?: string
          youtube_video_id: string
        }
        Update: {
          canonical_url?: string
          channel_id?: string | null
          channel_title?: string | null
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          id?: string
          language?: string | null
          learning_object_id?: string | null
          metadata?: Json
          published_at?: string | null
          status?: string
          tags?: string[]
          thumbnails?: Json
          title?: string | null
          updated_at?: string
          youtube_video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "youtube_videos_learning_object_id_fkey"
            columns: ["learning_object_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      course_unit_content_coverage: {
        Row: {
          collection_count: number | null
          course_code: string | null
          course_id: string | null
          coverage_status: string | null
          curricular_category: string | null
          curricular_unit_code: string | null
          curricular_unit_id: string | null
          curricular_unit_object_id: string | null
          curricular_unit_title: string | null
          elective_group: string | null
          official_hours: number | null
          reading_count: number | null
          semester: number | null
          video_count: number | null
          year: number | null
        }
        Relationships: [
          {
            foreignKeyName: "curricular_units_learning_object_id_fkey"
            columns: ["curricular_unit_object_id"]
            isOneToOne: true
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      public_youtube_creator_catalog_v1: {
        Row: {
          catalogued_public_videos: number | null
          channel_title: string | null
          creator_source: string | null
          newly_verified_creator_videos: number | null
          verified_channel_handle: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      auto_publish_resource_suggestion: {
        Args: {
          p_evidence?: Json
          p_job_id: string
          p_lease_token: string
          p_reason: string
          p_unit_ids: string[]
        }
        Returns: Json
      }
      claim_resource_suggestion_analyses: {
        Args: { p_lease_seconds?: number; p_limit?: number }
        Returns: {
          attempts: number
          canonical_url: string
          course_id: string
          current_step: string
          curricular_unit_id: string
          job_id: string
          language: string
          lease_token: string
          object_type: string
          provider: string
          result_payload: Json
          suggestion_id: string
          suggestion_status: string
          tags: string[]
          title: string
        }[]
      }
      claim_suggestion_notifications: {
        Args: { p_limit?: number }
        Returns: {
          completed_at: string
          failures: number
          job_id: string
          result_payload: Json
        }[]
      }
      classify_resource_license: {
        Args: { p_license: string }
        Returns: string
      }
      create_course_structure: {
        Args: {
          p_child_object_ids?: string[]
          p_created_by?: string
          p_description?: string
          p_metadata?: Json
          p_slug?: string
          p_source_id?: string
          p_source_type?: string
          p_title: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          keywords: string[]
          language: string
          metadata: Json
          object_type: string
          objectives: Json
          published: boolean
          slug: string
          source_id: string | null
          source_type: string
          source_url: string | null
          status: string
          tags: string[]
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "learning_objects"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_learning_object: {
        Args: {
          p_created_by?: string
          p_description?: string
          p_keywords?: string[]
          p_language?: string
          p_merge_metadata?: boolean
          p_metadata?: Json
          p_object_type: string
          p_objectives?: Json
          p_published?: boolean
          p_slug?: string
          p_source_id?: string
          p_source_type?: string
          p_source_url?: string
          p_status?: string
          p_tags?: string[]
          p_title: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          keywords: string[]
          language: string
          metadata: Json
          object_type: string
          objectives: Json
          published: boolean
          slug: string
          source_id: string | null
          source_type: string
          source_url: string | null
          status: string
          tags: string[]
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "learning_objects"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_module_from_playlists: {
        Args: {
          p_created_by?: string
          p_description?: string
          p_metadata?: Json
          p_playlist_object_ids?: string[]
          p_slug?: string
          p_source_id?: string
          p_source_type?: string
          p_title: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          keywords: string[]
          language: string
          metadata: Json
          object_type: string
          objectives: Json
          published: boolean
          slug: string
          source_id: string | null
          source_type: string
          source_url: string | null
          status: string
          tags: string[]
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "learning_objects"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_playlist_from_objects: {
        Args: {
          p_child_object_ids?: string[]
          p_created_by?: string
          p_description?: string
          p_metadata?: Json
          p_slug?: string
          p_source_id?: string
          p_source_type?: string
          p_title: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          keywords: string[]
          language: string
          metadata: Json
          object_type: string
          objectives: Json
          published: boolean
          slug: string
          source_id: string | null
          source_type: string
          source_url: string | null
          status: string
          tags: string[]
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "learning_objects"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dispatch_contributor_email: { Args: { p_dry_run?: boolean }; Returns: number }
      dispatch_resource_suggestion_analysis: { Args: never; Returns: number }
      enqueue_kf_curation_access_alert: { Args: never; Returns: boolean }
      enrich_auto_published_object: {
        Args: { p_evidence: Json; p_job_id: string; p_object: string }
        Returns: boolean
      }
      get_analysis_job_status: {
        Args: { p_job_id: string }
        Returns: {
          completed_at: string
          created_at: string
          current_step: string
          error_code: string
          error_message: string
          id: string
          input_payload: Json
          job_type: string
          learning_object_id: string
          requested_by: string
          result_payload: Json
          started_at: string
          status: string
          updated_at: string
          video_id: string
        }[]
      }
      get_editor_ifes_course_quality_v1: {
        Args: { p_course_code?: string }
        Returns: {
          course_code: string
          curricular_discrepancies_open: number
          curriculum_units: number
          distinct_youtube_videos: number
          editorial_playlists: number
          editorial_reviews_pending: number
          external_reading_relations: number
          published_study_modules: number
          published_topics: number
          recorded_editorial_decisions: number
          source_pages_checked: number
          source_pages_recheck: number
          teacher_validations_recorded: number
        }[]
      }
      get_editorial_sequence_order_v1: {
        Args: { p_slug: string }
        Returns: Json
      }
      get_learning_object_children: {
        Args: { p_parent_object_id: string; p_relation_type?: string }
        Returns: {
          child_object: Json
          child_object_id: string
          confidence_score: number
          created_at: string
          parent_object_id: string
          relation_id: string
          relation_metadata: Json
          relation_position: number
          relation_type: string
          weight: number
        }[]
      }
      get_learning_object_parents: {
        Args: { p_child_object_id: string; p_relation_type?: string }
        Returns: {
          child_object_id: string
          confidence_score: number
          created_at: string
          parent_object: Json
          parent_object_id: string
          relation_id: string
          relation_metadata: Json
          relation_position: number
          relation_type: string
          weight: number
        }[]
      }
      get_learning_object_tree: {
        Args: {
          p_max_depth?: number
          p_relation_type?: string
          p_root_object_id: string
        }
        Returns: {
          child_object_id: string
          depth: number
          object: Json
          parent_object_id: string
          path: string[]
          relation_id: string
          relation_metadata: Json
          relation_position: number
          relation_type: string
        }[]
      }
      community_module_equivalents_v1: {
        Args: { p_module_ids: string[] }
        Returns: { module_id: string; equivalent_id: string }[]
      }
      get_my_community_progress_v1: {
        Args: { p_module_ids: string[] }
        Returns: { module_id: string; status: string; completed_at: string | null; updated_at: string }[]
      }
      set_my_community_progress_v1: {
        Args: { p_module_id: string; p_completed?: boolean }
        Returns: undefined
      }
      get_my_course_study_modules_v1: {
        Args: { p_course_code: string }
        Returns: {
          completed_at: string
          module_slug: string
          school_year: number
          status: string
          unit_slug: string
        }[]
      }
      get_my_course_study_progress_v1: {
        Args: { p_course_code: string }
        Returns: {
          by_year: Json
          completed_modules: number
          completion_pct: number
          course_code: string
          total_modules: number
        }[]
      }
      get_my_editorial_playlist_progress_v1: {
        Args: { p_slug: string }
        Returns: {
          completed_items: number
          completion_pct: number
          playlist_id: string
          playlist_title: string
          started_items: number
          total_items: number
        }[]
      }
      get_public_catalog_counts_v1: {
        Args: never
        Returns: {
          courses: number
          resources: number
          units: number
          videos: number
        }[]
      }
      get_public_course_creator_video_study_v1: {
        Args: { p_youtube_id: string }
        Returns: {
          creator_handle: string
          creator_name: string
          editorial_playlists: Json
          full_video_reviewed: boolean
          guiding_question: string
          original_youtube_url: string
          practice_activity: string
          self_review_criteria: string
          source_metadata_verified: boolean
          study_topic_slug: string
          syllabus_links: Json
          teacher_approved: boolean
          thumbnail_url: string
          video_id: string
          video_title: string
        }[]
      }
      get_public_course_year_journey_v1: {
        Args: { p_course_code: string; p_school_year?: number }
        Returns: {
          course_code: string
          interdisciplinary_projects: Json
          mandatory_hours: number
          public_playlist_count: number
          school_year: number
          teacher_review_pending: boolean
          unit_count: number
          units: Json
          year_description: string
          year_title: string
        }[]
      }
      get_public_editorial_playlist_study_guide_v1: {
        Args: { p_playlist_slug: string }
        Returns: {
          curricular_units: Json
          guide_slug: string
          guide_title: string
          guiding_questions: Json
          item_count: number
          learning_goal: string
          playlist_description: string
          playlist_id: string
          playlist_title: string
          practical_activity: string
          self_review_criteria: string
          suggested_deliverable: string
          teacher_approved: boolean
          videos: Json
        }[]
      }
      get_public_editorial_playlist_v2: {
        Args: { p_slug: string }
        Returns: {
          curricular_units: Json
          item_count: number
          items: Json
          language: string
          playlist_description: string
          playlist_id: string
          playlist_slug: string
          playlist_title: string
          verified_metadata_count: number
        }[]
      }
      get_public_math_sequence_v1: {
        Args: { p_playlist_slug: string }
        Returns: {
          guide_slug: string
          guide_title: string
          guiding_questions: Json
          linked_curricular_units: Json
          original_practice_activity: string
          playlist_description: string
          playlist_slug: string
          playlist_title: string
          prerequisite_slugs: Json
          teacher_approved: boolean
          video_content_fully_reviewed: boolean
          video_count: number
          video_lessons: Json
        }[]
      }
      get_public_science_path_v1: {
        Args: { p_playlist_slug: string }
        Returns: {
          discipline: string
          editor_notes: string
          fully_watched: boolean
          learning_level: string
          lesson_count: number
          linked_curricular_units: Json
          playlist_description: string
          playlist_slug: string
          playlist_title: string
          recommended_after: Json
          teacher_approved: boolean
          topic_progression: Json
          video_lessons: Json
        }[]
      }
      get_public_study_module_v1: {
        Args: { p_module_slug: string }
        Returns: {
          module_description: string
          module_id: string
          module_title: string
          playlists: Json
          practical_activity: string
          readings: Json
          self_review_criteria: string
          source_url: string
          suggested_deliverable: string
          teacher_reviewed: boolean
          topics: Json
          videos: Json
        }[]
      }
      get_public_unit_learning_path_v1: {
        Args: { p_course_code: string; p_unit_code: string }
        Returns: {
          course_code: string
          course_title: string
          editorial_info: Json
          individual_videos: Json
          learning_goals: Json
          reading_references: Json
          unit_code: string
          unit_ects: number
          unit_semester: number
          unit_title: string
          unit_year: number
          video_playlists: Json
        }[]
      }
      is_facodi_editor: { Args: never; Returns: boolean }
      link_learning_objects: {
        Args: {
          p_child_object_id: string
          p_confidence_score?: number
          p_created_by?: string
          p_created_by_mechanism?: string
          p_metadata?: Json
          p_parent_object_id: string
          p_position?: number
          p_relation_type: string
          p_weight?: number
        }
        Returns: {
          child_object_id: string
          confidence_score: number | null
          created_at: string
          created_by: string | null
          created_by_mechanism: string | null
          id: string
          metadata: Json
          parent_object_id: string
          position: number | null
          relation_type: string
          updated_at: string
          weight: number | null
        }
        SetofOptions: {
          from: "*"
          to: "learning_object_relations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      list_editor_course_review_queue_v1: {
        Args: { p_course_code?: string; p_limit?: number; p_offset?: number }
        Returns: {
          description: string
          issue_key: string
          issue_kind: string
          item_title: string
          last_reviewed_at: string
          latest_editorial_decision: string
          latest_editorial_note: string
          priority: number
          school_year: number
          target_object_id: string
          teacher_approved: boolean
          verification_scope: string
        }[]
      }
      list_editor_ifes_source_quality_issues_v1: {
        Args: { p_limit?: number }
        Returns: {
          affected_curricular_units: number
          check_status: string
          checked_at: string
          reason: string
          source_id: string
          source_title: string
          source_url: string
        }[]
      }
      list_editor_math_review_queue_v1: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: {
          editorial_checklist: string
          fully_reviewed: boolean
          object_id: string
          officially_approved: boolean
          parent_sequence_slug: string
          provenance_and_scope: string
          resource_slug: string
          resource_title: string
          resource_type: string
          review_priority: number
        }[]
      }
      list_editor_science_review_queue_v1: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: {
          full_video_review_completed: boolean
          original_publisher: string
          required_checks: string
          resource_id: string
          resource_slug: string
          resource_title: string
          resource_type: string
          review_priority: number
          review_scope: string
          science_discipline: string
          teacher_approved: boolean
        }[]
      }
      list_editor_youtube_review_queue_v1: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: {
          channel_title: string
          course_unit_links: number
          metadata_checked: boolean
          reason: string
          source_url: string
          video_title: string
          youtube_id: string
        }[]
      }
      list_public_course_creator_channels_v1: {
        Args: { p_course_code: string }
        Returns: {
          annual_curricular_unit_count: number
          channel_handle: string
          channel_id: string
          channel_title: string
          channel_url: string
          faculty_endorsement_claimed: boolean
          published_video_count: number
        }[]
      }
      list_public_course_creator_playlists_v1: {
        Args: {
          p_course_code: string
          p_creator_handle?: string
          p_year?: number
        }
        Returns: {
          connected_curricular_units: Json
          guide_questions: number
          guide_slug: string
          guide_title: string
          item_count: number
          playlist_description: string
          playlist_id: string
          playlist_slug: string
          playlist_title: string
          teacher_approved: boolean
          thumbnail_url: string
          video_creators: Json
        }[]
      }
      list_public_course_creator_videos_v1: {
        Args: {
          p_channel_handle?: string
          p_course_code: string
          p_limit?: number
          p_offset?: number
          p_year?: number
        }
        Returns: {
          applicable_units: Json
          channel_handle: string
          channel_title: string
          metadata_verified_from_og: boolean
          source_scope: string
          thumbnail_url: string
          title: string
          youtube_id: string
          youtube_url: string
        }[]
      }
      list_public_course_math_paths_v1: {
        Args: { p_course_code: string; p_unit_code?: string }
        Returns: {
          academic_review_complete: boolean
          creator_video_count: number
          curricular_unit_code: string
          curricular_unit_title: string
          guide_slug: string
          guide_title: string
          guiding_questions: Json
          original_practice_activity: string
          playlist_description: string
          playlist_slug: string
          playlist_title: string
          prerequisite_slugs: Json
          study_semester: number
          study_year: number
        }[]
      }
      list_public_course_projects_v1: {
        Args: { p_course_code: string }
        Returns: {
          connected_study_modules: Json
          course_code: string
          practical_challenge: string
          project_description: string
          project_slug: string
          project_steps: Json
          project_title: string
          resource_count: number
          school_year: number
          suggested_deliverable: string
          teacher_reviewed: boolean
        }[]
      }
      list_public_course_resource_coverage_v1: {
        Args: { p_course_code?: string; p_limit?: number }
        Returns: {
          course_code: string
          course_title: string
          playlist_count: number
          reading_count: number
          semester: number
          unit_code: string
          unit_title: string
          video_count: number
          year: number
        }[]
      }
      list_public_course_science_paths_v1: {
        Args: { p_area?: string; p_course_code: string; p_unit_code?: string }
        Returns: {
          curricular_unit_code: string
          curricular_unit_title: string
          discipline: string
          editorial_review_scope: string
          learning_level: string
          lesson_count: number
          playlist_description: string
          playlist_slug: string
          playlist_title: string
          recommended_after: Json
          study_semester: number
          study_year: number
          teacher_approved: boolean
          topic_progression: Json
        }[]
      }
      list_public_course_study_map_v1: {
        Args: { p_course_code: string; p_limit?: number; p_year?: number }
        Returns: {
          course_code: string
          module_slug: string
          module_title: string
          playlist_links: number
          practical_activity: string
          reference_links: number
          school_year: number
          study_topics: number
          suggested_deliverable: string
          teacher_reviewed: boolean
          unit_code: string
          unit_title: string
          video_links: number
        }[]
      }
      list_public_editorial_playlist_items_v1: {
        Args: { p_limit?: number; p_playlist_slug: string }
        Returns: {
          channel_title: string
          item_position: number
          video_language: string
          video_object_id: string
          video_title: string
          youtube_id: string
          youtube_url: string
        }[]
      }
      list_public_editorial_playlists_v1: {
        Args: { p_limit?: number; p_unit_code?: string }
        Returns: {
          item_count: number
          playlist_description: string
          playlist_id: string
          playlist_slug: string
          playlist_title: string
          unit_code: string
        }[]
      }
      list_my_editorial_sequences_v1: {
        Args: { p_limit?: number; p_user_id: string }
        Returns: {
          items: Json
          total: number
        }[]
      }
      list_public_editorial_sequences_v1: {
        Args: { p_unit_code?: string }
        Returns: {
          cover_youtube_id: string
          item_count: number
          language: string
          playlist_description: string
          playlist_id: string
          playlist_slug: string
          playlist_title: string
          unit_codes: string[]
        }[]
      }
      list_public_editorial_sequences_v2: {
        Args: { p_unit_code?: string; p_unit_id?: string }
        Returns: {
          cover_youtube_id: string
          item_count: number
          language: string
          playlist_description: string
          playlist_id: string
          playlist_slug: string
          playlist_title: string
          unit_codes: string[]
        }[]
      }
      list_public_resource_topics_v1: {
        Args: {
          p_area?: string
          p_language?: string
          p_object_type?: string
          p_search?: string
        }
        Returns: {
          item_count: number
          tag: string
        }[]
      }
      list_public_sequences_for_video_v1: {
        Args: { p_video_id: string }
        Returns: {
          item_count: number
          lesson_position: number
          playlist_id: string
          playlist_slug: string
          playlist_title: string
        }[]
      }
      normalize_resource_url: { Args: { p_url: string }; Returns: string }
      queue_analysis_job: {
        Args: {
          p_current_step?: string
          p_input_payload?: Json
          p_input_url?: string
          p_job_type: string
          p_learning_object_id?: string
          p_request_source?: string
          p_requested_by?: string
          p_video_id?: string
          p_youtube_video_id?: string
        }
        Returns: {
          attempts: number
          completed_at: string | null
          created_at: string
          current_step: string
          error_code: string | null
          error_message: string | null
          id: string
          input_payload: Json
          input_url: string | null
          job_type: string
          learning_object_id: string | null
          lease_expires_at: string | null
          lease_token: string | null
          next_attempt_at: string
          request_source: string
          requested_by: string | null
          resource_suggestion_id: string | null
          result_payload: Json
          started_at: string | null
          status: string
          updated_at: string
          video_id: string | null
          youtube_video_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "analysis_jobs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rank_resource_suggestion_units: {
        Args: {
          p_course_id?: string
          p_include?: string
          p_limit?: number
          p_text: string
        }
        Returns: {
          code: string
          course_code: string
          course_slug: string
          course_title: string
          id: string
          rank: number
          slug: string
          summary: string
          title: string
        }[]
      }
      reconcile_playlist_items: {
        Args: { p_playlist_id: string }
        Returns: number
      }
      record_analysis_result: {
        Args: {
          p_confidence_score?: number
          p_current_step?: string
          p_job_id: string
          p_learning_object_id: string
          p_payload?: Json
          p_provider?: string
          p_provider_model?: string
          p_result_type: string
          p_status?: string
          p_summary?: string
        }
        Returns: {
          confidence_score: number | null
          created_at: string
          id: string
          job_id: string | null
          learning_object_id: string
          payload: Json
          provider: string | null
          provider_model: string | null
          result_type: string
          summary: string | null
        }
        SetofOptions: {
          from: "*"
          to: "analysis_results"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_editor_course_review_v1: {
        Args: { p_decision: string; p_issue_key: string; p_review_note: string }
        Returns: string
      }
      record_semantic_match: {
        Args: {
          p_algorithm_version?: string
          p_confidence_score?: number
          p_created_by_mechanism?: string
          p_evidence?: Json
          p_explanation?: string
          p_match_type?: string
          p_metadata?: Json
          p_score?: number
          p_source_object_id: string
          p_target_object_id: string
        }
        Returns: {
          algorithm_version: string | null
          confidence_score: number | null
          created_at: string
          created_by_mechanism: string | null
          evidence: Json
          explanation: string | null
          id: string
          match_type: string
          metadata: Json
          score: number
          source_object_id: string
          target_object_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "semantic_matches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reorder_editorial_sequence_v1: {
        Args: {
          p_expected_order: string[]
          p_expected_revision: number
          p_new_order: string[]
          p_playlist_id: string
        }
        Returns: Json
      }
      reserve_resource_suggestion_ai_call: {
        Args: { p_daily_limit: number; p_job_id: string; p_lease_token: string }
        Returns: string
      }
      retry_resource_suggestion_analysis: {
        Args: { p_suggestion_id: string }
        Returns: undefined
      }
      review_playlist: {
        Args: {
          p_decision: string
          p_playlist_id: string
          p_review_note?: string
        }
        Returns: string
      }
      review_project_credit: {
        Args: {
          p_consent_basis: string
          p_description: string
          p_headline: string
          p_profile_id: string
          p_public_source_url: string
          p_review_note: string
          p_role_label: string
        }
        Returns: string
      }
      review_resource_suggestion: {
        Args: {
          p_curricular_unit_id?: string
          p_decision: string
          p_review_note?: string
          p_suggestion_id: string
        }
        Returns: string
      }
      review_study_blueprint: {
        Args: { p_decision: string; p_id: string; p_note?: string }
        Returns: string
      }
      revoke_project_credit: {
        Args: { p_profile_id: string; p_reason: string }
        Returns: string
      }
      search_public_catalog_v1: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_query?: string
          p_types?: string[]
        }
        Returns: {
          id: string
          language: string
          object_type: string
          relevance: number
          slug: string
          source_url: string
          summary: string
          title: string
        }[]
      }
      search_public_resources_v2: {
        Args: {
          p_language?: string
          p_object_type?: string
          p_page?: number
          p_page_size?: number
          p_search?: string
          p_tag?: string
        }
        Returns: Json
      }
      search_public_resources_v3: {
        Args: {
          p_language?: string
          p_object_type?: string
          p_page?: number
          p_page_size?: number
          p_search?: string
          p_tag?: string
        }
        Returns: Json
      }
      search_public_resources_v4: {
        Args: {
          p_area?: string
          p_language?: string
          p_object_type?: string
          p_page?: number
          p_page_size?: number
          p_search?: string
          p_tag?: string
        }
        Returns: Json
      }
      set_my_study_module_completion_v1: {
        Args: { p_completed: boolean; p_module_slug: string }
        Returns: {
          completed: boolean
          module_id: string
          updated_at: string
        }[]
      }
      submit_playlist: {
        Args: {
          p_course_id: string
          p_curricular_unit_id: string
          p_description?: string
          p_language?: string
          p_title: string
          p_youtube_playlist_id: string
          p_youtube_video_ids?: string[]
        }
        Returns: string
      }
      suggestion_notifications_due: {
        Args: { p_limit?: number }
        Returns: {
          completed_at: string
          failures: number
          job_id: string
          result_payload: Json
        }[]
      }
      unlink_learning_objects: {
        Args: {
          p_child_object_id: string
          p_parent_object_id: string
          p_relation_type?: string
        }
        Returns: number
      }
      update_learning_object_metadata: {
        Args: {
          p_description?: string
          p_keywords?: string[]
          p_learning_object_id: string
          p_merge_metadata?: boolean
          p_metadata?: Json
          p_objectives?: Json
          p_published?: boolean
          p_status?: string
          p_tags?: string[]
          p_title?: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          keywords: string[]
          language: string
          metadata: Json
          object_type: string
          objectives: Json
          published: boolean
          slug: string
          source_id: string | null
          source_type: string
          source_url: string | null
          status: string
          tags: string[]
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "learning_objects"
          isOneToOne: true
          isSetofReturn: false
        }
      }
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
  facodi: {
    Enums: {},
  },
} as const
