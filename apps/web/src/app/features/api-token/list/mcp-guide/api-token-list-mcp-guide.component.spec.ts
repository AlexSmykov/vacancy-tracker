import { Clipboard } from '@angular/cdk/clipboard';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NotificationService } from '../../../../core/services/notification.service';
import { ApiTokenListMcpGuideComponent } from './api-token-list-mcp-guide.component';

const SERVER_URL = `${location.origin}/api/mcp`;

describe('ApiTokenListMcpGuideComponent', () => {
  const clipboardMock = { copy: vi.fn() };
  const notificationServiceMock = { showSuccess: vi.fn(), showError: vi.fn() };
  let fixture: ComponentFixture<ApiTokenListMcpGuideComponent>;

  function getElement(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function getText(selector: string): string {
    return getElement().querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  beforeEach(async () => {
    clipboardMock.copy.mockReset().mockReturnValue(true);
    notificationServiceMock.showSuccess.mockReset();

    TestBed.configureTestingModule({
      providers: [
        { provide: Clipboard, useValue: clipboardMock },
        { provide: NotificationService, useValue: notificationServiceMock },
      ],
    });

    fixture = TestBed.createComponent(ApiTokenListMcpGuideComponent);

    await fixture.whenStable();
  });

  it('tells that an AI assistant can work with the applications', () => {
    expect(getText('.title')).toBe('Connect an AI assistant');
    expect(getText('.description')).toContain('MCP server');
  });

  it('gives the address of the MCP server of this site to copy', () => {
    expect(getText('.address .value')).toBe(SERVER_URL);

    getElement().querySelector<HTMLButtonElement>('.address button')?.click();

    expect(clipboardMock.copy).toHaveBeenCalledWith(SERVER_URL);
    expect(notificationServiceMock.showSuccess).toHaveBeenCalledWith('Address copied');
  });

  it('leads from creating a token to pasting it into the assistant', () => {
    const steps = Array.from(getElement().querySelectorAll('.steps > li'), (step) =>
      step.textContent?.replace(/\s+/g, ' ').trim(),
    );

    expect(steps).toHaveLength(3);
    expect(steps[0]).toContain('token');
    expect(steps[1]).toContain('custom connector');
    expect(steps[2]).toContain('API key');
  });
});
