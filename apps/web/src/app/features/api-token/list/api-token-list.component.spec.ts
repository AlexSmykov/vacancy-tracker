import { Clipboard } from '@angular/cdk/clipboard';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatTableHarness } from '@angular/material/table/testing';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { ApiTokenDto, ApiTokenFirstDto } from '@vacancy-tracker/core';
import { NotificationService } from '../../../core/services/notification.service';
import ApiTokenListComponent from './api-token-list.component';
import { ApiTokenListPageActions } from './store/api-token-list.actions';
import { apiTokenListFeature, ApiTokenListState } from './store/api-token-list.reducer';

const usedToken: ApiTokenDto = {
  id: 'api-token-1',
  name: 'Claude',
  lastUsedAt: Date.UTC(2026, 11, 12, 10),
  createdAt: Date.UTC(2026, 11, 1, 10),
};

const newToken: ApiTokenDto = {
  id: 'api-token-2',
  name: 'Import script',
  lastUsedAt: null,
  createdAt: Date.UTC(2026, 11, 12, 10),
};

const createdToken: ApiTokenFirstDto = { ...newToken, token: 'vt_token' };

const state: ApiTokenListState = {
  items: [newToken, usedToken],
  createdToken: null,
  loading: false,
};

describe('ApiTokenListComponent', () => {
  const clipboardMock = { copy: vi.fn() };
  const notificationServiceMock = { showSuccess: vi.fn(), showError: vi.fn() };
  const scrollIntoViewMock = vi.fn();
  let fixture: ComponentFixture<ApiTokenListComponent>;
  let loader: HarnessLoader;
  let store: MockStore;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function getButton(text: string): HTMLButtonElement | undefined {
    return Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find((button) =>
      button.textContent?.trim().endsWith(text),
    );
  }

  function getToken(): string | undefined {
    return getElement().querySelector('.created-token .value')?.textContent?.trim();
  }

  function clickCopy(selector: string): void {
    getElement().querySelector<HTMLButtonElement>(`${selector} button[matButton]`)?.click();
  }

  function getTokenToggle(label: string): HTMLButtonElement | null {
    return getElement().querySelector<HTMLButtonElement>(`[aria-label="${label}"]`);
  }

  function getDeleteButtons(): HTMLButtonElement[] {
    return Array.from(getElement().querySelectorAll<HTMLButtonElement>('button.delete'));
  }

  async function setState(changes: Partial<ApiTokenListState>): Promise<void> {
    store.setState({ [apiTokenListFeature.name]: { ...state, ...changes } });
    await fixture.whenStable();
  }

  beforeEach(async () => {
    clipboardMock.copy.mockReset().mockReturnValue(true);
    notificationServiceMock.showSuccess.mockReset();
    notificationServiceMock.showError.mockReset();
    scrollIntoViewMock.mockReset();
    Element.prototype.scrollIntoView = scrollIntoViewMock;

    await TestBed.configureTestingModule({
      imports: [ApiTokenListComponent],
      providers: [
        provideMockStore({ initialState: { [apiTokenListFeature.name]: state } }),
        { provide: Clipboard, useValue: clipboardMock },
        { provide: NotificationService, useValue: notificationServiceMock },
      ],
    }).compileComponents();

    store = TestBed.inject(MockStore);
    vi.spyOn(store, 'dispatch');

    fixture = TestBed.createComponent(ApiTokenListComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);

    await fixture.whenStable();
  });

  it('asks for the list when the page opens', () => {
    expect(store.dispatch).toHaveBeenCalledTimes(1);
    expect(store.dispatch).toHaveBeenCalledWith(ApiTokenListPageActions.opened());
  });

  it('shows the tokens with the dates of creation and last use', async () => {
    const table = await loader.getHarness(MatTableHarness);
    const rows = await table.getCellTextByIndex();

    expect(rows.map((cells) => cells.slice(0, 3))).toEqual([
      ['Import script', 'Dec 12, 2026', 'Never'],
      ['Claude', 'Dec 1, 2026', expect.stringContaining('Dec 12, 2026')],
    ]);
  });

  it('names the token in the label of the delete button', () => {
    expect(getDeleteButtons().map((button) => button.getAttribute('aria-label'))).toEqual([
      'Delete token Import script',
      'Delete token Claude',
    ]);
  });

  it('says that the list is empty', async () => {
    await setState({ items: [] });

    expect(getElement().querySelector('.empty')?.textContent?.trim()).toBe('No tokens yet');
  });

  it('shows the progress bar and blocks deleting while loading', async () => {
    await setState({ loading: true });

    expect(getElement().querySelector('mat-progress-bar')).not.toBeNull();
    expect(getDeleteButtons().every((button) => button.disabled)).toBe(true);
  });

  it('does not show the token value until a token is created', () => {
    expect(getElement().querySelector('.created')).toBeNull();
  });

  it('puts the created token between the guide and the table', async () => {
    await setState({ createdToken });

    const blocks = Array.from(getElement().querySelectorAll(':scope > .content > *'), (block) =>
      block.tagName.toLowerCase(),
    );

    expect(blocks).toEqual(['vt-api-token-list-mcp-guide', 'section', 'div']);
  });

  it('scrolls to the created token so that it is not missed', async () => {
    expect(scrollIntoViewMock).not.toHaveBeenCalled();

    await setState({ createdToken });

    expect(scrollIntoViewMock.mock.contexts[0]).toBe(getElement().querySelector('.created'));
  });

  it('scrolls again when another token is created', async () => {
    await setState({ createdToken });
    scrollIntoViewMock.mockClear();

    await setState({ createdToken: { ...createdToken, id: 'api-token-3', token: 'vt_other' } });

    expect(scrollIntoViewMock).toHaveBeenCalledTimes(1);
  });

  it('hides the value of the created token behind the mask', async () => {
    await setState({ createdToken });

    expect(getElement().querySelector('.created-title')?.textContent).toContain('Import script');
    expect(getElement().querySelector('.created')?.textContent).not.toContain('vt_token');
    expect(getToken()).toMatch(/^•+$/);
  });

  it('shows and hides the value of the created token on demand', async () => {
    await setState({ createdToken });

    getTokenToggle('Show token')?.click();
    await fixture.whenStable();

    expect(getToken()).toBe('vt_token');

    getTokenToggle('Hide token')?.click();
    await fixture.whenStable();

    expect(getToken()).toMatch(/^•+$/);
  });

  it('hides the value again when another token is created', async () => {
    await setState({ createdToken });
    getTokenToggle('Show token')?.click();
    await fixture.whenStable();

    await setState({ createdToken: { ...createdToken, id: 'api-token-3', token: 'vt_other' } });

    expect(getToken()).toMatch(/^•+$/);
  });

  it('copies the real token while it is hidden and tells about it', async () => {
    await setState({ createdToken });

    clickCopy('.created-token');

    expect(clipboardMock.copy).toHaveBeenCalledWith('vt_token');
    expect(notificationServiceMock.showSuccess).toHaveBeenCalledWith('Token copied');
  });

  it('tells when the token could not be copied', async () => {
    clipboardMock.copy.mockReturnValue(false);
    await setState({ createdToken });

    clickCopy('.created-token');

    expect(notificationServiceMock.showSuccess).not.toHaveBeenCalled();
    expect(notificationServiceMock.showError).toHaveBeenCalled();
  });

  it('tells about connecting an AI assistant before any token is created', async () => {
    await setState({ items: [] });

    expect(getElement().querySelector('vt-api-token-list-mcp-guide')?.textContent).toContain(
      'Connect an AI assistant',
    );
  });

  it('asks to forget the created token when it is closed', async () => {
    await setState({ createdToken });

    getElement().querySelector<HTMLButtonElement>('[aria-label="Close"]')?.click();

    expect(store.dispatch).toHaveBeenLastCalledWith(ApiTokenListPageActions.createdTokenClosed());
  });

  it('sends the name typed in the dialog', async () => {
    getButton('New token')?.click();
    await fixture.whenStable();

    const input = document.querySelector('mat-dialog-container input') as HTMLInputElement;
    input.value = 'Cursor';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    getButton('Create')?.click();

    await vi.waitFor(() =>
      expect(store.dispatch).toHaveBeenLastCalledWith(
        ApiTokenListPageActions.createSubmitted({ dto: { name: 'Cursor' } }),
      ),
    );
  });

  it('sends nothing when the dialog is cancelled', async () => {
    getButton('New token')?.click();
    await fixture.whenStable();

    getButton('Cancel')?.click();
    await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).toBeNull());

    expect(store.dispatch).toHaveBeenCalledTimes(1);
  });

  it('deletes the token after the confirmation', async () => {
    getDeleteButtons()[1].click();
    await fixture.whenStable();

    expect(document.querySelector('mat-dialog-container')?.textContent).toContain('Claude');

    getButton('Delete')?.click();

    await vi.waitFor(() =>
      expect(store.dispatch).toHaveBeenLastCalledWith(
        ApiTokenListPageActions.deleteConfirmed({ id: usedToken.id }),
      ),
    );
  });

  it('deletes nothing when the confirmation is cancelled', async () => {
    getDeleteButtons()[0].click();
    await fixture.whenStable();

    getButton('Cancel')?.click();
    await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).toBeNull());

    expect(store.dispatch).toHaveBeenCalledTimes(1);
  });
});
