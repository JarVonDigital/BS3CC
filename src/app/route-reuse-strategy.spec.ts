import {ActivatedRouteSnapshot, DetachedRouteHandle} from '@angular/router';
import {CustomReuseStrategy} from './route-reuse-strategy';

describe('CustomReuseStrategy', () => {
  const route = (path: string) => ({routeConfig: {path}}) as ActivatedRouteSnapshot;

  it('keeps a page and gives the same one back', () => {
    const strategy = new CustomReuseStrategy();
    const page = {} as DetachedRouteHandle;
    expect(strategy.shouldAttach(route('gems'))).toBeFalse();
    strategy.store(route('gems'), page);
    expect(strategy.shouldAttach(route('gems'))).toBeTrue();
    expect(strategy.retrieve(route('gems'))).toBe(page);
    expect(strategy.retrieve(route('schedule'))).toBeNull();
  });
});
