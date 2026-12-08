import type { SupabaseClient } from '@supabase/supabase-js';
import { sessionCode } from '../../core';

export interface ClassInfo {
  id: string;
  name: string;
  joinCode: string;
  isTeacher: boolean;
}

export interface StudentProgress {
  studentId: string;
  displayName: string;
  attempts7d: number;
  avgScore7d: number | null;
  masteredAyahs: number;
  lastActive: string | null;
}

interface ClassRow {
  id: string;
  name: string;
  join_code: string;
  teacher_id: string;
}

/** Teacher dashboard: classes joined by code; teachers see per-student aggregates only. */
export class ClassService {
  constructor(private sb: SupabaseClient) {}

  private async uid(): Promise<string | undefined> {
    return (await this.sb.auth.getUser()).data.user?.id;
  }

  async list(): Promise<ClassInfo[]> {
    const me = await this.uid();
    const { data, error } = await this.sb.from('classes').select('id, name, join_code, teacher_id').order('created_at');
    if (error) throw error;
    return (data as ClassRow[]).map((c) => ({ id: c.id, name: c.name, joinCode: c.join_code, isTeacher: c.teacher_id === me }));
  }

  async create(name: string): Promise<ClassInfo> {
    for (let i = 0; i < 5; i++) {
      const { data, error } = await this.sb.from('classes').insert({ name: name.trim().slice(0, 60), join_code: sessionCode() }).select().single();
      if (!error && data) {
        const c = data as ClassRow;
        return { id: c.id, name: c.name, joinCode: c.join_code, isTeacher: true };
      }
      if (error && error.code !== '23505') throw error;
    }
    throw new Error('could not allocate a class code');
  }

  async join(code: string): Promise<void> {
    const { error } = await this.sb.rpc('join_class', { code: code.trim().toUpperCase() });
    if (error) throw error;
  }

  async leave(classId: string): Promise<void> {
    const me = await this.uid();
    const { error } = await this.sb.from('class_members').delete().eq('class_id', classId).eq('student_id', me ?? '');
    if (error) throw error;
  }

  async progress(classId: string): Promise<StudentProgress[]> {
    const { data, error } = await this.sb.rpc('class_progress', { cid: classId });
    if (error) throw error;
    return (
      data as {
        student_id: string;
        display_name: string;
        attempts_7d: number;
        avg_score_7d: number | null;
        mastered_ayahs: number;
        last_active: string | null;
      }[]
    ).map((r) => ({
      studentId: r.student_id,
      displayName: r.display_name,
      attempts7d: Number(r.attempts_7d),
      avgScore7d: r.avg_score_7d === null ? null : Number(r.avg_score_7d),
      masteredAyahs: Number(r.mastered_ayahs),
      lastActive: r.last_active,
    }));
  }
}
