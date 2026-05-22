declare module 'react-native-zeroconf' {
  import { EventEmitter } from 'events';
  export default class Zeroconf extends EventEmitter {
    scan(type: string, protocol: string, domain: string): void;
    stop(): void;
    publishService(
      type: string,
      protocol: string,
      domain: string,
      name: string,
      port: number,
      txt: Record<string, string>
    ): void;
    unpublishService(name: string): void;
  }
}
