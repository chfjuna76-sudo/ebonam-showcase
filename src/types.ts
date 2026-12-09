export type Role = 'student' | 'admin';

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
