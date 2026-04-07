// Shared ref so the MediaPlayerScreen can call send() without
// passing a function through navigation params (which can't serialize functions).
let _send = null;

export function setSendFn(fn) {
  _send = fn;
}

export function getSendFn() {
  return _send;
}
