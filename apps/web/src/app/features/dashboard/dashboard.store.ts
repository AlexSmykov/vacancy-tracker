import { DashboardDto, DashboardRequestDto, Source } from '@vacancy-tracker/core';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import { computed, inject } from '@angular/core';
import { DASHBOARD_ALL_TIME } from './dashboard.consts';
import { DashboardPeriod } from './dashboard.type';
import { calculateAsPercent, getTimeZone, toDashboardFilters } from './dashboard.utils';
import { DashboardApiService } from '../../core/api/dashboard/dashboard-api.service';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, EMPTY, pipe, switchMap, tap } from 'rxjs';

type DashboardState = {
  period: DashboardPeriod;
  sourceCodes: Source[];
  dashboard: DashboardDto | null;
  loading: boolean;
  failed: boolean;
};

const initialState: DashboardState = {
  period: DASHBOARD_ALL_TIME,
  sourceCodes: [],
  dashboard: null,
  loading: false,
  failed: false,
};

export const DashboardStore = signalStore(
  withState(initialState),
  withComputed(({ period, sourceCodes, dashboard }) => {
    return {
      request: computed<DashboardRequestDto>(() => {
        return {
          filters: toDashboardFilters(period(), sourceCodes()),
          timeZone: getTimeZone(),
        };
      }),
      appliedPercent: computed(() => {
        const data = dashboard();

        return data ? calculateAsPercent(data.funnel.applied, data.total) : null;
      }),
      interviewPercent: computed(() => {
        const data = dashboard();

        return data ? calculateAsPercent(data.funnel.interview, data.funnel.applied) : null;
      }),
      offerPercent: computed(() => {
        const data = dashboard();

        return data ? calculateAsPercent(data.funnel.offer, data.funnel.interview) : null;
      }),
    };
  }),
  withMethods((store, dashboardApiService = inject(DashboardApiService)) => {
    const load = rxMethod<DashboardRequestDto>(
      pipe(
        tap(() => patchState(store, { loading: true, failed: false })),
        switchMap((request) =>
          dashboardApiService.search(request).pipe(
            tap((dashboard) => patchState(store, { dashboard, loading: false })),
            catchError(() => {
              patchState(store, { loading: false, failed: true });

              return EMPTY;
            }),
          ),
        ),
      ),
    );

    return {
      load,
      reload(): void {
        load(store.request());
      },
      setPeriod(period: DashboardPeriod): void {
        patchState(store, { period });
      },
      toggleSource(sourceCode: Source): void {
        patchState(store, ({ sourceCodes }) => ({
          sourceCodes: sourceCodes.includes(sourceCode)
            ? sourceCodes.filter((code) => code !== sourceCode)
            : [...sourceCodes, sourceCode],
        }));
      },
      clearSources(): void {
        patchState(store, { sourceCodes: [] });
      },
    };
  }),
  withHooks({
    onInit({ load, request }) {
      load(request);
    },
  }),
);
