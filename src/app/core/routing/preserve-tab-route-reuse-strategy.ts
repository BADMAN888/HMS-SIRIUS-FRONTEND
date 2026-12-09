import { ActivatedRouteSnapshot, DetachedRouteHandle, RouteReuseStrategy } from '@angular/router';

export class PreserveTabRouteReuseStrategy implements RouteReuseStrategy {
  private readonly handles = new Map<string, DetachedRouteHandle>();

  clear(): void { this.handles.clear(); }

  shouldDetach(route: ActivatedRouteSnapshot): boolean {
    return route.data['preserveTabState'] === true;
  }

  store(route: ActivatedRouteSnapshot, handle: DetachedRouteHandle | null): void {
    const key = this.key(route);
    if (handle) this.handles.set(key, handle);
    else this.handles.delete(key);
  }

  shouldAttach(route: ActivatedRouteSnapshot): boolean {
    return this.handles.has(this.key(route));
  }

  retrieve(route: ActivatedRouteSnapshot): DetachedRouteHandle | null {
    return this.handles.get(this.key(route)) ?? null;
  }

  shouldReuseRoute(future: ActivatedRouteSnapshot, current: ActivatedRouteSnapshot): boolean {
    return future.routeConfig === current.routeConfig;
  }

  private key(route: ActivatedRouteSnapshot): string {
    const parentPath = route.pathFromRoot.slice(0, -1)
      .map(snapshot => snapshot.url.map(segment => segment.path).join('/'))
      .filter(Boolean)
      .join('/');
    const path = route.routeConfig?.path ?? '';
    return `${parentPath}/${path}`;
  }
}
