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
    PostgrestVersion: "12.2.3"
  }
  public: {
    Tables: {
      app_pages: {
        Row: {
          content: string
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      bakeries: {
        Row: {
          address: string | null
          approved: boolean
          created_at: string
          email: string | null
          id: number
          logo_url: string | null
          name: string
          owner_user_id: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          approved?: boolean
          created_at?: string
          email?: string | null
          id?: number
          logo_url?: string | null
          name: string
          owner_user_id?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          approved?: boolean
          created_at?: string
          email?: string | null
          id?: number
          logo_url?: string | null
          name?: string
          owner_user_id?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      bakeries_public: {
        Row: {
          address: string | null
          approved: boolean
          created_at: string
          id: number
          logo_url: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          approved?: boolean
          created_at: string
          id: number
          logo_url?: string | null
          name: string
        }
        Update: {
          address?: string | null
          approved?: boolean
          created_at?: string
          id?: number
          logo_url?: string | null
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "bakeries_public_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "bakeries"
            referencedColumns: ["id"]
          },
        ]
      }
      bakery_reviews: {
        Row: {
          bakery_id: number
          comment: string | null
          created_at: string
          id: number
          rating: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bakery_id: number
          comment?: string | null
          created_at?: string
          id?: number
          rating: number
          updated_at?: string
          user_id: string
        }
        Update: {
          bakery_id?: number
          comment?: string | null
          created_at?: string
          id?: number
          rating?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bakery_reviews_bakery_id_fkey"
            columns: ["bakery_id"]
            isOneToOne: false
            referencedRelation: "bakeries"
            referencedColumns: ["id"]
          },
        ]
      }
      bread_products: {
        Row: {
          available: boolean
          bakery_id: number
          created_at: string
          description: string | null
          id: number
          image_url: string | null
          name: string
          price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          bakery_id: number
          created_at?: string
          description?: string | null
          id?: number
          image_url?: string | null
          name: string
          price?: number
          updated_at?: string
        }
        Update: {
          available?: boolean
          bakery_id?: number
          created_at?: string
          description?: string | null
          id?: number
          image_url?: string | null
          name?: string
          price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bread_products_bakery_id_fkey"
            columns: ["bakery_id"]
            isOneToOne: false
            referencedRelation: "bakeries"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          created_at: string
          email: string
          id: number
          name: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: number
          name: string
          phone: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: number
          name?: string
          phone?: string
        }
        Relationships: []
      }
      delivery_codes: {
        Row: {
          code: string
          created_at: string
          customer_phone: string
          driver_id: number
          expires_at: string
          id: number
          is_used: boolean
          order_id: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          customer_phone: string
          driver_id: number
          expires_at?: string
          id?: number
          is_used?: boolean
          order_id: number
        }
        Update: {
          code?: string
          created_at?: string
          customer_phone?: string
          driver_id?: number
          expires_at?: string
          id?: number
          is_used?: boolean
          order_id?: number
        }
        Relationships: []
      }
      driver_locations: {
        Row: {
          accuracy: number | null
          auth_user_id: string | null
          created_at: string | null
          driver_id: number
          heading: number | null
          id: number
          latitude: number
          longitude: number
          order_id: number | null
          speed: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          accuracy?: number | null
          auth_user_id?: string | null
          created_at?: string | null
          driver_id: number
          heading?: number | null
          id?: number
          latitude: number
          longitude: number
          order_id?: number | null
          speed?: number | null
          updated_at?: string | null
        }
        Update: {
          accuracy?: number | null
          auth_user_id?: string | null
          created_at?: string | null
          driver_id?: number
          heading?: number | null
          id?: number
          latitude?: number
          longitude?: number
          order_id?: number | null
          speed?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      drivers: {
        Row: {
          approved: boolean
          avatar_url: string | null
          created_at: string
          email: string
          id: number
          name: string
          phone: string
          suspended: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          avatar_url?: string | null
          created_at?: string
          email: string
          id?: number
          name: string
          phone: string
          suspended?: boolean
          updated_at?: string
        }
        Update: {
          approved?: boolean
          avatar_url?: string | null
          created_at?: string
          email?: string
          id?: number
          name?: string
          phone?: string
          suspended?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          customer_phone: string
          id: number
          is_read: boolean
          message: string
          order_id: number
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_phone: string
          id?: number
          is_read?: boolean
          message: string
          order_id: number
          title: string
          type?: string
        }
        Update: {
          created_at?: string
          customer_phone?: string
          id?: number
          is_read?: boolean
          message?: string
          order_id?: number
          title?: string
          type?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          address: string
          bakery_id: number | null
          created_at: string
          customer_id: number
          customer_phone: string
          delivered_at: string | null
          driver_id: number | null
          id: number
          notes: string | null
          quantity: number
          status: string
          total_price: number
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          bakery_id?: number | null
          created_at?: string
          customer_id: number
          customer_phone: string
          delivered_at?: string | null
          driver_id?: number | null
          id?: number
          notes?: string | null
          quantity: number
          status?: string
          total_price: number
          type: string
          updated_at?: string
        }
        Update: {
          address?: string
          bakery_id?: number | null
          created_at?: string
          customer_id?: number
          customer_phone?: string
          delivered_at?: string | null
          driver_id?: number | null
          id?: number
          notes?: string | null
          quantity?: number
          status?: string
          total_price?: number
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_bakery_id_fkey"
            columns: ["bakery_id"]
            isOneToOne: false
            referencedRelation: "bakeries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          name: string | null
          phone: string | null
          updated_at: string
          user_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          name?: string | null
          phone?: string | null
          updated_at?: string
          user_type: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string | null
          phone?: string | null
          updated_at?: string
          user_type?: string
        }
        Relationships: []
      }
      test_credentials: {
        Row: {
          created_at: string | null
          email: string
          id: number
          name: string
          phone: string
          user_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          id?: number
          name: string
          phone: string
          user_type: string
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: number
          name?: string
          phone?: string
          user_type?: string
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
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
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
      خبزك: {
        Row: {
          created_at: string
          id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
        }
        Update: {
          created_at?: string
          id?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_order: { Args: { _order_id: number }; Returns: boolean }
      create_auth_user_for_existing: {
        Args: {
          user_email: string
          user_name: string
          user_password: string
          user_phone: string
          user_type: string
        }
        Returns: string
      }
      generate_delivery_code: { Args: { _order_id: number }; Returns: string }
      get_current_user_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["app_role"]
      }
      get_driver_id_from_auth: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_driver_name: { Args: { _driver_id: number }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "driver" | "customer" | "bakery"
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
      app_role: ["admin", "driver", "customer", "bakery"],
    },
  },
} as const
