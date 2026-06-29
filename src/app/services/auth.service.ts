import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Router } from '@angular/router';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private apiUrl = 'http://localhost:3000/api/auth';
  //private apiUrl = 'https://laxative-subtitle-ignition.ngrok-free.dev/api/auth';
  
  private supabase: SupabaseClient;

  constructor(
    private http: HttpClient,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    // Inicializar el cliente de Supabase para el cliente web
    this.supabase = createClient(
      'https://dgofnzolczhznsonpnin.supabase.co', 
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRnb2Zuem9sY3poem5zb25wbmluIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU0ODAyNDYsImV4cCI6MjA5MTA1NjI0Nn0.yQJcb1Tdhn4EYiVigSWXSscDl3fK1gStDHQgVjcP2AQ'
    );
  }

  async signIn(email: string, password: string): Promise<any> {
    const response$ = this.http.post<any>(`${this.apiUrl}/signin`, { email, password });
    const data = await firstValueFrom(response$);

    if (data.session?.access_token) {
      localStorage.setItem('sb_token', data.session.access_token);
    }

    try {
      const dbUser = await this.getCurrentUser();
      
      if (dbUser) {
        
        const realRole = dbUser.role || 'user';

        localStorage.setItem('user_role', realRole);

        if (realRole === 'technician' || realRole === 'admin') {
          this.router.navigate(['/tech-tasks']);
        } else {
          this.router.navigate(['/home']);
        }
        
        return dbUser;
      }
    } catch (err) {
      console.error('Error al obtener el perfil de la tabla pública tras el login:', err);
    }

    localStorage.setItem('user_role', 'user');
    this.router.navigate(['/home']);
    return data.user;
  }

  async getUserRole(): Promise<string> {
    const dbUser = await this.getCurrentUser();
    if (!dbUser) return 'guest';
    return dbUser.role || 'user';
  }


  async sendPasswordResetEmail(email: string): Promise<void> {
    const { error } = await this.supabase.auth.resetPasswordForEmail(email, {
      redirectTo: 'http://localhost:4200/reset-password',
    });

    if (error) throw error;
  }


  async updatePassword(newPassword: string): Promise<void> {
    const { error } = await this.supabase.auth.updateUser({
      password: newPassword
    });

    if (error) throw error;
  }

  async signUp(email: string, password: string, name: string): Promise<any> {
    const response$ = this.http.post<any>(`${this.apiUrl}/signup`, { email, password, name });
    const data = await firstValueFrom(response$);

    if (data.session?.access_token) {
      localStorage.setItem('sb_token', data.session.access_token);
    }

    localStorage.setItem('user_role', 'user');
    this.router.navigate(['/home']);
    return data.user;
  }

  async getCurrentUser(): Promise<any> {
    if (!isPlatformBrowser(this.platformId)) {
      return null; 
    }

    const token = localStorage.getItem('sb_token');
    if (!token) return null;

    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);

    try {
      const response$ = this.http.get<any>(`${this.apiUrl}/me`, { headers });
      return await firstValueFrom(response$);
    } catch (error) {
      this.logout(); 
      return null;
    }
  }

async logout(): Promise<void> {
  try {
    const { error } = await this.supabase.auth.signOut();
    if (error) throw error;
  } catch (error) {
    console.error('Error al cerrar sesión en Supabase:', error);
  } finally {
    localStorage.removeItem('sb_token');
    localStorage.removeItem('user_role');
  }
}

  async loginWithGoogle(): Promise<any> {
  try {
    // Invocar el inicio de sesión con el proveedor de Google
    const { data, error } = await this.supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: 'http://localhost:4200/home', 
      },
    });

    if (error) throw error;
    
    return data;
  } catch (error: any) {
    console.error('Error al iniciar sesión con Google:', error.message);
    alert('No se pudo conectar con Google: ' + error.message);
  }
}
getSupabaseInstance() { return this.supabase; }
}