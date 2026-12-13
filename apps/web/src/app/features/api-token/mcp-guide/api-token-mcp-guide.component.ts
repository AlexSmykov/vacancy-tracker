import { Component, DOCUMENT, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { CopyFieldComponent } from '../../../shared/components/copy-field/copy-field.component';

const MCP_SERVER_PATH = '/api/mcp';

@Component({
  selector: 'vt-api-token-mcp-guide',
  templateUrl: './api-token-mcp-guide.component.html',
  styleUrl: './api-token-mcp-guide.component.scss',
  imports: [MatIconModule, CopyFieldComponent],
})
export class ApiTokenMcpGuideComponent {
  readonly serverUrl = `${inject(DOCUMENT).location.origin}${MCP_SERVER_PATH}`;
}
