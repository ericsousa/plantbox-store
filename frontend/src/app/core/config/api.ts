import { environment } from '../../../environments/environment';

// URL base da API:
// - Produção (`npm run build`): usa a API publicada na Vercel.
// - Desenvolvimento (`npm start`): usa http://localhost:3000/api via fileReplacements.
export const API_URL: string = environment.apiUrl;
