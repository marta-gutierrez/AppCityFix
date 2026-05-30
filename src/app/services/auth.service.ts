import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Router } from '@angular/router';

@Injectable(
  {
    providedIn: 'root',
  }, //
)
export class AuthService {
  private apiUrl = 'http://localhost:3000/api/auth';

  constructor(
    private http: HttpClient,
    private router: Router,
  ) {}

  async signIn(email: string, password: string): Promise<any> {
    const response$ = this.http.post<any>(`${this.apiUrl}/signin`, { email, password });
    const data = await firstValueFrom(response$);

    // 1. Guardamos el token en localStorage inmediatamente
    if (data.session?.access_token) {
      localStorage.setItem('sb_token', data.session.access_token);
    }

    // 2. En lugar de confiar en el objeto de auth de Supabase, 
    // llamamos a tu endpoint "/me" que lee tu tabla "public.users" manual
    try {
      const dbUser = await this.getCurrentUser();
      
      if (dbUser) {
        // TRUCO DE DEPURACIÓN: Vamos a ver qué campos tiene tu tabla manual (como notifications_enabled)
        console.log('📊 [DEBUG DB USER] Datos reales de tu tabla public.users:', dbUser);
        
        // Leemos la columna role de tu tabla manual ('technician', 'user', etc.)
        const realRole = dbUser.role || 'user';
        console.log(`🔑 [DEBUG ROLE] Redirigiendo según rol de negocio: "${realRole}"`);

        localStorage.setItem('user_role', realRole);

        if (realRole === 'technician' || realRole === 'admin') {
          this.router.navigate(['/tech-tasks']);
        } else {
          this.router.navigate(['/home']);
        }
        
        return dbUser; // Devolvemos el usuario completo de la base de datos
      }
    } catch (err) {
      console.error('Error al obtener el perfil de la tabla pública tras el login:', err);
    }

    // Fallback de seguridad por si falla la consulta a la base de datos
    localStorage.setItem('user_role', 'user');
    this.router.navigate(['/home']);
    return data.user;
  }

  async getUserRole(): Promise<string> {
    // Reutiliza tu endpoint seguro que lee tu tabla manual
    const dbUser = await this.getCurrentUser();
    if (!dbUser) return 'guest';
    
    // Devolvemos el rol real de tu tabla
    return dbUser.role || 'user';
  }

  async signUp(email: string, password: string, name: string): Promise<any> {
    const response$ = this.http.post<any>(`${this.apiUrl}/signup`, { email, password, name });
    const data = await firstValueFrom(response$);

    if (data.session?.access_token) {
      localStorage.setItem('sb_token', data.session.access_token);
    }

    // Al registrarse un ciudadano nuevo, va directo a Home
    localStorage.setItem('user_role', 'user');
    this.router.navigate(['/home']);
    return data.user;
  }

  async getCurrentUser(): Promise<any> {
    const token = localStorage.getItem('sb_token');
    if (!token) return null;

    // Enviamos el token en las cabeceras HTTP de forma segura
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);

    try {
      const response$ = this.http.get<any>(`${this.apiUrl}/me`, { headers });
      return await firstValueFrom(response$);
    } catch (error) {
      this.logout(); // Si el token falló, limpiamos la sesión
      return null;
    }
  }

  /**
   * Método auxiliar útil para los Guards de rutas de Angular
   * Permite conocer el rol del usuario logueado actualmente
   */

  logout() {
    localStorage.removeItem('sb_token');
    localStorage.removeItem('user_role');
    this.router.navigate(['/']);
  }

  async loginWithGoogle(): Promise<any> {
    console.log('Login con Google temporalmente desactivado en el backend');
    alert('Para las pruebas del proyecto, por favor utiliza el inicio de sesión por correo.');
  }
}
