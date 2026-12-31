import {Component, effect, inject, signal} from '@angular/core';
import {FormBuilder, ReactiveFormsModule} from '@angular/forms';
import {UserEngine} from '../../../services/user.engine';
import {InputText} from 'primeng/inputtext';
import {Fluid} from 'primeng/fluid';
import {InputGroup} from 'primeng/inputgroup';
import {FloatLabel} from 'primeng/floatlabel';
import {Button} from 'primeng/button';
import {Divider} from 'primeng/divider';
import {toObservable, toSignal} from '@angular/core/rxjs-interop';
import {catchError, of, switchMap} from 'rxjs';
import {UserProfile} from '../user-profile/user-profile';
import { DynamicDialogRef} from 'primeng/dynamicdialog';

@Component({
  selector: 'app-settings',
  imports: [
    InputText,
    ReactiveFormsModule,
    Fluid,
    InputGroup,
    FloatLabel,
    Button,
    Divider,
    UserProfile
  ],
  templateUrl: './settings.html',
  styleUrl: './settings.scss'
})
export class Settings {
  private fb = inject(FormBuilder);
  /** Only there when the settings are open as a pop-up, not on their own page. */
  protected dialog = inject(DynamicDialogRef, {optional: true});
  userEngine = inject(UserEngine);
  /** Follows the login, which on the settings page finishes after the page has opened. */
  $user = toSignal(
    toObservable(this.userEngine.$user).pipe(switchMap(user => user.catch(() => null)), catchError(() => of(null))),
    {initialValue: null as any}
  );
  $saved = signal<'' | 'Saved.' | 'That did not save. Please try again.'>('');

  /**
   * A reactive form group that is used to manage and validate user input fields.
   * Contains the following fields:
   *
   * - `firstName`: A form control to capture the user's first name.
   * - `lastName`: A form control to capture the user's last name.
   * - `phone`: A form control to capture the user's phone number.
   * - `email`: A form control to capture the user's email address.
   * - `displayName`: A form control to capture the user's display name.
   */
  form = this.fb.group({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    displayName: '',
  })

  /**
   * Variable `mockUserData` is an effect function that synchronizes user-provided
   * data with form values. When invoked, it patches the current form's values with
   * the data returned from the `$user` method. This is typically used to integrate
   * or simulate user-related data into the form for testing or initialization purposes.
   */
  mockUserData = effect(() => {
    this.form.patchValue({
      firstName: this.$user()?.firstName ?? '',
      lastName: this.$user()?.lastName ?? '',
      phone: this.$user()?.phone ?? '',
      email: this.$user()?.email ?? '',
      displayName: this.$user()?.displayName ?? '',
    })
  })

  async updateUser() {
    // Saving before the details are here would replace them with nothing.
    if (!this.$user()) return;
    this.$saved.set('');
    try {
      await this.userEngine.updateUser(this.form.getRawValue() as any)
      this.$saved.set('Saved.');
      this.dialog?.close()
    } catch (err) {
      console.log(err);
      this.$saved.set('That did not save. Please try again.');
    }
  }
}
