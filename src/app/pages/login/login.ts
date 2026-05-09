import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { supabase } from '../../supabase';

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

  constructor(private fb: FormBuilder, private router: Router) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required]]
    });}


async onSubmit() {
  if (this.loginForm.invalid) return;

  const { email, password } = this.loginForm.value;

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    console.error(error.message);
    return;
  }

  console.log('Usuario logueado:', data.user);
}

async loginWithGoogle() {
  await supabase.auth.signInWithOAuth({
    provider: 'google'
  });
}

  goToRegister() {
  this.router.navigate(['/register']);}

  goToMain() {
    this.router.navigate(['/home']);
  }
}