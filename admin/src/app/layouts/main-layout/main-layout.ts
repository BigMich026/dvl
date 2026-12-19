import { NgClass } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ROLE_LABELS } from '../../shared/models/auth.model';
import { AuthService } from '../../shared/services/auth.service';

interface NavItem {
  label: string;
  path: string;
  icon: string; // SVG path data, 24x24 viewBox
}

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgClass],
  templateUrl: './main-layout.html',
})
export class MainLayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly sidebarOpen = signal(false);

  readonly nav: NavItem[] = [
    {
      label: 'Dashboard',
      path: '/dashboard',
      icon: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
    },
    {
      label: 'Deliveries',
      path: '/deliveries',
      icon: 'M21 8l-9-5-9 5v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8',
    },
    // Hidden for now — re-enable when invites and audit log are needed again.
    // {
    //   label: 'Invites',
    //   path: '/invites',
    //   icon: 'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM19 8v6M22 11h-6',
    // },
    // {
    //   label: 'Audit log',
    //   path: '/audit',
    //   icon: 'M9 12h6M9 16h6M9 8h6M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z',
    // },
  ];

  readonly user = computed(() => {
    const sessionUser = this.auth.user();
    const email = sessionUser?.email ?? '';
    return {
      email,
      initials: email.slice(0, 2).toUpperCase() || 'DV',
      roleLabel: sessionUser ? ROLE_LABELS[sessionUser.role] : '',
    };
  });

  toggleSidebar(): void {
    const next = !this.sidebarOpen();
    this.sidebarOpen.set(next);
    // The mobile drawer covers the page, so stop the background from scrolling.
    document.body.style.overflow = next ? 'hidden' : 'auto';
  }

  closeSidebar(): void {
    if (!this.sidebarOpen()) return;
    this.sidebarOpen.set(false);
    document.body.style.overflow = 'auto';
  }

  logout(): void {
    this.closeSidebar();
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
