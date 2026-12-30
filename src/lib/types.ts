export type MediaType = 'video' | 'image' | 'pdf';
export type AssetStatus = 'in_review' | 'changes_requested' | 'approved';
export type StorageDriver = 'local' | 'gdrive' | 'r2';

export interface Client {
  id: string;
  name: string;
  color: string;
  notes: string | null;
  created_at: string;
  project_count?: number;
}

export interface Project {
  id: string;
  client_id: string;
  client_name?: string;
  client_color?: string;
  name: string;
  description: string | null;
  share_token: string;
  has_password: boolean;
  allow_download: boolean;
  created_at: string;
  asset_count?: number;
  open_comments_count?: number;
  latest_asset_token?: string | null;
  latest_asset_title?: string | null;
  asset_titles?: string[];
}

export interface AssetVersion {
  id: string;
  asset_id: string;
  version_number: number;
  label: string;
  original_filename: string;
  mime_type: string;
  file_size: number;
  storage_driver: StorageDriver;
  storage_key: string;
  media_url: string;
  duration_seconds: number | null;
  fps: number;
  notes: string | null;
  created_at: string;
  open_comments_count?: number;
  resolved_comments_count?: number;
}

export interface Asset {
  id: string;
  project_id: string;
  project_name?: string;
  client_id?: string;
  client_name?: string;
  client_color?: string;
  title: string;
  media_type: MediaType;
  share_token: string;
  status: AssetStatus;
  status_updated_by: string | null;
  status_updated_at: string | null;
  has_password: boolean;
  allow_download: boolean;
  created_at: string;
  versions?: AssetVersion[];
  latest_version?: AssetVersion;
  open_comments_count?: number;
  total_comments_count?: number;
}

export type AnnotationTool = 'freehand' | 'arrow' | 'rect' | 'circle';

export interface AnnotationPoint {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

export interface AnnotationShape {
  id: string;
  tool: AnnotationTool;
  color: string;
  strokeWidth: number; // normalized relative to 1000px width
  points: AnnotationPoint[]; // freehand: many pts; arrow/rect/circle: [start, end]
}

export interface CommentAttachment {
  id: string;
  comment_id: string;
  original_filename: string;
  mime_type: string;
  file_size: number;
  storage_driver: StorageDriver;
  storage_key: string;
  external_url: string | null;
  url: string;
  created_at: string;
}

export interface ReviewComment {
  id: string;
  version_id: string;
  parent_id: string | null;
  pin_number: number | null;
  author_name: string;
  author_role: 'reviewer' | 'studio';
  body: string;
  timestamp_sec: number | null;
  page_number: number | null;
  pin_x: number | null;
  pin_y: number | null;
  annotations: AnnotationShape[];
  resolved: boolean;
  resolved_by: string | null;
  resolved_at: string | null;
  is_ai_draft?: boolean;
  ai_category?: string | null;
  created_at: string;
  attachments: CommentAttachment[];
  replies?: ReviewComment[];
}

export interface AiReviewRule {
  id: string;
  client_id: string | null;
  client_name?: string | null;
  category: string;
  rule_text: string;
  source_comment_id: string | null;
  created_by: string;
  created_at: string;
}
