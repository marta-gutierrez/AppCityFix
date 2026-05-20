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

  if (this.loginForm.invalid) return;

  this.loading = true;

  const { email, password } =
    this.loginForm.value;

  try {

    const user =
      await this.authService.signIn(
        email,
        password
      );

    console.log('Usuario logueado:', user);

    this.router.navigate(['/home']);

  } catch (error: any) {

    console.error(error.message);

  } finally {
    this.loading = false;
  }
}

async loginWithGoogle() {
  await this.authService.loginWithGoogle();
}

  goToRegister() {
  this.router.navigate(['/register']);}

  goToMain() {
    this.router.navigate(['/home']);
  }
}