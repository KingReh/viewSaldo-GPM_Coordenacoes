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
      bd_ativo: {
        Row: {
          created_at: string
          id: number
          number: number | null
        }
        Insert: {
          created_at?: string
          id?: number
          number?: number | null
        }
        Update: {
          created_at?: string
          id?: number
          number?: number | null
        }
        Relationships: []
      }
      coordinations: {
        Row: {
          color: string
          created_at: string
          font_color: string
          id: string
          name: string
          order_index: number
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          font_color?: string
          id?: string
          name: string
          order_index?: number
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          font_color?: string
          id?: string
          name?: string
          order_index?: number
          updated_at?: string
        }
        Relationships: []
      }
      gestor_frota: {
        Row: {
          created_at: string | null
          email: string
          id: string
          name: string
          status_email: boolean | null
          status_telefone: boolean | null
          telefone: string
        }
        Insert: {
          created_at?: string | null
          email: string
          id?: string
          name: string
          status_email?: boolean | null
          status_telefone?: boolean | null
          telefone: string
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: string
          name?: string
          status_email?: boolean | null
          status_telefone?: boolean | null
          telefone?: string
        }
        Relationships: []
      }
      gpm_abastecimento_coleta: {
        Row: {
          erro: string | null
          executando_ate: string | null
          id: number
          ok: boolean | null
          placas_pendentes: number | null
          ultimo_sucesso_em: string | null
          verificado_em: string | null
        }
        Insert: {
          erro?: string | null
          executando_ate?: string | null
          id?: number
          ok?: boolean | null
          placas_pendentes?: number | null
          ultimo_sucesso_em?: string | null
          verificado_em?: string | null
        }
        Update: {
          erro?: string | null
          executando_ate?: string | null
          id?: number
          ok?: boolean | null
          placas_pendentes?: number | null
          ultimo_sucesso_em?: string | null
          verificado_em?: string | null
        }
        Relationships: []
      }
      gpm_abastecimento_placas: {
        Row: {
          carga_em: string | null
          placa: string
          revisado_em: string | null
        }
        Insert: {
          carga_em?: string | null
          placa: string
          revisado_em?: string | null
        }
        Update: {
          carga_em?: string | null
          placa?: string
          revisado_em?: string | null
        }
        Relationships: []
      }
      gpm_abastecimentos: {
        Row: {
          bairro: string | null
          cartao_final: string | null
          cartao_numero: string | null
          cidade: string | null
          combustivel: string | null
          condutor: string | null
          criado_em: string
          data_hora: string
          endereco: string | null
          id: number
          km: number | null
          km_anterior: number | null
          lat: number | null
          litros: number | null
          lng: number | null
          placa: string
          posto: string | null
          preco_litro: number | null
          tipo_venda: string | null
          uf: string | null
          valor: number | null
        }
        Insert: {
          bairro?: string | null
          cartao_final?: string | null
          cartao_numero?: string | null
          cidade?: string | null
          combustivel?: string | null
          condutor?: string | null
          criado_em?: string
          data_hora: string
          endereco?: string | null
          id: number
          km?: number | null
          km_anterior?: number | null
          lat?: number | null
          litros?: number | null
          lng?: number | null
          placa: string
          posto?: string | null
          preco_litro?: number | null
          tipo_venda?: string | null
          uf?: string | null
          valor?: number | null
        }
        Update: {
          bairro?: string | null
          cartao_final?: string | null
          cartao_numero?: string | null
          cidade?: string | null
          combustivel?: string | null
          condutor?: string | null
          criado_em?: string
          data_hora?: string
          endereco?: string | null
          id?: number
          km?: number | null
          km_anterior?: number | null
          lat?: number | null
          litros?: number | null
          lng?: number | null
          placa?: string
          posto?: string | null
          preco_litro?: number | null
          tipo_venda?: string | null
          uf?: string | null
          valor?: number | null
        }
        Relationships: []
      }
      gpm_saldo_eventos: {
        Row: {
          em: string
          id: number
          placa: string
          saldo: number
          saldo_anterior: number
        }
        Insert: {
          em?: string
          id?: number
          placa: string
          saldo: number
          saldo_anterior: number
        }
        Update: {
          em?: string
          id?: number
          placa?: string
          saldo?: number
          saldo_anterior?: number
        }
        Relationships: []
      }
      neo_coleta: {
        Row: {
          dados_alterados_em: string | null
          erro: string | null
          executando_ate: string | null
          id: number
          ok: boolean | null
          ultimo_sucesso_em: string | null
          varredura_em: string | null
          verificado_em: string | null
        }
        Insert: {
          dados_alterados_em?: string | null
          erro?: string | null
          executando_ate?: string | null
          id?: number
          ok?: boolean | null
          ultimo_sucesso_em?: string | null
          varredura_em?: string | null
          verificado_em?: string | null
        }
        Update: {
          dados_alterados_em?: string | null
          erro?: string | null
          executando_ate?: string | null
          id?: number
          ok?: boolean | null
          ultimo_sucesso_em?: string | null
          varredura_em?: string | null
          verificado_em?: string | null
        }
        Relationships: []
      }
      neo_disponiveis: {
        Row: {
          ano: string | null
          ativo: boolean
          combustivel: string | null
          frota: string | null
          marca: string | null
          modelo: string | null
          placa: string
          saldo: number | null
          subunidade: string | null
          tipo: string | null
          unidade: string | null
        }
        Insert: {
          ano?: string | null
          ativo: boolean
          combustivel?: string | null
          frota?: string | null
          marca?: string | null
          modelo?: string | null
          placa: string
          saldo?: number | null
          subunidade?: string | null
          tipo?: string | null
          unidade?: string | null
        }
        Update: {
          ano?: string | null
          ativo?: boolean
          combustivel?: string | null
          frota?: string | null
          marca?: string | null
          modelo?: string | null
          placa?: string
          saldo?: number | null
          subunidade?: string | null
          tipo?: string | null
          unidade?: string | null
        }
        Relationships: []
      }
      push_notifications_log: {
        Row: {
          affected_rows: number | null
          id: string
          status: string | null
          triggered_at: string | null
        }
        Insert: {
          affected_rows?: number | null
          id?: string
          status?: string | null
          triggered_at?: string | null
        }
        Update: {
          affected_rows?: number | null
          id?: string
          status?: string | null
          triggered_at?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string | null
          endpoint: string
          id: string
          last_used_at: string | null
          p256dh: string
          user_agent: string | null
        }
        Insert: {
          auth: string
          created_at?: string | null
          endpoint: string
          id?: string
          last_used_at?: string | null
          p256dh: string
          user_agent?: string | null
        }
        Update: {
          auth?: string
          created_at?: string | null
          endpoint?: string
          id?: string
          last_used_at?: string | null
          p256dh?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          created_at: string
          id: string
          session_id: string
          theme: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          session_id: string
          theme?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          session_id?: string
          theme?: string
          updated_at?: string
        }
        Relationships: []
      }
      vehicle_data: {
        Row: {
          balance: string | null
          card_number: string | null
          cost_center: string | null
          current_limit: string | null
          family: string | null
          fleet_number: string | null
          fleet_type: string | null
          limit_value: string | null
          location: string | null
          manufacturer: string | null
          model: string | null
          next_period_limit: string | null
          plate: string
          reserved_value: string | null
          responsible_name: string | null
          updated_at: string
          used_value: string | null
        }
        Insert: {
          balance?: string | null
          card_number?: string | null
          cost_center?: string | null
          current_limit?: string | null
          family?: string | null
          fleet_number?: string | null
          fleet_type?: string | null
          limit_value?: string | null
          location?: string | null
          manufacturer?: string | null
          model?: string | null
          next_period_limit?: string | null
          plate: string
          reserved_value?: string | null
          responsible_name?: string | null
          updated_at?: string
          used_value?: string | null
        }
        Update: {
          balance?: string | null
          card_number?: string | null
          cost_center?: string | null
          current_limit?: string | null
          family?: string | null
          fleet_number?: string | null
          fleet_type?: string | null
          limit_value?: string | null
          location?: string | null
          manufacturer?: string | null
          model?: string | null
          next_period_limit?: string | null
          plate?: string
          reserved_value?: string | null
          responsible_name?: string | null
          updated_at?: string
          used_value?: string | null
        }
        Relationships: []
      }
      vehicle_images: {
        Row: {
          created_at: string
          id: string
          image_url: string
          vehicle_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          image_url: string
          vehicle_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_images_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: true
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicle_maintenance: {
        Row: {
          created_at: string
          fleet_type: string | null
          gad_service_date: string | null
          id: string
          identified_problems: string
          model: string | null
          os_number: number | null
          plate: string
          requested_date: string
          workshop_entry_date: string | null
        }
        Insert: {
          created_at?: string
          fleet_type?: string | null
          gad_service_date?: string | null
          id?: string
          identified_problems?: string
          model?: string | null
          os_number?: number | null
          plate: string
          requested_date: string
          workshop_entry_date?: string | null
        }
        Update: {
          created_at?: string
          fleet_type?: string | null
          gad_service_date?: string | null
          id?: string
          identified_problems?: string
          model?: string | null
          os_number?: number | null
          plate?: string
          requested_date?: string
          workshop_entry_date?: string | null
        }
        Relationships: []
      }
      vehicles: {
        Row: {
          coordination_id: string | null
          created_at: string
          description: string | null
          fuel_type: string | null
          id: string
          plate: string
          updated_at: string
        }
        Insert: {
          coordination_id?: string | null
          created_at?: string
          description?: string | null
          fuel_type?: string | null
          id?: string
          plate: string
          updated_at?: string
        }
        Update: {
          coordination_id?: string | null
          created_at?: string
          description?: string | null
          fuel_type?: string | null
          id?: string
          plate?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_coordination_id_fkey"
            columns: ["coordination_id"]
            isOneToOne: false
            referencedRelation: "coordinations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      gpm_registrar_aparelho: {
        Args: { p_ativo?: boolean; p_coordenacoes: string[]; p_inscricao: string }
        Returns: undefined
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
