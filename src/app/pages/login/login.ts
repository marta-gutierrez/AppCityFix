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
  styleUrls: ['./login.css']
})
export class LoginComponent {

  loginForm: FormGroup;
  loading = false;

  constructor(private fb: FormBuilder, private router: Router, private authService: AuthService) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required]]
    });}


async onSubmit() {
  if (this.loginForm.valid) {
    try {
      const { email, password } = this.loginForm.value;
      
      // El servicio valida las credenciales, guarda el token y redirige al panel correcto
      await this.authService.signIn(email, password);
      
      
    } catch (error) {
      console.error('Error en el login:', error);
      // Aquí puedes gestionar tu alerta visual de "Credenciales incorrectas"
    }
  }
}

async loginWithGoogle() {
  await this.authService.loginWithGoogle();
}

  goToRegister() {
  this.router.navigate(['/register']);}

}