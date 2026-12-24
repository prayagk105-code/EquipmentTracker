import { HubConnectionBuilder, HttpTransportType, LogLevel } from '@microsoft/signalr';

export function connectEquipment({ onStatus, onChange, onUnavailable }) {
  const connection = new HubConnectionBuilder()
    .withUrl('/hubs/equipment', { transport: HttpTransportType.WebSockets })
    .withAutomaticReconnect({
      nextRetryDelayInMilliseconds: ({ previousRetryCount }) =>
        Math.min(1000 * 2 ** previousRetryCount, 15000),
    })
    .configureLogging(LogLevel.None)
    .build();

  let stopped = false;
  let timer;
  connection.on('EquipmentChanged', onChange);
  connection.onreconnecting(() => {
    if (stopped) return;
    onStatus('Reconnecting');
    onUnavailable?.();
  });
  connection.onreconnected(() => {
    if (stopped) return;
    onStatus('Live');
    onChange();
  });
  connection.onclose(() => {
    if (!stopped) scheduleRetry();
  });

  function scheduleRetry() {
    onStatus('Offline');
    onUnavailable?.();
    timer = setTimeout(start, 5000);
  }

  async function start() {
    onStatus('Connecting');
    try {
      await connection.start();
    } catch {
      if (!stopped) scheduleRetry();
      return;
    }

    if (!stopped) {
      onStatus('Live');
      onChange();
    }
  }

  start();
  return () => {
    stopped = true;
    clearTimeout(timer);
    connection.off('EquipmentChanged', onChange);
    void connection.stop();
  };
}
