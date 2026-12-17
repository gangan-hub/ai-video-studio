// Express 4 不捕获 async handler 的异常。patchRouter 自动包装 router 上所有异步处理器，
// 让 rejection 进入统一的错误中间件，避免进程崩溃。
import express, { type Router } from 'express';

export function wrap(fn: (req: any, res: any, next: any) => Promise<any>) {
  return (req: any, res: any, next: any) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function patchRouter(router: Router): Router {
  for (const method of ['get', 'post', 'patch', 'put', 'delete'] as const) {
    const original = (router as any)[method].bind(router);
    (router as any)[method] = (...args: any[]) => {
      const wrapped = args.map((a) => (typeof a === 'function' && a.constructor.name === 'AsyncFunction' ? wrap(a) : a));
      return original(...wrapped);
    };
  }
  return router;
}

// 创建即打补丁的 Router：必须在注册路由之前调用
export function asyncRouter(): Router {
  return patchRouter(express.Router());
}
