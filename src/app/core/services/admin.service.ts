import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AdminUser {
    id: number;
    name: string;
    email: string;
    role: 'admin' | 'user';
    isActive: boolean;
    gender?: string;
    age?: number;
    createdAt: string;
    updatedAt?: string;
}

export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
}

export interface UsersResponse {
    success: boolean;
    data: AdminUser[];
    meta: PaginationMeta;
}

export interface UserResponse {
    success: boolean;
    message?: string;
    data: AdminUser;
}

@Injectable({
    providedIn: 'root'
})
export class AdminService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/users`;

    getUsers(page = 1, limit = 100): Observable<UsersResponse> {
        const params = new HttpParams()
            .set('page', page)
            .set('limit', limit)
            .set('sort', 'createdAt')
            .set('order', 'DESC');

        return this.http.get<UsersResponse>(this.apiUrl, { params });
    }

    changeUserRole(
        id: number,
        role: 'admin' | 'user'
    ): Observable<UserResponse> {
        return this.http.put<UserResponse>(
            `${this.apiUrl}/${id}/role`,
            { role }
        );
    }

    updateUserStatus(
        id: number,
        isActive: boolean
    ): Observable<UserResponse> {
        return this.http.put<UserResponse>(
            `${this.apiUrl}/${id}`,
            { isActive }
        );
    }

    createUser(data: {
        name: string;
        email: string;
        password: string;
        gender: string;
        age?: number;
    }): Observable<UserResponse> {
        return this.http.post<UserResponse>(this.apiUrl, data);
    }
}
