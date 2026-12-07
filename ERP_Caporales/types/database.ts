export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      admin_audit: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          before: Json | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: number
          reason: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: never
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: never
          reason?: string | null
        }
        Relationships: []
      }
      commission_debts: {
        Row: {
          amount: number
          created_at: string
          due_at: string
          id: string
          kind: Database["public"]["Enums"]["commission_kind"]
          marked_by: string | null
          notes: string | null
          owner_id: string
          paid_at: string | null
          reference: string | null
          status: Database["public"]["Enums"]["commission_status"]
          transaction_id: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          due_at?: string
          id?: string
          kind: Database["public"]["Enums"]["commission_kind"]
          marked_by?: string | null
          notes?: string | null
          owner_id: string
          paid_at?: string | null
          reference?: string | null
          status?: Database["public"]["Enums"]["commission_status"]
          transaction_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          due_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["commission_kind"]
          marked_by?: string | null
          notes?: string | null
          owner_id?: string
          paid_at?: string | null
          reference?: string | null
          status?: Database["public"]["Enums"]["commission_status"]
          transaction_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      costume_events: {
        Row: {
          costume_id: string
          created_at: string
          event_id: string
        }
        Insert: {
          costume_id: string
          created_at?: string
          event_id: string
        }
        Update: {
          costume_id?: string
          created_at?: string
          event_id?: string
        }
        Relationships: []
      }
      costume_images: {
        Row: {
          alt_text: string | null
          costume_id: string
          created_at: string
          id: string
          position: number
          storage_path: string
        }
        Insert: {
          alt_text?: string | null
          costume_id: string
          created_at?: string
          id?: string
          position: number
          storage_path: string
        }
        Update: {
          alt_text?: string | null
          costume_id?: string
          created_at?: string
          id?: string
          position?: number
          storage_path?: string
        }
        Relationships: []
      }
      costumes: {
        Row: {
          accessories: Json
          archived_at: string | null
          category: Database["public"]["Enums"]["costume_category"]
          condition: string | null
          created_at: string
          description: string | null
          grouping: string
          id: string
          includes_bells: boolean
          is_for_rent: boolean
          is_for_sale: boolean
          owner_id: string
          rental_price: number
          rental_status: Database["public"]["Enums"]["rental_status"]
          sale_delivery_date: string | null
          sale_price: number | null
          sale_status: Database["public"]["Enums"]["sale_status"]
          shoe_size: number
          suit_size: Database["public"]["Enums"]["suit_size"]
          updated_at: string
          year: number
        }
        Insert: {
          accessories?: Json
          archived_at?: string | null
          category: Database["public"]["Enums"]["costume_category"]
          condition?: string | null
          created_at?: string
          description?: string | null
          grouping: string
          id?: string
          includes_bells?: boolean
          is_for_rent?: boolean
          is_for_sale?: boolean
          owner_id: string
          rental_price?: number
          rental_status?: Database["public"]["Enums"]["rental_status"]
          sale_delivery_date?: string | null
          sale_price?: number | null
          sale_status?: Database["public"]["Enums"]["sale_status"]
          shoe_size: number
          suit_size: Database["public"]["Enums"]["suit_size"]
          updated_at?: string
          year: number
        }
        Update: {
          accessories?: Json
          archived_at?: string | null
          category?: Database["public"]["Enums"]["costume_category"]
          condition?: string | null
          created_at?: string
          description?: string | null
          grouping?: string
          id?: string
          includes_bells?: boolean
          is_for_rent?: boolean
          is_for_sale?: boolean
          owner_id?: string
          rental_price?: number
          rental_status?: Database["public"]["Enums"]["rental_status"]
          sale_delivery_date?: string | null
          sale_price?: number | null
          sale_status?: Database["public"]["Enums"]["sale_status"]
          shoe_size?: number
          suit_size?: Database["public"]["Enums"]["suit_size"]
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      events: {
        Row: {
          approved_by: string | null
          archived_at: string | null
          created_at: string
          description: string | null
          end_date: string
          id: string
          name: string
          place: string
          rejection_reason: string | null
          requested_by: string | null
          start_date: string
          status: Database["public"]["Enums"]["event_status"]
          updated_at: string
        }
        Insert: {
          approved_by?: string | null
          archived_at?: string | null
          created_at?: string
          description?: string | null
          end_date: string
          id?: string
          name: string
          place: string
          rejection_reason?: string | null
          requested_by?: string | null
          start_date: string
          status?: Database["public"]["Enums"]["event_status"]
          updated_at?: string
        }
        Update: {
          approved_by?: string | null
          archived_at?: string | null
          created_at?: string
          description?: string | null
          end_date?: string
          id?: string
          name?: string
          place?: string
          rejection_reason?: string | null
          requested_by?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["event_status"]
          updated_at?: string
        }
        Relationships: []
      }
      identity_documents: {
        Row: {
          back_path: string
          created_at: string
          front_path: string
          id: string
          profile_id: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["identity_status"]
          updated_at: string
        }
        Insert: {
          back_path: string
          created_at?: string
          front_path: string
          id?: string
          profile_id: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["identity_status"]
          updated_at?: string
        }
        Update: {
          back_path?: string
          created_at?: string
          front_path?: string
          id?: string
          profile_id?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["identity_status"]
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          payload: Json
          profile_id: string
          read_at: string | null
          type: string
        }
        Insert: {
          created_at?: string
          id?: string
          payload?: Json
          profile_id: string
          read_at?: string | null
          type: string
        }
        Update: {
          created_at?: string
          id?: string
          payload?: Json
          profile_id?: string
          read_at?: string | null
          type?: string
        }
        Relationships: []
      }
      payout_accounts: {
        Row: {
          account_number: string
          account_type: string
          bank_name: string
          created_at: string
          holder_name: string
          holder_rut: string
          id: string
          owner_id: string
          updated_at: string
        }
        Insert: {
          account_number: string
          account_type: string
          bank_name: string
          created_at?: string
          holder_name: string
          holder_rut: string
          id?: string
          owner_id: string
          updated_at?: string
        }
        Update: {
          account_number?: string
          account_type?: string
          bank_name?: string
          created_at?: string
          holder_name?: string
          holder_rut?: string
          id?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address: string | null
          block_reason: string | null
          blocked_at: string | null
          consent_at: string | null
          created_at: string
          email: string
          first_name: string | null
          id: string
          is_master: boolean
          last_name: string | null
          phone: string | null
          privacy_version: string | null
          rejection_reason: string | null
          requested_role: Database["public"]["Enums"]["user_role"] | null
          role: Database["public"]["Enums"]["user_role"]
          rut: string | null
          onboarding_completed_at: string | null
          status: Database["public"]["Enums"]["account_status"]
          terms_version: string | null
          unblocked_at: string | null
          updated_at: string
          validated_at: string | null
          validated_by: string | null
        }
        Insert: {
          address?: string | null
          block_reason?: string | null
          blocked_at?: string | null
          consent_at?: string | null
          created_at?: string
          email: string
          first_name?: string | null
          id: string
          is_master?: boolean
          last_name?: string | null
          phone?: string | null
          privacy_version?: string | null
          rejection_reason?: string | null
          requested_role?: Database["public"]["Enums"]["user_role"] | null
          role?: Database["public"]["Enums"]["user_role"]
          rut?: string | null
          onboarding_completed_at?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          terms_version?: string | null
          unblocked_at?: string | null
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
        }
        Update: {
          address?: string | null
          block_reason?: string | null
          blocked_at?: string | null
          consent_at?: string | null
          created_at?: string
          email?: string
          first_name?: string | null
          id?: string
          is_master?: boolean
          last_name?: string | null
          phone?: string | null
          privacy_version?: string | null
          rejection_reason?: string | null
          requested_role?: Database["public"]["Enums"]["user_role"] | null
          role?: Database["public"]["Enums"]["user_role"]
          rut?: string | null
          onboarding_completed_at?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          terms_version?: string | null
          unblocked_at?: string | null
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
        }
        Relationships: []
      }
      ratings: {
        Row: {
          costume_id: string
          created_at: string
          direction: Database["public"]["Enums"]["rating_direction"]
          id: string
          no_return: boolean
          published_at: string | null
          rated_profile_id: string
          rater_id: string
          scores: Json
          transaction_id: string
        }
        Insert: {
          costume_id: string
          created_at?: string
          direction: Database["public"]["Enums"]["rating_direction"]
          id?: string
          no_return?: boolean
          published_at?: string | null
          rated_profile_id: string
          rater_id: string
          scores: Json
          transaction_id: string
        }
        Update: {
          costume_id?: string
          created_at?: string
          direction?: Database["public"]["Enums"]["rating_direction"]
          id?: string
          no_return?: boolean
          published_at?: string | null
          rated_profile_id?: string
          rater_id?: string
          scores?: Json
          transaction_id?: string
        }
        Relationships: []
      }
      transaction_payments: {
        Row: {
          abono_component: number
          amount: number
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["payment_kind"]
          proof_path: string
          rejection_reason: string | null
          status: Database["public"]["Enums"]["payment_status"]
          transaction_id: string
          updated_at: string
        }
        Insert: {
          abono_component?: number
          amount: number
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["payment_kind"]
          proof_path: string
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          transaction_id: string
          updated_at?: string
        }
        Update: {
          abono_component?: number
          amount?: number
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["payment_kind"]
          proof_path?: string
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          transaction_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          abono_amount: number
          appeal_reason: string | null
          appeal_requested_at: string | null
          approved_at: string | null
          balance_amount: number
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cart_group_id: string | null
          client_id: string
          completed_at: string | null
          costume_id: string
          created_at: string
          delivered_at: string | null
          delivery_date: string | null
          event_id: string | null
          expires_at: string | null
          id: string
          kind: Database["public"]["Enums"]["transaction_kind"]
          modality: Database["public"]["Enums"]["transaction_modality"]
          modifications_count: number
          no_return_notified_at: string | null
          no_return_reported_at: string | null
          original_delivery_date: string | null
          original_return_date: string | null
          owner_id: string
          penalty_applied_at: string | null
          penalty_reversal_reason: string | null
          penalty_reversed_at: string | null
          penalty_reversed_by: string | null
          rejection_reason: string | null
          return_date: string | null
          returned_at: string | null
          snapshot: Json
          status: Database["public"]["Enums"]["transaction_status"]
          total_amount: number
          updated_at: string
        }
        Insert: {
          abono_amount?: number
          appeal_reason?: string | null
          appeal_requested_at?: string | null
          approved_at?: string | null
          balance_amount?: number
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cart_group_id?: string | null
          client_id: string
          completed_at?: string | null
          costume_id: string
          created_at?: string
          delivered_at?: string | null
          delivery_date?: string | null
          event_id?: string | null
          expires_at?: string | null
          id?: string
          kind: Database["public"]["Enums"]["transaction_kind"]
          modality: Database["public"]["Enums"]["transaction_modality"]
          modifications_count?: number
          no_return_notified_at?: string | null
          no_return_reported_at?: string | null
          original_delivery_date?: string | null
          original_return_date?: string | null
          owner_id: string
          penalty_applied_at?: string | null
          penalty_reversal_reason?: string | null
          penalty_reversed_at?: string | null
          penalty_reversed_by?: string | null
          rejection_reason?: string | null
          return_date?: string | null
          returned_at?: string | null
          snapshot?: Json
          status?: Database["public"]["Enums"]["transaction_status"]
          total_amount: number
          updated_at?: string
        }
        Update: {
          abono_amount?: number
          appeal_reason?: string | null
          appeal_requested_at?: string | null
          approved_at?: string | null
          balance_amount?: number
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cart_group_id?: string | null
          client_id?: string
          completed_at?: string | null
          costume_id?: string
          created_at?: string
          delivered_at?: string | null
          delivery_date?: string | null
          event_id?: string | null
          expires_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["transaction_kind"]
          modality?: Database["public"]["Enums"]["transaction_modality"]
          modifications_count?: number
          no_return_notified_at?: string | null
          no_return_reported_at?: string | null
          original_delivery_date?: string | null
          original_return_date?: string | null
          owner_id?: string
          penalty_applied_at?: string | null
          penalty_reversal_reason?: string | null
          penalty_reversed_at?: string | null
          penalty_reversed_by?: string | null
          rejection_reason?: string | null
          return_date?: string | null
          returned_at?: string | null
          snapshot?: Json
          status?: Database["public"]["Enums"]["transaction_status"]
          total_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      public_costumes: {
        Row: {
          accessories: Json
          category: Database["public"]["Enums"]["costume_category"]
          condition: string | null
          created_at: string
          description: string | null
          event_ids: string[]
          grouping: string
          id: string
          images: Json
          includes_bells: boolean
          is_for_rent: boolean
          is_for_sale: boolean
          rating_avg: number | null
          rating_count: number
          rental_price: number
          rental_status: Database["public"]["Enums"]["rental_status"]
          sale_delivery_date: string | null
          sale_price: number | null
          sale_status: Database["public"]["Enums"]["sale_status"]
          shoe_size: number
          suit_size: Database["public"]["Enums"]["suit_size"]
          year: number
        }
        Relationships: []
      }
      public_events: {
        Row: {
          description: string | null
          end_date: string
          id: string
          name: string
          place: string
          start_date: string
        }
        Relationships: []
      }
    }
    Functions: {
      archive_costume: { Args: { p_id: string }; Returns: undefined }
      approve_event: {
        Args: { p_event_id: string; p_reason?: string | null }
        Returns: undefined
      }
      archive_event: {
        Args: { p_event_id: string; p_reason?: string | null }
        Returns: undefined
      }
      block_user: {
        Args: {
          p_block: boolean
          p_profile_id: string
          p_reason?: string | null
        }
        Returns: undefined
      }
      bootstrap_master: { Args: { p_email: string }; Returns: undefined }
      can_manage_payment_proof: {
        Args: { p_transaction_id: string }
        Returns: boolean
      }
      change_user_role: {
        Args: {
          p_profile_id: string
          p_role: Database["public"]["Enums"]["user_role"]
          p_reason?: string | null
        }
        Returns: undefined
      }
      complete_onboarding: {
        Args: {
          p_account_number?: string | null
          p_account_type?: string | null
          p_address: string
          p_back_path: string
          p_bank_name?: string | null
          p_consent: boolean
          p_first_name: string
          p_front_path: string
          p_holder_name?: string | null
          p_holder_rut?: string | null
          p_last_name: string
          p_phone: string
          p_request_owner?: boolean
          p_role?: Database["public"]["Enums"]["user_role"] | null
          p_rut: string
        }
        Returns: undefined
      }
      create_event_admin: {
        Args: {
          p_description?: string | null
          p_end_date: string
          p_name: string
          p_place: string
          p_reason?: string | null
          p_start_date: string
        }
        Returns: string
      }
      create_event_request: {
        Args: {
          p_description?: string | null
          p_end_date: string
          p_name: string
          p_place: string
          p_start_date: string
        }
        Returns: string
      }
      create_costume: {
        Args: {
          p_accessories: Json
          p_category: Database["public"]["Enums"]["costume_category"]
          p_condition: string | null
          p_description: string | null
          p_event_ids: string[]
          p_grouping: string
          p_id: string
          p_image_paths: string[]
          p_includes_bells: boolean
          p_is_for_rent: boolean
          p_is_for_sale: boolean
          p_rental_price: number
          p_sale_delivery_date: string | null
          p_sale_price: number | null
          p_shoe_size: number
          p_suit_size: Database["public"]["Enums"]["suit_size"]
          p_year: number
        }
        Returns: undefined
      }
      current_user_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["user_role"]
      }
      has_mfa_enabled: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_master: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_owner_of: { Args: { p_costume_id: string }; Returns: boolean }
      is_superuser: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_transaction_client: {
        Args: { p_transaction_id: string }
        Returns: boolean
      }
      is_transaction_party: {
        Args: { p_transaction_id: string }
        Returns: boolean
      }
      is_validated: { Args: Record<PropertyKey, never>; Returns: boolean }
      log_admin_action: {
        Args: {
          p_action: string
          p_after: Json
          p_before: Json
          p_entity_id: string
          p_entity_type: string
          p_reason?: string
        }
        Returns: undefined
      }
      reject_event: {
        Args: { p_event_id: string; p_reason: string }
        Returns: undefined
      }
      request_owner_upgrade: {
        Args: {
          p_account_number: string
          p_account_type: string
          p_bank_name: string
          p_holder_name: string
          p_holder_rut: string
        }
        Returns: undefined
      }
      review_identity_document: {
        Args: {
          p_approve: boolean
          p_profile_id: string
          p_reason?: string | null
        }
        Returns: undefined
      }
      rut_is_valid: { Args: { p_rut: string }; Returns: boolean }
      update_costume: {
        Args: {
          p_accessories: Json
          p_category: Database["public"]["Enums"]["costume_category"]
          p_condition: string | null
          p_description: string | null
          p_event_ids?: string[] | null
          p_grouping: string
          p_id: string
          p_image_paths?: string[] | null
          p_includes_bells: boolean
          p_is_for_rent: boolean
          p_is_for_sale: boolean
          p_rental_price: number
          p_sale_delivery_date: string | null
          p_sale_price: number | null
          p_shoe_size: number
          p_suit_size: Database["public"]["Enums"]["suit_size"]
          p_year: number
        }
        Returns: undefined
      }
      update_event: {
        Args: {
          p_description?: string | null
          p_end_date: string
          p_event_id: string
          p_name: string
          p_place: string
          p_reason?: string | null
          p_start_date: string
        }
        Returns: undefined
      }
      update_my_account_type: {
        Args: { p_role: Database["public"]["Enums"]["user_role"] }
        Returns: undefined
      }
      apply_no_return_penalty: {
        Args: { p_transaction_id: string }
        Returns: undefined
      }
      approve_transaction: {
        Args: { p_delivery_date?: string | null; p_transaction_id: string }
        Returns: undefined
      }
      attach_payment_proof: {
        Args: { p_proof_path: string; p_transaction_id: string }
        Returns: undefined
      }
      cancel_transaction: {
        Args: { p_reason: string; p_transaction_id: string }
        Returns: undefined
      }
      confirm_balance_payment: {
        Args: { p_transaction_id: string }
        Returns: undefined
      }
      confirm_receipt: {
        Args: { p_transaction_id: string }
        Returns: undefined
      }
      confirm_return: {
        Args: { p_transaction_id: string }
        Returns: undefined
      }
      create_transaction: {
        Args: {
          p_costume_id: string
          p_delivery_date?: string | null
          p_event_id?: string | null
          p_kind: Database["public"]["Enums"]["transaction_kind"]
          p_modality: Database["public"]["Enums"]["transaction_modality"]
          p_return_date?: string | null
        }
        Returns: string
      }
      create_transaction_group: {
        Args: { p_cart_group_id: string; p_items: Json }
        Returns: Json
      }
      get_no_return_dossier: {
        Args: { p_transaction_id: string }
        Returns: Json
      }
      mark_all_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      mark_commission_paid: {
        Args: { p_debt_id: string; p_reference?: string | null }
        Returns: undefined
      }
      mark_delivered: {
        Args: { p_transaction_id: string }
        Returns: undefined
      }
      mark_notification_read: {
        Args: { p_notification_id: string }
        Returns: undefined
      }
      rate_transaction: {
        Args: {
          p_no_return?: boolean
          p_scores: Json
          p_transaction_id: string
        }
        Returns: undefined
      }
      register_mfa_enrollment: {
        Args: { p_factor_id: string }
        Returns: undefined
      }
      reject_transaction: {
        Args: { p_reason: string; p_transaction_id: string }
        Returns: undefined
      }
      report_no_return: {
        Args: { p_reason: string; p_transaction_id: string }
        Returns: undefined
      }
      request_no_return_appeal: {
        Args: { p_reason: string; p_transaction_id: string }
        Returns: undefined
      }
      reverse_no_return_penalty: {
        Args: { p_reason: string; p_transaction_id: string }
        Returns: undefined
      }
      submit_balance_payment: {
        Args: { p_proof_path: string; p_transaction_id: string }
        Returns: undefined
      }
    }
    Enums: {
      account_status:
        | "pendiente"
        | "validado"
        | "rechazado"
        | "bloqueado"
        | "inactivo"
      commission_kind: "arriendo" | "venta" | "cancelacion"
      commission_status: "pendiente" | "pagada" | "anulada" | "acreditada"
      costume_category: "macho" | "machona" | "warmi"
      event_status: "pendiente" | "aprobado" | "rechazado" | "archivado"
      identity_status: "pendiente" | "aprobado" | "rechazado"
      payment_kind: "abono" | "saldo" | "pago_total"
      payment_status: "pendiente" | "en_revision" | "confirmado" | "rechazado"
      rating_direction: "cliente_a_propietario" | "propietario_a_cliente"
      rental_status:
        | "disponible"
        | "reservado"
        | "arrendado"
        | "no_devuelto"
        | "bloqueado"
        | "archivado"
      sale_status:
        | "no_en_venta"
        | "en_venta"
        | "reservado_venta"
        | "vendido"
        | "archivado"
      suit_size: "S" | "S-M" | "M" | "M-L" | "L" | "L-XL" | "XL"
      transaction_kind: "arriendo" | "venta"
      transaction_modality: "reserva" | "total"
      transaction_status:
        | "solicitada"
        | "en_revision"
        | "reservada"
        | "arrendada"
        | "vendida"
        | "entregada"
        | "completada"
        | "rechazada"
        | "cancelada"
        | "expirada"
        | "no_devuelto"
      user_role: "cliente" | "propietario" | "superusuario"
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
      account_status: [
        "pendiente",
        "validado",
        "rechazado",
        "bloqueado",
        "inactivo",
      ],
      commission_kind: ["arriendo", "venta", "cancelacion"],
      commission_status: ["pendiente", "pagada", "anulada", "acreditada"],
      costume_category: ["macho", "machona", "warmi"],
      event_status: ["pendiente", "aprobado", "rechazado", "archivado"],
      identity_status: ["pendiente", "aprobado", "rechazado"],
      payment_kind: ["abono", "saldo", "pago_total"],
      payment_status: ["pendiente", "en_revision", "confirmado", "rechazado"],
      rating_direction: ["cliente_a_propietario", "propietario_a_cliente"],
      rental_status: [
        "disponible",
        "reservado",
        "arrendado",
        "no_devuelto",
        "bloqueado",
        "archivado",
      ],
      sale_status: [
        "no_en_venta",
        "en_venta",
        "reservado_venta",
        "vendido",
        "archivado",
      ],
      suit_size: ["S", "S-M", "M", "M-L", "L", "L-XL", "XL"],
      transaction_kind: ["arriendo", "venta"],
      transaction_modality: ["reserva", "total"],
      transaction_status: [
        "solicitada",
        "en_revision",
        "reservada",
        "arrendada",
        "vendida",
        "entregada",
        "completada",
        "rechazada",
        "cancelada",
        "expirada",
        "no_devuelto",
      ],
      user_role: ["cliente", "propietario", "superusuario"],
    },
  },
} as const
