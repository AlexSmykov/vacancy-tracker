import { ServiceCode } from '../types';

export function toServiceHeartbeatKey(service: ServiceCode): string {
  return `services:${service}:heartbeat`;
}
