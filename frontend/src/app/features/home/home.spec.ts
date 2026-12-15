import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { API_URL } from '../../core/config/api';
import { Home } from './home';

describe('Home', () => {
  let fixture: ComponentFixture<Home>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('carrega o catálogo na página inicial', () => {
    fixture.detectChanges();
    const requisicao = http.expectOne(`${API_URL}/produtos`);
    expect(requisicao.request.method).toBe('GET');
    requisicao.flush([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-lista-produtos')).toBeTruthy();
  });
});
