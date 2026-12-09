import { Component, computed, inject, Signal, TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, ROUTER_OUTLET_DATA } from '@angular/router';

type OutletTemplates = Record<string, TemplateRef<unknown>>;

@Component({
  standalone: true,
  imports: [NgTemplateOutlet],
  template: '<ng-container [ngTemplateOutlet]="template()" />'
})
export class TemplateRouteOutlet {
  private readonly route = inject(ActivatedRoute);
  private readonly templates = inject(ROUTER_OUTLET_DATA) as Signal<OutletTemplates | undefined>;
  readonly template = computed(() => {
    const key = this.route.snapshot.data['templateKey'] as string;
    return this.templates()?.[key] ?? null;
  });
}
