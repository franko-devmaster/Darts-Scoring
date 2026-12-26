import { inject, Injectable } from '@angular/core';
import { FlechettesDb, Result } from './flechettes-db';

@Injectable({ providedIn: 'root' })
export class ResultRepository {
  private readonly db = inject(FlechettesDb);

  all(): Promise<Result[]> {
    return this.db.results.toArray();
  }
}
