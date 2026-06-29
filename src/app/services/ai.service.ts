import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class AiService {

  private apiUrl = 'http://localhost:3000/api/analyze';
  //private apiUrl = 'https://laxative-subtitle-ignition.ngrok-free.dev/api/analyze';

  constructor(private http: HttpClient) {}

  async analyzeIncidentImage(base64Data: string, mimeType: string): Promise<any> {
    const response$ = this.http.post<any>(this.apiUrl, { base64Data, mimeType });
    
    return await firstValueFrom(response$);
  }
}