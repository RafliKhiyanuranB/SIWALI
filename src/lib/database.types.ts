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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      application_documents: {
        Row: {
          application_id: number
          doc_key: string
          doc_label: string
          id: number
          is_valid: boolean
          mime_type: string
          original_filename: string
          size_bytes: number
          storage_path: string
          uploaded_at: string
          user_id: string
          validation_message: string | null
        }
        ComputedFields: never
        Insert: {
          application_id: number
          doc_key: string
          doc_label: string
          id?: never
          is_valid?: boolean
          mime_type: string
          original_filename: string
          size_bytes: number
          storage_path: string
          uploaded_at?: string
          user_id: string
          validation_message?: string | null
        }
        Update: {
          application_id?: number
          doc_key?: string
          doc_label?: string
          id?: never
          is_valid?: boolean
          mime_type?: string
          original_filename?: string
          size_bytes?: number
          storage_path?: string
          uploaded_at?: string
          user_id?: string
          validation_message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "application_documents_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_documents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      applications: {
        Row: {
          angkatan: number
          assigned_homebase_lab_id: number | null
          bpmn_state: string
          day1_attended: boolean | null
          day1_graded_by: string | null
          day1_notes: string | null
          day1_rubric: Json | null
          day1_score: number | null
          day2_attended: boolean | null
          day2_graded_by: string | null
          day2_notes: string | null
          day2_rubric: Json | null
          day2_score: number | null
          day3_attended: boolean | null
          day3_graded_by: string | null
          day3_notes: string | null
          day3_rubric: Json | null
          day3_score: number | null
          email: string
          final_decision: string
          final_notes: string | null
          full_name: string
          id: number
          ipk: number
          meetup_confirmed: boolean
          meetup_confirmed_at: string | null
          motivation: string
          nim: string
          period_id: number
          phone: string
          preferred_lab_id: number | null
          rank_position: number | null
          revision_count: number
          selection_group: string | null
          semester: number
          skills: NonNullable<Json>
          submitted_at: string
          test_schedule: Json | null
          total_score: number | null
          updated_at: string
          user_id: string
          validation_result: Json | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          angkatan: number
          assigned_homebase_lab_id?: number | null
          bpmn_state?: string
          day1_attended?: boolean | null
          day1_graded_by?: string | null
          day1_notes?: string | null
          day1_rubric?: Json | null
          day1_score?: number | null
          day2_attended?: boolean | null
          day2_graded_by?: string | null
          day2_notes?: string | null
          day2_rubric?: Json | null
          day2_score?: number | null
          day3_attended?: boolean | null
          day3_graded_by?: string | null
          day3_notes?: string | null
          day3_rubric?: Json | null
          day3_score?: number | null
          email: string
          final_decision?: string
          final_notes?: string | null
          full_name: string
          id?: never
          ipk: number
          meetup_confirmed?: boolean
          meetup_confirmed_at?: string | null
          motivation: string
          nim: string
          period_id: number
          phone: string
          preferred_lab_id?: number | null
          rank_position?: number | null
          revision_count?: number
          selection_group?: string | null
          semester: number
          skills?: NonNullable<Json>
          submitted_at?: string
          test_schedule?: Json | null
          total_score?: number | null
          updated_at?: string
          user_id: string
          validation_result?: Json | null
          verified_at?: string | null
        }
        Update: {
          angkatan?: number
          assigned_homebase_lab_id?: number | null
          bpmn_state?: string
          day1_attended?: boolean | null
          day1_graded_by?: string | null
          day1_notes?: string | null
          day1_rubric?: Json | null
          day1_score?: number | null
          day2_attended?: boolean | null
          day2_graded_by?: string | null
          day2_notes?: string | null
          day2_rubric?: Json | null
          day2_score?: number | null
          day3_attended?: boolean | null
          day3_graded_by?: string | null
          day3_notes?: string | null
          day3_rubric?: Json | null
          day3_score?: number | null
          email?: string
          final_decision?: string
          final_notes?: string | null
          full_name?: string
          id?: never
          ipk?: number
          meetup_confirmed?: boolean
          meetup_confirmed_at?: string | null
          motivation?: string
          nim?: string
          period_id?: number
          phone?: string
          preferred_lab_id?: number | null
          rank_position?: number | null
          revision_count?: number
          selection_group?: string | null
          semester?: number
          skills?: NonNullable<Json>
          submitted_at?: string
          test_schedule?: Json | null
          total_score?: number | null
          updated_at?: string
          user_id?: string
          validation_result?: Json | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "applications_assigned_homebase_lab_id_fkey"
            columns: ["assigned_homebase_lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_day1_graded_by_fkey"
            columns: ["day1_graded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_day2_graded_by_fkey"
            columns: ["day2_graded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_day3_graded_by_fkey"
            columns: ["day3_graded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "recruitment_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_preferred_lab_id_fkey"
            columns: ["preferred_lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_history: {
        Row: {
          academic_year: string
          assistant_name: string
          class_name: string
          course_code: string
          course_name: string
          homebase_lab_name: string
          id: number
          nim: string
          notes: string | null
          period_id: number
          period_name: string
          recorded_at: string
          room: string
          schedule_text: string
          semester_label: string
          sk_number: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          academic_year: string
          assistant_name: string
          class_name: string
          course_code: string
          course_name: string
          homebase_lab_name: string
          id?: never
          nim: string
          notes?: string | null
          period_id: number
          period_name: string
          recorded_at?: string
          room: string
          schedule_text: string
          semester_label: string
          sk_number: string
          status: string
          user_id: string
        }
        Update: {
          academic_year?: string
          assistant_name?: string
          class_name?: string
          course_code?: string
          course_name?: string
          homebase_lab_name?: string
          id?: never
          nim?: string
          notes?: string | null
          period_id?: number
          period_name?: string
          recorded_at?: string
          room?: string
          schedule_text?: string
          semester_label?: string
          sk_number?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_history_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "recruitment_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_selections: {
        Row: {
          application_id: number
          created_at: string
          id: number
          pembekalan_completed: boolean
          pembekalan_completed_at: string | null
          period_id: number
          schedule_id: number
          status: string
          user_id: string
          validation_summary: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          application_id: number
          created_at?: string
          id?: never
          pembekalan_completed?: boolean
          pembekalan_completed_at?: string | null
          period_id: number
          schedule_id: number
          status: string
          user_id: string
          validation_summary?: NonNullable<Json>
        }
        Update: {
          application_id?: number
          created_at?: string
          id?: never
          pembekalan_completed?: boolean
          pembekalan_completed_at?: string | null
          period_id?: number
          schedule_id?: number
          status?: string
          user_id?: string
          validation_summary?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "assistant_selections_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assistant_selections_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "recruitment_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assistant_selections_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "course_schedules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assistant_selections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      course_schedules: {
        Row: {
          class_name: string
          course_id: number
          day_of_week: string
          end_time: string
          id: number
          min_grade_override: string | null
          period_id: number
          quota: number
          room: string
          start_time: string
        }
        ComputedFields: never
        Insert: {
          class_name: string
          course_id: number
          day_of_week: string
          end_time: string
          id?: never
          min_grade_override?: string | null
          period_id: number
          quota?: number
          room: string
          start_time: string
        }
        Update: {
          class_name?: string
          course_id?: number
          day_of_week?: string
          end_time?: string
          id?: never
          min_grade_override?: string | null
          period_id?: number
          quota?: number
          room?: string
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_schedules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_schedules_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "recruitment_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          code: string
          id: number
          lab_id: number | null
          min_grade: string
          name: string
          semester_paket: number
        }
        ComputedFields: never
        Insert: {
          code: string
          id?: never
          lab_id?: number | null
          min_grade?: string
          name: string
          semester_paket: number
        }
        Update: {
          code?: string
          id?: never
          lab_id?: number | null
          min_grade?: string
          name?: string
          semester_paket?: number
        }
        Relationships: [
          {
            foreignKeyName: "courses_lab_id_fkey"
            columns: ["lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
        ]
      }
      labs: {
        Row: {
          code: string
          coordinator_name: string | null
          id: number
          name: string
          room: string
        }
        ComputedFields: never
        Insert: {
          code: string
          coordinator_name?: string | null
          id?: never
          name: string
          room: string
        }
        Update: {
          code?: string
          coordinator_name?: string | null
          id?: never
          name?: string
          room?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          application_id: number | null
          bpmn_task_id: string
          category: string
          created_at: string
          id: number
          is_read: boolean
          message: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          application_id?: number | null
          bpmn_task_id: string
          category: string
          created_at?: string
          id?: never
          is_read?: boolean
          message: string
          title: string
          user_id: string
        }
        Update: {
          application_id?: number | null
          bpmn_task_id?: string
          category?: string
          created_at?: string
          id?: never
          is_read?: boolean
          message?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      process_events: {
        Row: {
          actor_lane: string
          application_id: number | null
          bpmn_node_id: string
          bpmn_node_name: string
          created_at: string
          duration_ms: number
          id: number
          is_automated: boolean
          period_id: number | null
          summary: string
        }
        ComputedFields: never
        Insert: {
          actor_lane: string
          application_id?: number | null
          bpmn_node_id: string
          bpmn_node_name: string
          created_at?: string
          duration_ms?: number
          id?: never
          is_automated?: boolean
          period_id?: number | null
          summary: string
        }
        Update: {
          actor_lane?: string
          application_id?: number | null
          bpmn_node_id?: string
          bpmn_node_name?: string
          created_at?: string
          duration_ms?: number
          id?: never
          is_automated?: boolean
          period_id?: number | null
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "process_events_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "process_events_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "recruitment_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          angkatan: number | null
          created_at: string
          email: string
          full_name: string
          homebase_lab_id: number | null
          id: string
          ipk: number | null
          nim: string | null
          phone: string | null
          role: string
          semester: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          angkatan?: number | null
          created_at?: string
          email: string
          full_name: string
          homebase_lab_id?: number | null
          id: string
          ipk?: number | null
          nim?: string | null
          phone?: string | null
          role?: string
          semester?: number | null
          updated_at?: string
        }
        Update: {
          angkatan?: number | null
          created_at?: string
          email?: string
          full_name?: string
          homebase_lab_id?: number | null
          id?: string
          ipk?: number | null
          nim?: string | null
          phone?: string | null
          role?: string
          semester?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_homebase_lab_id_fkey"
            columns: ["homebase_lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
        ]
      }
      recruitment_periods: {
        Row: {
          academic_year: string
          created_at: string
          created_by: string | null
          day1_date: string
          day1_location: string
          day2_date: string
          day2_location: string
          day3_date: string
          day3_location: string
          document_requirements: NonNullable<Json>
          group_channel_url: string
          id: number
          meetup_location: string | null
          meetup_schedule: string | null
          min_ipk: number
          min_semester: number
          mk_selection_open: boolean
          name: string
          passing_score: number
          pembekalan_location: string | null
          pembekalan_schedule: string | null
          quota_target: number
          registration_end: string
          registration_start: string
          rubric_config: NonNullable<Json>
          selection_group_prefix: string
          semester_label: string
          status: string
        }
        ComputedFields: never
        Insert: {
          academic_year: string
          created_at?: string
          created_by?: string | null
          day1_date: string
          day1_location: string
          day2_date: string
          day2_location: string
          day3_date: string
          day3_location: string
          document_requirements: NonNullable<Json>
          group_channel_url: string
          id?: never
          meetup_location?: string | null
          meetup_schedule?: string | null
          min_ipk?: number
          min_semester?: number
          mk_selection_open?: boolean
          name: string
          passing_score?: number
          pembekalan_location?: string | null
          pembekalan_schedule?: string | null
          quota_target?: number
          registration_end: string
          registration_start: string
          rubric_config: NonNullable<Json>
          selection_group_prefix?: string
          semester_label: string
          status: string
        }
        Update: {
          academic_year?: string
          created_at?: string
          created_by?: string | null
          day1_date?: string
          day1_location?: string
          day2_date?: string
          day2_location?: string
          day3_date?: string
          day3_location?: string
          document_requirements?: NonNullable<Json>
          group_channel_url?: string
          id?: never
          meetup_location?: string | null
          meetup_schedule?: string | null
          min_ipk?: number
          min_semester?: number
          mk_selection_open?: boolean
          name?: string
          passing_score?: number
          pembekalan_location?: string | null
          pembekalan_schedule?: string | null
          quota_target?: number
          registration_end?: string
          registration_start?: string
          rubric_config?: NonNullable<Json>
          selection_group_prefix?: string
          semester_label?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruitment_periods_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      special_escalations: {
        Row: {
          created_at: string
          id: number
          new_registration_end: string | null
          period_id: number
          reason: string
          resolution_action: string | null
          resolution_notes: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          triggered_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          new_registration_end?: string | null
          period_id: number
          reason: string
          resolution_action?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status: string
          triggered_by: string
        }
        Update: {
          created_at?: string
          id?: never
          new_registration_end?: string | null
          period_id?: number
          reason?: string
          resolution_action?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          triggered_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "special_escalations_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "recruitment_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "special_escalations_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "special_escalations_triggered_by_fkey"
            columns: ["triggered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_course_grades: {
        Row: {
          course_id: number
          grade: string
          id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: number
          grade: string
          id?: never
          user_id: string
        }
        Update: {
          course_id?: number
          grade?: string
          id?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_course_grades_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_course_grades_user_id_fkey"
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
      assign_homebase: {
        Args: { p_application_id: number; p_lab_id: number }
        Returns: Json
      }
      complete_pembekalan_and_record: {
        Args: { p_selection_id: number }
        Returns: Json
      }
      confirm_meetup: { Args: { p_period_id: number }; Returns: Json }
      evaluate_application_documents: {
        Args: { p_application_id: number }
        Returns: Json
      }
      get_accepted_past_applicants: {
        Args: { p_period_id?: number }
        Returns: Json
      }
      get_course_schedules_with_eligibility: {
        Args: { p_period_id: number }
        Returns: Json
      }
      get_kpi_dashboard: { Args: { p_period_id?: number }; Returns: Json }
      grade_points: { Args: { p_grade: string }; Returns: number }
      is_nim_registered: { Args: { p_nim: string }; Returns: boolean }
      resolve_special_escalation: {
        Args: {
          p_action: string
          p_escalation_id: number
          p_new_end?: string
          p_new_passing?: number
          p_notes?: string
        }
        Returns: Json
      }
      run_auto_rekap: { Args: { p_period_id: number }; Returns: Json }
      submit_application_and_evaluate: {
        Args: {
          p_angkatan: number
          p_docs?: Json
          p_email: string
          p_full_name: string
          p_ipk: number
          p_motivation: string
          p_nim: string
          p_period_id: number
          p_phone: string
          p_preferred_lab_id: number | null
          p_semester: number
        }
        Returns: Json
      }
      submit_day_assessment: {
        Args: {
          p_application_id: number
          p_attended: boolean
          p_criteria_scores?: Json
          p_day: number
          p_notes?: string
        }
        Returns: Json
      }
      toggle_mk_window: {
        Args: { p_open: boolean; p_period_id: number }
        Returns: Json
      }
      validate_and_select_course: {
        Args: { p_schedule_id: number }
        Returns: Json
      }
      verify_and_publish_results: {
        Args: { p_notes?: string; p_passed_ids?: number[]; p_period_id: number }
        Returns: Json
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
  public: {
    Enums: {},
  },
} as const
