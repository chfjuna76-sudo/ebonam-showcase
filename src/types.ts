export type Role = 'student' | 'admin' | 'guru';

export interface Account {
  id: string;
  username: string;
  role: Role;
  absen: number | null;
  full_name: string;
  bio: string;
  avatar_url: string | null;
  phase_1_material: string;
  phase_2_tech: string;
  phase_3_feedback: string;
  phase_4_game_url: string;
  phase_4_screenshot_url: string;
  updated_at: string;
}

export type StudentProfile = Account & { role: 'student' };

export interface LoginResult {
  account: Account;
}

export type PhaseKey = 1 | 2 | 3 | 4;

export interface PhaseComment {
  id: string;
  student_username: string;
  phase: PhaseKey;
  body: string;
  author_name: string;
  created_at: string;
}

export interface Material {
  id: string;
  title: string;
  description: string;
  category: string;
  file_url: string;
  file_name: string;
  link_url: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface MaterialPayload {
  title: string;
  description: string;
  category: string;
  file_url: string;
  file_name: string;
  link_url: string;
}

export interface StudentUpdatePayload {
  full_name: string;
  bio: string;
  avatar_url: string | null;
  phase_1_material: string;
  phase_2_tech: string;
  phase_3_feedback: string;
  phase_4_game_url: string;
  phase_4_screenshot_url: string;
}
