
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import {
  AdminService,
  AdminUser
} from '../../../core/services/admin.service';
import {
  TaskService,
  Task
} from '../../../core/services/task.service';

type AdminTab = 'overview' | 'tasks' | 'users';
type UserRoleFilter = 'all' | 'admin' | 'user';
type UserStateFilter = 'all' | 'active' | 'disabled';
type TaskStateFilter = 'all' | 'active' | 'disabled';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.css'
})
export class AdminDashboardComponent implements OnInit {
  authService = inject(AuthService);
  private adminService = inject(AdminService);
  private taskService = inject(TaskService);

  activeTab: AdminTab = 'overview';

  // USER DATA
  users: AdminUser[] = [];
  usersLoading = false;
  usersError = '';
  searchTerm = '';

  userRoleFilter: UserRoleFilter = 'all';
  userStateFilter: UserStateFilter = 'all';

  // TASK DATA
  tasks: Task[] = [];
  tasksLoading = false;
  tasksError = '';

  taskUserFilter = 'all';
  taskStateFilter: TaskStateFilter = 'all';
  taskStatusFilter = 'all';
  taskPriorityFilter = 'all';

  // CREATE TASK
  showCreateTask = false;
  creatingTask = false;
  createTaskError = '';

  newTask = {
    title: '',
    description: '',
    priority: 'medium' as 'high' | 'medium' | 'low',
    dueDate: '',
    userId: ''
  };

  // EDIT TASK
  showEditTask = false;
  editingTask = false;
  editTaskError = '';
  selectedTaskId: number | null = null;

  editTask = {
    title: '',
    description: '',
    priority: 'medium' as 'high' | 'medium' | 'low',
    dueDate: '',
    userId: ''
  };

  // ADD USER
  showAddUser = false;
  creatingUser = false;
  createUserError = '';

  newUser = {
    name: '',
    email: '',
    password: '',
    gender: '',
    age: ''
  };

  ngOnInit(): void {
    this.loadUsers();
    this.loadTasks();
  }

  setTab(tab: AdminTab): void {
    this.activeTab = tab;

    if (tab === 'users') {
      this.loadUsers();
    }

    if (tab === 'tasks' || tab === 'overview') {
      this.loadUsers();
      this.loadTasks();
    }
  }

  // TASK METHODS

 loadTasks(): void {
  this.tasksLoading = true;
  this.tasksError = '';

  this.taskService.getTasks().subscribe({
    next: (response) => {
      this.tasks = (response.data || []).sort(
        (a, b) => a.id - b.id
      );

      this.tasksLoading = false;
    },
    error: (error) => {
      this.tasksError =
        error.error?.error?.message ||
        error.error?.message ||
        'Failed to load tasks.';

      this.tasksLoading = false;
    }
  });
}

  get assignableUsers(): AdminUser[] {
  return this.users.filter(
    user => user.isActive
  );
 }

  toggleCreateTaskForm(): void {
    this.showCreateTask = !this.showCreateTask;
    this.createTaskError = '';

    if (!this.showCreateTask) {
      this.resetTaskForm();
    }
  }

  resetTaskForm(): void {
    this.newTask = {
      title: '',
      description: '',
      priority: 'medium',
      dueDate: '',
      userId: ''
    };
  }

  createTask(event: Event): void {
    event.preventDefault();
    this.createTaskError = '';

    const title = this.newTask.title.trim();
    const description = this.newTask.description.trim();
    const userId = Number(this.newTask.userId);
   

    if (title.length < 2) {
      this.createTaskError =
        'Task title must be at least 2 characters.';
      return;
    }

    if (!this.newTask.userId || !Number.isInteger(userId)) {
      this.createTaskError =
        'Please select a user to assign this task.';
      return;
    }

    if (!this.assignableUsers.some(user => user.id === userId)) {
      this.createTaskError =
        'Please select a valid active user.';
      return;
    }

    this.creatingTask = true;

    this.taskService.createTask({
      title,
      description,
      priority: this.newTask.priority,
      dueDate: this.newTask.dueDate || null,
      userId
    }).subscribe({
      next: () => {
        this.creatingTask = false;
        this.showCreateTask = false;
        this.createTaskError = '';

        this.resetTaskForm();
        this.loadTasks();
      },
      error: (error) => {
        this.createTaskError =
          error.error?.error?.message ||
          error.error?.message ||
          'Failed to create task.';

        this.creatingTask = false;
      }
    });
  }

  // TASK ACTIONS

  markTaskDone(task: Task): void {
    if (task.status === 'done' || task.isDisabled) {
      return;
    }

    this.taskService.updateTask(task.id, {
      status: 'done'
    }).subscribe({
      next: () => {
        this.loadTasks();
      },
      error: (error) => {
        this.tasksError =
          error.error?.error?.message ||
          error.error?.message ||
          'Failed to mark task as done.';
      }
    });
  }

  reopenTask(task: Task): void {
    if (task.status !== 'done' || task.isDisabled) {
      return;
    }

    this.taskService.updateTask(task.id, {
      status: 'pending'
    }).subscribe({
      next: () => {
        this.loadTasks();
      },
      error: (error) => {
        this.tasksError =
          error.error?.error?.message ||
          error.error?.message ||
          'Failed to reopen task.';
      }
    });
  }

  openEditTask(task: Task): void {
    this.selectedTaskId = task.id;

    this.editTask = {
      title: task.title,
      description: task.description || '',
      priority: task.priority,
      dueDate: task.dueDate
        ? task.dueDate.substring(0, 10)
        : '',
      userId: String(task.userId)
    };

    this.editTaskError = '';
    this.showEditTask = true;
  }

  closeEditTask(): void {
    this.showEditTask = false;
    this.selectedTaskId = null;
    this.editTaskError = '';

    this.editTask = {
      title: '',
      description: '',
      priority: 'medium',
      dueDate: '',
      userId: ''
    };
  }

  saveTask(event: Event): void {
    event.preventDefault();

    if (this.selectedTaskId === null) {
      return;
    }

    const title = this.editTask.title.trim();
    const userId = Number(this.editTask.userId);

    if (title.length < 2) {
      this.editTaskError =
        'Task title must be at least 2 characters.';
      return;
    }

    if (
      !this.editTask.userId ||
      !this.assignableUsers.some(user => user.id === userId)
    ) {
      this.editTaskError =
        'Please select a valid active user.';
      return;
    }

    this.editingTask = true;
    this.editTaskError = '';

    this.taskService.updateTask(this.selectedTaskId, {
      title,
      description: this.editTask.description.trim(),
      priority: this.editTask.priority,
      dueDate: this.editTask.dueDate || null,
      userId
    }).subscribe({
      next: () => {
        this.editingTask = false;
        this.closeEditTask();
        this.loadTasks();
      },
      error: (error) => {
        this.editTaskError =
          error.error?.error?.message ||
          error.error?.message ||
          'Failed to update task.';

        this.editingTask = false;
      }
    });
  }

  toggleTaskDisabled(task: Task): void {
    this.taskService.toggleDisabled(task.id, !task.isDisabled).subscribe({
      next: () => {
        this.loadTasks();
      },
      error: (error) => {
        this.tasksError =
          error.error?.error?.message ||
          error.error?.message ||
          'Failed to update task status.';
      }
    });
  }

  // TASK STATISTICS

  get totalTasks(): number {
    return this.tasks.length;
  }

  get pendingTasks(): number {
    return this.tasks.filter(
      task => task.status === 'pending'
    ).length;
  }

  get completedTasks(): number {
    return this.tasks.filter(
      task => task.status === 'done'
    ).length;
  }

  get disabledTasks(): number {
    return this.tasks.filter(
      task => task.isDisabled
    ).length;
  }

  isTaskOwnerDisabled(task: Task): boolean {
    return task.user?.isActive === false;
  }

  // ALL REGISTERED USERS FOR TASK FILTER
  get taskUsers(): { id: number; name: string }[] {
    return this.users.map(user => ({
      id: user.id,
      name: user.name
    }));
  }

  get filteredTasks(): Task[] {
    return this.tasks.filter(task => {
      const matchesUser =
        this.taskUserFilter === 'all' ||
        String(task.userId) === this.taskUserFilter;

      const matchesState =
        this.taskStateFilter === 'all' ||
        (this.taskStateFilter === 'active' && !task.isDisabled) ||
        (this.taskStateFilter === 'disabled' && task.isDisabled);

      const matchesStatus =
        this.taskStatusFilter === 'all' ||
        task.status === this.taskStatusFilter;

      const matchesPriority =
        this.taskPriorityFilter === 'all' ||
        task.priority === this.taskPriorityFilter;

      return matchesUser &&
        matchesState &&
        matchesStatus &&
        matchesPriority;
    });
  }

  updateTaskUserFilter(event: Event): void {
    this.taskUserFilter =
      (event.target as HTMLSelectElement).value;
  }

  updateTaskStateFilter(event: Event): void {
    this.taskStateFilter =
      (event.target as HTMLSelectElement).value as TaskStateFilter;
  }

  updateTaskStatusFilter(event: Event): void {
    this.taskStatusFilter =
      (event.target as HTMLSelectElement).value;
  }

  updateTaskPriorityFilter(event: Event): void {
    this.taskPriorityFilter =
      (event.target as HTMLSelectElement).value;
  }

  // USER METHODS

  toggleAddUserForm(): void {
    this.showAddUser = !this.showAddUser;
    this.createUserError = '';

    if (!this.showAddUser) {
      this.newUser = {
        name: '',
        email: '',
        password: '',
        gender: '',
        age: ''
      };
    }
  }

  createUser(event: Event): void {
    event.preventDefault();
    this.createUserError = '';

    const name = this.newUser.name.trim();
    const email = this.newUser.email.trim();
    const password = this.newUser.password;
    const gender = this.newUser.gender;
    const ageValue = this.newUser.age.trim();
    const age = ageValue ? Number(ageValue) : undefined;

    if (name.length < 2) {
      this.createUserError =
        'Name must be at least 2 characters.';
      return;
    }

    if (!email) {
      this.createUserError = 'Email address is required.';
      return;
    }

    if (!gender) {
      this.createUserError = 'Please select a gender.';
      return;
    }

    if (
      password.length < 8 ||
      !/[A-Za-z]/.test(password) ||
      !/\d/.test(password)
    ) {
      this.createUserError =
        'Password must be at least 8 characters and contain a letter and number.';
      return;
    }

    if (
      ageValue &&
      (!Number.isInteger(age) || age! < 13 || age! > 120)
    ) {
      this.createUserError =
        'Age must be between 13 and 120.';
      return;
    }

    this.creatingUser = true;

    this.adminService.createUser({
      name,
      email,
      password,
      gender,
      ...(age !== undefined ? { age } : {})
    }).subscribe({
      next: (response) => {
        this.users = [response.data, ...this.users];

        this.newUser = {
          name: '',
          email: '',
          password: '',
          gender: '',
          age: ''
        };

        this.showAddUser = false;
        this.creatingUser = false;
        this.createUserError = '';
      },
      error: (error) => {
        this.createUserError =
          error.error?.error?.message ||
          error.error?.message ||
          'Failed to create user.';

        this.creatingUser = false;
      }
    });
  }

  loadUsers(): void {
    this.usersLoading = true;
    this.usersError = '';

    this.adminService.getUsers().subscribe({
      next: (response) => {
        this.users = response.data || [];
        this.usersLoading = false;
      },
      error: (error) => {
        this.usersError =
          error.error?.error?.message ||
          'Failed to load users.';

        this.usersLoading = false;
      }
    });
  }

  updateSearch(event: Event): void {
    this.searchTerm =
      (event.target as HTMLInputElement).value;
  }

  get filteredUsers(): AdminUser[] {
    return this.users.filter(user => {
      const term = this.searchTerm.toLowerCase();

      const matchesSearch =
        user.name.toLowerCase().includes(term) ||
        user.email.toLowerCase().includes(term);

      const matchesRole =
        this.userRoleFilter === 'all' ||
        user.role === this.userRoleFilter;

      const matchesState =
        this.userStateFilter === 'all' ||
        (this.userStateFilter === 'active' && user.isActive) ||
        (this.userStateFilter === 'disabled' && !user.isActive);

      return matchesSearch && matchesRole && matchesState;
    });
  }

  get totalAdmins(): number {
    return this.users.filter(
      user => user.role === 'admin'
    ).length;
  }

  get totalRegularUsers(): number {
    return this.users.filter(
      user => user.role === 'user'
    ).length;
  }

  isCurrentUser(user: AdminUser): boolean {
    return user.id === this.authService.currentUser()?.id;
  }

  changeRole(user: AdminUser, event: Event): void {
    const role =
      (event.target as HTMLSelectElement).value as 'admin' | 'user';

    if (user.role === role) {
      return;
    }

    this.usersError = '';

    this.adminService.changeUserRole(user.id, role).subscribe({
      next: (response) => {
        this.users = this.users.map(item =>
          item.id === user.id ? response.data : item
        );
      },
      error: (error) => {
        this.usersError =
          error.error?.error?.message ||
          'Failed to change user role.';

        this.loadUsers();
      }
    });
  }

  toggleUserStatus(user: AdminUser): void {
    this.usersError = '';

    this.adminService.updateUserStatus(
      user.id,
      !user.isActive
    ).subscribe({
      next: (response) => {
        this.users = this.users.map(item =>
          item.id === user.id ? response.data : item
        );
      },
      error: (error) => {
        this.usersError =
          error.error?.error?.message ||
          'Failed to update account status.';
      }
    });
  }

  logout(): void {
    this.authService.logout();
  }
}
