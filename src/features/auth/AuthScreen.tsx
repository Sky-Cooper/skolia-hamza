import { useState } from 'react';
import { LoginForm } from './LoginForm';
import { RegisterForm } from './RegisterForm';

type Mode = 'login' | 'register';

/** Switches between the full-screen login and the registration wizard. */
export function AuthScreen() {
  const [mode, setMode] = useState<Mode>('login');

  return mode === 'register' ? (
    <RegisterForm onSwitch={() => setMode('login')} />
  ) : (
    <LoginForm onSwitch={() => setMode('register')} />
  );
}
