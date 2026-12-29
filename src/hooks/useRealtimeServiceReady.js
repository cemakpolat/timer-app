import { useEffect, useState } from 'react';
import RealtimeServiceFactory from '../services/RealtimeServiceFactory';

export default function useRealtimeServiceReady() {
  const [serviceReady, setServiceReady] = useState(false);

  useEffect(() => {
    if (RealtimeServiceFactory.getServiceSafe()) {
      setServiceReady(true);
    }

    const onInit = () => setServiceReady(true);
    RealtimeServiceFactory.onInit(onInit);

    const onError = (err, { willFallback = false } = {}) => {
      // Raw SDK errors are developer details (already logged); users get a plain-language note
      const detail = willFallback
        ? { message: 'Live sync is unavailable, so rooms run in offline demo mode on this device.', type: 'info', ttl: 6000 }
        : { message: 'Could not connect to live rooms. Please check your connection and try again.', type: 'error', ttl: 6000 };
      window.dispatchEvent(new CustomEvent('app-toast', { detail }));
    };
    RealtimeServiceFactory.onError(onError);

    return () => {
      RealtimeServiceFactory.offInit(onInit);
      RealtimeServiceFactory.offError(onError);
    };
  }, []);

  return serviceReady;
}