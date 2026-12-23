import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-companies-layout',
  standalone: true,
  imports: [RouterOutlet],
  template: '<router-outlet />'
})
export class CompaniesLayout {}
