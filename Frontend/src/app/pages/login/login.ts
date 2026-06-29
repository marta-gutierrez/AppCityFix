import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrls: ['./login.css'],
})
export class LoginComponent {
  loginForm: FormGroup;
  loading = false;
  errorMessage: string | null = null;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private authService: AuthService,
  ) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required]],
    });
  }

  async onSubmit() {
    if (this.loginForm.valid) {
      this.loading = true;
      this.errorMessage = null;

      try {
        const { email, password } = this.loginForm.value;
        await this.authService.signIn(email, password);

        const role = await this.authService.getUserRole();

        console.log('Rol de usuario detectado en login:', role);

        // Bifurcación de rutas según el rol
        if (role === 'technician') {
          this.router.navigate(['/tech-tasks']);
        } else {
          this.router.navigate(['/home']);
        }
      } catch (error: any) {
        console.error('Error en el login:', error);
        this.errorMessage =
          'Correo electrónico o contraseña incorrectos. Por favor, inténtalo de nuevo.';
      } finally {
        this.loading = false;
      }
    }
  }

  async onForgotPassword() {
    const emailControl = this.loginForm.get('email');
    this.errorMessage = null;

    if (!emailControl || emailControl.invalid || !emailControl.value) {
      this.errorMessage =
        'Introduce un correo válido en el formulario para poder enviarte el enlace de recuperación.';
      emailControl?.markAsTouched();
      return;
    }

    this.loading = true;
    try {
      const email = emailControl.value;
      await this.authService.sendPasswordResetEmail(email);
      alert(`Enlace enviado con éxito a ${email}. Revisa tu bandeja de entrada.`);
    } catch (error: any) {
      console.error('Error al solicitar recuperación:', error);
      this.errorMessage =
        'No se pudo enviar el correo de recuperación: ' + (error.message || 'Error del servidor');
    } finally {
      this.loading = false;
    }
  }

  async loginWithGoogle() {
    this.errorMessage = null;
    await this.authService.loginWithGoogle();
  }

  goToRegister() {
    this.router.navigate(['/register']);
  }
}
