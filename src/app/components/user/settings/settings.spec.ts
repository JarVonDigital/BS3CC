import {Component, input, provideZonelessChangeDetection, signal} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {DynamicDialogRef} from 'primeng/dynamicdialog';
import {UserEngine} from '../../../services/user.engine';
import {UserProfile} from '../user-profile/user-profile';
import {Settings} from './settings';

@Component({selector: 'app-user-profile', template: ''})
class PretendProfile {
  iconOnly = input(false);
}

describe('Settings', () => {
  const ana = {firstName: 'Ana', lastName: 'Lee', email: 'ana@example.com'};
  let fixture: ComponentFixture<Settings>;
  let engine: {$signedInUser: any, $user: any, updateUser: jasmine.Spy};
  const page = () => fixture.nativeElement as HTMLElement;
  const button = () => page().querySelector('button') as HTMLButtonElement;

  async function open(dialog?: {close: jasmine.Spy}) {
    engine = {
      $signedInUser: signal<object | null>(null),
      $user: signal(Promise.resolve<object | null>(null)),
      updateUser: jasmine.createSpy('updateUser').and.resolveTo()
    };
    TestBed.configureTestingModule({
      imports: [Settings],
      providers: [
        provideZonelessChangeDetection(),
        {provide: UserEngine, useValue: engine},
        ...(dialog ? [{provide: DynamicDialogRef, useValue: dialog}] : [])
      ]
    }).overrideComponent(Settings, {remove: {imports: [UserProfile]}, add: {imports: [PretendProfile]}});
    fixture = TestBed.createComponent(Settings);
    await fixture.whenStable();
  }
  async function logIn(details: Promise<object | null> = Promise.resolve(ana)) {
    engine.$signedInUser.set({uid: 'ana'});
    engine.$user.set(details);
    await fixture.whenStable();
    await new Promise(done => setTimeout(done));
    await fixture.whenStable();
  }

  it('opens as a page and asks a visitor to log in', async () => {
    await open();
    expect(page().textContent).toContain('Log in with the button at the top right');
    expect(page().querySelector('form, .form')).toBeNull();
  });

  it('fills in the details once the login is ready, and saves them', async () => {
    await open();
    await logIn();
    expect(fixture.componentInstance.form.getRawValue()).toEqual(jasmine.objectContaining(ana));
    button().click();
    await fixture.whenStable();
    expect(engine.updateUser).toHaveBeenCalledOnceWith(jasmine.objectContaining(ana));
    expect(page().textContent).toContain('Saved.');
  });

  it('cannot save an empty form over the details before they arrive', async () => {
    await open();
    await logIn(Promise.reject(new Error('no connection')));
    expect(button().disabled).toBeTrue();
    await fixture.componentInstance.updateUser();
    expect(engine.updateUser).not.toHaveBeenCalled();
  });

  it('says so when saving fails', async () => {
    await open();
    await logIn();
    engine.updateUser.and.rejectWith(new Error('no'));
    await fixture.componentInstance.updateUser();
    await fixture.whenStable();
    expect(page().textContent).toContain('That did not save');
  });

  it('closes when it is a pop-up', async () => {
    const dialog = {close: jasmine.createSpy('close')};
    await open(dialog);
    await logIn();
    await fixture.componentInstance.updateUser();
    expect(dialog.close).toHaveBeenCalled();
  });
});
