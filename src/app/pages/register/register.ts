import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './register.html',
  styleUrls: ['./register.css']
})
export class RegisterComponent {

  registerForm: FormGroup;
  loading = false;

  constructor(private fb: FormBuilder, private router: Router, private authService: AuthService) {
    this.registerForm = this.fb.group({
      name: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]]
    });

  }

async onSubmit() {

  if (
    this.registerForm.invalid ||
    !this.passwordMatch
  ) return;

  this.loading = true;

  const {
    name,
    email,
    password
  } = this.registerForm.value;

  try {

    const user =
      await this.authService.signUp(
        email,
        password,
        name
      );

    console.log('Usuario creado:', user);

    this.router.navigate(['/home']);

  } catch (error: any) {

    console.error(error.message);

  } finally {
    this.loading = false;
  }
}

get passwordMatch(): boolean {

  const password =
    this.registerForm.get('password')?.value;

  const confirm =
    this.registerForm.get('confirmPassword')?.value;

  if (!password || !confirm) {
    return true;
  }

  return password === confirm;
}

  goToLogin() {
  this.router.navigate(['']);
  }

  }


