// Mapa de URLs e componentes da loja. Os guards controlam a entrada em pedidos e no painel administrativo.
// O Router exibe o componente escolhido no router-outlet do template principal.

import { Routes } from '@angular/router';
import { Home } from './features/home/home';
import { ListaProdutos } from './features/produtos/lista-produtos/lista-produtos';
import { ProdutoDetalhe } from './features/produtos/produto-detalhe/produto-detalhe';
import { Sobre } from './features/sobre/sobre';
import { Carrinho } from './features/carrinho/carrinho/carrinho';
import { Login } from './features/login/login/login';
import { Admin } from './features/admin/admin';
import { Pedidos } from './features/pedidos/pedidos';
import { adminGuard, autenticadoGuard } from './core/guards/auth.guard';

export const routes: Routes = [
    {path: '', component: Home},   
    {path: 'produtos', component: ListaProdutos}, 
    // {path: 'produtos/novo', component: ProdutoForm},      
    {path: 'produtos/:id', component: ProdutoDetalhe},    
    {path: 'sobre', component: Sobre},   
    {path: 'carrinho', component: Carrinho}, 
    {path: 'login', component: Login},
    {path: 'admin', component: Admin, canActivate: [adminGuard]},
    {path: 'pedidos', component: Pedidos, canActivate: [autenticadoGuard]},
    {path: '**', redirectTo: ''}    
    
 
];
