// Generado desde el proyecto real. No editar a mano.
//
// Regenerado entero el 5/12/2026 desde el esquema vivo. Cae con esto la
// excepción del 6/11: las tablas de F3 que estaban escritas a mano porque el
// token del CLI no podía con el endpoint de tipos vuelven a salir de la
// fuente, y con ellas `revenue_targets` y `guardar_metas`.
//
// Regenerado el 7/12/2026 con `quote_share_links`, `email_drafts`, las
// columnas nuevas de `email_sends` y `propuesta_publica()`.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      api_token_calls: {
        Row: {
          api_token_id: string;
          argumentos: NonNullable<Json>;
          created_at: string;
          error_code: string | null;
          herramienta: string;
          id: string;
          organization_id: string;
          resultado: string;
        };
        ComputedFields: never;
        Insert: {
          api_token_id: string;
          argumentos?: NonNullable<Json>;
          created_at?: string;
          error_code?: string | null;
          herramienta: string;
          id?: string;
          organization_id: string;
          resultado: string;
        };
        Update: {
          api_token_id?: string;
          argumentos?: NonNullable<Json>;
          created_at?: string;
          error_code?: string | null;
          herramienta?: string;
          id?: string;
          organization_id?: string;
          resultado?: string;
        };
        Relationships: [
          {
            foreignKeyName: "api_token_calls_api_token_id_fkey";
            columns: ["api_token_id"];
            isOneToOne: false;
            referencedRelation: "api_tokens";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "api_token_calls_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      api_tokens: {
        Row: {
          created_at: string;
          created_by: string;
          expires_at: string;
          id: string;
          is_revoked: boolean | null;
          last_used_at: string | null;
          name: string;
          organization_id: string;
          prefix: string;
          revoke_reason: string | null;
          revoked_at: string | null;
          revoked_by: string | null;
          scopes: Database["public"]["Enums"]["api_scope"][];
          token_sha256: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string;
          expires_at: string;
          id?: string;
          is_revoked?: never;
          last_used_at?: string | null;
          name: string;
          organization_id: string;
          prefix: string;
          revoke_reason?: string | null;
          revoked_at?: string | null;
          revoked_by?: string | null;
          scopes: Database["public"]["Enums"]["api_scope"][];
          token_sha256: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          expires_at?: string;
          id?: string;
          is_revoked?: never;
          last_used_at?: string | null;
          name?: string;
          organization_id?: string;
          prefix?: string;
          revoke_reason?: string | null;
          revoked_at?: string | null;
          revoked_by?: string | null;
          scopes?: Database["public"]["Enums"]["api_scope"][];
          token_sha256?: string;
        };
        Relationships: [
          {
            foreignKeyName: "api_tokens_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          after: Json | null;
          at: string;
          before: Json | null;
          entity_id: string | null;
          entity_table: string;
          id: number;
          organization_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          after?: Json | null;
          at?: string;
          before?: Json | null;
          entity_id?: string | null;
          entity_table: string;
          id?: number;
          organization_id?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          after?: Json | null;
          at?: string;
          before?: Json | null;
          entity_id?: string | null;
          entity_table?: string;
          id?: number;
          organization_id?: string | null;
        };
        Relationships: [];
      };
      bank_line_matches: {
        Row: {
          cash_account_id: string;
          cash_movement_id: string;
          currency_code: string;
          id: string;
          matched_at: string;
          matched_by: string;
          organization_id: string;
          statement_line_id: string;
        };
        ComputedFields: never;
        Insert: {
          cash_account_id: string;
          cash_movement_id: string;
          currency_code: string;
          id?: string;
          matched_at?: string;
          matched_by?: string;
          organization_id: string;
          statement_line_id: string;
        };
        Update: {
          cash_account_id?: string;
          cash_movement_id?: string;
          currency_code?: string;
          id?: string;
          matched_at?: string;
          matched_by?: string;
          organization_id?: string;
          statement_line_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bank_line_matches_cash_movement_id_organization_id_cash_ac_fkey";
            columns: [
              "cash_movement_id",
              "organization_id",
              "cash_account_id",
              "currency_code",
            ];
            isOneToOne: false;
            referencedRelation: "cash_movements";
            referencedColumns: [
              "id",
              "organization_id",
              "cash_account_id",
              "currency_code",
            ];
          },
          {
            foreignKeyName: "bank_line_matches_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "bank_line_matches_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bank_line_matches_statement_line_id_organization_id_cash_a_fkey";
            columns: [
              "statement_line_id",
              "organization_id",
              "cash_account_id",
              "currency_code",
            ];
            isOneToOne: false;
            referencedRelation: "bank_statement_lines";
            referencedColumns: [
              "id",
              "organization_id",
              "cash_account_id",
              "currency_code",
            ];
          },
        ];
      };
      bank_reconciliations: {
        Row: {
          cash_account_id: string;
          closed_at: string;
          closed_by: string;
          currency_code: string;
          hasta: string;
          legal_entity_id: string;
          organization_id: string;
        };
        ComputedFields: never;
        Insert: {
          cash_account_id: string;
          closed_at?: string;
          closed_by?: string;
          currency_code: string;
          hasta: string;
          legal_entity_id: string;
          organization_id: string;
        };
        Update: {
          cash_account_id?: string;
          closed_at?: string;
          closed_by?: string;
          currency_code?: string;
          hasta?: string;
          legal_entity_id?: string;
          organization_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bank_reconciliations_cash_account_id_organization_id_legal_fkey";
            columns: [
              "cash_account_id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
            isOneToOne: false;
            referencedRelation: "cash_accounts";
            referencedColumns: [
              "id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
          },
          {
            foreignKeyName: "bank_reconciliations_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "bank_reconciliations_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      bank_statement_lines: {
        Row: {
          amount: number;
          cash_account_id: string;
          created_at: string;
          currency_code: string;
          description: string;
          direction: Database["public"]["Enums"]["cash_direction"];
          external_ref: string | null;
          fila: number;
          id: string;
          ignored_at: string | null;
          ignored_reason: string | null;
          legal_entity_id: string;
          organization_id: string;
          raw: NonNullable<Json>;
          statement_id: string;
          value_date: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          cash_account_id: string;
          created_at?: string;
          currency_code: string;
          description: string;
          direction: Database["public"]["Enums"]["cash_direction"];
          external_ref?: string | null;
          fila: number;
          id?: string;
          ignored_at?: string | null;
          ignored_reason?: string | null;
          legal_entity_id: string;
          organization_id: string;
          raw?: NonNullable<Json>;
          statement_id: string;
          value_date: string;
        };
        Update: {
          amount?: number;
          cash_account_id?: string;
          created_at?: string;
          currency_code?: string;
          description?: string;
          direction?: Database["public"]["Enums"]["cash_direction"];
          external_ref?: string | null;
          fila?: number;
          id?: string;
          ignored_at?: string | null;
          ignored_reason?: string | null;
          legal_entity_id?: string;
          organization_id?: string;
          raw?: NonNullable<Json>;
          statement_id?: string;
          value_date?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bank_statement_lines_cash_account_id_organization_id_legal_fkey";
            columns: [
              "cash_account_id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
            isOneToOne: false;
            referencedRelation: "cash_accounts";
            referencedColumns: [
              "id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
          },
          {
            foreignKeyName: "bank_statement_lines_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "bank_statement_lines_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bank_statement_lines_statement_id_organization_id_cash_acc_fkey";
            columns: ["statement_id", "organization_id", "cash_account_id"];
            isOneToOne: false;
            referencedRelation: "bank_statements";
            referencedColumns: ["id", "organization_id", "cash_account_id"];
          },
        ];
      };
      bank_statements: {
        Row: {
          cash_account_id: string;
          currency_code: string;
          desde: string;
          diferencia: number | null;
          hasta: string;
          id: string;
          imported_at: string;
          imported_by: string;
          label: string;
          legal_entity_id: string;
          lineas: number;
          organization_id: string;
          saldo_final: number | null;
          saldo_inicial: number | null;
          source_sha256: string;
        };
        ComputedFields: never;
        Insert: {
          cash_account_id: string;
          currency_code: string;
          desde: string;
          diferencia?: number | null;
          hasta: string;
          id?: string;
          imported_at?: string;
          imported_by?: string;
          label: string;
          legal_entity_id: string;
          lineas: number;
          organization_id: string;
          saldo_final?: number | null;
          saldo_inicial?: number | null;
          source_sha256: string;
        };
        Update: {
          cash_account_id?: string;
          currency_code?: string;
          desde?: string;
          diferencia?: number | null;
          hasta?: string;
          id?: string;
          imported_at?: string;
          imported_by?: string;
          label?: string;
          legal_entity_id?: string;
          lineas?: number;
          organization_id?: string;
          saldo_final?: number | null;
          saldo_inicial?: number | null;
          source_sha256?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bank_statements_cash_account_id_organization_id_legal_enti_fkey";
            columns: [
              "cash_account_id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
            isOneToOne: false;
            referencedRelation: "cash_accounts";
            referencedColumns: [
              "id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
          },
          {
            foreignKeyName: "bank_statements_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "bank_statements_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      billing_documents: {
        Row: {
          amount_net: number;
          amount_tax: number;
          amount_total: number;
          category_id: string | null;
          client_id: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          description: string | null;
          direction: string;
          doc_type: Database["public"]["Enums"]["document_type"];
          due_date: string | null;
          id: string;
          is_opening: boolean;
          issue_date: string;
          job_id: string | null;
          legal_entity_id: string;
          organization_id: string;
          quote_version_id: string | null;
          series_number: string | null;
          status: Database["public"]["Enums"]["document_status"];
          supplier_id: string | null;
          tax_rate: number | null;
          updated_at: string;
          void_reason: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount_net: number;
          amount_tax?: number;
          amount_total: number;
          category_id?: string | null;
          client_id?: string | null;
          created_at?: string;
          created_by?: string;
          currency_code: string;
          description?: string | null;
          direction?: string;
          doc_type?: Database["public"]["Enums"]["document_type"];
          due_date?: string | null;
          id?: string;
          is_opening?: boolean;
          issue_date?: string;
          job_id?: string | null;
          legal_entity_id: string;
          organization_id: string;
          quote_version_id?: string | null;
          series_number?: string | null;
          status?: Database["public"]["Enums"]["document_status"];
          supplier_id?: string | null;
          tax_rate?: number | null;
          updated_at?: string;
          void_reason?: string | null;
        };
        Update: {
          amount_net?: number;
          amount_tax?: number;
          amount_total?: number;
          category_id?: string | null;
          client_id?: string | null;
          created_at?: string;
          created_by?: string;
          currency_code?: string;
          description?: string | null;
          direction?: string;
          doc_type?: Database["public"]["Enums"]["document_type"];
          due_date?: string | null;
          id?: string;
          is_opening?: boolean;
          issue_date?: string;
          job_id?: string | null;
          legal_entity_id?: string;
          organization_id?: string;
          quote_version_id?: string | null;
          series_number?: string | null;
          status?: Database["public"]["Enums"]["document_status"];
          supplier_id?: string | null;
          tax_rate?: number | null;
          updated_at?: string;
          void_reason?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "billing_documents_categoria_fkey";
            columns: ["category_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "financial_categories";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "billing_documents_client_id_organization_id_fkey";
            columns: ["client_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "billing_documents_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "billing_documents_legal_entity_id_organization_id_fkey";
            columns: ["legal_entity_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "legal_entities";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "billing_documents_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "billing_documents_proveedor_fkey";
            columns: ["supplier_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "suppliers";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "billing_documents_quote_version_id_organization_id_fkey";
            columns: ["quote_version_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "quote_versions";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "billing_documents_trabajo_fkey";
            columns: ["job_id", "organization_id", "legal_entity_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id", "organization_id", "legal_entity_id"];
          },
        ];
      };
      brands: {
        Row: {
          accent_color: string | null;
          accent_secondary: string | null;
          cover_path: string | null;
          created_at: string;
          id: string;
          is_active: boolean;
          legal_entity_id: string;
          logo_path: string | null;
          name: string;
          organization_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          accent_color?: string | null;
          accent_secondary?: string | null;
          cover_path?: string | null;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          legal_entity_id: string;
          logo_path?: string | null;
          name: string;
          organization_id: string;
          updated_at?: string;
        };
        Update: {
          accent_color?: string | null;
          accent_secondary?: string | null;
          cover_path?: string | null;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          legal_entity_id?: string;
          logo_path?: string | null;
          name?: string;
          organization_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "brands_legal_entity_id_fkey";
            columns: ["legal_entity_id"];
            isOneToOne: false;
            referencedRelation: "legal_entities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "brands_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      cash_accounts: {
        Row: {
          account_ref_masked: string | null;
          bank_name: string | null;
          created_at: string;
          currency_code: string;
          id: string;
          is_active: boolean;
          kind: Database["public"]["Enums"]["account_kind"];
          legal_entity_id: string;
          name: string;
          organization_id: string;
          sort: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          account_ref_masked?: string | null;
          bank_name?: string | null;
          created_at?: string;
          currency_code: string;
          id?: string;
          is_active?: boolean;
          kind?: Database["public"]["Enums"]["account_kind"];
          legal_entity_id: string;
          name: string;
          organization_id: string;
          sort?: number;
          updated_at?: string;
        };
        Update: {
          account_ref_masked?: string | null;
          bank_name?: string | null;
          created_at?: string;
          currency_code?: string;
          id?: string;
          is_active?: boolean;
          kind?: Database["public"]["Enums"]["account_kind"];
          legal_entity_id?: string;
          name?: string;
          organization_id?: string;
          sort?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cash_accounts_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "cash_accounts_legal_entity_id_fkey";
            columns: ["legal_entity_id"];
            isOneToOne: false;
            referencedRelation: "legal_entities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cash_accounts_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      cash_movements: {
        Row: {
          amount: number;
          amount_net: number | null;
          amount_tax: number | null;
          booked_at: string;
          cash_account_id: string;
          category_id: string | null;
          client_id: string | null;
          counterparty_kind: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          description: string;
          direction: Database["public"]["Enums"]["cash_direction"];
          external_ref: string | null;
          flow_class: Database["public"]["Enums"]["flow_class"];
          id: string;
          is_void: boolean;
          job_id: string | null;
          kind: Database["public"]["Enums"]["cash_kind"];
          legal_entity_id: string;
          organization_id: string;
          recurring_expense_id: string | null;
          source: string;
          supplier_id: string | null;
          transfer_id: string | null;
          value_date: string;
          void_reason: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          amount_net?: number | null;
          amount_tax?: number | null;
          booked_at?: string;
          cash_account_id: string;
          category_id?: string | null;
          client_id?: string | null;
          counterparty_kind?: string | null;
          created_at?: string;
          created_by?: string;
          currency_code: string;
          description: string;
          direction: Database["public"]["Enums"]["cash_direction"];
          external_ref?: string | null;
          flow_class?: never;
          id?: string;
          is_void?: boolean;
          job_id?: string | null;
          kind?: Database["public"]["Enums"]["cash_kind"];
          legal_entity_id: string;
          organization_id: string;
          recurring_expense_id?: string | null;
          source?: string;
          supplier_id?: string | null;
          transfer_id?: string | null;
          value_date: string;
          void_reason?: string | null;
        };
        Update: {
          amount?: number;
          amount_net?: number | null;
          amount_tax?: number | null;
          booked_at?: string;
          cash_account_id?: string;
          category_id?: string | null;
          client_id?: string | null;
          counterparty_kind?: string | null;
          created_at?: string;
          created_by?: string;
          currency_code?: string;
          description?: string;
          direction?: Database["public"]["Enums"]["cash_direction"];
          external_ref?: string | null;
          flow_class?: never;
          id?: string;
          is_void?: boolean;
          job_id?: string | null;
          kind?: Database["public"]["Enums"]["cash_kind"];
          legal_entity_id?: string;
          organization_id?: string;
          recurring_expense_id?: string | null;
          source?: string;
          supplier_id?: string | null;
          transfer_id?: string | null;
          value_date?: string;
          void_reason?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "cash_movements_cash_account_id_organization_id_legal_entit_fkey";
            columns: [
              "cash_account_id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
            isOneToOne: false;
            referencedRelation: "cash_accounts";
            referencedColumns: [
              "id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
          },
          {
            foreignKeyName: "cash_movements_category_id_organization_id_fkey";
            columns: ["category_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "financial_categories";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "cash_movements_client_id_organization_id_fkey";
            columns: ["client_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "cash_movements_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "cash_movements_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cash_movements_proveedor_fkey";
            columns: ["supplier_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "suppliers";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "cash_movements_recurrente_fkey";
            columns: [
              "recurring_expense_id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
            isOneToOne: false;
            referencedRelation: "recurring_expenses";
            referencedColumns: [
              "id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
          },
          {
            foreignKeyName: "cash_movements_trabajo_fkey";
            columns: ["job_id", "organization_id", "legal_entity_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id", "organization_id", "legal_entity_id"];
          },
          {
            foreignKeyName: "cash_movements_transfer_fkey";
            columns: ["transfer_id", "organization_id", "legal_entity_id"];
            isOneToOne: false;
            referencedRelation: "transfers";
            referencedColumns: ["id", "organization_id", "legal_entity_id"];
          },
        ];
      };
      clients: {
        Row: {
          created_at: string;
          email: string | null;
          id: string;
          is_active: boolean;
          name: string;
          notes: string | null;
          organization_id: string;
          tax_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          notes?: string | null;
          organization_id: string;
          tax_id?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          notes?: string | null;
          organization_id?: string;
          tax_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "clients_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      cost_items: {
        Row: {
          created_at: string;
          currency_code: string;
          id: string;
          is_active: boolean;
          kind: Database["public"]["Enums"]["cost_item_kind"];
          legal_entity_id: string | null;
          name: string;
          notes: string | null;
          organization_id: string;
          unit: string;
          unit_cost: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          currency_code: string;
          id?: string;
          is_active?: boolean;
          kind?: Database["public"]["Enums"]["cost_item_kind"];
          legal_entity_id?: string | null;
          name: string;
          notes?: string | null;
          organization_id: string;
          unit?: string;
          unit_cost: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          currency_code?: string;
          id?: string;
          is_active?: boolean;
          kind?: Database["public"]["Enums"]["cost_item_kind"];
          legal_entity_id?: string | null;
          name?: string;
          notes?: string | null;
          organization_id?: string;
          unit?: string;
          unit_cost?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cost_items_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "cost_items_entidad_fkey";
            columns: ["legal_entity_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "legal_entities";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "cost_items_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      currencies: {
        Row: {
          code: string;
          minor_units: number;
          name: string;
          symbol: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          minor_units?: number;
          name: string;
          symbol: string;
        };
        Update: {
          code?: string;
          minor_units?: number;
          name?: string;
          symbol?: string;
        };
        Relationships: [];
      };
      email_drafts: {
        Row: {
          api_token_id: string | null;
          asunto: string;
          caduca_at: string;
          client_id: string;
          created_at: string;
          cuerpo: string;
          descartado_at: string | null;
          destinatario: string;
          enviado_como: string | null;
          id: string;
          organization_id: string;
          quote_id: string;
          share_link_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          api_token_id?: string | null;
          asunto: string;
          caduca_at?: string;
          client_id: string;
          created_at?: string;
          cuerpo: string;
          descartado_at?: string | null;
          destinatario: string;
          enviado_como?: string | null;
          id?: string;
          organization_id: string;
          quote_id: string;
          share_link_id?: string | null;
        };
        Update: {
          api_token_id?: string | null;
          asunto?: string;
          caduca_at?: string;
          client_id?: string;
          created_at?: string;
          cuerpo?: string;
          descartado_at?: string | null;
          destinatario?: string;
          enviado_como?: string | null;
          id?: string;
          organization_id?: string;
          quote_id?: string;
          share_link_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "email_drafts_api_token_id_fkey";
            columns: ["api_token_id"];
            isOneToOne: false;
            referencedRelation: "api_tokens";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "email_drafts_client_id_organization_id_fkey";
            columns: ["client_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "email_drafts_enviado_como_fkey";
            columns: ["enviado_como"];
            isOneToOne: false;
            referencedRelation: "email_sends";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "email_drafts_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "email_drafts_quote_id_organization_id_fkey";
            columns: ["quote_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "quotes";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "email_drafts_share_link_id_fkey";
            columns: ["share_link_id"];
            isOneToOne: false;
            referencedRelation: "quote_share_links";
            referencedColumns: ["id"];
          },
        ];
      };
      email_sends: {
        Row: {
          api_token_id: string | null;
          asunto: string | null;
          billing_document_id: string | null;
          client_id: string;
          created_at: string;
          cuerpo: string | null;
          destinatario: string;
          error: string | null;
          estado: Database["public"]["Enums"]["email_estado"];
          id: string;
          organization_id: string;
          plantilla: Database["public"]["Enums"]["email_template"] | null;
          quote_id: string | null;
          resend_id: string | null;
          sent_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          api_token_id?: string | null;
          asunto?: string | null;
          billing_document_id?: string | null;
          client_id: string;
          created_at?: string;
          cuerpo?: string | null;
          destinatario: string;
          error?: string | null;
          estado?: Database["public"]["Enums"]["email_estado"];
          id?: string;
          organization_id: string;
          plantilla?: Database["public"]["Enums"]["email_template"] | null;
          quote_id?: string | null;
          resend_id?: string | null;
          sent_at?: string | null;
        };
        Update: {
          api_token_id?: string | null;
          asunto?: string | null;
          billing_document_id?: string | null;
          client_id?: string;
          created_at?: string;
          cuerpo?: string | null;
          destinatario?: string;
          error?: string | null;
          estado?: Database["public"]["Enums"]["email_estado"];
          id?: string;
          organization_id?: string;
          plantilla?: Database["public"]["Enums"]["email_template"] | null;
          quote_id?: string | null;
          resend_id?: string | null;
          sent_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "email_sends_api_token_id_fkey";
            columns: ["api_token_id"];
            isOneToOne: false;
            referencedRelation: "api_tokens";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "email_sends_billing_document_id_organization_id_fkey";
            columns: ["billing_document_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "billing_documents";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "email_sends_client_id_organization_id_fkey";
            columns: ["client_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "email_sends_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "email_sends_quote_fk";
            columns: ["quote_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "quotes";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      financial_categories: {
        Row: {
          created_at: string;
          direction: Database["public"]["Enums"]["category_direction"];
          id: string;
          is_active: boolean;
          name: string;
          organization_id: string;
          parent_id: string | null;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          direction?: Database["public"]["Enums"]["category_direction"];
          id?: string;
          is_active?: boolean;
          name: string;
          organization_id: string;
          parent_id?: string | null;
          sort?: number;
        };
        Update: {
          created_at?: string;
          direction?: Database["public"]["Enums"]["category_direction"];
          id?: string;
          is_active?: boolean;
          name?: string;
          organization_id?: string;
          parent_id?: string | null;
          sort?: number;
        };
        Relationships: [
          {
            foreignKeyName: "financial_categories_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "financial_categories_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "financial_categories";
            referencedColumns: ["id"];
          },
        ];
      };
      fx_rates: {
        Row: {
          as_of: string;
          created_at: string;
          created_by: string | null;
          from_code: string;
          id: string;
          kind: Database["public"]["Enums"]["fx_rate_kind"];
          organization_id: string | null;
          rate: number;
          source: string;
          to_code: string;
        };
        ComputedFields: never;
        Insert: {
          as_of: string;
          created_at?: string;
          created_by?: string | null;
          from_code: string;
          id?: string;
          kind?: Database["public"]["Enums"]["fx_rate_kind"];
          organization_id?: string | null;
          rate: number;
          source: string;
          to_code: string;
        };
        Update: {
          as_of?: string;
          created_at?: string;
          created_by?: string | null;
          from_code?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["fx_rate_kind"];
          organization_id?: string | null;
          rate?: number;
          source?: string;
          to_code?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fx_rates_from_code_fkey";
            columns: ["from_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "fx_rates_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fx_rates_to_code_fkey";
            columns: ["to_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
        ];
      };
      job_time_entries: {
        Row: {
          created_at: string;
          created_by: string;
          id: string;
          job_id: string;
          legal_entity_id: string;
          minutes: number;
          note: string | null;
          organization_id: string;
          spent_on: string;
          who: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string;
          id?: string;
          job_id: string;
          legal_entity_id: string;
          minutes: number;
          note?: string | null;
          organization_id: string;
          spent_on: string;
          who: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          id?: string;
          job_id?: string;
          legal_entity_id?: string;
          minutes?: number;
          note?: string | null;
          organization_id?: string;
          spent_on?: string;
          who?: string;
        };
        Relationships: [
          {
            foreignKeyName: "job_time_entries_job_id_organization_id_legal_entity_id_fkey";
            columns: ["job_id", "organization_id", "legal_entity_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id", "organization_id", "legal_entity_id"];
          },
          {
            foreignKeyName: "job_time_entries_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      jobs: {
        Row: {
          client_id: string;
          created_at: string;
          currency_code: string;
          expected_cost: number;
          id: string;
          legal_entity_id: string;
          name: string;
          notes: string | null;
          organization_id: string;
          price_net: number;
          quote_id: string;
          quote_line_id: string | null;
          quote_net: number;
          quote_version_id: string;
          service_id: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          client_id: string;
          created_at?: string;
          currency_code: string;
          expected_cost?: number;
          id?: string;
          legal_entity_id: string;
          name: string;
          notes?: string | null;
          organization_id: string;
          price_net: number;
          quote_id: string;
          quote_line_id?: string | null;
          quote_net: number;
          quote_version_id: string;
          service_id?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          client_id?: string;
          created_at?: string;
          currency_code?: string;
          expected_cost?: number;
          id?: string;
          legal_entity_id?: string;
          name?: string;
          notes?: string | null;
          organization_id?: string;
          price_net?: number;
          quote_id?: string;
          quote_line_id?: string | null;
          quote_net?: number;
          quote_version_id?: string;
          service_id?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "jobs_client_id_organization_id_fkey";
            columns: ["client_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "jobs_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "jobs_legal_entity_id_organization_id_fkey";
            columns: ["legal_entity_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "legal_entities";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "jobs_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_quote_id_organization_id_fkey";
            columns: ["quote_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "quotes";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "jobs_quote_line_id_organization_id_fkey";
            columns: ["quote_line_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "quote_lines";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "jobs_quote_version_id_organization_id_fkey";
            columns: ["quote_version_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "quote_versions";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "jobs_service_id_organization_id_fkey";
            columns: ["service_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      legal_entities: {
        Row: {
          address: string | null;
          archived_reason: string | null;
          country: string;
          created_at: string;
          default_currency_code: string;
          email: string | null;
          id: string;
          is_active: boolean;
          legal_name: string;
          organization_id: string;
          phone: string | null;
          quote_terms: string | null;
          tax_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          archived_reason?: string | null;
          country: string;
          created_at?: string;
          default_currency_code: string;
          email?: string | null;
          id?: string;
          is_active?: boolean;
          legal_name: string;
          organization_id: string;
          phone?: string | null;
          quote_terms?: string | null;
          tax_id?: string | null;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          archived_reason?: string | null;
          country?: string;
          created_at?: string;
          default_currency_code?: string;
          email?: string | null;
          id?: string;
          is_active?: boolean;
          legal_name?: string;
          organization_id?: string;
          phone?: string | null;
          quote_terms?: string | null;
          tax_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "legal_entities_default_currency_code_fkey";
            columns: ["default_currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "legal_entities_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      mcp_settings: {
        Row: {
          correo_habilitado: boolean;
          correos_por_dia: number;
          escritura_habilitada: boolean;
          organization_id: string;
          remitente: string | null;
          remitente_nombre: string | null;
          updated_at: string;
          updated_by: string;
          url_publica: string | null;
        };
        ComputedFields: never;
        Insert: {
          correo_habilitado?: boolean;
          correos_por_dia?: number;
          escritura_habilitada?: boolean;
          organization_id: string;
          remitente?: string | null;
          remitente_nombre?: string | null;
          updated_at?: string;
          updated_by?: string;
          url_publica?: string | null;
        };
        Update: {
          correo_habilitado?: boolean;
          correos_por_dia?: number;
          escritura_habilitada?: boolean;
          organization_id?: string;
          remitente?: string | null;
          remitente_nombre?: string | null;
          updated_at?: string;
          updated_by?: string;
          url_publica?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "mcp_settings_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: true;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      memberships: {
        Row: {
          created_at: string;
          invited_by: string | null;
          organization_id: string;
          role: Database["public"]["Enums"]["membership_role"];
          status: Database["public"]["Enums"]["membership_status"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          invited_by?: string | null;
          organization_id: string;
          role?: Database["public"]["Enums"]["membership_role"];
          status?: Database["public"]["Enums"]["membership_status"];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          invited_by?: string | null;
          organization_id?: string;
          role?: Database["public"]["Enums"]["membership_role"];
          status?: Database["public"]["Enums"]["membership_status"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "memberships_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      org_media: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          is_active: boolean;
          label: string | null;
          organization_id: string;
          path: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_active?: boolean;
          label?: string | null;
          organization_id: string;
          path: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_active?: boolean;
          label?: string | null;
          organization_id?: string;
          path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "org_media_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      organization_currencies: {
        Row: {
          currency_code: string;
          enabled_at: string;
          is_enabled: boolean;
          organization_id: string;
        };
        ComputedFields: never;
        Insert: {
          currency_code: string;
          enabled_at?: string;
          is_enabled?: boolean;
          organization_id: string;
        };
        Update: {
          currency_code?: string;
          enabled_at?: string;
          is_enabled?: boolean;
          organization_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organization_currencies_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "organization_currencies_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      organizations: {
        Row: {
          country: string;
          created_at: string;
          created_by: string | null;
          display_currency_code: string;
          id: string;
          name: string;
          requires_plan_reconciliation: boolean;
          slug: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          country?: string;
          created_at?: string;
          created_by?: string | null;
          display_currency_code?: string;
          id?: string;
          name: string;
          requires_plan_reconciliation?: boolean;
          slug: string;
          updated_at?: string;
        };
        Update: {
          country?: string;
          created_at?: string;
          created_by?: string | null;
          display_currency_code?: string;
          id?: string;
          name?: string;
          requires_plan_reconciliation?: boolean;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      payment_allocations: {
        Row: {
          amount: number;
          billing_document_id: string | null;
          cash_movement_id: string;
          created_at: string;
          created_by: string;
          currency_code: string;
          id: string;
          legal_entity_id: string;
          organization_id: string;
          payment_schedule_item_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          billing_document_id?: string | null;
          cash_movement_id: string;
          created_at?: string;
          created_by?: string;
          currency_code: string;
          id?: string;
          legal_entity_id: string;
          organization_id: string;
          payment_schedule_item_id?: string | null;
        };
        Update: {
          amount?: number;
          billing_document_id?: string | null;
          cash_movement_id?: string;
          created_at?: string;
          created_by?: string;
          currency_code?: string;
          id?: string;
          legal_entity_id?: string;
          organization_id?: string;
          payment_schedule_item_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "payment_allocations_billing_document_id_organization_id_le_fkey";
            columns: [
              "billing_document_id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
            isOneToOne: false;
            referencedRelation: "billing_documents";
            referencedColumns: [
              "id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
          },
          {
            foreignKeyName: "payment_allocations_cash_movement_id_organization_id_legal_fkey";
            columns: [
              "cash_movement_id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
            isOneToOne: false;
            referencedRelation: "cash_movements";
            referencedColumns: [
              "id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
          },
          {
            foreignKeyName: "payment_allocations_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "payment_allocations_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_allocations_payment_schedule_item_id_organization__fkey";
            columns: [
              "payment_schedule_item_id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
            isOneToOne: false;
            referencedRelation: "payment_schedule_items";
            referencedColumns: [
              "id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
          },
        ];
      };
      payment_schedule_items: {
        Row: {
          amount: number;
          billing_document_id: string | null;
          created_at: string;
          currency_code: string;
          direction: string;
          due_date: string;
          expected_cash_account_id: string | null;
          id: string;
          label: string;
          legal_entity_id: string;
          organization_id: string;
          quote_id: string | null;
          quote_version_id: string | null;
          sort: number;
          status: Database["public"]["Enums"]["schedule_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          billing_document_id?: string | null;
          created_at?: string;
          currency_code: string;
          direction?: string;
          due_date: string;
          expected_cash_account_id?: string | null;
          id?: string;
          label: string;
          legal_entity_id: string;
          organization_id: string;
          quote_id?: string | null;
          quote_version_id?: string | null;
          sort?: number;
          status?: Database["public"]["Enums"]["schedule_status"];
          updated_at?: string;
        };
        Update: {
          amount?: number;
          billing_document_id?: string | null;
          created_at?: string;
          currency_code?: string;
          direction?: string;
          due_date?: string;
          expected_cash_account_id?: string | null;
          id?: string;
          label?: string;
          legal_entity_id?: string;
          organization_id?: string;
          quote_id?: string | null;
          quote_version_id?: string | null;
          sort?: number;
          status?: Database["public"]["Enums"]["schedule_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payment_schedule_items_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "payment_schedule_items_documento_fkey";
            columns: [
              "billing_document_id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
            isOneToOne: false;
            referencedRelation: "billing_documents";
            referencedColumns: [
              "id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
          },
          {
            foreignKeyName: "payment_schedule_items_expected_cash_account_id_organizati_fkey";
            columns: [
              "expected_cash_account_id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
            isOneToOne: false;
            referencedRelation: "cash_accounts";
            referencedColumns: [
              "id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
          },
          {
            foreignKeyName: "payment_schedule_items_legal_entity_id_organization_id_fkey";
            columns: ["legal_entity_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "legal_entities";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "payment_schedule_items_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_schedule_items_quote_id_organization_id_legal_enti_fkey";
            columns: [
              "quote_id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
            isOneToOne: false;
            referencedRelation: "quotes";
            referencedColumns: [
              "id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
          },
          {
            foreignKeyName: "payment_schedule_items_quote_version_id_organization_id_fkey";
            columns: ["quote_version_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "quote_versions";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      plan_entitlements: {
        Row: {
          key: string;
          plan_code: string;
          value_bool: boolean | null;
          value_int: number | null;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          plan_code: string;
          value_bool?: boolean | null;
          value_int?: number | null;
        };
        Update: {
          key?: string;
          plan_code?: string;
          value_bool?: boolean | null;
          value_int?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "plan_entitlements_plan_code_fkey";
            columns: ["plan_code"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["code"];
          },
        ];
      };
      plans: {
        Row: {
          code: string;
          is_public: boolean;
          name: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          is_public?: boolean;
          name: string;
          sort?: number;
        };
        Update: {
          code?: string;
          is_public?: boolean;
          name?: string;
          sort?: number;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string | null;
          full_name: string | null;
          id: string;
          locale: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id: string;
          locale?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id?: string;
          locale?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      quote_events: {
        Row: {
          action: string;
          actor_id: string | null;
          at: string;
          from_status: Database["public"]["Enums"]["quote_status"] | null;
          id: number;
          note: string | null;
          organization_id: string;
          quote_id: string;
          to_status: Database["public"]["Enums"]["quote_status"] | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          at?: string;
          from_status?: Database["public"]["Enums"]["quote_status"] | null;
          id?: number;
          note?: string | null;
          organization_id: string;
          quote_id: string;
          to_status?: Database["public"]["Enums"]["quote_status"] | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          at?: string;
          from_status?: Database["public"]["Enums"]["quote_status"] | null;
          id?: number;
          note?: string | null;
          organization_id?: string;
          quote_id?: string;
          to_status?: Database["public"]["Enums"]["quote_status"] | null;
        };
        Relationships: [
          {
            foreignKeyName: "quote_events_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quote_events_quote_id_fkey";
            columns: ["quote_id"];
            isOneToOne: false;
            referencedRelation: "quotes";
            referencedColumns: ["id"];
          },
        ];
      };
      quote_line_costs: {
        Row: {
          cost_item_id: string | null;
          created_at: string;
          fx_as_of: string | null;
          fx_rate: number | null;
          id: string;
          is_active: boolean;
          label: string | null;
          organization_id: string;
          quantity: number;
          quote_line_id: string;
          sort: number;
          source_currency: string | null;
          source_unit_cost: number | null;
          unit: string;
          unit_cost: number;
        };
        ComputedFields: never;
        Insert: {
          cost_item_id?: string | null;
          created_at?: string;
          fx_as_of?: string | null;
          fx_rate?: number | null;
          id?: string;
          is_active?: boolean;
          label?: string | null;
          organization_id: string;
          quantity: number;
          quote_line_id: string;
          sort?: number;
          source_currency?: string | null;
          source_unit_cost?: number | null;
          unit?: string;
          unit_cost: number;
        };
        Update: {
          cost_item_id?: string | null;
          created_at?: string;
          fx_as_of?: string | null;
          fx_rate?: number | null;
          id?: string;
          is_active?: boolean;
          label?: string | null;
          organization_id?: string;
          quantity?: number;
          quote_line_id?: string;
          sort?: number;
          source_currency?: string | null;
          source_unit_cost?: number | null;
          unit?: string;
          unit_cost?: number;
        };
        Relationships: [
          {
            foreignKeyName: "quote_line_costs_cost_item_id_organization_id_fkey";
            columns: ["cost_item_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "cost_items";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "quote_line_costs_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quote_line_costs_quote_line_id_organization_id_fkey";
            columns: ["quote_line_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "quote_lines";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "quote_line_costs_source_currency_fkey";
            columns: ["source_currency"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
        ];
      };
      quote_line_terms: {
        Row: {
          content: string;
          created_at: string;
          id: string;
          is_active: boolean;
          kind: Database["public"]["Enums"]["term_kind"];
          organization_id: string;
          quote_line_id: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          kind: Database["public"]["Enums"]["term_kind"];
          organization_id: string;
          quote_line_id: string;
          sort?: number;
        };
        Update: {
          content?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          kind?: Database["public"]["Enums"]["term_kind"];
          organization_id?: string;
          quote_line_id?: string;
          sort?: number;
        };
        Relationships: [
          {
            foreignKeyName: "quote_line_terms_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quote_line_terms_quote_line_id_organization_id_fkey";
            columns: ["quote_line_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "quote_lines";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      quote_lines: {
        Row: {
          created_at: string;
          description: string;
          fee_pct: number | null;
          id: string;
          is_active: boolean;
          organization_id: string;
          public_detail: string | null;
          public_summary: string | null;
          quantity: number;
          quote_id: string;
          service_id: string | null;
          sort: number;
          unit_price: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description: string;
          fee_pct?: number | null;
          id?: string;
          is_active?: boolean;
          organization_id: string;
          public_detail?: string | null;
          public_summary?: string | null;
          quantity: number;
          quote_id: string;
          service_id?: string | null;
          sort?: number;
          unit_price: number;
        };
        Update: {
          created_at?: string;
          description?: string;
          fee_pct?: number | null;
          id?: string;
          is_active?: boolean;
          organization_id?: string;
          public_detail?: string | null;
          public_summary?: string | null;
          quantity?: number;
          quote_id?: string;
          service_id?: string | null;
          sort?: number;
          unit_price?: number;
        };
        Relationships: [
          {
            foreignKeyName: "quote_lines_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quote_lines_quote_id_organization_id_fkey";
            columns: ["quote_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "quotes";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "quote_lines_service_id_organization_id_fkey";
            columns: ["service_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      quote_share_links: {
        Row: {
          api_token_id: string | null;
          created_at: string;
          expires_at: string;
          id: string;
          organization_id: string;
          quote_id: string;
          quote_version_id: string;
          revoked_at: string | null;
          token_sha256: string;
          vista_por_ultima_vez: string | null;
          vistas: number;
        };
        ComputedFields: never;
        Insert: {
          api_token_id?: string | null;
          created_at?: string;
          expires_at: string;
          id?: string;
          organization_id: string;
          quote_id: string;
          quote_version_id: string;
          revoked_at?: string | null;
          token_sha256: string;
          vista_por_ultima_vez?: string | null;
          vistas?: number;
        };
        Update: {
          api_token_id?: string | null;
          created_at?: string;
          expires_at?: string;
          id?: string;
          organization_id?: string;
          quote_id?: string;
          quote_version_id?: string;
          revoked_at?: string | null;
          token_sha256?: string;
          vista_por_ultima_vez?: string | null;
          vistas?: number;
        };
        Relationships: [
          {
            foreignKeyName: "quote_share_links_api_token_id_fkey";
            columns: ["api_token_id"];
            isOneToOne: false;
            referencedRelation: "api_tokens";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quote_share_links_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quote_share_links_quote_id_organization_id_fkey";
            columns: ["quote_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "quotes";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "quote_share_links_quote_version_id_organization_id_fkey";
            columns: ["quote_version_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "quote_versions";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      quote_version_costs: {
        Row: {
          cost: number;
          margin_pct: number | null;
          markup_pct: number | null;
          organization_id: string;
          profit: number;
          quote_version_id: string;
        };
        ComputedFields: never;
        Insert: {
          cost: number;
          margin_pct?: number | null;
          markup_pct?: number | null;
          organization_id: string;
          profit: number;
          quote_version_id: string;
        };
        Update: {
          cost?: number;
          margin_pct?: number | null;
          markup_pct?: number | null;
          organization_id?: string;
          profit?: number;
          quote_version_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "quote_version_costs_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quote_version_costs_quote_version_id_fkey";
            columns: ["quote_version_id"];
            isOneToOne: true;
            referencedRelation: "quote_versions";
            referencedColumns: ["id"];
          },
        ];
      };
      quote_versions: {
        Row: {
          id: string;
          issued_at: string;
          issued_by: string | null;
          organization_id: string;
          quote_id: string;
          snapshot: NonNullable<Json>;
          snapshot_sha256: string;
          totals: NonNullable<Json>;
          version_no: number;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          issued_at?: string;
          issued_by?: string | null;
          organization_id: string;
          quote_id: string;
          snapshot: NonNullable<Json>;
          snapshot_sha256: string;
          totals: NonNullable<Json>;
          version_no: number;
        };
        Update: {
          id?: string;
          issued_at?: string;
          issued_by?: string | null;
          organization_id?: string;
          quote_id?: string;
          snapshot?: NonNullable<Json>;
          snapshot_sha256?: string;
          totals?: NonNullable<Json>;
          version_no?: number;
        };
        Relationships: [
          {
            foreignKeyName: "quote_versions_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quote_versions_quote_id_organization_id_fkey";
            columns: ["quote_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "quotes";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      quotes: {
        Row: {
          brand_id: string | null;
          client_id: string;
          created_at: string;
          currency_code: string;
          design: NonNullable<Json>;
          id: string;
          legal_entity_id: string;
          notes: string | null;
          number: string;
          organization_id: string;
          status: Database["public"]["Enums"]["quote_status"];
          tax_included: boolean;
          tax_label: string | null;
          tax_rate_pct: number;
          updated_at: string;
          valid_until: string | null;
        };
        ComputedFields: never;
        Insert: {
          brand_id?: string | null;
          client_id: string;
          created_at?: string;
          currency_code: string;
          design?: NonNullable<Json>;
          id?: string;
          legal_entity_id: string;
          notes?: string | null;
          number: string;
          organization_id: string;
          status?: Database["public"]["Enums"]["quote_status"];
          tax_included?: boolean;
          tax_label?: string | null;
          tax_rate_pct?: number;
          updated_at?: string;
          valid_until?: string | null;
        };
        Update: {
          brand_id?: string | null;
          client_id?: string;
          created_at?: string;
          currency_code?: string;
          design?: NonNullable<Json>;
          id?: string;
          legal_entity_id?: string;
          notes?: string | null;
          number?: string;
          organization_id?: string;
          status?: Database["public"]["Enums"]["quote_status"];
          tax_included?: boolean;
          tax_label?: string | null;
          tax_rate_pct?: number;
          updated_at?: string;
          valid_until?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "quotes_brand_id_organization_id_fkey";
            columns: ["brand_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "brands";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "quotes_client_id_organization_id_fkey";
            columns: ["client_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "quotes_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "quotes_legal_entity_id_organization_id_fkey";
            columns: ["legal_entity_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "legal_entities";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "quotes_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      recurring_expenses: {
        Row: {
          amount: number;
          cadence: Database["public"]["Enums"]["recurrence"];
          cash_account_id: string | null;
          category_id: string | null;
          cost_item_id: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          day_of_month: number | null;
          ends_on: string | null;
          id: string;
          is_active: boolean;
          label: string;
          legal_entity_id: string;
          notes: string | null;
          organization_id: string;
          starts_on: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          cadence?: Database["public"]["Enums"]["recurrence"];
          cash_account_id?: string | null;
          category_id?: string | null;
          cost_item_id?: string | null;
          created_at?: string;
          created_by?: string;
          currency_code: string;
          day_of_month?: number | null;
          ends_on?: string | null;
          id?: string;
          is_active?: boolean;
          label: string;
          legal_entity_id: string;
          notes?: string | null;
          organization_id: string;
          starts_on: string;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          cadence?: Database["public"]["Enums"]["recurrence"];
          cash_account_id?: string | null;
          category_id?: string | null;
          cost_item_id?: string | null;
          created_at?: string;
          created_by?: string;
          currency_code?: string;
          day_of_month?: number | null;
          ends_on?: string | null;
          id?: string;
          is_active?: boolean;
          label?: string;
          legal_entity_id?: string;
          notes?: string | null;
          organization_id?: string;
          starts_on?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recurring_expenses_cash_account_id_organization_id_legal_e_fkey";
            columns: [
              "cash_account_id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
            isOneToOne: false;
            referencedRelation: "cash_accounts";
            referencedColumns: [
              "id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
          },
          {
            foreignKeyName: "recurring_expenses_category_id_organization_id_fkey";
            columns: ["category_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "financial_categories";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "recurring_expenses_cost_item_id_organization_id_fkey";
            columns: ["cost_item_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "cost_items";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "recurring_expenses_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "recurring_expenses_legal_entity_id_organization_id_fkey";
            columns: ["legal_entity_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "legal_entities";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "recurring_expenses_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      revenue_targets: {
        Row: {
          amount: number;
          anio: number;
          created_at: string;
          created_by: string;
          currency_code: string;
          id: string;
          legal_entity_id: string;
          mes: number;
          organization_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          anio: number;
          created_at?: string;
          created_by?: string;
          currency_code: string;
          id?: string;
          legal_entity_id: string;
          mes: number;
          organization_id: string;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          anio?: number;
          created_at?: string;
          created_by?: string;
          currency_code?: string;
          id?: string;
          legal_entity_id?: string;
          mes?: number;
          organization_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "revenue_targets_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "revenue_targets_legal_entity_id_organization_id_fkey";
            columns: ["legal_entity_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "legal_entities";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "revenue_targets_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      service_categories: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          organization_id: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          organization_id: string;
          sort?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          organization_id?: string;
          sort?: number;
        };
        Relationships: [
          {
            foreignKeyName: "service_categories_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      service_cost_lines: {
        Row: {
          cost_item_id: string | null;
          created_at: string;
          currency_code: string;
          id: string;
          label: string | null;
          organization_id: string;
          quantity: number;
          service_id: string;
          sort: number;
          source_currency: string | null;
          source_unit_cost: number | null;
          unit: string;
          unit_cost: number;
        };
        ComputedFields: never;
        Insert: {
          cost_item_id?: string | null;
          created_at?: string;
          currency_code: string;
          id?: string;
          label?: string | null;
          organization_id: string;
          quantity: number;
          service_id: string;
          sort?: number;
          source_currency?: string | null;
          source_unit_cost?: number | null;
          unit?: string;
          unit_cost: number;
        };
        Update: {
          cost_item_id?: string | null;
          created_at?: string;
          currency_code?: string;
          id?: string;
          label?: string | null;
          organization_id?: string;
          quantity?: number;
          service_id?: string;
          sort?: number;
          source_currency?: string | null;
          source_unit_cost?: number | null;
          unit?: string;
          unit_cost?: number;
        };
        Relationships: [
          {
            foreignKeyName: "service_cost_lines_cost_item_id_organization_id_fkey";
            columns: ["cost_item_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "cost_items";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "service_cost_lines_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "service_cost_lines_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_cost_lines_service_id_organization_id_fkey";
            columns: ["service_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "service_cost_lines_source_currency_fkey";
            columns: ["source_currency"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
        ];
      };
      service_terms: {
        Row: {
          content: string;
          created_at: string;
          id: string;
          is_active: boolean;
          kind: Database["public"]["Enums"]["term_kind"];
          organization_id: string;
          service_id: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          kind: Database["public"]["Enums"]["term_kind"];
          organization_id: string;
          service_id: string;
          sort?: number;
        };
        Update: {
          content?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          kind?: Database["public"]["Enums"]["term_kind"];
          organization_id?: string;
          service_id?: string;
          sort?: number;
        };
        Relationships: [
          {
            foreignKeyName: "service_terms_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_terms_service_id_organization_id_fkey";
            columns: ["service_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id", "organization_id"];
          },
        ];
      };
      services: {
        Row: {
          category_id: string | null;
          code: string;
          cover_path: string | null;
          created_at: string;
          default_fee_pct: number;
          description: string | null;
          id: string;
          is_active: boolean;
          kind: Database["public"]["Enums"]["service_kind"];
          legal_entity_id: string;
          name: string;
          organization_id: string;
          periodicity: string | null;
          suggested_currency_code: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category_id?: string | null;
          code: string;
          cover_path?: string | null;
          created_at?: string;
          default_fee_pct?: number;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          kind?: Database["public"]["Enums"]["service_kind"];
          legal_entity_id: string;
          name: string;
          organization_id: string;
          periodicity?: string | null;
          suggested_currency_code?: string | null;
          updated_at?: string;
        };
        Update: {
          category_id?: string | null;
          code?: string;
          cover_path?: string | null;
          created_at?: string;
          default_fee_pct?: number;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          kind?: Database["public"]["Enums"]["service_kind"];
          legal_entity_id?: string;
          name?: string;
          organization_id?: string;
          periodicity?: string | null;
          suggested_currency_code?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "services_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "service_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "services_entidad_fkey";
            columns: ["legal_entity_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "legal_entities";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "services_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "services_suggested_currency_code_fkey";
            columns: ["suggested_currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
        ];
      };
      subscriptions: {
        Row: {
          cancel_at: string | null;
          created_at: string;
          current_period_end: string | null;
          organization_id: string;
          plan_code: string;
          status: string;
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          cancel_at?: string | null;
          created_at?: string;
          current_period_end?: string | null;
          organization_id: string;
          plan_code: string;
          status?: string;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          updated_at?: string;
        };
        Update: {
          cancel_at?: string | null;
          created_at?: string;
          current_period_end?: string | null;
          organization_id?: string;
          plan_code?: string;
          status?: string;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subscriptions_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: true;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subscriptions_plan_code_fkey";
            columns: ["plan_code"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["code"];
          },
        ];
      };
      suppliers: {
        Row: {
          created_at: string;
          email: string | null;
          id: string;
          is_active: boolean;
          name: string;
          notes: string | null;
          organization_id: string;
          tax_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          notes?: string | null;
          organization_id: string;
          tax_id?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          notes?: string | null;
          organization_id?: string;
          tax_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "suppliers_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      tax_rates: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          is_default: boolean;
          legal_entity_id: string;
          name: string;
          organization_id: string;
          rate: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          is_default?: boolean;
          legal_entity_id: string;
          name: string;
          organization_id: string;
          rate: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          is_default?: boolean;
          legal_entity_id?: string;
          name?: string;
          organization_id?: string;
          rate?: number;
        };
        Relationships: [
          {
            foreignKeyName: "tax_rates_legal_entity_id_fkey";
            columns: ["legal_entity_id"];
            isOneToOne: false;
            referencedRelation: "legal_entities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tax_rates_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      transfers: {
        Row: {
          amount_from: number;
          amount_to: number;
          created_at: string;
          created_by: string;
          currency_from: string;
          currency_to: string;
          description: string;
          external_ref: string | null;
          fee_account_id: string | null;
          fee_amount: number | null;
          from_account_id: string;
          fx_rate: number | null;
          id: string;
          legal_entity_id: string;
          organization_id: string;
          to_account_id: string;
          value_date: string;
        };
        ComputedFields: never;
        Insert: {
          amount_from: number;
          amount_to: number;
          created_at?: string;
          created_by?: string;
          currency_from: string;
          currency_to: string;
          description: string;
          external_ref?: string | null;
          fee_account_id?: string | null;
          fee_amount?: number | null;
          from_account_id: string;
          fx_rate?: never;
          id?: string;
          legal_entity_id: string;
          organization_id: string;
          to_account_id: string;
          value_date: string;
        };
        Update: {
          amount_from?: number;
          amount_to?: number;
          created_at?: string;
          created_by?: string;
          currency_from?: string;
          currency_to?: string;
          description?: string;
          external_ref?: string | null;
          fee_account_id?: string | null;
          fee_amount?: number | null;
          from_account_id?: string;
          fx_rate?: never;
          id?: string;
          legal_entity_id?: string;
          organization_id?: string;
          to_account_id?: string;
          value_date?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transfers_currency_from_fkey";
            columns: ["currency_from"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "transfers_currency_to_fkey";
            columns: ["currency_to"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "transfers_from_account_id_organization_id_legal_entity_id__fkey";
            columns: [
              "from_account_id",
              "organization_id",
              "legal_entity_id",
              "currency_from",
            ];
            isOneToOne: false;
            referencedRelation: "cash_accounts";
            referencedColumns: [
              "id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
          },
          {
            foreignKeyName: "transfers_legal_entity_id_organization_id_fkey";
            columns: ["legal_entity_id", "organization_id"];
            isOneToOne: false;
            referencedRelation: "legal_entities";
            referencedColumns: ["id", "organization_id"];
          },
          {
            foreignKeyName: "transfers_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transfers_to_account_id_organization_id_legal_entity_id_cu_fkey";
            columns: [
              "to_account_id",
              "organization_id",
              "legal_entity_id",
              "currency_to",
            ];
            isOneToOne: false;
            referencedRelation: "cash_accounts";
            referencedColumns: [
              "id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
          },
        ];
      };
    };
    Views: {
      account_balances: {
        Row: {
          balance: number | null;
          cash_account_id: string | null;
          currency_code: string | null;
          legal_entity_id: string | null;
          movimientos: number | null;
          organization_id: string | null;
          ultimo_movimiento: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "cash_movements_cash_account_id_organization_id_legal_entit_fkey";
            columns: [
              "cash_account_id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
            isOneToOne: false;
            referencedRelation: "cash_accounts";
            referencedColumns: [
              "id",
              "organization_id",
              "legal_entity_id",
              "currency_code",
            ];
          },
          {
            foreignKeyName: "cash_movements_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "cash_movements_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      bank_line_status: {
        Row: {
          cash_account_id: string | null;
          conciliado: number | null;
          cuadra: boolean | null;
          emparejados: number | null;
          line_id: string | null;
          organization_id: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "bank_statement_lines_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      economic_facts: {
        Row: {
          amount_net: number | null;
          amount_tax: number | null;
          amount_total: number | null;
          category_id: string | null;
          client_id: string | null;
          concepto: string | null;
          currency_code: string | null;
          direction: Database["public"]["Enums"]["cash_direction"] | null;
          fecha: string | null;
          flow_class: Database["public"]["Enums"]["flow_class"] | null;
          job_id: string | null;
          kind: Database["public"]["Enums"]["cash_kind"] | null;
          legal_entity_id: string | null;
          organization_id: string | null;
          origen: string | null;
          source_id: string | null;
          supplier_id: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      job_margins: {
        Row: {
          costo_neto: number | null;
          costos: number | null;
          currency_code: string | null;
          documentos: number | null;
          ingreso_neto: number | null;
          job_id: string | null;
          legal_entity_id: string | null;
          organization_id: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      job_time: {
        Row: {
          apuntes: number | null;
          desde: string | null;
          hasta: string | null;
          job_id: string | null;
          minutos: number | null;
          organization_id: string | null;
          personas: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "job_time_entries_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      actualizar_trabajo: {
        Args: {
          p_job: string;
          p_name?: string;
          p_notes?: string;
          p_status?: string;
        };
        Returns: {
          client_id: string;
          created_at: string;
          currency_code: string;
          expected_cost: number;
          id: string;
          legal_entity_id: string;
          name: string;
          notes: string | null;
          organization_id: string;
          price_net: number;
          quote_id: string;
          quote_line_id: string | null;
          quote_net: number;
          quote_version_id: string;
          service_id: string | null;
          status: string;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "jobs";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      add_quote_line_from_service: {
        Args: { p_quantity?: number; p_quote: string; p_service: string };
        Returns: string;
      };
      anotar_horas: {
        Args: {
          p_job: string;
          p_minutes: number;
          p_note?: string;
          p_on?: string;
          p_who: string;
        };
        Returns: {
          created_at: string;
          created_by: string;
          id: string;
          job_id: string;
          legal_entity_id: string;
          minutes: number;
          note: string | null;
          organization_id: string;
          spent_on: string;
          who: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "job_time_entries";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      anular_documento: {
        Args: { p_document: string; p_motivo: string };
        Returns: {
          amount_net: number;
          amount_tax: number;
          amount_total: number;
          category_id: string | null;
          client_id: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          description: string | null;
          direction: string;
          doc_type: Database["public"]["Enums"]["document_type"];
          due_date: string | null;
          id: string;
          is_opening: boolean;
          issue_date: string;
          job_id: string | null;
          legal_entity_id: string;
          organization_id: string;
          quote_version_id: string | null;
          series_number: string | null;
          status: Database["public"]["Enums"]["document_status"];
          supplier_id: string | null;
          tax_rate: number | null;
          updated_at: string;
          void_reason: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "billing_documents";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      anular_movimiento: {
        Args: { p_motivo: string; p_movement: string };
        Returns: {
          amount: number;
          amount_net: number | null;
          amount_tax: number | null;
          booked_at: string;
          cash_account_id: string;
          category_id: string | null;
          client_id: string | null;
          counterparty_kind: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          description: string;
          direction: Database["public"]["Enums"]["cash_direction"];
          external_ref: string | null;
          flow_class: Database["public"]["Enums"]["flow_class"];
          id: string;
          is_void: boolean;
          job_id: string | null;
          kind: Database["public"]["Enums"]["cash_kind"];
          legal_entity_id: string;
          organization_id: string;
          recurring_expense_id: string | null;
          source: string;
          supplier_id: string | null;
          transfer_id: string | null;
          value_date: string;
          void_reason: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "cash_movements";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      archivar_gasto_recurrente: {
        Args: { p_id: string; p_motivo?: string };
        Returns: {
          amount: number;
          cadence: Database["public"]["Enums"]["recurrence"];
          cash_account_id: string | null;
          category_id: string | null;
          cost_item_id: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          day_of_month: number | null;
          ends_on: string | null;
          id: string;
          is_active: boolean;
          label: string;
          legal_entity_id: string;
          notes: string | null;
          organization_id: string;
          starts_on: string;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "recurring_expenses";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      atribuir_compra: {
        Args: { p_document: string; p_job?: string };
        Returns: {
          amount_net: number;
          amount_tax: number;
          amount_total: number;
          category_id: string | null;
          client_id: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          description: string | null;
          direction: string;
          doc_type: Database["public"]["Enums"]["document_type"];
          due_date: string | null;
          id: string;
          is_opening: boolean;
          issue_date: string;
          job_id: string | null;
          legal_entity_id: string;
          organization_id: string;
          quote_version_id: string | null;
          series_number: string | null;
          status: Database["public"]["Enums"]["document_status"];
          supplier_id: string | null;
          tax_rate: number | null;
          updated_at: string;
          void_reason: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "billing_documents";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      atribuir_gasto: {
        Args: { p_job?: string; p_movement: string };
        Returns: {
          amount: number;
          amount_net: number | null;
          amount_tax: number | null;
          booked_at: string;
          cash_account_id: string;
          category_id: string | null;
          client_id: string | null;
          counterparty_kind: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          description: string;
          direction: Database["public"]["Enums"]["cash_direction"];
          external_ref: string | null;
          flow_class: Database["public"]["Enums"]["flow_class"];
          id: string;
          is_void: boolean;
          job_id: string | null;
          kind: Database["public"]["Enums"]["cash_kind"];
          legal_entity_id: string;
          organization_id: string;
          recurring_expense_id: string | null;
          source: string;
          supplier_id: string | null;
          transfer_id: string | null;
          value_date: string;
          void_reason: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "cash_movements";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      cambiar_estado_cotizacion: {
        Args: {
          p_note?: string;
          p_quote: string;
          p_to: Database["public"]["Enums"]["quote_status"];
        };
        Returns: Database["public"]["Enums"]["quote_status"];
      };
      cerrar_conciliacion: {
        Args: { p_account: string; p_hasta?: string };
        Returns: {
          cash_account_id: string;
          closed_at: string;
          closed_by: string;
          currency_code: string;
          hasta: string;
          legal_entity_id: string;
          organization_id: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "bank_reconciliations";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      crear_api_token: {
        Args: {
          p_dias?: number;
          p_nombre: string;
          p_org: string;
          p_scopes: Database["public"]["Enums"]["api_scope"][];
        };
        Returns: {
          caduca: string;
          id: string;
          prefijo: string;
          token: string;
        }[];
      };
      crear_movimiento_desde_linea: {
        Args: {
          p_category?: string;
          p_description?: string;
          p_kind?: Database["public"]["Enums"]["cash_kind"];
          p_line: string;
        };
        Returns: {
          amount: number;
          amount_net: number | null;
          amount_tax: number | null;
          booked_at: string;
          cash_account_id: string;
          category_id: string | null;
          client_id: string | null;
          counterparty_kind: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          description: string;
          direction: Database["public"]["Enums"]["cash_direction"];
          external_ref: string | null;
          flow_class: Database["public"]["Enums"]["flow_class"];
          id: string;
          is_void: boolean;
          job_id: string | null;
          kind: Database["public"]["Enums"]["cash_kind"];
          legal_entity_id: string;
          organization_id: string;
          recurring_expense_id: string | null;
          source: string;
          supplier_id: string | null;
          transfer_id: string | null;
          value_date: string;
          void_reason: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "cash_movements";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      create_organization: {
        Args: { p_currency?: string; p_name: string };
        Returns: string;
      };
      desemparejar_linea: { Args: { p_match: string }; Returns: undefined };
      emitir_cotizacion: {
        Args: { p_note?: string; p_quote: string };
        Returns: {
          snapshot_sha256: string;
          version_no: number;
        }[];
      };
      emitir_documento: {
        Args: {
          p_doc_type?: Database["public"]["Enums"]["document_type"];
          p_due_date?: string;
          p_issue_date?: string;
          p_item: string;
          p_series?: string;
        };
        Returns: {
          amount_net: number;
          amount_tax: number;
          amount_total: number;
          category_id: string | null;
          client_id: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          description: string | null;
          direction: string;
          doc_type: Database["public"]["Enums"]["document_type"];
          due_date: string | null;
          id: string;
          is_opening: boolean;
          issue_date: string;
          job_id: string | null;
          legal_entity_id: string;
          organization_id: string;
          quote_version_id: string | null;
          series_number: string | null;
          status: Database["public"]["Enums"]["document_status"];
          supplier_id: string | null;
          tax_rate: number | null;
          updated_at: string;
          void_reason: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "billing_documents";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      emparejar_linea: {
        Args: { p_line: string; p_movement: string };
        Returns: {
          cash_account_id: string;
          cash_movement_id: string;
          currency_code: string;
          id: string;
          matched_at: string;
          matched_by: string;
          organization_id: string;
          statement_line_id: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "bank_line_matches";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      guardar_ajustes_mcp: {
        Args: {
          p_correo?: boolean;
          p_correos_por_dia?: number;
          p_escritura?: boolean;
          p_org: string;
          p_remitente?: string;
          p_remitente_nombre?: string;
          p_url_publica?: string;
        };
        Returns: {
          correo_habilitado: boolean;
          correos_por_dia: number;
          escritura_habilitada: boolean;
          organization_id: string;
          remitente: string | null;
          remitente_nombre: string | null;
          updated_at: string;
          updated_by: string;
          url_publica: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "mcp_settings";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      guardar_cronograma: {
        Args: { p_items: Json; p_quote: string };
        Returns: {
          amount: number;
          billing_document_id: string | null;
          created_at: string;
          currency_code: string;
          direction: string;
          due_date: string;
          expected_cash_account_id: string | null;
          id: string;
          label: string;
          legal_entity_id: string;
          organization_id: string;
          quote_id: string | null;
          quote_version_id: string | null;
          sort: number;
          status: Database["public"]["Enums"]["schedule_status"];
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "payment_schedule_items";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      guardar_gasto_recurrente: {
        Args: {
          p_account?: string;
          p_amount: number;
          p_cadence?: Database["public"]["Enums"]["recurrence"];
          p_category?: string;
          p_cost_item?: string;
          p_currency: string;
          p_day?: number;
          p_ends_on?: string;
          p_entity: string;
          p_id?: string;
          p_label: string;
          p_notes?: string;
          p_starts_on?: string;
        };
        Returns: {
          amount: number;
          cadence: Database["public"]["Enums"]["recurrence"];
          cash_account_id: string | null;
          category_id: string | null;
          cost_item_id: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          day_of_month: number | null;
          ends_on: string | null;
          id: string;
          is_active: boolean;
          label: string;
          legal_entity_id: string;
          notes: string | null;
          organization_id: string;
          starts_on: string;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "recurring_expenses";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      guardar_metas: {
        Args: { p_anio: number; p_entity: string; p_metas: Json };
        Returns: {
          amount: number;
          anio: number;
          created_at: string;
          created_by: string;
          currency_code: string;
          id: string;
          legal_entity_id: string;
          mes: number;
          organization_id: string;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "revenue_targets";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      guardar_previsto: {
        Args: {
          p_account?: string;
          p_amount: number;
          p_currency: string;
          p_direction: string;
          p_due_date: string;
          p_entity: string;
          p_id?: string;
          p_label: string;
        };
        Returns: {
          amount: number;
          billing_document_id: string | null;
          created_at: string;
          currency_code: string;
          direction: string;
          due_date: string;
          expected_cash_account_id: string | null;
          id: string;
          label: string;
          legal_entity_id: string;
          organization_id: string;
          quote_id: string | null;
          quote_version_id: string | null;
          sort: number;
          status: Database["public"]["Enums"]["schedule_status"];
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "payment_schedule_items";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      ignorar_linea: {
        Args: { p_line: string; p_motivo?: string };
        Returns: {
          amount: number;
          cash_account_id: string;
          created_at: string;
          currency_code: string;
          description: string;
          direction: Database["public"]["Enums"]["cash_direction"];
          external_ref: string | null;
          fila: number;
          id: string;
          ignored_at: string | null;
          ignored_reason: string | null;
          legal_entity_id: string;
          organization_id: string;
          raw: NonNullable<Json>;
          statement_id: string;
          value_date: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "bank_statement_lines";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      importar_extracto: {
        Args: {
          p_account: string;
          p_label: string;
          p_lines: Json;
          p_saldo_final?: number;
          p_saldo_inicial?: number;
        };
        Returns: {
          cash_account_id: string;
          currency_code: string;
          desde: string;
          diferencia: number | null;
          hasta: string;
          id: string;
          imported_at: string;
          imported_by: string;
          label: string;
          legal_entity_id: string;
          lineas: number;
          organization_id: string;
          saldo_final: number | null;
          saldo_inicial: number | null;
          source_sha256: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "bank_statements";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      mcp_ambitos: { Args: { p_hash: string }; Returns: Json };
      mcp_llamar: {
        Args: { p_args?: Json; p_hash: string; p_herramienta: string };
        Returns: Json;
      };
      next_quote_number: { Args: { p_entity: string }; Returns: string };
      propuesta_publica: { Args: { p_token: string }; Returns: Json };
      quitar_horas: { Args: { p_entry: string }; Returns: undefined };
      quitar_previsto: { Args: { p_item: string }; Returns: undefined };
      recalc_quote_line_price: { Args: { p_line: string }; Returns: number };
      registrar_cobro: {
        Args: {
          p_account: string;
          p_amount: number;
          p_description?: string;
          p_document: string;
          p_external_ref?: string;
          p_value_date?: string;
        };
        Returns: {
          amount: number;
          amount_net: number | null;
          amount_tax: number | null;
          booked_at: string;
          cash_account_id: string;
          category_id: string | null;
          client_id: string | null;
          counterparty_kind: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          description: string;
          direction: Database["public"]["Enums"]["cash_direction"];
          external_ref: string | null;
          flow_class: Database["public"]["Enums"]["flow_class"];
          id: string;
          is_void: boolean;
          job_id: string | null;
          kind: Database["public"]["Enums"]["cash_kind"];
          legal_entity_id: string;
          organization_id: string;
          recurring_expense_id: string | null;
          source: string;
          supplier_id: string | null;
          transfer_id: string | null;
          value_date: string;
          void_reason: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "cash_movements";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      registrar_compra: {
        Args: {
          p_amount: number;
          p_category?: string;
          p_currency: string;
          p_description?: string;
          p_doc_type?: Database["public"]["Enums"]["document_type"];
          p_due_date?: string;
          p_entity: string;
          p_issue_date?: string;
          p_job?: string;
          p_series?: string;
          p_supplier: string;
          p_tax_rate?: number;
        };
        Returns: {
          amount_net: number;
          amount_tax: number;
          amount_total: number;
          category_id: string | null;
          client_id: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          description: string | null;
          direction: string;
          doc_type: Database["public"]["Enums"]["document_type"];
          due_date: string | null;
          id: string;
          is_opening: boolean;
          issue_date: string;
          job_id: string | null;
          legal_entity_id: string;
          organization_id: string;
          quote_version_id: string | null;
          series_number: string | null;
          status: Database["public"]["Enums"]["document_status"];
          supplier_id: string | null;
          tax_rate: number | null;
          updated_at: string;
          void_reason: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "billing_documents";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      registrar_movimiento: {
        Args: {
          p_account: string;
          p_amount: number;
          p_amount_net?: number;
          p_amount_tax?: number;
          p_category?: string;
          p_client?: string;
          p_description: string;
          p_direction: Database["public"]["Enums"]["cash_direction"];
          p_external_ref?: string;
          p_job?: string;
          p_kind?: Database["public"]["Enums"]["cash_kind"];
          p_recurring?: string;
          p_value_date?: string;
        };
        Returns: {
          amount: number;
          amount_net: number | null;
          amount_tax: number | null;
          booked_at: string;
          cash_account_id: string;
          category_id: string | null;
          client_id: string | null;
          counterparty_kind: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          description: string;
          direction: Database["public"]["Enums"]["cash_direction"];
          external_ref: string | null;
          flow_class: Database["public"]["Enums"]["flow_class"];
          id: string;
          is_void: boolean;
          job_id: string | null;
          kind: Database["public"]["Enums"]["cash_kind"];
          legal_entity_id: string;
          organization_id: string;
          recurring_expense_id: string | null;
          source: string;
          supplier_id: string | null;
          transfer_id: string | null;
          value_date: string;
          void_reason: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "cash_movements";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      registrar_pago_de_compra: {
        Args: {
          p_account: string;
          p_amount: number;
          p_description?: string;
          p_document: string;
          p_external_ref?: string;
          p_value_date?: string;
        };
        Returns: {
          amount: number;
          amount_net: number | null;
          amount_tax: number | null;
          booked_at: string;
          cash_account_id: string;
          category_id: string | null;
          client_id: string | null;
          counterparty_kind: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          description: string;
          direction: Database["public"]["Enums"]["cash_direction"];
          external_ref: string | null;
          flow_class: Database["public"]["Enums"]["flow_class"];
          id: string;
          is_void: boolean;
          job_id: string | null;
          kind: Database["public"]["Enums"]["cash_kind"];
          legal_entity_id: string;
          organization_id: string;
          recurring_expense_id: string | null;
          source: string;
          supplier_id: string | null;
          transfer_id: string | null;
          value_date: string;
          void_reason: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "cash_movements";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      registrar_transferencia: {
        Args: {
          p_amount_from: number;
          p_amount_to?: number;
          p_description?: string;
          p_external_ref?: string;
          p_fee?: number;
          p_fee_account?: string;
          p_from: string;
          p_to: string;
          p_value_date?: string;
        };
        Returns: {
          amount_from: number;
          amount_to: number;
          created_at: string;
          created_by: string;
          currency_from: string;
          currency_to: string;
          description: string;
          external_ref: string | null;
          fee_account_id: string | null;
          fee_amount: number | null;
          from_account_id: string;
          fx_rate: number | null;
          id: string;
          legal_entity_id: string;
          organization_id: string;
          to_account_id: string;
          value_date: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "transfers";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      revocar_api_token: {
        Args: { p_id: string; p_motivo?: string };
        Returns: {
          created_at: string;
          created_by: string;
          expires_at: string;
          id: string;
          is_revoked: boolean | null;
          last_used_at: string | null;
          name: string;
          organization_id: string;
          prefix: string;
          revoke_reason: string | null;
          revoked_at: string | null;
          revoked_by: string | null;
          scopes: Database["public"]["Enums"]["api_scope"][];
          token_sha256: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "api_tokens";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      saldar_previsto: {
        Args: {
          p_account: string;
          p_amount: number;
          p_description?: string;
          p_external_ref?: string;
          p_item: string;
          p_value_date?: string;
        };
        Returns: {
          amount: number;
          amount_net: number | null;
          amount_tax: number | null;
          booked_at: string;
          cash_account_id: string;
          category_id: string | null;
          client_id: string | null;
          counterparty_kind: string | null;
          created_at: string;
          created_by: string;
          currency_code: string;
          description: string;
          direction: Database["public"]["Enums"]["cash_direction"];
          external_ref: string | null;
          flow_class: Database["public"]["Enums"]["flow_class"];
          id: string;
          is_void: boolean;
          job_id: string | null;
          kind: Database["public"]["Enums"]["cash_kind"];
          legal_entity_id: string;
          organization_id: string;
          recurring_expense_id: string | null;
          source: string;
          supplier_id: string | null;
          transfer_id: string | null;
          value_date: string;
          void_reason: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "cash_movements";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      set_quote_design: {
        Args: { p_patch: Json; p_quote: string };
        Returns: Json;
      };
    };
    Enums: {
      account_kind: "bank" | "cash" | "wallet" | "card";
      api_scope: "leer" | "escribir" | "enviar_correo";
      cash_direction: "in" | "out";
      cash_kind:
        | "operating"
        | "transfer"
        | "opening"
        | "owner_draw"
        | "owner_contribution"
        | "loan_in"
        | "loan_repayment"
        | "bank_fee"
        | "tax_payment"
        | "fx_adjustment"
        | "refund";
      category_direction: "in" | "out" | "both";
      cost_item_kind: "role" | "tool" | "external" | "other";
      document_status: "draft" | "open" | "partially_paid" | "paid" | "void";
      document_type:
        "invoice" | "boleta" | "receipt" | "note" | "credit_note" | "other";
      email_estado: "preparado" | "enviado" | "fallo";
      email_template:
        "factura_vencida" | "cuota_proxima" | "gracias_por_el_pago";
      flow_class:
        "operating" | "non_operating" | "internal_transfer" | "opening";
      fx_rate_kind: "closing" | "official" | "manual";
      membership_role: "owner" | "admin" | "finance" | "commercial" | "viewer";
      membership_status: "invited" | "active" | "suspended";
      quote_status:
        | "draft"
        | "sent"
        | "negotiation"
        | "approved"
        | "rejected"
        | "expired"
        | "void";
      recurrence: "weekly" | "monthly" | "quarterly" | "yearly";
      schedule_status: "planned" | "documented" | "settled" | "cancelled";
      service_kind: "one_off" | "recurring" | "retainer";
      term_kind: "include" | "exclude" | "condition" | "note";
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      account_kind: ["bank", "cash", "wallet", "card"],
      api_scope: ["leer", "escribir", "enviar_correo"],
      cash_direction: ["in", "out"],
      cash_kind: [
        "operating",
        "transfer",
        "opening",
        "owner_draw",
        "owner_contribution",
        "loan_in",
        "loan_repayment",
        "bank_fee",
        "tax_payment",
        "fx_adjustment",
        "refund",
      ],
      category_direction: ["in", "out", "both"],
      cost_item_kind: ["role", "tool", "external", "other"],
      document_status: ["draft", "open", "partially_paid", "paid", "void"],
      document_type: [
        "invoice",
        "boleta",
        "receipt",
        "note",
        "credit_note",
        "other",
      ],
      email_estado: ["preparado", "enviado", "fallo"],
      email_template: [
        "factura_vencida",
        "cuota_proxima",
        "gracias_por_el_pago",
      ],
      flow_class: [
        "operating",
        "non_operating",
        "internal_transfer",
        "opening",
      ],
      fx_rate_kind: ["closing", "official", "manual"],
      membership_role: ["owner", "admin", "finance", "commercial", "viewer"],
      membership_status: ["invited", "active", "suspended"],
      quote_status: [
        "draft",
        "sent",
        "negotiation",
        "approved",
        "rejected",
        "expired",
        "void",
      ],
      recurrence: ["weekly", "monthly", "quarterly", "yearly"],
      schedule_status: ["planned", "documented", "settled", "cancelled"],
      service_kind: ["one_off", "recurring", "retainer"],
      term_kind: ["include", "exclude", "condition", "note"],
    },
  },
} as const;
