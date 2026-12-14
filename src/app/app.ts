import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MatIconRegistry } from '@angular/material/icon';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  constructor() {
    // Los <mat-icon> usan la fuente «Material Symbols» que se carga en index.html.
    inject(MatIconRegistry).setDefaultFontSetClass('material-symbols-outlined');
  }
}
