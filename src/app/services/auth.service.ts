import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  constructor(private supabaseService: SupabaseService) {}

  async signIn(email: string, password: string) {
    const { data, error } = await this.supabaseService.supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    return data.user;
  }

  async signUp(email: string, password: string, name: string) {
    const { data, error } = await this.supabaseService.supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
        },
      },
    });

    if (error) throw error;

    return data.user;
  }

  async loginWithGoogle() {
    return await this.supabaseService.supabase.auth.signInWithOAuth({
      provider: 'google',
    });
  }

  async signOut() {
    return await this.supabaseService.supabase.auth.signOut();
  }

  async getCurrentUser() {

  const {
    data: { user: authUser }
  } = await this.supabaseService
    .supabase
    .auth
    .getUser();

  if (!authUser) {
    return null;
  }

  const { data, error } =
    await this.supabaseService
      .supabase
      .from('users')
      .select('name')
      .eq('id', authUser.id)
      .single();

  if (error) {
    console.error(error);

    return {
      name: 'Usuario',
      email: authUser.email ?? ''
    };
  }

  return {
    name: data.name,
    email: authUser.email ?? ''
  };
}

  async logout() {
    await this.supabaseService.supabase.auth.signOut();
  }
}
