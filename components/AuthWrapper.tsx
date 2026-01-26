import React, { useState } from 'react';
import { LandingPage } from '../pages/LandingPage';
import { Login } from '../pages/Login';
import { Register } from '../pages/Register';
import { ForgotPassword } from '../pages/ForgotPassword';

type AuthView = 'landing' | 'login' | 'register' | 'forgot-password';

export const AuthWrapper: React.FC = () => {
  const [view, setView] = useState<AuthView>('landing');

  switch (view) {
    case 'landing':
      return (
        <LandingPage
          onGoToLogin={() => setView('login')}
          onGoToRegister={() => setView('register')}
        />
      );
    case 'login':
      return (
        <Login
          onSwitchToRegister={() => setView('register')}
          onSwitchToForgotPassword={() => setView('forgot-password')}
          onSwitchToLanding={() => setView('landing')}
        />
      );
    case 'register':
      return (
        <Register
          onSwitchToLogin={() => setView('login')}
          onSwitchToLanding={() => setView('landing')}
        />
      );
    case 'forgot-password':
      return <ForgotPassword onSwitchToLogin={() => setView('login')} />;
    default:
      return (
        <LandingPage
          onGoToLogin={() => setView('login')}
          onGoToRegister={() => setView('register')}
        />
      );
  }
};
