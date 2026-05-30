import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class AiService {

  // Apuntamos a la dirección de nuestro nuevo servidor Node.js
  private apiUrl = 'http://localhost:3000/api/analyze';

  constructor(private http: HttpClient) {}

  async analyzeIncidentImage(base64Data: string, mimeType: string): Promise<any> {
    // Hacemos una petición POST normal a nuestro servidor Node.js enviando los parámetros
    const response$ = this.http.post<any>(this.apiUrl, { base64Data, mimeType });
    
    // Convertimos el Observable de Angular en una Promesa para no romper tu lógica actual de async/await
    return await firstValueFrom(response$);
  }
}