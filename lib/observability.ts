interface LogPayload {
  [key: string]: unknown;
}

function base(event: string, payload: LogPayload) {
  return {
    event,
    timestamp: new Date().toISOString(),
    ...payload,
  };
}

export function logEvent(event: string, payload: LogPayload = {}) {
  console.log(JSON.stringify(base(event, payload)));
}

export function logError(event: string, error: unknown, payload: LogPayload = {}) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(JSON.stringify(base(event, { message, stack: error instanceof Error ? error.stack : undefined, ...payload })));
}
