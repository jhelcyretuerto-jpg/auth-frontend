import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
    AbstractControl,
    ReactiveFormsModule,
    FormBuilder,
    ValidationErrors,
    Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';


@Component({
    selector: 'app-register',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, RouterLink],
    templateUrl: './register.component.html'
})
export class RegisterComponent implements OnInit {
    private fb = inject(FormBuilder);
    private authService = inject(AuthService);
    private router = inject(Router);


    successMessage: string | null = null;


    registerForm = this.fb.group({
        name: ['', [Validators.required, Validators.minLength(2)]],
        email: ['', [Validators.required, Validators.email]],
        password: ['', [
            Validators.required,
            Validators.minLength(8),
            Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d)/)

        ]],
        confirmPassword: ['', Validators.required],
        gender: ['', Validators.required],
        age: [null, [Validators.min(13), Validators.max(120)]]
    }, { validators: this.passwordsMatch });



    isLoading = this.authService.isLoading;
    error = this.authService.error;

    ngOnInit(): void {
        this.authService.clearError();
    }


    onSubmit(): void {
        if (this.registerForm.invalid) {
            this.registerForm.markAllAsTouched();
            return;


        }




        const { name, email, password, age, gender } = this.registerForm.value;

        this.authService.register({
            name: name!,
            email: email!,
            password: password!,
            age: age ?? undefined,
            gender: gender || undefined
        })
            .subscribe({
                next: (response) => {
                    this.successMessage = response.message;
                    this.registerForm.reset();
                },
                error: (error) => {
                    console.error('Registration failed:', error);
                }
            });
    }



    get f() {
        return this.registerForm.controls;
    }

    private passwordsMatch(control: AbstractControl): ValidationErrors | null {
        const password = control.get('password')?.value;
        const confirmPassword = control.get('confirmPassword')?.value;

        return password && confirmPassword && password !== confirmPassword
            ? { passwordsMismatch: true }
            : null;
    }
}
