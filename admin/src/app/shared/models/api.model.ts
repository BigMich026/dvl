// Envelope used by every API response ({ status, message?, data?, errors? }).
export interface ApiResponse<T = unknown> {
  status: boolean;
  message?: string;
  data?: T;
  errors?: { message?: string }[];
}
