import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from './auth.service';


export type TaskStatus = 'pending' | 'in-progress' | 'completed' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface TaskOwner {
  id: number;
  name: string;
  email?: string;
  isActive?: boolean;
}

export interface Task {
  id: number;
  userId?: number;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: string | null;
  createdAt?: string;
  isDisabled?: boolean;
  user?: TaskOwner;
}

export interface TaskInput {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
}

export interface AdminTaskInput extends TaskInput {
  userId: number;
}

@Injectable({ providedIn: 'root' })
export class TaskService {
  private http = inject(HttpClient);
  private readonly adminTasksUrl = `${environment.apiUrl}/tasks`;

  private base(userId: number): string {
    return `${environment.apiUrl}/users/${userId}/tasks`;
  }

  getAll(userId: number): Observable<Task[]> {
    return this.http.get<ApiResponse<Task[]>>(this.base(userId)).pipe(map(r => r.data ?? []));
  }

  getTasks(): Observable<ApiResponse<Task[]>> {
    return this.http.get<ApiResponse<Task[]>>(this.adminTasksUrl);
  }

  createTask(task: AdminTaskInput): Observable<ApiResponse<Task>> {
    return this.http.post<ApiResponse<Task>>(this.adminTasksUrl, task);
  }

  updateTask(taskId: number, task: Partial<Task>): Observable<ApiResponse<Task>> {
    return this.http.put<ApiResponse<Task>>(`${this.adminTasksUrl}/${taskId}`, task);
  }

  removeTask(taskId: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.adminTasksUrl}/${taskId}`);
  }

  toggleDisabled(taskId: number, isDisabled: boolean): Observable<ApiResponse<Task>> {
    return this.updateTask(taskId, { isDisabled });
  }

  create(userId: number, task: TaskInput): Observable<Task> {
    return this.http.post<ApiResponse<Task>>(this.base(userId), task).pipe(map(r => r.data!));
  }

  update(userId: number, taskId: number, task: TaskInput): Observable<Task> {
    return this.http
      .put<ApiResponse<Task>>(`${this.base(userId)}/${taskId}`, task)
      .pipe(map(r => r.data!));
  }

  remove(userId: number, taskId: number): Observable<void> {
    return this.http
      .delete<ApiResponse<null>>(`${this.base(userId)}/${taskId}`)
      .pipe(map(() => undefined));
  }
  
}