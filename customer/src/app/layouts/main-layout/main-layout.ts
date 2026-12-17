import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './main-layout.html',
})
export class MainLayoutComponent {
  readonly menuOpen = signal(false);

  toggleMenu(): void {
    const next = !this.menuOpen();
    this.menuOpen.set(next);
    // The mobile panel fills the screen, so stop the page behind it scrolling.
    document.body.style.overflow = next ? 'hidden' : 'auto';
  }

  closeMenu(): void {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    document.body.style.overflow = 'auto';
  }
}
