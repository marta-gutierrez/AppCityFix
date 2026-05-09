import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { supabase } from '../../supabase';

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
  passwordMatch = true;

  constructor(private fb: FormBuilder, private router: Router) {
    this.registerForm = this.fb.group({
      name: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]]
    });

    this.registerForm.valueChanges.subscribe(() => {
    this.checkPasswords(); });
  }

async onSubmit() {
  if (this.registerForm.invalid || !this.passwordMatch) return;

  const { email, password } = this.registerForm.value;

  const { data, error } = await supabase.auth.signUp({
    email,
    password
  });


  if (error) {
    console.error(error.message);
    return;
  }

  console.log('Usuario creado:', data.user);

}
  goToLogin() {
  this.router.navigate(['']);
  }

  checkPasswords() {
  const password = this.registerForm.get('password')?.value;
  const confirm = this.registerForm.get('confirmPassword')?.value;

  this.passwordMatch = password === confirm;}
  }


