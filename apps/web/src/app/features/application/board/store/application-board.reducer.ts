import { createFeature, createReducer, on } from '@ngrx/store';
import { ApplicationDto } from '@vacancy-tracker/core';
import {
  ApplicationBoardApiActions,
  ApplicationBoardPageActions,
} from './application-board.actions';

export type ApplicationBoardState = {
  items: ApplicationDto[];
  loading: boolean;
};

const initialState: ApplicationBoardState = {
  items: [],
  loading: false,
};

export const applicationBoardFeature = createFeature({
  name: 'applicationBoard',
  reducer: createReducer(
    initialState,
    on(
      ApplicationBoardPageActions.opened,
      (state): ApplicationBoardState => ({ ...state, loading: true }),
    ),
    on(
      ApplicationBoardPageActions.statusChangeRequested,
      (state, { id, change }): ApplicationBoardState => {
        const moved = state.items.find((item) => item.id === id);

        if (!moved) {
          return state;
        }

        return {
          ...state,
          items: [
            { ...moved, status: change.status },
            ...state.items.filter((item) => item.id !== id),
          ],
        };
      },
    ),
    on(
      ApplicationBoardApiActions.loadSuccess,
      (state, { items }): ApplicationBoardState => ({ ...state, items, loading: false }),
    ),
    on(
      ApplicationBoardApiActions.loadFailure,
      (state): ApplicationBoardState => ({ ...state, loading: false }),
    ),
    on(
      ApplicationBoardApiActions.statusChangeSuccess,
      (state, { application }): ApplicationBoardState => ({
        ...state,
        items: state.items.map((item) => (item.id === application.id ? application : item)),
      }),
    ),
    on(
      ApplicationBoardApiActions.statusChangeFailure,
      (state): ApplicationBoardState => ({ ...state, loading: true }),
    ),
  ),
});
