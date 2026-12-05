export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type BorrowRequestStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "returned"
  | "cancelled";

export type Database = {
  public: {
    Tables: {
      books: {
        Row: {
          id: string;
          title: string;
          author: string;
          genre: string;
          cover_theme: string;
          cover_title: string;
          cover_note: string;
          total_copies: number;
          available_copies: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          author: string;
          genre: string;
          cover_theme: string;
          cover_title: string;
          cover_note: string;
          total_copies?: number;
          available_copies?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          author?: string;
          genre?: string;
          cover_theme?: string;
          cover_title?: string;
          cover_note?: string;
          total_copies?: number;
          available_copies?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      borrow_requests: {
        Row: {
          id: string;
          book_id: string;
          borrower_id: string;
          status: BorrowRequestStatus;
          requested_at: string;
          updated_at: string;
          due_at: string | null;
        };
        Insert: {
          id?: string;
          book_id: string;
          borrower_id: string;
          status?: BorrowRequestStatus;
          requested_at?: string;
          updated_at?: string;
          due_at?: string | null;
        };
        Update: {
          id?: string;
          book_id?: string;
          borrower_id?: string;
          status?: BorrowRequestStatus;
          requested_at?: string;
          updated_at?: string;
          due_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "borrow_requests_book_id_fkey";
            columns: ["book_id"];
            isOneToOne: false;
            referencedRelation: "books";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      request_book: {
        Args: { p_book_id: string };
        Returns: string;
      };
      cancel_borrow_request: {
        Args: { p_request_id: string };
        Returns: boolean;
      };
    };
    Enums: {
      borrow_request_status: BorrowRequestStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};

export type Book = Database["public"]["Tables"]["books"]["Row"];
export type BorrowRequest = Database["public"]["Tables"]["borrow_requests"]["Row"];
