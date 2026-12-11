import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { Task, TaskInput, TaskPriority, TaskService, TaskStatus } from '../../../core/services/task.service';

@Component({
  selector: 'app-tasks',
  standalone: true,
  imports: [FormsModule, RouterLink, RouterLinkActive],
  templateUrl: './task.component.html',
  styleUrl: './task.component.css'
})
export class TasksComponent implements OnInit {
  private auth = inject(AuthService);
  private api = inject(TaskService);

  currentUser = this.auth.currentUser;
  tasks = signal<Task[]>([]);
  loading = signal(false);
  error = signal('');

  showForm = signal(false);
  editingId = signal<number | null>(null);
  form: TaskInput = this.blank();

  search = signal('');
  statusFilter = signal<'all' | 'pending' | 'completed'>('all');
  priorityFilter = signal<'all' | TaskPriority>('all');
  readonly statusOptions: { label: string; value: 'all' | 'pending' | 'completed' }[] = [
    { label: 'All', value: 'all' },
    { label: 'Pending', value: 'pending' },
    { label: 'Done', value: 'completed' }
  ];

  counts = computed(() => {
    const t = this.tasks();
    return {
      total: t.length,
      pending: t.filter(x => x.status === 'pending').length,
      inProgress: t.filter(x => x.status === 'in-progress').length,
      completed: t.filter(x => x.status === 'completed').length
    };
  });

  filtered = computed(() => {
    const q = this.search().toLowerCase().trim();
    return this.tasks().filter(t =>
      (this.statusFilter() === 'all' || t.status === this.statusFilter()) &&
      (this.priorityFilter() === 'all' || t.priority === this.priorityFilter()) &&
      (!q || t.title.toLowerCase().includes(q) || (t.description ?? '').toLowerCase().includes(q))
    );
  });

  ngOnInit() {
    this.auth.getCurrentUser().subscribe({
      next: () => this.load(),
      error: () => this.load()
    });
  }

  logout() { this.auth.logout(); }

  private get userId(): number | null {
    return this.auth.currentUser()?.id ?? null;
  }

  load() {
    const userId = this.userId;
    if (userId === null) {
      this.error.set('Unable to load tasks: no authenticated user was found.');
      return;
    }
    this.loading.set(true);
    this.error.set('');

    if (this.auth.currentUser()?.role === 'admin') {
      this.api.getTasks().subscribe({
        next: response => {
          const tasks = (response.data ?? []).filter(task =>
            task.userId === userId || task.user?.id === userId
          );
          this.tasks.set(tasks);
          this.loading.set(false);
        },
        error: e => { this.error.set(this.explain('load tasks', e)); this.loading.set(false); }
      });
      return;
    }

    this.api.getAll(userId).subscribe({
      next: t => { this.tasks.set(t); this.loading.set(false); },
      error: e => { this.error.set(this.explain('load tasks', e)); this.loading.set(false); }
    });
  }

  openNew() { this.form = this.blank(); this.editingId.set(null); this.showForm.set(true); }

  edit(t: Task) {
    this.form = {
      title: t.title, description: t.description ?? '', status: t.status,
      priority: t.priority, dueDate: t.dueDate?.slice(0, 10) ?? ''
    };
    this.editingId.set(t.id);
    this.showForm.set(true);
  }

  cancel() { this.showForm.set(false); this.editingId.set(null); }

  save() {
    if (!this.form.title.trim()) { this.error.set('Enter a title before saving the task.'); return; }
    const userId = this.userId;
    if (userId === null) {
      this.error.set('Unable to save task: no authenticated user was found.');
      return;
    }
    const body: TaskInput = {
      ...this.form, title: this.form.title.trim(),
      description: this.form.description || null, dueDate: this.form.dueDate || null
    };
    const id = this.editingId();
    const isAdmin = this.auth.currentUser()?.role === 'admin';
    const bodyForApi: TaskInput = isAdmin && body.status === 'completed'
      ? { ...body, status: 'done' }
      : body;
    const req = id === null
      ? (isAdmin
        ? this.api.createTask({ ...bodyForApi, userId }).pipe(map(taskResponse => taskResponse.data!))
        : this.api.create(userId, body))
      : (isAdmin
        ? this.api.updateTask(id, bodyForApi).pipe(map(taskResponse => taskResponse.data!))
        : this.api.update(userId, id, body));
    req.subscribe({
      next: () => { this.cancel(); this.load(); },
      error: e => this.error.set(this.explain(id === null ? 'create task' : 'save changes', e))
    });
  }

  setStatus(t: Task, status: TaskStatus) {
    const userId = this.userId;
    if (userId === null) {
      this.error.set('Unable to update task: no authenticated user was found.');
      return;
    }
    const req = this.auth.currentUser()?.role === 'admin'
      ? this.api.updateTask(t.id, { status: status === 'completed' ? 'done' : status }).pipe(map(response => response.data!))
      : this.api.update(userId, t.id, { ...t, status });

    req.subscribe({
      next: () => this.load(),
      error: e => this.error.set(this.explain(status === 'completed' ? 'mark task done' : 'reopen task', e))
    });
  }

  remove(t: Task) {
    const userId = this.userId;
    if (userId === null) {
      this.error.set('Unable to delete task: no authenticated user was found.');
      return;
    }
    if (!confirm(`Delete "${t.title}"?`)) return;
    const req = this.auth.currentUser()?.role === 'admin'
      ? this.api.removeTask(t.id).pipe(map(() => undefined))
      : this.api.remove(userId, t.id);

    req.subscribe({
      next: () => {
        this.tasks.update(tasks => tasks.filter(task => task.id !== t.id));
        this.error.set('');
      },
      error: e => this.error.set(this.explain('delete task', e))
    });
  }

  statusLabel(status: TaskStatus): string {
    return status === 'completed' ? 'Done' : status === 'in-progress' ? 'In progress' : 'Pending';
  }

  private blank(): TaskInput {
    return { title: '', description: '', status: 'pending', priority: 'medium', dueDate: '' };
  }

  /** Turns an HTTP error into a message that says what actually went wrong. */
  private explain(action: string, e: HttpErrorResponse): string {
    const server = e.error?.error?.message || e.error?.message || e.error?.title ||
      (typeof e.error === 'string' ? e.error : '');
    const hint =
      e.status === 0 ? 'Cannot reach the server. Check apiUrl and CORS on the backend.' :
        e.status === 401 ? 'Not logged in or token expired. Log in again.' :
          e.status === 403 ? 'This account does not have permission for this task action. Log in with the account that owns the task or use the admin dashboard.' :
          e.status === 404 ? 'Endpoint not found. Check the API URL and route.' :
            e.status === 400 ? 'The server rejected the data.' :
              e.status >= 500 ? 'Server error. Check the backend logs.' : '';
    return `Could not ${action} (${e.status}). ${server || hint}`.trim();
  }
}
