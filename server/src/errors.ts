// 类型化错误层级
export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public detail?: unknown
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string) {
    super(404, 'NOT_FOUND', `${resource} 不存在`);
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(400, 'VALIDATION_ERROR', message);
  }
}

export class ProviderError extends AppError {
  constructor(provider: string, message: string, detail?: unknown) {
    super(502, 'PROVIDER_ERROR', `${provider} 调用失败: ${message}`, detail);
  }
}

export class ConfigError extends AppError {
  constructor(message: string) {
    super(400, 'CONFIG_ERROR', message);
  }
}
