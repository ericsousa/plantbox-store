// Define o locale usado pelos formatos do Angular. A aplicação e os testes importam esta configuração.

import { registerLocaleData } from '@angular/common';
import portugues from '@angular/common/locales/pt';
import { LOCALE_ID } from '@angular/core';

// Aplicação e testes usam a mesma formatação brasileira de datas e valores.
registerLocaleData(portugues, 'pt-BR');
export default [{ provide: LOCALE_ID, useValue: 'pt-BR' }];
