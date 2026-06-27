import { api } from '../../lib/api';

export const EXPORT_STATUS = [
  { value: 'PENDING', label: 'En attente' },
  { value: 'PROCESSING', label: 'En cours' },
  { value: 'COMPLETED', label: 'Terminé' },
  { value: 'FAILED', label: 'Échec' },
];

export interface ExportRequest {
  id: number; school: number; requested_by: number | null; requested_by_name: string | null;
  status: string; file: string | null; download_url: string | null;
  file_size_bytes: number | null; file_size_display: string | null; error_message: string;
  started_at: string | null; completed_at: string | null; expires_at: string | null;
  created_at?: string; updated_at?: string;
}

export const fetchExports = (schoolId: number) =>
  api<{ results: ExportRequest[] }>(`/schools/${schoolId}/export/requests/`, { auth: true });

export const requestExport = (schoolId: number) =>
  api<{ message: string; export_request: ExportRequest }>(`/schools/${schoolId}/export/request/`, { method: 'POST', body: {}, auth: true });
