import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_URL } from '../../../core/config/api';
import { ListaProdutos } from './lista-produtos';

describe('ListaProdutos', () => {
  let component: ListaProdutos;
  let fixture: ComponentFixture<ListaProdutos>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ListaProdutos],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ListaProdutos);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('distingue erro HTTP de catálogo vazio', () => {
    fixture.detectChanges();
    const req = httpMock.expectOne(`${API_URL}/produtos`);
    req.flush({ erro: 'Indisponível' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();

    expect(component.carregando()).toBe(false);
    expect(component.erroCarregamento()).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível carregar o catálogo');
  });
});
