import RealtimeServiceFactory, { ServiceType } from '../services/RealtimeServiceFactory';
import MockRealtimeService from '../services/mock/MockRealtimeService';

describe('RealtimeServiceFactory.createService', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await RealtimeServiceFactory.resetService();
  });

  it('initialises once when called concurrently', async () => {
    const init = vi.spyOn(MockRealtimeService.prototype, 'initialize');

    const [a, b, c] = await Promise.all([
      RealtimeServiceFactory.createService(ServiceType.MOCK),
      RealtimeServiceFactory.createService(ServiceType.MOCK),
      RealtimeServiceFactory.createService(ServiceType.MOCK),
    ]);

    expect(init).toHaveBeenCalledTimes(1);
    expect(b).toBe(a);
    expect(c).toBe(a);
    expect(RealtimeServiceFactory.getService()).toBe(a);
  });
});
