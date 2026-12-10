import { HttpClient, HttpParams } from '@angular/common/http';
import { EMPTY, Observable, defer, expand, reduce } from 'rxjs';

const PAGE_SIZE = 200;

export function fetchAllPages<T>(http: HttpClient, url: string, baseParams = new HttpParams()): Observable<T[]> {
  return defer(() => {
    let page = 0;
    const fetchPage = (pageNumber: number) => http.get<T[]>(url, {
      params: baseParams.set('page', pageNumber).set('size', PAGE_SIZE)
    });

    return fetchPage(page).pipe(
      expand(items => items.length < PAGE_SIZE ? EMPTY : fetchPage(++page)),
      reduce((all, items) => all.concat(items), [] as T[])
    );
  });
}
