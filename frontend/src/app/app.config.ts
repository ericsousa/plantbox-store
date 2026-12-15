// Configura os serviços disponíveis em toda a aplicação, incluindo rotas, HTTP, hidratação e idioma.

import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import idioma from '../idioma';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';

import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // O HttpClient usa fetch e passa pelo interceptor de sessão antes de enviar requisições.
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    provideRouter(routes),
    // A hidratação reaproveita o HTML recebido do servidor. O replay entrega ao Angular
    // os eventos que ocorreram enquanto a página ainda estava sendo hidratada.
    provideClientHydration(withEventReplay()),
    ...idioma,
  ],
};