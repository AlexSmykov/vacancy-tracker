import { ExecutionContext } from '@nestjs/common';
import { McpContextType, McpExecutionContext } from '@nestjs/mcp';
import { AuthenticatedRequest } from './auth.type';

export function isMcpCall(context: ExecutionContext): boolean {
  return context.getType<McpContextType>() === 'mcp';
}

export function getRequest(context: ExecutionContext): AuthenticatedRequest | undefined {
  return isMcpCall(context)
    ? McpExecutionContext.create(context).getRequest<AuthenticatedRequest>()
    : context.switchToHttp().getRequest<AuthenticatedRequest>();
}
