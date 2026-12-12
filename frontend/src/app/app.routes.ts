import { Routes } from '@angular/router';
import { Home } from './features/home/home';
import { ListaProdutos } from './features/produtos/lista-produtos/lista-produtos';
import { ProdutoDetalhe } from './features/produtos/produto-detalhe/produto-detalhe';
import { Sobre } from './features/sobre/sobre';
import { Carrinho } from './features/carrinho/carrinho/carrinho';
import { Login } from './features/login/login/login';

export const routes: Routes = [
    {path: '', component: Home},   
    {path: 'produtos', component: ListaProdutos}, 
    // {path: 'produtos/novo', component: ProdutoForm},      
    {path: 'produtos/:id', component: ProdutoDetalhe},    
    {path: 'sobre', component: Sobre},   
    {path: 'carrinho', component: Carrinho}, 
    {path: 'login', component: Login},
    {path: '**', redirectTo: ''}    
    
 
];
