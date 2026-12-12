import { computed, inject, Injectable, signal } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Router } from "@angular/router";
import { Observable, tap } from "rxjs";
import { sign } from "crypto";
import { text } from "stream/consumers";

export interface Usuario{
    id: number;
    nome: string;
    email: string;
    admin: boolean;
}

interface RespostaAuth {
    token: string;
    usuario: Usuario;
}

const CHAVE_TOKEN = 'plantbox_token';
const CHAVE_USUARIO = 'plantbox_usuario';

@Injectable({
    providedIn: 'root',
})
export class AuthService {
    private http = inject(HttpClient);
    private router = inject(Router);
    private apiUrl = 'http://localhost:3000/api/auth';

    private _token = signal<string | null>(this._lerToken());
    private _usuario = signal<Usuario | null>(this._lerUsuario());

    token = this._token.asReadonly();
    usuario = this._usuario.asReadonly();
    logado = computed(() => this._token !== null);
    ehAdmin = computed(() => this._usuario()?.admin === true);

    login(email: string, senha: string): Observable<RespostaAuth> {
        return this.http
        .post<RespostaAuth>(`${this.apiUrl}/login`, {email, senha})
        .pipe(tap((resp)=> this._salvarSessao(resp)));
    }

    cadastrar(nome: string, email: string, senha: string): Observable<RespostaAuth>{
        return this.http
        .post<RespostaAuth>(`${this.apiUrl}/cadastro`, {nome, email, senha})
        .pipe(tap((resp)=> this._salvarSessao(resp)));
    }

    sair(): void{
        this._token.set(null);
        this._token.set(null);
        try{
            localStorage.removeItem(CHAVE_TOKEN);
            localStorage.removeItem(CHAVE_USUARIO);
        }catch (e){

        }
        this.router.navigate(['/login']);
    }


    private _salvarSessao(resp: RespostaAuth):void {
        this._token.set(resp.token);
        this._usuario.set(resp.usuario);
        try{
            localStorage.setItem(CHAVE_TOKEN, resp.token);
            localStorage.setItem(CHAVE_USUARIO, JSON.stringify(resp.usuario));
        }catch (e){

        }
    }

    private _lerToken(): string | null {
        try{
            return localStorage.getItem(CHAVE_TOKEN);
        }catch (e){
            return null;
        }
    }

    private _lerUsuario(): Usuario | null {
        try{
            const texto = localStorage.getItem(CHAVE_USUARIO);
            return texto ? (JSON.parse(texto) as Usuario): null;
        }catch (e){
            return null;
        }
    }
}