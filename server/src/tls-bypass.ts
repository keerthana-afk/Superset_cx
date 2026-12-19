process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

// Polyfill Promise.withResolvers for Node.js < 22 (required by modern tedious and azure packages)
if (!(Promise as any).withResolvers) {
  (Promise as any).withResolvers = function <T = any>() {
    let resolve!: (value: T | PromiseLike<T>) => void;
    let reject!: (reason?: any) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  };
}
