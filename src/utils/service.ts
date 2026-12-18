type ServiceMethod = (...args: never[]) => unknown

export function defineService<T extends Record<string, ServiceMethod>>(service: T): T {
  return service
}
